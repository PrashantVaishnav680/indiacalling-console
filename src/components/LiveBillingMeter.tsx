'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Wallet, PhoneCall, PhoneOff, Users, ArrowUpRight, Sparkles } from 'lucide-react';

export interface LiveBillingMeterData {
  balanceInr?: number;
  ratePerMinuteInr?: number;
  totalCalls?: number;
  totalMinutes?: number;
  totalSpendInr?: number;
  planName?: string;
}

interface LiveBillingMeterProps {
  billing?: LiveBillingMeterData | null;
  compact?: boolean;
  className?: string;
}

export default function LiveBillingMeter({
  billing: initialBilling,
  compact = false,
  className = '',
}: LiveBillingMeterProps) {
  const [billing, setBilling] = useState<LiveBillingMeterData | null>(
    initialBilling ?? null
  );

  useEffect(() => {
    if (initialBilling !== undefined) {
      setBilling(initialBilling);
      return;
    }
    let cancelled = false;
    fetch('/api/billing')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.billing) {
          setBilling(json.billing);
        }
      })
      .catch(() => {
        // ignore transient network errors
      });
    return () => {
      cancelled = true;
    };
  }, [initialBilling]);

  const balance = Number(billing?.balanceInr ?? 0);
  const rate = Number(billing?.ratePerMinuteInr ?? 6);
  const totalMinutes = Number(billing?.totalMinutes ?? 0);
  const totalSpend = Number(billing?.totalSpendInr ?? 0);
  const remainingMinutes = rate > 0 ? Math.floor(balance / rate) : 0;

  // Progress bar shows healthy runway up to ₹5,000 baseline
  const runwayPercent = Math.min(100, Math.max(4, Math.round((balance / 5000) * 100)));
  const isLowBalance = balance < 300;

  return (
    <section
      aria-label="Live Billing Meter"
      className={`bg-white border border-[#E8EAF1] rounded-2xl p-4 sm:p-5 shadow-xs ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#EEF0FF] text-[#635BFF] flex items-center justify-center flex-shrink-0">
            <Wallet className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold text-[#20243A]">Live Billing Meter</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Sparkles className="w-2.5 h-2.5" />
                Pay-As-You-Go
              </span>
            </div>
            <p className="text-xs text-[#747B91] truncate">
              Transparent per-minute billing · Only pay for connected conversations
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 flex-shrink-0">
          <div className="text-left sm:text-right">
            <p className="text-[11px] font-medium text-[#747B91]">Wallet Balance</p>
            <p
              className={`text-base sm:text-lg font-extrabold tracking-tight ${
                isLowBalance ? 'text-rose-600' : 'text-[#20243A]'
              }`}
            >
              ₹{balance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
          </div>
          <Link
            href="/billing"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F7F8FC] hover:bg-[#EEF0FF] border border-[#E8EAF1] hover:border-[#C7CBFF] text-xs font-semibold text-[#635BFF] transition-colors whitespace-nowrap"
          >
            Top Up
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Meter Runway Bar */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-[11px] text-[#747B91] mb-1.5">
          <span>
            Est. Runway: <strong className="text-[#20243A]">{remainingMinutes.toLocaleString('en-IN')} mins</strong> remaining
          </span>
          {!compact && (
            <span>
              Used: <strong className="text-[#20243A]">{totalMinutes.toFixed(1)} mins</strong> (₹{totalSpend.toLocaleString('en-IN', { maximumFractionDigits: 2 })})
            </span>
          )}
        </div>
        <div className="w-full h-2 rounded-full bg-[#F1F3F9] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              isLowBalance ? 'bg-rose-500' : 'bg-[#635BFF]'
            }`}
            style={{ width: `${runwayPercent}%` }}
          />
        </div>
      </div>

      {/* 3 Pricing Transparency Pills */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#F7F8FC] border border-[#E8EAF1]">
          <PhoneCall className="w-4 h-4 text-[#635BFF] flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] text-[#747B91] leading-tight">Connected Minute</p>
            <p className="text-xs font-bold text-[#20243A]">₹{rate.toFixed(2)}/min</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200/70">
          <PhoneOff className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] text-emerald-700 leading-tight">Unanswered Calls</p>
            <p className="text-xs font-bold text-emerald-800">₹0.00 (Free)</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#F7F8FC] border border-[#E8EAF1]">
          <Users className="w-4 h-4 text-[#13B8A6] flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] text-[#747B91] leading-tight">Leads &amp; CRM Pipeline</p>
            <p className="text-xs font-bold text-[#20243A]">Included</p>
          </div>
        </div>
      </div>
    </section>
  );
}
