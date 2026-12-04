const RATE_LIMIT = new Map();
const MAX_REQUESTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutos

function getIP(req) {
  return req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "unknown";
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = RATE_LIMIT.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    RATE_LIMIT.set(ip, { start: now, count: 1 });
    return false;
  }
  entry.count++;
  if (entry.count > MAX_REQUESTS) return true;
  return false;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitize(str, maxLen) {
  return escapeHtml(String(str || "").trim().slice(0, maxLen));
}

const ALLOWED_ORIGINS = ["https://wakegroup.livedecinema.com"];

export default async function handler(req, res) {
  // CORS
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Access-Control-Allow-Methods", "POST");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  // Rate limit
  const ip = getIP(req);
  if (isRateLimited(ip)) {
    return res.status(429).json({ error: "Muitas tentativas. Aguarde 15 minutos." });
  }

  // Anti-bot: honeypot
  if (req.body.website) {
    return res.status(200).json({ ok: true });
  }

  const { nome, arroba, whatsapp, email, horas_dia, faz_live, seguidores } = req.body;

  // Validação server-side
  if (!nome || nome.trim().length < 2 || nome.trim().length > 100) {
    return res.status(400).json({ error: "Nome inválido" });
  }
  if (!arroba || arroba.replace("@", "").length < 2 || arroba.length > 60) {
    return res.status(400).json({ error: "@ inválido" });
  }
  const cleanPhone = String(whatsapp || "").replace(/\D/g, "");
  if (cleanPhone.length < 10 || cleanPhone.length > 15) {
    return res.status(400).json({ error: "WhatsApp inválido" });
  }
  if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120)) {
    return res.status(400).json({ error: "Email inválido" });
  }

  // Sanitização com escape HTML e limite de tamanho
  const data = {
    nome: sanitize(nome, 100),
    arroba: sanitize(arroba, 60),
    whatsapp: sanitize(cleanPhone, 15),
    email: sanitize(email, 120),
    horas_dia: sanitize(horas_dia, 30),
    faz_live: sanitize(faz_live, 30),
    seguidores: sanitize(seguidores, 30),
    data: new Date().toISOString(),
  };

  // Envia email
  const RESEND_KEY = process.env.RESEND_API_KEY;
  if (RESEND_KEY) {
    try {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Wakke Site <onboarding@resend.dev>",
          to: "proddosander@gmail.com",
          subject: `Nova aplicação: ${data.nome} (@${data.arroba.replace("@", "")})`,
          html: `
            <div style="font-family:Inter,system-ui,sans-serif;max-width:560px;margin:0 auto;background:#0B0908;color:#F4EDE1;padding:40px 32px;border-radius:16px">
              <h1 style="font-size:24px;color:#D9AE52;margin:0 0 8px">Nova aplicação — Wakke</h1>
              <p style="color:#A89E90;margin:0 0 28px;font-size:14px">${data.data}</p>
              <table style="width:100%;border-collapse:collapse">
                <tr><td style="padding:12px 0;border-bottom:1px solid #2E2822;color:#A89E90;font-size:12px;text-transform:uppercase;letter-spacing:0.1em;width:140px">Nome</td><td style="padding:12px 0;border-bottom:1px solid #2E2822;font-size:16px">${data.nome}</td></tr>
                <tr><td style="padding:12px 0;border-bottom:1px solid #2E2822;color:#A89E90;font-size:12px;text-transform:uppercase;letter-spacing:0.1em">TikTok</td><td style="padding:12px 0;border-bottom:1px solid #2E2822;font-size:16px">@${data.arroba.replace("@", "")}</td></tr>
                <tr><td style="padding:12px 0;border-bottom:1px solid #2E2822;color:#A89E90;font-size:12px;text-transform:uppercase;letter-spacing:0.1em">WhatsApp</td><td style="padding:12px 0;border-bottom:1px solid #2E2822;font-size:16px">${data.whatsapp}</td></tr>
                ${data.email ? `<tr><td style="padding:12px 0;border-bottom:1px solid #2E2822;color:#A89E90;font-size:12px;text-transform:uppercase;letter-spacing:0.1em">Email</td><td style="padding:12px 0;border-bottom:1px solid #2E2822;font-size:16px">${data.email}</td></tr>` : ""}
                <tr><td style="padding:12px 0;border-bottom:1px solid #2E2822;color:#A89E90;font-size:12px;text-transform:uppercase;letter-spacing:0.1em">Horas/dia</td><td style="padding:12px 0;border-bottom:1px solid #2E2822;font-size:16px">${data.horas_dia}</td></tr>
                <tr><td style="padding:12px 0;border-bottom:1px solid #2E2822;color:#A89E90;font-size:12px;text-transform:uppercase;letter-spacing:0.1em">Faz live</td><td style="padding:12px 0;border-bottom:1px solid #2E2822;font-size:16px">${data.faz_live}</td></tr>
                <tr><td style="padding:12px 0;color:#A89E90;font-size:12px;text-transform:uppercase;letter-spacing:0.1em">Seguidores</td><td style="padding:12px 0;font-size:16px">${data.seguidores}</td></tr>
              </table>
              <p style="margin:28px 0 0;font-size:13px;color:#5E5B57">IP: ${escapeHtml(ip)} · wakegroup.livedecinema.com</p>
            </div>
          `,
        }),
      });
    } catch (e) {
      console.error("Erro ao enviar email:", e);
    }
  }

  return res.status(200).json({ ok: true });
}
