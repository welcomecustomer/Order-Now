import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getDatabase, ref, onValue, update }
  from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

// ============ FIREBASE ============
const firebaseConfig = {
  projectId: "order-now-f9629",
  databaseURL: "https://order-now-f9629-default-rtdb.europe-west1.firebasedatabase.app"
};
const db = getDatabase(initializeApp(firebaseConfig));
const storeRef = ref(db, "store");

const COLS = ["customers", "sessions", "orders", "notifications"];
const byNewest = (a, b) => (b.createdAt || "").localeCompare(a.createdAt || "");

// ============ LOCAL (per-device) KEYS ============
const LOCAL_SESSION_KEY = 'order_now_session_id';
const LOCAL_CUSTOMER_KEY = 'order_now_customer_id';
const LOCAL_STAFF_KEY = 'order_now_staff_mode';

const MENU_ITEMS = [
  { id: 'citrus-mint-spritz', name: 'Citrus & Mint Spritz', category: 'Drinks', desc: 'Blood orange, pressed lime, fresh mint.', price: 12.0, pointsCost: 210, pointsReward: 24 },
  { id: 'artisanal-flat-white', name: 'Artisanal Flat White', category: 'Drinks', desc: 'Double-origin espresso with micro-foam.', price: 8.5, pointsCost: 150, pointsReward: 17 },
  { id: 'pine-nut-mint-tea', name: 'Pine Nut Mint Tea', category: 'Drinks', desc: 'Green tea with fresh spearmint and pine nuts.', price: 7.0, pointsCost: 120, pointsReward: 14 },
  { id: 'botanical-cold-brew', name: 'Botanical Cold Brew Tonic', category: 'Drinks', desc: 'Slow-steeped roast over chilled tonic.', price: 11.0, pointsCost: 190, pointsReward: 22 },
  { id: 'zaatar-labneh-flatbread', name: 'Wood-Fired Labneh Flatbread', category: 'Kitchen', desc: 'Sourdough crust, labneh, roasted tomatoes, zaatar.', price: 22.0, pointsCost: 420, pointsReward: 44 },
  { id: 'heirloom-tartine', name: 'Heirloom Tomato Tartine', category: 'Kitchen', desc: 'Charred loaf, olive oil, sea salt, basil.', price: 18.0, pointsCost: 340, pointsReward: 36 },
  { id: 'pistachio-orange-tart', name: 'Pistachio & Orange Blossom Tart', category: 'Patisserie', desc: 'Flaky pastry with pistachio cream.', price: 14.5, pointsCost: 260, pointsReward: 29 },
  { id: 'almond-brioche', name: 'Toasted Almond Brioche', category: 'Patisserie', desc: 'Warm brioche layered with frangipane.', price: 9.5, pointsCost: 170, pointsReward: 19 }
];

const TABLES = Array.from({ length: 10 }, (_, i) => ({
  number: i + 1,
  label: `Table ${String(i + 1).padStart(2, '0')}`,
  seats: i % 3 === 0 ? 4 : 2,
  zone: i < 2 ? 'Window' : i < 6 ? 'Main Hall' : 'Terrace'
}));

const daysAgoIso = (d) => new Date(Date.now() - d * 86400000).toISOString();
const daysSince = (iso) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function computeTier(visits, lifetimePts) {
  if (visits >= 7 && lifetimePts >= 400) return 'Reserve';
  if (visits >= 3 && lifetimePts >= 150) return 'Regular';
  return 'Guest';
}

function getEarnRates(tier) {
  if (tier === 'Reserve') return { visitBonus: 20, ptsPerTnd: 3 };
  if (tier === 'Regular') return { visitBonus: 15, ptsPerTnd: 2.5 };
  return { visitBonus: 10, ptsPerTnd: 2 };
}

function seedStore() {
  return {
    customers: [
      { id: 'c1', passCode: 'ON-4082', name: 'Amine Ben Salem', phone: '+216 55 214 890', points: 145, lifetimePoints: 265, visitsCount: 4, lastVisitAt: daysAgoIso(5), lastNotifiedAt: null, tier: 'Regular', history: [{ id: 'h1', type: 'earned', points: 76, description: 'Table #3 Order (Regular)', createdAt: daysAgoIso(5) }], vouchers: [] },
      { id: 'c2', passCode: 'ON-7319', name: 'Sarra Trabelsi', phone: '+216 98 441 205', points: 240, lifetimePoints: 510, visitsCount: 7, lastVisitAt: daysAgoIso(4), lastNotifiedAt: null, tier: 'Reserve', history: [{ id: 'h2', type: 'earned', points: 92, description: 'Table #6 Order (Reserve)', createdAt: daysAgoIso(4) }], vouchers: [] },
      { id: 'c3', passCode: 'ON-1904', name: 'Youssef Khelifi', phone: '+216 22 618 330', points: 65, lifetimePoints: 65, visitsCount: 2, lastVisitAt: daysAgoIso(1), lastNotifiedAt: null, tier: 'Guest', history: [{ id: 'h3', type: 'earned', points: 27, description: 'Table #2 Espresso Order', createdAt: daysAgoIso(1) }], vouchers: [] }
    ],
    sessions: [],
    orders: [],
    notifications: []
  };
}

// ============ STORE (synced with Firebase) ============
function loadStore() {
  return seedStore(); // valeur initiale seulement, Firebase la remplace aussitôt
}

function saveStore(s) {
  const up = {};
  COLS.forEach((col) => s[col].forEach((item) => {
    up[`${col}/${item.id}`] = JSON.parse(JSON.stringify(item));
  }));
  update(storeRef, up).catch((err) => {
    console.error('Firebase error:', err);
    alert('Sync error: ' + err.message);
  });
}

