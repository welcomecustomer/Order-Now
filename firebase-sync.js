// firebase-sync.js
// يربط app.js (اللي يخدم بـ localStorage) بـ Firebase Realtime Database
// من غير ما تبدّل حتى سطر في app.js

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getDatabase, ref, onValue, update }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const STORE_KEY = 'order_now_standalone_store_v3';
const SESSION_KEY = 'order_now_active_session_id';
const COLS = ['menuItems', 'customers', 'sessions', 'orders', 'notifications'];

const db = getDatabase(initializeApp({
  projectId: 'order-now-f9629',
  databaseURL: 'https://order-now-f9629-default-rtdb.europe-west1.firebasedatabase.app'
}));
const storeRef = ref(db, 'store');
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('order_now_sync') : null;
const rawSet = Storage.prototype.setItem;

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
  s.menuItems.sort((a, b) => (a._o ?? 0) - (b._o ?? 0));
  s.menuItems.forEach((m) => { delete m._o; });
  s.customers.forEach((c) => {
    c.history = Object.values(c.history || {});
    c.vouchers = Object.values(c.vouchers || {});
    if (c.lastNotifiedAt === undefined) c.lastNotifiedAt = null;
  });
  s.orders.forEach((o) => { o.items = Object.values(o.items || {}); });
  const newest = (k) => (a, b) => String(b[k] || '').localeCompare(String(a[k] || ''));
  s.sessions.sort(newest('createdAt'));
  s.orders.sort(newest('createdAt'));
  s.notifications.sort(newest('sentAt'));
  s.customers.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return s;
}

const readLocal = () => {
  try { return JSON.parse(localStorage.getItem(STORE_KEY)); } catch { return null; }
};

const isTyping = () => {
  const a = document.activeElement;
  const root = document.getElementById('app-root');
  return !!(a && root && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
};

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
    if (c === 'menuItems') {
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

  const activeId = localStorage.getItem(SESSION_KEY);
  const wasVerified = new Set(((local && local.sessions) || []).filter((s) => s.status === 'verified').map((s) => s.id));
  const justVerified = remote.sessions.find((s) => s.id === activeId && s.status === 'verified' && !wasVerified.has(s.id));

  rawSet.call(localStorage, STORE_KEY, JSON.stringify(remote));
  synced = remoteSnap;

  if (channel) {
    channel.postMessage({
      type: 'sync',
      event: justVerified ? { type: 'session:verified', sessionId: justVerified.id, tableNumber: justVerified.tableNumber } : null
    });
  }
}

// ---------- البداية ----------
const firstSnap = new Promise((resolve) => {
  let first = true;
  onValue(storeRef, (snap) => {
    const val = snap.val();
    if (first) { first = false; resolve(val); return; }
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

const first = await Promise.race([firstSnap, new Promise((r) => setTimeout(() => r(null), 6000))]);

if (first && typeof first === 'object') {
  const s = fromDb(first);
  rawSet.call(localStorage, STORE_KEY, JSON.stringify(s));
  synced = snapshotOf(s);
} else {
  localStorage.removeItem(STORE_KEY);
  synced = {};
}

Storage.prototype.setItem = function (k, v) {
  rawSet.call(this, k, v);
  if (this === localStorage && k === STORE_KEY) pushLocal(v);
};

document.addEventListener('focusout', () => {
  if (!pendingFlush) return;
  setTimeout(() => { if (pendingFlush && !isTyping()) flush(); }, 400);
});

await import('./app.js');