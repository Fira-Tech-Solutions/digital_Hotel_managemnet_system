const dns = require('dns');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const { getCachedHotelSnapshot } = require('./guestAgentCache.service');
const {
  INTERACTIONS_FUNCTION_TOOLS,
  executeAgentTool,
  prepareBookingForReview,
  resolveSyncCartPayload,
} = require('./guestAgentTools.service');

if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

const AMHARIC_CHAR_REGEX = /[\u1200-\u137F]/;

function detectLanguage(text, requestedLang = 'auto') {
  if (requestedLang === 'am') return 'am';
  if (requestedLang === 'en') return 'en';
  return AMHARIC_CHAR_REGEX.test(String(text || '')) ? 'am' : 'en';
}

function summarizeMissingBookingSlots(draft = {}) {
  const missing = [];
  if (!draft?.checkInDate || !draft?.checkOutDate) missing.push('checkInDate/checkOutDate');
  if (!draft?.selectedRoomTypeId && !draft?.roomTypeId) missing.push('roomTypeId');
  if (!draft?.adults) missing.push('adults');
  if (!draft?.guestType) missing.push('guestType');
  const fullName =
    draft?.primaryBooker?.fullName ||
    [draft?.primaryBooker?.firstName, draft?.primaryBooker?.lastName].filter(Boolean).join(' ').trim();
  if (!fullName) missing.push('fullName');
  const phone = String(draft?.primaryBooker?.phoneNumber || '').trim();
  if (!phone || phone === '+251') missing.push('phoneNumber');
  if (draft?.primaryBooker?.isAdult === false) missing.push('isAdultConfirmed');
  return missing;
}