function fromDb(val) {
  const out = {};
  COLS.forEach((col) => { out[col] = Object.values((val && val[col]) || {}); });
  out.customers.forEach((c) => {
    c.history = Object.values(c.history || {});
    c.vouchers = Object.values(c.vouchers || {});
    c.history.sort(byNewest);
  });
  out.customers.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  out.orders.forEach((o) => { o.items = Object.values(o.items || {}); });
  out.orders.sort(byNewest);
  out.sessions.sort(byNewest);
  out.notifications.sort((a, b) => (b.sentAt || '').localeCompare(a.sentAt || ''));
  return out;
}

let store = loadStore();
let isStaffMode = localStorage.getItem(LOCAL_STAFF_KEY) === 'true';
let customerTab = 'guest';
let staffTab = 'floor';
let categoryFilter = 'All';
let cart = [];
let scannedTable = (() => {
  const t = Number(new URLSearchParams(location.search).get('table'));
  return t >= 1 && t <= 10 ? t : 4;
})();

const getActiveSession = () => store.sessions.find((s) => s.id === localStorage.getItem(LOCAL_SESSION_KEY)) || null;
const getActiveCustomer = () => {
  const sess = getActiveSession();
  if (sess) return store.customers.find((c) => c.id === sess.customerId) || null;
  const cid = localStorage.getItem(LOCAL_CUSTOMER_KEY);
  return cid ? store.customers.find((c) => c.id === cid) || null : null;
};

function notifyBanner(title, body, showWalletBtn = false) {
  const wrap = document.getElementById('live-banner-wrap');
  document.getElementById('banner-title').textContent = title;
  document.getElementById('banner-body').textContent = body;
  document.getElementById('banner-action-btn').classList.toggle('hidden', !showWalletBtn);
  wrap.classList.remove('hidden');

  if ('Notification' in window && Notification.permission === 'granted') {
    try { new Notification(title, { body }); } catch {}
  }
}

// ============ LIVE SYNC ============
let firstLoad = true;
onValue(storeRef, (snap) => {
  const val = snap.val();
  if (!val || !val.customers) { saveStore(seedStore()); return; }

  const prev = store;
  store = fromDb(val);

  if (!isStaffMode && !firstLoad) {
    const sess = getActiveSession();
    const before = sess && prev.sessions.find((s) => s.id === sess.id);
    if (sess && before && before.status !== 'verified' && sess.status === 'verified') {
      notifyBanner(`Table ${String(sess.tableNumber).padStart(2, '0')} Verified`, 'Your server confirmed your table. Menu is unlocked!');
    }
    const cust = getActiveCustomer();
    if (cust) {
      const known = new Set(prev.notifications.map((n) => n.id));
      store.notifications
        .filter((n) => n.customerId === cust.id && !known.has(n.id))
        .forEach((n) => notifyBanner(n.title, n.message, true));
    }
  }
  firstLoad = false;

  // ما نعاودوش render كان المستخدم يكتب في input
  const a = document.activeElement;
  const typingRetention = a && a.id === 'ret-msg';
  const form = document.getElementById('checkin-form');
  const typingCheckin = form && ((document.getElementById('in-name')?.value) || (document.getElementById('in-phone')?.value));
  if (typingRetention || typingCheckin) return;
  render();
});

// ============ HEADER ============
function renderHeader() {
  const nav = document.getElementById('top-nav');
  const mNav = document.getElementById('mobile-nav');
  const cta = document.getElementById('header-cta');
  const sess = getActiveSession();
  const cust = getActiveCustomer();

  if (isStaffMode) {
    const items = [
      { id: 'floor', label: 'Check-ins & Orders' },
      { id: 'retention', label: '4-Day Retention' },
      { id: 'qrs', label: 'Table QRs' }
    ];
    nav.innerHTML = items.map((t) => `<button class="nav-btn ${staffTab === t.id ? 'active' : ''}" data-staff-tab="${t.id}">${t.label}</button>`).join('');
    mNav.innerHTML = nav.innerHTML;
    cta.textContent = 'Exit Staff Desk';
    cta.onclick = () => {
      isStaffMode = false;
      localStorage.removeItem(LOCAL_STAFF_KEY);
      customerTab = 'guest';
      render();
    };
  } else {
    const menuLabel = sess && sess.status === 'verified' ? 'Table Menu' : 'Table Check-In';
    let links = `<button class="nav-btn ${customerTab === 'guest' ? 'active' : ''}" data-cust-tab="guest">${menuLabel}</button>`;
    if (cust) {
      links += `<button class="nav-btn ${customerTab === 'wallet' ? 'active' : ''}" data-cust-tab="wallet">Wallet Pass</button>`;
    }
    nav.innerHTML = links;
    mNav.innerHTML = links;
    cta.textContent = sess && sess.status === 'verified' ? `Table ${String(sess.tableNumber).padStart(2, '0')} Active` : 'Scan Table QR';
    cta.onclick = () => {
      if (sess && sess.status === 'verified') { customerTab = 'guest'; render(); }
      else openQrModal();
    };
  }

  document.querySelectorAll('[data-staff-tab]').forEach((btn) => {
    btn.onclick = () => { staffTab = btn.dataset.staffTab; render(); };
  });
  document.querySelectorAll('[data-cust-tab]').forEach((btn) => {
    btn.onclick = () => { customerTab = btn.dataset.custTab; render(); };
  });
}

