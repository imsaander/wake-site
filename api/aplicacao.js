export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método não permitido" });
  }

  // Anti-bot: honeypot field
  if (req.body.website) {
    return res.status(200).json({ ok: true });
  }

  const { nome, arroba, whatsapp, email, horas_dia, faz_live, seguidores } = req.body;

  // Validação server-side
  if (!nome || nome.trim().length < 2) {
    return res.status(400).json({ error: "Nome obrigatório" });
  }
  if (!arroba || arroba.replace("@", "").length < 2) {
    return res.status(400).json({ error: "@ obrigatório" });
  }
  if (!whatsapp || whatsapp.replace(/\D/g, "").length < 10) {
    return res.status(400).json({ error: "WhatsApp inválido" });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Email inválido" });
  }

  const data = {
    nome: nome.trim(),
    arroba: arroba.trim(),
    whatsapp: whatsapp.replace(/\D/g, ""),
    email: email ? email.trim() : "",
    horas_dia: horas_dia || "",
    faz_live: faz_live || "",
    seguidores: seguidores || "",
    origem: "site",
    data: new Date().toISOString(),
  };

  // Envia email de notificação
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
          to: "team.wakelive@gmail.com",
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
              <p style="margin:28px 0 0;font-size:13px;color:#5E5B57">Enviado pelo formulário de wakegroup.livedecinema.com</p>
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