function buildPreloadedSystemPrompt({ snapshot, source, page, language, context }) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const tomorrowIso = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const { hotel, roomTypes, menuItems, familyPlans } = snapshot;

  const lines = [
    `Today: ${todayIso} | Tomorrow: ${tomorrowIso}.`,
    `Hotel: "${hotel.name}" | Addr: ${hotel.address} | Tel: ${hotel.contactPhone} | Check-in 14:00, Check-out 11:00, Min age 18+.`,
    `Surface: ${source} (page: ${page || '/'}) | Language: ${language === 'am' ? 'Amharic (አማርኛ)' : 'English'}.`,
    '',
    'STRICT STYLE RULES:',
    '- Reply in 1 to 3 concise, natural sentences matching the guest language (English or Amharic).',
    '- NEVER output generic website manuals, bullet lists of all prices, or filler explanations.',
    '- Perform natural conversational slot-filling: ask ONLY for the next missing field(s).',
  ];

  if (source === 'PORTFOLIO') {
    const roomsCompact = roomTypes
      .map(
        (r) =>
          `${r.name} [id:${r.id}]: ${r.basePrice} ETB/night` +
          (r.usdBasePrice ? ` ($${r.usdBasePrice} USD)` : '') +
          `, cap ${r.maxCapacity}, sample rooms ${r.sampleRoomNumbers.slice(0, 4).join('/')}`
      )
      .join(' | ');
    const draft = context?.bookingDraft || {};
    const missingSlots = summarizeMissingBookingSlots(draft);

    lines.push(
      `ROOMS (cached, +10% SC & +15% VAT on total): ${roomsCompact}`,
      `CURRENT BOOKING DRAFT: ${JSON.stringify({
        checkInDate: draft.checkInDate || null,
        checkOutDate: draft.checkOutDate || null,
        roomTypeId: draft.selectedRoomTypeId || null,
        roomCount: draft.roomCount || 1,
        adults: draft.adults || null,
        guestType: draft.guestType || null,
        fullName:
          draft.primaryBooker?.fullName ||
          [draft.primaryBooker?.firstName, draft.primaryBooker?.lastName].filter(Boolean).join(' ').trim() ||
          null,
        phoneNumber: draft.primaryBooker?.phoneNumber && draft.primaryBooker.phoneNumber !== '+251'
          ? draft.primaryBooker.phoneNumber
          : null,
        isAdultConfirmed: draft.primaryBooker?.isAdult ?? true,
      })}`,
      `MISSING BOOKING SLOTS: ${missingSlots.length ? missingSlots.join(', ') : 'NONE — ready!'}`,
      'BOOKING SLOT RULES:',
      '- Required slots: checkInDate, checkOutDate, roomTypeId, adults, guestType (DOMESTIC=Ethiopian, FOREIGN_RESIDENT=Resident, INTERNATIONAL_TOURIST=International), fullName, phoneNumber (+251...). Assume primary guest is 18+ unless stated otherwise.',
      '- Smart room default: if guest says e.g. "2 adults" without naming a room tier, suggest & default roomTypeId to Standard Double Room with Balcony (or Standard Single for 1 adult) and ask ONLY for missing full name, phone (+251...), and residency in 1-2 short sentences.',
      '- Do NOT ask separately for email or age once checkInDate, checkOutDate, roomTypeId, adults, guestType, fullName, and phoneNumber are known!',
      '- Only call checkRoomAvailability/lookupBookingStatus/submitEventOrServiceInquiry when needed.',
      '- As SOON as checkInDate, checkOutDate, roomTypeId, adults, guestType, fullName, and phoneNumber are known, reply in 1 short sentence AND append EXACTLY on the last line:',
      '[[ACTION:{"type":"GO_TO_BOOKING_REVIEW","payload":{"checkInDate":"YYYY-MM-DD","checkOutDate":"YYYY-MM-DD","roomTypeId":"UUID","adults":2,"children":0,"guestType":"DOMESTIC","roomCount":1,"fullName":"...","phoneNumber":"+251...","email":"","isAdultConfirmed":true}}]]'
    );
  } else {
    const menuCompact = menuItems
      .map((m) => `${m.name} [id:${m.id}, ${m.price} ETB]`)
      .join(' | ');
    const promos = familyPlans.map((p) => `${p.code} (${p.discountPercent}% off)`).join(', ');
    const cartItems = Array.isArray(context?.cartState || context?.currentCart)
      ? (context.cartState || context.currentCart).map((c) => ({
          id: c.menuItemId || c.dish?.id,
          name: c.name || c.dish?.name,
          qty: c.quantity,
        }))
      : [];

    lines.push(
      `MENU ITEMS (cached ETB + 12.5% SC + 15% VAT): ${menuCompact}`,
      promos ? `FAMILY PLANS: ${promos}` : '',
      `TABLE QR TOKEN: ${context?.tableQrToken || 'none'} | CURRENT CART: ${JSON.stringify(cartItems)}`,
      'MENU SLOT RULES:',
      '- Answer in 1-2 short natural sentences using cached MENU ITEMS (zero extra lookup needed!).',
      '- Whenever the guest requests or confirms adding food/drinks, append EXACTLY on the last line:',
      '[[ACTION:{"type":"SYNC_CART_AND_CHECKOUT","payload":{"items":[{"menuItemId":"UUID","name":"...","quantity":1,"notes":""}],"openCheckout":false}}]]',
      '- Set "openCheckout":true whenever the guest says "checkout", "pay", "order now", or confirms placing the order.'
    );
  }

  lines.push(
    'Optionally put <=3 tap chips before [[ACTION:...]] as: [[CHIPS: Option 1 | Option 2]]'
  );

  return lines.filter(Boolean).join('\n');
}

function parseTrailingMarkers(fullText) {
  let clean = String(fullText || '');
  let parsedAction = null;
  let quickReplies = [];

  const actionIdx = clean.indexOf('[[ACTION:');
  if (actionIdx !== -1) {
    const afterAction = clean.slice(actionIdx + 9);
    const closeIdx = afterAction.indexOf(']]');
    if (closeIdx !== -1) {
      const jsonStr = afterAction.slice(0, closeIdx).trim();
      try {
        parsedAction = JSON.parse(jsonStr);
      } catch {
        // ignore malformed trailing JSON
      }
      clean = clean.slice(0, actionIdx) + afterAction.slice(closeIdx + 2);
    }
  }

  const chipsIdx = clean.indexOf('[[CHIPS:');
  if (chipsIdx !== -1) {
    const afterChips = clean.slice(chipsIdx + 8);
    const closeChipsIdx = afterChips.indexOf(']]');
    if (closeChipsIdx !== -1) {
      quickReplies = afterChips
        .slice(0, closeChipsIdx)
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3);
      clean = clean.slice(0, chipsIdx) + afterChips.slice(closeChipsIdx + 2);
    }
  }

  // Strip any partial unclosed marker if truncated
  const bracketIdx = clean.indexOf('[[');
  if (bracketIdx !== -1) {
    clean = clean.slice(0, bracketIdx);
  }

  return { text: clean.trim(), parsedAction, quickReplies };
}

