const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

function formatMoney(amount, currency = 'ETB') {
  const num = Number(amount || 0);
  if (String(currency).toUpperCase() === 'USD') {
    return `$${num.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} USD`;
  }
  return `ETB ${num.toLocaleString('en-US', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Generate an A4 PDF Digital Booking Ticket & Itemized Ethiopian Fiscal Receipt.
 * Returns a Buffer suitable for HTTP download or email PDF attachment.
 */
async function generateBookingTicketPdf({ booking, verificationUrl }) {
  const qrBuffer = await QRCode.toBuffer(verificationUrl, {
    type: 'png',
    width: 180,
    margin: 1,
  });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const hotelName = booking.hotel?.name || 'Dembel View International Hotel';
    const currency = booking.currency || 'ETB';
    const guestName =
      booking.guest?.fullName ||
      `${booking.guest?.firstName || ''} ${booking.guest?.lastName || ''}`.trim() ||
      'Guest';

    // Header Banner (Dembel View Midnight Navy & Terracotta Copper)
    doc.rect(0, 0, doc.page.width, 114).fill('#162436');
    doc.rect(0, 111, doc.page.width, 3).fill('#C26D1F');

    // Dembel View geometric architectural skyline & balcony arch emblem badge
    doc.roundedRect(44, 28, 48, 48, 8).fillAndStroke('#FFFFFF', '#C26D1F');
    // Left & right architectural wings
    doc.polygon([52, 66], [52, 48], [60, 44], [60, 66]).fill('#274060');
    doc.polygon([84, 66], [84, 48], [76, 44], [76, 66]).fill('#274060');
    // Central skyline tower
    doc.polygon([60, 66], [60, 38], [68, 34], [76, 38], [76, 66]).fill('#162436');
    // Balcony arch & keystone
    doc
      .moveTo(64, 66)
      .lineTo(64, 53)
      .bezierCurveTo(64, 49, 72, 49, 72, 53)
      .lineTo(72, 66)
      .lineWidth(2)
      .strokeColor('#C26D1F')
      .stroke();
    doc.circle(68, 42, 1.8).fill('#E89B4B');
    doc.moveTo(50, 66).lineTo(86, 66).lineWidth(1.5).strokeColor('#C26D1F').stroke();

    doc.fillColor('#E89B4B').font('Helvetica-Bold').fontSize(16.5).text(hotelName.toUpperCase(), 102, 26, { width: 445 });
    doc
      .fillColor('#C26D1F')
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .text('MODERN COMFORT & EVENT HOSTING  •  WENJI MAZORIA, ADAMA', 102, 48);
    doc
      .fillColor('#F4F6F9')
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        booking.hotel?.address ||
          'Wenji Mazoria, Kebele 09, Adama, Oromia, Ethiopia',
        102,
        62
      )
      .text(
        `Tel: ${booking.hotel?.contactPhone || '+251 93 030 3712 / +251 22 111 0505'}   •   Email: ${
          booking.hotel?.contactEmail || 'dembelviewinthotel@gmail.com'
        }`,
        102,
        75
      );
    if (booking.hotel?.tinNumber || booking.hotel?.vatRegistrationNumber) {
      doc.text(
        `Hotel TIN: ${booking.hotel?.tinNumber || 'N/A'}   •   VAT Reg: ${
          booking.hotel?.vatRegistrationNumber || 'N/A'
        }`,
        102,
        88
      );
    }

    // Status & Reference
    doc.fillColor('#111827').font('Helvetica-Bold').fontSize(15).text('DIGITAL BOOKING TICKET & FISCAL RECEIPT', 48, 128);
    doc
      .fillColor('#047857')
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .text(`STATUS: ${booking.status}   •   REF: ${booking.confirmationCode}`, 48, 150);

    // QR Code on top right
    doc.image(qrBuffer, doc.page.width - 170, 124, { width: 120, height: 120 });
    doc
      .fillColor('#6b7280')
      .font('Helvetica')
      .fontSize(8)
      .text('Scan at Front Desk', doc.page.width - 170, 248, { width: 120, align: 'center' });

    // Stay Summary Box
    let y = 180;
    doc.fillColor('#374151').font('Helvetica-Bold').fontSize(10).text('GUEST & STAY DETAILS', 48, y);
    y += 18;
    const assignedRoomNumbers =
      Array.isArray(booking.bookingRooms) && booking.bookingRooms.length > 0
        ? booking.bookingRooms.map((br) => br.room?.number).filter(Boolean)
        : booking.room?.number
          ? [booking.room.number]
          : [];
    const roomCount = Math.max(1, Number(booking.roomCount || assignedRoomNumbers.length || 1));

    const stayRows = [
      ['Primary Booker', guestName],
      ['Phone / Email', `${booking.guest?.phone || '—'} • ${booking.guest?.email || '—'}`],
      ['Guest Classification', `${booking.guestType || 'DOMESTIC'} (${currency})`],
      [
        'Accommodation',
        `${booking.roomType?.name || 'Room'}${roomCount > 1 ? ` (${roomCount} rooms)` : ''}${
          assignedRoomNumbers.length > 0
            ? ` • Room${assignedRoomNumbers.length > 1 ? 's' : ''} #${assignedRoomNumbers.join(', #')}`
            : ''
        }`,
      ],
      [
        'Stay Window',
        `${new Date(booking.checkInDate).toISOString().slice(0, 10)} (14:00)  →  ${new Date(
          booking.checkOutDate
        )
          .toISOString()
          .slice(0, 10)} (11:00)  (${booking.nights || 1} night${
          (booking.nights || 1) > 1 ? 's' : ''
        })`,
      ],
      ['Party Size', `${booking.adults || 1} Adult(s), ${booking.children || 0} Child(ren)`],
    ];

    if (booking.isCorporate && booking.companyName) {
      stayRows.push([
        'Corporate B2B / TIN',
        `${booking.companyName} (TIN: ${booking.companyTin || '—'}${
          booking.vatRegistrationNumber ? ` • VAT: ${booking.vatRegistrationNumber}` : ''
        })`,
      ]);
    }

    doc.fontSize(9.5);
    for (const [label, value] of stayRows) {
      doc.fillColor('#6b7280').font('Helvetica').text(label, 48, y, { width: 140 });
      doc.fillColor('#111827').font('Helvetica-Bold').text(String(value), 192, y, { width: 225 });
      y += 17;
    }

    // Fiscal Receipt Breakdown
    y = Math.max(y + 18, 285);
    doc.moveTo(48, y).lineTo(doc.page.width - 48, y).strokeColor('#d1d5db').stroke();
    y += 14;
    doc
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .fontSize(11)
      .text('ITEMIZED ETHIOPIAN FISCAL RECEIPT', 48, y);
    y += 20;

    const receiptRows = [
      [
        `Base Room Rate (${formatMoney(booking.nightlyRate, currency)} × ${booking.nights || 1} night${
          (booking.nights || 1) > 1 ? 's' : ''
        }${roomCount > 1 ? ` × ${roomCount} rooms` : ''})`,
        formatMoney(booking.baseRoomRate, currency),
      ],
      ['Service Charge (10%)', formatMoney(booking.serviceCharge, currency)],
      ['VAT (15% on Room + Service Charge)', formatMoney(booking.vatAmount, currency)],
      ['Gross Fiscal Total', formatMoney(booking.totalPayable || booking.totalPrice, currency)],
    ];

    if (Number(booking.withholdingTaxAmount || 0) > 0) {
      receiptRows.push([
        'Corporate Withholding Tax (2%)',
        `-${formatMoney(booking.withholdingTaxAmount, currency)}`,
      ]);
    }

    doc.fontSize(10);
    for (const [label, value] of receiptRows) {
      doc.fillColor('#4b5563').font('Helvetica').text(label, 48, y);
      doc.fillColor('#111827').font('Helvetica-Bold').text(value, 48, y, {
        width: doc.page.width - 96,
        align: 'right',
      });
      y += 18;
    }

    y += 4;
    doc.rect(48, y, doc.page.width - 96, 30).fill('#f3f4f6');
    doc
      .fillColor('#111827')
      .font('Helvetica-Bold')
      .fontSize(11.5)
      .text('TOTAL PAID / NET PAYABLE', 58, y + 9);
    doc
      .fillColor('#b45309')
      .text(
        formatMoney(booking.netPayableAmount || booking.totalPayable || booking.totalPrice, currency),
        58,
        y + 9,
        { width: doc.page.width - 116, align: 'right' }
      );
    y += 42;

    // Payment Linkage
    doc.fontSize(9.5).fillColor('#4b5563').font('Helvetica');
    doc.text(
      `Payment Status: ${booking.paymentStatus}   |   Gateway: ${
        booking.paymentGatewayMethod || 'CHAPA'
      }   |   Payment Ref: ${booking.paymentGatewayRef || '—'}   |   FS #: ${
        booking.fsNumber || 'Pending Checkout'
      }`,
      48,
      y
    );
    y += 22;

    // Cancellation Policy Snapshot
    if (booking.cancellationPolicySnapshot) {
      doc.moveTo(48, y).lineTo(doc.page.width - 48, y).strokeColor('#e5e7eb').stroke();
      y += 12;
      doc
        .fillColor('#374151')
        .font('Helvetica-Bold')
        .fontSize(9)
        .text('CANCELLATION POLICY SNAPSHOT', 48, y);
      y += 14;
      doc
        .fillColor('#6b7280')
        .font('Helvetica')
        .fontSize(8.5)
        .text(booking.cancellationPolicySnapshot, 48, y, { width: doc.page.width - 96 });
      y += 38;
    }

    // Verification Magic Link
    doc
      .fillColor('#9ca3af')
      .fontSize(8)
      .text(`Digital Verification URL: ${verificationUrl}`, 48, doc.page.height - 65, {
        width: doc.page.width - 96,
      });

    doc.end();
  });
}

module.exports = { generateBookingTicketPdf, formatMoney };
