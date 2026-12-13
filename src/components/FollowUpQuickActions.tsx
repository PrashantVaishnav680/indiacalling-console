'use client';

import { MessageCircle, MessageSquare } from 'lucide-react';
import { buildPostCallFollowUpMessage } from '@/lib/followup-service';

interface FollowUpQuickActionsProps {
  event: 'hot_lead' | 'missed_call';
  leadName?: string;
  phone?: string;
  agentName?: string;
  summary?: string;
  waLink?: string;
  smsLink?: string;
  followUpStatus?: string;
  compact?: boolean;
}

export default function FollowUpQuickActions({
  event,
  leadName,
  phone,
  agentName,
  summary,
  waLink: savedWaLink,
  smsLink: savedSmsLink,
  followUpStatus,
  compact = false,
}: FollowUpQuickActionsProps) {
  if (!phone || phone === 'Unknown' || phone === 'Browser Web-Call') return null;

  const built =
    savedWaLink && savedSmsLink
      ? { waLink: savedWaLink, smsLink: savedSmsLink }
      : buildPostCallFollowUpMessage({
          event,
          leadName,
          phone,
          agentName,
          summary,
        });

  return (
    <div className="inline-flex items-center gap-1.5 flex-wrap">
      <a
        href={built.waLink}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        title={
          followUpStatus === 'sent'
            ? 'Auto-sent via WhatsApp — click to open chat'
            : 'Send pre-filled WhatsApp follow-up'
        }
        className={`inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white font-semibold transition-colors whitespace-nowrap ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        }`}
      >
        <MessageCircle className="w-3.5 h-3.5" />
        <span>WhatsApp</span>
      </a>
      <a
        href={built.smsLink}
        onClick={(e) => e.stopPropagation()}
        title="Send pre-filled SMS follow-up"
        className={`inline-flex items-center gap-1 rounded-lg border border-[#E8EAF1] bg-[#F7F8FC] hover:bg-[#EEF0FF] hover:border-[#C7CBFF] text-[#20243A] hover:text-[#635BFF] font-semibold transition-colors whitespace-nowrap ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        }`}
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span>SMS</span>
      </a>
    </div>
  );
}
