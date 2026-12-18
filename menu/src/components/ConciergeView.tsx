import { useState, FormEvent } from 'react';
import { Coffee, Droplets, Utensils, ReceiptText, Bell, Send, CheckCircle2, MessageSquare, Shirt } from 'lucide-react';
import { ConciergeRequest } from '../types';

interface ConciergeViewProps {
  tableNumber: string;
  suiteNumber: string;
  requests: ConciergeRequest[];
  onSendRequest: (type: string, title: string, details?: string) => void;
}

export function ConciergeView({
  tableNumber,
  suiteNumber,
  requests,
  onSendRequest,
}: ConciergeViewProps) {
  const [customNote, setCustomNote] = useState('');
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  const handleQuickRequest = (type: string, title: string, details?: string) => {
    onSendRequest(type, title, details);
    setSentNotice(`Request sent: ${title}`);
    setTimeout(() => setSentNotice(null), 3500);
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!customNote.trim()) return;
    onSendRequest('custom', 'Custom Guest Request', customNote.trim());
    setCustomNote('');
    setSentNotice('Your request has been routed to our hospitality team.');
    setTimeout(() => setSentNotice(null), 3500);
  };

  const serviceButtons = [
    {
      id: 'coffee',
      title: 'Ethiopian Coffee / Tea',
      desc: 'Request fresh Jebena coffee or hot tea service',
      icon: Coffee,
      action: () => handleQuickRequest('coffee', 'Coffee / Tea Service', 'Guest requested Ethiopian coffee or tea service'),
    },
    {
      id: 'water',
      title: 'Refresh Drinking Water',
      desc: 'Chilled bottled still or sparkling mineral water',
      icon: Droplets,
      action: () => handleQuickRequest('water', 'Water Service', 'Drinking water refresh requested'),
    },
    {
      id: 'cutlery',
      title: 'Fresh Cutlery & Napkins',
      desc: 'Clean utensils, napkins, or extra injera plates',
      icon: Utensils,
      action: () => handleQuickRequest('cutlery', 'Cutlery Refresh', 'Extra plates, cutlery, and napkins'),
    },
    {
      id: 'bill',
      title: 'Request Bill / Room Charge',
      desc: `Settle check or folio for ${suiteNumber}`,
      icon: ReceiptText,
      action: () => handleQuickRequest('bill', 'Bill Request', `Bill / folio request for ${suiteNumber}`),
    },
    {
      id: 'laundry',
      title: 'Housekeeping & Laundry',
      desc: 'Request fresh towels, housekeeping, or laundry pickup',
      icon: Shirt,
      action: () => handleQuickRequest('laundry', 'Housekeeping / Laundry', `Guest requested housekeeping/laundry at ${tableNumber}`),
    },
  ];

  return (
    <div
      id="adama-concierge-view"
      className="min-h-full pb-12 pt-4 px-4 max-w-md mx-auto md:max-w-5xl md:px-8 md:pt-8 md:pb-14 space-y-5 md:space-y-6"
    >
      <div className="pt-2">
        <h2 className="font-serif-luxury text-3xl font-bold text-[#162436] tracking-tight">
          Table &amp; Room Service
        </h2>
        <p className="text-xs md:text-sm text-[#475569] mt-1 font-sans">
          24-hour Melka Adama hospitality for {tableNumber} | {suiteNumber}
        </p>
      </div>

      {sentNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2.5 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-medium">{sentNotice}</span>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-[11px] font-bold tracking-wider text-[#162436] uppercase font-sans">
          Quick Assistance
        </h3>

        <div className="space-y-2.5 md:space-y-0 md:grid md:grid-cols-2 md:gap-4">
          {serviceButtons.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                onClick={btn.action}
                className="w-full p-4 rounded-2xl bg-white hover:bg-[#F4F6F9] border border-[#DCE2EA] hover:border-[#162436]/50 text-left flex items-center justify-between gap-3.5 transition-colors group cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-[#F4F6F9] border border-[#DCE2EA] flex items-center justify-center text-[#162436] shrink-0">
                    <Icon className="w-5 h-5 stroke-[1.8]" />
                  </div>
                  <div>
                    <h4 className="font-serif-luxury text-base font-bold text-[#162436] group-hover:text-[#162436] transition-colors leading-tight">
                      {btn.title}
                    </h4>
                    <p className="text-[11px] text-[#475569] mt-0.5 font-sans">
                      {btn.desc}
                    </p>
                  </div>
                </div>
                <div className="w-8 h-8 rounded-lg bg-[#F4F6F9] border border-[#DCE2EA] flex items-center justify-center text-[#162436] group-hover:bg-[#162436] group-hover:text-white transition-colors">
                  <Bell className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-5 rounded-2xl bg-white border border-[#DCE2EA] space-y-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#162436]" />
          <h3 className="text-[11px] font-bold tracking-wider text-[#162436] uppercase font-sans">
            Note to Front Desk or Waiter
          </h3>
        </div>

        <form onSubmit={handleCustomSubmit} className="space-y-3">
          <textarea
            rows={2}
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
            placeholder="e.g. Please bring extra berbere / chill water, or send luggage assistance..."
            className="w-full p-3 bg-[#F4F6F9] border border-[#DCE2EA] rounded-xl text-xs text-[#162436] placeholder-[#475569]/65 focus:outline-none focus:border-[#162436] resize-none font-sans"
          />
          <button
            type="submit"
            disabled={!customNote.trim()}
            className="w-full py-2.5 rounded-xl bg-[#162436] hover:bg-[#274060] disabled:opacity-40 text-[#FFFFFF] text-xs font-semibold tracking-wider uppercase transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5 text-[#E89B4B]" />
            <span>Send Request</span>
          </button>
        </form>
      </div>

      {requests.length > 0 && (
        <div className="p-5 rounded-2xl bg-white border border-[#162436]/15 space-y-3 shadow-xs">
          <h3 className="text-[11px] font-bold tracking-wider text-[#162436] uppercase font-sans">
            Recent Service Tickets
          </h3>
          <div className="space-y-2">
            {requests.slice(-3).reverse().map((req) => (
              <div
                key={req.id}
                className="p-3 rounded-xl bg-[#FFFFFF] border border-[#162436]/15 flex items-center justify-between text-xs"
              >
                <div>
                  <p className="font-semibold text-[#162436]">{req.title}</p>
                  <p className="text-[10px] text-[#475569]">{req.timestamp}</p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#C26D1F]/15 text-[#C26D1F] text-[10px] font-bold border border-[#C26D1F]/30">
                  {req.status === 'sent' ? 'Dispatched' : 'In Progress'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
