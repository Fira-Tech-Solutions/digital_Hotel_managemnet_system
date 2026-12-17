const nodemailer = require('nodemailer');
const prisma = require('../utils/prisma');
const { generateBookingTicketPdf, formatMoney } = require('./bookingTicketPdfService');

function resolvePortfolioBaseUrl() {
  const configured =
    process.env.PORTFOLIO_URL ||
    process.env.PUBLIC_SITE_URL ||
    'http://localhost:3002';
  return configured.replace(/\/+$/, '');
}

function buildBookingMagicLinks(booking) {
  const base = resolvePortfolioBaseUrl();
  const ref = encodeURIComponent(booking.confirmationCode);
  const token = encodeURIComponent(booking.accessToken || '');
  return {
    confirmationUrl: `${base}/booking/confirmation?ref=${ref}&token=${token}`,
    manageUrl: `${base}/booking/manage?ref=${ref}&token=${token}`,
  };
}

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getMailTransport() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (host && user && pass) {
    return nodemailer.createTransport({
      host,
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user, pass },
    });
  }
  return nodemailer.createTransport({ jsonTransport: true });
}

/**
 * Send SMS via AfroMessage API if configured, otherwise log cleanly in development mode.
 */
async function sendSmsMessage({ to, message }) {
  if (!to) return { delivered: false, provider: 'none', reason: 'missing_phone' };

  const afroKey = process.env.AFROMESSAGE_API_KEY;
  if (afroKey) {
    const sender = process.env.AFROMESSAGE_SENDER_ID || 'AdamaHotel';
    const response = await fetch('https://api.afromessage.com/api/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${afroKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ to, message, from: sender }),
    });
    return { delivered: response.ok, provider: 'afromessage', status: response.status };
  }

  // eslint-disable-next-line no-console
  console.log(`[SMS Dispatch -> ${to}] ${message}`);
  return { delivered: true, provider: 'console', message };
}

/**
 * Dispatch Email (with attached PDF Ticket & Receipt) + SMS/WhatsApp Magic Link
 * exactly once per confirmed booking using receiptDispatchedAt atomic claim.
 */
