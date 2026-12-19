/* =====================================================================
 * pages-lain.js — Pengguna (Admin), Pengaturan + Migrasi + Log Audit,
 * Akun, halaman Wali Murid/Guru, dan verifikasi QR slip (publik)
 * ===================================================================== */
(function () {
  'use strict';
  const P = window.PAGES = window.PAGES || {};
  const { $, $$, esc, rp, angka, tgl, tglJam, msi, ic, pill, pillJenis, toast, modal, konfirmasi, sibuk, Tabel } = UI;
  const S = function () { return APP.S; };
  function gagal(el, r) { el.innerHTML = '<div class="note bad" style="margin:16px">' + msi('error') + '<span>' + esc(r && r.message ? r.message : 'Gagal memuat data.') + '</span></div>'; }

  /* =================================================================
   * PENGGUNA (Admin)
   * =============================================================== */
  let tblUser = null;
  P.pengguna = {
    judul: 'Pengguna', roles: ['Admin'], staf: true,
    muatUlang: function () { muatUser(true); },
    render: function (v) {
      v.innerHTML = '<div class="page-h"><div class="grow"><h2>Akun Staf</h2><p>Admin, Bendahara, dan Kepala Madrasah. Wali murid & guru penabung masuk memakai NIS/NIP + PIN.</p></div>' +
        '<button class="btn primary" data-u="tambah">' + msi('person_add') + 'Tambah Akun</button></div>' +
        '<div class="card"><div id="tUser"><div class="card-b">Memuat…</div></div></div>' +
        '<div class="note info">' + msi('shield') + '<span>Sandi disimpan sebagai hash di Script Properties (tidak di spreadsheet). Akun baru menerima sandi sementara yang wajib diganti saat masuk pertama.</span></div>';
      tblUser = null;
      v.addEventListener('click', function (e) {
        const b = e.target.closest('[data-u]'); if (!b) return;
        const u = b.dataset.id ? (tblUser.rows.find(function (x) { return x.id === b.dataset.id; })) : null;
        if (b.dataset.u === 'tambah') formUser();
        else if (b.dataset.u === 'ubah') formUser(u);
        else if (b.dataset.u === 'reset') resetSandi(u, b);
      });
      muatUser();
    }
  };
  function muatUser(paksa) {
    API.swr('users', 'user.list', {}, function (list, c, err) {
      const el = $('#tUser'); if (!el) return;
      if (!list) return gagal(el, err);
      if (!tblUser) {
        tblUser = new Tabel({ th: 'navy', size: 20, judul: 'Akun Staf', file: 'akun-staf', rows: list,
          cols: [{ k: 'nama', label: 'Nama', html: function (u) { return '<b>' + esc(u.nama) + '</b><span class="sub mono">' + esc(u.username) + '</span>'; }, ex: function (u) { return u.nama; } },
            { k: 'peran', label: 'Peran', html: function (u) { return '<span class="pill ' + ({ Admin: 'purple', Bendahara: 'green', Kepala: 'blue' }[u.peran] || 'gray') + '">' + esc(APP.labelPeran(u.peran)) + '</span>'; } },
            { k: 'aktif', label: 'Status', html: function (u) { return u.aktif ? pill('Aktif') + (u.wajib ? ' <span class="pill gold">Belum ganti sandi</span>' : '') : pill('Nonaktif'); }, v: function (u) { return u.aktif ? 'Aktif' : 'Nonaktif'; } },
            { k: 'login', label: 'Login terakhir', hide: true, v: function (u) { return u.login ? tglJam(u.login) : '-'; } }],
          aksi: function (u) { return '<button class="btn sm icon" data-u="ubah" data-id="' + esc(u.id) + '" title="Ubah" aria-label="Ubah">' + msi('edit') + '</button><button class="btn sm icon" data-u="reset" data-id="' + esc(u.id) + '" title="Reset sandi" aria-label="Reset sandi">' + msi('lock_reset') + '</button>'; } });
        tblUser.mount(el);
      } else tblUser.set(list);
    }, { paksa: paksa });
  }
  function tampilSandi(d) {
    const m = modal({ title: 'Sandi Sementara', icon: 'key', warna: 'gold',
      body: '<div class="note warn">' + msi('warning') + '<span>Sandi hanya tampil <b>sekali</b>. Berikan kepada pemilik akun; ia wajib menggantinya saat masuk pertama.</span></div><div class="summary"><div class="sr"><span>Nama pengguna</span><b class="mono">' + esc(d.username) + '</b></div></div><div class="secret">' + esc(d.sandi) + '</div>',
      foot: '<button class="btn primary" id="bSalinS">' + msi('content_copy') + 'Salin</button>' });
    $('#bSalinS', m.el).onclick = function () { navigator.clipboard && navigator.clipboard.writeText('Nama pengguna: ' + d.username + '\nSandi sementara: ' + d.sandi).then(function () { toast('Tersalin.'); }, function () { toast('Salin manual dari kotak.', 'info'); }); };
  }
  function formUser(u) {
    const baru = !u; u = u || { username: '', nama: '', peran: 'Bendahara', aktif: true };
    const m = modal({ title: baru ? 'Tambah Akun Staf' : 'Ubah Akun', icon: 'manage_accounts',
      body: '<form class="form" id="fUser"><div class="f2"><div class="field"><label>Nama lengkap</label><input class="inp" name="nama" required maxlength="100" value="' + esc(u.nama) + '"></div>' +
        '<div class="field"><label>Nama pengguna</label><input class="inp mono" name="username" required pattern="[a-z0-9._\\-]{3,30}" autocapitalize="none" maxlength="30" value="' + esc(u.username) + '"><small>Huruf kecil, angka, titik, strip</small></div></div>' +
        '<div class="field"><label>Peran</label><select class="inp" name="peran">' + ['Bendahara', 'Kepala', 'Admin'].map(function (r) { return '<option value="' + r + '"' + (r === u.peran ? ' selected' : '') + '>' + APP.labelPeran(r) + '</option>'; }).join('') + '</select></div>' +
        (baru ? '' : '<label class="row"><input type="checkbox" name="aktif" ' + (u.aktif ? 'checked' : '') + '> Akun aktif</label>') + '<div class="err" hidden></div></form>',
      foot: '<button class="btn" data-x>Batal</button><button class="btn primary" id="bUs" data-busy="Menyimpan…">' + msi('save') + 'Simpan</button>' });
    const f = $('#fUser', m.el);
    async function simpan() {
      const fd = new FormData(f), d = { nama: fd.get('nama'), username: String(fd.get('username')).toLowerCase(), peran: fd.get('peran'), aktif: baru ? true : !!fd.get('aktif') };
      if (!baru) d.id = u.id;
      const r = await API.call('user.simpan', d);
      if (!r.success) { const e = $('.err', f); e.textContent = r.message; e.hidden = false; return; }
      m.close(); muatUser(true);
      if (baru) tampilSandi(r.data); else toast(r.message);
    }
    f.addEventListener('submit', function (e) { e.preventDefault(); sibuk($('#bUs', m.el), simpan); });
    $('#bUs', m.el).onclick = function () { if (f.reportValidity()) sibuk(this, simpan); };
  }
  async function resetSandi(u, b) {
    if (!await konfirmasi({ title: 'Reset sandi ' + u.nama + '?', text: 'Sandi lama langsung tidak berlaku dan semua sesinya berakhir.', ok: 'Reset Sandi' })) return;
    sibuk(b, async function () { const r = await API.call('user.resetSandi', { id: u.id }); if (!r.success) return toast(r.message, 'bad'); tampilSandi(r.data); muatUser(true); });
  }

  /* =================================================================
   * PENGATURAN: Umum, Migrasi Data, Log Audit
   * =============================================================== */
  const LABEL_SET = [
    ['Nama_Madrasah', 'Nama madrasah', 'text'], ['Alamat', 'Alamat', 'text'], ['Logo_URL', 'URL logo (https://…)', 'url'], ['Tahun_Ajaran', 'Tahun ajaran', 'text'],
    ['Min_Setor', 'Setoran minimal (Rp)', 'number'], ['Min_Saldo_Tersisa', 'Saldo minimal tersisa setelah tarik (Rp)', 'number'], ['Persen_Potongan_Default', 'Potongan penarikan bawaan (%)', 'number'],
    ['Nama_Kepala', 'Nama Kepala Madrasah', 'text'], ['NIP_Kepala', 'NIP Kepala Madrasah', 'text'], ['URL_Aplikasi', 'Alamat aplikasi (untuk QR slip)', 'url']
  ];
  P.pengaturan = {
    judul: function (arg) { return arg[0] === 'audit' ? 'Log Audit' : 'Pengaturan'; }, roles: ['Admin', 'Kepala'], staf: true, auto: false,
    render: function (v, arg) {
      const admin = APP.peran() === 'Admin';
      const tab = admin ? (['umum', 'migrasi', 'audit'].indexOf(arg[0]) > -1 ? arg[0] : 'umum') : 'audit';
      v.innerHTML = '<div class="page-h"><div class="grow"><h2>' + (admin ? 'Pengaturan' : 'Log Audit') + '</h2><p>' + (admin ? 'Identitas madrasah, aturan transaksi, migrasi data, dan jejak audit.' : 'Jejak siapa mengubah apa dan kapan.') + '</p></div></div>' +
        (admin ? '<div class="tabs-wrap"><div class="seg">' + [['umum', 'tune', 'Umum'], ['migrasi', 'move_up', 'Migrasi Data'], ['audit', 'history', 'Log Audit']].map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + msi(t[1]) + t[2] + '</button>'; }).join('') + '</div></div>' : '') +
        '<div id="setIsi"></div>';
      $$('[data-tab]', v).forEach(function (b) { b.onclick = function () { location.hash = '#/pengaturan/' + b.dataset.tab; }; });
      if (tab === 'umum') umum($('#setIsi'));
      else if (tab === 'migrasi') migrasi($('#setIsi'));
      else audit($('#setIsi'));
    }
  };
  function umum(el) {
    const set = S().set;
    el.innerHTML = '<div class="card"><div class="card-h">' + ic('tune', 'green') + '<div class="grow"><h2>Pengaturan Umum</h2><p>Berlaku untuk semua pengguna setelah disimpan.</p></div></div><form class="card-b form" id="fSet"><div class="f2">' +
      LABEL_SET.map(function (x) {
        return '<div class="field"><label for="s_' + x[0] + '">' + esc(x[1]) + '</label><input class="inp" id="s_' + x[0] + '" name="' + x[0] + '" type="' + (x[2] === 'number' ? 'text' : x[2]) + '"' + (x[2] === 'number' ? ' inputmode="decimal"' : '') + ' value="' + esc(set[x[0]] === undefined ? '' : set[x[0]]) + '">' +
          (x[0] === 'URL_Aplikasi' ? '<small>Alamat ini dicetak sebagai QR di slip. <a href="#" id="pakaiUrl">Pakai alamat ini: ' + esc(location.href.split('#')[0]) + '</a></small>' : '') + '</div>';
      }).join('') + '</div><div class="err" hidden></div><div class="row end"><button class="btn primary" type="submit" data-busy="Menyimpan…">' + msi('save') + 'Simpan Pengaturan</button></div></form></div>';
    $('#pakaiUrl').onclick = function (e) { e.preventDefault(); $('#s_URL_Aplikasi').value = location.href.split('#')[0]; };
    $('#fSet').addEventListener('submit', function (e) {
      e.preventDefault();
      const nilai = Object.fromEntries(new FormData(this).entries()), f = this;
      sibuk($('button[type=submit]', f), async function () {
        const r = await API.call('set.simpan', { nilai: nilai });
        const er = $('.err', f);
        if (!r.success) { er.textContent = r.message; er.hidden = false; return; }
        er.hidden = true; S().set = r.data; toast(r.message); APP.segarkanBoot(true);
      });
    });
  }
  function migrasi(el) {
    el.innerHTML = '<div class="card"><div class="card-h">' + ic('move_up', 'purple') + '<div class="grow"><h2>Migrasi dari Spreadsheet Lama</h2><p>Pindahkan data penabung & saldo awal dari buku tabungan lama di Google Sheets. Spreadsheet lama hanya dibaca, tidak diubah.</p></div></div>' +
      '<div class="card-b form"><div class="note info">' + msi('info') + '<span>Header yang dikenali: <b>NIS/NIP/No Induk</b>, <b>Nama</b>, Kelas, Jenis (Siswa/Guru), Nama Wali, No HP, <b>Saldo</b>. Proses aman diulang (kunci NIS/NIP): penabung yang sudah ada hanya diperbarui datanya, saldonya tidak ditimpa. Saldo awal dicatat sebagai transaksi bertanda <i>MIGRASI</i> sehingga tidak masuk kas penyerahan.</span></div>' +
      '<div class="f2"><div class="field"><label>ID atau tautan spreadsheet lama</label><input class="inp" id="mgSrc" placeholder="https://docs.google.com/spreadsheets/d/…"></div><div class="field"><label>Nama sheet (opsional)</label><input class="inp" id="mgSheet" placeholder="otomatis: Penabung / Siswa / sheet pertama"></div></div>' +
      '<div class="row"><button class="btn" id="mgPindai" data-busy="Memindai…">' + msi('search') + '1. Pindai (tanpa menulis)</button><button class="btn primary" id="mgJalan" disabled data-busy="Memigrasikan…">' + msi('play_arrow') + '2. Jalankan Migrasi</button></div><div id="mgHasil"></div></div></div>';
    const arg = function () { return { sumber: $('#mgSrc').value.trim(), sheet: $('#mgSheet').value.trim() }; };
    function hasil(d, pindai) {
      return '<div class="stat-row"><div class="stat"><small>Sheet dibaca</small><b>' + esc(d.sheet) + '</b></div><div class="stat"><small>Baris</small><b>' + angka(d.total) + '</b></div><div class="stat"><small>' + (pindai ? 'Akan ditambah' : 'Ditambah') + '</small><b class="pos">' + angka(d.tambah) + '</b></div>' +
        '<div class="stat"><small>' + (pindai ? 'Akan diperbarui' : 'Diperbarui') + '</small><b>' + angka(d.ubah) + '</b></div><div class="stat hl"><small>Saldo awal baru</small><b>' + rp(d.saldoAwal) + '</b></div></div>' +
        '<p class="hint">Kolom terbaca: ' + esc((d.kolom || []).join(', ')) + '</p>' +
        (d.error.length ? '<div class="note bad">' + msi('error') + '<span>' + d.error.length + ' baris dilewati:<br>' + d.error.slice(0, 8).map(esc).join('<br>') + '</span></div>' : '');
    }
    $('#mgPindai').onclick = function () {
      if (!arg().sumber) return toast('Isi ID/tautan spreadsheet lama.', 'bad');
      sibuk(this, async function () {
        const r = await API.call('migrasi.pindai', arg(), { timeout: 300000 });
        if (!r.success) { $('#mgHasil').innerHTML = '<div class="note bad">' + msi('error') + esc(r.message) + '</div>'; return; }
        $('#mgHasil').innerHTML = hasil(r.data, true) + '<p class="hint">Belum ada data yang ditulis.</p>';
        $('#mgJalan').disabled = !(r.data.tambah || r.data.ubah);
      });
    };
    $('#mgJalan').onclick = async function () {
      const b = this;
      if (!await konfirmasi({ title: 'Jalankan migrasi?', text: 'Data akan ditulis ke database aplikasi. Aman diulang bila terputus.', ok: 'Jalankan' })) return;
      sibuk(b, async function () {
        const r = await API.call('migrasi.jalankan', arg(), { timeout: 360000 });
        if (!r.success) { $('#mgHasil').innerHTML = '<div class="note bad">' + msi('error') + esc(r.message) + '</div>'; return; }
        $('#mgHasil').innerHTML = '<div class="note ok">' + msi('task_alt') + 'Migrasi selesai.</div>' + hasil(r.data, false) +
          (r.data.pin.length ? '<div class="row"><button class="btn primary" id="mgPin">' + msi('print') + 'Cetak Kartu PIN (' + r.data.pin.length + ')</button><button class="btn" id="mgPinX">' + msi('table_view') + 'Unduh PIN (Excel)</button></div><div class="note warn">' + msi('warning') + 'PIN hanya tampil sekarang. Cetak atau unduh sebelum meninggalkan halaman.</div>' : '');
        b.disabled = true;
        const pin = r.data.pin;
        if (pin.length) {
          $('#mgPin').onclick = function () { UI.cetak(UI.kartuPinHtml(pin, S().set)); };
          $('#mgPinX').onclick = function () { sibuk(this, function () { return UI.unduhXlsx('pin-migrasi', 'PIN', ['Nama', 'NIS/NIP', 'Jenis', 'Kelas', 'PIN'], pin.map(function (x) { return [x.nama, x.nis, x.jenis, x.kelas || '', x.pin]; })); }); };
        }
        APP.segarkanBoot(true);
      });
    };
  }
  function audit(el) {
    const fa = { q: '', page: 1 };
    el.innerHTML = '<div class="card"><div class="tbl-tools"><div class="inp-ic">' + msi('search') + '<input class="inp" type="search" id="auQ" placeholder="Cari pengguna, aksi, objek…"></div></div><div class="tbl-wrap" id="auT"></div><div class="pager" id="auP"></div></div>';
    let t;
    $('#auQ').oninput = function () { clearTimeout(t); const q = this.value.trim(); t = setTimeout(function () { fa.q = q; fa.page = 1; muat(); }, 350); };
    el.addEventListener('click', function (e) { const b = e.target.closest('[data-pg]'); if (b) { fa.page += +b.dataset.pg; muat(); } });
    function muat() {
      const a = { q: fa.q, page: fa.page, size: 50 };
      $('#auT').innerHTML = '<div class="card-b">Memuat…</div>';
      API.call('audit.list', a).then(function (r) {
        if (!$('#auT')) return;
        if (!r.success) return gagal($('#auT'), r);
        const d = r.data, hal = Math.max(1, Math.ceil(d.total / d.size));
        $('#auT').innerHTML = '<table class="tbl th-navy"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Objek</th><th class="hide-sm">Rincian</th></tr></thead><tbody>' +
          (d.rows.length ? d.rows.map(function (x) { return '<tr><td style="white-space:nowrap">' + esc(tglJam(x.waktu)) + '</td><td>' + esc(x.user) + '</td><td><span class="pill gray">' + esc(x.aksi) + '</span></td><td class="mono">' + esc(x.objek) + '</td><td class="hide-sm" style="max-width:380px;word-break:break-word;font-size:12px">' + esc((x.lama ? x.lama + ' → ' : '') + x.baru) + '</td></tr>'; }).join('')
            : '<tr><td colspan="5"><div class="empty">Belum ada catatan.</div></td></tr>') + '</tbody></table>';
        $('#auP').innerHTML = '<span>' + angka(d.total) + ' catatan</span>' + (hal > 1 ? '<div class="row"><button class="btn sm" data-pg="-1" ' + (d.page <= 1 ? 'disabled' : '') + '>' + msi('chevron_left') + '</button><span>Hal ' + d.page + '/' + hal + '</span><button class="btn sm" data-pg="1" ' + (d.page >= hal ? 'disabled' : '') + '>' + msi('chevron_right') + '</button></div>' : '');
      });
    }
    muat();
  }

  /* =================================================================
   * AKUN SAYA (semua peran)
   * =============================================================== */
  P.akun = {
    judul: 'Akun Saya', auto: false,
    render: function (v) {
      const me = S().me, pnb = !APP.staf();
      const gelap = document.documentElement.getAttribute('data-theme') === 'dark';
      v.innerHTML = '<div class="grid g-5-7"><div class="card"><div class="card-b" style="display:grid;gap:14px;justify-items:center;text-align:center">' +
        '<span class="avatar" style="width:72px;height:72px;font-size:26px">' + esc(UI.inisial(me.nama)) + '</span><div><h2 style="font-size:20px">' + esc(me.nama) + '</h2><span class="muted">' + esc(APP.labelPeran(me.role)) + '</span></div>' +
        '<div class="row" style="justify-content:center"><button class="btn" data-act="tema">' + msi(gelap ? 'light_mode' : 'dark_mode') + (gelap ? 'Tema terang' : 'Tema gelap') + '</button><button class="btn danger" data-act="keluar">' + msi('logout') + 'Keluar</button></div>' +
        '<small class="muted">' + esc(S().set.Nama_Madrasah || '') + ' • TAB-SIRFAL v' + esc(S().set.APP_VERSION || '1.0.0') + '</small></div></div>' +
        (me.darurat ? '<div class="card card-b"><div class="note warn">' + msi('warning') + '<span>Anda masuk dengan <b>akses darurat</b>. Buat akun Admin/Bendahara/Kepala di menu Pengguna, lalu gunakan akun tersebut untuk pekerjaan harian. Sandi darurat bisa diganti di sini.</span></div></div>' : '') +
        '<div class="card"><div class="card-h">' + ic('key', 'gold') + '<div class="grow"><h2>Ganti ' + (pnb ? 'PIN' : 'Kata Sandi') + '</h2><p>Setelah diganti, perangkat lain otomatis keluar.</p></div></div>' +
        '<form class="card-b form" id="fAk"><div class="field"><label>' + (pnb ? 'PIN lama' : 'Sandi lama') + '</label><input class="inp" type="password" name="lama" required ' + (pnb ? 'inputmode="numeric" maxlength="6"' : '') + ' autocomplete="current-password"></div>' +
        '<div class="f2"><div class="field"><label>' + (pnb ? 'PIN baru (6 angka)' : 'Sandi baru') + '</label><input class="inp" type="password" name="baru" required ' + (pnb ? 'inputmode="numeric" maxlength="6"' : 'minlength="8"') + ' autocomplete="new-password"></div>' +
        '<div class="field"><label>Ulangi</label><input class="inp" type="password" name="ulang" required ' + (pnb ? 'inputmode="numeric" maxlength="6"' : '') + ' autocomplete="new-password"></div></div><div class="err" hidden></div>' +
        '<div class="row end"><button class="btn primary" type="submit" data-busy="Menyimpan…">' + msi('save') + 'Simpan</button></div></form></div></div>';
      $('#fAk').addEventListener('submit', function (e) {
        e.preventDefault();
        const f = this, d = Object.fromEntries(new FormData(f).entries()), er = $('.err', f);
        if (d.baru !== d.ulang) { er.textContent = 'Ulangan tidak sama.'; er.hidden = false; return; }
        sibuk($('button[type=submit]', f), async function () {
          const r = await API.call(pnb ? 'auth.gantiPin' : 'auth.gantiSandi', { lama: d.lama, baru: d.baru });
          if (!r.success) { er.textContent = r.message; er.hidden = false; return; }
          API.setToken(r.data.token); f.reset(); er.hidden = true; toast(r.message);
        });
      });
    }
  };

  /* =================================================================
   * WALI MURID & GURU PENABUNG
   * =============================================================== */
  P.saya = {
    judul: 'Tabungan Saya', staf: false, roles: ['Wali', 'Guru'],
    render: function (v) {
      const b = S().buku;
      if (!b) { v.innerHTML = '<div class="card card-b">Memuat…</div>'; return; }
      const p = b.profil, wali = APP.peran() === 'Wali';
      const akhir = b.rows.slice(-8).reverse();
      v.innerHTML = '<div class="hero"><div class="who"><span class="avatar">' + esc(UI.inisial(p.nama)) + '</span><div><b style="font-size:16px;line-height:20px;display:block">' + esc(p.nama) + '</b><span style="font-size:13px">' + esc(wali ? 'Kelas ' + p.kelas + ' • NIS ' + p.nis : 'Guru • NIP ' + p.nis) + '</span></div></div>' +
        '<small style="margin-top:10px">Saldo tabungan ' + (wali ? 'ananda' : 'Anda') + '</small><b class="rp">' + rp(p.saldo) + '</b><span style="font-size:13px;opacity:.9">' + esc(S().set.Nama_Madrasah || '') + (p.status !== 'Aktif' ? ' • Status: ' + esc(p.status) : '') + '</span></div>' +
        '<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="kpi">' + ic('trending_up', 'green') + '<div><small>Total setor</small><b>' + rp(b.sum.setor) + '</b></div></div><div class="kpi">' + ic('trending_down', 'blue') + '<div><small>Total tarik</small><b>' + rp(b.sum.tarik) + '</b></div></div>' +
        '<div class="kpi">' + ic('receipt_long', 'teal') + '<div><small>Transaksi</small><b>' + angka(b.rows.length) + '</b></div></div></div>' +
        '<div class="grid g-7-5"><div class="card"><div class="card-h">' + ic('show_chart', 'green') + '<div class="grow"><h2>Pertumbuhan Saldo</h2><p>Saldo di akhir tiap bulan</p></div></div><div class="card-b"><div class="chart"><canvas id="cSaldo"></canvas></div></div></div>' +
        '<div class="card"><div class="card-h">' + ic('history', 'teal') + '<div class="grow"><h2>Transaksi Terakhir</h2></div><a class="btn sm ghost" href="#/buku">Semua' + msi('arrow_forward') + '</a></div><div class="list">' +
        (akhir.length ? akhir.map(function (r) {
          const masuk = r.kredit > 0;
          return '<button class="li" type="button" data-slip="' + esc(r.id) + '">' + ic(masuk ? 'south_west' : 'north_east', masuk ? 'green' : 'blue') + '<div class="grow"><b>' + esc(r.jt) + '</b><small>' + esc(tglJam(r.tgl)) + (r.ket ? ' • ' + esc(r.ket) : '') + '</small></div><div class="amt ' + (masuk ? 'pos' : 'neg') + '">' + (masuk ? '+' + rp(r.kredit) : '−' + rp(r.debit)) + '<small class="muted">Saldo ' + rp(r.saldo) + '</small></div></button>';
        }).join('') : '<div class="empty">' + msi('savings') + 'Belum ada transaksi.</div>') + '</div></div></div>' +
        '<div class="row"><button class="btn primary" id="bCetakBuku">' + msi('print') + 'Cetak / Simpan PDF Buku Tabungan</button><a class="btn" href="#/buku">' + msi('menu_book') + 'Lihat Buku Tabungan</a></div>';
      // Grafik saldo akhir bulan (12 bulan terakhir)
      const now = new Date(), lab = [], kunci = [];
      for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); kunci.push(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2)); lab.push(UI.BLN_P[d.getMonth()].slice(0, 3) + ' ' + String(d.getFullYear()).slice(2)); }
      let s = 0, j = 0; const rows = b.rows;
      const data = kunci.map(function (k) { while (j < rows.length && rows[j].tgl.slice(0, 7) <= k) { s = rows[j].saldo; j++; } return s; });
      UI.grafik('cSaldo', { type: 'line', data: { labels: lab, datasets: [{ label: 'Saldo', data: data, borderColor: UI.WARNA.green, backgroundColor: 'rgba(46,158,79,.12)', fill: true, tension: .3, pointRadius: 3 }] },
        options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return rp(c.raw); } } } }, scales: { y: { beginAtZero: true, ticks: { callback: UI.rpPendek } }, x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true, autoSkipPadding: 8 } } } } });
      $('#bCetakBuku').onclick = function () { UI.cetak(UI.bukuHtml(b, S().set)); };
      $('.list', v).addEventListener('click', function (e) { const x = e.target.closest('[data-slip]'); if (x) window.cetakSlip(x.dataset.slip, x); });
    }
  };
  P.buku = {
    judul: 'Buku Tabungan', staf: false, roles: ['Wali', 'Guru'],
    render: function (v) {
      const b = S().buku;
      if (!b) { v.innerHTML = '<div class="card card-b">Memuat…</div>'; return; }
      v.innerHTML = '<div id="bkIsi"></div>';
      BUKU.gambar($('#bkIsi'), b);
    }
  };

  /* =================================================================
   * VERIFIKASI QR SLIP (publik, tanpa login)
   * =============================================================== */
  P.verifikasi = {
    render: async function (root, arg) {
      const k = arg.join('/');
      root.innerHTML = '<div class="vrf"><div class="login-brand"><div class="logo" style="width:48px;height:48px;border-radius:14px;background:var(--brand-green);color:#fff;display:grid;place-items:center">' + msi('verified') + '</div><div><h1 style="font-size:20px">Verifikasi Slip</h1><p class="muted" style="margin:0">TAB-SIRFAL</p></div></div><div id="vIsi" class="card card-b"><span class="spin"></span> Memeriksa…</div>' +
        '<p style="text-align:center"><a href="#/">Masuk ke aplikasi</a></p></div>';
      if (!API.siap()) { $('#vIsi').innerHTML = '<div class="note bad">Aplikasi belum dikonfigurasi.</div>'; return; }
      const r = await API.publik({ action: 'verifikasi', k: k });
      const el = $('#vIsi'); if (!el) return;
      if (!r.success) { el.innerHTML = '<div class="note bad">' + msi('error') + esc(r.message) + '</div>'; return; }
      const d = r.data;
      el.innerHTML = d.valid
        ? '<div class="big-ok">' + ic('verified', 'green') + '<b style="font-size:18px">Slip ASLI</b><span class="muted">' + esc(d.madrasah || '') + '</span></div><div class="summary" style="margin-top:14px">' +
          '<div class="sr"><span>No. transaksi</span><b class="mono">' + esc(d.id) + '</b></div><div class="sr"><span>Tanggal</span><b>' + esc(tglJam(d.tgl)) + '</b></div><div class="sr"><span>Penabung</span><b>' + esc(d.nama) + (d.kelas ? ' (' + esc(d.kelas) + ')' : '') + '</b></div>' +
          '<div class="sr"><span>Jenis</span><b>' + esc(d.jt) + '</b></div><div class="sr"><span>Nominal</span><b>' + rp(d.nom) + '</b></div>' + (d.jt === 'Tarik' ? '<div class="sr"><span>Potongan</span><b>' + rp(d.pot) + '</b></div><div class="sr total"><span>Total bersih</span><b>' + rp(d.bersih) + '</b></div>' : '') + '</div>' +
          (d.dikoreksi ? '<div class="note warn" style="margin-top:12px">' + msi('warning') + 'Transaksi ini sudah dibatalkan/dikoreksi (' + esc(d.dikoreksi) + ').</div>' : '')
        : '<div class="big-ok">' + ic('gpp_bad', 'red') + '<b style="font-size:18px">Slip TIDAK VALID</b><span class="muted">' + esc(d.alasan) + '</span></div>';
    }
  };
})();
