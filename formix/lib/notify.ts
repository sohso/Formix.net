// Owner notifications. Runs on the server only; secrets never reach the browser.
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const site = () => (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, '');

async function telegram(html: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: html, parse_mode: 'HTML', disable_web_page_preview: true }),
  });
  if (!res.ok) throw new Error(`Telegram ${res.status}`);
}

async function email(subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.OWNER_EMAIL;
  if (!key || !to) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.RESEND_FROM ?? 'Formix <onboarding@resend.dev>', to: [to], subject, html }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}`);
}

async function send(subject: string, lines: string[], link?: string) {
  const tg = `<b>${esc(subject)}</b>\n${lines.map(esc).join('\n')}${link ? `\n<a href="${link}">Open in dashboard</a>` : ''}`;
  const mail = `<h3>${esc(subject)}</h3><p>${lines.map(esc).join('<br>')}</p>${link ? `<p><a href="${link}">Open in dashboard</a></p>` : ''}`;
  const results = await Promise.allSettled([telegram(tg), email(subject, mail)]);
  results.forEach((r) => r.status === 'rejected' && console.error('[notify] failed:', r.reason));
}

export async function notifyNewOrder(o: {
  id: string; order_number: string; customer_name: string; phone: string; material_name: string;
  color_name_en: string; total_weight_g: number; quantity: number; estimated_price: number; delivery_method: string;
}) {
  await send(
    `New Formix order ${o.order_number}`,
    [
      `Customer: ${o.customer_name}`,
      `Phone: ${o.phone}`,
      `Material: ${o.material_name} / ${o.color_name_en}`,
      `Quantity: ${o.quantity}`,
      `Estimated weight: ${o.total_weight_g} g`,
      `Estimated price: EGP ${o.estimated_price}`,
      `Delivery: ${o.delivery_method}`,
    ],
    `${site()}/admin/orders/${o.id}`,
  );
}

export async function notifyContact(m: { name: string; phone?: string; email?: string; message: string }) {
  await send('New Formix contact message', [`From: ${m.name}`, `Phone: ${m.phone || '-'}`, `Email: ${m.email || '-'}`, m.message]);
}
