import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Loader2,
  BedDouble,
  ExternalLink,
  RotateCcw,
  MessageSquare,
  CheckCircle2,
  UtensilsCrossed,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useHotel } from '../../context/HotelContext';
import {
  streamConciergeChat,
  AgentRichCard,
  AgentUiAction,
} from '../../lib/api';
import {
  loadBookingDraft,
  saveBookingDraft,
} from '../../store/bookingDraftStore';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  quickReplies?: string[];
  richCards?: AgentRichCard[];
  uiActions?: AgentUiAction[];
}

const SESSION_STORAGE_KEY = 'hms_portfolio_agent_session_id';

const QUICK_PROMPTS_EN = [
  'Check room availability',
  'Book a conference / event',
  'Find my booking',
];

const QUICK_PROMPTS_AM = [
  'ዛሬ ክፍት ክፍል አለ?',
  'የስብሰባ አዳራሽ እና ኬተሪንግ',
  'ቦታዬን ፈልግልኝ',
];

function formatFormattedText(text: string): React.ReactNode {
  return String(text || '')
    .split('\n')
    .map((line, lineIdx) => {
      const segments = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
      return (
        <span key={lineIdx} className="block leading-relaxed">
          {segments.map((seg, i) => {
            if (seg.startsWith('**') && seg.endsWith('**')) {
              return (
                <strong key={i} className="font-semibold text-inherit">
                  {seg.slice(2, -2)}
                </strong>
              );
            }
            if (seg.startsWith('`') && seg.endsWith('`')) {
              return (
                <code
                  key={i}
                  className="px-1.5 py-0.5 rounded bg-[#3D4F24]/10 text-[#3D4F24] font-mono text-[11px]"
                >
                  {seg.slice(1, -1)}
                </code>
              );
            }
            return <React.Fragment key={i}>{seg}</React.Fragment>;
          })}
        </span>
      );
    });
}

