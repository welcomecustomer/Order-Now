// firebase-sync.js  (Order Now — نسخة متعددة المطاعم)
// يربط app.js (اللي يخدم بـ localStorage) بـ Firebase Realtime Database.
// كل مطعم عندو بياناتو في:  stores/<rid>/...
// قائمة المطاعم (للـ Platform Owner) في:  directory/restaurants/<rid>

const APP_URL = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
const DB_URL = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';

// ======================================================================
// الإعدادات
// ======================================================================
const FIREBASE_CONFIG = {
  projectId: 'order-now-f9629',
  databaseURL: 'https://order-now-f9629-default-rtdb.europe-west1.firebasedatabase.app',
  // ---- اختياري: للنوتيفيكاسيون الحقيقية (Push) ----
  // تلقاهم في Firebase Console > Project settings > General > Your apps (Web app)
  apiKey: 'AIzaSyC2wDIefhmV6um21nw5hih8CO5Sr5SaGtU',
  messagingSenderId: '703421181903',
  appId: '1:703421181903:web:354f0eb3a1e975168c2cba',
};
// Firebase Console > Project settings > Cloud Messaging > Web Push certificates > Key pair
const VAPID_KEY = 'BOxomnT05ozRK2yTq7PuFp5swkY-xJCCKlSPGcW4pvSesbsR5tmTpOO12qVFViA36I61p0hFJVbmjEu69yd4yOk';
// ======================================================================

// !!! حط هنا رابط الـ Worker متاعك من Cloudflare (مثال: https://xxxx.yyyy.workers.dev)
const WORKER_URL = 'https://delicate-river-ec95.fedybouaziz10.workers.dev';

const MESSAGING_URL = 'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js';
const rawSet = Storage.prototype.setItem;

const qs = new URLSearchParams(window.location.search);
const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
const isPlatform = qs.has('platform');

let rid = clean(qs.get('r'));
try {
  if (rid) rawSet.call(localStorage, 'order_now_last_rid', rid);
} catch { /* ignore */ }

const ctx = {
  platform: isPlatform,
  rid: isPlatform ? '' : rid,
  storeKey: isPlatform ? 'order_now_platform_store_v1' : `order_now_store_v4_${rid}`,
  sessionKey: `order_now_active_session_${rid}`,
  customerKey: `order_now_active_customer_${rid}`,
  staffKey: `order_now_staff_mode_${rid}`,
  infoKey: `order_now_info_${rid}`,
  channelName: `order_now_sync_${isPlatform ? 'platform' : rid}`,
};
window.ORDER_NOW_CTX = ctx;

const COLS = isPlatform
  ? ['restaurants']
  : ['menuItems', 'tables', 'customers', 'sessions', 'orders', 'notifications'];
const DELETABLE = new Set(['menuItems', 'tables', 'restaurants']);
const ROOT = isPlatform ? 'directory' : `stores/${rid}`;

// ---------- أدوات ----------
const strip = (item) => JSON.parse(JSON.stringify(item, (k, v) =>
  v === null || (Array.isArray(v) && v.length === 0) ? undefined : v));

const stable = (o) => JSON.stringify(o, (k, v) =>
  v && typeof v === 'object' && !Array.isArray(v)
    ? Object.keys(v).sort().reduce((a, x) => { a[x] = v[x]; return a; }, {})
    : v);

function snapshotOf(store) {
  const out = {};
  COLS.forEach((c) => {
    out[c] = {};
    ((store && store[c]) || []).forEach((item, i) => {
      if (!item || !item.id) return;
      const s = strip(item);
      delete s._o;
      if (c === 'menuItems') s._o = i;
      out[c][item.id] = s;
    });
  });
  return out;
}

function fromDb(val) {
  const s = {};
  COLS.forEach((c) => { s[c] = Object.values((val && val[c]) || {}); });
  const newest = (k) => (a, b) => String(b[k] || '').localeCompare(String(a[k] || ''));
  if (s.menuItems) {
    s.menuItems.sort((a, b) => (a._o ?? 0) - (b._o ?? 0));
    s.menuItems.forEach((m) => { delete m._o; });
  }
  if (s.tables) s.tables.sort((a, b) => (a.number || 0) - (b.number || 0));
  if (s.customers) {
    s.customers.forEach((c) => {
      c.history = Object.values(c.history || {});
      c.vouchers = Object.values(c.vouchers || {});
      if (c.lastNotifiedAt === undefined) c.lastNotifiedAt = null;
    });
    s.customers.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }
  if (s.orders) {
    s.orders.forEach((o) => { o.items = Object.values(o.items || {}); });
    s.orders.sort(newest('createdAt'));
  }
  if (s.sessions) s.sessions.sort(newest('createdAt'));
  if (s.notifications) s.notifications.sort(newest('sentAt'));
  if (s.restaurants) s.restaurants.sort(newest('createdAt'));
  return s;
}

