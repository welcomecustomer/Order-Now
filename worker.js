// worker.js — Cloudflare Worker: يبعث النوتيفيكاسيون للتليفونات
// Secret لازم: SERVICE_ACCOUNT (محتوى ملف JSON متاع Firebase service account)
// Cron Triggers: "* * * * *"  (الصف)  و  "0 11 * * *"  (كل نهار 12:00 بتوقيت تونس)

const DB = 'https://order-now-f9629-default-rtdb.europe-west1.firebasedatabase.app';
const DAY = 86400000;
const ABSENT_DAYS = 4;
const AUTO_MESSAGE = 'Would you like to visit us today?';

let cached = { token: '', exp: 0 };

const b64url = (data) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = '';
  bytes.forEach((b) => { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  if (cached.token && cached.exp > now + 60) return cached.token;
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({
    iss: sa.client_email,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
    scope: [
      'https://www.googleapis.com/auth/firebase.messaging',
      'https://www.googleapis.com/auth/firebase.database',
      'https://www.googleapis.com/auth/userinfo.email',
    ].join(' '),
  }));
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${head}.${claims}`));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${head}.${claims}.${b64url(sig)}`,
    }),
  });
  if (!res.ok) throw new Error('Token error: ' + (await res.text()));
  const json = await res.json();
  cached = { token: json.access_token, exp: now + json.expires_in };
  return cached.token;
}

async function db(token, path, method = 'GET', body) {
  const res = await fetch(`${DB}/${path}.json`, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`DB ${method} ${path}: ${res.status}`);
  return res.json();
}

async function sendQueue(sa, token) {
  // 14 في كل دقيقة (حدود الخطة المجانية)، والباقي في الدقيقة اللي بعدها
  const queue = Object.entries((await db(token, 'directory/pushQueue')) || {}).slice(0, 14);
  for (const [id, m] of queue) {
    const device = await db(token, `stores/${m.rid}/pushTokens/${m.customerId}`);
    if (device) {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            token: device,
            data: { title: String(m.title), body: String(m.body), link: String(m.link || ''), tag: id },
            webpush: { headers: { Urgency: 'high', TTL: '86400' } },
          },
        }),
      });
      if (!res.ok) console.log('FCM', res.status, await res.text());
      // مشكلة وقتية: نعاودو في الدقيقة الجاية
      if (res.status === 429 || res.status >= 500) continue;
    }
    await db(token, `directory/pushQueue/${id}`, 'DELETE');
  }
}

async function autoRemind(token) {
  const restaurants = Object.values((await db(token, 'directory/restaurants')) || {});
  const updates = {};
  const now = Date.now();
  const sentAt = new Date(now).toISOString();
  for (const r of restaurants) {
    const tokens = (await db(token, `stores/${r.id}/pushTokens`)) || {};
    if (!Object.keys(tokens).length) continue;
    const customers = Object.values((await db(token, `stores/${r.id}/customers`)) || {});
    for (const c of customers) {
      if (!tokens[c.id]) continue;
      // آخر مرة جا ولا آخر مرة بعثنالو
      const last = Math.max(Date.parse(c.lastVisitAt) || 0, Date.parse(c.lastNotifiedAt) || 0);
      if (!last || now - last < ABSENT_DAYS * DAY - 3600000) continue;
      const id = `notif_auto_${c.id}_${now}`;
      const link = r.appUrl ? `${r.appUrl}&view=wallet` : '';
      updates[`stores/${r.id}/notifications/${id}`] = {
        id, customerId: c.id, customerName: c.name, title: r.name, message: AUTO_MESSAGE, link, sentAt,
      };
      updates[`stores/${r.id}/customers/${c.id}/lastNotifiedAt`] = sentAt;
      updates[`directory/pushQueue/${id}`] = { rid: r.id, customerId: c.id, title: r.name, body: AUTO_MESSAGE, link };
    }
  }
  if (Object.keys(updates).length) await db(token, '', 'PATCH', updates);
}

export default {
  async scheduled(event, env) {
    const sa = JSON.parse(env.SERVICE_ACCOUNT);
    const token = await accessToken(sa);
    if (event.cron === '0 11 * * *') await autoRemind(token);
    else await sendQueue(sa, token);
  },
};