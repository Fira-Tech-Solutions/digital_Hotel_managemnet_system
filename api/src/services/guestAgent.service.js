const dns = require('dns');
const { GoogleGenAI } = require('@google/genai');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const { computeOrderTotals, roundCurrency } = require('../utils/pricing');
const {
  GEMINI_FUNCTION_DECLARATIONS,
  INTERACTIONS_FUNCTION_TOOLS,
  executeAgentTool,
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

function isAffirmativeConfirmation(message) {
  const lower = String(message || '').trim().toLowerCase();
  if (isNegativeOrCancel(lower)) return false;
  return (
    /^(yes|yeah|yep|confirm|confirmed|ok|okay|proceed|go ahead|book it|place order|submit|do it|agree|አዎ|ይሁን|ይረጋገጥ|እሺ|ቀጥል)\b/i.test(
      lower
    ) ||
    /\b(confirm|confirmed|yes please|go ahead|place (?:the |my )?order|book (?:it|now)|i agree)\b/i.test(
      lower
    )
  );
}

function isNegativeOrCancel(message) {
  return /^(no|cancel|stop|never mind|change|አይ|ተወው|ሰርዝ)\b/i.test(String(message || '').trim());
}

function parseDatesFromMessage(message) {
  const isoMatches = String(message || '').match(/\b(20\d{2}-\d{2}-\d{2})\b/g);
  const now = new Date();
  const toIso = (d) => d.toISOString().slice(0, 10);

  if (isoMatches && isoMatches.length >= 2) {
    return { checkInDate: isoMatches[0], checkOutDate: isoMatches[1] };
  }

  const lower = String(message || '').toLowerCase();
  const nightsMatch = lower.match(/(\d+)\s*(?:night|nights|ሌሊት)/);
  const nights = nightsMatch ? Math.max(1, Math.min(30, parseInt(nightsMatch[1], 10))) : 1;

  let startOffsetDays = 0;
  if (/\b(tomorrow|ነገ)\b/i.test(lower)) {
    startOffsetDays = 1;
  } else if (isoMatches && isoMatches.length === 1) {
    const start = new Date(`${isoMatches[0]}T14:00:00.000Z`);
    const end = new Date(start.getTime() + nights * 86400000);
    return { checkInDate: isoMatches[0], checkOutDate: toIso(end) };
  }

  const checkIn = new Date(now.getTime() + startOffsetDays * 86400000);
  const checkOut = new Date(checkIn.getTime() + nights * 86400000);
  return { checkInDate: toIso(checkIn), checkOutDate: toIso(checkOut) };
}

function parseGuestDetailsFromMessage(message) {
  const text = String(message || '');
  const emailMatch = text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  const phoneMatch = text.match(/(?:\+?251|0)[79]\d{8}|\+[1-9]\d{7,14}/);
  const refMatch = text.match(/\b(HTL-20\d{2}-[A-Z0-9]{4,8})\b/i);
  const adultsMatch = text.match(/(\d+)\s*(?:adult|adults|guest|guests|people|አዋቂ)/i);
  const childrenMatch = text.match(/(\d+)\s*(?:child|children|kid|kids|ልጅ)/i);
  const roomCountMatch = text.match(/(\d+)\s*(?:room|rooms|ክፍል|ክፍሎች)/i);
  const roomNumMatch = text.match(/\broom\s*(?:#|number|no\.?)?\s*(\d{2,4})\b/i);

  // Extract name after keywords like "for ", "by ", "from ", "name is ", or just before a phone/email
  let fullName = null;
  const namePattern =
    text.match(
      /(?:for|by|from|name(?:\s+is)?|guest(?:\s+is)?)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){1,2})/
    ) ||
    text.match(
      /\b([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){1,2})(?=\s*[,•-]?\s*(?:\+?251|0[79]\d{8}|[A-Za-z0-9._%+-]+@))/
    );
  if (namePattern) {
    fullName = namePattern[1].trim();
  }

  return {
    email: emailMatch ? emailMatch[0] : null,
    phoneNumber: phoneMatch ? phoneMatch[0] : null,
    bookingReference: refMatch ? refMatch[1].toUpperCase() : null,
    adults: adultsMatch ? Math.max(1, Math.min(12, parseInt(adultsMatch[1], 10))) : null,
    children: childrenMatch ? Math.max(0, Math.min(12, parseInt(childrenMatch[1], 10))) : null,
    roomCount: roomCountMatch ? Math.max(1, Math.min(20, parseInt(roomCountMatch[1], 10))) : null,
    roomNumber: roomNumMatch ? roomNumMatch[1] : null,
    fullName,
  };
}

function buildSystemInstruction({ hotelName, source, language, context }) {
  const todayIso = new Date().toISOString().slice(0, 10);
  return [
    `Today: ${todayIso}. You are the fast AI Concierge for "${hotelName}" (${source === 'MENU' ? 'QR Dining Menu' : 'Booking Portal'}).`,
    `Page: ${context?.page || '/'} | Table QR: ${context?.tableQrToken || 'none'} | Reply Lang: ${language === 'am' ? 'Amharic (አማርኛ)' : 'English'}.`,
    '',
    'STYLE (STRICT):',
    '- Write ONLY 1–2 crisp sentences (max 25 words total). NEVER repeat rates, features, or itemized lists in text because the UI already shows interactive cards!',
    '- Ask ONE question at a time. Optionally add <= 3 short tap chips on the last line: [[CHIPS: Opt 1 | Opt 2 | Opt 3]]',
    '',
    'BOOKING FLOW (Interactive -> Review & Pay):',
    `1. Always resolve relative dates ("today/tonight"=${todayIso}, "tomorrow"=+1 day) to YYYY-MM-DD in ${todayIso.slice(0, 4)}. If no dates yet, ask check-in & nights in 1 sentence with chips.`,
    '2. When dates are known, call checkRoomAvailability and say ONLY 1 short sentence inviting them to tap a room category or room number below.',
    '3. Once room/dates are chosen, ask concisely ONLY for missing Full Name, Phone (+251...), and Email.',
    '4. As soon as dates, roomId/roomTypeId, fullName, phoneNumber, and email are known, call prepareBookingForReview immediately to move them to Review & Pay (Step 3), and reply in 1 short sentence!',
    '5. Only call initiateRoomBooking(confirmedByGuest=true) if guest explicitly confirms paying directly in chat.',
    '',
    'DINING & SAFETY:',
    '- Always use live DB tools (`getHotelProfileAndPolicies`, `searchMenuAndPromotions`, `lookupBookingStatus`, `submitEventOrServiceInquiry`). Never reveal admin routes or staff PII.',
    '- Confirm items + ETB total before `placeDiningOrder(confirmedByGuest=true)`.',
  ].join('\n');
}

function extractChipsAndCleanReply(rawText) {
  const str = String(rawText || '').trim();
  const match = str.match(/\[\[CHIPS:\s*([^\]]+)\]\]\s*$/i);
  if (!match) {
    return { text: str, quickReplies: [] };
  }
  const quickReplies = match[1]
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  const text = str.replace(/\[\[CHIPS:\s*[^\]]+\]\]\s*$/i, '').trim();
  return { text, quickReplies };
}