/**
 * Emit text smoothly word-by-word for instant fallback streaming responses.
 */
async function streamTextChunks(text, sendSse) {
  const words = String(text || '').split(/(\s+)/);
  let buf = '';
  for (let i = 0; i < words.length; i += 1) {
    buf += words[i];
    if (i % 3 === 2 || i === words.length - 1) {
      sendSse('delta', { text: buf });
      buf = '';
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => setTimeout(r, 12));
    }
  }
}

/**
 * Stream a single Gemini Interactions API turn via SSE (`stream: true`).
 * Forwards safe visible text immediately via `delta` events while holding `[[...]]` markers.
 */
async function callGeminiInteractionsStream({ url, apiKey, body, onDelta }) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({ ...body, stream: true }),
    signal: AbortSignal.timeout(22000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    let msg = `Interactions SSE HTTP ${response.status}`;
    try {
      const parsed = JSON.parse(errText);
      msg = parsed?.error?.message || msg;
    } catch {
      if (errText) msg = errText.slice(0, 200);
    }
    const err = new Error(msg);
    err.status = response.status;
    throw err;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let sseBuffer = '';
  let interactionId = null;
  let interactionStatus = 'completed';
  let fullRawText = '';
  let safeHoldBuf = '';
  let suppressMarkers = false;
  const functionCallsByIndex = new Map();

  const flushSafeDelta = (chunk) => {
    if (!chunk || suppressMarkers) return;
    safeHoldBuf += chunk;
    const markerIdx = safeHoldBuf.indexOf('[[');
    if (markerIdx !== -1) {
      const before = safeHoldBuf.slice(0, markerIdx);
      if (before) onDelta(before);
      safeHoldBuf = '';
      suppressMarkers = true;
      return;
    }
    // Hold up to 1 trailing '[' in case '[[' spans two chunks
    if (safeHoldBuf.endsWith('[')) {
      const emitNow = safeHoldBuf.slice(0, -1);
      if (emitNow) onDelta(emitNow);
      safeHoldBuf = '[';
    } else {
      onDelta(safeHoldBuf);
      safeHoldBuf = '';
    }
  };

  const processEventBlock = (block) => {
    const dataLines = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length === 0) return;
    const dataStr = dataLines.join('\n').trim();
    if (!dataStr || dataStr === '[DONE]') return;

    let evt;
    try {
      evt = JSON.parse(dataStr);
    } catch {
      return;
    }

    const evtType = evt.event_type;
    if (evtType === 'interaction.created' && evt.interaction?.id) {
      interactionId = evt.interaction.id;
    } else if (evtType === 'interaction.status_update' && evt.status) {
      interactionStatus = evt.status;
    } else if (evtType === 'interaction.completed' && evt.interaction) {
      interactionId = evt.interaction.id || interactionId;
      interactionStatus = evt.interaction.status || interactionStatus;
    } else if (evtType === 'step.start' && evt.step?.type === 'function_call') {
      functionCallsByIndex.set(evt.index, {
        id: evt.step.id || `call_${evt.index}`,
        name: evt.step.name || '',
        arguments: evt.step.arguments || {},
      });
    } else if (evtType === 'step.delta' && evt.delta) {
      if (evt.delta.type === 'text' && typeof evt.delta.text === 'string') {
        fullRawText += evt.delta.text;
        flushSafeDelta(evt.delta.text);
      } else if (evt.delta.type === 'function_call') {
        const cur = functionCallsByIndex.get(evt.index) || {
          id: evt.delta.id || `call_${evt.index}`,
          name: '',
          arguments: {},
        };
        if (evt.delta.name) cur.name = evt.delta.name;
        if (evt.delta.id) cur.id = evt.delta.id;
        if (evt.delta.arguments) {
          cur.arguments =
            typeof evt.delta.arguments === 'object'
              ? { ...cur.arguments, ...evt.delta.arguments }
              : evt.delta.arguments;
        }
        functionCallsByIndex.set(evt.index, cur);
      }
    }
  };

  // eslint-disable-next-line no-constant-condition
  while (true) {
    // eslint-disable-next-line no-await-in-loop
    const { done, value } = await reader.read();
    if (done) break;
    sseBuffer += decoder.decode(value, { stream: true });
    sseBuffer = sseBuffer.replace(/\r\n/g, '\n');

    let sepIdx;
    while ((sepIdx = sseBuffer.indexOf('\n\n')) !== -1) {
      const block = sseBuffer.slice(0, sepIdx);
      sseBuffer = sseBuffer.slice(sepIdx + 2);
      processEventBlock(block);
    }
  }

  if (sseBuffer.trim()) {
    processEventBlock(sseBuffer);
  }
  if (safeHoldBuf && !suppressMarkers && safeHoldBuf !== '[') {
    onDelta(safeHoldBuf);
  }

  const functionCalls = Array.from(functionCallsByIndex.values()).filter((fc) => Boolean(fc.name));
  return {
    interactionId,
    status: interactionStatus,
    fullRawText,
    functionCalls,
  };
}