export function ConciergeButton() {
  const { hotel, rooms } = useHotel();
  const location = useLocation();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [language, setLanguage] = useState<'en' | 'am'>('en');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(SESSION_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Hi! Looking to book a room, plan an event, or check an existing reservation?',
      quickReplies: QUICK_PROMPTS_EN,
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, loading]);

  const applyBookingReviewDraft = (draftPayload: any, stepOverride = 3, shouldNavigate = true) => {
    const src = draftPayload?.bookingDraft || draftPayload;
    const { draft } = loadBookingDraft(src.selectedRoomTypeId || undefined);
    const fullName = String(
      src.primaryBooker?.fullName || src.fullName || ''
    ).trim();
    const parts = fullName ? fullName.split(/\s+/) : [];
    const targetStep =
      typeof stepOverride === 'number'
        ? stepOverride
        : typeof src.currentCheckoutStep === 'number'
          ? src.currentCheckoutStep
          : 1;
    const updated = {
      ...draft,
      checkInDate: src.checkInDate || draft.checkInDate,
      checkOutDate: src.checkOutDate || draft.checkOutDate,
      adults: Number(src.adults || draft.adults || 2),
      children: Number(src.children ?? draft.children ?? 0),
      guestType: src.guestType || draft.guestType,
      selectedRoomTypeId: src.selectedRoomTypeId || draft.selectedRoomTypeId,
      roomCount: Math.max(1, Number(src.roomCount || draft.roomCount || 1)),
      selectedRoomIds: Array.isArray(src.selectedRoomIds)
        ? src.selectedRoomIds
        : draft.selectedRoomIds,
      primaryBooker: {
        ...draft.primaryBooker,
        ...(src.primaryBooker || {}),
        firstName: src.primaryBooker?.firstName || parts[0] || draft.primaryBooker.firstName,
        lastName:
          src.primaryBooker?.lastName ||
          parts.slice(1).join(' ') ||
          draft.primaryBooker.lastName,
        fullName: fullName || draft.primaryBooker.fullName,
        phoneNumber: src.primaryBooker?.phoneNumber || src.phoneNumber || draft.primaryBooker.phoneNumber,
        email: src.primaryBooker?.email ?? src.email ?? draft.primaryBooker.email,
        isAdult: true,
        specialRequests:
          src.primaryBooker?.specialRequests ?? src.specialRequests ?? draft.primaryBooker.specialRequests,
        paymentGatewayMethod:
          src.primaryBooker?.paymentGatewayMethod ||
          src.paymentGatewayMethod ||
          draft.primaryBooker.paymentGatewayMethod,
      },
      currentCheckoutStep: targetStep,
    };
    saveBookingDraft(updated);
    window.dispatchEvent(new Event('hms:booking-draft-updated'));
    if (shouldNavigate) {
      navigate(targetStep >= 3 ? '/booking?step=review' : '/booking');
      if (targetStep >= 3) {
        window.setTimeout(() => setIsOpen(false), 500);
      }
    }
  };

  const applyPrefillBooking = (payload: any, shouldNavigate = true) => {
    const targetStep = typeof payload.step === 'number' ? payload.step : 1;
    applyBookingReviewDraft(payload, targetStep, shouldNavigate);
  };

  const executeUiAction = (action: AgentUiAction) => {
    if (action.type === 'GO_TO_BOOKING_REVIEW' && action.payload) {
      applyBookingReviewDraft(action.payload, 3, true);
    } else if (action.type === 'PREFILL_BOOKING' && action.payload) {
      applyPrefillBooking(action.payload, Boolean(action.payload.autoNavigate));
    } else if (action.type === 'NAVIGATE' && action.payload?.path) {
      navigate(action.payload.path);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const trimmed = String(overrideText ?? input).trim();
    if (!trimmed || loading) return;

    setError(null);
    if (!overrideText) setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const streamMsgId = `a-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: streamMsgId,
      role: 'assistant',
      content: '',
      quickReplies: [],
      richCards: [],
      uiActions: [],
    };
    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setLoading(true);

    try {
      const { draft } = loadBookingDraft();
      await streamConciergeChat(
        {
          sessionId,
          message: trimmed,
          language,
          context: {
            source: 'PORTFOLIO',
            page: location.pathname,
            bookingDraft: draft,
          },
        },
        {
          onSession: (s) => {
            if (s.sessionId) {
              setSessionId(s.sessionId);
              try {
                sessionStorage.setItem(SESSION_STORAGE_KEY, s.sessionId);
              } catch {
                // ignore
              }
            }
          },
          onDelta: (deltaText) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId ? { ...m, content: `${m.content}${deltaText}` } : m
              )
            );
          },
          onCard: (card) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId
                  ? { ...m, richCards: [...(m.richCards || []), card] }
                  : m
              )
            );
          },
          onAction: (action) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId
                  ? { ...m, uiActions: [...(m.uiActions || []), action] }
                  : m
              )
            );
            executeUiAction(action);
          },
          onQuickReplies: (quickReplies) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === streamMsgId ? { ...m, quickReplies } : m))
            );
          },
          onDone: (doneData) => {
            if (doneData?.reply) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === streamMsgId && !m.content.trim()
                    ? { ...m, content: doneData.reply }
                    : m
                )
              );
            }
          },
          onError: (streamErr) => {
            setError(streamErr.message || 'Unable to reach Concierge right now.');
          },
        }
      );
    } catch {
      const lower = trimmed.toLowerCase();
      const tom = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const dayAfter = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

      let fallbackReply =
        language === 'am'
          ? 'መልካ አዳማ ሆቴል (አባ ገዳ አዳራሽ ፊት ለፊት) 56 ክፍሎች፣ ሬስቶራንት፣ ስፓ እና የስብሰባ አዳራሾች አሉት። በቀጥታ ለማስያዝ ወደ Booking ገጽ ይሂዱ ወይም +251 96 992 9292 ይደውሉ።'
          : 'Melka Adama Hotel features 56 rooms & suites opposite Aba Gadaa Conference Center, Ethiopian & international dining, Health Club & Spa, and conference & wedding halls. Explore rooms or start your reservation below, or reach Front Desk 24/7 on +251 96 992 9292.';
      let fallbackCards: AgentRichCard[] = [];

      if (lower.includes('event') || lower.includes('conference') || lower.includes('wedding') || lower.includes('ስብሰባ')) {
        fallbackReply =
          language === 'am'
            ? 'የአባ ገዳ ቪው የስብሰባ አዳራሽ (እስከ 220 እንግዶች) እና የመልካ የሰርግ አዳራሽ (350 እንግዶች) አለን። ዝርዝር ለማየት Events ገጽን ይክፈቱ።'
            : 'Our Conference & Wedding Wing offers Aba Gadaa View Hall (up to 220 delegates), Melka Wedding & Banquet Hall (up to 350 guests), and Executive Meeting Room (45 seats). Visit the Events page to request a tailored package.';
      } else if (lower.includes('room') || lower.includes('book') || lower.includes('avail') || lower.includes('ክፍል')) {
        fallbackReply =
          language === 'am'
            ? 'ከዚህ በታች ያሉትን 3 የክፍል ምድቦች (Standard, Deluxe, Executive Suite) ይመልከቱ እና Edit on Page በመጫን ቀጥታ ያስይዙ።'
            : 'Here are our 3 room tiers at Melka Adama Hotel (total rates include 10% Service Charge and 15% VAT). Select any tier to continue on the Booking page.';
        fallbackCards = [
          {
            type: 'ROOM_QUOTE',
            data: {
              checkInDate: tom,
              checkOutDate: dayAfter,
              adults: 2,
              children: 0,
              guestType: 'DOMESTIC',
              roomCount: 1,
              categories: rooms.slice(0, 3).map((rm) => ({
                roomTypeId: rm.id,
                name: rm.name,
                availableRoomsCount: rm.availableRoomsCount,
                nights: 1,
                totalPayable: Math.round(Number(rm.basePrice || 0) * 1.1 * 1.15),
                currency: 'ETB',
                availableRooms: (rm.availableRooms || []).slice(0, 4),
              })),
            },
          },
        ];
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === streamMsgId
            ? {
                ...m,
                content: fallbackReply,
                richCards: fallbackCards,
                quickReplies: language === 'am' ? QUICK_PROMPTS_AM : QUICK_PROMPTS_EN,
              }
            : m
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSessionId(null);
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    setMessages([
      {
        id: 'welcome-reset',
        role: 'assistant',
        content:
          language === 'am'
            ? 'ሰላም! ክፍል ማስያዝ፣ ዝግጅት ማቀድ ወይም ቦታ መፈለግ ይፈልጋሉ?'
            : 'Fresh start! What dates or services can I help you with?',
        quickReplies: language === 'am' ? QUICK_PROMPTS_AM : QUICK_PROMPTS_EN,
      },
    ]);
    setError(null);
  };

  const hotelName = hotel?.name || 'Melka Adama Hotel';
  const hotelLogo = hotel?.logoUrl || '/logo.png';
  const quickPrompts = language === 'am' ? QUICK_PROMPTS_AM : QUICK_PROMPTS_EN;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#3D4F24] text-white border border-white/20 text-xs font-semibold tracking-[0.1em] uppercase shadow-xl hover:bg-[#5D7430] transition-colors duration-200 cursor-pointer"
        aria-label="Ask Concierge"
      >
        <MessageSquare className="w-4 h-4 text-[#F6CE55]" />
        <span>Ask Concierge</span>
      </button>

      <div
        className={`fixed inset-0 z-[90] flex justify-end transition-opacity duration-200 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="absolute inset-0 bg-[#1F2912]/60 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        />
        <aside
          aria-label="Hotel AI Concierge Drawer"
          className={`relative z-10 w-full sm:w-[420px] h-full bg-white border-l border-[#E2E5DE] shadow-2xl flex flex-col transition-transform duration-300 ${
            isOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 bg-[#1F2912] text-white shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={hotelLogo}
                alt={hotelName}
                className="w-9 h-9 rounded-lg bg-white p-0.5 object-contain shrink-0"
              />
              <div className="min-w-0">
                <h3 className="font-display text-base text-[#F6CE55] font-semibold truncate">
                  {hotelName}
                </h3>
                <p className="text-white/75 text-[11px] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
                  24/7 AI Guest Concierge
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setLanguage((l) => (l === 'en' ? 'am' : 'en'))}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                title="Switch English / Amharic"
              >
                {language === 'am' ? 'EN' : 'አማ'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                title="New conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Close Concierge"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick-prompt bar */}
          <div className="px-4 py-2 bg-[#F4F5F2] border-b border-[#E2E5DE] flex items-center gap-2 overflow-x-auto shrink-0">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => handleSend(prompt)}
                className="px-3 py-1 rounded-full bg-white border border-[#E2E5DE] hover:border-[#3D4F24] text-[#1F2912] text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-white">
            {messages.map((msg, msgIndex) => {
              const isLatestAssistant =
                msg.role === 'assistant' && msgIndex === messages.length - 1 && !loading;

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-2.5 text-xs sm:text-[13px] ${
                      msg.role === 'user'
                        ? 'bg-[#3D4F24] text-white rounded-br-sm'
                        : 'bg-[#F4F5F2] text-[#1F2912] border border-[#E2E5DE] rounded-bl-sm'
                    }`}
                  >
                    {formatFormattedText(msg.content)}
                  </div>

                  {/* Interactive Tappable Quick Replies for Latest Assistant Message */}
                  {isLatestAssistant &&
                    Array.isArray(msg.quickReplies) &&
                    msg.quickReplies.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                        {msg.quickReplies.map((qr) => (
                          <button
                            key={qr}
                            type="button"
                            onClick={() => handleSend(qr)}
                            className="px-3 py-1.5 rounded-full bg-[#F4F5F2] hover:bg-[#3D4F24] text-[#1F2912] hover:text-white border border-[#3D4F24]/20 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            {qr}
                          </button>
                        ))}
                      </div>
                    )}

                  {/* Rich Cards */}
                  {Array.isArray(msg.richCards) &&
                    msg.richCards.map((card, idx) => {
                      if (card.type === 'ROOM_QUOTE' && card.data?.categories) {
                        return (
                          <div key={`rc-${idx}`} className="mt-2 w-full space-y-2">
                            {card.data.categories.map((cat: any) => (
                              <div
                                key={cat.roomTypeId}
                                className="p-3 rounded-xl bg-white border border-[#E2E5DE] shadow-sm space-y-2"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-xs font-bold text-[#1F2912] flex items-center gap-1.5">
                                      <BedDouble className="w-3.5 h-3.5 text-[#3D4F24]" />
                                      {cat.name}
                                    </p>
                                    <p className="text-[11px] text-[#5A634A] mt-0.5 tabular-nums">
                                      {cat.availableRoomsCount} open | {cat.nights} night{cat.nights > 1 ? 's' : ''}
                                    </p>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <p className="text-xs font-bold text-[#3D4F24] tabular-nums">
                                      {Number(cat.totalPayable).toLocaleString()} {cat.currency}
                                    </p>
                                    <p className="text-[10px] text-[#5A634A]">incl. taxes</p>
                                  </div>
                                </div>

                                {/* Interactive Room Number Pills */}
                                {Array.isArray(cat.availableRooms) && cat.availableRooms.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {cat.availableRooms.slice(0, 6).map((rm: any) => (
                                      <button
                                        key={rm.id}
                                        type="button"
                                        disabled={loading}
                                        onClick={() =>
                                          handleSend(
                                            `I pick ${cat.name} (1 room, Room ${rm.number}) for ${card.data.checkInDate} to ${card.data.checkOutDate}`
                                          )
                                        }
                                        className="px-2.5 py-1 rounded-lg bg-[#F4F5F2] hover:bg-[#3D4F24] text-[#1F2912] hover:text-white border border-[#E2E5DE] text-[11px] font-semibold tabular-nums transition-colors cursor-pointer"
                                      >
                                        Room {rm.number}
                                      </button>
                                    ))}
                                  </div>
                                )}

                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    disabled={loading || cat.availableRoomsCount === 0}
                                    onClick={() =>
                                      handleSend(
                                        `I pick ${cat.name} (${card.data.roomCount || 1} room) for ${card.data.checkInDate} to ${card.data.checkOutDate}`
                                      )
                                    }
                                    className="flex-1 py-1.5 px-3 rounded-lg bg-[#3D4F24] hover:bg-[#5D7430] disabled:opacity-40 text-white text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <span>Select in Chat</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      applyPrefillBooking(
                                        {
                                          checkInDate: card.data.checkInDate,
                                          checkOutDate: card.data.checkOutDate,
                                          adults: card.data.adults,
                                          children: card.data.children,
                                          guestType: card.data.guestType,
                                          roomCount: card.data.roomCount,
                                          selectedRoomTypeId: cat.roomTypeId,
                                          selectedRoomIds: (cat.availableRooms || [])
                                            .slice(0, card.data.roomCount || 1)
                                            .map((r: any) => r.id),
                                          step: 1,
                                        },
                                        true
                                      );
                                      setIsOpen(false);
                                    }}
                                    className="py-1.5 px-2.5 rounded-lg bg-[#F4F5F2] hover:bg-[#E2E5DE] text-[#1F2912] text-[11px] font-medium cursor-pointer"
                                  >
                                    Edit on Page
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      }

                      if (card.type === 'BOOKING_REVIEW_READY' && card.data) {
                        const r = card.data;
                        return (
                          <div
                            key={`br-${idx}`}
                            className="mt-2 w-full p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-500/30 space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F2912]">
                                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                                Ready for Review &amp; Pay
                              </span>
                              <span className="text-xs font-bold text-[#3D4F24] tabular-nums">
                                {Number(r.totalPayable).toLocaleString()} {r.currency}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#5A634A] tabular-nums">
                              {r.roomTypeName} | Room {Array.isArray(r.roomNumbers) ? r.roomNumbers.join(', ') : ''} | {r.checkInDate} to {r.checkOutDate}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                navigate('/booking?step=review');
                                setIsOpen(false);
                              }}
                              className="w-full py-2 px-3 rounded-lg bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                            >
                              <span>Open Review &amp; Pay</span>
                            </button>
                          </div>
                        );
                      }

                      if (card.type === 'BOOKING_CREATED' && card.data) {
                        const b = card.data;
                        return (
                          <div
                            key={`bc-${idx}`}
                            className="mt-2 w-full p-4 rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/25 space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1F2912]">
                                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                                Hold Created: {b.bookingReference}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#E59A1C]/20 text-[#1F2912] text-[10px] font-bold">
                                20m Hold
                              </span>
                            </div>
                            <p className="text-[11px] text-[#5A634A] tabular-nums">
                              {b.roomTypeName} × {b.roomCount}
                              {Array.isArray(b.assignedRooms) && b.assignedRooms.length > 0
                                ? ` (Room${b.assignedRooms.length > 1 ? 's' : ''} ${b.assignedRooms.join(', ')})`
                                : ''}
                              {' | '}
                              {b.checkInDate} to {b.checkOutDate}
                            </p>
                            <p className="text-xs font-bold text-[#1F2912] tabular-nums">
                              Total Payable: {Number(b.totalPayable).toLocaleString()} {b.currency}
                            </p>
                            {b.checkoutPaymentUrl && (
                              <a
                                href={b.checkoutPaymentUrl}
                                target="_top"
                                className="w-full py-2.5 px-3 rounded-xl bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] text-xs font-bold flex items-center justify-center gap-2 transition-colors shadow-sm"
                              >
                                <span>Complete Payment via Chapa / Telebirr</span>
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {b.manageUrl && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigate(b.manageUrl);
                                  setIsOpen(false);
                                }}
                                className="w-full py-2 px-3 rounded-lg bg-white border border-[#E2E5DE] hover:border-[#3D4F24] text-[#1F2912] text-[11px] font-semibold cursor-pointer"
                              >
                                View Reservation &amp; Ticket
                              </button>
                            )}
                          </div>
                        );
                      }

                      if (card.type === 'MENU_ITEMS' && Array.isArray(card.data?.items)) {
                        return (
                          <div key={`mi-${idx}`} className="mt-2 w-full space-y-1.5">
                            {card.data.items.slice(0, 4).map((item: any) => (
                              <div
                                key={item.id}
                                className="p-2.5 rounded-xl bg-white border border-[#E2E5DE] flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[#1F2912] truncate flex items-center gap-1.5">
                                    <UtensilsCrossed className="w-3 h-3 text-[#3D4F24] shrink-0" />
                                    {item.name}
                                  </p>
                                  <p className="text-[10px] text-[#5A634A] truncate">
                                    {item.category} | ~{item.prepTimeMins || 15} mins
                                  </p>
                                </div>
                                <span className="text-xs font-bold text-[#3D4F24] shrink-0 tabular-nums">
                                  {Number(item.price).toLocaleString()} ETB
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      }

                      return null;
                    })}

                  {/* Standalone OPEN_PAYMENT_URL UI action fallback if not already rendered inside card */}
                  {Array.isArray(msg.uiActions) &&
                    !msg.richCards?.some((c) => c.type === 'BOOKING_CREATED') &&
                    msg.uiActions
                      .filter((a) => a.type === 'OPEN_PAYMENT_URL' && a.payload?.url)
                      .map((a, idx) => (
                        <a
                          key={`pa-${idx}`}
                          href={a.payload.url}
                          target="_top"
                          className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] text-xs font-bold shadow-sm transition-colors"
                        >
                          <span>{a.payload.label || 'Complete Payment via Chapa / Telebirr'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      ))}
                </div>
              );
            })}

            {loading && !messages[messages.length - 1]?.content && (
              <div className="flex items-center gap-2 text-xs text-[#5A634A] bg-[#F4F5F2] border border-[#E2E5DE] rounded-2xl px-4 py-2.5 w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#3D4F24]" />
                <span>Connecting...</span>
              </div>
            )}

            {error && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {error}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-3.5 border-t border-[#E2E5DE] bg-[#F4F5F2] shrink-0"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  language === 'am'
                    ? 'አጭር መልስ ይጻፉ...'
                    : 'Type a quick reply...'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#E2E5DE] text-xs sm:text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="p-2.5 rounded-xl bg-[#3D4F24] hover:bg-[#5D7430] disabled:opacity-45 text-white transition-colors cursor-pointer shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[10px] text-[#5A634A] text-center mt-2 tabular-nums">
              {hotel?.contactPhone || '+251 96 992 9292'} | Check-in 14:00 | Check-out 11:00
            </p>
          </form>
        </aside>
      </div>
    </>
  );
}
