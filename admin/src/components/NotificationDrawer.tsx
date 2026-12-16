import React, { useState } from 'react';
import {
  X,
  Check,
  Bell,
  AlertTriangle,
  ChefHat,
  CheckCircle2,
  Trash2,
  Mail,
  User,
  Phone,
  MessageSquare,
  Send,
  ExternalLink,
  Copy,
  Loader2,
  Tag,
  Filter,
  Globe,
} from 'lucide-react';
import { NotificationItem } from '../types';

type NotificationFilter = 'all' | 'portfolio' | 'system' | 'orders';

function getNotificationCategory(item: NotificationItem): Exclude<NotificationFilter, 'all'> {
  if (item.type === 'contact' || item.source === 'portfolio' || Boolean(item.contactInquiry)) {
    return 'portfolio';
  }
  if (item.type === 'order' || item.type === 'kitchen' || item.source === 'orders' || item.source === 'kitchen') {
    return 'orders';
  }
  return 'system';
}

function getSourceBadgeLabel(item: NotificationItem): string {
  if (item.contactInquiry) {
    const src = String(item.contactInquiry.source || '').toUpperCase();
    if (src === 'CONTACT_PAGE') return 'Website | /contact';
    if (src === 'EVENTS_PAGE') return 'Website | /events';
    if (src === 'WELLNESS_PAGE') return 'Website | /wellness';
    return 'Website Inquiry';
  }
  if (item.type === 'order') return 'Live Orders';
  if (item.type === 'kitchen') return 'Kitchen Display';
  if (item.type === 'staff') return 'Staff Alert';
  return 'System';
}

interface ReplyResult {
  deliveredVia: 'smtp' | 'dev_preview';
  recipientEmail: string;
  subject: string;
}

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  hotelName?: string;
  onMarkAsRead: (id: string) => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onSelectOrder?: (orderId: string) => void;
  onReplyInquiryEmail?: (
    notification: NotificationItem,
    payload: { subject: string; message: string }
  ) => Promise<ReplyResult>;
}

