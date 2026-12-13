"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Megaphone,
  PlayCircle,
  Users,
  PhoneCall,
  Search,
  Plus,
  X,
  Zap,
  Rocket,
} from "lucide-react";
import { ICampaign } from "@/types";
import { DashboardSkeleton, TableSkeleton } from "@/components/LoadingSpinner";

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<ICampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "list">("overview");
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchCampaigns = async () => {
    try {
      const res = await fetch("/api/campaigns");
      if (res.ok) {
        const json = await res.json();
        setCampaigns(json.campaigns || []);
      }
    } catch (err) {
      console.error("Failed to load campaigns", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCampaigns();

    // Auto-sync silently on page entry (throttled to once per 2 minutes)
    const now = Date.now();
    let shouldSync = true;
    try {
      const last = Number(window.sessionStorage.getItem("ic_auto_sync_campaigns_ts") || "0");
      if (now - last < 120_000) shouldSync = false;
      else window.sessionStorage.setItem("ic_auto_sync_campaigns_ts", String(now));
    } catch {
      // ignore storage errors
    }

    if (shouldSync) {
      setSyncingAll(true);
      fetch("/api/bolna/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ syncAgents: true, syncCalls: true }),
      })
        .then((res) => (res.ok ? fetchCampaigns() : null))
        .catch(() => {})
        .finally(() => setSyncingAll(false));
    }
  }, []);

  const kpis = useMemo(() => {
    const totalCampaigns = campaigns.length;
    const activeRunning = campaigns.filter((c) => c.status === "running").length;
    const assignedLeads = campaigns.reduce((sum, c) => sum + Number(c.totalLeads || 0), 0);
    const callsExecuted = campaigns.reduce((sum, c) => sum + Number(c.completedCalls || 0), 0);
    return { totalCampaigns, activeRunning, assignedLeads, callsExecuted };
  }, [campaigns]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      const matchesStatus = filterStatus === "all" || c.status === filterStatus;
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.agentName || "").toLowerCase().includes(q) ||
        (c.objective || "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [campaigns, filterStatus, searchQuery]);

  const toggleCampaign = async (id: string, currentStatus: string) => {
    const isLaunching = currentStatus === "ready" || currentStatus === "draft";
    const newStatus = currentStatus === "running" ? "paused" : "running";
    setCampaigns((prev) =>
      prev.map((c) => (c._id === id ? { ...c, status: newStatus as any } : c))
    );
    try {
      await fetch(`/api/campaigns/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (isLaunching) {
        await fetch(`/api/campaigns/${id}/execute`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ concurrency: 3 }),
        });
      }
      fetchCampaigns();
    } catch (err) {
      console.error("Failed to toggle campaign", err);
    }
  };

  const handleSyncCampaign = async (id: string) => {
    setSyncingId(id);
    setBanner(null);
    try {
      const res = await fetch(`/api/campaigns/${id}/sync`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: "error",
          text: data.details || data.error || "Failed to sync campaign with Voice AI Engine",
        });
        return;
      }
      setBanner({
        type: "success",
        text: `✓ Campaign batch synced with IndiaCalling Voice AI! Batch ID: ${data.batch?.batchId?.slice(0, 16)}... (${data.batch?.leadCount} leads queued)`,
      });
      await fetchCampaigns();
    } catch (err: any) {
      setBanner({
        type: "error",
        text: err?.message || "Campaign sync failed",
      });
    } finally {
      setSyncingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#20243A]">Calling Campaigns</h1>
          <p className="text-sm text-[#747B91] mt-0.5">
            Launch and track automated calling campaigns.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          {syncingAll && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EEF0FF] border border-[#C7CBFF] text-[11px] font-semibold text-[#635BFF]">
              <span className="w-2 h-2 rounded-full bg-[#635BFF] animate-pulse" />
              Auto-syncing...
            </span>
          )}
          <Link
            href="/campaigns/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#635BFF] text-white text-xs sm:text-sm font-semibold hover:bg-[#5046E5] transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </Link>
        </div>
      </div>

      {/* Two-Tab Navigation */}
      <div className="flex items-center gap-1.5 bg-white border border-[#E8EAF1] rounded-xl p-1.5 w-full sm:w-fit overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
            activeTab === "overview"
              ? "bg-[#635BFF] text-white shadow-xs"
              : "text-[#747B91] hover:text-[#20243A] hover:bg-[#F7F8FC]"
          }`}
        >
          Campaign Overview
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("list")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
            activeTab === "list"
              ? "bg-[#635BFF] text-white shadow-xs"
              : "text-[#747B91] hover:text-[#20243A] hover:bg-[#F7F8FC]"
          }`}
        >
          Campaign List ({campaigns.length})
        </button>
      </div>

      {banner && (
        <div
          className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label="Dismiss banner"
            className="p-1 rounded-lg hover:bg-black/5 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        activeTab === "overview" ? (
          <DashboardSkeleton />
        ) : (
          <TableSkeleton columns={6} rows={5} />
        )
      ) : activeTab === "overview" ? (
        <div className="space-y-6">
          {/* Live KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E8EAF1] rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#747B91]">Total Campaigns</span>
                <div className="w-8 h-8 rounded-xl bg-[#EEF0FF] text-[#635BFF] flex items-center justify-center">
                  <Megaphone className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#20243A] mt-2">{kpis.totalCampaigns}</p>
              <p className="text-[11px] text-[#747B91] mt-1">All outbound &amp; batch campaigns</p>
            </div>

            <div className="bg-white border border-[#E8EAF1] rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#747B91]">Active Running</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <PlayCircle className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-emerald-600 mt-2">{kpis.activeRunning}</p>
              <p className="text-[11px] text-[#747B91] mt-1">Currently dialing prospects</p>
            </div>

            <div className="bg-white border border-[#E8EAF1] rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#747B91]">Assigned Leads</span>
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#20243A] mt-2">
                {kpis.assignedLeads.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-[#747B91] mt-1">Total contacts enrolled</p>
            </div>

            <div className="bg-white border border-[#E8EAF1] rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#747B91]">Calls Executed</span>
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <PhoneCall className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-[#20243A] mt-2">
                {kpis.callsExecuted.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-[#747B91] mt-1">Completed campaign calls</p>
            </div>
          </div>

          {/* Recent / Active Campaigns Quick Snapshot */}
          {campaigns.length > 0 ? (
            <div className="bg-white border border-[#E8EAF1] rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#20243A]">Active &amp; Recent Campaigns</h2>
                  <p className="text-xs text-[#747B91]">Live dial progress across your top campaigns</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("list")}
                  className="text-xs font-semibold text-[#635BFF] hover:underline"
                >
                  View All →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {campaigns.slice(0, 6).map((camp) => {
                  const progressPct =
                    camp.totalLeads > 0
                      ? Math.round((camp.completedCalls / camp.totalLeads) * 100)
                      : 0;
                  return (
                    <div
                      key={camp._id}
                      className="border border-[#E8EAF1] rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-[#C7CBFF] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[#20243A] truncate">{camp.name}</h3>
                          <p className="text-[11px] text-[#747B91] truncate">{camp.agentName}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-[#F7F8FC] border border-[#E8EAF1] text-[#20243A]">
                          {camp.status}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] text-[#747B91]">
                          <span>Progress</span>
                          <span className="font-semibold text-[#20243A]">
                            {camp.completedCalls}/{camp.totalLeads} ({progressPct}%)
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E8EAF1] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#635BFF] rounded-full"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <Link
                          href={`/campaigns/${camp._id}`}
                          className="flex-1 text-center py-1.5 rounded-lg bg-[#F7F8FC] hover:bg-[#EEF0FF] text-xs font-semibold text-[#20243A] hover:text-[#635BFF] border border-[#E8EAF1]"
                        >
                          Manage &amp; Launch
                        </Link>
                        {camp.status !== "completed" && camp.status !== "draft" && (
                          <button
                            type="button"
                            onClick={() => toggleCampaign(camp._id, camp.status)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                          >
                            {camp.status === "running" ? (
                              "Pause"
                            ) : camp.status === "ready" ? (
                              <>
                                <Rocket className="w-3 h-3" />
                                Launch
                              </>
                            ) : (
                              "Resume"
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-[#E8EAF1] rounded-2xl p-12 text-center max-w-lg mx-auto space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#EEF0FF] text-[#635BFF] flex items-center justify-center mx-auto">
                <Megaphone className="w-7 h-7" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#20243A]">No Campaigns Created Yet</h2>
                <p className="text-xs text-[#747B91] mt-1 leading-relaxed">
                  Create an outbound batch campaign to automatically dial multiple prospect leads using your AI agents.
                </p>
              </div>
              <div>
                <Link
                  href="/campaigns/new"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#635BFF] hover:bg-[#5046E5] text-white text-xs font-semibold rounded-xl transition-colors shadow-sm"
                >
                  + Create First Campaign
                </Link>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Search + Status Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-[#E8EAF1] rounded-2xl p-3">
            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-[#747B91] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campaigns or agents..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E8EAF1] bg-[#F7F8FC] text-xs text-[#20243A] focus:outline-none focus:border-[#635BFF]"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {["all", "draft", "ready", "running", "paused", "completed", "failed"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                    filterStatus === st
                      ? "bg-[#635BFF] text-white shadow-xs"
                      : "text-[#747B91] hover:text-[#20243A] hover:bg-[#F7F8FC]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filtered.length > 0 ? (
            <>
              {/* Desktop Responsive Table */}
              <div className="hidden md:block bg-white border border-[#E8EAF1] rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E8EAF1] bg-[#F7F8FC] text-[11px] font-bold uppercase tracking-wider text-[#747B91]">
                        <th className="px-4 py-3">Campaign</th>
                        <th className="px-4 py-3">Agent</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Progress</th>
                        <th className="px-4 py-3">Qualified</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8EAF1] text-xs">
                      {filtered.map((camp) => {
                        const progressPct =
                          camp.totalLeads > 0
                            ? Math.round((camp.completedCalls / camp.totalLeads) * 100)
                            : 0;
                        const isSyncedWithBolna =
                          Boolean(camp.bolnaBatchId) &&
                          Boolean(camp.bolnaBatchId && !camp.bolnaBatchId.startsWith("batch_local_")) &&
                          Boolean(camp.bolnaBatchId && !camp.bolnaBatchId.startsWith("batch_sim_"));
                        return (
                          <tr key={camp._id} className="hover:bg-[#F7F8FC]/60">
                            <td className="px-4 py-3.5">
                              <p className="font-semibold text-[#20243A]">{camp.name}</p>
                              <p className="text-[11px] text-[#747B91] font-mono">
                                {isSyncedWithBolna
                                  ? `✓ Batch ${camp.bolnaBatchId?.slice(0, 12)}...`
                                  : camp.objective || "Lead Qualification"}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 font-medium text-[#20243A]">{camp.agentName}</td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                                  camp.status === "running"
                                    ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
                                    : camp.status === "ready"
                                    ? "bg-indigo-50 text-[#635BFF] border border-indigo-200"
                                    : camp.status === "paused"
                                    ? "bg-amber-50 text-amber-600 border border-amber-200"
                                    : camp.status === "completed"
                                    ? "bg-blue-50 text-blue-600 border border-blue-200"
                                    : camp.status === "failed"
                                    ? "bg-rose-50 text-rose-600 border border-rose-200"
                                    : "bg-gray-100 text-gray-600 border border-gray-200"
                                }`}
                              >
                                {camp.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 min-w-[140px]">
                              <div className="flex justify-between text-[11px] mb-1">
                                <span>
                                  {camp.completedCalls}/{camp.totalLeads}
                                </span>
                                <span className="font-semibold">{progressPct}%</span>
                              </div>
                              <div className="w-full bg-[#E8EAF1] h-1.5 rounded-full overflow-hidden">
                                <div
                                  className="bg-[#635BFF] h-full rounded-full"
                                  style={{ width: `${progressPct}%` }}
                                />
                              </div>
                            </td>
                            <td className="px-4 py-3.5 font-bold text-[#13B8A6]">
                              {camp.qualifiedLeads}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Link
                                  href={`/campaigns/${camp._id}`}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#E8EAF1] bg-[#F7F8FC] hover:bg-[#EEF0FF] text-xs font-semibold text-[#20243A]"
                                >
                                  Manage
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => handleSyncCampaign(camp._id)}
                                  disabled={syncingId === camp._id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 text-[#635BFF] text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50"
                                >
                                  <Zap className="w-3 h-3" />
                                  {syncingId === camp._id ? "Syncing..." : "Sync"}
                                </button>
                                {camp.status !== "completed" && camp.status !== "draft" && (
                                  <button
                                    type="button"
                                    onClick={() => toggleCampaign(camp._id, camp.status)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100"
                                  >
                                    {camp.status === "running" ? (
                                      "Pause"
                                    ) : camp.status === "ready" ? (
                                      <>
                                        <Rocket className="w-3 h-3" />
                                        Launch
                                      </>
                                    ) : (
                                      "Resume"
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Cards View */}
              <div className="md:hidden grid grid-cols-1 gap-4">
                {filtered.map((camp) => {
                  const progressPct =
                    camp.totalLeads > 0
                      ? Math.round((camp.completedCalls / camp.totalLeads) * 100)
                      : 0;
                  return (
                    <div
                      key={camp._id}
                      className="bg-white border border-[#E8EAF1] rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-semibold text-sm text-[#20243A] truncate">{camp.name}</h3>
                          <p className="text-xs text-[#747B91] truncate">{camp.agentName}</p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-[#F7F8FC] border border-[#E8EAF1]">
                          {camp.status}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#747B91]">Progress</span>
                          <span className="font-semibold text-[#20243A]">
                            {camp.completedCalls}/{camp.totalLeads} ({progressPct}%)
                          </span>
                        </div>
                        <div className="w-full bg-[#E8EAF1] h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-[#635BFF] h-2 rounded-full"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E8EAF1]">
                        <Link
                          href={`/campaigns/${camp._id}`}
                          className="flex-1 text-center py-2 bg-[#F7F8FC] text-[#20243A] text-xs font-semibold rounded-lg border border-[#E8EAF1]"
                        >
                          Manage &amp; Launch
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleSyncCampaign(camp._id)}
                          disabled={syncingId === camp._id}
                          className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-lg border border-indigo-200 text-[#635BFF] bg-indigo-50 disabled:opacity-50"
                        >
                          <Zap className="w-3 h-3" />
                          {syncingId === camp._id ? "Syncing..." : "Sync"}
                        </button>
                        {camp.status !== "completed" && camp.status !== "draft" && (
                          <button
                            type="button"
                            onClick={() => toggleCampaign(camp._id, camp.status)}
                            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-300 text-emerald-700 bg-emerald-50"
                          >
                            {camp.status === "running" ? (
                              "Pause"
                            ) : camp.status === "ready" ? (
                              <>
                                <Rocket className="w-3 h-3" />
                                Launch
                              </>
                            ) : (
                              "Resume"
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="bg-white border border-[#E8EAF1] rounded-2xl p-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#20243A]">No Campaigns Match Filter</p>
              <p className="text-xs text-[#747B91]">Try clearing your search or status filter.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