/**
 * Deterministic instant fallback when external LLM key is absent or unavailable.
 */
async function runDeterministicStreamFallback({
  snapshot,
  session,
  message,
  language,
  context,
  sendSse,
}) {
  const lower = String(message || '').toLowerCase();
  const metadata = session.metadata && typeof session.metadata === 'object' ? { ...session.metadata } : {};
  const source = context.source === 'MENU' ? 'MENU' : 'PORTFOLIO';

  if (source === 'MENU') {
    const matched = [];
    for (const item of snapshot.menuItems) {
      const words = item.name.toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
      if (lower.includes(item.name.toLowerCase()) || words.some((w) => lower.includes(w))) {
        const qtyMatch = lower.match(new RegExp(`(\\d+)\\s*(?:x\\s*)?(?:${words.join('|')})`, 'i'));
        matched.push({
          menuItemId: item.id,
          name: item.name,
          quantity: qtyMatch ? Math.max(1, parseInt(qtyMatch[1], 10)) : 1,
        });
      }
    }

    if (matched.length > 0) {
      const openCheckout = /\b(checkout|pay|order|submit|place|confirm)\b/i.test(lower);
      const action = resolveSyncCartPayload({ items: matched, openCheckout }, snapshot.menuItems);
      const summary = action.payload.items.map((i) => `${i.quantity}x ${i.name}`).join(' and ');
      const reply = openCheckout
        ? `Added ${summary} to your order — opening checkout now!`
        : `Added ${summary} to your cart. Ready to checkout whenever you are!`;
      await streamTextChunks(reply, sendSse);
      sendSse('action', action);
      return {
        reply,
        richCards: [],
        uiActions: [action],
        quickReplies: openCheckout ? [] : ['Checkout & Pay'],
        metadataPatch: {},
      };
    }

    const reply =
      language === 'am'
        ? 'ምን አይነት ምግብ ወይም መጠጥ ልጨምርልዎ? ቡና፣ ጥብስ ወይም ቁርስ ይጠይቁ።'
        : 'What dishes or drinks would you like me to add to your order?';
    await streamTextChunks(reply, sendSse);
    return {
      reply,
      richCards: [],
      uiActions: [],
      quickReplies: ['Add 2 coffees and 1 tibs to my order and checkout', 'Ethiopian dishes'],
      metadataPatch: {},
    };
  }

  // PORTFOLIO slot-filling state
  const pending = { ...(metadata.streamSlots || {}) };
  if (context.bookingDraft?.selectedRoomTypeId && !pending.roomTypeId) {
    pending.roomTypeId = context.bookingDraft.selectedRoomTypeId;
  }

  const now = new Date();
  const toIso = (d) => d.toISOString().slice(0, 10);
  const isoDates = String(message).match(/\b(20\d{2}-\d{2}-\d{2})\b/g);
  if (isoDates && isoDates.length >= 2) {
    pending.checkInDate = isoDates[0];
    pending.checkOutDate = isoDates[1];
  } else if (/\btomorrow\b/i.test(lower)) {
    const nMatch = lower.match(/(\d+)\s*night/i);
    const nights = nMatch ? Math.max(1, parseInt(nMatch[1], 10)) : 1;
    const cIn = new Date(now.getTime() + 86400000);
    const cOut = new Date(cIn.getTime() + nights * 86400000);
    pending.checkInDate = toIso(cIn);
    pending.checkOutDate = toIso(cOut);
  } else if (/\btonight|today\b/i.test(lower)) {
    const nMatch = lower.match(/(\d+)\s*night/i);
    const nights = nMatch ? Math.max(1, parseInt(nMatch[1], 10)) : 1;
    pending.checkInDate = toIso(now);
    pending.checkOutDate = toIso(new Date(now.getTime() + nights * 86400000));
  }

  const adultsMatch = lower.match(/(\d+)\s*(?:adult|adults|guest|guests)/i);
  if (adultsMatch) pending.adults = Math.max(1, parseInt(adultsMatch[1], 10));

  if (/\bdeluxe\b/i.test(lower)) {
    pending.roomTypeId = snapshot.roomTypes.find((r) => /deluxe/i.test(r.name))?.id || pending.roomTypeId;
  } else if (/\bdouble|balcony\b/i.test(lower)) {
    pending.roomTypeId = snapshot.roomTypes.find((r) => /double/i.test(r.name))?.id || pending.roomTypeId;
  } else if (/\bsingle\b/i.test(lower)) {
    pending.roomTypeId = snapshot.roomTypes.find((r) => /single/i.test(r.name))?.id || pending.roomTypeId;
  } else if (!pending.roomTypeId && (pending.adults || 1) >= 2 && pending.checkInDate) {
    pending.roomTypeId = snapshot.roomTypes.find((r) => /double/i.test(r.name))?.id || snapshot.roomTypes[0]?.id;
  }

  if (/\b(tourist|international|foreign\s*visitor|usd)\b/i.test(lower)) {
    pending.guestType = 'INTERNATIONAL_TOURIST';
  } else if (/\b(foreign\s*resident|resident)\b/i.test(lower)) {
    pending.guestType = 'FOREIGN_RESIDENT';
  } else if (/\b(domestic|ethiopian|local|etb|citizen)\b/i.test(lower)) {
    pending.guestType = 'DOMESTIC';
  }

  const phoneMatch = String(message).match(/(?:\+?251|0)[79]\d{8}|\+[1-9]\d{7,14}/);
  if (phoneMatch) pending.phoneNumber = phoneMatch[0];

  const emailMatch = String(message).match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  if (emailMatch) pending.email = emailMatch[0];

  const cleanTextForName = String(message)
    .replace(/(?:\+?251|0)[79]\d{8}|\+[1-9]\d{7,14}/g, '')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '')
    .replace(/\b(domestic|ethiopian|resident|foreign|international|tourist|local|etb|usd|i am|my name is|for)\b/gi, '')
    .replace(/[,|•-]+/g, ' ')
    .trim();
  if (/^[A-Za-z]{2,}(?:\s+[A-Za-z]{2,}){1,2}$/.test(cleanTextForName)) {
    pending.fullName = cleanTextForName;
  }

  const ready =
    pending.checkInDate &&
    pending.checkOutDate &&
    pending.roomTypeId &&
    pending.fullName &&
    pending.phoneNumber;

  if (ready) {
    const res = await prepareBookingForReview(
      {
        roomTypeId: pending.roomTypeId,
        checkInDate: pending.checkInDate,
        checkOutDate: pending.checkOutDate,
        adults: pending.adults || 2,
        children: 0,
        guestType: pending.guestType || 'DOMESTIC',
        roomCount: 1,
        fullName: pending.fullName,
        phoneNumber: pending.phoneNumber,
        email: pending.email || '',
        isAdultConfirmed: true,
      },
      { hotelId: snapshot.hotel.id }
    );
    const goAction = res.uiActions.find((a) => a.type === 'GO_TO_BOOKING_REVIEW');
    const reviewCard = res.richCards[0];
    const r = reviewCard.data;
    const reply = `All set, ${pending.fullName.split(' ')[0]}! Taking you to Review & Pay for ${r.roomTypeName} (${r.nights} night, ${r.totalPayable.toLocaleString()} ${r.currency}).`;
    await streamTextChunks(reply, sendSse);
    if (reviewCard) sendSse('card', reviewCard);
    if (goAction) sendSse('action', goAction);
    return {
      reply,
      richCards: res.richCards,
      uiActions: [goAction],
      quickReplies: [],
      metadataPatch: { streamSlots: null },
    };
  }

  let reply = 'When would you like to check in, and for how many guests?';
  let quickReplies = ['Tomorrow · 1 night · 2 adults', 'Tonight · 1 night'];
  if (pending.checkInDate && (!pending.fullName || !pending.phoneNumber || !pending.guestType)) {
    const rt = snapshot.roomTypes.find((r) => r.id === pending.roomTypeId) || snapshot.roomTypes[0];
    reply = `Our ${rt.name} (${rt.basePrice.toLocaleString()} ETB/night) is ready for ${pending.checkInDate} → ${pending.checkOutDate}. May I have your full name, phone (+251...), and residency (Ethiopian or International)?`;
    quickReplies = [];
  }

  await streamTextChunks(reply, sendSse);
  return {
    reply,
    richCards: [],
    uiActions: [],
    quickReplies,
    metadataPatch: { streamSlots: pending },
  };
}

