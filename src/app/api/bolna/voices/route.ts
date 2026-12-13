import { NextRequest, NextResponse } from "next/server";
import { requireOrganizationRole } from "@/lib/rbac";
import { connectToDatabase } from "@/lib/db";
import PlatformSettings from "@/models/PlatformSettings";
import { getVisibleCuratedVoices } from "@/lib/voice-registry";

/**
 * GET /api/bolna/voices
 * Returns only platform-curated, enabled voices strictly filtered by `?provider=`
 * so organizations only see approved, realistic voices.
 */
export async function GET(req: NextRequest) {
  const rbac = requireOrganizationRole(req);
  if (!rbac.ok) return rbac.response;

  const { searchParams } = new URL(req.url);
  const providerFilter = (searchParams.get("provider") || "").trim().toLowerCase();

  let voices = getVisibleCuratedVoices(false).map((v) => ({
    ...v,
    enabled: true,
  }));
  let source = "curated";

  const db = await connectToDatabase();
  if (db) {
    const settings = (await PlatformSettings.findOne({
      key: "global_platform_settings",
    }).lean()) as any;
    if (Array.isArray(settings?.curatedVoices) && settings.curatedVoices.length > 0) {
      voices = settings.curatedVoices
        .filter((v: any) => v && v.enabled !== false)
        .map((v: any) => ({
          id: String(v.id || `voice_${v.voiceId}`),
          voiceId: String(v.voiceId),
          name: String(v.name),
          provider: String(v.provider || "elevenlabs").toLowerCase(),
          model: String(v.model || (v.provider === "sarvam" ? "bulbul:v3" : "eleven_turbo_v2_5")),
          gender: v.gender === "Male" ? "Male" : "Female",
          accent: String(v.accent || "Indian English & Hindi"),
          languages: Array.isArray(v.languages) && v.languages.length > 0 ? v.languages : ["English + Hindi"],
          description: String(v.description || ""),
          status: "active" as const,
          visible: true,
          enabled: true,
        }));
      source = "platform_allowlist";
    }
  }

  const filtered = providerFilter
    ? voices.filter((v) => v.provider.toLowerCase() === providerFilter)
    : voices;

  return NextResponse.json({
    source,
    provider: providerFilter || "all",
    voices: filtered,
  });
}
