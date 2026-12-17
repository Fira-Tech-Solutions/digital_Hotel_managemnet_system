const { z } = require('zod');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const { logAudit } = require('../utils/audit');
const { emitServiceRequestNew, emitServiceRequestUpdate } = require('../sockets');
const { getMailTransport, isSmtpConfigured } = require('../services/bookingNotificationService');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function splitSubjectAndMessage(description) {
  const raw = String(description || '').trim();
  const match = raw.match(/^\[([^\]]+)\]\s*([\s\S]*)$/);
  if (match) {
    return {
      subject: match[1].trim(),
      message: match[2].trim(),
    };
  }
  return {
    subject: 'Website Inquiry',
    message: raw,
  };
}

function parseContactNotes(notes) {
  const meta = {};
  if (!notes) return meta;
  const parts = String(notes)
    .split('•')
    .map((p) => p.trim())
    .filter(Boolean);

  for (const part of parts) {
    const colonIdx = part.indexOf(':');
    if (colonIdx > 0) {
      const key = part.slice(0, colonIdx).trim().toLowerCase();
      const val = part.slice(colonIdx + 1).trim();
      if (!val) continue;
      if (key === 'sender') meta.name = val;
      else if (key === 'email') meta.email = val;
      else if (key === 'phone') meta.phone = val;
      else if (key === 'subject') meta.subject = val;
      else if (key === 'source') meta.source = val;
      else if (key === 'repliedat') meta.repliedAt = val;
      else if (key === 'repliedby') meta.repliedBy = val;
      else if (key === 'contact') {
        if (val.includes('@')) meta.email = val;
        else meta.phone = val;
      }
    } else if (part.includes('@') && !meta.email) {
      meta.email = part;
    } else if (/^\+?[0-9\s()-]{6,}$/.test(part) && !meta.phone) {
      meta.phone = part;
    }
  }
  return meta;
}

function extractContactInquiry(request) {
  const notesMeta = parseContactNotes(request.notes);
  const { subject: descSubject, message } = splitSubjectAndMessage(request.description);
  const guestName = request.guest
    ? `${request.guest.firstName || ''} ${request.guest.lastName || ''}`.trim()
    : '';
  const email = notesMeta.email || request.guest?.email || null;
  const phone = notesMeta.phone || request.guest?.phone || null;
  const name = notesMeta.name || guestName || 'Website Visitor';
  const subject = notesMeta.subject || descSubject || 'Website Inquiry';

  if (!email && !notesMeta.source && !notesMeta.name) {
    return null;
  }

  return {
    name,
    email,
    phone,
    subject,
    message,
    source: notesMeta.source || 'WEBSITE',
    repliedAt: notesMeta.repliedAt || null,
    repliedBy: notesMeta.repliedBy || null,
  };
}

const createServiceRequestSchema = z.object({
  guestId: z.string().uuid().optional().nullable(),
  bookingId: z.string().uuid().optional().nullable(),
  locationId: z.string().uuid().optional().nullable(),
  departmentId: z.string().uuid().optional().nullable(),
  stationId: z.string().uuid().optional().nullable(),
  serviceType: z.enum([
    'CALL_WAITER', 'HOUSEKEEPING', 'MAINTENANCE', 'LAUNDRY',
    'ROOM_SERVICE', 'CONCIERGE', 'SPA', 'TRANSPORT', 'OTHER',
  ]),
  description: z.string().optional(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).default('NORMAL'),
  notes: z.string().optional(),
  guestSessionId: z.string().optional(),
});

const SR_TRANSITIONS = {
  PENDING: ['ACCEPTED', 'ASSIGNED', 'CANCELLED'],
  ACCEPTED: ['ASSIGNED', 'IN_PROGRESS', 'CANCELLED'],
  ASSIGNED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
};

// GET /api/admin/service-requests?status=&departmentId=&serviceType=
exports.listServiceRequests = catchAsync(async (req, res) => {
  const { status, departmentId, serviceType } = req.query;

  const where = { hotelId: req.staff.hotelId };
  if (status) {
    const statuses = String(status).split(',');
    where.status = { in: statuses };
  }
  if (departmentId) where.departmentId = departmentId;
  if (serviceType) where.serviceType = serviceType;

  const requests = await prisma.serviceRequest.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      guest: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      department: { select: { id: true, name: true } },
      assignedStaff: { select: { id: true, name: true } },
      location: { select: { id: true, name: true, type: true } },
    },
  });

  const formatted = requests.map((r) => ({
    ...r,
    contactInquiry: extractContactInquiry(r),
  }));

  res.json({ success: true, data: formatted });
});

