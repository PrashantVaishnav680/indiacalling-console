export type PostCallFollowUpEvent = "hot_lead" | "missed_call";
export type PostCallFollowUpStatus = "sent" | "ready_for_manual" | "failed";

export interface PostCallFollowUpResult {
  event: PostCallFollowUpEvent;
  followUpMessage: string;
  waLink: string;
  smsLink: string;
  followUpStatus: PostCallFollowUpStatus;
  channel: "whatsapp_cloud" | "webhook" | "manual_link";
  error?: string;
  dispatchedAt: Date;
}

function normalizeWaDigits(phone?: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildPostCallFollowUpMessage(params: {
  event: PostCallFollowUpEvent;
  leadName?: string;
  phone?: string;
  agentName?: string;
  summary?: string;
  bookingUrl?: string;
}): {
  followUpMessage: string;
  waLink: string;
  smsLink: string;
  digits: string;
  bookingUrl: string;
} {
  const name = (params.leadName || "there").trim();
  const agent = (params.agentName || "our AI assistant").trim();
  const bookingUrl = (
    params.bookingUrl ||
    (typeof process !== "undefined" ? process.env.FOLLOWUP_BOOKING_URL : "") ||
    ""
  ).trim();
  const summaryClean = String(params.summary || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);

  const bookingLine = bookingUrl
    ? `\n\nBook a convenient callback slot here: ${bookingUrl}`
    : `\n\nReply here with a convenient time for a quick callback.`;

  const followUpMessage =
    params.event === "hot_lead"
      ? `Hi ${name}, thank you for speaking with ${agent}!${
          summaryClean ? ` Summary: ${summaryClean}` : ""
        }${bookingLine}`
      : `Hi ${name}, we tried reaching you from ${agent} but couldn't connect.${bookingLine}`;

  const digits = normalizeWaDigits(params.phone);
  const encoded = encodeURIComponent(followUpMessage);
  const waLink = digits
    ? `https://wa.me/${digits}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
  const smsTarget = digits ? `+${digits}` : "";
  const smsLink = `sms:${smsTarget}?body=${encoded}`;

  return {
    followUpMessage,
    waLink,
    smsLink,
    digits,
    bookingUrl,
  };
}

export async function dispatchFreePostCallFollowUp(params: {
  event: PostCallFollowUpEvent;
  leadName?: string;
  phone?: string;
  agentName?: string;
  summary?: string;
  bookingUrl?: string;
}): Promise<PostCallFollowUpResult> {
  const built = buildPostCallFollowUpMessage(params);
  const now = new Date();

  const waToken = (process.env.WHATSAPP_CLOUD_TOKEN || "").trim();
  const waPhoneId = (process.env.WHATSAPP_PHONE_NUMBER_ID || "").trim();
  const webhookUrl = (process.env.FOLLOWUP_WEBHOOK_URL || "").trim();

  // 1. Free Meta WhatsApp Cloud API (1,000 free service conversations/month)
  if (waToken && waPhoneId && built.digits) {
    try {
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(waPhoneId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${waToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: built.digits,
            type: "text",
            text: { body: built.followUpMessage },
          }),
        }
      );

      if (res.ok) {
        return {
          event: params.event,
          followUpMessage: built.followUpMessage,
          waLink: built.waLink,
          smsLink: built.smsLink,
          followUpStatus: "sent",
          channel: "whatsapp_cloud",
          dispatchedAt: now,
        };
      }
      const errBody = await res.text().catch(() => "");
      console.warn(
        `[followup-service] Meta WhatsApp Cloud HTTP ${res.status}: ${errBody.slice(0, 160)}`
      );
      return {
        event: params.event,
        followUpMessage: built.followUpMessage,
        waLink: built.waLink,
        smsLink: built.smsLink,
        followUpStatus: "failed",
        channel: "whatsapp_cloud",
        error: `Meta WhatsApp Cloud HTTP ${res.status}`,
        dispatchedAt: now,
      };
    } catch (err: any) {
      console.warn("[followup-service] Meta WhatsApp error:", err?.message || err);
      return {
        event: params.event,
        followUpMessage: built.followUpMessage,
        waLink: built.waLink,
        smsLink: built.smsLink,
        followUpStatus: "failed",
        channel: "whatsapp_cloud",
        error: err?.message || "WhatsApp Cloud network error",
        dispatchedAt: now,
      };
    }
  }

  // 2. Free Generic Webhook (Make.com / n8n / Google Apps Script)
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: params.event,
          phone: params.phone || "",
          name: params.leadName || "",
          summary: params.summary || "",
          bookingUrl: built.bookingUrl,
          message: built.followUpMessage,
          waLink: built.waLink,
        }),
      });
      if (res.ok) {
        return {
          event: params.event,
          followUpMessage: built.followUpMessage,
          waLink: built.waLink,
          smsLink: built.smsLink,
          followUpStatus: "sent",
          channel: "webhook",
          dispatchedAt: now,
        };
      }
      return {
        event: params.event,
        followUpMessage: built.followUpMessage,
        waLink: built.waLink,
        smsLink: built.smsLink,
        followUpStatus: "failed",
        channel: "webhook",
        error: `Webhook returned HTTP ${res.status}`,
        dispatchedAt: now,
      };
    } catch (err: any) {
      return {
        event: params.event,
        followUpMessage: built.followUpMessage,
        waLink: built.waLink,
        smsLink: built.smsLink,
        followUpStatus: "failed",
        channel: "webhook",
        error: err?.message || "Webhook request failed",
        dispatchedAt: now,
      };
    }
  }

  // 3. Default 100% Free Manual Deep-Link Ready
  return {
    event: params.event,
    followUpMessage: built.followUpMessage,
    waLink: built.waLink,
    smsLink: built.smsLink,
    followUpStatus: "ready_for_manual",
    channel: "manual_link",
    dispatchedAt: now,
  };
}