function buildMailtoHref(
  email: string,
  subject: string,
  name: string,
  originalMessage: string,
  hotelName: string
): string {
  const replySubject = `Re: ${subject || 'Your Inquiry'} — ${hotelName}`;
  const body = `Dear ${name || 'Guest'},\n\nThank you for contacting ${hotelName}.\n\n\n\n--- Original Message ---\n${originalMessage}`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(replySubject)}&body=${encodeURIComponent(body)}`;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  hotelName = 'Melka Adama Hotel',
  onMarkAsRead,
  onMarkAllRead,
  onClearAll,
  onSelectOrder,
  onReplyInquiryEmail,
}) => {
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replySubject, setReplySubject] = useState('');
  const [replyMessage, setReplyMessage] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replyFeedbackById, setReplyFeedbackById] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<NotificationFilter>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);

  if (!isOpen) return null;

  const counts = {
    all: notifications.length,
    portfolio: notifications.filter((n) => getNotificationCategory(n) === 'portfolio').length,
    system: notifications.filter((n) => getNotificationCategory(n) === 'system').length,
    orders: notifications.filter((n) => getNotificationCategory(n) === 'orders').length,
  };

  const unreadByFilter = {
    all: notifications.filter((n) => !n.isRead).length,
    portfolio: notifications.filter((n) => !n.isRead && getNotificationCategory(n) === 'portfolio').length,
    system: notifications.filter((n) => !n.isRead && getNotificationCategory(n) === 'system').length,
    orders: notifications.filter((n) => !n.isRead && getNotificationCategory(n) === 'orders').length,
  };

  const filteredNotifications = notifications.filter((item) => {
    if (activeFilter !== 'all' && getNotificationCategory(item) !== activeFilter) {
      return false;
    }
    if (unreadOnly && item.isRead) {
      return false;
    }
    return true;
  });

  const filterTabs: { id: NotificationFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'portfolio', label: 'Messages' },
    { id: 'system', label: 'System' },
    { id: 'orders', label: 'Orders' },
  ];

  const openInlineReply = (item: NotificationItem) => {
    const inquiry = item.contactInquiry;
    if (!inquiry) return;
    if (replyingId === item.id) {
      setReplyingId(null);
      setReplyError(null);
      return;
    }
    setReplyingId(item.id);
    setReplySubject(`Re: ${inquiry.subject || 'Your Inquiry'} — ${hotelName}`);
    setReplyMessage(`Dear ${inquiry.name || 'Guest'},\n\nThank you for reaching out to ${hotelName}. `);
    setReplyError(null);
    onMarkAsRead(item.id);
  };

  const handleSendReply = async (e: React.FormEvent, item: NotificationItem) => {
    e.preventDefault();
    if (!onReplyInquiryEmail || !replySubject.trim() || !replyMessage.trim()) return;
    setSendingId(item.id);
    setReplyError(null);
    try {
      const result = await onReplyInquiryEmail(item, {
        subject: replySubject.trim(),
        message: replyMessage.trim(),
      });
      setReplyingId(null);
      setReplyFeedbackById((prev) => ({
        ...prev,
        [item.id]:
          result.deliveredVia === 'smtp'
            ? `Email sent to ${result.recipientEmail}`
            : `Reply recorded & logged for ${result.recipientEmail} (SMTP not configured — use Mail App to send from desktop)`,
      }));
    } catch (err: any) {
      setReplyError(err?.message || 'Failed to send email reply');
    } finally {
      setSendingId(null);
    }
  };

  const handleCopyEmail = async (itemId: string, email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedId(itemId);
      setTimeout(() => setCopiedId((prev) => (prev === itemId ? null : prev)), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#1F2912]/60 backdrop-blur-xs animate-fadeIn"
      onClick={onClose}
    >
      <div
        id="notification-drawer"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#F4F5F2] h-full border-l border-[#3D4F24]/20 flex flex-col shadow-2xl animate-slideLeft"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 bg-[#1F2912] text-[#F4F5F2] border-b border-[#E59A1C]/30">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-[#3D4F24] text-[#F6CE55]">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold font-serif-luxury text-[#F4F5F2]">Notifications</h2>
              <p className="text-xs text-[#F6CE55]/85">
                {notifications.filter((n) => !n.isRead).length} unread alerts
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-[#F4F5F2]/75 hover:text-white rounded-xl hover:bg-[#3D4F24]/60 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="px-4 py-3 bg-white border-b border-[#3D4F24]/15 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#5A634A]">
              <Filter className="w-3 h-3 text-[#E59A1C]" />
              <span>Source &amp; Type</span>
            </span>
            <button
              type="button"
              onClick={() => setUnreadOnly((prev) => !prev)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-colors cursor-pointer ${
                unreadOnly
                  ? 'bg-[#3D4F24] border-[#3D4F24] text-[#F4F5F2]'
                  : 'bg-[#F4F5F2] border-[#3D4F24]/20 text-[#3D4F24] hover:border-[#3D4F24]/40'
              }`}
            >
              Unread only ({unreadByFilter[activeFilter]})
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {filterTabs.map((tab) => {
              const isActive = activeFilter === tab.id;
              const unreadCount = unreadByFilter[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`px-2 py-1.5 rounded-xl text-[11px] font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer border ${
                    isActive
                      ? 'bg-[#3D4F24] text-[#F4F5F2] border-[#3D4F24]'
                      : 'bg-[#F4F5F2] text-[#3D4F24] border-[#3D4F24]/15 hover:border-[#3D4F24]/40'
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9px] font-mono ${
                      isActive
                        ? 'bg-[#E59A1C] text-[#1F2912]'
                        : unreadCount > 0
                          ? 'bg-[#E59A1C]/20 text-[#C27B0E]'
                          : 'bg-[#3D4F24]/10 text-[#5A634A]'
                    }`}
                  >
                    {counts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions bar */}
        <div className="flex items-center justify-between px-6 py-2.5 bg-[#F4F5F2] border-b border-[#3D4F24]/15 text-xs">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="flex items-center gap-1.5 text-[#3D4F24] hover:text-[#5D7430] font-semibold cursor-pointer"
          >
            <Check className="w-3.5 h-3.5 text-[#E59A1C]" />
            <span>Mark all as read</span>
          </button>

          <button
            type="button"
            onClick={onClearAll}
            className="flex items-center gap-1.5 text-[#5A634A] hover:text-red-600 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear list</span>
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-16 text-[#5A634A]">
              <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-[#5D7430]/50" />
              <p className="text-sm font-semibold text-[#1F2912]">
                {notifications.length === 0 ? 'All caught up!' : 'No matching notifications'}
              </p>
              <p className="text-xs text-[#5A634A] mt-1">
                {notifications.length === 0
                  ? 'No active notifications'
                  : 'Try switching source filters or turning off "Unread only".'}
              </p>
              {(activeFilter !== 'all' || unreadOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveFilter('all');
                    setUnreadOnly(false);
                  }}
                  className="mt-4 px-3 py-1.5 rounded-xl bg-[#3D4F24] text-xs text-[#F4F5F2] font-semibold cursor-pointer"
                >
                  Show all notifications
                </button>
              )}
            </div>
          ) : (
            filteredNotifications.map((item) => {
              const inquiry = item.contactInquiry;
              const isContact = Boolean(inquiry);
              const isReplying = replyingId === item.id;
              const isSending = sendingId === item.id;
              const feedback = replyFeedbackById[item.id];
              const isReplied = Boolean(inquiry?.repliedAt || inquiry?.status === 'COMPLETED');

              return (
                <div
                  key={item.id}
                  onClick={() => {
                    onMarkAsRead(item.id);
                    if (item.orderId && onSelectOrder) {
                      onSelectOrder(item.orderId);
                      onClose();
                    }
                  }}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer relative ${
                    item.isRead
                      ? 'bg-white/70 border-[#3D4F24]/10 text-[#5A634A]'
                      : 'bg-white border-[#E59A1C]/50 text-[#1F2912] shadow-sm'
                  }`}
                >
                  {!item.isRead && (
                    <span className="absolute top-3.5 right-3.5 w-2 h-2 rounded-full bg-[#E59A1C]" />
                  )}

                  {isContact && inquiry ? (
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2 pr-4">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#3D4F24] text-[#F6CE55] text-[10px] font-bold uppercase tracking-wider">
                            <Globe className="w-3 h-3" />
                            <span>{getSourceBadgeLabel(item)}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F4F5F2] border border-[#3D4F24]/15 text-[#3D4F24] text-[10px] font-semibold">
                            <Tag className="w-2.5 h-2.5 text-[#E59A1C]" />
                            <span>{inquiry.subject}</span>
                          </span>
                          {isReplied && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Replied</span>
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-[#5A634A] font-mono shrink-0">
                          {item.time}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5 p-3 rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/15 text-xs">
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-[#E59A1C] shrink-0" />
                          <span className="text-[#5A634A] w-14 shrink-0">Name:</span>
                          <span className="text-[#1F2912] font-semibold truncate">{inquiry.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-[#E59A1C] shrink-0" />
                          <span className="text-[#5A634A] w-14 shrink-0">Email:</span>
                          <span className="text-[#3D4F24] font-mono truncate">{inquiry.email}</span>
                        </div>
                        {inquiry.phone && (
                          <div className="flex items-center gap-2">
                            <Phone className="w-3.5 h-3.5 text-[#E59A1C] shrink-0" />
                            <span className="text-[#5A634A] w-14 shrink-0">Phone:</span>
                            <a
                              href={`tel:${inquiry.phone}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-[#1F2912] hover:text-[#3D4F24] font-mono"
                            >
                              {inquiry.phone}
                            </a>
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-[#F4F5F2] border border-[#3D4F24]/10">
                        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#5A634A] font-semibold mb-1">
                          <MessageSquare className="w-3 h-3 text-[#E59A1C]" />
                          <span>Message</span>
                        </div>
                        <p className="text-xs text-[#1F2912] leading-relaxed whitespace-pre-line">
                          {inquiry.message}
                        </p>
                      </div>

                      {feedback && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-800 flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{feedback}</span>
                        </div>
                      )}

                      <div
                        className="flex flex-wrap items-center gap-2 pt-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {onReplyInquiryEmail && item.serviceRequestId && (
                          <button
                            type="button"
                            onClick={() => openInlineReply(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#3D4F24] hover:bg-[#5D7430] text-[#F4F5F2] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 text-[#F6CE55]" />
                            <span>{isReplying ? 'Hide Reply' : 'Reply via Email'}</span>
                          </button>
                        )}
                        <a
                          href={buildMailtoHref(
                            inquiry.email,
                            inquiry.subject,
                            inquiry.name,
                            inquiry.message,
                            hotelName
                          )}
                          onClick={() => onMarkAsRead(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F5F2] hover:bg-[#3D4F24]/10 border border-[#3D4F24]/20 text-[#3D4F24] text-xs font-semibold transition-colors"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#E59A1C]" />
                          <span>Open Mail App</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyEmail(item.id, inquiry.email)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F4F5F2] hover:bg-[#3D4F24]/10 border border-[#3D4F24]/15 text-[#5A634A] text-xs transition-colors cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>{copiedId === item.id ? 'Copied' : 'Copy Email'}</span>
                        </button>
                      </div>

                      {isReplying && (
                        <form
                          onSubmit={(e) => handleSendReply(e, item)}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2 p-3 rounded-xl bg-[#F4F5F2] border border-[#E59A1C]/40 space-y-2.5"
                        >
                          <div className="flex items-center justify-between text-[11px] text-[#5A634A]">
                            <span>
                              To: <strong className="text-[#3D4F24] font-mono">{inquiry.email}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => setReplyingId(null)}
                              className="text-[#5A634A] hover:text-[#1F2912] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                          <input
                            type="text"
                            required
                            value={replySubject}
                            onChange={(e) => setReplySubject(e.target.value)}
                            placeholder="Email subject"
                            className="w-full px-3 py-2 rounded-xl bg-white border border-[#3D4F24]/20 text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                          />
                          <textarea
                            rows={4}
                            required
                            value={replyMessage}
                            onChange={(e) => setReplyMessage(e.target.value)}
                            placeholder="Write your email response..."
                            className="w-full px-3 py-2 rounded-xl bg-white border border-[#3D4F24]/20 text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24] resize-none"
                          />
                          {replyError && (
                            <p className="text-[11px] text-red-600">{replyError}</p>
                          )}
                          <div className="flex justify-end gap-2">
                            <button
                              type="submit"
                              disabled={isSending}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white disabled:opacity-60 text-[#1F2912] text-xs font-bold cursor-pointer transition-colors"
                            >
                              {isSending ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Sending...</span>
                                </>
                              ) : (
                                <>
                                  <Send className="w-3.5 h-3.5" />
                                  <span>Send Email Reply</span>
                                </>
                              )}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5">
                        {item.type === 'order' && <AlertTriangle className="w-4 h-4 text-[#E59A1C]" />}
                        {item.type === 'kitchen' && <ChefHat className="w-4 h-4 text-[#5D7430]" />}
                        {item.type === 'system' && <Bell className="w-4 h-4 text-[#3D4F24]" />}
                        {item.type === 'staff' && <CheckCircle2 className="w-4 h-4 text-[#5D7430]" />}
                      </div>

                      <div className="flex-1 min-w-0 pr-4">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="px-2 py-0.5 rounded-full bg-[#3D4F24]/10 text-[9px] font-bold uppercase tracking-wider text-[#3D4F24]">
                            {getSourceBadgeLabel(item)}
                          </span>
                          <span className="text-[10px] text-[#5A634A] font-mono">
                            {item.time}
                          </span>
                        </div>
                        <h3 className="text-xs font-bold text-[#1F2912]">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[#5A634A] mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