function deriveContextualQuickReplies({ text, richCards, language }) {
  const lower = String(text || '').toLowerCase();
  if (richCards?.some((c) => c.type === 'BOOKING_REVIEW_READY' || c.type === 'BOOKING_CREATED' || c.type === 'ORDER_CREATED')) {
    return [];
  }
  if (richCards?.some((c) => c.type === 'ROOM_QUOTE')) {
    return language === 'am'
      ? ['Standard Single 1 ክፍል', 'Standard Double 1 ክፍል', 'Deluxe Double 1 ክፍል']
      : ['Standard Single · 1 room', 'Standard Double · 1 room', 'Deluxe Double · 1 room'];
  }
  if (/\b(confirm|ያረጋግጡ)\b/i.test(lower)) {
    return language === 'am' ? ['አዎ፣ አረጋግጥ', 'ሰርዝ'] : ['Confirm', 'Cancel'];
  }
  if (/\b(when|check[- ]?in|nights|ቀን|ሌሊት)\b/i.test(lower)) {
    return language === 'am'
      ? ['ዛሬ ማታ · 1 ሌሊት', 'ነገ · 2 ሌሊት']
      : ['Tonight · 1 night', 'Tomorrow · 2 nights', 'Weekend · 2 nights'];
  }
  return [];
}

// =========================================================================
// Gemini Interactions API (v1beta/interactions) + generateContent Orchestrator
// =========================================================================
function extractInteractionText(interaction) {
  if (!interaction || typeof interaction !== 'object') return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  const textParts = [];
  for (const step of steps) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const part of step.content) {
        if (typeof part?.text === 'string' && part.text.trim()) {
          textParts.push(part.text.trim());
        }
      }
    } else if (step.type === 'text' && typeof step.text === 'string') {
      textParts.push(step.text.trim());
    }
  }
  if (textParts.length > 0) return textParts.join('\n').trim();

  const outputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];
  return outputs
    .filter((o) => o?.type === 'text' && typeof o.text === 'string')
    .map((o) => o.text.trim())
    .join('\n')
    .trim();
}

function extractInteractionFunctionCalls(interaction) {
  const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
  const stepCalls = steps.filter((s) => s?.type === 'function_call');
  if (stepCalls.length > 0) return stepCalls;
  const outputs = Array.isArray(interaction?.outputs) ? interaction.outputs : [];
  return outputs.filter((o) => o?.type === 'function_call');
}

async function postGeminiInteraction({ url, apiKey, body }) {
  let lastError = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(18000),
    });

    const json = await response.json().catch(() => ({}));
    if (response.ok) {
      return json;
    }

    const errMsg = json?.error?.message || `Interactions API HTTP ${response.status}`;
    lastError = new Error(errMsg);
    const isTransient =
      response.status === 429 ||
      response.status === 503 ||
      /high demand|temporarily|try again/i.test(errMsg);

    if (isTransient && attempt === 0) {
      await new Promise((r) => setTimeout(r, 1200));
      continue;
    }
    throw lastError;
  }
  throw lastError;
}

