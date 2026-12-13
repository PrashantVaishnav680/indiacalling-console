export type SuperAdminAlertSeverity = "critical" | "warning";

export type SuperAdminAlertCode =
  | "overdue_bill"
  | "low_balance"
  | "usage_limit_reached"
  | "usage_limit_warning";

export interface OrgAlertItem {
  code: SuperAdminAlertCode;
  severity: SuperAdminAlertSeverity;
  label: string;
  detail: string;
}

export interface FlaggedOrgSummary {
  orgId: string;
  orgName: string;
  highestSeverity: SuperAdminAlertSeverity;
  alerts: OrgAlertItem[];
}

export interface PlatformAlertSummary {
  criticalCount: number;
  warningCount: number;
  flaggedOrgCount: number;
  flaggedOrgs: FlaggedOrgSummary[];
}

export function computeOrgBillingUsageAlerts(params: {
  balanceInr: number;
  dueInr: number;
  totalCalls: number;
  monthlyCallLimit: number;
  agentCount?: number;
  maxAgents?: number;
}): OrgAlertItem[] {
  const alerts: OrgAlertItem[] = [];
  const balance = Number(params.balanceInr || 0);
  const due = Number(params.dueInr || 0);
  const totalCalls = Number(params.totalCalls || 0);
  const monthlyCallLimit = Number(params.monthlyCallLimit || 0);
  const agentCount = Number(params.agentCount || 0);
  const maxAgents = Number(params.maxAgents || 0);

  if (due > 0) {
    alerts.push({
      code: "overdue_bill",
      severity: "critical",
      label: `Overdue: ₹${due.toFixed(2)}`,
      detail: `Unpaid/overdue balance of ₹${due.toFixed(2)} requires settlement.`,
    });
  }

  if (balance <= 0) {
    alerts.push({
      code: "low_balance",
      severity: "critical",
      label: "Wallet Exhausted",
      detail: `Wallet balance is ₹${balance.toFixed(2)}; outbound dialing may pause.`,
    });
  } else if (balance <= 300) {
    alerts.push({
      code: "low_balance",
      severity: "warning",
      label: `Low Balance: ₹${balance.toFixed(0)}`,
      detail: `Wallet balance is below ₹300 threshold (₹${balance.toFixed(2)} remaining).`,
    });
  }

  const callRatio = monthlyCallLimit > 0 ? totalCalls / monthlyCallLimit : 0;
  const agentRatio = maxAgents > 0 ? agentCount / maxAgents : 0;
  const maxRatio = Math.max(callRatio, agentRatio);

  if (maxRatio >= 1) {
    alerts.push({
      code: "usage_limit_reached",
      severity: "critical",
      label: "Limit Reached",
      detail:
        callRatio >= 1
          ? `Reached ${totalCalls}/${monthlyCallLimit} monthly call limit.`
          : `Reached ${agentCount}/${maxAgents} max agents limit.`,
    });
  } else if (maxRatio >= 0.8) {
    const pct = Math.round(maxRatio * 100);
    alerts.push({
      code: "usage_limit_warning",
      severity: "warning",
      label: `${pct}% Usage Limit`,
      detail:
        callRatio >= agentRatio
          ? `At ${pct}% of monthly call limit (${totalCalls}/${monthlyCallLimit}).`
          : `At ${pct}% of agent quota (${agentCount}/${maxAgents}).`,
    });
  }

  return alerts;
}

export function summarizePlatformAlerts(
  orgs: Array<{ _id: string; name: string; alerts?: OrgAlertItem[] }>
): PlatformAlertSummary {
  const flaggedOrgs: FlaggedOrgSummary[] = [];
  let criticalCount = 0;
  let warningCount = 0;

  for (const org of orgs) {
    const alerts = Array.isArray(org.alerts) ? org.alerts : [];
    if (alerts.length === 0) continue;

    let hasCritical = false;
    for (const a of alerts) {
      if (a.severity === "critical") {
        criticalCount += 1;
        hasCritical = true;
      } else {
        warningCount += 1;
      }
    }

    flaggedOrgs.push({
      orgId: String(org._id),
      orgName: org.name,
      highestSeverity: hasCritical ? "critical" : "warning",
      alerts,
    });
  }

  // Sort critical orgs first
  flaggedOrgs.sort((a, b) =>
    a.highestSeverity === b.highestSeverity
      ? 0
      : a.highestSeverity === "critical"
      ? -1
      : 1
  );

  return {
    criticalCount,
    warningCount,
    flaggedOrgCount: flaggedOrgs.length,
    flaggedOrgs,
  };
}