// ============ GUEST VIEW ============
function renderGuestView(root) {
  const sess = getActiveSession();
  const cust = getActiveCustomer();

  if (!sess || sess.status === 'closed') {
    root.innerHTML = `
      <section class="checkin-shell">
        <div class="card">
          <p class="kicker">Table Check-In &middot; Server Presence Verification</p>
          <h1 class="display-title h1">Scan your table QR and verify with your server</h1>
          <p class="muted-text">Enter your name, phone number, and table number to unlock the menu and your Loyalty Wallet.</p>
          <form id="checkin-form" style="margin-top:20px">
            <div id="table-guest-row" class="form-row">
              <div>
                <label for="in-table">Table Number</label>
                <div class="input-inline">
                  <select id="in-table" class="mono">
                    ${TABLES.map((t) => `<option value="${t.number}" ${t.number === scannedTable ? 'selected' : ''}>${t.label} — ${t.zone}</option>`).join('')}
                  </select>
                  <button id="in-scan-btn" type="button" class="btn btn-outline btn-sm">Scan</button>
                </div>
              </div>
              <div>
                <label for="in-party">Guests at Table</label>
                <select id="in-party" class="mono">
                  ${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${n === 2 ? 'selected' : ''}>${n} Guests</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-row">
              <div>
                <label for="in-name">Your Name</label>
                <input id="in-name" type="text" required placeholder="Your full name" />
              </div>
              <div>
                <label for="in-phone">Phone (Loyalty Wallet)</label>
                <input id="in-phone" type="tel" required class="mono" placeholder="58367465" />
              </div>
            </div>
            <button id="checkin-submit" type="submit" class="btn btn-primary btn-full">Check In at Table ${String(scannedTable).padStart(2, '0')}</button>
          </form>
          <div class="divider-top row-between muted-text" style="font-size:12px">
            <span>+10 pts per verified visit</span><span>Earn points on every order</span>
          </div>
        </div>
      </section>`;

    const inTable = document.getElementById('in-table');
    const inParty = document.getElementById('in-party');
    const inScan = document.getElementById('in-scan-btn');
    const inName = document.getElementById('in-name');
    const inPhone = document.getElementById('in-phone');
    const row = document.getElementById('table-guest-row');
    const submitBtn = document.getElementById('checkin-submit');

    const checkStaffTyping = () => {
      const staff = inName.value.trim().toLowerCase() === 'admin' && /^0{2,}$/.test(inPhone.value.replace(/\s+/g, ''));
      inTable.disabled = staff;
      inParty.disabled = staff;
      inScan.disabled = staff;
      row.classList.toggle('dimmed', staff);
      submitBtn.textContent = staff ? 'Enter Server Desk' : `Check In at Table ${String(inTable.value).padStart(2, '0')}`;
      return staff;
    };

    inTable.onchange = checkStaffTyping;
    inName.oninput = checkStaffTyping;
    inPhone.oninput = checkStaffTyping;
    inScan.onclick = openQrModal;

    document.getElementById('checkin-form').onsubmit = (e) => {
      e.preventDefault();
      if (checkStaffTyping()) {
        isStaffMode = true;
        staffTab = 'floor';
        localStorage.setItem(LOCAL_STAFF_KEY, 'true');
        render();
        return;
      }
      const name = inName.value.trim();
      const phone = inPhone.value.trim();
      const tableNumber = Number(inTable.value);
      const partySize = Number(inParty.value);
      const norm = phone.replace(/[^\d+]/g, '');

      let customer = store.customers.find((c) => c.phone.replace(/[^\d+]/g, '') === norm || c.name.toLowerCase() === name.toLowerCase());
      if (!customer) {
        customer = {
          id: uid('c'),
          passCode: `ON-${Math.floor(1000 + Math.random() * 9000)}`,
          name,
          phone,
          points: 20,
          lifetimePoints: 20,
          visitsCount: 0,
          lastVisitAt: new Date().toISOString(),
          lastNotifiedAt: null,
          tier: 'Guest',
          history: [{ id: uid('h'), type: 'earned', points: 20, description: 'Wallet Pass Welcome Gift', createdAt: new Date().toISOString() }],
          vouchers: []
        };
        store.customers.unshift(customer);
      }

      const session = {
        id: uid('s'),
        tableNumber,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        partySize,
        status: 'pending_verification',
        createdAt: new Date().toISOString()
      };
      store.sessions.unshift(session);
      localStorage.setItem(LOCAL_SESSION_KEY, session.id);
      localStorage.setItem(LOCAL_CUSTOMER_KEY, customer.id);
      saveStore(store);
      render();
    };
    return;
  }

  if (sess.status === 'pending_verification') {
    root.innerHTML = `
      <section class="card" style="max-width:640px;margin:0 auto">
        <p class="kicker">Table Lock Active &middot; Server Verification</p>
        <h1 class="display-title h1">Confirming Table ${String(sess.tableNumber).padStart(2, '0')}</h1>
        <div class="grid-3" style="margin-top:20px">
          <div class="notice-box"><span class="muted-text">Table</span><div class="mono text-green" style="font-size:20px;font-weight:700">#${String(sess.tableNumber).padStart(2, '0')}</div></div>
          <div class="notice-box"><span class="muted-text">Guest</span><div style="font-weight:600">${sess.customerName}</div></div>
          <div class="notice-box"><span class="muted-text">Party Size</span><div class="mono" style="font-weight:600">${sess.partySize} Guests</div></div>
        </div>
        <div class="wait-watch-box">
          <div class="watch-loader" aria-hidden="true">
            <div class="watch-ring"></div>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="watch-hand">
              <circle cx="12" cy="12" r="9" />
              <polyline points="12 7 12 12 15 14" />
            </svg>
          </div>
          <p style="margin:14px 0 0;font-weight:600">Please wait until the waiter sees you at Table ${sess.tableNumber}.</p>
          <p class="muted-text" style="margin-top:4px">Veuillez patienter jusqu'&agrave; ce que le serveur vous voie &agrave; la table n&deg;${sess.tableNumber}.</p>
        </div>
        <div class="divider-top row-between">
          <button id="btn-change-table" class="btn btn-outline">Change Table</button>
          <button id="btn-go-wallet" class="btn btn-primary">View My Wallet Pass</button>
        </div>
      </section>`;
    document.getElementById('btn-change-table').onclick = () => { localStorage.removeItem(LOCAL_SESSION_KEY); render(); };
    document.getElementById('btn-go-wallet').onclick = () => { customerTab = 'wallet'; render(); };
    return;
  }

  if (sess.status === 'rejected') {
    root.innerHTML = `
      <section class="card" style="max-width:560px;margin:0 auto">
        <h1 class="display-title">Table ${sess.tableNumber} could not be confirmed</h1>
        <p class="muted-text" style="margin-top:8px">Our server marked this table as unoccupied. Please scan the correct table QR code.</p>
        <button id="btn-retry" class="btn btn-primary" style="margin-top:16px">Scan Correct Table</button>
      </section>`;
    document.getElementById('btn-retry').onclick = () => { localStorage.removeItem(LOCAL_SESSION_KEY); render(); };
    return;
  }

  const rates = getEarnRates(cust?.tier || 'Guest');
  const spentInCart = cart.reduce((s, e) => s + (e.redeemedWithPoints ? e.item.pointsCost * e.qty : 0), 0);
  const availPts = (cust?.points || 0) - spentInCart;
  const cashTotal = cart.reduce((s, e) => s + (e.redeemedWithPoints ? 0 : e.item.price * e.qty), 0);
  const ptsEarn = Math.round(cashTotal * rates.ptsPerTnd);
  const itemsToShow = categoryFilter === 'All' ? MENU_ITEMS : MENU_ITEMS.filter((m) => m.category === categoryFilter);
  const myOrders = store.orders.filter((o) => o.sessionId === sess.id);

  root.innerHTML = `
    <div class="row-between" style="border-bottom:1px solid var(--border);padding-bottom:16px;margin-bottom:24px">
      <div>
        <p class="kicker">Verified Seated at Table ${String(sess.tableNumber).padStart(2, '0')}</p>
        <h1 class="display-title" style="font-size:30px">Order for Table ${String(sess.tableNumber).padStart(2, '0')}</h1>
      </div>
      <div class="row-between">
        <div style="text-align:right">
          <div class="muted-text" style="font-size:12px">Wallet &middot; ${cust?.name}</div>
          <div class="mono" style="font-size:18px;font-weight:700">${cust?.points || 0} pts</div>
        </div>
        <button id="go-wallet-top" class="btn btn-outline btn-sm">Wallet Pass</button>
        <button id="leave-table" class="btn btn-ghost btn-sm">Leave Table</button>
      </div>
    </div>

    <div class="grid-menu">
      <div>
        <div class="row-between" style="margin-bottom:16px">
          <div class="tabs">
            ${['All', 'Drinks', 'Kitchen', 'Patisserie'].map((c) => `<button class="tab-btn ${categoryFilter === c ? 'active' : ''}" data-cat="${c}">${c}</button>`).join('')}
          </div>
          <span class="muted-text mono" style="font-size:12px">Earn ${rates.ptsPerTnd} pts / TND &middot; ${cust?.tier} tier</span>
        </div>
        <div class="grid-2">
          ${itemsToShow.map((item) => `
            <article class="card">
              <div class="row-between">
                <span class="muted-text" style="font-size:12px">${item.category}</span>
                <span class="mono muted-text" style="font-size:12px">${item.pointsCost} pts free</span>
              </div>
              <h3 style="margin-top:6px;font-size:17px">${item.name}</h3>
              <p class="muted-text" style="margin-top:4px;font-size:13px">${item.desc}</p>
              <div class="divider-top row-between">
                <span class="mono" style="font-weight:700">${item.price.toFixed(2)} TND</span>
                <div style="display:flex;gap:8px">
                  <button class="btn btn-primary btn-sm" data-add="${item.id}">Add</button>
                  <button class="btn btn-outline btn-sm" data-free="${item.id}" ${availPts < item.pointsCost ? 'disabled' : ''}>Redeem Free</button>
                </div>
              </div>
            </article>
          `).join('')}
        </div>
      </div>

      <aside>
        <div class="card">
          <div class="row-between" style="border-bottom:1px solid var(--border);padding-bottom:12px">
            <h2 class="display-title" style="font-size:18px">Table Tray</h2>
            <span class="mono muted-text" style="font-size:12px">${cart.reduce((s, e) => s + e.qty, 0)} items</span>
          </div>
          ${cart.length === 0 ? `<p class="muted-text" style="padding:20px 0;text-align:center">Add menu items or redeem a free drink.</p>` : `
            <div>
              ${cart.map((e, idx) => `
                <div class="list-row">
                  <div>
                    <div style="font-weight:600;font-size:13px">${e.item.name}</div>
                    <div class="mono muted-text" style="font-size:12px">${e.redeemedWithPoints ? `FREE (-${e.item.pointsCost * e.qty} pts)` : `${(e.item.price * e.qty).toFixed(2)} TND`}</div>
                  </div>
                  <div style="display:flex;gap:6px;align-items:center">
                    <button class="btn btn-outline btn-sm" data-qty="${idx}:-1">-</button>
                    <span class="mono">${e.qty}</span>
                    <button class="btn btn-outline btn-sm" data-qty="${idx}:1">+</button>
                  </div>
                </div>
              `).join('')}
              <div class="divider-top">
                <div class="row-between"><span>Total Due</span><span class="mono" style="font-weight:700">${cashTotal.toFixed(2)} TND</span></div>
                ${ptsEarn > 0 ? `<div class="row-between text-green" style="font-size:13px"><span>Points Earned</span><span class="mono">+${ptsEarn} pts</span></div>` : ''}
                ${spentInCart > 0 ? `<div class="row-between muted-text" style="font-size:13px"><span>Points Spent</span><span class="mono">-${spentInCart} pts</span></div>` : ''}
                <button id="send-order-btn" class="btn btn-primary btn-full" style="margin-top:14px">Send Order to Kitchen</button>
              </div>
            </div>
          `}
        </div>

        ${myOrders.length > 0 ? `
          <div class="card" style="margin-top:16px">
            <h3 class="display-title" style="font-size:17px;margin-bottom:8px">Active Table Orders</h3>
            ${myOrders.map((o) => `
              <div class="list-row">
                <div style="font-size:13px">${o.items.map((it) => `${it.qty}x ${it.name}${it.free ? ' (FREE)' : ''}`).join(', ')}</div>
                <span class="mono" style="font-size:12px;font-weight:700;text-transform:capitalize">${o.status}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </aside>
    </div>`;

  document.getElementById('go-wallet-top').onclick = () => { customerTab = 'wallet'; render(); };
  document.getElementById('leave-table').onclick = () => { localStorage.removeItem(LOCAL_SESSION_KEY); cart = []; render(); };
  document.querySelectorAll('[data-cat]').forEach((b) => { b.onclick = () => { categoryFilter = b.dataset.cat; render(); }; });
  document.querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => addCartItem(b.dataset.add, false); });
  document.querySelectorAll('[data-free]').forEach((b) => { b.onclick = () => addCartItem(b.dataset.free, true); });
  document.querySelectorAll('[data-qty]').forEach((b) => {
    b.onclick = () => {
      const [idx, delta] = b.dataset.qty.split(':').map(Number);
      cart[idx].qty += delta;
      if (cart[idx].qty <= 0) cart.splice(idx, 1);
      render();
    };
  });

  const sendBtn = document.getElementById('send-order-btn');
  if (sendBtn) {
    sendBtn.onclick = () => {
      if (!cust || cart.length === 0) return;
      if (spentInCart > cust.points) return alert('Not enough points.');
      cust.points -= spentInCart;
      if (spentInCart > 0) {
        cust.history.unshift({ id: uid('h'), type: 'redeemed', points: -spentInCart, description: `Table #${sess.tableNumber} Free Reward`, createdAt: new Date().toISOString() });
      }
      if (ptsEarn > 0) {
        cust.points += ptsEarn;
        cust.lifetimePoints += ptsEarn;
        cust.tier = computeTier(cust.visitsCount, cust.lifetimePoints);
        cust.history.unshift({ id: uid('h'), type: 'earned', points: ptsEarn, description: `Table #${sess.tableNumber} Order (${cashTotal.toFixed(2)} TND · ${cust.tier})`, createdAt: new Date().toISOString() });
      }
      cust.lastVisitAt = new Date().toISOString();
      store.orders.unshift({
        id: uid('ord'),
        sessionId: sess.id,
        tableNumber: sess.tableNumber,
        customerName: cust.name,
        items: cart.map((e) => ({ name: e.item.name, qty: e.qty, price: e.redeemedWithPoints ? 0 : e.item.price, free: e.redeemedWithPoints })),
        status: 'placed',
        createdAt: new Date().toISOString()
      });
      cart = [];
      saveStore(store);
      render();
    };
  }
}

