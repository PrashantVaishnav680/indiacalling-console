'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ShieldAlert,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import type { OrgAlertItem, PlatformAlertSummary } from '@/lib/super-admin-alerts';

export function OrgAlertBadges({ alerts }: { alerts?: OrgAlertItem[] }) {
  if (!Array.isArray(alerts) || alerts.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1 mt-1">
      {alerts.map((alert) => (
        <span
          key={alert.code}
          title={alert.detail}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
            alert.severity === 'critical'
              ? 'bg-rose-50 text-rose-700 border-rose-200'
              : 'bg-amber-50 text-amber-700 border-amber-200'
          }`}
        >
          <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0" />
          {alert.label}
        </span>
      ))}
    </div>
  );
}

export default function SuperAdminAlertsBanner({
  alertSummary,
}: {
  alertSummary?: PlatformAlertSummary | null;
}) {
  const [expanded, setExpanded] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  if (!alertSummary || alertSummary.flaggedOrgCount === 0) return null;

  const hasCritical = alertSummary.criticalCount > 0;
  return (
    <>
      <section
        aria-label="Billing and Usage Limit Alerts"
        className={`relative overflow-hidden rounded-2xl border bg-white shadow-xs ${
          hasCritical ? 'border-rose-200' : 'border-amber-200'
        }`}
      >
        <span
          className={`absolute left-0 top-0 bottom-0 w-1 ${
            hasCritical ? 'bg-rose-500' : 'bg-amber-500'
          }`}
          aria-hidden="true"
        />

        <div className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pl-5">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                hasCritical
                  ? 'bg-rose-50 text-rose-600 border-rose-200'
                  : 'bg-amber-50 text-amber-600 border-amber-200'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[#20243A]">
                  Billing &amp; Usage Limit Alerts
                </h2>
                {alertSummary.criticalCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                    {alertSummary.criticalCount} Critical
                  </span>
                )}
                {alertSummary.warningCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                    {alertSummary.warningCount} Warning
                  </span>
                )}
              </div>
              <p className="text-xs text-[#747B91] truncate">
                {alertSummary.flaggedOrgCount} organization
                {alertSummary.flaggedOrgCount === 1 ? '' : 's'} flagged for overdue bills, low balance, or usage thresholds.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            {alertSummary.flaggedOrgs.length > 3 && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[#F7F8FC] hover:bg-[#EEF0FF] border border-[#E8EAF1] text-xs font-semibold text-[#635BFF] transition-colors"
              >
                View All ({alertSummary.flaggedOrgs.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#E8EAF1] hover:bg-[#F7F8FC] text-xs font-semibold text-[#747B91]"
            >
              {expanded ? (
                <>
                  Hide
                  <ChevronUp className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Show
                  <ChevronDown className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>

        {expanded && (
          <div className="px-5 pb-4 pt-1 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {alertSummary.flaggedOrgs.slice(0, 6).map((org) => (
              <div
                key={org.orgId}
                className="bg-[#F7F8FC] border border-[#E8EAF1] rounded-xl p-3 flex items-start justify-between gap-2 hover:border-[#C7CBFF] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#20243A] truncate">{org.orgName}</p>
                  <OrgAlertBadges alerts={org.alerts} />
                </div>
                <Link
                  href={`/super-admin/organizations/${org.orgId}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-[#EEF0FF] border border-[#E8EAF1] text-[11px] font-semibold text-[#635BFF] flex-shrink-0"
                >
                  Inspect
                  <ArrowUpRight className="w-3 h-3" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Full Alerts Popup Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#20243A]/45 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-[#E8EAF1] shadow-2xl w-full max-w-2xl max-h-[85dvh] flex flex-col overflow-hidden animate-slide-up">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8EAF1]">
              <div>
                <h3 className="text-sm font-bold text-[#20243A]">
                  All Flagged Organizations ({alertSummary.flaggedOrgs.length})
                </h3>
                <p className="text-xs text-[#747B91]">
                  Sorted by severity — critical overdue/exhausted accounts first.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-[#747B91] hover:bg-[#F7F8FC] hover:text-[#20243A]"
                aria-label="Close alerts modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2.5">
              {alertSummary.flaggedOrgs.map((org) => (
                <div
                  key={org.orgId}
                  className="p-3.5 rounded-xl border border-[#E8EAF1] bg-[#F7F8FC] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#20243A]">{org.orgName}</p>
                    <OrgAlertBadges alerts={org.alerts} />
                    <ul className="mt-1.5 space-y-0.5 text-[11px] text-[#747B91]">
                      {org.alerts.map((a) => (
                        <li key={a.code}>{a.detail}</li>
                      ))}
                    </ul>
                  </div>
                  <Link
                    href={`/super-admin/organizations/${org.orgId}`}
                    onClick={() => setModalOpen(false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-[#635BFF] hover:text-white border border-[#E8EAF1] text-xs font-semibold text-[#635BFF] flex-shrink-0 transition-colors"
                  >
                    Inspect
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