async function main() {
  const { initializeApp } = await import(APP_URL);
  const { getDatabase, ref, onValue, update, set, get } = await import(DB_URL);
  const cfg = Object.fromEntries(Object.entries(FIREBASE_CONFIG).filter(([, v]) => v));
  const firebaseApp = initializeApp(cfg);
  const db = getDatabase(firebaseApp);
  const storeRef = ref(db, ROOT);
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(ctx.channelName) : null;

  const readLocal = () => {
    try { return JSON.parse(localStorage.getItem(ctx.storeKey)); } catch { return null; }
  };

  const isTyping = () => {
    const a = document.activeElement;
    const root = document.getElementById('app-root');
    return !!(a && root && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  };

  // ---------- معلومات المطعم (الاسم + الأكواد) ----------
  let infoReady = Promise.resolve();
  if (!isPlatform) {
    infoReady = new Promise((resolve) => {
      let firstInfo = true;
      onValue(ref(db, `directory/restaurants/${rid}`), (snap) => {
        const v = snap.val();
        if (v) rawSet.call(localStorage, ctx.infoKey, JSON.stringify(v));
        else localStorage.removeItem(ctx.infoKey);
        if (firstInfo) { firstInfo = false; resolve(); return; }
        if (channel) channel.postMessage({ type: 'sync', event: null });
      }, (err) => {
        console.error('Firebase:', err);
        resolve();
      });
    });
  }

  // ---------- محلي -> Firebase ----------
  let synced = {};

  function pushLocal(raw) {
    let store;
    try { store = JSON.parse(raw); } catch { return; }
    const next = snapshotOf(store);
    const up = {};
    COLS.forEach((c) => {
      const a = synced[c] || {};
      const b = next[c];
      Object.keys(b).forEach((id) => {
        if (!a[id] || stable(a[id]) !== stable(b[id])) up[`${c}/${id}`] = b[id];
      });
      if (DELETABLE.has(c)) {
        Object.keys(a).forEach((id) => { if (!(id in b)) up[`${c}/${id}`] = null; });
      }
    });
    synced = next;
    if (!Object.keys(up).length) return;
    update(storeRef, up).catch((e) => {
      console.error('Firebase:', e);
      alert('Sync error: ' + e.message);
    });
  }

  // ---------- Firebase -> محلي ----------
  let latest = null;
  let pendingFlush = false;

  function flush() {
    pendingFlush = false;
    if (!latest) return;
    const remote = latest;
    const local = readLocal();
    const remoteSnap = snapshotOf(remote);

    if (local && stable(snapshotOf(local)) === stable(remoteSnap)) { synced = remoteSnap; return; }

    let justVerified = null;
    if (!isPlatform) {
      const activeId = localStorage.getItem(ctx.sessionKey);
      const wasVerified = new Set(((local && local.sessions) || []).filter((s) => s.status === 'verified').map((s) => s.id));
      justVerified = (remote.sessions || []).find((s) => s.id === activeId && s.status === 'verified' && !wasVerified.has(s.id));
    }

    // الجديد من المساجات وحالة الكوموند
    const extra = [];
    if (!isPlatform && local) {
      const me = localStorage.getItem(ctx.customerKey);
      const seen = new Set((local.notifications || []).map((n) => n.id));
      (remote.notifications || [])
        .filter((n) => n.customerId === me && !seen.has(n.id))
        .slice(0, 1)
        .forEach((n) => extra.push({ ...n, type: 'notification:sent' }));
      const mySession = localStorage.getItem(ctx.sessionKey);
      const before = new Map((local.orders || []).map((o) => [o.id, o.status]));
      (remote.orders || [])
        .filter((o) => o.sessionId === mySession && before.has(o.id) && before.get(o.id) !== o.status)
        .forEach((o) => extra.push({
          type: 'order:updated', sessionId: o.sessionId, tableNumber: o.tableNumber,
          status: o.status, estimatedMinutes: o.estimatedMinutes,
        }));
    }

    rawSet.call(localStorage, ctx.storeKey, JSON.stringify(remote));
    synced = remoteSnap;

    if (channel) {
      extra.forEach((event) => channel.postMessage({ type: 'sync', event }));
      channel.postMessage({
        type: 'sync',
        event: justVerified ? { type: 'session:verified', sessionId: justVerified.id, tableNumber: justVerified.tableNumber } : null
      });
    }
  }

  // ---------- البداية ----------
  const TIMEOUT = Symbol('timeout');
  let timedOut = false;

  const firstSnap = new Promise((resolve) => {
    let first = true;
    onValue(storeRef, (snap) => {
      const val = snap.val();
      if (first) {
        first = false;
        resolve(val);
        if (!timedOut) return;
      }
      if (!val) return;
      latest = fromDb(val);
      if (isTyping()) { pendingFlush = true; return; }
      flush();
    }, (err) => {
      console.error('Firebase:', err);
      alert('Firebase error: ' + err.message);
      resolve(null);
    });
  });

  const [first] = await Promise.all([
    Promise.race([
      firstSnap,
      new Promise((r) => setTimeout(() => { timedOut = true; r(TIMEOUT); }, 5000)),
    ]),
    Promise.race([infoReady, new Promise((r) => setTimeout(r, 5000))]),
  ]);

  if (first === TIMEOUT) {
    // ما فماش انترنت: نخليو الداتا المحلية كيف ما هي
    synced = snapshotOf(readLocal() || {});
  } else if (first && typeof first === 'object') {
    const s = fromDb(first);
    rawSet.call(localStorage, ctx.storeKey, JSON.stringify(s));
    synced = snapshotOf(s);
  } else {
    localStorage.removeItem(ctx.storeKey);
    synced = {};
  }

  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === localStorage && k === ctx.storeKey) pushLocal(v);
  };

  document.addEventListener('focusout', () => {
    if (!pendingFlush) return;
    setTimeout(() => { if (pendingFlush && !isTyping()) flush(); }, 400);
  });

  // ---------- Push (نوتيفيكاسيون حقيقية) ----------
  const PUSH_READY = Boolean(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.messagingSenderId && FIREBASE_CONFIG.appId && VAPID_KEY);
  let foregroundBound = false;

  window.ORDER_NOW_PUSH = {
    configured: PUSH_READY,
    lastError: '',
    // الكليونات اللي مفعّلين النوتيفيكاسيون
    async devices() {
      const snap = await get(ref(db, `stores/${rid}/pushTokens`));
      return Object.keys(snap.val() || {});
    },
    // يبعث توّا عن طريق الـ Worker ويرجع النتيجة
    async send(items, staffCode) {
      if (!WORKER_URL) throw new Error('WORKER_URL is empty in firebase-sync.js (Cloudflare Worker not set up).');
      const total = { sent: 0, noDevice: 0, errors: [] };
      for (let i = 0; i < items.length; i += 40) {
        let res;
        try {
          res = await fetch(WORKER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rid, staffCode, items: items.slice(i, i + 40) }),
          });
        } catch {
          throw new Error('Cannot reach the Worker. Check WORKER_URL.');
        }
        const r = await res.json().catch(() => null);
        if (!res.ok || !r) throw new Error((r && r.error) || `Worker error ${res.status}`);
        total.sent += r.sent;
        total.noDevice += r.noDevice;
        total.errors.push(...r.errors);
      }
      return total;
    },
    async enable(customerId) {
      try {
        this.lastError = '';
        return await this.register(customerId);
      } catch (e) {
        this.lastError = e.message;
        throw e;
      }
    },
    async register(customerId) {
      if (!PUSH_READY || isPlatform || !customerId) return 'not-configured';
      if (!('serviceWorker' in navigator) || !('Notification' in window)) return 'unsupported';
      if (Notification.permission !== 'granted') return 'denied';
      const { getMessaging, getToken, onMessage, isSupported } = await import(MESSAGING_URL);
      if (!(await isSupported())) return 'unsupported';
      const reg = await navigator.serviceWorker.register('./firebase-messaging-sw.js');
      await navigator.serviceWorker.ready;
      const messaging = getMessaging(firebaseApp);
      const token = await getToken(messaging, { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
      if (!token) return 'no-token';
      await set(ref(db, `stores/${rid}/pushTokens/${customerId}`), token);
      if (!foregroundBound) {
        foregroundBound = true;
        onMessage(messaging, (payload) => {
          const n = payload.data || {};
          reg.showNotification(n.title || 'Order Now', {
            body: n.body || '', tag: n.tag, data: { link: n.link },
            icon: JSON.parse(localStorage.getItem(ctx.infoKey) || '{}').logo || './images/icon-192.png',
          });
        });
      }
      return 'ready';
    },
  };

  await import('./app.js');
}