// GET /api/admin/service-requests/:id
exports.getServiceRequest = catchAsync(async (req, res) => {
  const request = await prisma.serviceRequest.findFirst({
    where: { id: req.params.id, hotelId: req.staff.hotelId },
    include: {
      guest: true,
      department: true,
      station: true,
      assignedStaff: { select: { id: true, name: true, email: true } },
      completedBy: { select: { id: true, name: true } },
      location: true,
      booking: { select: { id: true, confirmationCode: true, room: { select: { number: true } } } },
    },
  });

  if (!request) throw new ApiError(404, 'Service request not found');
  res.json({
    success: true,
    data: {
      ...request,
      contactInquiry: extractContactInquiry(request),
    },
  });
});

// POST /api/admin/service-requests
exports.createServiceRequest = catchAsync(async (req, res) => {
  const body = createServiceRequestSchema.parse(req.body);

  const request = await prisma.serviceRequest.create({
    data: {
      hotelId: req.staff.hotelId,
      guestId: body.guestId,
      bookingId: body.bookingId,
      locationId: body.locationId,
      departmentId: body.departmentId,
      stationId: body.stationId,
      serviceType: body.serviceType,
      description: body.description,
      priority: body.priority,
      notes: body.notes,
      guestSessionId: body.guestSessionId,
    },
    include: {
      guest: { select: { id: true, firstName: true, lastName: true } },
      department: { select: { id: true, name: true, code: true } },
    },
  });

  // Emit real-time event
  emitServiceRequestNew({ ...request, departmentCode: request.department?.code });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'service_request.created',
    resource: 'ServiceRequest',
    resourceId: request.id,
    details: { type: request.serviceType, priority: request.priority },
  });

  res.status(201).json({ success: true, data: request });
});

// PATCH /api/admin/service-requests/:id/status
exports.updateServiceRequestStatus = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { status: nextStatus } = z
    .object({ status: z.enum(['ACCEPTED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED']) })
    .parse(req.body);

  const request = await prisma.serviceRequest.findFirst({
    where: { id, hotelId: req.staff.hotelId },
  });
  if (!request) throw new ApiError(404, 'Service request not found');

  const allowed = SR_TRANSITIONS[request.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new ApiError(400, `Cannot move service request from ${request.status} to ${nextStatus}`);
  }

  const updateData = { status: nextStatus };
  if (nextStatus === 'ACCEPTED') updateData.acceptedAt = new Date();
  if (nextStatus === 'IN_PROGRESS') updateData.startedAt = new Date();
  if (nextStatus === 'COMPLETED') {
    updateData.completedAt = new Date();
    updateData.completedById = req.staff.id;
  }
  if (nextStatus === 'CANCELLED') updateData.cancelledAt = new Date();

  const updated = await prisma.serviceRequest.update({
    where: { id },
    data: updateData,
    include: {
      guest: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      department: { select: { id: true, name: true, code: true } },
      assignedStaff: { select: { id: true, name: true } },
    },
  });

  const contactInquiry = extractContactInquiry(updated);

  // Emit real-time event
  emitServiceRequestUpdate({ ...updated, departmentCode: updated.department?.code, contactInquiry });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: `service_request.${request.status.toLowerCase()}_to_${nextStatus.toLowerCase()}`,
    resource: 'ServiceRequest',
    resourceId: id,
    details: { type: request.serviceType, from: request.status, to: nextStatus },
  });

  res.json({ success: true, data: { ...updated, contactInquiry } });
});

const publicInquirySchema = z.object({
  firstName: z.string().trim().optional(),
  lastName: z.string().trim().optional(),
  name: z.string().trim().optional(),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().optional(),
  subject: z.string().trim().optional(),
  message: z.string().trim().min(3, 'Please enter your message or request'),
  serviceType: z
    .enum(['CONCIERGE', 'SPA', 'TRANSPORT', 'ROOM_SERVICE', 'HOUSEKEEPING', 'OTHER'])
    .optional(),
  source: z.string().trim().optional(),
});

