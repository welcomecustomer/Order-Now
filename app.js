(() => {
  const CTX = window.ORDER_NOW_CTX || {
    platform: false,
    rid: '',
    storeKey: 'order_now_store_v4_',
    sessionKey: 'order_now_active_session_',
    customerKey: 'order_now_active_customer_',
    staffKey: 'order_now_staff_mode_',
    infoKey: 'order_now_info_',
    channelName: 'order_now_sync_',
  };
  const STORE_KEY = CTX.storeKey;
  const SESSION_KEY = CTX.sessionKey;
  const CUSTOMER_KEY = CTX.customerKey;
  const STAFF_KEY = CTX.staffKey;
  const INFO_KEY = CTX.infoKey;
  // !!! بدّل هذا الباسورد متاع الـ Platform Owner !!!
  const PLATFORM_PASSWORD = 'change-me-2026';
  const PLATFORM_AUTH_KEY = 'order_now_platform_auth';
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CTX.channelName) : null;

  window.setTimeout(() => {
    const splash = document.getElementById('splash-screen');
    if (splash) splash.classList.add('fade-out');
  }, 1700);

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

  const DEFAULT_TABLES = [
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

  function padTable(num) {
    return String(num).padStart(2, '0');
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
      tables: DEFAULT_TABLES.map((t) => ({ id: `t${t.number}`, ...t })),
      customers: [],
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
      if (!Array.isArray(parsed.tables) || parsed.tables.length === 0) {
        parsed.tables = DEFAULT_TABLES.map((t) => ({ id: `t${t.number}`, ...t }));
      }
      parsed.tables.forEach((tb) => { if (!tb.id) tb.id = `t${tb.number}`; });
      ['customers', 'sessions', 'orders', 'notifications'].forEach((k) => {
        if (!Array.isArray(parsed[k])) parsed[k] = [];
      });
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

  function firePhoneNotification(title, body, tag) {
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
    const logo = (loadInfo() || {}).logo;
    const opts = { body, icon: logo || './images/icon-192.png', badge: './images/icon-192.png' };
    if (tag) opts.tag = tag;
    const fallback = () => {
      try { new Notification(title, opts); } catch { /* ignore restricted iframe error */ }
    };
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration().then((reg) => {
          if (reg && reg.showNotification) reg.showNotification(title, opts).catch(fallback);
          else fallback();
        }).catch(fallback);
      } else {
        fallback();
      }
    } catch {
      fallback();
    }
  }

  async function enablePush(customerId) {
    try {
      if (window.ORDER_NOW_PUSH) return await window.ORDER_NOW_PUSH.enable(customerId);
    } catch (e) {
      console.warn('Push:', e);
      return 'error';
    }
    return 'unavailable';
  }

  // ---------- Restaurant colors ----------
  const DEFAULT_PRIMARY = '#132b1d';
  const DEFAULT_BG = '#faf9f6';
  const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c || '');
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
  function luminance(h) {
    const [r, g, b] = rgb(h).map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const textOn = (h) => (luminance(h) > 0.179 ? '#111111' : '#ffffff');
  function contrast(a, b) {
    const x = luminance(a);
    const y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  function applyTheme(info) {
    const primary = info && isHex(info.primaryColor) ? info.primaryColor : DEFAULT_PRIMARY;
    const bg = info && isHex(info.bgColor) ? info.bgColor : DEFAULT_BG;
    const root = document.documentElement.style;
    const vars = {};
    if (primary.toLowerCase() !== DEFAULT_PRIMARY) {
      vars['--forest'] = primary;
      vars['--forest-hover'] = mix(primary, textOn(primary), 0.14);
      vars['--on-primary'] = textOn(primary);
    }
    if (bg.toLowerCase() !== DEFAULT_BG) {
      const ink = textOn(bg);
      vars['--bg'] = bg;
      vars['--surface'] = mix(bg, '#ffffff', ink === '#111111' ? 0.6 : 0.08);
      vars['--ink'] = ink;
      vars['--muted'] = mix(ink, bg, 0.25);
      vars['--border'] = mix(bg, ink, 0.12);
    }
    ['--forest', '--forest-hover', '--on-primary', '--bg', '--surface', '--ink', '--muted', '--border'].forEach((k) => {
      if (vars[k]) root.setProperty(k, vars[k]);
      else root.removeProperty(k);
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', primary);
  }

  function loadInfo() {
    try { return JSON.parse(localStorage.getItem(INFO_KEY)); } catch { return null; }
  }

  function appUrl(query) {
    return `${window.location.origin}${window.location.pathname}${query || ''}`;
  }

  function swapLogo(container, svgSel, cls, logo) {
    if (!container) return;
    const svg = container.querySelector(svgSel);
    let img = container.querySelector(`img.${cls}`);
    if (logo) {
      if (!img) {
        img = document.createElement('img');
        img.className = cls;
        img.alt = '';
        container.insertBefore(img, svg || container.firstChild);
      }
      if (img.getAttribute('src') !== logo) img.src = logo;
      if (svg) svg.style.display = 'none';
    } else {
      if (img) img.remove();
      if (svg) svg.style.display = '';
    }
  }

  function applyBranding(name, logo) {
    applyTheme(loadInfo());
    const brand = document.querySelector('#brand-home-link span');
    if (brand) brand.textContent = name;
    const st = document.querySelector('.splash-title');
    if (st) st.textContent = name;
    swapLogo(document.getElementById('brand-home-link'), '.brand-cloche', 'brand-logo', logo);
    swapLogo(document.querySelector('.splash-emblem-row'), '.splash-cloche', 'splash-logo', logo);
    document.title = `${name} — Order Now`;
  }

  function hideHeaderControls() {
    const b = document.getElementById('header-primary-btn');
    if (b) b.style.display = 'none';
    const m = document.getElementById('mobile-nav');
    if (m) m.style.display = 'none';
    const d = document.getElementById('desktop-nav');
    if (d) d.innerHTML = '';
  }

  function renderLanding() {
    hideHeaderControls();
    const root = document.getElementById('app-root');
    let lastRid = '';
    try { lastRid = localStorage.getItem('order_now_last_rid') || ''; } catch { /* ignore */ }
    let stream = null;
    let frame = 0;
    let list = null;
    let query = '';

    root.innerHTML = `
      <section class="container-narrow">
        <div class="card" style="text-align:center">
          <p class="meta-label">Order Now · QR Dining &amp; Loyalty Wallet</p>
          <h1 class="page-title">Scan the QR code</h1>
          <p class="muted-copy">Scan the code on your table, or pick your restaurant below.</p>
          <button type="button" id="scan-btn" class="btn-forest" style="margin-top:18px">Scan QR Code</button>
          <div id="scan-box" class="scan-box hidden">
            <video id="scan-video" playsinline muted></video>
            <button type="button" id="scan-stop" class="btn-outline">Cancel</button>
          </div>
          <p id="scan-msg" class="muted-copy"></p>
        </div>
        <div class="card" style="margin-top:16px">
          <h2 class="font-display" style="margin:0 0 12px;font-size:20px">Choose a restaurant</h2>
          <input id="rest-search" class="input" placeholder="Search..." />
          <div id="rest-pick-list" class="rest-pick-list"><p class="muted-copy">Loading restaurants...</p></div>
        </div>
        <p style="margin:20px 0 0;text-align:center"><a class="link-btn" href="?platform=1">Restaurant owner? Platform access</a></p>
      </section>
    `;

    const video = document.getElementById('scan-video');
    const box = document.getElementById('scan-box');
    const msg = document.getElementById('scan-msg');
    const open = (id, table) => {
      stopScan();
      const t = /^\d{1,3}$/.test(table || '') ? `&table=${table}` : '';
      window.location.assign(appUrl('?r=' + encodeURIComponent(id) + t));
    };

    function stopScan() {
      window.cancelAnimationFrame(frame);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
      box.classList.add('hidden');
    }

    async function startScan() {
      msg.textContent = '';
      if (typeof window.jsQR !== 'function' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        msg.textContent = 'Scanner not available here. Use your phone camera or pick from the list.';
        return;
      }
      try {
        stopScan();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        box.classList.remove('hidden');
        video.srcObject = stream;
        await video.play();
      } catch {
        stopScan();
        msg.textContent = 'Camera blocked. Allow camera access and try again.';
        return;
      }
      const canvas = document.createElement('canvas');
      const g = canvas.getContext('2d', { willReadFrequently: true });
      const tick = () => {
        if (!stream) return;
        if (video.videoWidth) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          g.drawImage(video, 0, 0);
          const img = g.getImageData(0, 0, canvas.width, canvas.height);
          const code = window.jsQR(img.data, img.width, img.height);
          if (code) {
            let params = null;
            try { params = new URL(code.data).searchParams; } catch { /* not a link */ }
            const id = params && slugify(params.get('r'));
            if (id) { open(id, params.get('table')); return; }
            msg.textContent = 'This is not an Order Now QR code.';
          }
        }
        frame = window.requestAnimationFrame(tick);
      };
      tick();
    }

    document.getElementById('scan-btn').onclick = startScan;
    document.getElementById('scan-stop').onclick = stopScan;
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopScan(); });

    function renderList() {
      const el = document.getElementById('rest-pick-list');
      if (!list) return;
      const shown = list
        .filter((r) => String(r.name).toLowerCase().includes(query))
        .sort((a, b) => (b.id === lastRid) - (a.id === lastRid) || String(a.name).localeCompare(String(b.name)));
      el.innerHTML = shown.length
        ? shown
            .map(
              (r) => `
                <button type="button" class="rest-pick" data-pick="${esc(r.id)}">
                  ${r.logo ? `<img src="${esc(r.logo)}" alt="" />` : `<span class="rest-pick-letter">${esc(String(r.name).charAt(0))}</span>`}
                  <span class="rest-pick-name">${esc(r.name)}</span>
                  ${r.id === lastRid ? '<span class="meta-label">Last visited</span>' : ''}
                </button>`
            )
            .join('')
        : '<p class="muted-copy">No restaurant found.</p>';
      el.querySelectorAll('[data-pick]').forEach((b) => {
        b.onclick = () => open(b.getAttribute('data-pick'));
      });
    }

    document.getElementById('rest-search').addEventListener('input', (e) => {
      query = e.target.value.trim().toLowerCase();
      renderList();
    });

    if (window.ORDER_NOW_DIRECTORY) {
      window.ORDER_NOW_DIRECTORY((items) => { list = items; renderList(); });
    } else {
      document.getElementById('rest-pick-list').innerHTML = '<p class="muted-copy">Could not load restaurants. Check your connection.</p>';
    }
  }

  function renderNotFound() {
    hideHeaderControls();
    document.getElementById('app-root').innerHTML = `
      <section class="container-narrow">
        <div class="card" style="text-align:center;padding:36px">
          <p class="meta-label">Restaurant not found</p>
          <h1 class="page-title" style="font-size:26px">We could not find "${esc(CTX.rid)}"</h1>
          <p class="muted-copy">This QR code may be outdated or the restaurant is no longer active. Please ask your server for help.</p>
        </div>
      </section>
    `;
  }

  // ---------- Platform owner console (create restaurants + QR codes) ----------
  function slugify(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30);
  }

  function randDigits(n) {
    return Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('');
  }

  function makeQrPng(text, name, size) {
    const tmp = document.createElement('div');
    tmp.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(tmp);
    renderQrInto(tmp, text, size);
    const src = tmp.querySelector('canvas');
    let url = null;
    if (src) {
      const pad = 48;
      const extra = 110;
      const out = document.createElement('canvas');
      out.width = src.width + pad * 2;
      out.height = src.height + pad * 2 + extra;
      const g = out.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, out.width, out.height);
      g.drawImage(src, pad, pad);
      g.fillStyle = '#132B1D';
      g.textAlign = 'center';
      g.font = '600 34px Georgia, serif';
      g.fillText(name, out.width / 2, src.height + pad + 62, out.width - 40);
      g.font = '500 18px sans-serif';
      g.fillText('SCAN · ORDER · EARN', out.width / 2, src.height + pad + 98);
      url = out.toDataURL('image/png');
    }
    tmp.remove();
    return url;
  }

  function fileToLogo(file, cb) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 192;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const g = c.getContext('2d');
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, size, size);
        const side = Math.min(img.width, img.height);
        g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        let url = c.toDataURL('image/png');
        if (url.length > 120000) url = c.toDataURL('image/jpeg', 0.82);
        cb(url);
      };
      img.onerror = () => cb(null);
      img.src = reader.result;
    };
    reader.onerror = () => cb(null);
    reader.readAsDataURL(file);
  }

  function startPlatform() {
    hideHeaderControls();
    const root = document.getElementById('app-root');
    const btn = document.getElementById('header-primary-btn');
    document.title = 'Order Now — Platform';

    const newDraft = () => ({ name: '', slug: '', staffCode: randDigits(4), menuPass: randDigits(8), logo: '', primaryColor: DEFAULT_PRIMARY, bgColor: DEFAULT_BG });

    function loadPlatformStore() {
      try {
        const parsed = JSON.parse(localStorage.getItem(STORE_KEY));
        if (parsed && Array.isArray(parsed.restaurants)) return parsed;
      } catch { /* ignore */ }
      return { restaurants: [] };
    }

    const pui = {
      authed: localStorage.getItem(PLATFORM_AUTH_KEY) === 'true',
      error: null,
      notice: null,
      slugEdited: false,
      pendingLogos: {},
      draft: newDraft(),
      store: loadPlatformStore(),
    };

    function savePlatform() {
      localStorage.setItem(STORE_KEY, JSON.stringify(pui.store));
      if (channel) channel.postMessage({ type: 'sync', event: null });
    }

    function renderP() {
      if (pui.authed) renderDash();
      else renderLogin();
    }

    function renderLogin() {
      btn.style.display = 'none';
      root.innerHTML = `
        <section class="container-narrow">
          <div class="card">
            <p class="meta-label">Order Now · Platform Owner</p>
            <h1 class="page-title" style="font-size:26px">Restaurants Console</h1>
            <p class="muted-copy">Create restaurants and get a dedicated QR code for each one.</p>
            <form id="platform-login-form" class="form-stack">
              <div>
                <label class="field-label" for="platform-pass">Platform password</label>
                <input id="platform-pass" type="password" required class="input font-mono" placeholder="Enter platform password" />
              </div>
              ${pui.error ? `<div class="form-error">${esc(pui.error)}</div>` : ''}
              <button type="submit" class="btn-forest">Unlock</button>
            </form>
          </div>
        </section>
      `;
      document.getElementById('platform-login-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = document.getElementById('platform-pass').value;
        if (v === PLATFORM_PASSWORD) {
          pui.authed = true;
          pui.error = null;
          localStorage.setItem(PLATFORM_AUTH_KEY, 'true');
          renderP();
        } else {
          pui.error = 'Wrong platform password.';
          renderLogin();
        }
      });
    }

    function renderDash() {
      btn.style.display = '';
      btn.textContent = 'Sign out';
      btn.onclick = () => {
        pui.authed = false;
        localStorage.removeItem(PLATFORM_AUTH_KEY);
        renderP();
      };

      const list = pui.store.restaurants;
      const d = pui.draft;

      root.innerHTML = `
        <section class="container">
          <div class="section-header">
            <div>
              <p class="meta-label">Platform Owner · One QR code per restaurant</p>
              <h1 class="page-title">Restaurants (${list.length})</h1>
            </div>
          </div>

          <form id="create-rest-form" class="card form-stack" style="margin-top:24px">
            <h2 class="font-display" style="margin:0;font-size:20px">Add a restaurant</h2>
            <div class="grid-2">
              <div>
                <label class="field-label" for="rest-name">Restaurant name</label>
                <input id="rest-name" type="text" required class="input" placeholder="e.g. Café De Hoek" value="${esc(d.name)}" />
              </div>
              <div>
                <label class="field-label" for="rest-slug">Link name (letters, numbers, dashes)</label>
                <input id="rest-slug" type="text" required class="input font-mono" placeholder="cafe-de-hoek" value="${esc(d.slug)}" />
              </div>
            </div>
            <div class="grid-2">
              <div>
                <label class="field-label" for="rest-staff">Staff code (staff logs in with name "admin" + this code)</label>
                <input id="rest-staff" type="text" required class="input font-mono" value="${esc(d.staffCode)}" />
              </div>
              <div>
                <label class="field-label" for="rest-menupass">Menu editor password</label>
                <input id="rest-menupass" type="text" required class="input font-mono" value="${esc(d.menuPass)}" />
              </div>
            </div>
            <div>
              <label class="field-label">Logo (shown in phone notifications &amp; header)</label>
              <div class="logo-row">
                ${d.logo ? `<img class="rest-logo-prev" src="${esc(d.logo)}" alt="" />` : ''}
                <label class="upload-label">
                  Upload logo
                  <input id="rest-logo" type="file" accept="image/*" class="hidden" />
                </label>
              </div>
            </div>
            <div class="color-row">
              <label class="field-label">Main color (instead of green)
                <input id="rest-primary" type="color" class="color-input" value="${esc(d.primaryColor)}" />
              </label>
              <label class="field-label">Background (instead of white)
                <input id="rest-bg" type="color" class="color-input" value="${esc(d.bgColor)}" />
              </label>
            </div>
            <p id="rest-url-preview" class="meta-label font-mono" style="word-break:break-all">${esc(appUrl('?r=' + (d.slug || 'your-restaurant')))}</p>
            ${pui.error ? `<div class="form-error">${esc(pui.error)}</div>` : ''}
            <button type="submit" class="btn-forest" style="width:auto;align-self:flex-start">Create restaurant &amp; QR</button>
          </form>

          ${pui.notice ? `<div class="added-banner"><span>${esc(pui.notice)}</span></div>` : ''}

          <div class="editor-grid">
            ${list
              .map((r) => `
                <div class="card" data-rest-card="${esc(r.id)}">
                  <div class="rest-top">
                    <div id="pqr-${esc(r.id)}" class="rest-qr"></div>
                    <div style="min-width:0;flex:1">
                      <h3 class="font-display" style="margin:0;font-size:20px">${esc(r.name)}</h3>
                      <p class="meta-label font-mono" style="margin-top:4px;word-break:break-all">${esc(appUrl('?r=' + r.id))}</p>
                      <div class="rest-actions">
                        <button type="button" class="btn-forest-sm" data-rest-dl="${esc(r.id)}">Download QR</button>
                        <button type="button" class="btn-outline" style="height:36px;font-size:12px" data-rest-print="${esc(r.id)}">Print</button>
                        <button type="button" class="btn-outline" style="height:36px;font-size:12px" data-rest-copy="${esc(r.id)}">Copy link</button>
                        <a class="btn-outline" style="height:36px;font-size:12px;text-decoration:none" target="_blank" rel="noopener" href="${esc(appUrl('?r=' + r.id))}">Open</a>
                      </div>
                    </div>
                  </div>
                  <div class="grid-2" style="margin-top:14px;gap:10px">
                    <div>
                      <label class="field-label">Name</label>
                      <input type="text" class="input" style="height:38px" data-rf="name" value="${esc(r.name)}" />
                    </div>
                    <div>
                      <label class="field-label">Staff code</label>
                      <input type="text" class="input font-mono" style="height:38px" data-rf="staffCode" value="${esc(r.staffCode)}" />
                    </div>
                  </div>
                  <div style="margin-top:10px">
                    <label class="field-label">Menu editor password</label>
                    <input type="text" class="input font-mono" style="height:38px" data-rf="menuPass" value="${esc(r.menuPass)}" />
                  </div>
                  <div style="margin-top:10px">
                    <label class="field-label">Logo (phone notifications &amp; header)</label>
                    <div class="logo-row">
                      <img class="rest-logo-prev" alt="" ${r.logo ? `src="${esc(r.logo)}"` : 'style="display:none"'} />
                      <label class="upload-label">
                        Upload logo
                        <input type="file" accept="image/*" class="hidden" data-rest-logo="${esc(r.id)}" />
                      </label>
                      <button type="button" class="btn-outline" style="height:38px;font-size:12px" data-rest-logo-rm="${esc(r.id)}">Remove</button>
                    </div>
                  </div>
                  <div class="color-row" style="margin-top:10px">
                    <label class="field-label">Main color
                      <input type="color" class="color-input" data-rf="primaryColor" value="${esc(r.primaryColor || DEFAULT_PRIMARY)}" />
                    </label>
                    <label class="field-label">Background
                      <input type="color" class="color-input" data-rf="bgColor" value="${esc(r.bgColor || DEFAULT_BG)}" />
                    </label>
                    <button type="button" class="btn-outline" data-rest-colors-reset>Default colors</button>
                  </div>
                  <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);display:flex;justify-content:flex-end;gap:8px">
                    <button type="button" class="btn-outline" style="height:36px;color:var(--red)" data-rest-del="${esc(r.id)}">Delete</button>
                    <button type="button" class="btn-forest-sm" data-rest-save="${esc(r.id)}">Save</button>
                  </div>
                </div>
              `)
              .join('')}
          </div>
        </section>
      `;

      list.forEach((r) => {
        renderQrInto(document.getElementById(`pqr-${r.id}`), appUrl('?r=' + r.id), 120);
      });

      const nameInput = document.getElementById('rest-name');
      const slugInput = document.getElementById('rest-slug');
      const staffInput = document.getElementById('rest-staff');
      const passInput = document.getElementById('rest-menupass');
      const preview = document.getElementById('rest-url-preview');
      const updatePreview = () => {
        preview.textContent = appUrl('?r=' + (pui.draft.slug || 'your-restaurant'));
      };
      nameInput.addEventListener('input', () => {
        pui.draft.name = nameInput.value;
        if (!pui.slugEdited) {
          pui.draft.slug = slugify(nameInput.value);
          slugInput.value = pui.draft.slug;
        }
        updatePreview();
      });
      slugInput.addEventListener('input', () => {
        pui.slugEdited = true;
        pui.draft.slug = slugify(slugInput.value);
        updatePreview();
      });
      staffInput.addEventListener('input', () => { pui.draft.staffCode = staffInput.value; });
      passInput.addEventListener('input', () => { pui.draft.menuPass = passInput.value; });
      document.getElementById('rest-logo').addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        fileToLogo(f, (url) => {
          if (url) {
            pui.draft.logo = url;
            renderDash();
          }
        });
      });

      document.getElementById('rest-primary').addEventListener('input', (e) => { pui.draft.primaryColor = e.target.value; });
      document.getElementById('rest-bg').addEventListener('input', (e) => { pui.draft.bgColor = e.target.value; });
      document.querySelectorAll('[data-rest-colors-reset]').forEach((b) => {
        b.addEventListener('click', () => {
          const card = b.closest('[data-rest-card]');
          card.querySelector('[data-rf="primaryColor"]').value = DEFAULT_PRIMARY;
          card.querySelector('[data-rf="bgColor"]').value = DEFAULT_BG;
        });
      });

      document.getElementById('create-rest-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const name = pui.draft.name.trim();
        const slug = slugify(pui.draft.slug || name);
        const staffCode = pui.draft.staffCode.trim();
        const menuPass = pui.draft.menuPass.trim();
        if (!name || !slug || !staffCode || !menuPass) {
          pui.error = 'Please fill in every field.';
          renderDash();
          return;
        }
        if (pui.store.restaurants.some((r) => r.id === slug)) {
          pui.error = 'This link name is already used by another restaurant.';
          renderDash();
          return;
        }
        const rec = {
          id: slug,
          name,
          staffCode,
          menuPass,
          appUrl: appUrl('?r=' + slug),
          primaryColor: pui.draft.primaryColor,
          bgColor: pui.draft.bgColor,
          createdAt: new Date().toISOString(),
        };
        if (contrast(rec.primaryColor, rec.bgColor) < 3) {
          pui.error = 'These two colors are too close: text would be unreadable. Pick a stronger contrast.';
          renderDash();
          return;
        }
        if (pui.draft.logo) rec.logo = pui.draft.logo;
        pui.store.restaurants.unshift(rec);
        pui.error = null;
        pui.notice = `Created "${name}". Download its QR code below and give it to the restaurant.`;
        pui.draft = newDraft();
        pui.slugEdited = false;
        savePlatform();
        renderDash();
      });

      const findRest = (id) => pui.store.restaurants.find((r) => r.id === id);

      document.querySelectorAll('[data-rest-dl]').forEach((b) => {
        b.addEventListener('click', () => {
          const r = findRest(b.getAttribute('data-rest-dl'));
          if (!r) return;
          const url = makeQrPng(appUrl('?r=' + r.id), r.name, 512);
          if (!url) return;
          const a = document.createElement('a');
          a.href = url;
          a.download = `${r.id}-qr.png`;
          document.body.appendChild(a);
          a.click();
          a.remove();
        });
      });

      document.querySelectorAll('[data-rest-print]').forEach((b) => {
        b.addEventListener('click', () => {
          const r = findRest(b.getAttribute('data-rest-print'));
          if (!r) return;
          const url = makeQrPng(appUrl('?r=' + r.id), r.name, 512);
          if (!url) return;
          const w = window.open('', '_blank');
          if (!w) {
            alert('Please allow pop-ups to print the QR code.');
            return;
          }
          w.document.write(
            `<!doctype html><title>${esc(r.name)} QR</title><body style="margin:0;display:flex;justify-content:center"><img src="${url}" style="max-width:100%;height:auto" onload="setTimeout(function(){window.print()},200)"></body>`
          );
          w.document.close();
        });
      });

      document.querySelectorAll('[data-rest-copy]').forEach((b) => {
        b.addEventListener('click', () => {
          const r = findRest(b.getAttribute('data-rest-copy'));
          if (!r || !navigator.clipboard) return;
          navigator.clipboard.writeText(appUrl('?r=' + r.id)).then(() => {
            pui.notice = `Link for "${r.name}" copied.`;
            renderDash();
          }).catch(() => {});
        });
      });

      document.querySelectorAll('[data-rest-save]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-rest-save');
          const r = findRest(id);
          const card = document.querySelector(`[data-rest-card="${id}"]`);
          if (!r || !card) return;
          const name = card.querySelector('[data-rf="name"]').value.trim();
          const staffCode = card.querySelector('[data-rf="staffCode"]').value.trim();
          const menuPass = card.querySelector('[data-rf="menuPass"]').value.trim();
          if (!name || !staffCode || !menuPass) {
            pui.error = 'Name, staff code and menu password cannot be empty.';
            renderDash();
            return;
          }
          const primaryColor = card.querySelector('[data-rf="primaryColor"]').value;
          const bgColor = card.querySelector('[data-rf="bgColor"]').value;
          if (contrast(primaryColor, bgColor) < 3) {
            alert('These two colors are too close: text would be unreadable.');
            return;
          }
          r.appUrl = appUrl('?r=' + r.id);
          r.primaryColor = primaryColor;
          r.bgColor = bgColor;
          r.name = name;
          r.staffCode = staffCode;
          r.menuPass = menuPass;
          if (Object.prototype.hasOwnProperty.call(pui.pendingLogos, id)) {
            if (pui.pendingLogos[id]) r.logo = pui.pendingLogos[id];
            else delete r.logo;
            delete pui.pendingLogos[id];
          }
          pui.error = null;
          pui.notice = `Saved "${name}".`;
          savePlatform();
          renderDash();
        });
      });

      document.querySelectorAll('[data-rest-logo]').forEach((inp) => {
        inp.addEventListener('change', (e) => {
          const id = inp.getAttribute('data-rest-logo');
          const f = e.target.files && e.target.files[0];
          if (!f) return;
          fileToLogo(f, (url) => {
            if (!url) return;
            pui.pendingLogos[id] = url;
            const prev = document.querySelector(`[data-rest-card="${id}"] .rest-logo-prev`);
            if (prev) {
              prev.src = url;
              prev.style.display = '';
            }
            pui.notice = 'Logo ready. Press Save to apply it.';
          });
        });
      });

      document.querySelectorAll('[data-rest-logo-rm]').forEach((b) => {
        b.addEventListener('click', () => {
          const id = b.getAttribute('data-rest-logo-rm');
          pui.pendingLogos[id] = '';
          const prev = document.querySelector(`[data-rest-card="${id}"] .rest-logo-prev`);
          if (prev) prev.style.display = 'none';
        });
      });

      document.querySelectorAll('[data-rest-del]').forEach((b) => {
        b.addEventListener('click', () => {
          const r = findRest(b.getAttribute('data-rest-del'));
          if (!r) return;
          if (!window.confirm(`Delete "${r.name}"? Its QR code will stop working.`)) return;
          pui.store.restaurants = pui.store.restaurants.filter((x) => x.id !== r.id);
          pui.notice = `Deleted "${r.name}".`;
          savePlatform();
          renderDash();
        });
      });
    }

    if (channel) {
      channel.onmessage = () => {
        pui.store = loadPlatformStore();
        renderP();
      };
    }
    window.addEventListener('storage', (e) => {
      if (e.key === STORE_KEY) {
        pui.store = loadPlatformStore();
        renderP();
      }
    });

    renderP();
  }

  if (CTX.platform) {
    startPlatform();
    return;
  }
  if (!CTX.rid) {
    renderLanding();
    return;
  }
  if (!loadInfo()) {
    renderNotFound();
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  const initialTable = Number(urlParams.get('table'));

  const ui = {
    info: loadInfo(),
    store: loadStore(),
    isStaffMode: localStorage.getItem(STAFF_KEY) === 'true',
    menuEditorUnlocked: false,
    menuEditorError: null,
    menuEditorNotice: null,
    showNewMenuForm: false,
    customerTab: urlParams.get('view') === 'wallet' ? 'wallet' : urlParams.get('view') === 'order' ? 'order' : 'guest',
    staffTab: 'floor',
    scannedTableNumber: Number.isInteger(initialTable) && initialTable >= 1 ? initialTable : 1,
    activeSessionId: localStorage.getItem(SESSION_KEY),
    activeCustomerId: localStorage.getItem(CUSTOMER_KEY),
    categoryFilter: 'All',
    cart: [],
    addedNotice: null,
    orderFeedback: null,
    retentionFeedback: null,
    customRetentionMsg: 'Would you like to visit us today?',
    banner: null,
    prepMinutesDraft: {},
    countdownIntervalId: null,
    formState: {
      name: '',
      phone: '',
      partySize: 2,
      error: null,
    },
  };

  function handleSyncEvent(ev) {
    if (!ev) return;
    if (ev.type === 'session:verified' && !ui.isStaffMode && ev.sessionId === ui.activeSessionId) {
      ui.banner = {
        title: `Table ${padTable(ev.tableNumber)} Verified`,
        body: 'Your server confirmed your table. The menu is unlocked and visit points were added.',
      };
      firePhoneNotification('Order Now Verified', `Table ${padTable(ev.tableNumber)} is unlocked.`);
    } else if (ev.type === 'order:updated' && !ui.isStaffMode && ev.sessionId === ui.activeSessionId) {
      if (ev.status === 'preparing') {
        const mins = ev.estimatedMinutes || 15;
        ui.banner = {
          title: 'They are preparing your order',
          body: `It will be done in ${mins} ${mins === 1 ? 'minute' : 'minutes'}.`,
        };
        firePhoneNotification('Order Now · Preparing Order', `It will be done in ${mins} minutes.`);
      } else if (ev.status === 'served') {
        ui.banner = {
          title: `Table ${padTable(ev.tableNumber)} · Order Served`,
          body: 'Your order is ready and served! You can order more anytime or view your Wallet Pass.',
        };
        firePhoneNotification('Order Now · Order Served', 'Your order is ready!');
      }
    } else if (ev.type === 'notification:sent') {
      if (ui.isStaffMode || ev.customerId === ui.activeCustomerId) {
        ui.banner = {
          title: `${ev.customerName} · ${ev.title}`,
          body: ev.message,
          actionLabel: ui.isStaffMode ? null : 'Open Wallet',
        };
        if (!ui.isStaffMode) firePhoneNotification(ev.title, ev.message, ev.id);
      }
    } else if (ev.type === 'notification:batch' && Array.isArray(ev.items)) {
      const match = ui.isStaffMode
        ? ev.items[0]
        : ev.items.find((n) => n.customerId === ui.activeCustomerId);
      if (match) {
        ui.banner = {
          title: ui.isStaffMode ? `${ev.items.length} Return Alerts Sent` : match.title,
          body: match.message,
          actionLabel: ui.isStaffMode ? null : 'Open Wallet',
        };
        if (!ui.isStaffMode) firePhoneNotification(match.title, match.message, match.id);
      }
    }
  }

  if (channel) {
    channel.onmessage = (evt) => {
      ui.info = loadInfo() || ui.info;
      ui.store = loadStore();
      handleSyncEvent(evt.data && evt.data.event);
      render();
    };
  }

  window.addEventListener('storage', (e) => {
    if (e.key === STORE_KEY || e.key === INFO_KEY) {
      ui.info = loadInfo() || ui.info;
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

  function daysAway(iso) {
    return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
  }

  function getTables() {
    return Array.isArray(ui.store.tables) && ui.store.tables.length > 0
      ? ui.store.tables
      : DEFAULT_TABLES;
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

  function getActiveWaitingOrder(sess) {
    if (!sess) return null;
    return (
      ui.store.orders.find(
        (o) => o.sessionId === sess.id && (o.status === 'placed' || o.status === 'preparing')
      ) || null
    );
  }

  function isStaffCredentials(name, phone) {
    const code = String((ui.info && ui.info.staffCode) || '').replace(/\s+/g, '');
    return Boolean(code) && name.trim().toLowerCase() === 'admin' && phone.replace(/\s+/g, '') === code;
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
    const isVerified = Boolean(sess && sess.status === 'verified');
    const waitingOrder = getActiveWaitingOrder(sess);
    const totalCart = ui.cart.reduce((s, e) => s + e.quantity, 0);
    const menuLabel = waitingOrder ? 'Order Status' : isVerified ? 'Table Menu' : 'Table Check-In';
    const orderLabel = totalCart > 0 ? `My Order (${totalCart})` : 'My Order';

    if (ui.isStaffMode) {
      const items = [
        { id: 'floor', label: 'Check-ins & Orders' },
        { id: 'retention', label: '4-Day Retention' },
        { id: 'qrs', label: 'Universal QR' },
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
      primaryBtn.style.display = '';
    } else {
      const items = [{ id: 'guest', label: menuLabel }];
      if (isVerified && !waitingOrder) items.push({ id: 'order', label: orderLabel });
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
      primaryBtn.textContent = isVerified ? `Table ${padTable(sess.tableNumber)} Active` : 'Choose Table';
      primaryBtn.style.display = isVerified ? '' : 'none';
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
        ui.customerTab = 'guest';
        render();
        const sel = document.getElementById('table-select');
        if (sel) {
          sel.focus();
          sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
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
          <p class="meta-label" style="font-weight:600;color:#ffffff">${esc(ui.banner.title)}</p>
          <p class="muted-copy" style="margin-top:2px;color:rgba(255,255,255,0.9)">${esc(ui.banner.body)}</p>
        </div>
        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0">
          ${
            ui.banner.actionLabel
              ? `<button type="button" id="banner-action-btn" class="btn-outline" style="height:34px;border-color:#ffffff;color:var(--forest);background:#ffffff;font-weight:600">${esc(ui.banner.actionLabel)}</button>`
              : ''
          }
          <button type="button" id="dismiss-banner-btn" class="icon-btn" style="background:rgba(255,255,255,0.14);border-color:rgba(255,255,255,0.3);color:#ffffff" aria-label="Dismiss">✕</button>
        </div>
      </div>
    `;
    const actionBtn = document.getElementById('banner-action-btn');
    if (actionBtn) {
      actionBtn.onclick = () => {
        ui.customerTab = 'wallet';
        ui.banner = null;
        render();
      };
    }
    document.getElementById('dismiss-banner-btn').onclick = () => {
      ui.banner = null;
      renderBanner();
    };
  }

  function renderCheckInView(root) {
    const tables = getTables();
    if (!tables.some((t) => t.number === ui.scannedTableNumber)) {
      ui.scannedTableNumber = tables[0].number;
    }
    const staffTyped = isStaffCredentials(ui.formState.name, ui.formState.phone);

    root.innerHTML = `
      <section class="container-narrow">
        <div class="card">
          <p class="meta-label">${esc(ui.info.name)} · Table Check-In</p>
          <h1 class="page-title">Choose your table and verify with your server</h1>
          <p class="muted-copy">
            Enter your table number, name, and phone number to unlock the menu and your Loyalty Wallet.
          </p>

          <form id="checkin-form" class="form-stack">
            <div id="table-party-grid" class="grid-2 ${staffTyped ? 'dimmed-fields' : ''}">
              <div>
                <label class="field-label" for="table-select">Table Number</label>
                <select id="table-select" class="select font-mono" ${staffTyped ? 'disabled' : ''}>
                  ${tables
                    .map(
                      (t) =>
                        `<option value="${t.number}" ${t.number === ui.scannedTableNumber ? 'selected' : ''}>${t.label} — ${esc(t.zone)} (${t.seats} seats)</option>`
                    )
                    .join('')}
                </select>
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
          <p style="margin:14px 0 0;text-align:center"><a class="link-btn" href="?home=1">Change restaurant / Scan QR</a></p>
        </div>
      </section>
    `;

    const nameInput = document.getElementById('guest-name');
    const phoneInput = document.getElementById('guest-phone');
    const tableSelect = document.getElementById('table-select');
    const partySelect = document.getElementById('party-size');
    const submitBtn = document.getElementById('checkin-submit-btn');
    const tpGrid = document.getElementById('table-party-grid');

    function syncCredentialFields() {
      ui.formState.name = nameInput.value;
      ui.formState.phone = phoneInput.value;
      const staffNow = isStaffCredentials(ui.formState.name, ui.formState.phone);
      tableSelect.disabled = staffNow;
      partySelect.disabled = staffNow;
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

      if (!enteredName || enteredPhone.length < 5) {
        ui.formState.error = 'Please enter your full name and a valid phone number.';
        render();
        return;
      }

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'default'
      ) {
        Notification.requestPermission().then(() => enablePush(customer.id)).catch(() => {});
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
      enablePush(customer.id);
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

  function renderOrderWaitingView(root, sess, order) {
    const estMins = order.estimatedMinutes || 15;
    const isPreparing = order.status === 'preparing';

    function formatRemaining() {
      if (!isPreparing || !order.preparingStartedAt) return '';
      const target = new Date(order.preparingStartedAt).getTime() + estMins * 60000;
      const diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
      if (diff <= 0) return 'Ready any moment now';
      const mm = Math.floor(diff / 60);
      const ss = diff % 60;
      return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} remaining`;
    }

    root.innerHTML = `
      <section class="container-medium" style="max-width:680px">
        <div class="card">
          <div class="pending-head">
            <div>
              <p class="meta-label" style="color:var(--forest);font-weight:600">Order Sent · Table ${padTable(sess.tableNumber)}</p>
              <h1 class="page-title">${isPreparing ? 'They are preparing your order' : 'Waiting for Kitchen Confirmation'}</h1>
            </div>
            <div class="lock-badge" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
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
              <p class="meta-label">Estimated Time</p>
              <p class="stat-value font-mono" style="color:var(--forest)">${isPreparing ? `${estMins} minutes` : 'Pending...'}</p>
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
            ${
              isPreparing
                ? `
                  <p class="wait-en">They are preparing your order.</p>
                  <p class="wait-fr" style="color:var(--forest);font-weight:600">It will be done in ${estMins} ${estMins === 1 ? 'minute' : 'minutes'}.</p>
                  <p id="order-countdown-label" class="font-mono meta-label" style="margin-top:8px">${esc(formatRemaining())}</p>
                `
                : `
                  <p class="wait-en">Your order has been sent to the cashier &amp; kitchen.</p>
                  <p class="wait-fr">Please wait a moment while they confirm preparation time.</p>
                `
            }
          </div>

          <div style="margin-top:16px;padding:14px;border-radius:12px;border:1px solid var(--border);background:var(--bg)">
            <p class="meta-label" style="font-weight:600">Items in your active order</p>
            <ul style="margin:8px 0 0;padding:0;list-style:none;font-size:13px">
              ${order.items
                .map(
                  (it) => `
                    <li style="display:flex;justify-content:space-between;margin-top:4px">
                      <span>${it.quantity}× ${esc(it.name)} ${it.redeemedWithPoints ? '<strong style="color:var(--amber)">(Bought with Points)</strong>' : ''}</span>
                      <span class="font-mono meta-label">${it.redeemedWithPoints ? `-${it.pointsSpent} pts` : `${(it.unitPrice * it.quantity).toFixed(2)} TND`}</span>
                    </li>
                  `
                )
                .join('')}
            </ul>
          </div>

          <div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--border);display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <button type="button" id="waiting-leave-table" class="btn-outline">Leave Table</button>
            <button type="button" id="waiting-open-wallet" class="btn-forest" style="width:auto">View My Wallet Pass</button>
          </div>
        </div>
      </section>
    `;

    if (isPreparing) {
      ui.countdownIntervalId = window.setInterval(() => {
        const el = document.getElementById('order-countdown-label');
        if (el) el.textContent = formatRemaining();
      }, 1000);
    }

    document.getElementById('waiting-leave-table').onclick = resetSession;
    document.getElementById('waiting-open-wallet').onclick = () => {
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
            Our floor server marked Table ${sess.tableNumber} as unoccupied. Please choose your correct table number and check in again.
          </p>
          <button type="button" id="rejected-reset-btn" class="btn-forest" style="width:auto;margin-top:20px">Choose Correct Table</button>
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
          ? `Added Free ${item.name} (Points) to My Order.`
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
    const availablePts = (cust ? cust.points : 0) - pointsSpent;
    const rates = getEarnRates(cust ? cust.tier : 'Guest');
    const pointsEarn = Math.round(cashTotal * rates.ptsPerTnd);
    const pointRewards = ui.store.menuItems.filter((m) =>
      m.walletEligible !== undefined
        ? m.walletEligible
        : m.category === 'Drinks' || m.category === 'Patisserie'
    );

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
          <div style="display:flex;flex-direction:column;gap:20px">
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:14px;border-bottom:1px solid var(--border)">
                <h2 class="font-display" style="margin:0;font-size:20px">Current Order Tray</h2>
                <span class="font-mono meta-label">${totalCart} ${totalCart === 1 ? 'item' : 'items'}</span>
              </div>

              ${
                ui.cart.length === 0
                  ? `<div style="padding:32px 0;text-align:center">
                       <p class="muted-copy">Your order tray is empty. Browse the menu or buy a reward with your points below.</p>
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
                                         ? `Bought with Points · -${e.item.pointsCost * e.quantity} pts`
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

            ${
              pointRewards.length > 0
                ? `
                  <div class="card">
                    <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:12px;border-bottom:1px solid var(--border)">
                      <h2 class="font-display" style="margin:0;font-size:19px">Buy with Points</h2>
                      <span class="font-mono meta-label" style="color:var(--forest);font-weight:600">${availablePts} pts available</span>
                    </div>
                    <p class="muted-copy" style="font-size:12px">Items below can be bought with your points and added straight to your order.</p>
                    <div class="points-rewards-grid">
                      ${pointRewards
                        .map((item) => {
                          const canAfford = availablePts >= item.pointsCost;
                          const safeImg = isSafeImageSource(item.image) ? item.image : './images/drink_mint_citrus.jpg';
                          return `
                            <div style="border:1px solid var(--border);border-radius:12px;background:var(--bg);padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:10px">
                              <div style="display:flex;align-items:center;gap:10px">
                                <img src="${esc(safeImg)}" alt="${esc(item.name)}" style="width:54px;height:54px;border-radius:8px;object-fit:cover;flex-shrink:0" />
                                <div style="min-width:0">
                                  <p style="margin:0;font-size:11px;font-weight:600;color:var(--amber)">Bought with Points</p>
                                  <p style="margin:2px 0 0;font-size:13px;font-weight:600">${esc(item.name)}</p>
                                  <p class="font-mono meta-label">${item.pointsCost} pts</p>
                                </div>
                              </div>
                              <button type="button" class="btn-forest-sm" style="width:100%" data-order-pts-add="${esc(item.id)}" ${canAfford ? '' : 'disabled'}>
                                ${canAfford ? `Add Free (${item.pointsCost} pts)` : `Need ${item.pointsCost} pts`}
                              </button>
                            </div>
                          `;
                        })
                        .join('')}
                    </div>
                  </div>
                `
                : ''
            }
          </div>

          <div class="card">
            <h2 class="font-display" style="margin:0;padding-bottom:14px;border-bottom:1px solid var(--border);font-size:20px">Sent Kitchen Orders</h2>
            ${
              sessionOrders.length === 0
                ? `<p class="muted-copy" style="padding:20px 0">Orders you send to the kitchen appear live here.</p>`
                : sessionOrders
                    .map(
                      (o) => `
                        <div style="padding:14px 0;border-bottom:1px solid var(--border)">
                          <div style="display:flex;justify-content:space-between;font-size:12px">
                            <span class="font-mono meta-label">${new Date(o.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            <strong style="text-transform:capitalize;color:${o.status === 'served' ? 'var(--green)' : 'var(--forest)'}">
                              ${o.status === 'preparing' && o.estimatedMinutes ? `Preparing (${o.estimatedMinutes}m)` : esc(o.status)}
                            </strong>
                          </div>
                          <ul style="margin:8px 0 0;padding:0;list-style:none;font-size:12px;color:var(--muted)">
                            ${o.items
                              .map(
                                (it) =>
                                  `<li style="display:flex;justify-content:space-between;margin-top:4px">
                                     <span>${it.quantity}× ${esc(it.name)} ${it.redeemedWithPoints ? '<strong style="color:var(--amber)">(Points)</strong>' : ''}</span>
                                     <span class="font-mono">${it.redeemedWithPoints ? 'POINTS' : `${(it.unitPrice * it.quantity).toFixed(2)} TND`}</span>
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

    document.querySelectorAll('[data-order-pts-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = ui.store.menuItems.find((m) => m.id === btn.getAttribute('data-order-pts-add'));
        if (!item || availablePts < item.pointsCost) return;
        const existing = ui.cart.find((e) => e.item.id === item.id && e.redeemedWithPoints === true);
        if (existing) {
          existing.quantity += 1;
        } else {
          ui.cart.push({ item, quantity: 1, redeemedWithPoints: true });
        }
        render();
      });
    });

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
          estimatedMinutes: null,
          preparingStartedAt: null,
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
            points: -pointsSpent,
            description: `Bought reward items with points at Table ${padTable(sess.tableNumber)}`,
            createdAt: new Date().toISOString(),
          });
        }
        ui.store.orders.unshift(order);
        ui.cart = [];
        ui.addedNotice = null;
        ui.orderFeedback = null;
        ui.customerTab = 'guest';
        saveStore(ui.store, { type: 'order:placed', sessionId: sess.id });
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
            <p class="muted-copy">Check in with your name and phone number at any table to open your Wallet Pass.</p>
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
    const waitingOrder = getActiveWaitingOrder(sess);
    const canSpendPoints = isVerified && !waitingOrder;
    const pointsInCart = ui.cart.reduce(
      (s, e) => s + (e.redeemedWithPoints ? e.item.pointsCost * e.quantity : 0),
      0
    );
    const availablePts = cust.points - pointsInCart;
    const notifPerm = typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported';

    root.innerHTML = `
      <section class="container">
        <div class="section-header">
          <div>
            <p class="meta-label">Digital Loyalty Wallet Pass</p>
            <h1 class="page-title">${esc(cust.name)}</h1>
          </div>
          <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
            <p class="meta-label font-mono">Pass ${esc(cust.passCode)} · ${esc(cust.tier)} Tier</p>
            <button type="button" id="enable-phone-alerts-btn" class="btn-outline" style="height:36px;font-size:12px">
              ${notifPerm === 'granted' ? 'Phone Alerts Enabled' : 'Enable Phone Alerts'}
            </button>
          </div>
        </div>

        <div class="wallet-grid">
          <div style="display:flex;flex-direction:column;gap:20px">
            <div class="wallet-pass-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px">
                <div>
                  <p style="margin:0;font-size:11px;letter-spacing:0.18em;opacity:0.78">ORDER NOW PASS</p>
                  <p class="font-display" style="margin:8px 0 0;font-size:28px;font-weight:600">${availablePts} pts</p>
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

            ${
              cust.vouchers.length > 0
                ? `
                  <div class="card">
                    <h2 class="font-display" style="margin:0 0 10px;font-size:18px">Saved Reward Vouchers</h2>
                    ${cust.vouchers
                      .map(
                        (v) => `
                          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--border)">
                            <div>
                              <p style="margin:0;font-size:13px;font-weight:600">Free ${esc(v.itemName)}</p>
                              <p class="font-mono meta-label">${esc(v.code)} · ${v.pointsSpent} pts</p>
                            </div>
                            ${
                              v.status === 'active' && canSpendPoints
                                ? `<button type="button" class="btn-forest-sm" data-apply-voucher="${esc(v.id)}">Send to My Order</button>`
                                : `<span style="font-size:12px;font-weight:600;color:${v.status === 'used' ? 'var(--muted)' : 'var(--green)'}">${v.status === 'used' ? 'Sent to Order' : 'Wait for Menu'}</span>`
                            }
                          </div>
                        `
                      )
                      .join('')}
                  </div>
                `
                : ''
            }
          </div>

          <div style="display:flex;flex-direction:column;gap:20px">
            <div class="card">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px">
                <h2 class="font-display" style="margin:0;font-size:20px">Redeem a Free Drink or Treat</h2>
                <span class="meta-label">
                  ${!isVerified ? 'Locked until Table Menu opens' : waitingOrder ? 'Order in progress' : `Adds straight to My Order (Table ${padTable(sess.tableNumber)})`}
                </span>
              </div>

              ${
                !isVerified
                  ? `<p style="margin:0 0 14px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg);font-size:12px;color:var(--muted)">Rewards can only be added to My Order after your waiter unlocks your table menu.</p>`
                  : waitingOrder
                    ? `<p style="margin:0 0 14px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:var(--bg);font-size:12px;color:var(--muted)">Your current order is being prepared. You can redeem rewards again once it is served.</p>`
                    : ''
              }

              <div style="display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))">
                ${rewardItems
                  .map((item) => {
                    const affordable = availablePts >= item.pointsCost;
                    const disabled = !canSpendPoints || !affordable;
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
                        <button type="button" class="btn-forest-sm" data-redeem-wallet="${esc(item.id)}" ${disabled ? 'disabled' : ''}>
                          ${!isVerified ? 'Locked' : waitingOrder ? 'Waiting' : 'Add to My Order'}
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
                          <div style="margin-bottom:10px;padding:12px 14px;border-radius:10px;background:var(--forest);color:#ffffff">
                            <p style="margin:0;font-size:13px;font-weight:600;color:#ffffff">${esc(n.title)}</p>
                            <p class="muted-copy" style="margin-top:4px;color:rgba(255,255,255,0.9)">${esc(n.message)}</p>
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
      appUrl(`?r=${CTX.rid}&pass=${cust.passCode}`),
      84
    );

    document.getElementById('enable-phone-alerts-btn').onclick = async () => {
      if (!('Notification' in window)) {
        ui.banner = {
          title: 'Install the app first',
          body: 'On iPhone: tap Share, then "Add to Home Screen", open the app from your home screen, then tap Enable Phone Alerts again.',
        };
        render();
        return;
      }
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        const status = await enablePush(cust.id);
        ui.banner =
          status === 'ready'
            ? { title: 'Phone alerts active', body: 'You will get notifications from this restaurant even when the app is closed.' }
            : { title: 'Alerts active while the app is open', body: 'Background phone notifications are not configured yet.' };
        firePhoneNotification(ui.info.name, 'Phone alerts are on.');
      } else {
        ui.banner = { title: 'Alerts blocked', body: 'Allow notifications for this site in your browser settings, then try again.' };
      }
      render();
    };

    document.querySelectorAll('[data-apply-voucher]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!canSpendPoints) return;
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
          estimatedMinutes: null,
          preparingStartedAt: null,
          createdAt: new Date().toISOString(),
        });
        ui.banner = {
          title: `Free ${voucher.itemName} Sent`,
          body: `Sent to Table ${padTable(sess.tableNumber)} Kitchen.`,
        };
        ui.customerTab = 'guest';
        saveStore(ui.store, { type: 'order:placed', sessionId: sess.id });
        render();
      });
    });

    document.querySelectorAll('[data-redeem-wallet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!canSpendPoints) return;
        const item = ui.store.menuItems.find((m) => m.id === btn.getAttribute('data-redeem-wallet'));
        if (!item || availablePts < item.pointsCost) return;
        const existing = ui.cart.find((e) => e.item.id === item.id && e.redeemedWithPoints === true);
        if (existing) {
          existing.quantity += 1;
        } else {
          ui.cart.push({ item, quantity: 1, redeemedWithPoints: true });
        }
        ui.banner = {
          title: `Free ${item.name} Added to My Order`,
          body: `Bought with ${item.pointsCost} pts. Click "Send Order to Kitchen" when ready.`,
        };
        ui.customerTab = 'order';
        render();
      });
    });
  }

  function renderStaffDesk(root) {
    const tables = getTables();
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
                ? `<p class="muted-copy" style="padding:14px 0">No pending check-ins right now.</p>`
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
                <h2 class="font-display" style="margin:0;font-size:18px">Floor Tables (01–${padTable(tables.length)})</h2>
                <span class="font-mono meta-label">${verified.length} occupied</span>
              </div>
              <div class="tables-grid">
                ${tables
                  .map((t) => {
                    const occ = verified.find((s) => s.tableNumber === t.number);
                    const pend = pending.find((s) => s.tableNumber === t.number);
                    return `
                      <div class="floor-tile ${occ ? 'occupied' : pend ? 'pending' : ''}">
                        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                          <div style="min-width:0">
                            <span class="font-mono" style="font-size:13px;font-weight:600">${esc(t.label)}</span>
                            <p class="${occ ? 'status-occupied' : pend ? 'status-pending' : 'status-free'}" style="margin:3px 0 0">
                              ${occ ? 'Occupied' : pend ? 'Pending' : 'Table is Free'}
                            </p>
                          </div>
                          ${
                            occ
                              ? `<button type="button" class="free-circle-btn" title="Click to free this table" aria-label="Free ${esc(t.label)}" data-sess-action="close" data-sess-id="${esc(occ.id)}">Free</button>`
                              : ''
                          }
                        </div>
                        <p style="margin:8px 0 0;font-size:12px;opacity:0.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                          ${occ ? esc(occ.customerName) : pend ? esc(pend.customerName) : `${esc(t.zone)} · ${t.seats} seats`}
                        </p>
                      </div>
                    `;
                  })
                  .join('')}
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
                      .map((o) => {
                        const minsVal = ui.prepMinutesDraft[o.id] || o.estimatedMinutes || 15;
                        return `
                          <div style="padding:14px 0;border-bottom:1px solid var(--border)">
                            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                              <span class="font-mono meta-label"><strong style="color:var(--ink)">Table #${padTable(o.tableNumber)}</strong> · ${esc(o.customerName)}</span>
                              <div style="display:flex;align-items:center;gap:8px">
                                ${
                                  o.status === 'placed'
                                    ? `
                                      <label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--muted)">
                                        <span>Min:</span>
                                        <input type="number" min="1" max="180" value="${minsVal}" class="prep-min-input" data-prep-min-for="${esc(o.id)}" />
                                      </label>
                                      <button type="button" class="btn-amber" data-order-id="${esc(o.id)}" data-next-status="preparing">Start Preparing</button>
                                    `
                                    : o.status === 'preparing'
                                      ? `
                                        <span class="font-mono" style="font-size:12px;font-weight:600;color:var(--amber)">${o.estimatedMinutes || 15} min</span>
                                        <button type="button" class="btn-green" data-order-id="${esc(o.id)}" data-next-status="served">Mark Served</button>
                                      `
                                      : `<span style="font-size:12px;font-weight:600;color:var(--green)">Served</span>`
                                }
                              </div>
                            </div>
                            <ul style="margin:8px 0 0;padding:0;list-style:none;font-size:13px">
                              ${o.items
                                .map(
                                  (it) =>
                                    `<li style="display:flex;justify-content:space-between;margin-top:4px">
                                       <span>${it.quantity}× ${esc(it.name)} ${it.redeemedWithPoints ? '<strong style="color:var(--amber)">(Points)</strong>' : ''}</span>
                                       <span class="font-mono meta-label">${it.redeemedWithPoints ? `-${it.pointsSpent} pts` : `${(it.unitPrice * it.quantity).toFixed(2)} TND`}</span>
                                     </li>`
                                )
                                .join('')}
                            </ul>
                          </div>
                        `;
                      })
                      .join('')
              }
            </div>
          </div>
        </section>
      `;

      document.querySelectorAll('[data-prep-min-for]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const oid = inp.getAttribute('data-prep-min-for');
          ui.prepMinutesDraft[oid] = Math.max(1, Math.min(180, Number(inp.value) || 15));
        });
      });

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
          const oid = btn.getAttribute('data-order-id');
          const nextStatus = btn.getAttribute('data-next-status');
          const order = ui.store.orders.find((o) => o.id === oid);
          if (!order) return;
          order.status = nextStatus;
          if (nextStatus === 'preparing') {
            const mins = ui.prepMinutesDraft[oid] || 15;
            order.estimatedMinutes = mins;
            order.preparingStartedAt = new Date().toISOString();
          }
          saveStore(ui.store, {
            type: 'order:updated',
            sessionId: order.sessionId,
            tableNumber: order.tableNumber,
            status: order.status,
            estimatedMinutes: order.estimatedMinutes,
          });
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
                Send Now to Due Guests (${dueGuests.length})
              </button>
            </div>

            ${
              ui.retentionFeedback
                ? `<p style="margin:14px 0 0;padding:12px 14px;border-radius:10px;background:var(--forest);color:#ffffff;font-size:12px;font-weight:600">${esc(ui.retentionFeedback)}</p>`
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
        const sentItems = [];
        ui.store.customers.forEach((c) => {
          const d = daysAway(c.lastVisitAt);
          if (d >= 4) {
            const notif = {
              id: makeId('notif'),
              customerId: c.id,
              customerName: c.name,
              title: ui.info.name,
              message: ui.customRetentionMsg,
              link: appUrl(`?r=${CTX.rid}&view=wallet`),
              sentAt: new Date().toISOString(),
            };
            ui.store.notifications.unshift(notif);
            c.lastNotifiedAt = notif.sentAt;
            sentItems.push(notif);
          }
        });
        ui.retentionFeedback = `Sent "${ui.customRetentionMsg}" to ${sentItems.length} inactive guests.`;
        saveStore(ui.store, { type: 'notification:batch', items: sentItems });
        render();
        pushToPhones(sentItems);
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
          const notif = {
            id: makeId('notif'),
            customerId: c.id,
            customerName: c.name,
            title: ui.info.name,
            message: ui.customRetentionMsg,
            link: appUrl(`?r=${CTX.rid}&view=wallet`),
            sentAt: new Date().toISOString(),
          };
          ui.store.notifications.unshift(notif);
          c.lastNotifiedAt = notif.sentAt;
          ui.retentionFeedback = `Sent "${ui.customRetentionMsg}" to ${c.name}.`;
          saveStore(ui.store, { type: 'notification:sent', ...notif });
          render();
          pushToPhones([notif]);
        });
      });
      return;
    }

    if (ui.staffTab === 'menu') {
      if (!ui.menuEditorUnlocked) {
        root.innerHTML = `
          <section class="container-narrow">
            <div class="card">
              <p class="meta-label">Admin Menu, Rewards &amp; Tables Manager</p>
              <h1 class="page-title" style="font-size:26px">Edit the Menu</h1>
              <p class="muted-copy">Enter menu manager credentials to modify dishes, drinks, prices, photos, Wallet Pass rewards, and number of tables.</p>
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
          if (u === 'change the menu' && p === String(ui.info.menuPass)) {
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
              <p class="meta-label">Live Sync · Updates Table Menu, Wallet Pass &amp; Tables</p>
              <h1 class="page-title">Edit the Menu</h1>
            </div>
            <button type="button" id="toggle-new-item-btn" class="btn-forest-sm" style="height:40px;padding:0 16px">
              ${ui.showNewMenuForm ? 'Close New Item' : '+ Add Menu Item'}
            </button>
          </div>

          <!-- Number of Tables Configurator -->
          <div class="card" style="margin-top:20px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px">
            <div>
              <h2 class="font-display" style="margin:0;font-size:19px">Restaurant Tables Configuration</h2>
              <p class="muted-copy" style="margin-top:4px;font-size:13px">
                Choose how many tables are in the restaurant (updates Guest Check-In and Floor Tables).
              </p>
            </div>
            <form id="table-count-form" style="display:flex;align-items:flex-end;gap:10px">
              <div>
                <label class="field-label" for="table-count-input">Number of Tables (1–50)</label>
                <input id="table-count-input" type="number" min="1" max="50" value="${tables.length}" required class="input font-mono" style="width:110px;height:40px" />
              </div>
              <button type="submit" class="btn-forest-sm" style="height:40px;padding:0 16px">Save Tables</button>
            </form>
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
                      <span>Show in Wallet Pass &amp; Buy with Points</span>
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

      document.getElementById('table-count-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const nextCount = Math.max(1, Math.min(50, Math.round(Number(document.getElementById('table-count-input').value) || 10)));
        const existingMap = new Map();
        getTables().forEach((t) => existingMap.set(t.number, t));
        const nextTables = [];
        for (let i = 1; i <= nextCount; i += 1) {
          nextTables.push(
            existingMap.get(i) || {
              id: `t${i}`,
              number: i,
              label: `Table ${padTable(i)}`,
              seats: 4,
              zone: 'Main Hall',
            }
          );
        }
        ui.store.tables = nextTables;
        ui.menuEditorNotice = `Updated restaurant floor to ${nextCount} tables.`;
        saveStore(ui.store, { type: 'tables:updated' });
        render();
      });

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

    // Single Universal QR Tab
    root.innerHTML = `
      <section class="container-narrow">
        <div class="card" style="text-align:center">
          <p class="meta-label">${esc(ui.info.name)} · Single Shared QR · Tables 01–${padTable(tables.length)}</p>
          <h1 class="page-title" style="font-size:28px">Universal Table QR Code</h1>
          <p class="muted-copy">
            Place this same QR code on every table. Guests open Order Now and enter their table number, name, and phone.
          </p>
          <div style="margin:24px auto;display:inline-flex;padding:14px;border:1px solid var(--border);border-radius:16px;background:#ffffff">
            <div id="universal-qr-box"></div>
          </div>
          <p class="muted-copy font-mono" style="font-size:11px;word-break:break-all;margin:0 0 14px">${esc(appUrl('?r=' + CTX.rid))}</p>
          <div>
            <button type="button" id="open-guest-checkin-btn" class="btn-forest" style="width:auto">
              Open Guest Check-In Page
            </button>
          </div>
        </div>
      </section>
    `;

    renderQrInto(
      document.getElementById('universal-qr-box'),
      appUrl(`?r=${CTX.rid}`),
      180
    );

    document.getElementById('open-guest-checkin-btn').onclick = () => {
      ui.isStaffMode = false;
      ui.menuEditorUnlocked = false;
      localStorage.removeItem(STAFF_KEY);
      ui.activeSessionId = null;
      localStorage.removeItem(SESSION_KEY);
      ui.customerTab = 'guest';
      render();
    };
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

  async function pushToPhones(items) {
    if (!items.length) return;
    try {
      const reachable = await window.ORDER_NOW_PUSH.queue(items);
      ui.retentionFeedback = `Queued ${items.length} message(s). ${reachable} guest(s) have phone alerts on; they receive it within about a minute.`;
    } catch (e) {
      console.warn('Push queue:', e);
      ui.retentionFeedback = 'Could not queue the phone notification. Check the connection and try again.';
    }
    render();
  }

  function render() {
    if (ui.countdownIntervalId) {
      window.clearInterval(ui.countdownIntervalId);
      ui.countdownIntervalId = null;
    }

    applyBranding(ui.info.name, ui.info.logo);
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

    const waitingOrder = getActiveWaitingOrder(sess);
    if (waitingOrder) {
      renderOrderWaitingView(root, sess, waitingOrder);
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

  render();
  if (ui.activeCustomerId) enablePush(ui.activeCustomerId);
})();