// قائمة المطاعم لصفحة الاستقبال (سكان / اختيار)
async function loadDirectory() {
  const { initializeApp } = await import(APP_URL);
  const { getDatabase, ref, onValue } = await import(DB_URL);
  const db = getDatabase(initializeApp(FIREBASE_CONFIG));
  window.ORDER_NOW_DIRECTORY = (cb) => {
    onValue(ref(db, 'directory/restaurants'), (snap) => {
      cb(Object.values(snap.val() || {}).map(({ id, name, logo }) => ({ id, name, logo })));
    }, (err) => {
      console.error('Firebase:', err);
      cb([]);
    });
  };
}

function showFatal(e) {
  console.error(e);
  const t = document.querySelector('.splash-loading-text');
  if (t) {
    t.textContent = 'Error: ' + ((e && e.message) || e);
    t.style.color = '#b91c1c';
    t.style.maxWidth = '320px';
  }
  const sp = document.querySelector('.splash-spinner');
  if (sp) sp.style.display = 'none';
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./firebase-messaging-sw.js').catch((e) => console.warn('SW:', e));
}

try {
  if (!isPlatform && !rid) {
    await loadDirectory().catch((e) => console.error(e));
    await import('./app.js');
  } else {
    await main();
  }
} catch (e) {
  showFatal(e);
}