function addCartItem(itemId, redeemedWithPoints) {
  const item = MENU_ITEMS.find((m) => m.id === itemId);
  if (!item) return;
  const existing = cart.find((e) => e.item.id === itemId && e.redeemedWithPoints === redeemedWithPoints);
  if (existing) existing.qty += 1;
  else cart.push({ item, qty: 1, redeemedWithPoints });
  render();
}

// ============ WALLET VIEW ============
function renderWalletView(root) {
  const cust = getActiveCustomer();
  const sess = getActiveSession();

  if (!cust) {
    root.innerHTML = `<div class="card" style="max-width:520px;margin:0 auto;text-align:center"><h1 class="display-title">My Wallet Pass</h1><p class="muted-text" style="margin-top:8px">Check in at a table first to open your personal Wallet Pass.</p><button id="back-checkin" class="btn btn-primary" style="margin-top:16px">Go to Table Check-In</button></div>`;
    document.getElementById('back-checkin').onclick = () => { customerTab = 'guest'; render(); };
    return;
  }

  const myNotifs = store.notifications.filter((n) => n.customerId === cust.id);
  const stampProg = cust.visitsCount % 5;
  const rewards = MENU_ITEMS.filter((m) => m.category === 'Drinks' || m.category === 'Patisserie');

  root.innerHTML = `
    <div class="row-between" style="border-bottom:1px solid var(--border);padding-bottom:16px;margin-bottom:24px">
      <div>
        <p class="kicker">Digital Loyalty Pass &middot; ${cust.name}</p>
        <h1 class="display-title" style="font-size:30px">My Wallet Pass</h1>
      </div>
      <button id="enable-alerts-btn" class="btn btn-outline btn-sm">Enable Browser Alerts</button>
    </div>

    <div class="grid-wallet">
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="wallet-pass">
          <div class="row-between" style="border-bottom:1px solid rgba(255,255,255,.15);padding-bottom:16px">
            <div>
              <div style="font-size:12px;opacity:.75">Order Now &middot; ${cust.tier} Member</div>
              <h2 class="display-title" style="font-size:24px;margin-top:4px">${cust.name}</h2>
              <div class="mono" style="font-size:12px;opacity:.75">${cust.phone} &middot; ${cust.passCode}</div>
            </div>
            <div style="text-align:right">
              <div style="font-size:12px;opacity:.75">Balance</div>
              <div class="mono" style="font-size:32px;font-weight:700">${cust.points}</div>
              <div style="font-size:11px;opacity:.75">points</div>
            </div>
          </div>
          <div style="margin-top:16px">
            <div class="row-between" style="font-size:12px;opacity:.8">
              <span>Visit Stamp Card</span>
              <span class="mono">${cust.visitsCount} visits &middot; ${daysSince(cust.lastVisitAt)}d ago</span>
            </div>
            <div class="stamps-grid">
              ${[0, 1, 2, 3, 4].map((s) => `<div class="stamp-box ${s < stampProg || (stampProg === 0 && cust.visitsCount > 0 && s === 4) ? 'filled' : ''}">${s + 1}</div>`).join('')}
            </div>
            <p style="font-size:12px;opacity:.8;margin:12px 0 0">
              ${cust.tier === 'Reserve' ? 'Reserve Rate: +20 pts/visit · 3 pts / TND' : cust.tier === 'Regular' ? 'Regular Rate: +15 pts/visit · 2.5 pts / TND' : 'Guest Rate: +10 pts/visit · 2 pts / TND'}
            </p>
          </div>
          <div class="wallet-qr-box">
            <div>
              <div style="font-size:12px;color:var(--muted);font-weight:600">Wallet Pass QR</div>
              <div class="mono" style="font-weight:700">${cust.passCode}</div>
            </div>
            <div id="wallet-qr-target"></div>
          </div>
        </div>

        <div class="card">
          <h3 class="display-title" style="font-size:18px;margin-bottom:8px">Claimed Free Vouchers</h3>
          ${cust.vouchers.length === 0 ? `<p class="muted-text">Redeem a free drink to get a voucher or send it to your table.</p>` : cust.vouchers.map((v) => `
            <div class="list-row"><span>Free ${v.itemName} (<span class="mono">${v.code}</span>)</span><span class="text-green" style="font-size:12px;font-weight:700">Ready</span></div>
          `).join('')}
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="card">
          <h3 class="display-title" style="font-size:18px;margin-bottom:8px">Wallet Notifications</h3>
          ${myNotifs.length === 0 ? `<p class="muted-text">No reminders right now.</p>` : myNotifs.map((n) => `
            <div class="list-row">
              <div><strong>${n.title}</strong><div class="muted-text">${n.message}</div></div>
              <button class="btn btn-primary btn-sm" data-visit-now="1">Visit Today</button>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <h3 class="display-title" style="font-size:18px;margin-bottom:12px">Redeem Points for Free Drinks &amp; Treats</h3>
          <div class="grid-2">
            ${rewards.map((item) => `
              <div class="notice-box row-between">
                <div>
                  <div style="font-weight:600;font-size:13px">Free ${item.name}</div>
                  <div class="mono muted-text" style="font-size:12px">${item.pointsCost} pts</div>
                </div>
                <button class="btn btn-primary btn-sm" data-redeem="${item.id}" ${cust.points < item.pointsCost ? 'disabled' : ''}>Redeem</button>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <h3 class="display-title" style="font-size:18px;margin-bottom:8px">Points Activity</h3>
          ${cust.history.slice(0, 6).map((h) => `
            <div class="list-row">
              <span>${h.description}</span>
              <span class="mono" style="font-weight:700">${h.points > 0 ? `+${h.points}` : h.points} pts</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>`;

  if (window.QRCode) {
    new QRCode(document.getElementById('wallet-qr-target'), { text: `ORDER-NOW-PASS:${cust.passCode}`, width: 72, height: 72 });
  }
  document.getElementById('enable-alerts-btn').onclick = () => {
    if ('Notification' in window) Notification.requestPermission();
  };
  document.querySelectorAll('[data-visit-now]').forEach((b) => { b.onclick = () => { customerTab = 'guest'; render(); }; });
  document.querySelectorAll('[data-redeem]').forEach((b) => {
    b.onclick = () => {
      const item = MENU_ITEMS.find((m) => m.id === b.dataset.redeem);
      if (!item || cust.points < item.pointsCost) return;
      cust.points -= item.pointsCost;
      if (sess && sess.status === 'verified') {
        store.orders.unshift({
          id: uid('ord'),
          sessionId: sess.id,
          tableNumber: sess.tableNumber,
          customerName: cust.name,
          items: [{ name: item.name, qty: 1, price: 0, free: true }],
          status: 'placed',
          createdAt: new Date().toISOString()
        });
        cust.history.unshift({ id: uid('h'), type: 'redeemed', points: -item.pointsCost, description: `Sent Free ${item.name} to Table #${sess.tableNumber}`, createdAt: new Date().toISOString() });
      } else {
        cust.vouchers.unshift({ id: uid('v'), code: `FREE-${Math.random().toString(36).slice(2, 6).toUpperCase()}`, itemName: item.name });
        cust.history.unshift({ id: uid('h'), type: 'redeemed', points: -item.pointsCost, description: `Voucher · Free ${item.name}`, createdAt: new Date().toISOString() });
      }
      saveStore(store);
      render();
    };
  });
}