async function createPublicInquiryCore(body) {
  const hotel = await prisma.hotel.findFirst({ select: { id: true } });
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const fullName =
    body.name?.trim() || `${body.firstName || ''} ${body.lastName || ''}`.trim() || 'Website Visitor';
  const [derivedFirst, ...rest] = fullName.split(/\s+/);
  const firstName = body.firstName?.trim() || derivedFirst || 'Guest';
  const lastName = body.lastName?.trim() || rest.join(' ') || 'Inquiry';

  const normalizedEmail = body.email
    ? body.email.toLowerCase()
    : `concierge-${String(body.phone || Date.now()).replace(/[^a-zA-Z0-9]/g, '')}@guest.local`;
  const phoneVal = body.phone?.trim() || null;
  const subjectVal = body.subject?.trim() || 'Website Inquiry';
  const messageVal = body.message.trim();
  const sourceVal = body.source?.trim() || 'WEBSITE';

  let guest = await prisma.guest.findFirst({
    where: { hotelId: hotel.id, email: normalizedEmail },
  });
  if (!guest) {
    guest = await prisma.guest.create({
      data: {
        hotelId: hotel.id,
        firstName,
        lastName,
        email: normalizedEmail,
        phone: phoneVal,
      },
    });
  } else if ((phoneVal && !guest.phone) || (guest.firstName === 'Guest' && firstName !== 'Guest')) {
    guest = await prisma.guest.update({
      where: { id: guest.id },
      data: {
        ...(guest.firstName === 'Guest' && firstName !== 'Guest' ? { firstName, lastName } : {}),
        ...(phoneVal && !guest.phone ? { phone: phoneVal } : {}),
      },
    });
  }

  const subjectPrefix = `[${subjectVal}] `;
  const structuredNotes = [
    `Sender: ${fullName}`,
    `Email: ${normalizedEmail}`,
    phoneVal ? `Phone: ${phoneVal}` : null,
    `Subject: ${subjectVal}`,
    `Source: ${sourceVal}`,
  ]
    .filter(Boolean)
    .join(' • ');

  const request = await prisma.serviceRequest.create({
    data: {
      hotelId: hotel.id,
      guestId: guest.id,
      serviceType: body.serviceType || 'CONCIERGE',
      description: `${subjectPrefix}${messageVal}`,
      priority: 'NORMAL',
      status: 'PENDING',
      notes: structuredNotes,
    },
    include: {
      guest: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
    },
  });

  const contactInquiry = {
    name: fullName,
    email: normalizedEmail,
    phone: phoneVal,
    subject: subjectVal,
    message: messageVal,
    source: sourceVal,
    repliedAt: null,
    repliedBy: null,
  };

  emitServiceRequestNew({ ...request, contactInquiry });

  return { request, contactInquiry };
}

exports.createPublicInquiryCore = createPublicInquiryCore;

// POST /api/public/inquiries  (Contact, Events, Wellness, Concierge website inquiries)
exports.createPublicInquiry = catchAsync(async (req, res) => {
  const body = publicInquirySchema.parse(req.body);
  const { request, contactInquiry } = await createPublicInquiryCore(body);

  res.status(201).json({
    success: true,
    data: {
      id: request.id,
      status: request.status,
      serviceType: request.serviceType,
      description: request.description,
      contactInquiry,
      createdAt: request.createdAt,
    },
  });
});

// PATCH /api/admin/service-requests/:id/assign
exports.assignServiceRequest = catchAsync(async (req, res) => {
  const { id } = req.params;
  const { staffId } = z.object({ staffId: z.string().uuid() }).parse(req.body);

  const request = await prisma.serviceRequest.findFirst({
    where: { id, hotelId: req.staff.hotelId },
  });
  if (!request) throw new ApiError(404, 'Service request not found');

  const staff = await prisma.staff.findFirst({
    where: { id: staffId, hotelId: req.staff.hotelId },
  });
  if (!staff) throw new ApiError(404, 'Staff member not found');

  const updated = await prisma.serviceRequest.update({
    where: { id },
    data: {
      assignedStaffId: staffId,
      status: request.status === 'PENDING' || request.status === 'ACCEPTED' ? 'ASSIGNED' : undefined,
    },
    include: {
      assignedStaff: { select: { id: true, name: true } },
    },
  });

  res.json({ success: true, data: updated });
});

const replyInquiryEmailSchema = z.object({
  subject: z.string().trim().min(1, 'Subject is required').max(200),
  message: z.string().trim().min(1, 'Reply message is required').max(5000),
  recipientEmail: z.string().trim().email('Valid recipient email is required').optional(),
});

