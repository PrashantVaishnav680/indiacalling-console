import { NextRequest, NextResponse } from "next/server";
import { requireSuperAdminRole } from "@/lib/rbac";
import { connectToDatabase } from "@/lib/db";
import PlatformSettings from "@/models/PlatformSettings";
import AuditLog from "@/models/AuditLog";
import { getVisibleCuratedVoices } from "@/lib/voice-registry";
import { formatErrorMessage } from "@/lib/error-formatter";

/**
 * GET /api/super-admin/voices
 * Returns the platform's curated voice allowlist plus live voices from Bolna's backend
 * so Super Admins can audition and selectively expose realistic voices to organizations.
 */
export async function GET(req: NextRequest) {
  const rbac = requireSuperAdminRole(req);
  if (!rbac.ok) return rbac.response;

  const defaultCurated = getVisibleCuratedVoices(false).map((v) => ({
    ...v,
    enabled: true,
  }));

  let curatedVoices: any[] = defaultCurated;
  const db = await connectToDatabase();
  if (db) {
    const doc = (await PlatformSettings.findOne({
      key: "global_platform_settings",
    }).lean()) as any;
    if (Array.isArray(doc?.curatedVoices) && doc.curatedVoices.length > 0) {
      curatedVoices = doc.curatedVoices;
    }
  }

  const apiKey = (process.env.BOLNA_API_KEY || "").trim();
  const baseUrl = (process.env.BOLNA_BASE_URL || "https://api.bolna.ai")
    .trim()
    .replace(/\/$/, "");

  let bolnaCatalog: any[] = [];
  if (apiKey) {
    try {
      const res = await fetch(`${baseUrl}/api/v1/voice-config/tts/voices`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });
      if (res.ok) {
        const raw = await res.json();
        const list: any[] = Array.isArray(raw)
          ? raw
          : Array.isArray(raw?.data)
          ? raw.data
          : Array.isArray(raw?.voices)
          ? raw.voices
          : [];
        bolnaCatalog = list
          .filter((v) => v && (v.voice_id || v.id) && (v.name || v.voice))
          .slice(0, 100)
          .map((v, idx) => {
            const prov = String(v.provider || "elevenlabs").toLowerCase();
            return {
              id: `bolna_${prov}_${v.voice_id || v.id}_${idx}`,
              voiceId: String(v.voice_id || v.id),
              name: String(v.name || v.voice),
              provider: prov,
              model: String(
                v.model || (prov === "sarvam" ? "bulbul:v3" : "eleven_turbo_v2_5")
              ),
              gender: String(v.gender || "").toLowerCase() === "male" ? "Male" : "Female",
              accent: String(v.accent || "Verified Bolna Voice"),
              languages: Array.isArray(v.languages)
                ? v.languages
                : ["English + Hindi"],
              description: String(
                v.description || "Available in your Bolna backend voice catalog."
              ),
            };
          });
      }
    } catch {
      // Ignore upstream fetch errors; return curated voices cleanly
    }
  }

  return NextResponse.json({
    curatedVoices,
    bolnaCatalog,
    bolnaConnected: Boolean(apiKey),
  });
}

/**
 * PUT /api/super-admin/voices
 * Persists the platform's curated voice allowlist.
 */
export async function PUT(req: NextRequest) {
  const rbac = requireSuperAdminRole(req);
  if (!rbac.ok) return rbac.response;

  try {
    const body = await req.json();
    const rawList = Array.isArray(body?.curatedVoices) ? body.curatedVoices : null;
    if (!rawList) {
      return NextResponse.json(
        { error: "curatedVoices array is required" },
        { status: 400 }
      );
    }

    const sanitized = rawList
      .filter((v: any) => v && v.voiceId && v.name)
      .map((v: any) => {
        const provider = String(v.provider || "elevenlabs").toLowerCase();
        return {
          id: String(v.id || `voice_${provider}_${v.voiceId}`),
          voiceId: String(v.voiceId).trim(),
          name: String(v.name).trim(),
          provider: ["elevenlabs", "sarvam", "cartesia", "polly", "deepgram"].includes(provider)
            ? provider
            : "elevenlabs",
          model: String(
            v.model || (provider === "sarvam" ? "bulbul:v3" : "eleven_turbo_v2_5")
          ).trim(),
          gender: v.gender === "Male" ? "Male" : "Female",
          accent: String(v.accent || "Indian English & Hindi").trim(),
          languages:
            Array.isArray(v.languages) && v.languages.length > 0
              ? v.languages.map(String)
              : ["English + Hindi", "Hindi", "English"],
          description: String(v.description || "").trim(),
          enabled: v.enabled !== false,
        };
      });

    const db = await connectToDatabase();
    if (db) {
      await PlatformSettings.findOneAndUpdate(
        { key: "global_platform_settings" },
        {
          $set: {
            curatedVoices: sanitized,
            updatedBy: rbac.session.email,
            updatedAt: new Date(),
          },
          $setOnInsert: { key: "global_platform_settings" },
        },
        { new: true, upsert: true }
      );

      await AuditLog.create({
        action: "Curated Voice Catalog Updated",
        category: "settings",
        actorEmail: rbac.session.email,
        actorName: rbac.session.name || "Super Admin",
        targetOrgName: "Global Platform",
        details: `Updated organization voice allowlist (${sanitized.filter((v: any) => v.enabled).length} enabled / ${sanitized.length} total)`,
      });
    }

    return NextResponse.json({
      success: true,
      curatedVoices: sanitized,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: formatErrorMessage(err, 500, "Failed to save curated voices") },
      { status: 500 }
    );
  }
}