// ============ STAFF VIEW ============
function renderStaffView(root) {
  const pending = store.sessions.filter((s) => s.status === 'pending_verification');
  const verified = store.sessions.filter((s) => s.status === 'verified');
  const dueCount = store.customers.filter((c) => daysSince(c.lastVisitAt) >= 4).length;

  let body = '';
  if (staffTab === 'floor') {
    body = `
      <div class="card" style="margin-bottom:24px">
        <div class="row-between" style="border-bottom:1px solid var(--border);padding-bottom:12px">
          <h2 class="display-title" style="font-size:20px">Pending Table Presence Confirmations</h2>
          <span class="mono muted-text">${pending.length} waiting</span>
        </div>
        ${pending.length === 0 ? `<p class="muted-text" style="padding:16px 0">No pending QR check-ins.</p>` : pending.map((s) => `
          <div class="list-row">
            <div>
              <strong>Table #${String(s.tableNumber).padStart(2, '0')} — ${s.customerName}</strong>
              <div class="mono muted-text" style="font-size:12px">${s.customerPhone} &middot; ${s.partySize} guests</div>
            </div>
            <div style="display:flex;gap:8px">
              <button class="btn btn-outline btn-sm" data-reject="${s.id}">Not at Table</button>
              <button class="btn btn-primary btn-sm" data-verify="${s.id}">Confirm Guest at Table</button>
            </div>
          </div>
        `).join('')}
      </div>

      <div class="grid-2">
        <div class="card">
          <h2 class="display-title" style="font-size:18px;margin-bottom:12px">Floor Tables (01–10)</h2>
          <div class="grid-2" style="gap:10px">
            ${TABLES.map((t) => {
              const v = verified.find((s) => s.tableNumber === t.number);
              return `
                <div class="notice-box">
                  <div class="row-between"><strong class="mono">${t.label}</strong><span class="${v ? 'text-green' : 'muted-text'}" style="font-size:12px;font-weight:700">${v ? 'Verified' : 'Open'}</span></div>
                  <div class="muted-text" style="font-size:12px;margin-top:4px">${v ? v.customerName : t.zone}</div>
                  ${v ? `<button class="btn btn-ghost btn-sm" style="padding:2px 0;margin-top:4px" data-close-table="${v.id}">Close Table</button>` : ''}
                </div>`;
            }).join('')}
          </div>
        </div>

        <div class="card">
          <h2 class="display-title" style="font-size:18px;margin-bottom:12px">Kitchen &amp; Bar Orders</h2>
          ${store.orders.length === 0 ? `<p class="muted-text">No active orders yet.</p>` : store.orders.map((o) => `
            <div class="list-row">
              <div>
                <div class="mono" style="font-size:12px;font-weight:700">Table #${String(o.tableNumber).padStart(2, '0')} &middot; ${o.customerName}</div>
                <div style="font-size:13px">${o.items.map((it) => `${it.qty}x ${it.name}${it.free ? ' (FREE)' : ''}`).join(', ')}</div>
              </div>
              ${o.status === 'placed' ? `<button class="btn btn-outline btn-sm" data-ord="${o.id}:preparing">Start Preparing</button>` : o.status === 'preparing' ? `<button class="btn btn-primary btn-sm" data-ord="${o.id}:served">Mark Served</button>` : `<span class="text-green" style="font-size:12px;font-weight:700">Served</span>`}
            </div>
          `).join('')}
        </div>
      </div>`;
  } else if (staffTab === 'retention') {
    body = `
      <div class="card">
        <div class="row-between" style="border-bottom:1px solid var(--border);padding-bottom:16px">
          <div style="flex:1;min-width:240px">
            <h2 class="display-title" style="font-size:20px">4-Day Return Notifications</h2>
            <input id="ret-msg" type="text" value="Would you like to visit us today?" style="margin-top:10px" />
          </div>
          <button id="auto-check-btn" class="btn btn-primary">Run 4-Day Auto-Check (${dueCount} due)</button>
        </div>
        <table class="data-table">
          <thead><tr><th>Guest</th><th>Points</th><th>Days Away</th><th style="text-align:right">Actions</th></tr></thead>
          <tbody>
            ${store.customers.map((c) => {
              const d = daysSince(c.lastVisitAt);
              return `
                <tr>
                  <td><strong>${c.name}</strong><div class="mono muted-text" style="font-size:12px">${c.phone}</div></td>
                  <td class="mono">${c.points} pts</td>
                  <td class="mono">${d} days ${d >= 4 ? '&middot; Due' : ''}</td>
                  <td style="text-align:right">
                    <button class="btn btn-outline btn-sm" data-sim4d="${c.id}">Simulate +4d</button>
                    <button class="btn btn-primary btn-sm" data-send-notif="${c.id}">Send Alert</button>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  } else {
    body = `
      <div class="grid-qrs">
        ${TABLES.map((t) => `
          <div class="card" style="text-align:center;padding:16px">
            <strong class="mono">${t.label}</strong>
            <div class="muted-text" style="font-size:12px">${t.zone} &middot; ${t.seats} seats</div>
            <div class="qr-box" id="qr-table-${t.number}"></div>
            <button class="btn btn-primary btn-sm btn-full" data-test-scan="${t.number}">Test Scan</button>
          </div>
        `).join('')}
      </div>`;
  }

  root.innerHTML = `
    <div style="margin-bottom:24px">
      <p class="kicker">Restaurant Staff Console &middot; Cashier &amp; Floor Sync</p>
      <h1 class="display-title" style="font-size:30px">Server Desk &amp; Retention</h1>
    </div>
    ${body}`;

  if (staffTab === 'floor') {
    document.querySelectorAll('[data-verify]').forEach((b) => {
      b.onclick = () => {
        const sess = store.sessions.find((s) => s.id === b.dataset.verify);
        if (!sess) return;
        sess.status = 'verified';
        const cust = store.customers.find((c) => c.id === sess.customerId);
        if (cust) {
          cust.visitsCount += 1;
          const rates = getEarnRates(cust.tier);
          cust.points += rates.visitBonus;
          cust.lifetimePoints += rates.visitBonus;
          cust.lastVisitAt = new Date().toISOString();
          cust.tier = computeTier(cust.visitsCount, cust.lifetimePoints);
          cust.history.unshift({ id: uid('h'), type: 'earned', points: rates.visitBonus, description: `Table #${sess.tableNumber} Verified Visit (#${cust.visitsCount})`, createdAt: new Date().toISOString() });
        }
        saveStore(store);
        render();
      };
    });
    document.querySelectorAll('[data-reject]').forEach((b) => {
      b.onclick = () => {
        const sess = store.sessions.find((s) => s.id === b.dataset.reject);
        if (sess) { sess.status = 'rejected'; saveStore(store); render(); }
      };
    });
    document.querySelectorAll('[data-close-table]').forEach((b) => {
      b.onclick = () => {
        const sess = store.sessions.find((s) => s.id === b.dataset.closeTable);
        if (sess) { sess.status = 'closed'; saveStore(store); render(); }
      };
    });
    document.querySelectorAll('[data-ord]').forEach((b) => {
      b.onclick = () => {
        const [id, st] = b.dataset.ord.split(':');
        const ord = store.orders.find((o) => o.id === id);
        if (ord) { ord.status = st; saveStore(store); render(); }
      };
    });
  } else if (staffTab === 'retention') {
    const msgInput = document.getElementById('ret-msg');
    document.getElementById('auto-check-btn').onclick = () => {
      const msg = msgInput.value.trim() || 'Would you like to visit us today?';
      const due = store.customers.filter((c) => daysSince(c.lastVisitAt) >= 4);
      for (const c of due) {
        store.notifications.unshift({ id: uid('n'), customerId: c.id, title: 'Order Now misses you', message: `${msg} (${c.points} pts ready)`, sentAt: new Date().toISOString() });
        c.lastNotifiedAt = new Date().toISOString();
      }
      saveStore(store);
      render();
    };
    document.querySelectorAll('[data-sim4d]').forEach((b) => {
      b.onclick = () => {
        const c = store.customers.find((x) => x.id === b.dataset.sim4d);
        if (c) { c.lastVisitAt = daysAgoIso(4); saveStore(store); render(); }
      };
    });
    document.querySelectorAll('[data-send-notif]').forEach((b) => {
      b.onclick = () => {
        const msg = msgInput.value.trim() || 'Would you like to visit us today?';
        const c = store.customers.find((x) => x.id === b.dataset.sendNotif);
        if (c) {
          store.notifications.unshift({ id: uid('n'), customerId: c.id, title: 'Order Now misses you', message: msg, sentAt: new Date().toISOString() });
          saveStore(store);
          render();
        }
      };
    });
  } else if (staffTab === 'qrs') {
    TABLES.forEach((t) => {
      const el = document.getElementById(`qr-table-${t.number}`);
      if (el && window.QRCode) {
        new QRCode(el, { text: `${location.origin}${location.pathname}?table=${t.number}`, width: 112, height: 112 });
      }
    });
    document.querySelectorAll('[data-test-scan]').forEach((b) => {
      b.onclick = () => selectTableFromQr(Number(b.dataset.testScan));
    });
  }
}