// POST /api/admin/service-requests/:id/reply-email
exports.replyServiceRequestEmail = catchAsync(async (req, res) => {
  const { id } = req.params;
  const body = replyInquiryEmailSchema.parse(req.body);

  const request = await prisma.serviceRequest.findFirst({
    where: { id, hotelId: req.staff.hotelId },
    include: {
      guest: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      hotel: { select: { id: true, name: true, contactEmail: true, contactPhone: true } },
    },
  });
  if (!request) throw new ApiError(404, 'Service request not found');

  const inquiry = extractContactInquiry(request);
  const recipientEmail = body.recipientEmail || inquiry?.email || request.guest?.email;
  if (!recipientEmail) {
    throw new ApiError(400, 'No guest email address is available for this inquiry');
  }

  const hotelName = request.hotel?.name || 'Dembel View International Hotel';
  const senderDisplay = inquiry?.name || `${request.guest?.firstName || 'Valued'} ${request.guest?.lastName || 'Guest'}`.trim();
  const replyFrom = process.env.SMTP_FROM || `${hotelName} <${request.hotel?.contactEmail || 'dembelviewinthotel@gmail.com'}>`;

  const html = `
    <div style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; color: #0F172A; max-width: 600px; margin: 0 auto;">
      <div style="background: #162436; border-bottom: 3px solid #C26D1F; color: #E89B4B; padding: 20px;">
        <h2 style="margin:0;">${escapeHtml(hotelName)}</h2>
        <p style="margin:4px 0 0; color:#F4F6F9; font-size:13px;">Response to Your Inquiry</p>
      </div>
      <div style="padding: 20px; border: 1px solid #DCE2EA; background: #F4F6F9; line-height: 1.6;">
        <p>Dear ${escapeHtml(senderDisplay)},</p>
        <div style="white-space: pre-line; margin: 16px 0;">${escapeHtml(body.message)}</div>
        ${
          inquiry?.message
            ? `<div style="margin-top: 20px; padding: 12px; background: #ffffff; border-left: 3px solid #C26D1F; font-size: 12px; color: #274060;">
                <strong>Your original message:</strong><br/>
                <span style="white-space: pre-line;">${escapeHtml(inquiry.message)}</span>
               </div>`
            : ''
        }
        <p style="margin-top: 20px; font-size: 13px; color: #274060;">
          Warm regards,<br/>
          <strong>${escapeHtml(req.staff.name || 'Front Desk Team')}</strong><br/>
          ${escapeHtml(hotelName)}${request.hotel?.contactPhone ? ` • ${escapeHtml(request.hotel.contactPhone)}` : ''}
        </p>
      </div>
    </div>
  `;

  const transporter = getMailTransport();
  await transporter.sendMail({
    from: replyFrom,
    to: recipientEmail,
    replyTo: request.hotel?.contactEmail || undefined,
    subject: body.subject,
    text: `Dear ${senderDisplay},\n\n${body.message}\n\nWarm regards,\n${req.staff.name || 'Front Desk Team'}\n${hotelName}`,
    html,
  });

  const repliedAtIso = new Date().toISOString();
  const baseNotes = String(request.notes || '')
    .split('•')
    .map((p) => p.trim())
    .filter((p) => p && !p.toLowerCase().startsWith('repliedat:') && !p.toLowerCase().startsWith('repliedby:'))
    .join(' • ');
  const nextNotes = [baseNotes, `RepliedAt: ${repliedAtIso}`, `RepliedBy: ${req.staff.name || 'Admin'}`]
    .filter(Boolean)
    .join(' • ');

  const shouldComplete = ['PENDING', 'ACCEPTED', 'ASSIGNED', 'IN_PROGRESS'].includes(request.status);
  const updated = await prisma.serviceRequest.update({
    where: { id },
    data: {
      notes: nextNotes,
      ...(shouldComplete
        ? {
            status: 'COMPLETED',
            completedAt: new Date(),
            completedById: req.staff.id,
          }
        : {}),
    },
    include: {
      guest: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
      department: { select: { id: true, name: true, code: true } },
      assignedStaff: { select: { id: true, name: true } },
    },
  });

  const updatedInquiry = extractContactInquiry(updated);
  emitServiceRequestUpdate({ ...updated, departmentCode: updated.department?.code, contactInquiry: updatedInquiry });

  logAudit({
    hotelId: req.staff.hotelId,
    staffId: req.staff.id,
    action: 'service_request.email_replied',
    resource: 'ServiceRequest',
    resourceId: id,
    details: { recipientEmail, subject: body.subject, smtpConfigured: isSmtpConfigured() },
  });

  res.json({
    success: true,
    data: {
      deliveredVia: isSmtpConfigured() ? 'smtp' : 'dev_preview',
      recipientEmail,
      subject: body.subject,
      serviceRequest: {
        ...updated,
        contactInquiry: updatedInquiry,
      },
    },
  });
});