/**
 * Main streaming SSE handler for POST /api/public/agent/stream
 */
async function streamGuestAgentChat({
  sessionId,
  message,
  language = 'auto',
  context = {},
  reqMeta = {},
  sendSse,
}) {
  const snapshot = await getCachedHotelSnapshot();
  if (!snapshot?.hotel) throw new ApiError(404, 'Hotel not configured yet');

  const resolvedLang = detectLanguage(message, language);
  const source = context.source === 'MENU' ? 'MENU' : 'PORTFOLIO';

  let session = sessionId
    ? await prisma.agentSession.findUnique({ where: { id: sessionId } })
    : null;

  if (!session) {
    session = await prisma.agentSession.create({
      data: {
        hotelId: snapshot.hotel.id,
        source,
        language: resolvedLang,
        tableQrToken: context.tableQrToken || null,
        lastPage: context.page || '/',
        metadata: {},
      },
    });
  } else {
    session = await prisma.agentSession.update({
      where: { id: session.id },
      data: {
        source,
        language: resolvedLang,
        tableQrToken: context.tableQrToken || session.tableQrToken,
        lastPage: context.page || session.lastPage,
      },
    });
  }

  // Send immediate SSE session handshake before model tokens arrive
  sendSse('session', { sessionId: session.id, language: resolvedLang });

  await prisma.agentMessage.create({
    data: {
      sessionId: session.id,
      role: 'user',
      content: message,
    },
  });

  const historyMessages = await prisma.agentMessage.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: 'asc' },
    take: 12,
  });

  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
  const interactionsUrl =
    process.env.AI_INTERACTIONS_URL ||
    'https://generativelanguage.googleapis.com/v1beta/interactions';

  let outcome = null;

  if (apiKey) {
    let model = process.env.AI_MODEL || 'gemini-3.5-flash-lite';
    const systemInstruction = buildPreloadedSystemPrompt({
      snapshot,
      source,
      page: context.page,
      language: resolvedLang,
      context,
    });

    const prevInteractionId = session.metadata?.lastInteractionId || null;
    const collectedCards = [];
    const collectedActions = [];
    let latestInteractionId = prevInteractionId;
    let finalRawText = '';

    // Attach tools ONLY when message requires external DB mutation/lookup beyond 60s cached context
    const lowerMsg = String(message || '').toLowerCase();
    const needsTools =
      /\b(htl-20\d{2}|lookup|find my booking|status|otp|conference|event|catering|workshop|submit inquiry)\b/i.test(
        lowerMsg
      );
    const activeTools = needsTools
      ? INTERACTIONS_FUNCTION_TOOLS.filter((t) =>
          ['lookupBookingStatus', 'submitEventOrServiceInquiry', 'checkRoomAvailability'].includes(t.name)
        )
      : undefined;

    let initialInput = message;
    if (!prevInteractionId && historyMessages.length > 1) {
      const priorTranscript = historyMessages
        .slice(0, -1)
        .slice(-6)
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m) => `${m.role === 'assistant' ? 'Assistant' : 'Guest'}: ${m.content}`)
        .join('\n');
      if (priorTranscript) {
        initialInput = `Conversation so far:\n${priorTranscript}\n\nGuest: ${message}`;
      }
    }

    const toolCtx = {
      hotelId: snapshot.hotel.id,
      tableQrToken: context.tableQrToken || session.tableQrToken || null,
      origin: reqMeta.origin,
      ip: reqMeta.ip,
      userAgent: reqMeta.userAgent,
    };

    try {
      let currentBody = {
        model,
        system_instruction: systemInstruction,
        input: initialInput,
        ...(activeTools && activeTools.length > 0 ? { tools: activeTools } : {}),
        generation_config: {
          max_output_tokens: 550,
          ...(model.includes('hydrogen') ? { thinking_level: 'low' } : {}),
        },
        ...(prevInteractionId ? { previous_interaction_id: prevInteractionId } : {}),
      };

      for (let step = 0; step < 4; step += 1) {
        let streamRes;
        try {
          // eslint-disable-next-line no-await-in-loop
          streamRes = await callGeminiInteractionsStream({
            url: interactionsUrl,
            apiKey,
            body: currentBody,
            onDelta: (text) => sendSse('delta', { text }),
          });
        } catch (err) {
          // Auto-fallback to gemini-3.5-flash-lite if configured model is deprecated on key
          if (err.status === 404 && model !== 'gemini-3.5-flash-lite') {
            model = 'gemini-3.5-flash-lite';
            currentBody = {
              ...currentBody,
              model,
              generation_config: { max_output_tokens: 550 },
            };
            // eslint-disable-next-line no-await-in-loop
            streamRes = await callGeminiInteractionsStream({
              url: interactionsUrl,
              apiKey,
              body: currentBody,
              onDelta: (text) => sendSse('delta', { text }),
            });
          } else {
            throw err;
          }
        }

        if (streamRes.interactionId) {
          latestInteractionId = streamRes.interactionId;
        }
        if (streamRes.fullRawText) {
          finalRawText += streamRes.fullRawText;
        }

        if (!streamRes.functionCalls.length || streamRes.status === 'completed') {
          break;
        }

        const functionResults = [];
        for (const fc of streamRes.functionCalls) {
          const mergedArgs = { ...(fc.arguments || {}) };
          if (fc.name === 'placeDiningOrder' && !mergedArgs.tableQrToken && toolCtx.tableQrToken) {
            mergedArgs.tableQrToken = toolCtx.tableQrToken;
          }
          try {
            // eslint-disable-next-line no-await-in-loop
            const res = await executeAgentTool({
              name: fc.name,
              args: mergedArgs,
              sessionId: session.id,
              hotelId: snapshot.hotel.id,
              ctx: toolCtx,
            });
            if (Array.isArray(res.richCards)) {
              for (const c of res.richCards) {
                collectedCards.push(c);
                sendSse('card', c);
              }
            }
            if (Array.isArray(res.uiActions)) {
              for (const a of res.uiActions) {
                collectedActions.push(a);
                sendSse('action', a);
              }
            }
            functionResults.push({
              type: 'function_result',
              call_id: fc.id,
              name: fc.name,
              result: JSON.stringify({ ok: true, data: res.toolData }),
            });
          } catch (toolErr) {
            functionResults.push({
              type: 'function_result',
              call_id: fc.id,
              name: fc.name,
              is_error: true,
              result: JSON.stringify({ ok: false, error: toolErr.message || 'Tool failed' }),
            });
          }
        }

        currentBody = {
          model,
          previous_interaction_id: streamRes.interactionId,
          tools: INTERACTIONS_FUNCTION_TOOLS,
          generation_config: { max_output_tokens: 550 },
          input: functionResults,
        };
      }

      const parsed = parseTrailingMarkers(finalRawText);

      // Process inline trailing [[ACTION:...]] from zero-roundtrip streaming turn
      if (parsed.parsedAction?.type === 'GO_TO_BOOKING_REVIEW') {
        try {
          const reviewRes = await prepareBookingForReview(parsed.parsedAction.payload || {}, {
            hotelId: snapshot.hotel.id,
          });
          for (const c of reviewRes.richCards) {
            collectedCards.push(c);
            sendSse('card', c);
          }
          for (const a of reviewRes.uiActions) {
            if (a.type === 'GO_TO_BOOKING_REVIEW') {
              collectedActions.push(a);
              if (!parsed.text) {
                const r = reviewRes.richCards[0]?.data;
                const fallbackMsg = r
                  ? `All set! Taking you to Review & Pay for ${r.roomTypeName} (${r.totalPayable.toLocaleString()} ${r.currency}).`
                  : 'All set! Taking you to Review & Pay now.';
                parsed.text = fallbackMsg;
                sendSse('delta', { text: fallbackMsg });
              }
              sendSse('action', a);
            }
          }
        } catch (actionErr) {
          // If model emitted GO_TO_BOOKING_REVIEW prematurely with incomplete/fake slots, ask cleanly
          const fixNote = `\n${actionErr.message}`;
          sendSse('delta', { text: fixNote });
          parsed.text += fixNote;
        }
      } else if (parsed.parsedAction?.type === 'SYNC_CART_AND_CHECKOUT') {
        const cartAction = resolveSyncCartPayload(
          parsed.parsedAction.payload || {},
          snapshot.menuItems
        );
        if (cartAction.payload.items.length > 0) {
          collectedActions.push(cartAction);
          sendSse('action', cartAction);
        }
      }

      if (parsed.text || collectedActions.length > 0 || collectedCards.length > 0) {
        if (parsed.quickReplies.length > 0) {
          sendSse('quick_replies', { quickReplies: parsed.quickReplies });
        }
        outcome = {
          reply: parsed.text || 'Done — updated for you.',
          richCards: collectedCards,
          uiActions: collectedActions,
          quickReplies: parsed.quickReplies,
          metadataPatch: latestInteractionId ? { lastInteractionId: latestInteractionId } : {},
        };
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('[GuestAgentStream] Gemini SSE fallback triggered:', err.message);
    }
  }

  if (!outcome) {
    outcome = await runDeterministicStreamFallback({
      snapshot,
      session,
      message,
      language: resolvedLang,
      context: { ...context, source },
      sendSse,
    });
    if (outcome.quickReplies?.length > 0) {
      sendSse('quick_replies', { quickReplies: outcome.quickReplies });
    }
  }

  if (outcome.metadataPatch && Object.keys(outcome.metadataPatch).length > 0) {
    const nextMeta = {
      ...(session.metadata && typeof session.metadata === 'object' ? session.metadata : {}),
      ...outcome.metadataPatch,
    };
    for (const [k, v] of Object.entries(nextMeta)) {
      if (v === null) delete nextMeta[k];
    }
    await prisma.agentSession.update({
      where: { id: session.id },
      data: { metadata: nextMeta },
    });
  }

  await prisma.agentMessage.create({
    data: {
      sessionId: session.id,
      role: 'assistant',
      content: outcome.reply,
      richCards: outcome.richCards || [],
      uiActions: outcome.uiActions || [],
    },
  });

  sendSse('done', {
    sessionId: session.id,
    language: resolvedLang,
    reply: outcome.reply,
  });
}

module.exports = {
  streamGuestAgentChat,
};