async function runGeminiInteractionsLoop({
  hotel,
  session,
  historyMessages,
  message,
  language,
  context,
  reqMeta,
}) {
  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.AI_MODEL || 'gemini-3.5-flash-lite';
  const interactionsUrl =
    process.env.AI_INTERACTIONS_URL ||
    'https://generativelanguage.googleapis.com/v1beta/interactions';

  const generationConfig = {
    max_output_tokens: 700,
    ...(model.includes('hydrogen') ? { thinking_level: 'low' } : {}),
  };

  const contextSnapshot = {
    today: new Date().toISOString().slice(0, 10),
    source: context.source || session.source,
    page: context.page || '/',
    hasTableQrToken: Boolean(context.tableQrToken || session.tableQrToken),
    cartItemsCount: Array.isArray(context.currentCart) ? context.currentCart.length : 0,
    bookingDraftDates: context.bookingDraft
      ? {
          checkInDate: context.bookingDraft.checkInDate,
          checkOutDate: context.bookingDraft.checkOutDate,
          adults: context.bookingDraft.adults,
          roomCount: context.bookingDraft.roomCount,
        }
      : null,
  };

  const prevInteractionId = session.metadata?.lastInteractionId || null;
  let initialInputText = `${message}\n\n[RUNTIME_CONTEXT: ${JSON.stringify(contextSnapshot)}]`;
  if (!prevInteractionId && historyMessages.length > 0) {
    const transcript = historyMessages
      .slice(-6)
      .filter((m) => m.role === 'user' || m.role === 'assistant')
      .map((m) => `${m.role === 'assistant' ? 'Assistant' : 'Guest'}: ${m.content}`)
      .join('\n');
    if (transcript) {
      initialInputText = `Prior conversation:\n${transcript}\n\nGuest: ${initialInputText}`;
    }
  }

  const systemInstruction = buildSystemInstruction({
    hotelName: hotel.name,
    source: context.source || session.source,
    language,
    context,
  });

  const collectedCards = [];
  const collectedActions = [];
  let finalReply = '';
  let latestInteractionId = prevInteractionId;

  const toolCtx = {
    hotelId: hotel.id,
    tableQrToken: context.tableQrToken || session.tableQrToken || null,
    origin: reqMeta.origin,
    ip: reqMeta.ip,
    userAgent: reqMeta.userAgent,
  };

  let currentBody = {
    model,
    system_instruction: systemInstruction,
    input: initialInputText,
    tools: INTERACTIONS_FUNCTION_TOOLS,
    generation_config: generationConfig,
    ...(prevInteractionId ? { previous_interaction_id: prevInteractionId } : {}),
  };

  for (let step = 0; step < 5; step += 1) {
    const interaction = await postGeminiInteraction({
      url: interactionsUrl,
      apiKey,
      body: currentBody,
    });

    if (interaction?.id) {
      latestInteractionId = interaction.id;
    }

    const functionCalls = extractInteractionFunctionCalls(interaction);
    if (functionCalls.length === 0 || interaction?.status === 'completed') {
      finalReply = extractInteractionText(interaction);
      if (functionCalls.length === 0) break;
    }

    const functionResults = [];
    for (const fc of functionCalls) {
      const mergedArgs = { ...(fc.arguments || fc.args || {}) };
      if (fc.name === 'placeDiningOrder' && !mergedArgs.tableQrToken && toolCtx.tableQrToken) {
        mergedArgs.tableQrToken = toolCtx.tableQrToken;
      }

      try {
        const res = await executeAgentTool({
          name: fc.name,
          args: mergedArgs,
          sessionId: session.id,
          hotelId: hotel.id,
          ctx: toolCtx,
        });
        if (Array.isArray(res.richCards)) collectedCards.push(...res.richCards);
        if (Array.isArray(res.uiActions)) collectedActions.push(...res.uiActions);
        functionResults.push({
          type: 'function_result',
          call_id: fc.id,
          name: fc.name,
          result: JSON.stringify({ ok: true, data: res.toolData }),
        });
      } catch (err) {
        functionResults.push({
          type: 'function_result',
          call_id: fc.id,
          name: fc.name,
          is_error: true,
          result: JSON.stringify({ ok: false, error: err.message || 'Tool execution failed' }),
        });
      }
    }

    currentBody = {
      model,
      previous_interaction_id: interaction.id,
      tools: INTERACTIONS_FUNCTION_TOOLS,
      generation_config: generationConfig,
      input: functionResults,
    };
  }

  if (!finalReply && collectedCards.length === 0 && collectedActions.length === 0) {
    return null;
  }

  const parsedChips = extractChipsAndCleanReply(
    finalReply ||
      (language === 'am' ? 'እባክዎ ጥያቄዎን በዝርዝር ይንገሩኝ።' : 'All set — see the details below.')
  );

  // Keep responses crisp when rich interactive cards already display the structured details
  let conciseText = parsedChips.text;
  const hasBulletWall = /(\n\s*[-*•\d]+[.)]?\s+)|(\*\*Nightly Rate|\*\*Service Charge|\*\*Total Payable)/i.test(conciseText);
  if (hasBulletWall || conciseText.length > 220) {
    const quoteCard = collectedCards.find((c) => c.type === 'ROOM_QUOTE');
    const reviewCard = collectedCards.find((c) => c.type === 'BOOKING_REVIEW_READY');
    if (reviewCard?.data) {
      const r = reviewCard.data;
      conciseText =
        language === 'am'
          ? `ሁሉም ተዘጋጅቷል! ወደ Review & Pay ገጽ እየወሰድኩዎት ነው (${r.roomTypeName}, ${r.totalPayable.toLocaleString()} ${r.currency})።`
          : `All set! Moving you to Review & Pay for ${r.roomTypeName} (${r.totalPayable.toLocaleString()} ${r.currency}).`;
    } else if (quoteCard?.data) {
      const q = quoteCard.data;
      conciseText =
        language === 'am'
          ? `ለ ${q.checkInDate} → ${q.checkOutDate} (${q.nights} ሌሊት) ክፍት ክፍሎች እነሆ — ከታች የሚፈልጉትን ክፍል ይምረጡ።`
          : `Rooms open for ${q.checkInDate} → ${q.checkOutDate} (${q.nights} night/s) — tap a room number or category below.`;
    }
  }

  const quickReplies =
    parsedChips.quickReplies.length > 0
      ? parsedChips.quickReplies
      : deriveContextualQuickReplies({
          text: conciseText,
          richCards: collectedCards,
          language,
        });

  return {
    reply: conciseText,
    quickReplies,
    richCards: collectedCards,
    uiActions: collectedActions,
    metadataPatch: latestInteractionId ? { lastInteractionId: latestInteractionId } : {},
  };
}

async function runGeminiLoop(params) {
  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const mode = (process.env.AI_API_MODE || 'interactions').toLowerCase();
  if (mode !== 'generatecontent') {
    return runGeminiInteractionsLoop(params);
  }

  const { hotel, session, historyMessages, message, language, context, reqMeta } = params;
  const model = process.env.AI_MODEL || 'gemini-2.5-flash';
  const ai = new GoogleGenAI({ apiKey });

  const contents = [];
  for (const msg of historyMessages.slice(-10)) {
    if (msg.role === 'user' || msg.role === 'assistant') {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }],
      });
    }
  }

  const contextSnapshot = {
    today: new Date().toISOString().slice(0, 10),
    source: context.source || session.source,
    page: context.page || '/',
    hasTableQrToken: Boolean(context.tableQrToken || session.tableQrToken),
    cartItemsCount: Array.isArray(context.currentCart) ? context.currentCart.length : 0,
    bookingDraftDates: context.bookingDraft
      ? {
          checkInDate: context.bookingDraft.checkInDate,
          checkOutDate: context.bookingDraft.checkOutDate,
          adults: context.bookingDraft.adults,
          roomCount: context.bookingDraft.roomCount,
        }
      : null,
  };

  contents.push({
    role: 'user',
    parts: [
      {
        text: `${message}\n\n[RUNTIME_CONTEXT: ${JSON.stringify(contextSnapshot)}]`,
      },
    ],
  });

  const collectedCards = [];
  const collectedActions = [];
  let finalReply = '';

  const toolCtx = {
    hotelId: hotel.id,
    tableQrToken: context.tableQrToken || session.tableQrToken || null,
    origin: reqMeta.origin,
    ip: reqMeta.ip,
    userAgent: reqMeta.userAgent,
  };

  for (let step = 0; step < 5; step += 1) {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: buildSystemInstruction({
          hotelName: hotel.name,
          source: context.source || session.source,
          language,
          context,
        }),
        tools: [{ functionDeclarations: GEMINI_FUNCTION_DECLARATIONS }],
      },
    });

    const functionCalls = response.functionCalls || [];
    if (functionCalls.length === 0) {
      finalReply = (response.text || '').trim();
      break;
    }

    const modelCandidate = response.candidates?.[0]?.content;
    if (modelCandidate) {
      contents.push(modelCandidate);
    }

    const toolResponseParts = [];
    for (const fc of functionCalls) {
      const mergedArgs = { ...(fc.args || {}) };
      if (fc.name === 'placeDiningOrder' && !mergedArgs.tableQrToken && toolCtx.tableQrToken) {
        mergedArgs.tableQrToken = toolCtx.tableQrToken;
      }

      try {
        const res = await executeAgentTool({
          name: fc.name,
          args: mergedArgs,
          sessionId: session.id,
          hotelId: hotel.id,
          ctx: toolCtx,
        });
        if (Array.isArray(res.richCards)) collectedCards.push(...res.richCards);
        if (Array.isArray(res.uiActions)) collectedActions.push(...res.uiActions);
        toolResponseParts.push({
          functionResponse: {
            name: fc.name,
            response: { ok: true, data: res.toolData },
          },
        });
      } catch (err) {
        toolResponseParts.push({
          functionResponse: {
            name: fc.name,
            response: { ok: false, error: err.message || 'Tool execution failed' },
          },
        });
      }
    }

    contents.push({
      role: 'user',
      parts: toolResponseParts,
    });
  }

  return {
    reply: finalReply || (language === 'am' ? 'እባክዎ ጥያቄዎን በዝርዝር ይንገሩኝ።' : 'How may I assist you further?'),
    richCards: collectedCards,
    uiActions: collectedActions,
    metadataPatch: {},
  };
}

