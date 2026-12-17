import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Loader2,
  Sparkles,
  RotateCcw,
  UtensilsCrossed,
  Plus,
  CheckCircle2,
  ExternalLink,
  Tag,
  Clock,
  ArrowRight,
} from 'lucide-react';
import {
  streamConciergeChat,
  AgentRichCard,
  AgentUiAction,
  ApiOrder,
} from '../lib/api';
import { CartItem, Dish, ScannedLocation } from '../types';
import { TabType } from './BottomNav';

interface AgentConciergeDrawerProps {
  hotelName?: string;
  currentTab: TabType;
  scannedLocation: ScannedLocation | null;
  cart: CartItem[];
  dishes: Dish[];
  hasScannedQr: boolean;
  onRequestScanQr: () => void;
  onAddToCart: (item: CartItem) => void;
  onSyncCart?: (items: any[], openCheckout: boolean) => void;
  onNavigateTab: (tab: TabType) => void;
  onOrderCreated: (apiOrder: ApiOrder) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  quickReplies?: string[];
  richCards?: AgentRichCard[];
  uiActions?: AgentUiAction[];
}

const SESSION_STORAGE_KEY = 'hms_menu_agent_session_id';

const QUICK_PROMPTS_EN = [
  'Recommend Ethiopian dishes',
  'Family meal deals',
  'Order coffee & snacks to my table',
];

const QUICK_PROMPTS_AM = [
  'የኢትዮጵያ ምግቦችን ምከረኝ',
  'የቤተሰብ ቅናሽ ፓኬጅ',
  'ቡና እና ቁርስ ወደ ጠረጴዛዬ እዘዝ',
];

