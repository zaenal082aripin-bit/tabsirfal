/* =====================================================================
 * app.js — Kerangka aplikasi: login, menu per peran, router hash,
 * data awal (boot) dari cache lalu disegarkan, sinkronisasi adaptif
 * ===================================================================== */
(function () {
  'use strict';
  const { $, $$, esc, msi, toast } = UI;
  const STAF = ['Admin', 'Bendahara', 'Kepala'];
  const A = 'Admin', B = 'Bendahara', K = 'Kepala';

  const S = { me: null, set: {}, pnb: [], dash: null, buku: null, bootT: 0, terakhir: [], sesiTrx: [] };
  const pages = window.PAGES = window.PAGES || {};
  let rute = { nama: '', arg: [] };
  let halaman = null;

  const NAV_STAF = [
    { r: 'beranda', ic: 'dashboard', t: 'Beranda', roles: [A, B, K] },
    { r: 'penabung', ic: 'groups', t: 'Data Penabung', roles: [A, B, K] },
    { r: 'setor', ic: 'add_card', t: 'Input Setoran', roles: [B] },
    { r: 'tarik', ic: 'payments', t: 'Input Penarikan', roles: [B] },
    { r: 'mutasi', ic: 'receipt_long', t: 'Mutasi Transaksi', roles: [A, B, K] },
    { r: 'penyerahan', ic: 'fact_check', t: 'Penyerahan', roles: [B, K], cnt: true },
    { r: 'laporan', ic: 'assessment', t: 'Laporan & Buku', roles: [A, B, K] },
    { sep: 'Administrasi', roles: [A, K] },
    { r: 'pengguna', ic: 'manage_accounts', t: 'Pengguna', roles: [A] },
    { r: 'pengaturan', ic: 'settings', t: 'Pengaturan', roles: [A] },
    { r: 'pengaturan', ic: 'history', t: 'Log Audit', roles: [K], arg: 'audit' },
    { r: 'akun', ic: 'person', t: 'Akun Saya', roles: [A, B, K] }
  ];
  const NAV_PNB = [
    { r: 'saya', ic: 'home', t: 'Beranda' },
    { r: 'buku', ic: 'menu_book', t: 'Buku Tabungan' },
    { r: 'akun', ic: 'person', t: 'Akun' }
  ];
  const BNAV = {
    Bendahara: ['beranda', 'setor', 'tarik', 'penyerahan', 'menu'],
    Kepala: ['beranda', 'penyerahan', 'laporan', 'mutasi', 'menu'],
    Admin: ['beranda', 'penabung', 'laporan', 'pengaturan', 'menu']
  };

  function staf() { return S.me && STAF.indexOf(S.me.role) > -1; }
  function peran() { return S.me ? S.me.role : ''; }
  function boleh(roles) { return !roles || roles.indexOf(peran()) > -1; }
  function navItems() { return staf() ? NAV_STAF.filter(function (n) { return boleh(n.roles); }) : NAV_PNB; }

  /* ---------- data penabung: baris ringkas → objek ---------- */
  function terapkanPnb(L) {
    if (!L) return;
    const c = L.cols;
    S.pnb = L.rows.map(function (r) { const o = {}; c.forEach(function (k, i) { o[k] = r[i]; }); return o; });
  }
  function terapkanBoot(d) {
    if (!d) return;
    S.me = Object.assign({}, S.me || {}, d.me);
    S.set = d.set || {};
    if (d.penabung) terapkanPnb(d.penabung);
    if (d.dash) S.dash = d.dash;
    if (d.buku) S.buku = d.buku;
    S.bootT = Date.now();
    API.setMe(S.me);
  }
  function jumlahMenunggu() { return S.dash && S.dash.menunggu ? S.dash.menunggu.length : 0; }

  /** Ambil data awal. Tampilkan cache dulu (instan), lalu data server. */
  let _bootP = null;
  function segarkanBoot(paksa) {
    if (_bootP) return _bootP;
    _bootP = API.call('boot', {}).then(function (r) {
      _bootP = null;
      if (!r.success) { if (r.code !== 'AUTH') setStatus('off'); return null; }
      const lama = JSON.stringify([S.pnb.length, S.dash, S.buku, S.set]);
      terapkanBoot(r.data);
      API.cacheSet('boot', r.data);
      setStatus('ok');
      if (S.me.wajibGanti) { tampilWajibGanti(); return r.data; }
      if (paksa || lama !== JSON.stringify([S.pnb.length, S.dash, S.buku, S.set])) segarHalaman();
      return r.data;
    });
    return _bootP;
  }
  let _tunda = null;
  function segarkanNanti(ms) { clearTimeout(_tunda); _tunda = setTimeout(function () { segarkanBoot(); }, ms || 1200); }

  /* ---------- status koneksi ---------- */
  function setStatus(s) {
    const d = $('#syncDot'), t = $('#syncTxt');
    if (!d) return;
    d.className = 'dot ' + (s === 'busy' ? 'busy' : s === 'off' ? 'off' : '');
    if (t) t.textContent = s === 'busy' ? 'Menyinkronkan…' : s === 'off' ? 'Offline' : 'Tersinkron';
  }
  API.on('net', function (n) { setStatus(n > 0 ? 'busy' : 'ok'); });
  API.on('auth', function () {
    if (!S.me) return;
    toast('Sesi berakhir. Silakan masuk kembali.', 'bad');
    keluar(true);
  });
  API.on('dv', function (e) {
    // Data berubah di server (oleh pengguna lain atau aksi kita) → segarkan data awal di latar
    if (!S.me || S.me.wajibGanti) return;
    segarkanNanti(e.dariTulis ? 1500 : 200);
  });

  /* ---------- sinkronisasi adaptif: aktif 30 dtk, diam 2 mnt, tab tersembunyi berhenti ---------- */
  let gerakTerakhir = Date.now(), syncTerakhir = Date.now();
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (ev) { window.addEventListener(ev, function () { gerakTerakhir = Date.now(); }, { passive: true }); });
  setInterval(function () {
    if (!S.me || !API.token() || document.visibilityState !== 'visible' || API.sibuk()) return;
    const jeda = Date.now() - gerakTerakhir < 120000 ? 30000 : 120000;
    if (Date.now() - syncTerakhir < jeda) return;
    syncTerakhir = Date.now();
    API.call('sync', {});
  }, 5000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && S.me && API.token() && Date.now() - syncTerakhir > 15000) { syncTerakhir = Date.now(); API.call('sync', {}); }
  });

  /* ---------- router ---------- */
  function bacaRute() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const p = h.split('/');
    return { nama: p[0] || '', arg: p.slice(1) };
  }
  function ke(r) { if (location.hash !== '#/' + r) location.hash = '#/' + r; else jalankanRute(); }
  function ruteAwal() { return staf() ? 'beranda' : 'saya'; }

  function jalankanRute() {
    rute = bacaRute();
    if (rute.nama === 'verifikasi') return pages.verifikasi.render($('#app'), rute.arg);
    if (!S.me || !API.token()) return tampilLogin();
    if (S.me.wajibGanti) return tampilWajibGanti();
    let p = pages[rute.nama];
    if (!p || !boleh(p.roles) || (p.staf !== undefined && p.staf !== staf())) { location.replace('#/' + ruteAwal()); return; }
    if (!$('#view')) gambarShell();
    halaman = p;
    UI.tutupModal();
    const v = $('#view');
    v.innerHTML = '';
    v.style.animation = 'none'; void v.offsetWidth; v.style.animation = '';
    $('#pageTitle').textContent = typeof p.judul === 'function' ? p.judul(rute.arg) : p.judul;
    document.title = $('#pageTitle').textContent + ' — TAB-SIRFAL';
    tandaiNav();
    tutupMenu();
    window.scrollTo(0, 0);
    try { p.render(v, rute.arg); } catch (e) { console.error(e); v.innerHTML = '<div class="card card-b"><div class="note bad">' + msi('error') + 'Terjadi kesalahan menampilkan halaman: ' + esc(e.message) + '</div></div>'; }
  }
  /** Gambar ulang halaman aktif dengan data terbaru. Halaman berisi formulir memakai onData agar isian tidak hilang. */
  function segarHalaman() {
    gambarSidebarInfo();
    if (!halaman || !$('#view')) return;
    if (halaman.onData) halaman.onData();
    else if (halaman.auto !== false) { const y = window.scrollY; halaman.render($('#view'), rute.arg); window.scrollTo(0, y); }
  }
  window.addEventListener('hashchange', jalankanRute);

  /* ---------- kerangka (sidebar, topbar, navigasi bawah) ---------- */
  function logoHtml() { return S.set.Logo_URL ? '<img src="' + esc(S.set.Logo_URL) + '" alt="">' : msi('table_chart'); }
  function gambarShell() {
    const items = navItems();
    const bn = staf() ? BNAV[peran()] : ['saya', 'buku', 'akun'];
    $('#app').innerHTML =
      '<div class="shell"><aside class="side" id="side"><div class="side-brand"><div class="logo">' + logoHtml() + '</div><div><b>TAB-SIRFAL</b><small id="sbMadrasah">' + esc(S.set.Nama_Madrasah || '') + '</small></div></div>' +
      '<nav class="nav" id="nav">' + items.map(function (n) {
        if (n.sep) return '<div class="sep">' + esc(n.sep) + '</div>';
        return '<a href="#/' + n.r + (n.arg ? '/' + n.arg : '') + '" data-r="' + n.r + '">' + msi(n.ic) + '<span>' + esc(n.t) + '</span>' + (n.cnt ? '<span class="cnt" data-cnt hidden></span>' : '') + '</a>';
      }).join('') + '</nav>' +
      '<div class="side-user"><span class="avatar">' + esc(UI.inisial(S.me.nama)) + '</span><div style="min-width:0;flex:1"><b>' + esc(S.me.nama) + '</b><small>' + esc(labelPeran(peran())) + '</small></div>' +
      '<button class="btn ghost icon sm" data-act="keluar" title="Keluar" aria-label="Keluar">' + msi('logout') + '</button></div></aside>' +
      '<div class="scrim" id="scrim" hidden></div>' +
      '<div class="main"><header class="topbar"><button class="btn ghost icon menu-btn" data-act="menu" aria-label="Buka menu">' + msi('menu') + '</button><h1 id="pageTitle"></h1>' +
      '<span class="sync hide-sm"><span class="dot" id="syncDot"></span><span id="syncTxt">Tersinkron</span></span>' +
      '<button class="btn ghost icon" data-act="segarkan" title="Segarkan data" aria-label="Segarkan data">' + msi('sync') + '</button>' +
      '<button class="btn ghost icon" data-act="tema" title="Ganti tema" aria-label="Ganti tema terang/gelap">' + msi('dark_mode') + '</button></header>' +
      '<main class="view" id="view"></main></div>' +
      '<nav class="bnav" id="bnav">' + bn.map(function (r) {
        if (r === 'menu') return '<a href="#" data-act="menu">' + msi('menu') + '<span>Menu</span></a>';
        const n = (staf() ? NAV_STAF : NAV_PNB).find(function (x) { return x.r === r; }) || {};
        const pendek = { 'Input Setoran': 'Setor', 'Input Penarikan': 'Tarik', 'Laporan & Buku': 'Laporan', 'Data Penabung': 'Penabung', 'Mutasi Transaksi': 'Mutasi', 'Buku Tabungan': 'Buku', 'Akun Saya': 'Akun' };
        return '<a href="#/' + r + '" data-r="' + r + '">' + msi(n.ic) + '<span>' + esc(pendek[n.t] || n.t) + '</span>' + (n.cnt ? '<span class="cnt" data-cnt hidden></span>' : '') + '</a>';
      }).join('') + '</nav></div>';
    gambarSidebarInfo();
  }
  function gambarSidebarInfo() {
    const n = jumlahMenunggu();
    $$('[data-cnt]').forEach(function (e) { e.textContent = n; e.hidden = !n; });
    const sm = $('#sbMadrasah'); if (sm) sm.textContent = S.set.Nama_Madrasah || '';
  }
  function tandaiNav() {
    const arg = rute.arg[0] || '';
    $$('.nav a, .bnav a[data-r]').forEach(function (a) {
      const la = (a.getAttribute('href') || '').split('/')[2] || '';
      a.classList.toggle('on', a.dataset.r === rute.nama && (!la || la === arg));
    });
  }
  function bukaMenu() { $('#side').classList.add('open'); $('#scrim').hidden = false; }
  function tutupMenu() { const s = $('#side'); if (s) { s.classList.remove('open'); $('#scrim').hidden = true; } }
  function labelPeran(r) { return { Admin: 'Admin', Bendahara: 'Bendahara', Kepala: 'Kepala Madrasah', Wali: 'Wali Murid', Guru: 'Guru Penabung' }[r] || r; }
  function gantiTema() {
    const gelap = document.documentElement.getAttribute('data-theme') !== 'dark';
    if (gelap) document.documentElement.setAttribute('data-theme', 'dark'); else document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('ts_tema', gelap ? 'dark' : 'light');
    segarHalaman();
  }

  document.addEventListener('click', function (e) {
    const a = e.target.closest('[data-act]');
    if (!a) { if (e.target.id === 'scrim') tutupMenu(); return; }
    const act = a.dataset.act;
    if (act === 'menu') { e.preventDefault(); bukaMenu(); }
    else if (act === 'keluar') keluar();
    else if (act === 'tema') gantiTema();
    else if (act === 'segarkan') UI.sibuk(a, function () { return segarkanBoot(true).then(function () { if (halaman && halaman.muatUlang) halaman.muatUlang(); toast('Data diperbarui.'); }); });
  });

  /* ---------- login & keluar ---------- */
  function tampilLogin() {
    halaman = null;
    const pub = API.cacheGet('publik');
    const set = (pub && pub.d) || {};
    const tab = localStorage.getItem('ts_tab_login') || 'staf';
    $('#app').innerHTML = '<div class="login"><div class="login-card"><div class="login-brand"><div class="logo">' + (set.Logo_URL ? '<img src="' + esc(set.Logo_URL) + '" alt="">' : msi('savings')) + '</div><div><h1>TAB-SIRFAL</h1><p id="lgMadrasah">' + esc(set.Nama_Madrasah || 'Tabungan Siswa & Guru Madrasah') + '</p></div></div>' +
      '<div class="seg" style="width:100%;margin-bottom:18px"><button type="button" data-tab="staf" style="flex:1;justify-content:center">' + msi('badge') + 'Staf Madrasah</button><button type="button" data-tab="pnb" style="flex:1;justify-content:center">' + msi('family_restroom') + 'Wali & Guru</button></div>' +
      '<form class="form" id="fLogin" autocomplete="on"></form>' +
      (API.siap() ? '' : '<div class="note bad" style="margin-top:14px">' + msi('error') + '<span>Konfigurasi belum lengkap: isi <b>GAS_URL</b> di berkas <code>js/config.js</code>.</span></div>') +
      '<p class="hint" style="text-align:center;margin:18px 0 0">Lupa sandi/PIN? Hubungi Admin atau Bendahara madrasah.</p></div></div>';
    function gambarForm(t) {
      localStorage.setItem('ts_tab_login', t);
      $$('[data-tab]').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
      const f = $('#fLogin');
      f.dataset.t = t;
      f.innerHTML = t === 'staf'
        ? '<div class="field"><label for="lgU">Nama pengguna</label><div class="inp-ic">' + msi('person') + '<input class="inp" id="lgU" name="username" autocomplete="username" autocapitalize="none" required value="' + esc(localStorage.getItem('ts_u') || '') + '"></div></div>' +
          '<div class="field"><label for="lgP">Kata sandi</label><div class="inp-ic">' + msi('lock') + '<input class="inp" id="lgP" type="password" name="password" autocomplete="current-password" required></div></div>'
        : '<div class="field"><label for="lgU">NIS (wali murid) atau NIP (guru)</label><div class="inp-ic">' + msi('badge') + '<input class="inp" id="lgU" name="username" inputmode="numeric" autocomplete="username" required value="' + esc(localStorage.getItem('ts_n') || '') + '"></div></div>' +
          '<div class="field"><label for="lgP">PIN 6 angka</label><div class="inp-ic">' + msi('pin') + '<input class="inp" id="lgP" type="password" inputmode="numeric" maxlength="6" pattern="\\d{6}" autocomplete="current-password" required></div></div>';
      f.innerHTML += '<div class="err" id="lgErr" hidden></div><button class="btn primary lg block" type="submit">' + msi('login') + 'Masuk</button>';
      ($('#lgU').value ? $('#lgP') : $('#lgU')).focus();
    }
    $$('[data-tab]').forEach(function (b) { b.onclick = function () { gambarForm(b.dataset.tab); }; });
    gambarForm(tab);
    $('#fLogin').addEventListener('submit', function (e) {
      e.preventDefault();
      const t = this.dataset.t, u = $('#lgU').value.trim(), p = $('#lgP').value;
      const btn = $('button[type=submit]', this), err = $('#lgErr');
      err.hidden = true;
      UI.sibuk(btn, async function () {
        const r = t === 'staf' ? await API.call('auth.loginStaf', { username: u, sandi: p }, { tanpaAuth: true }) : await API.call('auth.loginPenabung', { nisnip: u, pin: p }, { tanpaAuth: true });
        if (!r.success) { err.textContent = r.message; err.hidden = false; $('#lgP').select(); return; }
        localStorage.setItem(t === 'staf' ? 'ts_u' : 'ts_n', u);
        API.masuk(r.data.token, r.data.me);
        S.me = r.data.me;
        mulai(true);
      });
    });
    // Ambil nama madrasah & logo untuk halaman masuk (disimpan untuk kunjungan berikutnya)
    if (API.siap()) API.publik({ action: 'publik' }).then(function (r) {
      if (!r.success) return;
      try { localStorage.setItem('ts_c_anon_publik', JSON.stringify({ d: r.data })); } catch (e) { }
      const el = $('#lgMadrasah'); if (el && r.data.Nama_Madrasah) el.textContent = r.data.Nama_Madrasah;
    });
  }

  function keluar(diam) {
    const kirim = !diam && API.token();
    if (kirim) API.call('auth.logout', {}, { tanpaAuth: true });
    API.keluar();
    Object.assign(S, { me: null, set: {}, pnb: [], dash: null, buku: null, sesiTrx: [] });
    halaman = null;
    location.hash = '';
    tampilLogin();
  }

  function tampilWajibGanti() {
    halaman = null;
    const pnb = !staf();
    $('#app').innerHTML = '<div class="login"><div class="login-card"><div class="login-brand"><div class="logo">' + msi('key') + '</div><div><h1 style="font-size:19px">Ganti ' + (pnb ? 'PIN' : 'Kata Sandi') + '</h1><p>Wajib dilakukan saat pertama kali masuk.</p></div></div>' +
      '<form class="form" id="fGanti"><div class="field"><label>' + (pnb ? 'PIN awal (dari kartu)' : 'Sandi sementara') + '</label><input class="inp" type="password" id="gL" ' + (pnb ? 'inputmode="numeric" maxlength="6"' : '') + ' autocomplete="current-password" required></div>' +
      '<div class="field"><label>' + (pnb ? 'PIN baru (6 angka)' : 'Sandi baru') + '</label><input class="inp" type="password" id="gB" ' + (pnb ? 'inputmode="numeric" maxlength="6"' : '') + ' autocomplete="new-password" required><small>' + (pnb ? 'Hindari tanggal lahir atau angka berurutan.' : 'Minimal 8 karakter, berisi huruf dan angka.') + '</small></div>' +
      '<div class="field"><label>Ulangi ' + (pnb ? 'PIN' : 'sandi') + ' baru</label><input class="inp" type="password" id="gU" ' + (pnb ? 'inputmode="numeric" maxlength="6"' : '') + ' autocomplete="new-password" required></div>' +
      '<div class="err" id="gErr" hidden></div><button class="btn primary lg block" type="submit">' + msi('check') + 'Simpan & Lanjut</button><button class="btn ghost block" type="button" data-act="keluar">Keluar</button></form></div></div>';
    $('#gL').focus();
    $('#fGanti').addEventListener('submit', function (e) {
      e.preventDefault();
      const err = $('#gErr'), l = $('#gL').value, b = $('#gB').value;
      err.hidden = true;
      if (b !== $('#gU').value) { err.textContent = 'Ulangan tidak sama.'; err.hidden = false; return; }
      UI.sibuk($('button[type=submit]', this), async function () {
        const r = await API.call(pnb ? 'auth.gantiPin' : 'auth.gantiSandi', { lama: l, baru: b });
        if (!r.success) { err.textContent = r.message; err.hidden = false; return; }
        API.setToken(r.data.token);
        S.me.wajibGanti = false; API.setMe(S.me);
        toast(r.message || 'Berhasil diganti.');
        mulai(true);
      });
    });
  }

  /* ---------- mulai ---------- */
  function mulai(baruMasuk) {
    S.me = API.me();
    if (!S.me || !API.token()) return jalankanRute();
    const c = API.cacheGet('boot');
    if (c && !baruMasuk) { terapkanBoot(c.d); }
    if (S.me.wajibGanti) return tampilWajibGanti();
    if (c && !baruMasuk) {
      gambarShell();
      if (!location.hash || location.hash === '#' || location.hash === '#/') location.replace('#/' + ruteAwal());
      jalankanRute();
      segarkanBoot();
    } else {
      $('#app').innerHTML = '<div class="splash"><div style="text-align:center"><div class="logo">' + msi('savings') + '</div><span class="spin"></span><p class="muted">Menyiapkan data…</p></div></div>';
      segarkanBoot().then(function (d) {
        if (!d) { if (API.token()) $('#app').innerHTML = '<div class="login"><div class="login-card"><div class="note bad">' + msi('cloud_off') + '<span>Tidak dapat memuat data. Periksa koneksi lalu <a href="javascript:location.reload()">muat ulang</a>.</span></div><button class="btn ghost block" data-act="keluar" style="margin-top:12px">Keluar</button></div></div>'; return; }
        if (S.me.wajibGanti) return;
        gambarShell();
        if (baruMasuk || !location.hash || location.hash === '#' || location.hash === '#/') location.replace('#/' + ruteAwal());
        jalankanRute();
      });
    }
    UI.pramuat();
  }

  window.APP = {
    S: S, pages: pages, ke: ke, staf: staf, peran: peran, boleh: boleh, segarkanBoot: segarkanBoot, segarkanNanti: segarkanNanti,
    segarHalaman: segarHalaman, terapkanPnb: terapkanPnb, labelPeran: labelPeran, keluar: keluar, gantiTema: gantiTema,
    rute: function () { return rute; },
    cariPnb: function (id) { return S.pnb.find(function (p) { return p.id === id; }); },
    /** Perbarui saldo penabung di data lokal seketika setelah transaksi */
    ubahSaldo: function (id, saldo) { const p = APP.cariPnb(id); if (p) p.saldo = saldo; const c = API.cacheGet('boot'); if (c && c.d.penabung) { c.d.penabung.rows.forEach(function (r) { if (r[0] === id) r[8] = saldo; }); API.cacheSet('boot', c.d); } },
    catatTerakhir: function (id) { S.terakhir = [id].concat(S.terakhir.filter(function (x) { return x !== id; })).slice(0, 6); try { localStorage.setItem('ts_akhir', JSON.stringify(S.terakhir)); } catch (e) { } }
  };
  try { S.terakhir = JSON.parse(localStorage.getItem('ts_akhir') || '[]'); } catch (e) { S.terakhir = []; }

  document.addEventListener('DOMContentLoaded', function () {
    if (bacaRute().nama === 'verifikasi') return jalankanRute();
    mulai(false);
  });
})();