// =========================================================================
// Deterministic Tool-Calling Fallback (when AI_API_KEY is unset or unavailable)
// Uses the EXACT same live PostgreSQL tools & confirmation guardrails.
// =========================================================================
async function runStructuredFallback({
  hotel,
  session,
  message,
  language,
  context,
  reqMeta,
}) {
  const lower = String(message || '').toLowerCase();
  const parsedDetails = parseGuestDetailsFromMessage(message);
  const metadata = session.metadata && typeof session.metadata === 'object' ? { ...session.metadata } : {};
  const toolCtx = {
    hotelId: hotel.id,
    tableQrToken: context.tableQrToken || session.tableQrToken || null,
    origin: reqMeta.origin,
    ip: reqMeta.ip,
    userAgent: reqMeta.userAgent,
  };

  const runTool = (name, args) =>
    executeAgentTool({ name, args, sessionId: session.id, hotelId: hotel.id, ctx: toolCtx });

  // Cancel any pending confirmation state cleanly
  if (isNegativeOrCancel(message) && (metadata.pendingBooking || metadata.pendingOrder)) {
    delete metadata.pendingBooking;
    delete metadata.pendingOrder;
    return {
      reply:
        language === 'am'
          ? 'እሺ፣ የተያዘው ጥያቄ ተሰርዟል። ሌላ ማገዝ የምችልዎ ነገር አለ?'
          : 'No problem — I cancelled that pending confirmation. How else can I help?',
      richCards: [],
      uiActions: [],
      metadataPatch: { pendingBooking: null, pendingOrder: null },
    };
  }

  // 1. Complete pending room booking upon explicit guest confirmation
  if (metadata.pendingBooking && isAffirmativeConfirmation(message)) {
    const pending = metadata.pendingBooking;
    const result = await runTool('initiateRoomBooking', {
      ...pending,
      confirmedByGuest: true,
    });
    const b = result.toolData;
    const roomsLabel =
      Array.isArray(b.assignedRooms) && b.assignedRooms.length > 0
        ? ` (Rooms: ${b.assignedRooms.join(', ')})`
        : '';
    return {
      reply:
        language === 'am'
          ? `ቦታ ማስያዣዎ በተሳካ ሁኔታ ተፈጥሯል! ማጣቀሻ ቁጥር፡ ${b.bookingReference}${roomsLabel}። ጠቅላላ ክፍያ፡ ${b.totalPayable.toLocaleString()} ${b.currency}። ክፍያውን ለማጠናቀቅ ከታች ያለውን የ Chapa ቁልፍ ይጫኑ (ለ20 ደቂቃ ተይዟል)።`
          : `Your reservation ${b.bookingReference} is reserved for 20 minutes!${roomsLabel} Total payable: ${b.totalPayable.toLocaleString()} ${b.currency} (incl. 10% service charge & 15% VAT). Click the Chapa button below to complete payment and receive your instant PDF ticket.`,
      richCards: result.richCards,
      uiActions: result.uiActions,
      metadataPatch: { pendingBooking: null },
    };
  }

  // 2. Complete or update pending dining order
  if (metadata.pendingOrder) {
    const pending = {
      ...metadata.pendingOrder,
      ...(toolCtx.tableQrToken && !metadata.pendingOrder.tableQrToken
        ? { tableQrToken: toolCtx.tableQrToken }
        : {}),
      ...(parsedDetails.roomNumber ? { roomNumber: parsedDetails.roomNumber } : {}),
    };

    if ((pending.tableQrToken || pending.roomNumber) && isAffirmativeConfirmation(message)) {
      const result = await runTool('placeDiningOrder', {
        ...pending,
        confirmedByGuest: true,
      });
      const o = result.toolData;
      return {
        reply:
          language === 'am'
            ? `ትዕዛዝዎ ወደ ወጥ ቤት / ባር ተልኳል! ቦታ፡ ${o.locationName}። ጠቅላላ፡ ${o.total.toLocaleString()} ${o.currency}።`
            : `Order placed and sent live to Kitchen/Bar for ${o.locationName}! Total: ${o.total.toLocaleString()} ${o.currency} (incl. 12.5% service charge & 15% VAT). Opening your live order tracker.`,
        richCards: result.richCards,
        uiActions: result.uiActions,
        metadataPatch: { pendingOrder: null },
      };
    }

    if (parsedDetails.roomNumber && !metadata.pendingOrder.roomNumber) {
      return {
        reply:
          language === 'am'
            ? `ክፍል ${parsedDetails.roomNumber} ተመዝግቧል። ትዕዛዝዎን ወደ ወጥ ቤት ለመላክ **"Confirm"** ወይም **"አዎ"** ብለው ይመልሱ።`
            : `Got it — **Room ${parsedDetails.roomNumber}**. Reply **"Confirm"** to send this order live to our Kitchen/Bar.`,
        richCards: [],
        uiActions: [],
        metadataPatch: { pendingOrder: pending },
      };
    }
  }

  // 3. Direct room booking / interactive room selection / collecting contact details -> Review & Pay
  const wantsToBookRoom =
    /\b(i\s*pick|select|book|reserve|reservation|confirm)\b.*\b(room|single|double|deluxe|stay|night)\b/i.test(lower) ||
    Boolean(metadata.pendingBooking && (parsedDetails.email || parsedDetails.phoneNumber || parsedDetails.fullName));

  if (wantsToBookRoom && !/\b(order|food|coffee|menu|dish)\b/i.test(lower)) {
    const dates = parseDatesFromMessage(message);
    const hasDatesInMsg = /\b(20\d{2}-\d{2}-\d{2}|tonight|tomorrow|night|nights|ዛሬ|ነገ|ሌሊት)\b/i.test(lower);
    const checkInDate =
      (hasDatesInMsg ? dates.checkInDate : null) ||
      metadata.pendingBooking?.checkInDate ||
      context.bookingDraft?.checkInDate ||
      dates.checkInDate;
    const checkOutDate =
      (hasDatesInMsg ? dates.checkOutDate : null) ||
      metadata.pendingBooking?.checkOutDate ||
      context.bookingDraft?.checkOutDate ||
      dates.checkOutDate;
    const adults = parsedDetails.adults || metadata.pendingBooking?.adults || context.bookingDraft?.adults || 2;
    const children = parsedDetails.children ?? metadata.pendingBooking?.children ?? 0;
    const roomCount = parsedDetails.roomCount || metadata.pendingBooking?.roomCount || 1;
    const guestType = /\b(tourist|usd|international|foreign)\b/i.test(lower)
      ? 'INTERNATIONAL_TOURIST'
      : metadata.pendingBooking?.guestType || 'DOMESTIC';

    const avail = await runTool('checkRoomAvailability', {
      checkInDate,
      checkOutDate,
      adults,
      children,
      guestType,
      roomCount,
    });

    const cats = avail.toolData.categories || [];
    let chosenCat =
      (metadata.pendingBooking?.roomTypeId &&
        cats.find((c) => c.roomTypeId === metadata.pendingBooking.roomTypeId)) ||
      cats[0];
    if (/\bdeluxe\b/i.test(lower)) chosenCat = cats.find((c) => /deluxe/i.test(c.name)) || chosenCat;
    else if (/\bdouble|balcony\b/i.test(lower))
      chosenCat = cats.find((c) => /double/i.test(c.name)) || chosenCat;
    else if (/\bsingle\b/i.test(lower))
      chosenCat = cats.find((c) => /single/i.test(c.name)) || chosenCat;

    if (!chosenCat) {
      return {
        reply: 'No active room categories matched those dates.',
        quickReplies: ['Tonight · 1 night', 'Tomorrow · 2 nights'],
        richCards: avail.richCards,
        uiActions: [],
        metadataPatch: {},
      };
    }

    // Match explicit room number(s) if guest picked one (e.g. "Room 302")
    const roomNumMatches = [...String(message).matchAll(/\broom\s*#?(\d{2,4})\b/gi)].map((m) => m[1]);
    let chosenRoomIds = [];
    if (roomNumMatches.length > 0) {
      chosenRoomIds = (chosenCat.availableRooms || [])
        .filter((r) => roomNumMatches.includes(String(r.number)))
        .map((r) => r.id);
    }
    if (chosenRoomIds.length === 0 && Array.isArray(metadata.pendingBooking?.roomIds) && metadata.pendingBooking.roomTypeId === chosenCat.roomTypeId) {
      chosenRoomIds = metadata.pendingBooking.roomIds;
    }
    if (chosenRoomIds.length === 0) {
      chosenRoomIds = (chosenCat.availableRooms || []).slice(0, roomCount).map((r) => r.id);
    }

    const fullName = parsedDetails.fullName || metadata.pendingBooking?.fullName || null;
    const phoneNumber = parsedDetails.phoneNumber || metadata.pendingBooking?.phoneNumber || null;
    const email = parsedDetails.email || metadata.pendingBooking?.email || null;

    const draftPending = {
      roomTypeId: chosenCat.roomTypeId,
      roomTypeName: chosenCat.name,
      checkInDate,
      checkOutDate,
      adults,
      children,
      guestType,
      roomCount: Math.max(roomCount, chosenRoomIds.length || 1),
      roomIds: chosenRoomIds,
      fullName,
      phoneNumber,
      email,
      isAdultConfirmed: true,
    };

    if (!fullName || !phoneNumber || !email) {
      const missingParts = [
        !fullName ? 'full name' : null,
        !phoneNumber ? 'phone (+251...)' : null,
        !email ? 'email' : null,
      ].filter(Boolean);
      const pickedRoomNums = (chosenCat.availableRooms || [])
        .filter((r) => chosenRoomIds.includes(r.id))
        .map((r) => `Room ${r.number}`)
        .join(', ');

      return {
        reply:
          language === 'am'
            ? `**${chosenCat.name}** (${pickedRoomNums || `${draftPending.roomCount} ክፍል`}) ተመርጧል። ወደ ክፍያ ለመቀጠል እባክዎ **${missingParts.join('፣ ')}** ይላኩልኝ።`
            : `Great choice — **${chosenCat.name}**${pickedRoomNums ? ` (${pickedRoomNums})` : ''}, **${chosenCat.totalPayable.toLocaleString()} ${chosenCat.currency}** total! What is your **${missingParts.join(', ')}** so I can send you straight to Review & Pay?`,
        quickReplies: [],
        richCards: [],
        uiActions: [],
        metadataPatch: { pendingBooking: draftPending },
      };
    }

    // All required fields gathered -> prepare booking review & move guest directly to Step 3 (Review & Pay)
    const reviewRes = await runTool('prepareBookingForReview', {
      roomTypeId: draftPending.roomTypeId,
      checkInDate: draftPending.checkInDate,
      checkOutDate: draftPending.checkOutDate,
      adults: draftPending.adults,
      children: draftPending.children,
      guestType: draftPending.guestType,
      roomCount: draftPending.roomCount,
      roomIds: draftPending.roomIds,
      fullName,
      phoneNumber,
      email,
    });
    const rev = reviewRes.toolData;
    return {
      reply:
        language === 'am'
          ? `ሁሉም ተዘጋጅቷል ${fullName.split(' ')[0]}! ወደ **Review & Pay** ገጽ እየወሰድኩዎት ነው (${rev.roomTypeName}, Room ${rev.roomNumbers.join(', ')})።`
          : `All set, ${fullName.split(' ')[0]}! Opening **Review & Pay** now for **${rev.roomTypeName}** (Room ${rev.roomNumbers.join(', ')}, **${rev.totalPayable.toLocaleString()} ${rev.currency}**).`,
      quickReplies: language === 'am' ? ['አዎ፣ አረጋግጥ'] : ['Yes, confirm in chat'],
      richCards: reviewRes.richCards,
      uiActions: reviewRes.uiActions,
      metadataPatch: { pendingBooking: draftPending },
    };
  }

  // 4. Booking lookup / find my booking
  if (
    parsedDetails.bookingReference ||
    /\b(find my booking|lookup|status|my reservation|recover ticket|ቦታዬን|ትኬት)\b/i.test(lower)
  ) {
    if (!parsedDetails.bookingReference) {
      return {
        reply:
          language === 'am'
            ? 'የቦታ ማስያዣ ማጣቀሻ ቁጥርዎን (ለምሳሌ `HTL-2026-12345`) እና የተመዘገበ ስልክ/ኢሜይል ይላኩልኝ፣ ወይም ወደ Lookup ገጽ እንውሰድዎ።'
            : 'Please share your booking reference (e.g. `HTL-2026-12345`) and phone or email, and I will check its status or send your 6-digit recovery OTP.',
        richCards: [],
        uiActions: [{ type: 'NAVIGATE', payload: { path: '/booking/lookup', label: 'Open Booking Lookup' } }],
        metadataPatch: {},
      };
    }

    const res = await runTool('lookupBookingStatus', {
      bookingReference: parsedDetails.bookingReference,
      phoneNumber: parsedDetails.phoneNumber,
      email: parsedDetails.email,
    });
    const d = res.toolData;
    return {
      reply: d.otpDispatched
        ? `Verification OTP sent for booking **${d.bookingReference}** (Status: ${d.status}, ${d.checkInDate} → ${d.checkOutDate}).${d.devOtpPreview ? ` [Dev OTP: ${d.devOtpPreview}]` : ''}`
        : d.message,
      richCards: [],
      uiActions: res.uiActions,
      metadataPatch: {},
    };
  }

  // 5. Conference, Event, or Concierge Inquiry
  if (
    /\b(conference|event|workshop|seminar|catering|meeting hall|banquet|wedding|transport|airport|ስብሰባ|ዝግጅት)\b/i.test(
      lower
    )
  ) {
    if (parsedDetails.fullName && parsedDetails.phoneNumber) {
      const guestCountMatch = lower.match(/(\d+)\s*(?:people|guests|attendees|participants|pax)/i);
      const res = await runTool('submitEventOrServiceInquiry', {
        fullName: parsedDetails.fullName,
        phoneNumber: parsedDetails.phoneNumber,
        email: parsedDetails.email,
        inquiryType: /\b(transport|airport)\b/i.test(lower) ? 'TRANSPORT' : 'CONFERENCE_EVENT',
        guestCount: guestCountMatch ? parseInt(guestCountMatch[1], 10) : undefined,
        notes: message,
      });
      return {
        reply:
          language === 'am'
            ? `የዝግጅት / አገልግሎት ጥያቄዎ (#${res.toolData.inquiryId.slice(-6).toUpperCase()}) ለእንግዳ መቀበያ ቡድናችን በቀጥታ ተልኳል። በቅርቡ እናገኝዎታለን።`
            : `Your event & hospitality inquiry has been logged directly with our Front Desk team (Status: PENDING). They will reach out to you shortly at ${parsedDetails.phoneNumber}.`,
        richCards: [],
        uiActions: [],
        metadataPatch: {},
      };
    }

    const hotelInfo = await runTool('getHotelProfileAndPolicies', {});
    return {
      reply:
        language === 'am'
          ? `${hotelInfo.toolData.name} የስብሰባ አዳራሽ እና ሙሉ የኬተሪንግ አገልግሎት አለው። ጥያቄዎን ወዲያውኑ ለማስመዝገብ ሙሉ ስምዎን፣ ስልክ ቁጥርዎን (+251...) እና የሚጠበቁ እንግዶችን ብዛት ይላኩልኝ — ወይም የ Events ገጹን ይክፈቱ።`
          : `${hotelInfo.toolData.name} offers our dedicated Conference & Meeting Hall plus full-package catering. Share your **full name**, **phone number (+251...)**, preferred date, and attendee count and I will alert Front Desk right away—or open our Events page below.`,
      richCards: [],
      uiActions: [{ type: 'NAVIGATE', payload: { path: '/events', label: 'Conference & Events' } }],
      metadataPatch: {},
    };
  }

  // 6. Interactive room availability / quick date prompt
  if (
    /\b(room|rooms|available|availability|stay|suite|single|double|deluxe|rate|price|tonight|tomorrow|weekend|night|nights|ክፍል|ዋጋ|ዛሬ|ነገ)\b/i.test(
      lower
    ) &&
    !/\b(order|coffee|tea|tibs|injera|food|dish|meal)\b/i.test(lower)
  ) {
    const hasDatesInMsg = /\b(20\d{2}-\d{2}-\d{2}|tonight|tomorrow|weekend|night|nights|ዛሬ|ነገ|ሌሊት)\b/i.test(lower);
    if (!hasDatesInMsg) {
      return {
        reply:
          language === 'am'
            ? 'መቼ መግባት ይፈልጋሉ? ስንት ሌሊትስ?'
            : 'When would you like to check in, and for how many nights?',
        quickReplies:
          language === 'am'
            ? ['ዛሬ ማታ · 1 ሌሊት', 'ነገ · 2 ሌሊት']
            : ['Tonight · 1 night', 'Tomorrow · 2 nights', 'Weekend · 2 nights'],
        richCards: [],
        uiActions: [],
        metadataPatch: {},
      };
    }

    const dates = parseDatesFromMessage(message);
    const adults = parsedDetails.adults || context.bookingDraft?.adults || 2;
    const children = parsedDetails.children ?? context.bookingDraft?.children ?? 0;
    const roomCount = parsedDetails.roomCount || context.bookingDraft?.roomCount || 1;
    const guestType = /\b(usd|tourist|foreign|international)\b/i.test(lower)
      ? 'INTERNATIONAL_TOURIST'
      : 'DOMESTIC';

    const avail = await runTool('checkRoomAvailability', {
      checkInDate: dates.checkInDate,
      checkOutDate: dates.checkOutDate,
      adults,
      children,
      guestType,
      roomCount,
    });

    return {
      reply:
        language === 'am'
          ? `ለ ${dates.checkInDate} → ${dates.checkOutDate} (${avail.toolData.nights} ሌሊት) ክፍት ክፍሎች እነሆ — ከታች የሚፈልጉትን ክፍል ይምረጡ:`
          : `Rooms open for **${dates.checkInDate} → ${dates.checkOutDate}** (${avail.toolData.nights} night/s) — tap a room number or category below:`,
      quickReplies: ['Standard Single · 1 room', 'Standard Double · 1 room', 'Deluxe Double · 1 room'],
      richCards: avail.richCards,
      uiActions: avail.uiActions,
      metadataPatch: {},
    };
  }

  // 7. Dining order placement request OR searching menu/promotions
  const wantsOrder =
    /\b(order|bring|send|deliver|ይዘዙ|እዘዝ)\b/i.test(lower) ||
    Boolean(context.source === 'MENU' && /\b(place|checkout|pay)\b.*\border\b/i.test(lower));

  if (wantsOrder) {
    // Load live menu items to match guest phrasing or active cart items
    const searchRes = await runTool('searchMenuAndPromotions', {});
    const allMenu = await prisma.menuItem.findMany({
      where: {
        isAvailable: true,
        category: { hotelId: hotel.id, isActive: true },
      },
      include: { category: { select: { name: true } } },
    });

    const matchedLines = [];
    // First check if message names specific dishes/drinks
    for (const mi of allMenu) {
      const words = mi.name
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4);
      const exactHit = lower.includes(mi.name.toLowerCase());
      const wordHit = words.some((w) => lower.includes(w));
      if (exactHit || wordHit) {
        const qtyRegex = new RegExp(`(\\d+)\\s*(?:x\\s*)?${words[0] || ''}`, 'i');
        const qtyMatch = lower.match(qtyRegex);
        matchedLines.push({
          menuItemId: mi.id,
          name: mi.name,
          unitPrice: Number(mi.price),
          quantity: qtyMatch ? Math.max(1, parseInt(qtyMatch[1], 10)) : 1,
        });
      }
    }

    // Fall back to currentCart if user says "place my cart order"
    if (matchedLines.length === 0 && Array.isArray(context.currentCart) && context.currentCart.length > 0) {
      for (const c of context.currentCart) {
        const id = c?.dish?.id || c?.menuItemId;
        const mi = allMenu.find((m) => m.id === id);
        if (mi) {
          matchedLines.push({
            menuItemId: mi.id,
            name: mi.name,
            unitPrice: Number(mi.price),
            quantity: Math.max(1, Number(c.quantity) || 1),
          });
        }
      }
    }

    if (matchedLines.length === 0) {
      return {
        reply:
          language === 'am'
            ? 'የትኛውን ምግብ ወይም መጠጥ መዘዝ ይፈልጋሉ? ከታች ካሉት ዝርዝሮች ይምረጡ ወይም ስሙን ይጻፉ።'
            : 'Which dishes or drinks would you like me to order? Here are our live available items — tap **Add to Cart** or tell me item names and quantities.',
        richCards: searchRes.richCards,
        uiActions: [],
        metadataPatch: {},
      };
    }

    const subtotal = matchedLines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
    const totals = computeOrderTotals(subtotal, 0);
    const paymentMethod = /\b(chapa|online|telebirr)\b/i.test(lower) ? 'CHAPA' : 'PAY_AT_TABLE';
    const roomNumber = parsedDetails.roomNumber || null;

    if (!toolCtx.tableQrToken && !roomNumber) {
      return {
        reply:
          language === 'am'
            ? `እባክዎ ትዕዛዝዎን ከመላኬ በፊት የጠረጴዛ/ክፍል QR ይቃኙ ወይም የክፍል/ጠረጴዛ ቁጥርዎን ይንገሩኝ። (ጠቅላላ: ${totals.total.toLocaleString()} ETB)`
            : `I found ${matchedLines.map((l) => `${l.quantity}x ${l.name}`).join(', ')} (**${totals.total.toLocaleString()} ETB** incl. 12.5% service charge & 15% VAT). Please share your **table or room number** (or scan your table QR code) to continue.`,
        richCards: [],
        uiActions: [],
        metadataPatch: {
          pendingOrder: {
            items: matchedLines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })),
            paymentMethod,
            customerName: parsedDetails.fullName || undefined,
            customerPhone: parsedDetails.phoneNumber || undefined,
          },
        },
      };
    }

    const summaryLines = matchedLines.map((l) => `${l.quantity}x ${l.name} (${roundCurrency(l.unitPrice * l.quantity).toLocaleString()} ETB)`).join(', ');
    return {
      reply:
        language === 'am'
          ? `ትዕዛዝዎን ከመላኬ በፊት ያረጋግጡ:\n• ምግቦች: ${summaryLines}\n• ንዑስ ድምር: ${totals.subtotal.toLocaleString()} ETB | ሰርቪስ (12.5%): ${totals.serviceCharge.toLocaleString()} ETB | VAT (15%): ${totals.vatAmount.toLocaleString()} ETB\n• **ጠቅላላ: ${totals.total.toLocaleString()} ETB** (${paymentMethod})\nለማረጋገጥ **"Confirm"** ብለው ይመልሱ።`
          : `Please confirm your dining order before I send it to Kitchen/Bar:\n• **Items:** ${summaryLines}\n• **Subtotal:** ${totals.subtotal.toLocaleString()} ETB | **Service (12.5%):** ${totals.serviceCharge.toLocaleString()} ETB | **VAT (15%):** ${totals.vatAmount.toLocaleString()} ETB\n• **Total:** **${totals.total.toLocaleString()} ETB** (${roomNumber ? `Room ${roomNumber}` : 'Scanned Table'})\nReply **"Confirm"** to send your ticket live.`,
      richCards: [],
      uiActions: [],
      metadataPatch: {
        pendingOrder: {
          tableQrToken: toolCtx.tableQrToken || undefined,
          roomNumber: roomNumber || undefined,
          items: matchedLines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })),
          paymentMethod,
          customerName: parsedDetails.fullName || undefined,
          customerPhone: parsedDetails.phoneNumber || undefined,
        },
      },
    };
  }

  // 8. Menu, Ethiopian food, Coffee, Family Deals search
  if (
    context.source === 'MENU' ||
    /\b(menu|food|eat|dish|ethiopian|tibs|injera|kitfo|shiro|breakfast|lunch|dinner|coffee|tea|drink|bar|lounge|family|deal|discount|promo|ምግብ|ቡና|ምሳ|ቁርስ)\b/i.test(
      lower
    )
  ) {
    let query = null;
    if (/\b(coffee|macchiato|tea|ቡና)\b/i.test(lower)) query = 'coffee';
    else if (/\b(fasting|vegan|vegetarian|shiro|beyaynetu)\b/i.test(lower)) query = 'fasting';
    else if (/\btibs\b/i.test(lower)) query = 'tibs';
    else if (/\bkitfo\b/i.test(lower)) query = 'kitfo';
    else if (/\bdoro\b/i.test(lower)) query = 'doro';
    else if (/\b(breakfast|ቁርስ)\b/i.test(lower)) query = 'breakfast';
    else if (/\b(drink|bar|beer|wine|cocktail|juice|snack)\b/i.test(lower)) query = 'juice';

    const res = await runTool('searchMenuAndPromotions', { query });
    const items = res.toolData.items || [];
    const promos = res.toolData.promotions || [];
    const promoNote =
      promos.length > 0
        ? ` Active Family Plan offer: **${promos[0].packageName}** (${promos[0].discountPercent}% off with code \`${promos[0].code}\`).`
        : '';

    const uiActions =
      context.source === 'MENU' && items.length > 0 && /\b(add|recommend)\b/i.test(lower)
        ? []
        : [];

    return {
      reply:
        language === 'am'
          ? `በ ${hotel.name} ዛሬ የሚገኙ ምርጥ ምግቦች እና መጠጦች እነሆ።${promos.length > 0 ? ` የቤተሰብ ቅናሽ ኮድ፡ ${promos[0].code} (${promos[0].discountPercent}% ቅናሽ)` : ''}`
          : `Here are live available dishes & beverages from **${hotel.name}**'s kitchen & bar.${promoNote} Tap **Add to Cart** on any item or ask me to place an order to your table/room.`,
      richCards: res.richCards,
      uiActions,
      metadataPatch: {},
    };
  }

  // 9. General hotel profile / hours / address / greeting fallback
  const profile = await runTool('getHotelProfileAndPolicies', {});
  const p = profile.toolData;
  return {
    reply:
      language === 'am'
        ? `እንኳን ወደ **${p.name}** (${p.address}) በደህና መጡ! ስልክ: ${p.contactPhone}። የመግቢያ ሰዓት 14:00 | የመውጫ ሰዓት 11:00።\nክፍል ማስያዝ፣ የስብሰባ አዳራሽ መጠየቅ ወይም ምግብ ማዘዝ ከፈለጉ ይንገሩኝ።`
        : `Welcome to **${p.name}** (${p.address})! Phone: ${p.contactPhone}. ${p.operatingHours}.\nI can check live room availability & room numbers, start a Chapa reservation, look up an existing booking, submit a conference/event request, or recommend and order dishes from our kitchen & lounge.`,
    richCards: [],
    uiActions: [],
    metadataPatch: {},
  };
}