function selectTableFromQr(num) {
  isStaffMode = false;
  localStorage.removeItem(LOCAL_STAFF_KEY);
  localStorage.removeItem(LOCAL_SESSION_KEY);
  scannedTable = num;
  customerTab = 'guest';
  document.getElementById('qr-modal').classList.add('hidden');
  render();
}

function openQrModal() {
  const modal = document.getElementById('qr-modal');
  const grid = document.getElementById('qr-quick-grid');
  grid.innerHTML = TABLES.slice(0, 6).map((t) => `
    <button type="button" class="btn btn-outline" data-pick-table="${t.number}">${t.label} &middot; ${t.zone}</button>
  `).join('');
  grid.querySelectorAll('[data-pick-table]').forEach((b) => {
    b.onclick = () => selectTableFromQr(Number(b.dataset.pickTable));
  });
  modal.classList.remove('hidden');
}

// ============ RENDER / INIT ============
function render() {
  renderHeader();
  const root = document.getElementById('app-root');
  if (isStaffMode) renderStaffView(root);
  else if (customerTab === 'wallet') renderWalletView(root);
  else renderGuestView(root);
}

setTimeout(() => {
  const splash = document.getElementById('splash-screen');
  if (splash) splash.classList.add('fade-out');
}, 1800);

document.getElementById('close-qr-modal').onclick = () => document.getElementById('qr-modal').classList.add('hidden');
document.getElementById('banner-close-btn').onclick = () => document.getElementById('live-banner-wrap').classList.add('hidden');
document.getElementById('banner-action-btn').onclick = () => {
  customerTab = 'wallet';
  document.getElementById('live-banner-wrap').classList.add('hidden');
  render();
};
document.getElementById('brand-link').onclick = (e) => {
  e.preventDefault();
  if (isStaffMode) staffTab = 'floor';
  else customerTab = 'guest';
  render();
};
 
render();