async function dispatchPostPaymentDelivery(bookingId) {
  const claim = await prisma.booking.updateMany({
    where: {
      id: bookingId,
      status: 'CONFIRMED',
      receiptDispatchedAt: null,
    },
    data: { receiptDispatchedAt: new Date() },
  });

  if (claim.count === 0) {
    return { alreadyDispatched: true };
  }

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      hotel: true,
      guest: true,
      roomType: true,
      room: true,
      bookingRooms: {
        include: { room: { select: { id: true, number: true, floor: true } } },
        orderBy: { room: { number: 'asc' } },
      },
    },
  });
  if (!booking) return { alreadyDispatched: false, error: 'Booking not found' };

  const assignedRoomNumbers =
    Array.isArray(booking.bookingRooms) && booking.bookingRooms.length > 0
      ? booking.bookingRooms.map((br) => br.room?.number).filter(Boolean)
      : booking.room?.number
        ? [booking.room.number]
        : [];
  const roomCount = Math.max(1, Number(booking.roomCount || assignedRoomNumbers.length || 1));
  const roomSummaryLabel = `${booking.roomType?.name || 'Room'}${
    roomCount > 1 ? ` (${roomCount} rooms)` : ''
  }${assignedRoomNumbers.length > 0 ? ` — Room${assignedRoomNumbers.length > 1 ? 's' : ''} #${assignedRoomNumbers.join(', #')}` : ''}`;

  const { confirmationUrl, manageUrl } = buildBookingMagicLinks(booking);
  const hotelName = booking.hotel?.name || 'Dembel View International Hotel';
  const currency = booking.currency || 'ETB';
  const totalFormatted = formatMoney(
    booking.netPayableAmount || booking.totalPayable || booking.totalPrice,
    currency
  );
  const checkInStr = new Date(booking.checkInDate).toISOString().slice(0, 10);
  const checkOutStr = new Date(booking.checkOutDate).toISOString().slice(0, 10);

  let pdfBuffer = null;
  try {
    pdfBuffer = await generateBookingTicketPdf({
      booking,
      verificationUrl: confirmationUrl,
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[PDF Ticket] Generation failed:', err.message);
  }

  // Email Delivery
  let emailResult = null;
  if (booking.guest?.email) {
    const transporter = getMailTransport();
    const html = `
      <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0F172A; max-width: 600px; margin: 0 auto;">
        <div style="background: #162436; border-bottom: 3px solid #C26D1F; color: #E89B4B; padding: 20px;">
          <h2 style="margin:0; color:#E89B4B;">${hotelName}</h2>
          <p style="margin:4px 0 0; color:#F4F6F9; font-size:13px;">Booking Confirmed • Ref ${booking.confirmationCode} • Wenji Mazoria, Adama</p>
        </div>
        <div style="padding: 20px; border: 1px solid #DCE2EA; background: #F4F6F9;">
          <p>Dear ${booking.guest.fullName || booking.guest.firstName},</p>
          <p>Your reservation is confirmed! You can access your digital e-ticket, QR code, and pre-check-in KYC without creating an account using your private magic link:</p>
          <p><a href="${manageUrl}" style="display:inline-block;padding:12px 20px;background:#162436;color:#FFFFFF;border:1px solid #C26D1F;border-radius:8px;text-decoration:none;font-weight:bold;">View Booking &amp; Download Ticket</a></p>
          <table style="width:100%; border-collapse:collapse; margin-top:16px; font-size:13px;">
            <tr><td style="padding:6px 0;color:#475569;">Accommodation</td><td style="text-align:right;font-weight:bold;">${roomSummaryLabel}</td></tr>
            <tr><td style="padding:6px 0;color:#475569;">Dates</td><td style="text-align:right;">${checkInStr} to ${checkOutStr}</td></tr>
            <tr><td style="padding:6px 0;color:#475569;">Base Room Rate</td><td style="text-align:right;">${formatMoney(booking.baseRoomRate, currency)}</td></tr>
            <tr><td style="padding:6px 0;color:#475569;">Service Charge (10%)</td><td style="text-align:right;">${formatMoney(booking.serviceCharge, currency)}</td></tr>
            <tr><td style="padding:6px 0;color:#475569;">VAT (15%)</td><td style="text-align:right;">${formatMoney(booking.vatAmount, currency)}</td></tr>
            <tr><td style="padding:8px 0;border-top:1px solid #DCE2EA;font-weight:bold;">Total Paid (${currency})</td><td style="padding:8px 0;border-top:1px solid #DCE2EA;text-align:right;font-weight:bold;">${totalFormatted}</td></tr>
          </table>
          ${booking.fsNumber ? `<p style="font-size:12px;color:#475569;">Fiscal Receipt FS #: ${booking.fsNumber} • Ref: ${booking.paymentGatewayRef || '—'}</p>` : ''}
          <p style="font-size:11px;color:#475569;margin-top:16px;">Wenji Mazoria, Kebele 09, Adama • Tel: +251 93 030 3712 / +251 22 111 0505</p>
        </div>
      </div>
    `;

    try {
      emailResult = await transporter.sendMail({
        from: process.env.SMTP_FROM || `${hotelName} <dembelviewinthotel@gmail.com>`,
        to: booking.guest.email,
        subject: `Booking Confirmed (${booking.confirmationCode}) — ${hotelName}`,
        html,
        attachments: pdfBuffer
          ? [
              {
                filename: `ticket-${booking.confirmationCode}.pdf`,
                content: pdfBuffer,
                contentType: 'application/pdf',
              },
            ]
          : [],
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[Email Dispatch] Failed:', err.message);
    }
  }

  // SMS / WhatsApp Magic Link Delivery
  const smsBody = `${hotelName}: Booking ${booking.confirmationCode} CONFIRMED (${roomSummaryLabel}, ${checkInStr} to ${checkOutStr}, ${totalFormatted}). View QR Ticket & Receipt: ${confirmationUrl}`;
  const smsResult = await sendSmsMessage({
    to: booking.guest?.phone,
    message: smsBody,
  });

  return {
    alreadyDispatched: false,
    confirmationUrl,
    manageUrl,
    emailSent: Boolean(emailResult),
    smsResult,
  };
}

/**
 * Send 6-digit OTP via SMS and/or Email for passwordless "Find My Booking" lookup recovery.
 */
async function sendBookingLookupOtp({ booking, otpCode, channelTarget }) {
  const hotelName = booking.hotel?.name || 'Dembel View International Hotel';
  const msg = `${hotelName} verification code for booking ${booking.confirmationCode}: ${otpCode}. Valid for 10 minutes.`;

  const sms = await sendSmsMessage({
    to: booking.guest?.phone,
    message: msg,
  });

  if (booking.guest?.email) {
    try {
      const transporter = getMailTransport();
      await transporter.sendMail({
        from: process.env.SMTP_FROM || `${hotelName} <dembelviewinthotel@gmail.com>`,
        to: booking.guest.email,
        subject: `Verification Code (${otpCode}) — ${booking.confirmationCode}`,
        text: msg,
      });
    } catch {
      // ignore in dev
    }
  }

  return { deliveredTo: channelTarget, sms };
}

module.exports = {
  resolvePortfolioBaseUrl,
  buildBookingMagicLinks,
  dispatchPostPaymentDelivery,
  sendBookingLookupOtp,
  getMailTransport,
  isSmtpConfigured,
};
