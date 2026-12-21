import { getEnv, isEmailConfigured } from "@/lib/env";

export type SendResult = { ok: true; id?: string } | { ok: false; error: string; notConfigured?: boolean };

/**
 * Sends a plain-text email through Resend's HTTP API (no SDK dependency).
 * `idempotencyKey` makes a retried approval safe: Resend de-duplicates by key, so a
 * double-click or a retry after a timeout cannot deliver the same message twice.
 */
export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
  idempotencyKey: string;
}): Promise<SendResult> {
  if (!isEmailConfigured()) {
    return { ok: false, notConfigured: true, error: "Email delivery is not configured (set RESEND_API_KEY and EMAIL_FROM)." };
  }
  const { RESEND_API_KEY, EMAIL_FROM } = getEnv();
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [input.to],
        subject: input.subject.replace(/[\r\n]+/g, " ").slice(0, 200), // no header injection via subject
        text: input.text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      // Log status only: the body may echo recipient addresses.
      console.error("[email] provider rejected message", res.status);
      return { ok: false, error: `Email provider returned HTTP ${res.status}.` };
    }
    const json = (await res.json().catch(() => ({}))) as { id?: string };
    return { ok: true, id: json.id };
  } catch (err) {
    console.error("[email] send failed", err instanceof Error ? err.name : "unknown");
    return { ok: false, error: "Could not reach the email provider." };
  }
}
