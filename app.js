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


















(() => {
  const STORE_KEY = 'order_now_standalone_store_v3';
  const SESSION_KEY = 'order_now_active_session_id';
  const CUSTOMER_KEY = 'order_now_active_customer_id';
  const STAFF_KEY = 'order_now_staff_mode';
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('order_now_sync') : null;

  const DEFAULT_MENU_ITEMS = [
    {
      id: 'citrus-mint-spritz',
      name: 'Citrus & Mint Spritz',
      category: 'Drinks',
      description: 'Fresh blood orange, pressed lime, garden mint, and sparkling spring water.',
      price: 12.0,
      pointsCost: 210,
      pointsReward: 24,
      image: './images/drink_mint_citrus.jpg',
      walletEligible: true,
    },
    {
      id: 'artisanal-flat-white',
      name: 'Artisanal Flat White',
      category: 'Drinks',
      description: 'Double-origin espresso pulled over velvety steamed micro-foam.',
      price: 8.5,
      pointsCost: 150,
      pointsReward: 17,
      image: './images/drink_espresso_latte.jpg',
      walletEligible: true,
    },
    {
      id: 'pine-nut-mint-tea',
      name: 'Pine Nut Mint Tea',
      category: 'Drinks',
      description: 'Steeped green tea leaves with crushed fresh spearmint and toasted pine nuts.',
      price: 7.0,
      pointsCost: 120,
      pointsReward: 14,
      image: './images/drink_mint_citrus.jpg',
      walletEligible: true,
    },
    {
      id: 'botanical-cold-brew',
      name: 'Botanical Cold Brew Tonic',
      category: 'Drinks',
      description: 'Slow-steeped Ethiopian roast over chilled tonic and rosemary zest.',
      price: 11.0,
      pointsCost: 190,
      pointsReward: 22,
      image: './images/drink_espresso_latte.jpg',
      walletEligible: true,
    },
    {
      id: 'zaatar-labneh-flatbread',
      name: 'Wood-Fired Labneh Flatbread',
      category: 'Kitchen',
      description: '48-hour sourdough crust, whipped labneh, roasted cherry tomatoes, and wild zaatar.',
      price: 22.0,
      pointsCost: 420,
      pointsReward: 44,
      image: './images/dish_mezze_flatbread.jpg',
      walletEligible: false,
    },
    {
      id: 'heirloom-tartine',
      name: 'Heirloom Tomato & Olive Tartine',
      category: 'Kitchen',
      description: 'Charred country loaf, cold-pressed olive oil, sea salt flakes, and basil.',
      price: 18.0,
      pointsCost: 340,
      pointsReward: 36,
      image: './images/dish_mezze_flatbread.jpg',
      walletEligible: false,
    },
    {
      id: 'pistachio-orange-tart',
      name: 'Pistachio & Orange Blossom Tart',
      category: 'Patisserie',
      description: 'Crisp laminated pastry filled with roasted pistachio cream and orange blossom.',
      price: 14.5,
      pointsCost: 260,
      pointsReward: 29,
      image: './images/dessert_pistachio_tart.jpg',
      walletEligible: true,
    },
    {
      id: 'almond-brioche',
      name: 'Toasted Almond Brioche',
      category: 'Patisserie',
      description: 'Warm butter brioche layered with frangipane and crushed green pistachios.',
      price: 9.5,
      pointsCost: 170,
      pointsReward: 19,
      image: './images/dessert_pistachio_tart.jpg',
      walletEligible: true,
    },
  ];

  const TABLES = [
    { number: 1, label: 'Table 01', seats: 2, zone: 'Window' },
    { number: 2, label: 'Table 02', seats: 2, zone: 'Window' },
    { number: 3, label: 'Table 03', seats: 4, zone: 'Main Hall' },
    { number: 4, label: 'Table 04', seats: 4, zone: 'Main Hall' },
    { number: 5, label: 'Table 05', seats: 4, zone: 'Main Hall' },
    { number: 6, label: 'Table 06', seats: 6, zone: 'Courtyard' },
    { number: 7, label: 'Table 07', seats: 4, zone: 'Courtyard' },
    { number: 8, label: 'Table 08', seats: 2, zone: 'Espresso Bar' },
    { number: 9, label: 'Table 09', seats: 2, zone: 'Espresso Bar' },
    { number: 10, label: 'Table 10', seats: 6, zone: 'Terrace' },
  ];

  function daysAgoIso(days) {
    return new Date(Date.now() - days * 86400000).toISOString();
  }

  function makeId(prefix) {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
  }

  function isSafeImageSource(value) {
    const trimmed = String(value || '').trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('./images/') || trimmed.startsWith('/')) return true;
    if (/^https?:\/\/\S+$/i.test(trimmed)) return true;
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return true;
    return false;
  }

  function computeTier(visitsCount, lifetimePoints) {
    if (visitsCount >= 7 && lifetimePoints >= 400) return 'Reserve';
    if (visitsCount >= 3 && lifetimePoints >= 150) return 'Regular';
    return 'Guest';
  }

  function getEarnRates(tier) {
    if (tier === 'Reserve') return { visitBonus: 20, ptsPerTnd: 3 };
    if (tier === 'Regular') return { visitBonus: 15, ptsPerTnd: 2.5 };
    return { visitBonus: 10, ptsPerTnd: 2 };
  }

  function createDefaultStore() {
    return {
      menuItems: DEFAULT_MENU_ITEMS.map((m) => ({ ...m })),
      customers: [
        {
          id: 'cust_ines',
          passCode: 'ON-4821',
          name: 'Ines Ben Ali',
          phone: '58367465',
          points: 165,
          lifetimePoints: 285,
          visitsCount: 4,
          lastVisitAt: daysAgoIso(5),
          lastNotifiedAt: null,
          tier: 'Regular',
          history: [
            {
              id: 'hist_1',
              type: 'earned',
              points: 15,
              description: 'Verified visit at Table 04',
              createdAt: daysAgoIso(5),
            },
            {
              id: 'hist_2',
              type: 'earned',
              points: 65,
              description: 'Lunch & coffee order (26.00 TND)',
              createdAt: daysAgoIso(5),
            },
          ],
          vouchers: [],
        },
        {
          id: 'cust_karim',
          passCode: 'ON-9104',
          name: 'Karim Mansouri',
          phone: '22914032',
          points: 245,
          lifetimePoints: 490,
          visitsCount: 7,
          lastVisitAt: daysAgoIso(4),
          lastNotifiedAt: null,
          tier: 'Reserve',
          history: [
            {
              id: 'hist_3',
              type: 'earned',
              points: 20,
              description: 'Verified visit at Table 02',
              createdAt: daysAgoIso(4),
            },
          ],
          vouchers: [],
        },
      ],
      sessions: [],
      orders: [],
      notifications: [],
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) {
        const seeded = createDefaultStore();
        localStorage.setItem(STORE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.menuItems)) {
        parsed.menuItems = DEFAULT_MENU_ITEMS.map((m) => ({ ...m }));
      }
      return parsed;
    } catch {
      return createDefaultStore();
    }
  }

  function saveStore(nextStore, broadcastEvent) {
    localStorage.setItem(STORE_KEY, JSON.stringify(nextStore));
    if (channel) {
      channel.postMessage({ type: 'sync', event: broadcastEvent || null });
    }
  }

  const urlParams = new URLSearchParams(window.location.search);
  const initialTable = Number(urlParams.get('table'));

  const ui = {
    store: loadStore(),
    isStaffMode: localStorage.getItem(STAFF_KEY) === 'true',
    menuEditorUnlocked: false,
    menuEditorError: null,
    menuEditorNotice: null,
    showNewMenuForm: false,
    customerTab: urlParams.get('view') === 'wallet' ? 'wallet' : urlParams.get('view') === 'order' ? 'order' : 'guest',
    staffTab: 'floor',
    scannedTableNumber: Number.isInteger(initialTable) && initialTable >= 1 && initialTable <= 10 ? initialTable : 4,
    activeSessionId: localStorage.getItem(SESSION_KEY),
    activeCustomerId: localStorage.getItem(CUSTOMER_KEY),
    categoryFilter: 'All',
    cart: [],
    addedNotice: null,
    orderFeedback: null,
    retentionFeedback: null,
    customRetentionMsg: 'Would you like to visit us today?',
    banner: null,
    formState: {
      name: '',
      phone: '',
      partySize: 2,
      error: null,
    },
  };

  if (channel) {
    channel.onmessage = (evt) => {
      ui.store = loadStore();
      const ev = evt.data && evt.data.event;
      if (ev && ev.type === 'session:verified' && !ui.isStaffMode && ev.sessionId === ui.activeSessionId) {
        ui.banner = {
          title: `Table ${String(ev.tableNumber).padStart(2, '0')} Verified`,
          body: 'Your server confirmed your table. The menu is unlocked and visit points were added.',
        };
      }
      render();
    };
  }

  window.addEventListener('storage', (e) => {
    if (e.key === STORE_KEY) {
      ui.store = loadStore();
      render();
    }
  });

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function padTable(num) {
    return String(num).padStart(2, '0');
  }

  function daysAway(iso) {
    return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
  }

  function getActiveSession() {
    if (!ui.activeSessionId) return null;
    return ui.store.sessions.find((s) => s.id === ui.activeSessionId) || null;
  }

  function getActiveCustomer() {
    const sess = getActiveSession();
    if (sess) {
      return ui.store.customers.find((c) => c.id === sess.customerId) || null;
    }
    if (ui.activeCustomerId) {
      return ui.store.customers.find((c) => c.id === ui.activeCustomerId) || null;
    }
    return null;
  }

  function isStaffCredentials(name, phone) {
    return name.trim().toLowerCase() === 'admin' && /^0{2,}$/.test(phone.replace(/\s+/g, ''));
  }

  function renderQrInto(el, text, size) {
    if (!el) return;
    el.innerHTML = '';
    if (typeof window.QRCode === 'function') {
      new window.QRCode(el, {
        text,
        width: size,
        height: size,
        colorDark: '#132B1D',
        colorLight: '#FFFFFF',
      });
    } else {
      el.textContent = text;
      el.style.fontFamily = 'var(--font-mono)';
      el.style.fontSize = '11px';
    }
  }

  function renderHeader() {
    const desktopNav = document.getElementById('desktop-nav');
    const mobileNav = document.getElementById('mobile-nav');
    const primaryBtn = document.getElementById('header-primary-btn');
    const sess = getActiveSession();
    const cust = getActiveCustomer();
    const isVerified = sess && sess.status === 'verified';
    const totalCart = ui.cart.reduce((s, e) => s + e.quantity, 0);
    const menuLabel = isVerified ? 'Table Menu' : 'Table Check-In';
    const orderLabel = totalCart > 0 ? `My Order (${totalCart})` : 'My Order';

    if (ui.isStaffMode) {
      const items = [
        { id: 'floor', label: 'Check-ins & Orders' },
        { id: 'retention', label: '4-Day Retention' },
        { id: 'qrs', label: 'Table QRs' },
        { id: 'menu', label: 'Edit the Menu' },
      ];
      desktopNav.innerHTML = items
        .map(
          (t) =>
            `<button type="button" class="nav-tab ${ui.staffTab === t.id ? 'active' : ''}" data-staff-tab="${t.id}">${t.label}</button>`
        )
        .join('');
      mobileNav.innerHTML = items
        .map(
          (t) =>
            `<button type="button" class="mobile-tab ${ui.staffTab === t.id ? 'active' : ''}" data-staff-tab="${t.id}">${t.label}</button>`
        )
        .join('');
      primaryBtn.textContent = 'Exit Staff Desk';
    } else {
      const items = [{ id: 'guest', label: menuLabel }];
      if (isVerified) items.push({ id: 'order', label: orderLabel });
      if (cust) items.push({ id: 'wallet', label: 'Wallet Pass' });

      desktopNav.innerHTML = items
        .map(
          (t) =>
            `<button type="button" class="nav-tab ${ui.customerTab === t.id ? 'active' : ''}" data-customer-tab="${t.id}">${t.label}</button>`
        )
        .join('');
      mobileNav.innerHTML = items
        .map(
          (t) =>
            `<button type="button" class="mobile-tab ${ui.customerTab === t.id ? 'active' : ''}" data-customer-tab="${t.id}">${t.label}</button>`
        )
        .join('');
      primaryBtn.textContent = isVerified ? `Table ${padTable(sess.tableNumber)} Active` : 'Scan Table QR';
    }

    document.querySelectorAll('[data-customer-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.customerTab = btn.getAttribute('data-customer-tab');
        render();
      });
    });
    document.querySelectorAll('[data-staff-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.staffTab = btn.getAttribute('data-staff-tab');
        render();
      });
    });

    primaryBtn.onclick = () => {
      if (ui.isStaffMode) {
        ui.isStaffMode = false;
        ui.menuEditorUnlocked = false;
        localStorage.removeItem(STAFF_KEY);
        ui.customerTab = 'guest';
        render();
      } else if (isVerified) {
        ui.customerTab = 'guest';
        render();
      } else {
        openQrModal();
      }
    };
  }

  function renderBanner() {
    const wrap = document.getElementById('live-banner-container');
    if (!ui.banner) {
      wrap.innerHTML = '';
      return;
    }
    wrap.innerHTML = `
      <div class="live-banner">
        <div>
          <p class="meta-label" style="font-weight:600;color:var(--ink)">${esc(ui.banner.title)}</p>
          <p class="muted-copy" style="margin-top:2px">${esc(ui.banner.body)}</p>
        </div>
        <button type="button" id="dismiss-banner-btn" class="icon-btn" aria-label="Dismiss">✕</button>
      </div>
    `;
    document.getElementById('dismiss-banner-btn').onclick = () => {
      ui.banner = null;
      renderBanner();
    };
  }

  function renderCheckInView(root) {
    const staffTyped = isStaffCredentials(ui.formState.name, ui.formState.phone);
    root.innerHTML = `
      <section class="container-narrow">
        <div class="card">
          <p class="meta-label">Table Check-In · Server Presence Verification</p>
          <h1 class="page-title">Scan your table QR and verify with your server</h1>
          <p class="muted-copy">
            Enter your name, phone number, and table number to unlock the menu and your Loyalty Wallet.
          </p>

          <form id="checkin-form" class="form-stack">
            <div id="table-party-grid" class="grid-2 ${staffTyped ? 'dimmed-fields' : ''}">
              <div>
                <label class="field-label" for="table-select">Table Number</label>
                <div class="field-row">
                  <select id="table-select" class="select font-mono" ${staffTyped ? 'disabled' : ''}>
                    ${TABLES.map(
                      (t) =>
                        `<option value="${t.number}" ${t.number === ui.scannedTableNumber ? 'selected' : ''}>${t.label} — ${t.zone} (${t.seats} seats)</option>`
                    ).join('')}
                  </select>
                  <button type="button" id="open-scan-modal-btn" class="btn-outline" ${staffTyped ? 'disabled' : ''}>Scan</button>
                </div>
              </div>
              <div>
                <label class="field-label" for="party-size">Guests at Table</label>
                <select id="party-size" class="select font-mono" ${staffTyped ? 'disabled' : ''}>
                  ${[1, 2, 3, 4, 5, 6]
                    .map(
                      (n) =>
                        `<option value="${n}" ${n === ui.formState.partySize ? 'selected' : ''}>${n} ${n === 1 ? 'Guest' : 'Guests'}</option>`
                    )
                    .join('')}
                </select>
              </div>
            </div>

            <div class="grid-2">
              <div>
                <label class="field-label" for="guest-name">Your Name</label>
                <input id="guest-name" type="text" required class="input" placeholder="Your full name" value="${esc(ui.formState.name)}" />
              </div>
              <div>
                <label class="field-label" for="guest-phone">Phone (Loyalty Wallet)</label>
                <input id="guest-phone" type="tel" required class="input font-mono" placeholder="58367465" value="${esc(ui.formState.phone)}" />
              </div>
            </div>

            ${ui.formState.error ? `<div class="form-error">${esc(ui.formState.error)}</div>` : ''}

            <button type="submit" id="checkin-submit-btn" class="btn-forest">
              ${staffTyped ? 'Enter Server Desk' : `Check In at Table ${padTable(ui.scannedTableNumber)}`}
            </button>
          </form>

          <div class="card-footer-note">
            <span>+10 pts per verified visit</span>
            <span>·</span>
            <span>Earn points on every order</span>
          </div>
        </div>
      </section>
    `;

    const nameInput = document.getElementById('guest-name');
    const phoneInput = document.getElementById('guest-phone');
    const tableSelect = document.getElementById('table-select');
    const partySelect = document.getElementById('party-size');
    const scanBtn = document.getElementById('open-scan-modal-btn');
    const submitBtn = document.getElementById('checkin-submit-btn');
    const tpGrid = document.getElementById('table-party-grid');

    function syncCredentialFields() {
      ui.formState.name = nameInput.value;
      ui.formState.phone = phoneInput.value;
      const staffNow = isStaffCredentials(ui.formState.name, ui.formState.phone);
      tableSelect.disabled = staffNow;
      partySelect.disabled = staffNow;
      scanBtn.disabled = staffNow;
      tpGrid.classList.toggle('dimmed-fields', staffNow);
      submitBtn.textContent = staffNow
        ? 'Enter Server Desk'
        : `Check In at Table ${padTable(ui.scannedTableNumber)}`;
    }

    nameInput.addEventListener('input', syncCredentialFields);
    phoneInput.addEventListener('input', syncCredentialFields);
    tableSelect.addEventListener('change', () => {
      ui.scannedTableNumber = Number(tableSelect.value);
      syncCredentialFields();
    });
    partySelect.addEventListener('change', () => {
      ui.formState.partySize = Number(partySelect.value);
    });
    scanBtn.addEventListener('click', openQrModal);

    document.getElementById('checkin-form').addEventListener('submit', (e) => {
      e.preventDefault();
      ui.formState.error = null;
      const enteredName = nameInput.value.trim();
      const enteredPhone = phoneInput.value.trim();

      if (isStaffCredentials(enteredName, enteredPhone)) {
        ui.isStaffMode = true;
        ui.staffTab = 'floor';
        localStorage.setItem(STAFF_KEY, 'true');
        render();
        return;
      }

      if (!enteredName || enteredPhone.length < 6) {
        ui.formState.error = 'Please enter your full name and a valid phone number.';
        render();
        return;
      }

      const normalizedPhone = enteredPhone.replace(/\s+/g, '');
      let customer = ui.store.customers.find(
        (c) => c.phone.replace(/\s+/g, '') === normalizedPhone
      );
      if (!customer) {
        customer = {
          id: makeId('cust'),
          passCode: `ON-${Math.floor(1000 + Math.random() * 9000)}`,
          name: enteredName,
          phone: normalizedPhone,
          points: 20,
          lifetimePoints: 20,
          visitsCount: 0,
          lastVisitAt: new Date().toISOString(),
          lastNotifiedAt: null,
          tier: 'Guest',
          history: [
            {
              id: makeId('hist'),
              type: 'earned',
              points: 20,
              description: 'Wallet Pass Welcome Gift',
              createdAt: new Date().toISOString(),
            },
          ],
          vouchers: [],
        };
        ui.store.customers.unshift(customer);
      } else {
        customer.name = enteredName;
      }

      const session = {
        id: makeId('sess'),
        tableNumber: ui.scannedTableNumber,
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        partySize: ui.formState.partySize,
        status: 'pending_verification',
        createdAt: new Date().toISOString(),
        verifiedAt: null,
        verifiedBy: null,
      };
      ui.store.sessions.unshift(session);
      ui.activeSessionId = session.id;
      ui.activeCustomerId = customer.id;
      ui.cart = [];
      localStorage.setItem(SESSION_KEY, session.id);
      localStorage.setItem(CUSTOMER_KEY, customer.id);
      saveStore(ui.store, { type: 'session:created' });
      render();
    });
  }

  function renderPendingView(root, sess) {
    root.innerHTML = `
      <section class="container-medium" style="max-width:680px">
        <div class="card">
          <div class="pending-head">
            <div>
              <p class="meta-label" style="color:var(--forest);font-weight:600">Table Lock Active · Server Verification</p>
              <h1 class="page-title">Confirming Table ${padTable(sess.tableNumber)}</h1>
            </div>
            <div class="lock-badge" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
          </div>

          <div class="stat-grid-3">
            <div class="stat-box">
              <p class="meta-label">Table</p>
              <p class="stat-value font-mono" style="color:var(--forest)">#${padTable(sess.tableNumber)}</p>
            </div>
            <div class="stat-box">
              <p class="meta-label">Guest</p>
              <p class="stat-value">${esc(sess.customerName)}</p>
            </div>
            <div class="stat-box">
              <p class="meta-label">Party Size</p>
              <p class="stat-value font-mono">${sess.partySize} ${sess.partySize === 1 ? 'Guest' : 'Guests'}</p>
            </div>
          </div>

          <div class="wait-box">
            <div class="watch-loader">
              <div class="watch-ring"></div>
              <svg class="watch-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </div>
            <p class="wait-en">Please wait until the waiter sees you at Table ${sess.tableNumber}.</p>
            <p class="wait-fr">Veuillez patienter jusqu'à ce que le serveur vous voie à la table n°${sess.tableNumber}.</p>
          </div>

          <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--border);display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <button type="button" id="pending-change-table" class="btn-outline">Change Table</button>
            <button type="button" id="pending-open-wallet" class="btn-forest" style="width:auto">View My Wallet Pass</button>
          </div>
        </div>
      </section>
    `;

    document.getElementById('pending-change-table').onclick = resetSession;
    document.getElementById('pending-open-wallet').onclick = () => {
      ui.customerTab = 'wallet';
      render();
    };
  }

  function renderRejectedView(root, sess) {
    root.innerHTML = `
      <section class="container-medium" style="max-width:640px">
        <div class="card">
          <h1 class="page-title" style="font-size:24px">Table ${sess.tableNumber} could not be confirmed</h1>
          <p class="muted-copy">
            Our floor server marked Table ${sess.tableNumber} as unoccupied. Please check the table number on your stand and scan again.
          </p>
          <button type="button" id="rejected-reset-btn" class="btn-forest" style="width:auto;margin-top:20px">Scan Correct Table</button>
        </div>
      </section>
    `;
    document.getElementById('rejected-reset-btn').onclick = resetSession;
  }

  function renderMenuView(root, sess, cust) {
    const categories = ['All', 'Drinks', 'Kitchen', 'Patisserie'];
    const filtered =
      ui.categoryFilter === 'All'
        ? ui.store.menuItems
        : ui.store.menuItems.filter((m) => m.category === ui.categoryFilter);

    const pointsSpentInCart = ui.cart.reduce(
      (s, e) => s + (e.redeemedWithPoints ? e.item.pointsCost * e.quantity : 0),
      0
    );
    const availablePts = (cust ? cust.points : 0) - pointsSpentInCart;
    const totalCart = ui.cart.reduce((s, e) => s + e.quantity, 0);
    const rates = getEarnRates(cust ? cust.tier : 'Guest');

    root.innerHTML = `
      <section class="container">
        <div class="section-header">
          <div>
            <p class="meta-label" style="color:var(--green);font-weight:600">
              ✓ Verified Seated at Table ${padTable(sess.tableNumber)} · Confirmed by ${esc(sess.verifiedBy || 'Floor Server')}
            </p>
            <h1 class="page-title">Table ${padTable(sess.tableNumber)} Menu</h1>
          </div>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
            <div style="text-align:right">
              <p class="meta-label">Wallet · ${esc(cust ? cust.name : '')}</p>
              <p class="font-mono" style="margin:2px 0 0;font-size:17px;font-weight:600">${cust ? cust.points : 0} pts</p>
            </div>
            <button type="button" id="menu-go-order" class="btn-forest-sm" style="height:40px;padding:0 16px;font-size:13px">
              My Order (${totalCart})
            </button>
            <button type="button" id="menu-leave-btn" class="link-btn" style="color:var(--muted)">Leave Table</button>
          </div>
        </div>

        <div class="menu-toolbar">
          <div class="filter-group">
            ${categories
              .map(
                (cat) =>
                  `<button type="button" class="filter-btn ${ui.categoryFilter === cat ? 'active' : ''}" data-cat="${cat}">${cat}</button>`
              )
              .join('')}
          </div>
          <p class="meta-label">
            Earn <strong class="font-mono" style="color:var(--ink)">${rates.ptsPerTnd} pts</strong> per 1.00 TND · ${cust ? cust.tier : 'Guest'} tier
          </p>
        </div>

        ${
          ui.addedNotice
            ? `<div class="added-banner">
                 <span>${esc(ui.addedNotice)}</span>
                 <button type="button" id="notice-go-order" class="link-btn">Go to My Order (${totalCart})</button>
               </div>`
            : ''
        }

        <div class="menu-grid">
          ${filtered
            .map((item) => {
              const canFree = availablePts >= item.pointsCost;
              const safeImg = isSafeImageSource(item.image) ? item.image : './images/dish_mezze_flatbread.jpg';
              return `
                <article class="menu-card">
                  <div class="menu-photo-wrap">
                    <img src="${esc(safeImg)}" alt="${esc(item.name)}" class="menu-photo" />
                  </div>
                  <div class="menu-body">
                    <div>
                      <div class="menu-meta">
                        <span>${esc(item.category)}</span>
                        <span class="font-mono">+${item.pointsReward} pts</span>
                      </div>
                      <h3 class="menu-name">${esc(item.name)}</h3>
                      <p class="menu-desc">${esc(item.description)}</p>
                    </div>
                    <div class="menu-actions-wrap">
                      <div class="menu-price-row">
                        <span class="menu-price">${Number(item.price).toFixed(2)} TND</span>
                        <span class="menu-pts">or ${item.pointsCost} pts free</span>
                      </div>
                      <div class="menu-btn-pair">
                        <button type="button" class="btn-forest-sm" style="height:38px" data-add-item="${esc(item.id)}" data-free="false">Add to Order</button>
                        <button type="button" class="btn-outline" style="height:38px;font-size:12px" data-add-item="${esc(item.id)}" data-free="true" ${canFree ? '' : 'disabled'}>Redeem Free</button>
                      </div>
                    </div>
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      </section>
    `;

    document.getElementById('menu-go-order').onclick = () => {
      ui.customerTab = 'order';
      render();
    };
    const noticeOrderBtn = document.getElementById('notice-go-order');
    if (noticeOrderBtn) {
      noticeOrderBtn.onclick = () => {
        ui.customerTab = 'order';
        render();
      };
    }
    document.getElementById('menu-leave-btn').onclick = resetSession;

    document.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.categoryFilter = btn.getAttribute('data-cat');
        render();
      });
    });

    document.querySelectorAll('[data-add-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-add-item');
        const isFree = btn.getAttribute('data-free') === 'true';
        const item = ui.store.menuItems.find((m) => m.id === id);
        if (!item) return;
        if (isFree && availablePts < item.pointsCost) return;

        const existing = ui.cart.find((e) => e.item.id === id && e.redeemedWithPoints === isFree);
        if (existing) {
          existing.quantity += 1;
        } else {
          ui.cart.push({ item, quantity: 1, redeemedWithPoints: isFree });
        }
        ui.addedNotice = isFree
          ? `Added Free ${item.name} to My Order.`
          : `Added ${item.name} to My Order.`;
        render();
      });
    });
  }

  function renderMyOrderView(root, sess, cust) {
    const sessionOrders = ui.store.orders.filter((o) => o.sessionId === sess.id);
    const totalCart = ui.cart.reduce((s, e) => s + e.quantity, 0);
    const cashTotal = ui.cart.reduce(
      (s, e) => s + (e.redeemedWithPoints ? 0 : e.item.price * e.quantity),
      0
    );
    const pointsSpent = ui.cart.reduce(
      (s, e) => s + (e.redeemedWithPoints ? e.item.pointsCost * e.quantity : 0),
      0
    );
    const rates = getEarnRates(cust ? cust.tier : 'Guest');
    const pointsEarn = Math.round(cashTotal * rates.ptsPerTnd);

    root.innerHTML = `
      <section class="container-medium">
        <div class="section-header">
          <div>
            <p class="meta-label" style="color:var(--green);font-weight:600">Table ${padTable(sess.tableNumber)} · Verified Guest</p>
            <h1 class="page-title">My Order</h1>
          </div>
          <button type="button" id="order-back-menu" class="btn-outline">Back to Menu</button>
        </div>

        <div class="order-layout">
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:1px solid var(--border)">
              <h2 class="font-display" style="margin:0;font-size:20px">Current Order Tray</h2>
              <span class="font-mono meta-label">${totalCart} ${totalCart === 1 ? 'item' : 'items'}</span>
            </div>

            ${
              ui.cart.length === 0
                ? `<div style="padding:32px 0;text-align:center">
                     <p class="muted-copy">Your order tray is empty. Browse the menu or redeem points from your Wallet Pass.</p>
                     <button type="button" id="empty-browse-btn" class="btn-forest" style="width:auto;margin-top:16px">Browse Table Menu</button>
                   </div>`
                : `<div>
                     ${ui.cart
                       .map(
                         (e, idx) => `
                           <div class="tray-row">
                             <div class="tray-item-left">
                               <img src="${esc(isSafeImageSource(e.item.image) ? e.item.image : './images/dish_mezze_flatbread.jpg')}" alt="${esc(e.item.name)}" class="tray-thumb" />
                               <div>
                                 <p style="margin:0;font-size:14px;font-weight:600">${esc(e.item.name)}</p>
                                 <p class="font-mono meta-label">
                                   ${
                                     e.redeemedWithPoints
                                       ? `Free Reward · -${e.item.pointsCost * e.quantity} pts`
                                       : `${(e.item.price * e.quantity).toFixed(2)} TND`
                                   }
                                 </p>
                               </div>
                             </div>
                             <div class="qty-controls">
                               <button type="button" class="qty-btn" data-qty-idx="${idx}" data-delta="-1">${e.quantity === 1 ? '✕' : '−'}</button>
                               <span class="font-mono" style="width:22px;text-align:center;font-weight:600">${e.quantity}</span>
                               <button type="button" class="qty-btn" data-qty-idx="${idx}" data-delta="1">+</button>
                             </div>
                           </div>
                         `
                       )
                       .join('')}
                     <div style="margin-top:16px;display:flex;flex-direction:column;gap:8px;font-size:14px">
                       <div style="display:flex;justify-content:space-between">
                         <span class="meta-label">Total Due</span>
                         <strong class="font-mono">${cashTotal.toFixed(2)} TND</strong>
                       </div>
                       ${
                         pointsSpent > 0
                           ? `<div style="display:flex;justify-content:space-between">
                                <span class="meta-label">Points Redeemed</span>
                                <span class="font-mono">-${pointsSpent} pts</span>
                              </div>`
                           : ''
                       }
                       ${
                         pointsEarn > 0
                           ? `<div style="display:flex;justify-content:space-between;color:var(--green)">
                                <span>Points You Earn</span>
                                <strong class="font-mono">+${pointsEarn} pts</strong>
                              </div>`
                           : ''
                       }
                       <button type="button" id="send-kitchen-btn" class="btn-forest" style="margin-top:10px">Send Order to Kitchen</button>
                     </div>
                   </div>`
            }

            ${
              ui.orderFeedback
                ? `<p style="margin-top:14px;padding:10px 14px;border-radius:10px;border:1px solid rgba(19,43,29,0.2);background:var(--bg);font-size:12px;font-weight:600;color:var(--forest)">${esc(ui.orderFeedback)}</p>`
                : ''
            }
          </div>

          <div class="card">
            <h2 class="font-display" style="margin:0;padding-bottom:14px;border-bottom:1px solid var(--border);font-size:20px">Sent Kitchen Orders</h2>
            ${
              sessionOrders.length === 0
                ? `<p class="muted-copy" style="padding:20px 0">Orders you send or redeem from your Wallet Pass appear live here.</p>`
                : sessionOrders
                    .map(
                      (o) => `
                        <div style="padding:14px 0;border-bottom:1px solid var(--border)">
                          <div style="display:flex;justify-content:space-between;font-size:12px">
                            <span class="font-mono meta-label">${new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            <strong style="text-transform:capitalize;color:${o.status === 'served' ? 'var(--green)' : 'var(--forest)'}">${esc(o.status)}</strong>
                          </div>
                          <ul style="margin:8px 0 0;padding:0;list-style:none;font-size:12px;color:var(--muted)">
                            ${o.items
                              .map(
                                (it) =>
                                  `<li style="display:flex;justify-content:space-between;margin-top:4px">
                                     <span>${it.quantity}× ${esc(it.name)} ${it.redeemedWithPoints ? '<strong style="color:var(--amber)">(Free Wallet)</strong>' : ''}</span>
                                     <span class="font-mono">${it.redeemedWithPoints ? 'FREE' : `${(it.unitPrice * it.quantity).toFixed(2)} TND`}</span>
                                   </li>`
                              )
                              .join('')}
                          </ul>
                        </div>
                      `
                    )
                    .join('')
            }
          </div>
        </div>
      </section>
    `;

    document.getElementById('order-back-menu').onclick = () => {
      ui.customerTab = 'guest';
      render();
    };
    const emptyBrowse = document.getElementById('empty-browse-btn');
    if (emptyBrowse) {
      emptyBrowse.onclick = () => {
        ui.customerTab = 'guest';
        render();
      };
    }

    document.querySelectorAll('[data-qty-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-qty-idx'));
        const delta = Number(btn.getAttribute('data-delta'));
        const entry = ui.cart[idx];
        if (!entry) return;
        entry.quantity += delta;
        if (entry.quantity <= 0) ui.cart.splice(idx, 1);
        render();
      });
    });

    const sendBtn = document.getElementById('send-kitchen-btn');
    if (sendBtn) {
      sendBtn.onclick = () => {
        if (!cust || ui.cart.length === 0) return;
        if (cust.points < pointsSpent) {
          ui.orderFeedback = 'Not enough points for selected free rewards.';
          render();
          return;
        }
        const order = {
          id: makeId('ord'),
          sessionId: sess.id,
          tableNumber: sess.tableNumber,
          customerId: cust.id,
          customerName: cust.name,
          items: ui.cart.map((e) => ({
            menuItemId: e.item.id,
            name: e.item.name,
            quantity: e.quantity,
            unitPrice: e.item.price,
            redeemedWithPoints: e.redeemedWithPoints,
            pointsSpent: e.redeemedWithPoints ? e.item.pointsCost * e.quantity : 0,
          })),
          cashTotal,
          pointsEarned: pointsEarn,
          pointsSpent,
          status: 'placed',
          createdAt: new Date().toISOString(),
        };
        cust.points = cust.points - pointsSpent + pointsEarn;
        cust.lifetimePoints += pointsEarn;
        cust.lastVisitAt = new Date().toISOString();
        cust.tier = computeTier(cust.visitsCount, cust.lifetimePoints);
        if (pointsEarn > 0) {
          cust.history.unshift({
            id: makeId('hist'),
            type: 'earned',
            points: pointsEarn,
            description: `Table ${padTable(sess.tableNumber)} order (${cashTotal.toFixed(2)} TND)`,
            createdAt: new Date().toISOString(),
          });
        }
        if (pointsSpent > 0) {
          cust.history.unshift({
            id: makeId('hist'),
            type: 'redeemed',
            points: pointsSpent,
            description: `Free reward item at Table ${padTable(sess.tableNumber)}`,
            createdAt: new Date().toISOString(),
          });
        }
        ui.store.orders.unshift(order);
        ui.cart = [];
        ui.addedNotice = null;
        ui.orderFeedback = 'Order sent to your server and kitchen.';
        saveStore(ui.store, { type: 'order:placed' });
        render();
      };
    }
  }

  function renderWalletView(root, cust, sess) {
    if (!cust) {
      root.innerHTML = `
        <section class="container-medium" style="max-width:640px">
          <div class="card" style="text-align:center;padding:36px">
            <h1 class="page-title">Your Digital Loyalty Wallet</h1>
            <p class="muted-copy">Scan a table QR and sign in with your name and phone number to open your Wallet Pass.</p>
            <button type="button" id="wallet-go-checkin" class="btn-forest" style="width:auto;margin-top:18px">Go to Table Check-In</button>
          </div>
        </section>
      `;
      document.getElementById('wallet-go-checkin').onclick = () => {
        ui.customerTab = 'guest';
        render();
      };
      return;
    }

    const custNotifs = ui.store.notifications.filter((n) => n.customerId === cust.id);
    const rewardItems = ui.store.menuItems.filter((m) =>
      m.walletEligible !== undefined
        ? m.walletEligible
        : m.category === 'Drinks' || m.category === 'Patisserie'
    );
    const stamps = cust.visitsCount % 5;
    const isVerified = Boolean(sess && sess.status === 'verified');

    root.innerHTML = `
      <section class="container">
        <div class="section-header">
          <div>
            <p class="meta-label">Digital Loyalty Wallet Pass</p>
            <h1 class="page-title">${esc(cust.name)}</h1>
          </div>
          <p class="meta-label font-mono">Pass ${esc(cust.passCode)} · ${esc(cust.tier)} Tier</p>
        </div>

        <div class="wallet-grid">
          <div style="display:flex;flex-direction:column;gap:20px">
            <div class="wallet-pass-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px">
                <div>
                  <p style="margin:0;font-size:11px;letter-spacing:0.18em;opacity:0.78">ORDER NOW PASS</p>
                  <p class="font-display" style="margin:8px 0 0;font-size:28px;font-weight:600">${cust.points} pts</p>
                  <p style="margin:4px 0 0;font-size:12px;opacity:0.85">${cust.visitsCount} verified visits · ${esc(cust.tier)}</p>
                </div>
                <div id="wallet-pass-qr" class="wallet-qr-box"></div>
              </div>

              <div style="margin-top:22px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.2)">
                <p style="margin:0;font-size:12px;opacity:0.85">Visit Stamp Card (${stamps}/5 towards bonus)</p>
                <div class="stamps-row">
                  ${[1, 2, 3, 4, 5]
                    .map(
                      (n) =>
                        `<div class="stamp-slot ${n <= stamps ? 'filled' : ''}">${n <= stamps ? '✓' : n}</div>`
                    )
                    .join('')}
                </div>
              </div>
            </div>

            <div class="card">
              <h2 class="font-display" style="margin:0 0 10px;font-size:18px">Claimed Free Vouchers</h2>
              ${
                cust.vouchers.length === 0
                  ? '<p class="muted-copy">Redeem a free item to send it to My Order or save a voucher.</p>'
                  : cust.vouchers
                      .map(
                        (v) => `
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--border)">
                            <div>
                              <p style="margin:0;font-size:13px;font-weight:600">Free ${esc(v.itemName)}</p>
                              <p class="font-mono meta-label">${esc(v.code)} · ${v.pointsSpent} pts</p>
                            </div>
                            ${
                              v.status === 'active' && isVerified
                                ? `<button type="button" class="btn-forest-sm" data-apply-voucher="${esc(v.id)}">Send to My Order</button>`
                                : `<span style="font-size:12px;font-weight:600;color:${v.status === 'used' ? 'var(--muted)' : 'var(--green)'}">${v.status === 'used' ? 'Sent to Order' : 'Ready'}</span>`
                            }
                          </div>
                        `
                      )
                      .join('')
              }
            </div>
          </div>

          <div style="display:flex;flex-direction:column;gap:20px">
            <div class="card">
              <h2 class="font-display" style="margin:0 0 14px;font-size:20px">Redeem a Free Drink or Treat</h2>
              <div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">
                ${rewardItems
                  .map((item) => {
                    const affordable = cust.points >= item.pointsCost;
                    const safeImg = isSafeImageSource(item.image) ? item.image : './images/drink_mint_citrus.jpg';
                    return `
                      <div style="border:1px solid var(--border);border-radius:12px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:10px">
                        <div style="display:flex;gap:10px;align-items:center">
                          <img src="${esc(safeImg)}" alt="${esc(item.name)}" style="width:52px;height:52px;border-radius:8px;object-fit:cover;flex-shrink:0" />
                          <div style="min-width:0">
                            <p style="margin:0;font-size:13px;font-weight:600">${esc(item.name)}</p>
                            <p class="muted-copy" style="margin-top:2px;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(item.description)}</p>
                            <p class="font-mono meta-label" style="margin-top:2px">${item.pointsCost} pts · Val ${Number(item.price).toFixed(2)} TND</p>
                          </div>
                        </div>
                        <button type="button" class="btn-forest-sm" data-redeem-wallet="${esc(item.id)}" ${affordable ? '' : 'disabled'}>
                          ${isVerified ? `Send Free to My Order (Table ${padTable(sess.tableNumber)})` : 'Claim Voucher'}
                        </button>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>

            <div class="card">
              <h2 class="font-display" style="margin:0 0 12px;font-size:18px">Return Reminders &amp; Activity</h2>
              ${
                custNotifs.length > 0
                  ? custNotifs
                      .slice(0, 4)
                      .map(
                        (n) => `
                          <div style="padding:10px 0;border-bottom:1px solid var(--border)">
                            <p style="margin:0;font-size:13px;font-weight:600">${esc(n.title)}</p>
                            <p class="muted-copy" style="margin-top:2px">${esc(n.message)}</p>
                          </div>
                        `
                      )
                      .join('')
                  : '<p class="muted-copy">No return alerts yet. Reminders arrive after 4 days away.</p>'
              }
            </div>
          </div>
        </div>
      </section>
    `;

    renderQrInto(
      document.getElementById('wallet-pass-qr'),
      `${window.location.origin}${window.location.pathname}?pass=${cust.passCode}`,
      84
    );

    document.querySelectorAll('[data-apply-voucher]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!isVerified) return;
        const vid = btn.getAttribute('data-apply-voucher');
        const voucher = cust.vouchers.find((v) => v.id === vid && v.status === 'active');
        if (!voucher) return;
        voucher.status = 'used';
        ui.store.orders.unshift({
          id: makeId('ord'),
          sessionId: sess.id,
          tableNumber: sess.tableNumber,
          customerId: cust.id,
          customerName: cust.name,
          items: [
            {
              menuItemId: voucher.menuItemId,
              name: voucher.itemName,
              quantity: 1,
              unitPrice: 0,
              redeemedWithPoints: true,
              pointsSpent: voucher.pointsSpent,
            },
          ],
          cashTotal: 0,
          pointsEarned: 0,
          pointsSpent: voucher.pointsSpent,
          status: 'placed',
          createdAt: new Date().toISOString(),
        });
        ui.banner = {
          title: `Free ${voucher.itemName} Added to My Order`,
          body: `Sent directly to Table ${padTable(sess.tableNumber)} and Kitchen.`,
        };
        ui.customerTab = 'order';
        saveStore(ui.store, { type: 'order:placed' });
        render();
      });
    });

    document.querySelectorAll('[data-redeem-wallet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = ui.store.menuItems.find((m) => m.id === btn.getAttribute('data-redeem-wallet'));
        if (!item || cust.points < item.pointsCost) return;
        cust.points -= item.pointsCost;
        cust.history.unshift({
          id: makeId('hist'),
          type: 'redeemed',
          points: item.pointsCost,
          description: `Redeemed free ${item.name}`,
          createdAt: new Date().toISOString(),
        });
        if (isVerified) {
          ui.store.orders.unshift({
            id: makeId('ord'),
            sessionId: sess.id,
            tableNumber: sess.tableNumber,
            customerId: cust.id,
            customerName: cust.name,
            items: [
              {
                menuItemId: item.id,
                name: item.name,
                quantity: 1,
                unitPrice: 0,
                redeemedWithPoints: true,
                pointsSpent: item.pointsCost,
              },
            ],
            cashTotal: 0,
            pointsEarned: 0,
            pointsSpent: item.pointsCost,
            status: 'placed',
            createdAt: new Date().toISOString(),
          });
          ui.banner = {
            title: `Free ${item.name} Added to My Order`,
            body: `Sent straight to Table ${padTable(sess.tableNumber)} from your Wallet.`,
          };
          ui.customerTab = 'order';
        } else {
          const code = `FREE-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
          cust.vouchers.unshift({
            id: makeId('vch'),
            code,
            menuItemId: item.id,
            itemName: item.name,
            pointsSpent: item.pointsCost,
            status: 'active',
            createdAt: new Date().toISOString(),
          });
          ui.banner = {
            title: `Voucher ${code} Ready`,
            body: `Show this voucher or click "Send to My Order" once seated at your table.`,
          };
        }
        saveStore(ui.store, { type: 'reward:redeemed' });
        render();
      });
    });
  }

  function renderStaffDesk(root) {
    const pending = ui.store.sessions.filter((s) => s.status === 'pending_verification');
    const verified = ui.store.sessions.filter((s) => s.status === 'verified');
    const dueGuests = ui.store.customers.filter((c) => daysAway(c.lastVisitAt) >= 4);

    if (ui.staffTab === 'floor') {
      root.innerHTML = `
        <section class="container">
          <div class="section-header">
            <div>
              <p class="meta-label">Restaurant Staff Console · Cashier, Kitchen &amp; Floor Sync</p>
              <h1 class="page-title">Server Desk &amp; Retention</h1>
            </div>
          </div>

          <div class="card" style="margin-top:24px">
            <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:1px solid var(--border)">
              <h2 class="font-display" style="margin:0;font-size:20px">Pending Table Presence Confirmations</h2>
              <span class="font-mono meta-label">${pending.length} waiting</span>
            </div>
            ${
              pending.length === 0
                ? `<p class="muted-copy" style="padding:14px 0">No pending QR check-ins right now.</p>`
                : pending
                    .map(
                      (s) => `
                        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:14px;padding:14px 0;border-bottom:1px solid var(--border)">
                          <div style="display:flex;align-items:center;gap:14px">
                            <div class="font-mono" style="width:46px;height:46px;border-radius:10px;background:var(--forest);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:600">
                              #${padTable(s.tableNumber)}
                            </div>
                            <div>
                              <p style="margin:0;font-size:15px;font-weight:600">${esc(s.customerName)}</p>
                              <p class="font-mono meta-label">${esc(s.customerPhone)} · ${s.partySize} guests</p>
                            </div>
                          </div>
                          <div style="display:flex;gap:8px">
                            <button type="button" class="btn-outline" style="height:38px" data-sess-action="reject" data-sess-id="${esc(s.id)}">Not at Table</button>
                            <button type="button" class="btn-green" data-sess-action="verify" data-sess-id="${esc(s.id)}">Confirm Guest at Table</button>
                          </div>
                        </div>
                      `
                    )
                    .join('')
            }
          </div>

          <div class="desk-grid">
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;border-bottom:1px solid var(--border)">
                <h2 class="font-display" style="margin:0;font-size:18px">Floor Tables (01–10)</h2>
                <span class="font-mono meta-label">${verified.length} active</span>
              </div>
              <div class="tables-grid">
                ${TABLES.map((t) => {
                  const occ = verified.find((s) => s.tableNumber === t.number);
                  const pend = pending.find((s) => s.tableNumber === t.number);
                  return `
                    <div class="floor-tile ${occ ? 'occupied' : pend ? 'pending' : ''}">
                      <div style="display:flex;justify-content:space-between;align-items:center">
                        <span class="font-mono" style="font-size:13px;font-weight:600">${t.label}</span>
                        <span class="${occ ? 'status-occupied' : pend ? 'status-pending' : 'status-free'}">
                          ${occ ? 'Occupied' : pend ? 'Pending' : 'Table is Free'}
                        </span>
                      </div>
                      <p class="meta-label" style="margin-top:6px">
                        ${occ ? esc(occ.customerName) : pend ? esc(pend.customerName) : `${t.zone} · ${t.seats} seats`}
                      </p>
                      ${
                        occ
                          ? `<button type="button" class="btn-red" style="margin-top:10px" data-sess-action="close" data-sess-id="${esc(occ.id)}">Close Table</button>`
                          : ''
                      }
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;border-bottom:1px solid var(--border)">
                <h2 class="font-display" style="margin:0;font-size:18px">Kitchen &amp; Bar Orders</h2>
                <span class="font-mono meta-label">${ui.store.orders.length} total</span>
              </div>
              ${
                ui.store.orders.length === 0
                  ? `<p class="muted-copy" style="padding:18px 0">No table orders yet.</p>`
                  : ui.store.orders
                      .map(
                        (o) => `
                          <div style="padding:14px 0;border-bottom:1px solid var(--border)">
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
                              <span class="font-mono meta-label"><strong style="color:var(--ink)">Table #${padTable(o.tableNumber)}</strong> · ${esc(o.customerName)}</span>
                              ${
                                o.status === 'placed'
                                  ? `<button type="button" class="btn-amber" data-order-id="${esc(o.id)}" data-next-status="preparing">Start Preparing</button>`
                                  : o.status === 'preparing'
                                    ? `<button type="button" class="btn-green" data-order-id="${esc(o.id)}" data-next-status="served">Mark Served</button>`
                                    : `<span style="font-size:12px;font-weight:600;color:var(--green)">Served</span>`
                              }
                            </div>
                            <ul style="margin:8px 0 0;padding:0;list-style:none;font-size:13px">
                              ${o.items
                                .map(
                                  (it) =>
                                    `<li style="display:flex;justify-content:space-between;margin-top:4px">
                                       <span>${it.quantity}× ${esc(it.name)} ${it.redeemedWithPoints ? '<strong style="color:var(--amber)">(Free)</strong>' : ''}</span>
                                       <span class="font-mono meta-label">${it.redeemedWithPoints ? `-${it.pointsSpent} pts` : `${(it.unitPrice * it.quantity).toFixed(2)} TND`}</span>
                                     </li>`
                                )
                                .join('')}
                            </ul>
                          </div>
                        `
                      )
                      .join('')
              }
            </div>
          </div>
        </section>
      `;

      document.querySelectorAll('[data-sess-action]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-sess-id');
          const action = btn.getAttribute('data-sess-action');
          const sess = ui.store.sessions.find((s) => s.id === id);
          if (!sess) return;
          if (action === 'verify') {
            sess.status = 'verified';
            sess.verifiedAt = new Date().toISOString();
            sess.verifiedBy = 'Floor Server';
            const cust = ui.store.customers.find((c) => c.id === sess.customerId);
            if (cust) {
              const rates = getEarnRates(cust.tier);
              cust.visitsCount += 1;
              cust.points += rates.visitBonus;
              cust.lifetimePoints += rates.visitBonus;
              cust.lastVisitAt = new Date().toISOString();
              cust.tier = computeTier(cust.visitsCount, cust.lifetimePoints);
              cust.history.unshift({
                id: makeId('hist'),
                type: 'earned',
                points: rates.visitBonus,
                description: `Verified visit at Table ${padTable(sess.tableNumber)}`,
                createdAt: new Date().toISOString(),
              });
            }
            saveStore(ui.store, {
              type: 'session:verified',
              sessionId: sess.id,
              tableNumber: sess.tableNumber,
            });
          } else if (action === 'reject') {
            sess.status = 'rejected';
            saveStore(ui.store);
          } else if (action === 'close') {
            sess.status = 'closed';
            saveStore(ui.store);
          }
          render();
        });
      });

      document.querySelectorAll('[data-order-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const order = ui.store.orders.find((o) => o.id === btn.getAttribute('data-order-id'));
          if (!order) return;
          order.status = btn.getAttribute('data-next-status');
          saveStore(ui.store);
          render();
        });
      });
      return;
    }

    if (ui.staffTab === 'retention') {
      root.innerHTML = `
        <section class="container">
          <div class="card">
            <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px;padding-bottom:18px;border-bottom:1px solid var(--border)">
              <div style="flex:1;min-width:260px">
                <p class="meta-label">4-Day Absence Rule · Automatic &amp; Manual Push</p>
                <h2 class="font-display" style="margin:6px 0 12px;font-size:22px">Re-engage guests who haven't visited in 4+ days</h2>
                <input id="retention-msg-input" class="input" value="${esc(ui.customRetentionMsg)}" />
              </div>
              <button type="button" id="run-auto-check-btn" class="btn-forest" style="width:auto">
                Run 4-Day Auto-Check (${dueGuests.length} due)
              </button>
            </div>

            ${
              ui.retentionFeedback
                ? `<p style="margin:14px 0 0;padding:10px 14px;border-radius:10px;background:var(--bg);border:1px solid var(--border);font-size:12px;font-weight:600;color:var(--forest)">${esc(ui.retentionFeedback)}</p>`
                : ''
            }

            <div style="overflow-x:auto;margin-top:16px">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Guest</th>
                    <th>Pass ID</th>
                    <th>Points</th>
                    <th>Days Away</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${ui.store.customers
                    .map((c) => {
                      const d = daysAway(c.lastVisitAt);
                      return `
                        <tr>
                          <td><strong>${esc(c.name)}</strong><br /><span class="font-mono meta-label">${esc(c.phone)}</span></td>
                          <td class="font-mono">${esc(c.passCode)}</td>
                          <td class="font-mono"><strong>${c.points} pts</strong></td>
                          <td class="font-mono" style="color:${d >= 4 ? 'var(--amber)' : 'var(--muted)'}">${d} days ${d >= 4 ? '· Due' : ''}</td>
                          <td>
                            <button type="button" class="btn-outline" style="height:32px;font-size:12px" data-sim-4d="${esc(c.id)}">Simulate +4d</button>
                            <button type="button" class="btn-forest-sm" style="height:32px" data-send-alert="${esc(c.id)}">Send Alert</button>
                          </td>
                        </tr>
                      `;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      `;

      const msgInput = document.getElementById('retention-msg-input');
      msgInput.addEventListener('input', () => {
        ui.customRetentionMsg = msgInput.value;
      });

      document.getElementById('run-auto-check-btn').onclick = () => {
        let count = 0;
        ui.store.customers.forEach((c) => {
          const d = daysAway(c.lastVisitAt);
          if (d >= 4) {
            ui.store.notifications.unshift({
              id: makeId('notif'),
              customerId: c.id,
              customerName: c.name,
              title: `We haven't seen you in ${d} days`,
              message: `${ui.customRetentionMsg} You have ${c.points} pts waiting.`,
              sentAt: new Date().toISOString(),
            });
            c.lastNotifiedAt = new Date().toISOString();
            count += 1;
          }
        });
        ui.retentionFeedback = `Sent "${ui.customRetentionMsg}" to ${count} inactive guests.`;
        saveStore(ui.store);
        render();
      };

      document.querySelectorAll('[data-sim-4d]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const c = ui.store.customers.find((x) => x.id === btn.getAttribute('data-sim-4d'));
          if (!c) return;
          c.lastVisitAt = daysAgoIso(4);
          saveStore(ui.store);
          render();
        });
      });

      document.querySelectorAll('[data-send-alert]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const c = ui.store.customers.find((x) => x.id === btn.getAttribute('data-send-alert'));
          if (!c) return;
          ui.store.notifications.unshift({
            id: makeId('notif'),
            customerId: c.id,
            customerName: c.name,
            title: 'Order Now misses you',
            message: `${ui.customRetentionMsg} (${c.points} pts ready)`,
            sentAt: new Date().toISOString(),
          });
          ui.retentionFeedback = `Sent "${ui.customRetentionMsg}" to ${c.name}.`;
          saveStore(ui.store);
          render();
        });
      });
      return;
    }

    if (ui.staffTab === 'menu') {
      if (!ui.menuEditorUnlocked) {
        root.innerHTML = `
          <section class="container-narrow">
            <div class="card">
              <p class="meta-label">Admin Menu &amp; Wallet Manager</p>
              <h1 class="page-title" style="font-size:26px">Edit the Menu</h1>
              <p class="muted-copy">Enter menu manager credentials to modify dishes, drinks, prices, photos, and Wallet Pass rewards.</p>
              <form id="menu-unlock-form" class="form-stack">
                <div>
                  <label class="field-label" for="menu-auth-user">Menu Editor Name</label>
                  <input id="menu-auth-user" type="text" required class="input" placeholder="Enter username" />
                </div>
                <div>
                  <label class="field-label" for="menu-auth-pass">Password Code</label>
                  <input id="menu-auth-pass" type="password" required class="input font-mono" placeholder="Enter password" />
                </div>
                ${ui.menuEditorError ? `<div class="form-error">${esc(ui.menuEditorError)}</div>` : ''}
                <button type="submit" class="btn-forest">Unlock Edit the Menu</button>
              </form>
            </div>
          </section>
        `;
        document.getElementById('menu-unlock-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const u = document.getElementById('menu-auth-user').value.trim().toLowerCase();
          const p = document.getElementById('menu-auth-pass').value.trim();
          if (u === 'change the menu' && p === '12345678910') {
            ui.menuEditorUnlocked = true;
            ui.menuEditorError = null;
            render();
          } else {
            ui.menuEditorError = 'Invalid menu editor username or password.';
            render();
          }
        });
        return;
      }

      root.innerHTML = `
        <section class="container">
          <div class="section-header">
            <div>
              <p class="meta-label">Live Sync · Updates Table Menu &amp; Wallet Pass</p>
              <h1 class="page-title">Edit the Menu</h1>
            </div>
            <button type="button" id="toggle-new-item-btn" class="btn-forest-sm" style="height:40px;padding:0 16px">
              ${ui.showNewMenuForm ? 'Close New Item' : '+ Add Menu Item'}
            </button>
          </div>

          ${
            ui.menuEditorNotice
              ? `<div class="added-banner"><span>${esc(ui.menuEditorNotice)}</span></div>`
              : ''
          }

          ${
            ui.showNewMenuForm
              ? `
                <form id="create-menu-form" class="card form-stack" style="margin-top:20px;border-color:rgba(19,43,29,0.3)">
                  <h2 class="font-display" style="margin:0;font-size:20px">Add New Menu / Wallet Item</h2>
                  <div class="grid-2">
                    <div>
                      <label class="field-label">Item Name</label>
                      <input id="new-item-name" type="text" required class="input" placeholder="e.g. Iced Matcha Tonic" />
                    </div>
                    <div>
                      <label class="field-label">Category</label>
                      <select id="new-item-cat" class="select">
                        <option value="Drinks">Drinks</option>
                        <option value="Kitchen">Kitchen</option>
                        <option value="Patisserie">Patisserie</option>
                      </select>
                    </div>
                  </div>
                  <div class="stat-grid-3" style="margin-top:0">
                    <div>
                      <label class="field-label">Price (TND)</label>
                      <input id="new-item-price" type="number" step="0.5" min="0" value="10" required class="input font-mono" />
                    </div>
                    <div>
                      <label class="field-label">Redeem Cost (pts)</label>
                      <input id="new-item-cost" type="number" min="0" value="160" required class="input font-mono" />
                    </div>
                    <div>
                      <label class="field-label">Points Earned</label>
                      <input id="new-item-reward" type="number" min="0" value="20" required class="input font-mono" />
                    </div>
                  </div>
                  <div>
                    <label class="field-label">Photo URL or Upload</label>
                    <div class="field-row">
                      <input id="new-item-img" type="text" value="./images/drink_mint_citrus.jpg" class="input" />
                      <label class="upload-label">
                        Upload Photo
                        <input id="new-item-file" type="file" accept="image/png,image/jpeg,image/webp" class="hidden" />
                      </label>
                    </div>
                  </div>
                  <div>
                    <label class="field-label">Description (Menu &amp; Wallet Pass)</label>
                    <input id="new-item-desc" type="text" class="input" placeholder="Freshly prepared item description" />
                  </div>
                  <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
                    <label class="checkbox-row">
                      <input id="new-item-wallet" type="checkbox" checked />
                      <span>Show in Wallet Pass free rewards</span>
                    </label>
                    <button type="submit" class="btn-forest" style="width:auto">Save New Item</button>
                  </div>
                </form>
              `
              : ''
          }

          <div class="editor-grid">
            ${ui.store.menuItems
              .map((item) => {
                const safeImg = isSafeImageSource(item.image) ? item.image : './images/dish_mezze_flatbread.jpg';
                const inWallet = item.walletEligible !== undefined ? item.walletEligible : item.category !== 'Kitchen';
                return `
                  <div class="card" data-editor-card="${esc(item.id)}">
                    <div class="editor-top">
                      <img src="${esc(safeImg)}" alt="${esc(item.name)}" class="editor-thumb" data-preview-img="${esc(item.id)}" />
                      <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:8px">
                        <div class="grid-2" style="gap:8px">
                          <input type="text" class="input" style="height:38px;font-weight:600" data-field="name" value="${esc(item.name)}" />
                          <select class="select" style="height:38px;font-size:12px" data-field="category">
                            <option value="Drinks" ${item.category === 'Drinks' ? 'selected' : ''}>Drinks</option>
                            <option value="Kitchen" ${item.category === 'Kitchen' ? 'selected' : ''}>Kitchen</option>
                            <option value="Patisserie" ${item.category === 'Patisserie' ? 'selected' : ''}>Patisserie</option>
                          </select>
                        </div>
                        <div class="field-row">
                          <input type="text" class="input" style="height:38px;font-size:12px" data-field="image" value="${esc(item.image)}" />
                          <label class="upload-label">
                            Photo
                            <input type="file" accept="image/png,image/jpeg,image/webp" class="hidden" data-upload-for="${esc(item.id)}" />
                          </label>
                        </div>
                      </div>
                    </div>

                    <div style="margin-top:12px">
                      <label class="field-label">Description (Menu &amp; Wallet Pass)</label>
                      <textarea rows="2" class="textarea" data-field="description">${esc(item.description)}</textarea>
                    </div>

                    <div class="stat-grid-3" style="margin-top:12px">
                      <div>
                        <label class="field-label">Price (TND)</label>
                        <input type="number" step="0.5" min="0" class="input font-mono" style="height:38px" data-field="price" value="${item.price}" />
                      </div>
                      <div>
                        <label class="field-label">Redeem Cost (pts)</label>
                        <input type="number" min="0" class="input font-mono" style="height:38px" data-field="pointsCost" value="${item.pointsCost}" />
                      </div>
                      <div>
                        <label class="field-label">Earn Bonus (pts)</label>
                        <input type="number" min="0" class="input font-mono" style="height:38px" data-field="pointsReward" value="${item.pointsReward}" />
                      </div>
                    </div>

                    <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
                      <label class="checkbox-row">
                        <input type="checkbox" data-field="walletEligible" ${inWallet ? 'checked' : ''} />
                        <span>Show in Wallet Pass</span>
                      </label>
                      <div style="display:flex;gap:8px">
                        <button type="button" class="btn-outline" style="height:36px;color:var(--red)" data-delete-item="${esc(item.id)}">Delete</button>
                        <button type="button" class="btn-forest-sm" data-save-item="${esc(item.id)}">Save Item</button>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join('')}
          </div>
        </section>
      `;

      document.getElementById('toggle-new-item-btn').onclick = () => {
        ui.showNewMenuForm = !ui.showNewMenuForm;
        render();
      };

      const newFile = document.getElementById('new-item-file');
      if (newFile) {
        newFile.addEventListener('change', (e) => {
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string' && isSafeImageSource(reader.result)) {
              document.getElementById('new-item-img').value = reader.result;
            }
          };
          reader.readAsDataURL(file);
        });
      }

      const createForm = document.getElementById('create-menu-form');
      if (createForm) {
        createForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const imgVal = document.getElementById('new-item-img').value.trim();
          const newItem = {
            id: makeId('item'),
            name: document.getElementById('new-item-name').value.trim(),
            category: document.getElementById('new-item-cat').value,
            price: Number(document.getElementById('new-item-price').value) || 0,
            pointsCost: Math.max(0, Math.round(Number(document.getElementById('new-item-cost').value) || 0)),
            pointsReward: Math.max(0, Math.round(Number(document.getElementById('new-item-reward').value) || 0)),
            image: isSafeImageSource(imgVal) ? imgVal : './images/drink_mint_citrus.jpg',
            description: document.getElementById('new-item-desc').value.trim() || 'Freshly prepared daily.',
            walletEligible: document.getElementById('new-item-wallet').checked,
          };
          ui.store.menuItems.push(newItem);
          ui.showNewMenuForm = false;
          ui.menuEditorNotice = `Added "${newItem.name}" to Menu & Wallet Pass.`;
          saveStore(ui.store, { type: 'menu:updated' });
          render();
        });
      }

      document.querySelectorAll('[data-upload-for]').forEach((input) => {
        input.addEventListener('change', (e) => {
          const id = input.getAttribute('data-upload-for');
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string' && isSafeImageSource(reader.result)) {
              const card = document.querySelector(`[data-editor-card="${id}"]`);
              if (card) {
                card.querySelector('[data-field="image"]').value = reader.result;
                card.querySelector(`[data-preview-img="${id}"]`).src = reader.result;
              }
            }
          };
          reader.readAsDataURL(file);
        });
      });

      document.querySelectorAll('[data-save-item]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-save-item');
          const card = document.querySelector(`[data-editor-card="${id}"]`);
          const item = ui.store.menuItems.find((m) => m.id === id);
          if (!card || !item) return;
          const imgVal = card.querySelector('[data-field="image"]').value.trim();
          item.name = card.querySelector('[data-field="name"]').value.trim() || item.name;
          item.category = card.querySelector('[data-field="category"]').value;
          item.description = card.querySelector('[data-field="description"]').value.trim();
          item.price = Math.max(0, Number(card.querySelector('[data-field="price"]').value) || 0);
          item.pointsCost = Math.max(0, Math.round(Number(card.querySelector('[data-field="pointsCost"]').value) || 0));
          item.pointsReward = Math.max(0, Math.round(Number(card.querySelector('[data-field="pointsReward"]').value) || 0));
          item.walletEligible = card.querySelector('[data-field="walletEligible"]').checked;
          if (isSafeImageSource(imgVal)) {
            item.image = imgVal;
          }
          ui.menuEditorNotice = `Saved changes for "${item.name}" across Menu & Wallet Pass.`;
          saveStore(ui.store, { type: 'menu:updated' });
          render();
        });
      });

      document.querySelectorAll('[data-delete-item]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-delete-item');
          const idx = ui.store.menuItems.findIndex((m) => m.id === id);
          if (idx === -1) return;
          const [removed] = ui.store.menuItems.splice(idx, 1);
          ui.menuEditorNotice = `Removed "${removed.name}" from menu.`;
          saveStore(ui.store, { type: 'menu:updated' });
          render();
        });
      });
      return;
    }

    // Table QRs Tab
    root.innerHTML = `
      <section class="container">
        <div class="section-header">
          <div>
            <p class="meta-label">Printable Table Stickers</p>
            <h1 class="page-title">Table QR Codes (01–10)</h1>
          </div>
        </div>
        <div class="qr-desk-grid">
          ${TABLES.map(
            (t) => `
              <div class="qr-card">
                <p class="font-mono" style="margin:0;font-weight:600">${t.label}</p>
                <p class="meta-label" style="margin-top:4px">${t.zone} · ${t.seats} seats</p>
                <div id="table-qr-box-${t.number}" style="margin:14px 0;padding:8px;border:1px solid var(--border);border-radius:10px;background:#fff"></div>
                <button type="button" class="btn-forest-sm" style="width:100%" data-test-scan="${t.number}">Test Scan</button>
              </div>
            `
          ).join('')}
        </div>
      </section>
    `;

    TABLES.forEach((t) => {
      renderQrInto(
        document.getElementById(`table-qr-box-${t.number}`),
        `${window.location.origin}${window.location.pathname}?table=${t.number}`,
        116
      );
    });

    document.querySelectorAll('[data-test-scan]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const num = Number(btn.getAttribute('data-test-scan'));
        ui.isStaffMode = false;
        ui.menuEditorUnlocked = false;
        localStorage.removeItem(STAFF_KEY);
        ui.scannedTableNumber = num;
        ui.activeSessionId = null;
        localStorage.removeItem(SESSION_KEY);
        ui.customerTab = 'guest';
        render();
      });
    });
  }

  function resetSession() {
    ui.activeSessionId = null;
    ui.cart = [];
    ui.addedNotice = null;
    ui.orderFeedback = null;
    ui.customerTab = 'guest';
    localStorage.removeItem(SESSION_KEY);
    render();
  }

  function openQrModal() {
    const modal = document.getElementById('qr-modal');
    const grid = document.getElementById('qr-modal-grid');
    grid.innerHTML = TABLES.map(
      (t) => `<button type="button" class="qr-pick-btn" data-pick-table="${t.number}">#${padTable(t.number)}</button>`
    ).join('');
    grid.querySelectorAll('[data-pick-table]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.scannedTableNumber = Number(btn.getAttribute('data-pick-table'));
        ui.activeSessionId = null;
        localStorage.removeItem(SESSION_KEY);
        ui.customerTab = 'guest';
        modal.classList.add('hidden');
        render();
      });
    });
    modal.classList.remove('hidden');
  }

  function render() {
    renderHeader();
    renderBanner();
    const root = document.getElementById('app-root');

    if (ui.isStaffMode) {
      renderStaffDesk(root);
      return;
    }

    const sess = getActiveSession();
    const cust = getActiveCustomer();

    if (ui.customerTab === 'wallet') {
      renderWalletView(root, cust, sess);
      return;
    }

    if (!sess || sess.status === 'closed') {
      renderCheckInView(root);
      return;
    }

    if (sess.status === 'pending_verification') {
      renderPendingView(root, sess);
      return;
    }

    if (sess.status === 'rejected') {
      renderRejectedView(root, sess);
      return;
    }

    if (ui.customerTab === 'order') {
      renderMyOrderView(root, sess, cust);
      return;
    }

    renderMenuView(root, sess, cust);
  }

  document.getElementById('brand-home-link').addEventListener('click', (e) => {
    e.preventDefault();
    if (ui.isStaffMode) {
      ui.staffTab = 'floor';
    } else {
      ui.customerTab = 'guest';
    }
    render();
  });

  document.getElementById('qr-modal-close').addEventListener('click', () => {
    document.getElementById('qr-modal').classList.add('hidden');
  });

  render();

  window.setTimeout(() => {
    const splash = document.getElementById('splash-screen');
    if (splash) splash.classList.add('fade-out');
  }, 1700);
})();