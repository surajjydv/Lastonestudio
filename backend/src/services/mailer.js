export function getResendConfig(env = process.env) {
  const apiKey = env.RESEND_API_KEY || env.Resend_api_key || env.resend_api_key;
  const from = env.RESEND_FROM || env.Resend_from || env.resend_from;
  const domain = env.RESEND_EMAIL_DOMAIN || env.Resend_email_domain || env.resend_email_domain;

  return {
    apiKey,
    from: from || (domain ? `LAST ONE STUDIO <hello@${domain}>` : "")
  };
}

export function isResendConfigured(env = process.env) {
  const { apiKey, from } = getResendConfig(env);
  return Boolean(apiKey && from);
}

export async function sendAuthEmail({ to, subject, text }) {
  const { apiKey, from } = getResendConfig();
  if (!apiKey || !from) {
    throw new Error("Configure a Resend API key and either RESEND_FROM or RESEND_EMAIL_DOMAIN.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ from, to, subject, text }),
    signal: AbortSignal.timeout(10_000)
  });

  if (!response.ok) {
    throw new Error(`Resend email request failed (${response.status} ${response.statusText}).`);
  }
}
