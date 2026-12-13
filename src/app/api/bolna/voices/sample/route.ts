import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, isAuthorizedRole } from "@/lib/auth";
import { getVisibleCuratedVoices } from "@/lib/voice-registry";

function isConfiguredSecret(val: string | undefined, placeholderSubstr: string): boolean {
  const trimmed = (val || "").trim();
  return Boolean(
    trimmed.length > 8 &&
      !trimmed.toLowerCase().includes("placeholder") &&
      !trimmed.toLowerCase().includes(placeholderSubstr)
  );
}

/**
 * GET /api/bolna/voices/sample?voiceId=...&provider=...&name=...&gender=...
 * Streams real audio from ElevenLabs or Sarvam AI when provider keys are configured,
 * or returns a structured speech-synthesis fallback descriptor with explicit configuration status.
 */
export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session || !isAuthorizedRole(session.role, ["organization", "super_admin"])) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const voiceId = (searchParams.get("voiceId") || "").trim();
  const providerParam = (searchParams.get("provider") || "").trim().toLowerCase();
  const nameParam = (searchParams.get("name") || "").trim();
  const genderParam = (searchParams.get("gender") || "").trim();

  const voice = getVisibleCuratedVoices(false).find(
    (v) => v.voiceId === voiceId || v.id === voiceId
  );

  const provider = providerParam || voice?.provider || "elevenlabs";
  const voiceName = nameParam || voice?.name || "IndiaCalling Voice";
  const gender = genderParam || voice?.gender || "Female";
  const firstName = voiceName.split("-")[0].trim() || "Aditi";

  const sampleText =
    gender === "Male"
      ? `Namaste! Main ${firstName} bol raha hoon, IndiaCalling AI se. Aapki kya madad kar sakta hoon?`
      : `Namaste! Main ${firstName} bol rahi hoon, IndiaCalling AI se. Aapki kya madad kar sakti hoon?`;

  let fallbackReason: string | null = null;
  let providerConfigured = false;

  // 1. Sarvam AI TTS preview
  if (provider === "sarvam") {
    const sarvamKey = (process.env.SARVAM_API_KEY || "").trim();
    providerConfigured = isConfiguredSecret(sarvamKey, "your_sarvam");

    if (!providerConfigured) {
      fallbackReason =
        "SARVAM_API_KEY is not configured; using browser speech synthesis preview.";
    } else if (voiceId) {
      try {
        const sarvamRes = await fetch("https://api.sarvam.ai/text-to-speech", {
          method: "POST",
          headers: {
            "api-subscription-key": sarvamKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            inputs: [sampleText],
            target_language_code: "hi-IN",
            speaker: voiceId.toLowerCase(),
            model: voice?.model || "bulbul:v3",
          }),
        });

        if (sarvamRes.ok) {
          const json = await sarvamRes.json();
          const base64Audio = Array.isArray(json?.audios) ? json.audios[0] : null;
          if (base64Audio) {
            const audioBuffer = Buffer.from(base64Audio, "base64");
            return new NextResponse(audioBuffer, {
              status: 200,
              headers: {
                "Content-Type": "audio/wav",
                "Cache-Control": "public, max-age=3600",
              },
            });
          }
          fallbackReason = "Sarvam AI returned no audio payload; using browser fallback.";
        } else {
          const errText = await sarvamRes.text().catch(() => "");
          console.warn(`[voices/sample] Sarvam TTS HTTP ${sarvamRes.status}: ${errText.slice(0, 160)}`);
          fallbackReason = `Sarvam AI TTS returned HTTP ${sarvamRes.status}; using browser fallback.`;
        }
      } catch (err: any) {
        console.warn("[voices/sample] Sarvam TTS network error:", err?.message || err);
        fallbackReason = "Sarvam AI TTS request failed; using browser fallback.";
      }
    }
  }

  // 2. ElevenLabs TTS preview
  if (provider === "elevenlabs") {
    const elevenLabsKey = (process.env.ELEVENLABS_API_KEY || "").trim();
    providerConfigured = isConfiguredSecret(elevenLabsKey, "your_elevenlabs");

    if (!providerConfigured) {
      fallbackReason =
        "ELEVENLABS_API_KEY is not configured; using browser speech synthesis preview.";
    } else if (voiceId) {
      try {
        const ttsRes = await fetch(
          `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
          {
            method: "POST",
            headers: {
              "xi-api-key": elevenLabsKey,
              "Content-Type": "application/json",
              Accept: "audio/mpeg",
            },
            body: JSON.stringify({
              text: sampleText,
              model_id: voice?.model || "eleven_turbo_v2_5",
            }),
          }
        );

        if (ttsRes.ok) {
          const audioBuffer = await ttsRes.arrayBuffer();
          return new NextResponse(audioBuffer, {
            status: 200,
            headers: {
              "Content-Type": "audio/mpeg",
              "Cache-Control": "public, max-age=3600",
            },
          });
        } else {
          const errText = await ttsRes.text().catch(() => "");
          console.warn(`[voices/sample] ElevenLabs TTS HTTP ${ttsRes.status}: ${errText.slice(0, 160)}`);
          fallbackReason = `ElevenLabs TTS returned HTTP ${ttsRes.status}; using browser fallback.`;
        }
      } catch (err: any) {
        console.warn("[voices/sample] ElevenLabs TTS network error:", err?.message || err);
        fallbackReason = "ElevenLabs TTS request failed; using browser fallback.";
      }
    }
  }

  return NextResponse.json({
    mode: "speech_synthesis",
    provider,
    providerConfigured,
    fallbackReason,
    voiceId,
    voiceName,
    gender,
    sampleText,
  });
}