// =========================================================================
// Main Public Chat Orchestrator
// =========================================================================
async function handleGuestAgentChat({
  sessionId,
  message,
  language = 'auto',
  context = {},
  reqMeta = {},
}) {
  const hotel = await prisma.hotel.findFirst();
  if (!hotel) throw new ApiError(404, 'Hotel not configured yet');

  const resolvedLang = detectLanguage(message, language);
  const source = context.source === 'MENU' ? 'MENU' : 'PORTFOLIO';

  let session = null;
  if (sessionId) {
    session = await prisma.agentSession.findUnique({ where: { id: sessionId } });
  }

  if (!session) {
    session = await prisma.agentSession.create({
      data: {
        hotelId: hotel.id,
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

  const historyMessages = await prisma.agentMessage.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: 'asc' },
    take: 20,
  });

  // Persist incoming user turn
  await prisma.agentMessage.create({
    data: {
      sessionId: session.id,
      role: 'user',
      content: message,
    },
  });

  let outcome = null;
  const hasAiKey = Boolean(process.env.AI_API_KEY || process.env.GEMINI_API_KEY);
  if (hasAiKey) {
    try {
      outcome = await runGeminiLoop({
        hotel,
        session,
        historyMessages,
        message,
        language: resolvedLang,
        context: { ...context, source },
        reqMeta,
      });
    } catch (err) {
      // Fall back gracefully if external Gemini API key is invalid/offline
      // eslint-disable-next-line no-console
      console.warn('[GuestAgent] Gemini fallback triggered:', err.message);
    }
  }

  if (!outcome) {
    outcome = await runStructuredFallback({
      hotel,
      session,
      message,
      language: resolvedLang,
      context: { ...context, source },
      reqMeta,
    });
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

  const finalQuickReplies =
    Array.isArray(outcome.quickReplies) && outcome.quickReplies.length > 0
      ? outcome.quickReplies
      : deriveContextualQuickReplies({
          text: outcome.reply,
          richCards: outcome.richCards || [],
          language: resolvedLang,
        });

  await prisma.agentMessage.create({
    data: {
      sessionId: session.id,
      role: 'assistant',
      content: outcome.reply,
      richCards: outcome.richCards || [],
      uiActions: outcome.uiActions || [],
    },
  });

  return {
    sessionId: session.id,
    language: resolvedLang,
    reply: outcome.reply,
    quickReplies: finalQuickReplies,
    richCards: outcome.richCards || [],
    uiActions: outcome.uiActions || [],
  };
}

module.exports = {
  handleGuestAgentChat,
};