function formatMessageText(text: string): React.ReactNode {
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
                  className="px-1.5 py-0.5 rounded bg-[#162436]/10 text-[#162436] font-mono text-[11px]"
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

export const AgentConciergeDrawer: React.FC<AgentConciergeDrawerProps> = ({
  hotelName = 'Dembel View International Hotel',
  currentTab,
  scannedLocation,
  cart,
  dishes,
  hasScannedQr,
  onRequestScanQr,
  onAddToCart,
  onSyncCart,
  onNavigateTab,
  onOrderCreated,
}) => {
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
      id: 'menu-welcome',
      role: 'assistant',
      content:
        'Welcome to our Kitchen & Lounge AI Concierge! Ask for dish recommendations, check Family Plan discounts, add items to your cart, or tell me what to order to your table or room.',
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, loading]);

  const addRecommendedDishToCart = (item: any, quantity = 1, optionIds: string[] = []) => {
    if (!hasScannedQr) {
      setIsOpen(false);
      onRequestScanQr();
      return;
    }
    const existingDish = dishes.find((d) => d.id === item.id);
    const dish: Dish = existingDish || {
      id: item.id,
      name: item.name,
      description: item.description || '',
      price: Number(item.price || 0),
      category: String(item.category || 'mains').toLowerCase(),
      image:
        item.imageUrl ||
        'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=85',
      prepTimeMins: item.prepTimeMins ?? 15,
    };

    onAddToCart({
      cartId: `agent-${dish.id}-${Date.now()}`,
      dish,
      quantity: Math.max(1, Number(quantity) || 1),
      unitPrice: dish.price,
      selectedOptionIds: optionIds,
    });
  };

  const executeUiAction = (action: AgentUiAction) => {
    if (action.type === 'SYNC_CART_AND_CHECKOUT' && action.payload) {
      const items = Array.isArray(action.payload.items) ? action.payload.items : [];
      const openCheckout = Boolean(action.payload.openCheckout);
      if (onSyncCart) {
        onSyncCart(items, openCheckout);
      } else {
        for (const it of items) {
          if (it?.menuItemId || it?.id) {
            addRecommendedDishToCart(
              { ...it, id: it.menuItemId || it.id, price: it.unitPrice },
              it.quantity || 1
            );
          }
        }
        if (openCheckout) onNavigateTab('cart');
      }
      if (openCheckout) {
        window.setTimeout(() => setIsOpen(false), 500);
      }
    } else if (action.type === 'ADD_TO_MENU_CART' && action.payload) {
      const items = Array.isArray(action.payload.items) ? action.payload.items : [action.payload];
      for (const it of items) {
        if (it?.id || it?.menuItemId) {
          addRecommendedDishToCart(
            { ...it, id: it.id || it.menuItemId },
            it.quantity || 1,
            it.optionIds || []
          );
        }
      }
    } else if (action.type === 'NAVIGATE' && action.payload?.tab) {
      if (action.payload.order) {
        onOrderCreated(action.payload.order);
      }
      onNavigateTab(action.payload.tab as TabType);
    }
  };

  const handleSend = async (overrideText?: string) => {
    const trimmed = String(overrideText ?? input).trim();
    if (!trimmed || loading) return;

    setError(null);
    if (!overrideText) setInput('');

    const streamMsgId = `a-${Date.now() + 1}`;
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', content: trimmed },
      { id: streamMsgId, role: 'assistant', content: '', quickReplies: [], richCards: [], uiActions: [] },
    ]);
    setLoading(true);

    try {
      const cartPayload = cart.map((c) => ({
        menuItemId: c.dish.id,
        name: c.dish.name,
        quantity: c.quantity,
        unitPrice: c.unitPrice,
      }));
      await streamConciergeChat(
        {
          sessionId,
          message: trimmed,
          language,
          context: {
            source: 'MENU',
            page: currentTab,
            tableQrToken: scannedLocation?.qrToken || null,
            currentCart: cartPayload,
            cartState: cartPayload,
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
            if (card.type === 'ORDER_CREATED' && card.data?.apiOrder) {
              onOrderCreated(card.data.apiOrder);
            }
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId ? { ...m, richCards: [...(m.richCards || []), card] } : m
              )
            );
          },
          onAction: (action) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === streamMsgId ? { ...m, uiActions: [...(m.uiActions || []), action] } : m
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
            setError(streamErr.message || 'Unable to reach Dining Concierge.');
          },
        }
      );
    } catch (err: any) {
      setError(err.message || 'Unable to reach Dining Concierge.');
      setMessages((prev) => prev.filter((m) => !(m.id === streamMsgId && !m.content.trim())));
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
        id: 'menu-welcome-reset',
        role: 'assistant',
        content:
          language === 'am'
            ? 'አዲስ ውይይት ተጀምሯል። ምግብ ወይም መጠጥ ለማዘዝ ይጠይቁኝ።'
            : 'Fresh session started. What dishes or drinks can I recommend for you?',
      },
    ]);
    setError(null);
  };

  const quickPrompts = language === 'am' ? QUICK_PROMPTS_AM : QUICK_PROMPTS_EN;

  return (
    <>
      {currentTab !== 'landing' && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#162436] text-white border border-[#E89B4B]/50 text-[11px] font-semibold tracking-[0.08em] uppercase shadow-xl hover:bg-[#274060] transition-colors cursor-pointer"
          aria-label="Ask Dining Concierge"
        >
          <Sparkles className="w-3.5 h-3.5 text-[#E89B4B]" />
          <span>Ask Concierge</span>
        </button>
      )}

      <div
        className={`fixed inset-0 z-[90] flex justify-end transition-opacity duration-200 ${
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div
          className="absolute inset-0 bg-[#162436]/60 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        />
        <aside
          aria-label="Dining AI Concierge Drawer"
          className={`relative z-10 w-full sm:w-[420px] h-full bg-white border-l border-[#DCE2EA] shadow-2xl flex flex-col transition-transform duration-300 ${
            isOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 bg-[#162436] text-white shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#C26D1F]/20 border border-[#E89B4B]/40 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4 text-[#E89B4B]" />
              </div>
              <div className="min-w-0">
                <h3 className="font-serif-luxury text-base text-[#E89B4B] font-semibold truncate">
                  {hotelName}
                </h3>
                <p className="text-white/75 text-[11px] truncate">
                  {scannedLocation ? `${scannedLocation.label} • AI Concierge` : 'Kitchen & Lounge Assistant'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setLanguage((l) => (l === 'en' ? 'am' : 'en'))}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer"
                title="Switch English / Amharic"
              >
                {language === 'am' ? 'EN' : 'አማ'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                title="Reset session"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Quick prompts */}
          <div className="px-4 py-2.5 bg-[#F4F6F9] border-b border-[#DCE2EA] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => handleSend(prompt)}
                className="px-3 py-1.5 rounded-full bg-white border border-[#DCE2EA] hover:border-[#C26D1F] text-[#162436] text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Feed */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-white">
            {messages.map((msg, msgIndex) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs sm:text-[13px] ${
                    msg.role === 'user'
                      ? 'bg-[#162436] text-white rounded-br-sm'
                      : 'bg-[#F4F6F9] text-[#0F172A] border border-[#DCE2EA] rounded-bl-sm'
                  }`}
                >
                  {formatMessageText(msg.content)}
                </div>

                {msg.role === 'assistant' &&
                  msgIndex === messages.length - 1 &&
                  !loading &&
                  Array.isArray(msg.quickReplies) &&
                  msg.quickReplies.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                      {msg.quickReplies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => handleSend(qr)}
                          className="px-3 py-1.5 rounded-full bg-[#162436]/5 hover:bg-[#162436] text-[#162436] hover:text-white border border-[#162436]/20 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                  )}

                {Array.isArray(msg.richCards) &&
                  msg.richCards.map((card, idx) => {
                    if (card.type === 'MENU_ITEMS' && card.data) {
                      const items = card.data.items || [];
                      const promos = card.data.promotions || [];
                      return (
                        <div key={`mi-${idx}`} className="mt-2.5 w-full space-y-2">
                          {promos.length > 0 && (
                            <div className="p-2.5 rounded-xl bg-amber-50 border border-[#E89B4B]/40 flex items-center gap-2 text-[11px] text-[#162436]">
                              <Tag className="w-3.5 h-3.5 text-[#C26D1F] shrink-0" />
                              <span>
                                <strong>{promos[0].packageName}:</strong> {promos[0].discountPercent}% off with code{' '}
                                <code className="font-mono font-bold text-[#C26D1F]">{promos[0].code}</code>
                              </span>
                            </div>
                          )}

                          {items.slice(0, 6).map((item: any) => (
                            <div
                              key={item.id}
                              className="p-3 rounded-xl bg-white border border-[#DCE2EA] flex items-center justify-between gap-2.5 shadow-sm"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-[#162436] truncate">{item.name}</p>
                                <p className="text-[11px] text-[#475569] truncate">
                                  {item.category} • ~{item.prepTimeMins || 15} mins
                                </p>
                                <p className="text-xs font-bold text-[#C26D1F] mt-0.5 tabular-nums">
                                  {Number(item.price).toLocaleString()} ETB
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => addRecommendedDishToCart(item, 1)}
                                className="px-3 py-1.5 rounded-lg bg-[#162436] hover:bg-[#274060] text-white text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      );
                    }

                    if (card.type === 'ORDER_CREATED' && card.data) {
                      const o = card.data;
                      return (
                        <div
                          key={`oc-${idx}`}
                          className="mt-2.5 w-full p-4 rounded-xl bg-[#F4F6F9] border border-[#C26D1F]/40 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#162436]">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              Order Sent: {o.locationName}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              <Clock className="w-2.5 h-2.5" />
                              {o.status}
                            </span>
                          </div>
                          <ul className="space-y-1 text-[11px] text-[#475569]">
                            {(o.items || []).map((it: any, iIdx: number) => (
                              <li key={iIdx} className="flex justify-between">
                                <span>{it.quantity}x {it.name}</span>
                                <span className="font-mono">{(it.unitPrice * it.quantity).toLocaleString()} ETB</span>
                              </li>
                            ))}
                          </ul>
                          <div className="pt-2 border-t border-[#DCE2EA] flex justify-between text-xs font-bold text-[#0F172A]">
                            <span>Total (incl. 12.5% + 15% VAT)</span>
                            <span className="font-mono text-[#C26D1F]">{Number(o.total).toLocaleString()} {o.currency}</span>
                          </div>

                          {o.checkoutPaymentUrl && (
                            <a
                              href={o.checkoutPaymentUrl}
                              target="_top"
                              className="w-full py-2.5 px-3 rounded-xl bg-[#C26D1F] hover:bg-[#A55916] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                            >
                              <span>Pay Online via Chapa / Telebirr</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              onNavigateTab('orders');
                              setIsOpen(false);
                            }}
                            className="w-full py-2 px-3 rounded-lg bg-[#162436] hover:bg-[#274060] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <span>Track Live Kitchen Status</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    }

                    return null;
                  })}
              </div>
            ))}

            {loading && !messages[messages.length - 1]?.content && (
              <div className="flex items-center gap-2 text-xs text-[#475569] bg-[#F4F6F9] border border-[#DCE2EA] rounded-2xl px-4 py-2.5 w-fit">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C26D1F]" />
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
            className="p-3.5 border-t border-[#DCE2EA] bg-[#F4F6F9] shrink-0"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  language === 'am'
                    ? 'ስለ ምግብ ወይም ትዕዛዝ ይጠይቁ...'
                    : 'Ask for dishes, deals, or place an order...'
                }
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#DCE2EA] text-xs sm:text-sm text-[#0F172A] placeholder-[#475569]/60 focus:outline-none focus:border-[#162436]"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="p-2.5 rounded-xl bg-[#C26D1F] hover:bg-[#A55916] disabled:opacity-45 text-white transition-colors cursor-pointer shrink-0"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </aside>
      </div>
    </>
  );
};
