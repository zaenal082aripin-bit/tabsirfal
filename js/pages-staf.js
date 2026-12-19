/* =====================================================================
 * pages-staf.js — Halaman staf: Beranda, Data Penabung, Input Setoran,
 * Input Penarikan, Mutasi, Penyerahan, Laporan & Buku Tabungan
 * ===================================================================== */
(function () {
  'use strict';
  const P = window.PAGES = window.PAGES || {};
  const { $, $$, esc, rp, rpT, angka, bacaRp, tgl, tglJam, ymd, msi, ic, pill, pillJenis, toast, modal, konfirmasi, sibuk, Tabel } = UI;
  const STAF = ['Admin', 'Bendahara', 'Kepala'];
  const S = function () { return APP.S; };
  const isB = function () { return APP.peran() === 'Bendahara'; };
  const isK = function () { return APP.peran() === 'Kepala'; };
  const isA = function () { return APP.peran() === 'Admin'; };
  function gagal(el, r) { el.innerHTML = '<div class="card card-b"><div class="note bad">' + msi('error') + '<span>' + esc(r && r.message ? r.message : 'Gagal memuat data.') + '</span></div></div>'; }
  function sk(n, h) { let s = ''; for (let i = 0; i < (n || 3); i++) s += '<div class="sk" style="height:' + (h || 18) + 'px;margin:10px 0"></div>'; return s; }
  function grupNama(p) { return p.jenis === 'Guru' ? 'Guru' + (p.jabatan ? ' • ' + p.jabatan : '') : 'Kelas ' + p.kelas; }
  function daftarKelas() { const k = {}; S().pnb.forEach(function (p) { if (p.jenis === 'Siswa' && p.kelas) k[p.kelas] = 1; }); return Object.keys(k).sort(function (a, b) { return a.localeCompare(b, 'id', { numeric: true }); }); }
  function awalBulan() { const d = new Date(); return ymd(new Date(d.getFullYear(), d.getMonth(), 1)); }

  /* =================================================================
   * BERANDA
   * =============================================================== */
  P.beranda = {
    judul: 'Beranda', roles: STAF, staf: true,
    render: function (v) {
      const d = S().dash, set = S().set;
      if (!d) { v.innerHTML = '<div class="kpis">' + '<div class="kpi">' + sk(2) + '</div>'.repeat(1) + '</div>'; return; }
      const blnNama = UI.BLN_P[+d.bulan.slice(5, 7) - 1] + ' ' + d.bulan.slice(0, 4);
      const aksi = isB() ? '<a class="btn primary" href="#/setor">' + msi('add_circle') + 'Input Setoran</a><a class="btn blue" href="#/tarik">' + msi('payments') + 'Catat Penarikan</a>'
        : isK() && d.menunggu.length ? '<a class="btn purple" href="#/penyerahan">' + msi('fact_check') + 'Periksa Penyerahan (' + d.menunggu.length + ')</a>' : '';
      const kpi = function (icn, w, label, val, sub, href) {
        return '<' + (href ? 'a href="' + href + '"' : 'div') + ' class="kpi">' + ic(icn, w) + '<div><small>' + label + '</small><b class="rp">' + val + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</div></' + (href ? 'a' : 'div') + '>';
      };
      // Komposisi saldo per tingkat kelas + guru
      const tk = {};
      Object.keys(d.komposisi).forEach(function (k) { const m = k === 'Guru' ? 'Guru' : 'Kelas ' + ((k.match(/^\d+/) || [k])[0]); tk[m] = (tk[m] || 0) + d.komposisi[k]; });
      const kk = Object.keys(tk).sort(function (a, b) { return a === 'Guru' ? 1 : b === 'Guru' ? -1 : a.localeCompare(b, 'id', { numeric: true }); });
      const tot = kk.reduce(function (a, k) { return a + tk[k]; }, 0) || 1;
      const pct = d.kasBulan > 0 ? d.kasBulanDiterima / d.kasBulan * 100 : 0;

      v.innerHTML =
        '<div class="page-h"><div class="grow"><h2>Ringkasan Tabungan Madrasah</h2><p>Tahun Ajaran ' + esc(set.Tahun_Ajaran || '-') + ' • ' + esc(blnNama) + '</p></div><div class="row">' + aksi + '</div></div>' +
        (isK() && d.menunggu.length ? '<div class="note warn">' + msi('hourglass_top') + '<span><b>' + d.menunggu.length + ' penyerahan kas menunggu pemeriksaan Anda</b> senilai ' + rp(d.menungguKas) + '. <a href="#/penyerahan">Periksa sekarang</a></span></div>' : '') +
        '<div class="kpis">' +
        kpi('account_balance_wallet', 'gold', 'Total Saldo', rp(d.saldo), angka(d.aktif) + ' penabung aktif') +
        kpi('school', 'green', 'Saldo Siswa', rp(d.saldoSiswa), angka(d.aktifSiswa) + ' siswa aktif', '#/laporan/kelas') +
        kpi('badge', 'teal', 'Saldo Guru', rp(d.saldoGuru), angka(d.aktifGuru) + ' guru aktif', '#/laporan/guru') +
        kpi('hourglass_top', 'gold', 'Belum Diserahkan', rp(d.belum), angka(d.belumN) + ' transaksi', isB() ? '#/penyerahan' : null) +
        kpi('trending_up', 'green', 'Setoran Bulan Ini', rp(d.setorBulan), '', '#/mutasi') +
        kpi('trending_down', 'blue', 'Penarikan Bulan Ini', rp(d.tarikBulan), '', '#/mutasi') +
        kpi('percent', 'purple', 'Total Potongan', rp(d.potTotal), 'Bulan ini ' + rp(d.potBulan)) +
        kpi('fact_check', 'purple', 'Menunggu Kepala', rp(d.menungguKas), d.menunggu.length + ' penyerahan', '#/penyerahan') +
        '</div>' +
        '<div class="grid g-dash">' +
        '<div class="card"><div class="card-h"><div class="grow"><h2>Setoran vs Penarikan</h2><p>6 bulan terakhir</p></div><a class="btn sm ghost" href="#/laporan/tren">Detail' + msi('arrow_forward') + '</a></div><div class="card-b"><div class="chart"><canvas id="cTren" aria-label="Grafik setoran dan penarikan"></canvas></div></div></div>' +
        '<div class="card"><div class="card-h"><div class="grow"><h2>Komposisi Saldo</h2><p>Per tingkat kelas & guru</p></div></div><div class="card-b"><div class="chart sm"><canvas id="cKomp"></canvas></div><div class="legend" style="margin-top:12px">' +
        kk.map(function (k, i) { return '<div><i style="background:' + UI.PALET[i % UI.PALET.length] + '"></i><span>' + esc(k) + '</span><b>' + Math.round(tk[k] / tot * 100) + '%</b></div>'; }).join('') + '</div></div></div>' +
        '<div class="card"><div class="card-h"><div class="grow"><h2>Progres Penyerahan</h2><p>Kas ' + esc(blnNama) + ' diterima Kepala</p></div></div><div class="card-b" style="display:grid;gap:12px;text-align:center">' +
        UI.cincin(pct, UI.WARNA.purple, '<small class="muted">diterima</small>') + '<div class="rp"><b>' + rp(d.kasBulanDiterima) + '</b> <span class="muted">/ ' + rp(d.kasBulan) + '</span></div>' +
        (isB() ? '<a class="btn purple block" href="#/penyerahan">' + msi('send') + 'Buat Penyerahan Kas</a>' : '<a class="btn block" href="#/penyerahan">' + msi('fact_check') + 'Lihat Penyerahan</a>') + '</div></div>' +
        '</div>' +
        '<div class="grid g-7-5">' +
        '<div class="card"><div class="card-h">' + ic('class', 'green') + '<div class="grow"><h2>Rekap Per Kelas</h2><p>Jumlah siswa, total setor, tarik, dan saldo.</p></div><a class="btn sm ghost" href="#/laporan/kelas">Detail' + msi('arrow_forward') + '</a></div><div id="bRekap">' + sk(4) + '</div></div>' +
        '<div class="card"><div class="card-h">' + ic('receipt_long', 'blue') + '<div class="grow"><h2>Transaksi Terbaru</h2><p>Setoran & penarikan ber-slip QR.</p></div><a class="btn sm ghost" href="#/mutasi">Mutasi' + msi('arrow_forward') + '</a></div><div class="list">' +
        (d.terbaru.length ? d.terbaru.map(itemTrx).join('') : '<div class="empty">' + msi('receipt_long') + 'Belum ada transaksi.</div>') + '</div></div>' +
        '</div>' +
        '<div class="card"><div class="card-h">' + ic('verified', 'purple') + '<div class="grow"><h2>Rekap Penyerahan ke Kepala Madrasah</h2><p>Serah terima kas bersih (Setor − Tarik + Potongan) dengan berita acara PDF.</p></div></div><div id="bSerah"></div></div>';

      UI.grafikTren('cTren', d.tren);
      UI.grafikDonat('cKomp', kk, kk.map(function (k) { return tk[k]; }));
      new Tabel({ th: 'purple', cari: false, size: 5, judul: 'Rekap Penyerahan', file: 'rekap-penyerahan', rows: d.serahTerbaru, kosong: 'Belum ada penyerahan.', klik: function (r) { return r.id; },
        cols: [
          { k: 'id', label: 'ID', html: function (r) { return '<span class="mono">' + esc(r.id) + '</span>'; } },
          { k: 'dari', label: 'Periode', v: function (r) { return tgl(r.dari) + ' – ' + tgl(r.sampai); } },
          { k: 'setor', label: 'Total Setor', rp: true, hide: true }, { k: 'tarik', label: 'Total Tarik', rp: true, hide: true },
          { k: 'pot', label: 'Potongan', rp: true, hide: true }, { k: 'kas', label: 'Diserahkan', rp: true },
          { k: 'status', label: 'Status', html: function (r) { return pill(r.status); } }
        ] }).mount($('#bSerah'));
      $('#bSerah').addEventListener('click', function (e) { const tr = e.target.closest('tr[data-row]'); if (tr) detailSerah(tr.dataset.row); });
      $('.list', v).addEventListener('click', function (e) { const b = e.target.closest('[data-slip]'); if (b) cetakSlip(b.dataset.slip, b); });
      API.swr('rk_', 'lap.rekapKelas', {}, function (rows, c, err) {
        const el = $('#bRekap'); if (!el) return;
        if (!rows) return gagal(el, err);
        new Tabel({ th: 'green', cari: false, size: 6, unduh: false, total: true, rows: rows, kosong: 'Belum ada data siswa.',
          cols: [{ k: 'kelas', label: 'Kelas' }, { k: 'siswa', label: 'Siswa', num: true, sum: true }, { k: 'setor', label: 'Total Setor', rp: true, sum: true, hide: true },
            { k: 'tarik', label: 'Total Tarik', rp: true, sum: true, hide: true }, { k: 'saldo', label: 'Saldo Akhir', rp: true, sum: true }] }).mount(el);
      });
    }
  };
  function itemTrx(x) {
    const masuk = x.jt === 'Setor' || x.jt === 'Koreksi Tarik';
    return '<button class="li" type="button" data-slip="' + esc(x.id) + '" title="Cetak slip">' + ic(masuk ? 'south_west' : 'north_east', masuk ? 'green' : 'blue') +
      '<div class="grow"><b>' + esc(x.nama) + '</b><small>' + esc((x.pj === 'Guru' ? 'Guru' : 'Kelas ' + x.kelas) + ' • ' + tglJam(x.tgl)) + '</small></div>' +
      '<div class="amt ' + (masuk ? 'pos' : 'neg') + '">' + (masuk ? '+' : '−') + rp(Math.abs(x.nom)) + (x.jt === 'Tarik' && x.pot ? '<small class="muted">Bersih ' + rp(x.bersih) + '</small>' : '<small class="muted">' + esc(x.jt) + '</small>') + '</div></button>';
  }

  /** Cetak slip (ambil tanda QR dari server bila belum ada) */
  async function cetakSlip(id, btn, x) {
    return sibuk(btn, async function () {
      if (!x || !x.sig) {
        const r = await API.call('trx.slip', { id: id });
        if (!r.success) { toast(r.message, 'bad'); return; }
        x = r.data;
      }
      UI.cetak(await UI.slipHtml(x, S().set));
    });
  }
  window.cetakSlip = cetakSlip;

  /* =================================================================
   * DATA PENABUNG
   * =============================================================== */
  const fp = { tab: 'Siswa', kelas: '', status: 'Aktif' };
  let tblPnb = null;
  P.penabung = {
    judul: 'Data Penabung', roles: STAF, staf: true,
    onData: function () { if (tblPnb) tblPnb.set(barisPnb()); const s = $('#pnbSub'); if (s) s.textContent = ringkasPnb(); },
    render: function (v) {
      const kelola = isB() || isA();
      v.innerHTML = '<div class="page-h"><div class="grow"><h2>Data Penabung</h2><p id="pnbSub">' + ringkasPnb() + '</p></div><div class="row">' +
        (kelola ? '<button class="btn primary" data-a="tambah">' + msi('person_add') + 'Tambah Penabung</button><button class="btn" data-a="impor">' + msi('upload_file') + 'Impor Excel</button><button class="btn" data-a="naik">' + msi('upgrade') + 'Naik Kelas</button>' : '') + '</div></div>' +
        '<div class="card"><div class="card-h" style="gap:10px"><div class="seg" id="segJ"><button data-j="Siswa">' + msi('school') + 'Siswa</button><button data-j="Guru">' + msi('badge') + 'Guru</button></div>' +
        '<div class="row" style="margin-left:auto"><select class="inp" id="fKelas" style="min-height:38px;width:auto" aria-label="Filter kelas"></select><select class="inp" id="fStatus" style="min-height:38px;width:auto" aria-label="Filter status"><option value="">Semua status</option>' +
        ['Aktif', 'Lulus', 'Pindah', 'Nonaktif'].map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div></div><div id="tPnb"></div></div>';
      $('#fStatus').value = fp.status;
      gambarFilterKelas();
      const segJ = $('#segJ');
      function setTab(j) { fp.tab = j; $$('button', segJ).forEach(function (b) { b.classList.toggle('on', b.dataset.j === j); }); $('#fKelas').hidden = j === 'Guru'; tblPnb = buatTabelPnb(); tblPnb.mount($('#tPnb')); }
      $$('button', segJ).forEach(function (b) { b.onclick = function () { setTab(b.dataset.j); }; });
      $('#fKelas').onchange = function () { fp.kelas = this.value; tblPnb.set(barisPnb()); };
      $('#fStatus').onchange = function () { fp.status = this.value; tblPnb.set(barisPnb()); };
      setTab(fp.tab);
      v.addEventListener('click', aksiPnb);
    }
  };
  function ringkasPnb() {
    const a = S().pnb.filter(function (p) { return p.status === 'Aktif'; });
    return angka(a.filter(function (p) { return p.jenis === 'Siswa'; }).length) + ' siswa & ' + angka(a.filter(function (p) { return p.jenis === 'Guru'; }).length) + ' guru aktif • Total saldo ' + rp(S().pnb.reduce(function (s, p) { return s + p.saldo; }, 0));
  }
  function gambarFilterKelas() {
    const el = $('#fKelas'); if (!el) return;
    el.innerHTML = '<option value="">Semua kelas</option>' + daftarKelas().map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('');
    el.value = fp.kelas;
  }
  function barisPnb() {
    return S().pnb.filter(function (p) { return p.jenis === fp.tab && (!fp.status || p.status === fp.status) && (fp.tab === 'Guru' || !fp.kelas || p.kelas === fp.kelas); });
  }
  function buatTabelPnb() {
    const guru = fp.tab === 'Guru';
    return new Tabel({
      th: guru ? 'gold' : 'green', size: 20, total: true, judul: 'Data Penabung ' + fp.tab, file: 'penabung-' + fp.tab.toLowerCase(), rows: barisPnb(), sortAwal: guru ? 0 : 1,
      kosong: 'Belum ada ' + fp.tab.toLowerCase() + '. Tambahkan lewat tombol Tambah Penabung atau Impor Excel.',
      cols: [
        { k: 'nama', label: 'Nama', html: function (p) { return '<b>' + esc(p.nama) + '</b><span class="sub mono">' + esc(p.nis) + '</span>'; }, ex: function (p) { return p.nama; } },
        guru ? { k: 'jabatan', label: 'Jabatan', hide: true } : { k: 'kelas', label: 'Kelas' },
        { k: 'nis', label: guru ? 'NIP' : 'NIS', hide: true, html: function (p) { return '<span class="mono">' + esc(p.nis) + '</span>'; } },
        guru ? { k: 'hp', label: 'No HP', hide: true } : { k: 'wali', label: 'Nama Wali', hide: true },
        { k: 'saldo', label: 'Saldo', rp: true, sum: true },
        { k: 'status', label: 'Status', html: function (p) { return pill(p.status); } }
      ],
      aksi: function (p) {
        return '<a class="btn sm icon" href="#/laporan/buku/' + esc(p.id) + '" title="Buku tabungan" aria-label="Buku tabungan">' + msi('menu_book') + '</a>' +
          (isB() || isA() ? '<button class="btn sm icon" data-a="ubah" data-id="' + esc(p.id) + '" title="Ubah data" aria-label="Ubah">' + msi('edit') + '</button><button class="btn sm icon" data-a="status" data-id="' + esc(p.id) + '" title="Ubah status" aria-label="Ubah status">' + msi('toggle_on') + '</button>' : '') +
          (isA() ? '<button class="btn sm icon" data-a="pin" data-id="' + esc(p.id) + '" title="Reset PIN" aria-label="Reset PIN">' + msi('pin') + '</button>' : '');
      }
    });
  }
  function aksiPnb(e) {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a, p = b.dataset.id ? APP.cariPnb(b.dataset.id) : null;
    if (a === 'tambah') formPnb();
    else if (a === 'ubah') formPnb(p);
    else if (a === 'impor') formImpor();
    else if (a === 'naik') formNaik();
    else if (a === 'status') formStatus(p);
    else if (a === 'pin') resetPin(p, b);
  }
  function formPnb(p) {
    const baru = !p;
    p = p || { jenis: fp.tab, nis: '', nama: '', kelas: fp.kelas || '', jabatan: '', wali: '', hp: '' };
    const m = modal({
      title: baru ? 'Tambah Penabung' : 'Ubah Data Penabung', icon: baru ? 'person_add' : 'edit',
      body: '<form class="form" id="fPnb">' + (baru ? '<div class="seg" id="segJenis"><button type="button" data-j="Siswa">' + msi('school') + 'Siswa</button><button type="button" data-j="Guru">' + msi('badge') + 'Guru</button></div>' : '') +
        '<div class="f2"><div class="field"><label id="lNis">NIS</label><input class="inp mono" name="nis" required maxlength="40" value="' + esc(p.nis) + '"></div>' +
        '<div class="field"><label>Nama lengkap</label><input class="inp" name="nama" required maxlength="120" value="' + esc(p.nama) + '"></div></div>' +
        '<div class="f2" data-s><div class="field"><label>Kelas</label><input class="inp" name="kelas" list="dlKelas" maxlength="20" value="' + esc(p.kelas) + '" placeholder="mis. 7A"><datalist id="dlKelas">' + daftarKelas().map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist></div>' +
        '<div class="field"><label>Nama wali</label><input class="inp" name="wali" maxlength="120" value="' + esc(p.wali) + '"></div></div>' +
        '<div class="field" data-g><label>Jabatan / mapel</label><input class="inp" name="jabatan" maxlength="80" value="' + esc(p.jabatan) + '"></div>' +
        '<div class="field"><label>No HP (opsional)</label><input class="inp" name="hp" inputmode="tel" maxlength="20" value="' + esc(p.hp || '') + '"></div><div class="err" hidden></div></form>',
      foot: '<button class="btn" data-x>Batal</button><button class="btn primary" id="bSimpanPnb" data-busy="Menyimpan…">' + msi('save') + 'Simpan</button>'
    });
    let jenis = p.jenis;
    function setJ(j) { jenis = j; $$('#segJenis button', m.el).forEach(function (x) { x.classList.toggle('on', x.dataset.j === j); }); $('[data-s]', m.el).hidden = j === 'Guru'; $('[data-g]', m.el).hidden = j !== 'Guru'; $('#lNis', m.el).textContent = j === 'Guru' ? 'NIP' : 'NIS'; }
    $$('#segJenis button', m.el).forEach(function (x) { x.onclick = function () { setJ(x.dataset.j); }; });
    setJ(jenis);
    const f = $('#fPnb', m.el);
    async function simpan() {
      const d = Object.fromEntries(new FormData(f).entries());
      d.jenis = jenis; if (!baru) d.id = p.id;
      const err = $('.err', f); err.hidden = true;
      const r = await API.call('penabung.simpan', d);
      if (!r.success) { err.textContent = r.message; err.hidden = false; return; }
      if (baru) {
        S().pnb.push({ id: r.data.id, jenis: jenis, nis: d.nis.replace(/\s+/g, ''), nama: d.nama, kelas: jenis === 'Guru' ? '' : d.kelas.toUpperCase(), jabatan: d.jabatan || '', wali: d.wali || '', hp: d.hp || '', saldo: 0, status: 'Aktif' });
        m.close();
        tampilPin([{ nama: d.nama, nis: r.data.nis, kelas: d.kelas.toUpperCase(), jenis: jenis, pin: r.data.pin }], 'Penabung ditambahkan');
      } else {
        Object.assign(p, { nis: d.nis, nama: d.nama, kelas: (d.kelas || '').toUpperCase(), wali: d.wali || '', jabatan: d.jabatan || '', hp: d.hp || '' });
        m.close(); toast(r.message);
      }
      APP.segarHalaman();
    }
    f.addEventListener('submit', function (e) { e.preventDefault(); sibuk($('#bSimpanPnb', m.el), simpan); });
    $('#bSimpanPnb', m.el).onclick = function () { if (f.reportValidity()) sibuk(this, simpan); };
  }
  function tampilPin(list, judul) {
    const satu = list.length === 1;
    const m = modal({
      title: judul || 'PIN Penabung', icon: 'key', warna: 'gold', wide: !satu,
      body: '<div class="note warn">' + msi('warning') + '<span>PIN hanya tampil <b>sekali</b>. Cetak kartu PIN atau unduh daftar sekarang, lalu berikan kepada wali/guru. Mereka wajib mengganti PIN saat masuk pertama.</span></div>' +
        (satu ? '<div style="text-align:center"><b>' + esc(list[0].nama) + '</b><div class="muted">Login: ' + esc(list[0].nis) + '</div></div><div class="secret">' + esc(list[0].pin) + '</div>'
          : '<div class="tbl-wrap" style="max-height:340px"><table class="tbl"><thead><tr><th>Nama</th><th>NIS/NIP</th><th>Kelas</th><th>PIN</th></tr></thead><tbody>' + list.map(function (x) { return '<tr><td>' + esc(x.nama) + '</td><td class="mono">' + esc(x.nis) + '</td><td>' + esc(x.jenis === 'Guru' ? 'Guru' : x.kelas) + '</td><td class="mono"><b>' + esc(x.pin) + '</b></td></tr>'; }).join('') + '</tbody></table></div>'),
      foot: '<button class="btn" id="bPinX">' + msi('table_view') + 'Unduh Excel</button><button class="btn primary" id="bPinC">' + msi('print') + 'Cetak Kartu PIN</button>'
    });
    $('#bPinC', m.el).onclick = function () { UI.cetak(UI.kartuPinHtml(list, S().set)); };
    $('#bPinX', m.el).onclick = function () { sibuk(this, function () { return UI.unduhXlsx('pin-penabung', 'PIN', ['Nama', 'NIS/NIP', 'Jenis', 'Kelas', 'PIN'], list.map(function (x) { return [x.nama, x.nis, x.jenis, x.kelas || '', x.pin]; })); }); };
  }
  function formStatus(p) {
    const m = modal({
      title: 'Ubah Status', icon: 'toggle_on',
      body: '<p style="margin:0"><b>' + esc(p.nama) + '</b> — saldo ' + rp(p.saldo) + '</p><div class="field"><label>Status baru</label><select class="inp" id="selSt">' + ['Aktif', 'Lulus', 'Pindah', 'Nonaktif'].map(function (s) { return '<option' + (s === p.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select>' +
        '<small>Lulus/Pindah: tidak bisa setor, tetapi saldo masih bisa ditarik. Nonaktif: tidak bisa transaksi & login.</small></div>',
      foot: '<button class="btn" data-x>Batal</button><button class="btn primary" id="bSt">Simpan</button>'
    });
    $('#bSt', m.el).onclick = function () {
      const st = $('#selSt', m.el).value;
      sibuk(this, async function () {
        const r = await API.call('penabung.status', { id: p.id, status: st });
        if (!r.success) return toast(r.message, 'bad');
        p.status = st; m.close(); toast(r.message); APP.segarHalaman();
      });
    };
  }
  async function resetPin(p, btn) {
    if (!await konfirmasi({ title: 'Reset PIN', text: 'Buat PIN baru untuk ' + p.nama + '? PIN lama langsung tidak berlaku.', ok: 'Reset PIN' })) return;
    sibuk(btn, async function () {
      const r = await API.call('penabung.resetPin', { id: p.id });
      if (!r.success) return toast(r.message, 'bad');
      tampilPin([{ nama: r.data.nama, nis: r.data.nis, kelas: p.kelas, jenis: p.jenis, pin: r.data.pin }], 'PIN baru');
    });
  }
  const ALIAS = { jenis: ['jenis', 'kategori', 'tipe'], nis: ['nis_nip', 'nis', 'nip', 'nisn', 'no induk', 'nis/nip'], nama: ['nama', 'nama lengkap', 'nama siswa', 'nama guru'], kelas: ['kelas', 'rombel'], jabatan: ['jabatan', 'mapel'], wali: ['nama_wali', 'nama wali', 'wali', 'orang tua'], hp: ['no_hp', 'no hp', 'hp', 'wa', 'no wa'] };
  function formImpor() {
    let rows = [];
    const m = modal({
      title: 'Impor Penabung dari Excel', icon: 'upload_file', wide: true,
      body: '<div class="note info">' + msi('info') + '<span>Kolom yang dibaca: <b>Jenis</b> (Siswa/Guru), <b>NIS_NIP</b>, <b>Nama</b>, <b>Kelas</b>, Jabatan, Nama_Wali, No_HP. NIS/NIP yang sudah ada akan <b>diperbarui</b>, bukan digandakan, jadi aman diulang. Saldo tidak diimpor di sini (gunakan Migrasi di Pengaturan untuk saldo awal).</span></div>' +
        '<div class="row"><button class="btn" id="bTpl">' + msi('download') + 'Unduh Template</button><label class="btn primary">' + msi('upload') + 'Pilih Berkas (.xlsx / .csv)<input type="file" id="fImp" accept=".xlsx,.xls,.csv" hidden></label></div><div id="impHasil"></div>',
      foot: '<button class="btn" data-x>Tutup</button><button class="btn primary" id="bImp" disabled data-busy="Mengimpor…">' + msi('play_arrow') + 'Jalankan Impor</button>'
    });
    $('#bTpl', m.el).onclick = function () { sibuk(this, function () { return UI.unduhXlsx('template-penabung', 'Penabung', ['Jenis', 'NIS_NIP', 'Nama', 'Kelas', 'Jabatan', 'Nama_Wali', 'No_HP'], [['Siswa', '0012345', 'Ahmad Fauzi', '7A', '', 'Bapak Fauzi', '081234567890'], ['Guru', '198403122010012001', 'Nurhayati, S.Pd.', '', 'Guru Matematika', '', '']]); }); };
    $('#fImp', m.el).onchange = async function () {
      const f = this.files[0]; if (!f) return;
      const el = $('#impHasil', m.el);
      el.innerHTML = sk(2);
      try {
        await UI.lib('xlsx');
        const wb = window.XLSX.read(await f.arrayBuffer(), { type: 'array' });
        const data = window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', raw: false });
        rows = data.map(function (r) {
          const o = {}, low = {};
          Object.keys(r).forEach(function (k) { low[k.trim().toLowerCase()] = r[k]; });
          Object.keys(ALIAS).forEach(function (k) { ALIAS[k].some(function (a) { if (low[a] !== undefined && low[a] !== '') { o[k] = String(low[a]).trim(); return true; } return false; }); });
          o.jenis = /guru/i.test(o.jenis || '') ? 'Guru' : 'Siswa';
          return o;
        }).filter(function (o) { return o.nis || o.nama; });
        if (!rows.length) { el.innerHTML = '<div class="note bad">' + msi('error') + 'Tidak ada baris data yang terbaca. Pastikan baris pertama berisi judul kolom.</div>'; return; }
        const r = await API.call('penabung.impor', { rows: rows, dryRun: true });
        if (!r.success) { el.innerHTML = '<div class="note bad">' + msi('error') + esc(r.message) + '</div>'; return; }
        el.innerHTML = hasilImpor(r.data, true, rows.length);
        $('#bImp', m.el).disabled = !(r.data.tambah || r.data.ubah);
      } catch (e) { el.innerHTML = '<div class="note bad">' + msi('error') + 'Berkas tidak dapat dibaca: ' + esc(e.message) + '</div>'; }
    };
    $('#bImp', m.el).onclick = function () {
      sibuk(this, async function () {
        const r = await API.call('penabung.impor', { rows: rows }, { timeout: 300000 });
        if (!r.success) return toast(r.message, 'bad');
        m.close();
        toast('Impor selesai: ' + r.data.tambah + ' ditambah, ' + r.data.ubah + ' diperbarui.');
        await APP.segarkanBoot(true);
        if (r.data.pin.length) tampilPin(r.data.pin, 'PIN penabung baru (' + r.data.pin.length + ')');
      });
    };
  }
  function hasilImpor(d, pindai, n) {
    return '<div class="stat-row"><div class="stat"><small>Baris terbaca</small><b>' + angka(n || d.total || 0) + '</b></div><div class="stat"><small>Akan ditambah</small><b class="pos">' + angka(d.tambah) + '</b></div>' +
      '<div class="stat"><small>Akan diperbarui</small><b>' + angka(d.ubah) + '</b></div><div class="stat"><small>Dilewati</small><b class="muted">' + angka(d.lewati) + '</b></div></div>' +
      (d.error.length ? '<div class="note bad">' + msi('error') + '<span><b>' + d.error.length + ' baris bermasalah</b> (tidak diimpor):<br>' + d.error.slice(0, 8).map(esc).join('<br>') + (d.error.length > 8 ? '<br>…' : '') + '</span></div>' : '') +
      (pindai ? '<p class="hint">Ini hasil pemeriksaan. Belum ada data yang ditulis. Tekan <b>Jalankan Impor</b> untuk menyimpan.</p>' : '');
  }
  function formNaik() {
    const kls = {};
    S().pnb.forEach(function (p) { if (p.jenis === 'Siswa' && p.status === 'Aktif' && p.kelas) kls[p.kelas] = (kls[p.kelas] || 0) + 1; });
    const daftar = Object.keys(kls).sort(function (a, b) { return a.localeCompare(b, 'id', { numeric: true }); });
    const maks = Math.max.apply(null, daftar.map(function (k) { return +(k.match(/^\d+/) || [0])[0]; }).concat([0]));
    function saran(k) { const m = k.match(/^(\d+)(.*)$/); if (!m) return ''; return +m[1] === maks ? 'LULUS' : (+m[1] + 1) + m[2]; }
    const m = modal({
      title: 'Kenaikan Kelas Massal', icon: 'upgrade', wide: true,
      body: daftar.length ? '<div class="note info">' + msi('info') + '<span>Isi kelas tujuan untuk setiap kelas. Tulis <b>LULUS</b> untuk meluluskan (status jadi Lulus, saldo tetap bisa ditarik). Kosongkan bila kelas tidak berubah.</span></div>' +
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kelas sekarang</th><th class="n">Siswa</th><th>Kelas tujuan</th></tr></thead><tbody>' + daftar.map(function (k) {
          return '<tr><td><b>' + esc(k) + '</b></td><td class="n">' + kls[k] + '</td><td><input class="inp" data-k="' + esc(k) + '" value="' + esc(saran(k)) + '" style="min-height:36px;max-width:160px"></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty">Belum ada siswa aktif.</div>',
      foot: '<button class="btn" data-x>Batal</button><button class="btn primary" id="bNaik" ' + (daftar.length ? '' : 'disabled') + '>' + msi('upgrade') + 'Proses Kenaikan</button>'
    });
    $('#bNaik', m.el).onclick = async function () {
      const map = {};
      $$('input[data-k]', m.el).forEach(function (i) { if (i.value.trim()) map[i.dataset.k] = i.value.trim().toUpperCase(); });
      if (!Object.keys(map).length) return toast('Belum ada kelas tujuan yang diisi.', 'bad');
      const btn = this;
      if (!await konfirmasi({ title: 'Proses kenaikan kelas?', text: Object.keys(map).length + ' kelas akan diubah. Lanjutkan?', ok: 'Proses' })) return;
      sibuk(btn, async function () {
        const r = await API.call('penabung.naikKelas', { map: map });
        if (!r.success) return toast(r.message, 'bad');
        m.close(); toast(r.message); fp.kelas = ''; APP.segarkanBoot(true);
      });
    };
  }

  /* =================================================================
   * INPUT SETORAN & PENARIKAN (form kasir cepat)
   * =============================================================== */
  const fs = { setor: { p: null }, tarik: { p: null } };
  function halamanTrx(jenis) {
    const setor = jenis === 'setor';
    const st = fs[jenis];
    return {
      judul: setor ? 'Input Setoran' : 'Input Penarikan', roles: ['Bendahara'], staf: true,
      onData: function () { if (st.p) { st.p = APP.cariPnb(st.p.id) || st.p; gambarPilih(); hitung(); } gambarSesi(); },
      render: function (v) {
        const set = S().set;
        v.innerHTML = '<div class="page-h"><div class="grow"><h2>' + (setor ? 'Input Setoran Tunai' : 'Input Penarikan Tunai') + '</h2><p>' + (setor ? 'Saldo diperbarui otomatis dan slip ber-QR siap dicetak.' : 'Potongan persentase dan total bersih dihitung otomatis.') + '</p></div>' +
          (setor ? '<span class="pill green">' + msi('info') + 'Minimal ' + rp(set.Min_Setor) + '</span>' : '<span class="pill purple">Potongan default ' + (set.Persen_Potongan_Default || 0) + '%</span>' + (set.Min_Saldo_Tersisa ? '<span class="pill gold">Saldo minimal tersisa ' + rp(set.Min_Saldo_Tersisa) + '</span>' : '')) + '</div>' +
          '<div class="grid g-5-7"><div class="card"><div class="card-h">' + ic('person_search', setor ? 'green' : 'blue') + '<div class="grow"><h2>Pilih Penabung</h2><p>Ketik nama, NIS/NIP, atau kelas</p></div></div><div class="card-b form"><div id="pk"></div><div id="dipilih"></div></div></div>' +
          '<div class="card"><div class="card-h">' + ic(setor ? 'add_card' : 'calculate', setor ? 'green' : 'blue') + '<div class="grow"><h2>' + (setor ? 'Detail Setoran' : 'Detail Penarikan') + '</h2><p>' + (setor ? 'Tekan Enter untuk menyimpan' : 'Potongan & total bersih dihitung otomatis') + '</p></div></div>' +
          '<form class="card-b form" id="fTrx" novalidate>' +
          (setor ? '<div class="field"><label for="nom">Nominal setoran</label><div class="inp-ic"><span class="ms" style="font-family:var(--f-head);font-weight:700;font-size:16px;width:auto">Rp</span><input class="inp big" id="nom" inputmode="numeric" autocomplete="off" placeholder="0"></div></div>' +
            '<div class="chips">' + [2000, 5000, 10000, 20000, 50000, 100000].map(function (n) { return '<button type="button" class="chip" data-n="' + n + '">' + rp(n) + '</button>'; }).join('') + '</div>' +
            '<div class="field"><label for="ket">Keterangan (opsional)</label><input class="inp" id="ket" maxlength="200" placeholder="mis. Tabungan pekan 2"></div>'
            : '<div class="f2"><div class="field"><label for="nom">Nominal penarikan</label><div class="inp-ic"><span class="ms" style="font-family:var(--f-head);font-weight:700;font-size:16px;width:auto">Rp</span><input class="inp big" id="nom" inputmode="numeric" autocomplete="off" placeholder="0"></div></div>' +
            '<div class="field"><label for="pers">Potongan (%)</label><div class="inp-ic"><span class="ms">percent</span><input class="inp big" id="pers" inputmode="decimal" autocomplete="off" value="' + esc(set.Persen_Potongan_Default || 0) + '"></div></div></div>' +
            '<div class="chips"><button type="button" class="chip" data-n="semua">Tarik semua</button>' + [50000, 100000, 200000, 500000].map(function (n) { return '<button type="button" class="chip" data-n="' + n + '">' + rp(n) + '</button>'; }).join('') + '</div>' +
            '<div class="field"><label for="ket">Alasan penarikan</label><textarea class="inp" id="ket" maxlength="200" placeholder="mis. Keperluan study tour" style="min-height:60px"></textarea></div>') +
          '<div class="summary" id="ring"></div><div class="err" id="eTrx" hidden></div>' +
          '<button class="btn ' + (setor ? 'primary' : 'blue') + ' lg block" type="submit" id="bTrx" data-busy="Menyimpan…">' + msi('check_circle') + (setor ? 'Simpan Setoran' : 'Simpan Penarikan') + '</button></form></div></div>' +
          '<div class="card" id="cSesi" hidden><div class="card-h">' + ic('history', 'teal') + '<div class="grow"><h2>Transaksi Sesi Ini</h2><p>Yang Anda catat sejak halaman dibuka</p></div></div><div class="list" id="lSesi"></div></div>';
        UI.pemilih($('#pk'), {
          data: function () { return S().pnb; },
          saring: function (p) { return setor ? p.status === 'Aktif' : p.status !== 'Nonaktif'; },
          terakhir: function () { return S().terakhir; },
          onPick: function (p) { st.p = p; APP.catatTerakhir(p.id); gambarPilih(); hitung(); setTimeout(function () { $('#nom').focus(); }, 0); }
        });
        const nom = $('#nom');
        nom.addEventListener('input', function () { const n = bacaRp(nom.value); nom.value = n ? angka(n) : ''; hitung(); });
        const pers = $('#pers'); if (pers) pers.addEventListener('input', hitung);
        $('.chips', v).addEventListener('click', function (e) {
          const c = e.target.closest('[data-n]'); if (!c) return;
          if (c.dataset.n === 'semua') { if (!st.p) return toast('Pilih penabung dulu.', 'bad'); nom.value = angka(Math.max(0, st.p.saldo - (st.p.status === 'Aktif' ? Number(S().set.Min_Saldo_Tersisa) || 0 : 0))); }
          else nom.value = angka((setor ? bacaRp(nom.value) : 0) + Number(c.dataset.n));
          hitung(); nom.focus();
        });
        $('#fTrx').addEventListener('submit', function (e) { e.preventDefault(); simpan(); });
        if (setor) nom.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); simpan(); } });
        $('#dipilih').addEventListener('click', function (e) { if (e.target.closest('[data-ganti]')) { st.p = null; gambarPilih(); hitung(); } });
        gambarPilih(); hitung(); gambarSesi();
        $('#lSesi').addEventListener('click', function (e) { const b = e.target.closest('[data-slip]'); if (b) cetakSlip(b.dataset.slip, b, S().sesiTrx.find(function (x) { return x.id === b.dataset.slip; })); });
        setTimeout(function () { const i = $('#pk input'), a = document.activeElement; if (i && !st.p && window.innerWidth > 1023 && (!a || a === document.body)) i.focus(); }, 50);
      }
    };
    function gambarPilih() {
      const el = $('#dipilih'); if (!el) return;
      const p = st.p;
      el.innerHTML = p ? '<div class="chosen"><span class="avatar">' + esc(UI.inisial(p.nama)) + '</span><div class="grow"><b>' + esc(p.nama) + '</b><small class="muted">' + esc(grupNama(p)) + ' • ' + esc(p.nis) + '</small>' + (p.status !== 'Aktif' ? ' ' + pill(p.status) : '') + '</div>' +
        '<div class="saldo"><small>Saldo saat ini</small><b>' + rp(p.saldo) + '</b></div></div><div class="row between"><a class="btn sm ghost" href="#/laporan/buku/' + esc(p.id) + '">' + msi('menu_book') + 'Buku tabungan</a><button class="btn sm ghost" data-ganti type="button">' + msi('swap_horiz') + 'Ganti penabung</button></div>'
        : '<div class="empty" style="padding:24px">' + msi('person_search') + 'Belum ada penabung dipilih.</div>';
    }
    function nilai() {
      const n = bacaRp($('#nom') && $('#nom').value);
      let pr = setor ? 0 : Number(String(($('#pers') || {}).value || '0').replace(',', '.'));
      if (!isFinite(pr)) pr = NaN;
      const pot = setor ? 0 : Math.round(n * (pr || 0) / 100);
      return { n: n, pr: pr, pot: pot, bersih: n - pot };
    }
    function hitung() {
      const el = $('#ring'); if (!el) return;
      const x = nilai(), p = st.p, set = S().set;
      const saldo = p ? p.saldo : 0;
      const sesudah = setor ? saldo + x.n : saldo - x.n;
      let pesan = '';
      if (!setor) {
        const minS = p && p.status === 'Aktif' ? Number(set.Min_Saldo_Tersisa) || 0 : 0;
        if (p && x.n > saldo - minS) pesan = 'Saldo tidak cukup. Maksimal penarikan ' + rp(Math.max(0, saldo - minS)) + '.';
        if (isNaN(x.pr) || x.pr < 0 || x.pr > 100) pesan = 'Persen potongan harus 0 sampai 100.';
      }
      el.innerHTML = setor
        ? '<div class="sr"><span>Saldo saat ini</span><b>' + rp(saldo) + '</b></div><div class="sr"><span>Setoran</span><b class="pos">+' + rp(x.n) + '</b></div><div class="sr total"><span>Saldo sesudah setoran</span><b>' + rp(sesudah) + '</b></div>'
        : '<div class="sr"><span>Nominal penarikan</span><b>' + rp(x.n) + '</b></div><div class="sr"><span>Potongan (' + (isNaN(x.pr) ? '-' : x.pr) + '%)</span><b class="neg">−' + rp(x.pot) + '</b></div>' +
          '<div class="sr total"><span>Total bersih diterima</span><b>' + rp(x.bersih) + '</b></div><div class="sr"><span>Saldo sesudah penarikan</span><b class="' + (sesudah < 0 ? 'neg' : '') + '">' + rp(sesudah) + '</b></div>';
      const e = $('#eTrx'); e.textContent = pesan; e.hidden = !pesan;
    }
    async function simpan() {
      const btn = $('#bTrx'), e = $('#eTrx');
      if (btn.classList.contains('busy')) return;
      const x = nilai(), p = st.p, ket = $('#ket').value.trim();
      const tolak = function (m) { e.textContent = m; e.hidden = false; };
      if (!p) { tolak('Pilih penabung dulu.'); $('#pk input').focus(); return; }
      if (!x.n) { tolak('Isi nominal.'); $('#nom').focus(); return; }
      if (setor && x.n < (Number(S().set.Min_Setor) || 0)) return tolak('Setoran minimal ' + rp(S().set.Min_Setor) + '.');
      if (!setor && !ket) { tolak('Alasan penarikan wajib diisi.'); $('#ket').focus(); return; }
      if (!setor && !e.hidden) return;
      await sibuk(btn, async function () {
        const r = await API.call(setor ? 'trx.setor' : 'trx.tarik', setor ? { id: p.id, nominal: x.n, ket: ket } : { id: p.id, nominal: x.n, persen: x.pr, ket: ket });
        if (!r.success) { tolak(r.message); toast(r.message, 'bad'); return; }
        const d = r.data;
        APP.ubahSaldo(p.id, d.ss);
        S().sesiTrx.unshift(d);
        st.p = APP.cariPnb(p.id) || p;
        $('#nom').value = ''; $('#ket').value = '';
        gambarPilih(); hitung(); gambarSesi();
        suksesTrx(d, setor);
      });
    }
    function gambarSesi() {
      const el = $('#lSesi'); if (!el) return;
      const list = S().sesiTrx.filter(function (x) { return setor ? x.jt === 'Setor' : x.jt === 'Tarik'; });
      $('#cSesi').hidden = !list.length;
      el.innerHTML = list.slice(0, 15).map(itemTrx).join('');
    }
    function suksesTrx(d, setor) {
      const m = modal({
        title: setor ? 'Setoran Tersimpan' : 'Penarikan Tercatat', icon: 'check_circle', warna: setor ? 'green' : 'blue', noFocus: true,
        body: '<div class="big-ok">' + ic(setor ? 'savings' : 'payments', setor ? 'green' : 'blue') + '<span class="muted">' + esc(d.nama) + ' • ' + esc(d.pj === 'Guru' ? 'Guru' : 'Kelas ' + d.kelas) + '</span>' +
          '<b class="amt">' + rp(setor ? d.nom : d.bersih) + '</b><span class="muted">' + (setor ? 'disetor' : 'diserahkan kepada penabung (potongan ' + rp(d.pot) + ')') + '</span></div>' +
          '<div class="summary"><div class="sr"><span>No. transaksi</span><b class="mono">' + esc(d.id) + '</b></div><div class="sr"><span>Saldo sebelum</span><b>' + rp(d.sb) + '</b></div><div class="sr total"><span>Saldo sekarang</span><b>' + rp(d.ss) + '</b></div></div>',
        foot: '<button class="btn" id="bSlip">' + msi('print') + 'Cetak Slip</button><button class="btn ' + (setor ? 'primary' : 'blue') + '" id="bLagi">' + msi('add') + 'Transaksi Baru</button>'
      });
      $('#bSlip', m.el).onclick = function () { cetakSlip(d.id, this, d); };
      $('#bLagi', m.el).onclick = function () { m.close(); st.p = null; gambarPilih(); hitung(); $('#pk input').focus(); };
      setTimeout(function () { const b = $('#bLagi', m.el); if (b) b.focus(); }, 30);
    }
  }
  P.setor = halamanTrx('setor');
  P.tarik = halamanTrx('tarik');

  /* =================================================================
   * MUTASI TRANSAKSI (filter + halaman dari server)
   * =============================================================== */
  const fm = { dari: '', sampai: '', jenis: 'Semua', pj: 'Semua', kelas: '', serah: '', q: '', page: 1, size: 25 };
  P.mutasi = {
    judul: 'Mutasi Transaksi', roles: STAF, staf: true,
    muatUlang: function () { muatMutasi(true); },
    onData: function () { muatMutasi(); },
    render: function (v) {
      if (!fm.dari) { fm.dari = awalBulan(); fm.sampai = ymd(); }
      v.innerHTML = '<div class="page-h"><div class="grow"><h2>Mutasi Transaksi</h2><p>Semua setoran, penarikan, dan koreksi. Transaksi tidak dapat dihapus, hanya dikoreksi.</p></div></div>' +
        '<div class="card card-b"><form class="filters" id="fMut">' +
        '<div class="field"><label>Dari</label><input class="inp" type="date" name="dari" value="' + fm.dari + '"></div><div class="field"><label>Sampai</label><input class="inp" type="date" name="sampai" value="' + fm.sampai + '"></div>' +
        '<div class="field"><label>Jenis</label><select class="inp" name="jenis">' + ['Semua', 'Setor', 'Tarik', 'Koreksi'].map(function (x) { return '<option' + (x === fm.jenis ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Penabung</label><select class="inp" name="pj">' + ['Semua', 'Siswa', 'Guru'].map(function (x) { return '<option' + (x === fm.pj ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Kelas</label><select class="inp" name="kelas"><option value="">Semua</option>' + daftarKelas().map(function (k) { return '<option' + (k === fm.kelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Penyerahan</label><select class="inp" name="serah"><option value="">Semua</option><option value="belum"' + (fm.serah === 'belum' ? ' selected' : '') + '>Belum diserahkan</option><option value="sudah"' + (fm.serah === 'sudah' ? ' selected' : '') + '>Sudah diserahkan</option></select></div>' +
        '<div class="field" style="grid-column:span 2"><label>Cari</label><div class="inp-ic">' + msi('search') + '<input class="inp" type="search" name="q" placeholder="Nama, NIS, ID transaksi, keterangan" value="' + esc(fm.q) + '"></div></div></form></div>' +
        '<div class="stat-row" id="mSum"></div>' +
        '<div class="card"><div class="tbl-tools"><b>Daftar transaksi</b><div class="row" style="margin-left:auto"><button class="btn sm" data-x="xlsx">' + msi('table_view') + 'Unduh Excel</button><button class="btn sm" data-x="pdf">' + msi('picture_as_pdf') + 'Unduh PDF</button></div></div><div class="tbl-wrap" id="mTbl">' + sk(6, 24) + '</div><div class="pager" id="mPg"></div></div>';
      let t;
      $('#fMut').addEventListener('input', function (e) {
        const f = new FormData(this);
        ['dari', 'sampai', 'jenis', 'pj', 'kelas', 'serah', 'q'].forEach(function (k) { fm[k] = f.get(k) || ''; });
        fm.page = 1;
        clearTimeout(t); t = setTimeout(muatMutasi, e.target.name === 'q' ? 350 : 0);
      });
      $('#fMut').addEventListener('submit', function (e) { e.preventDefault(); });
      v.addEventListener('click', aksiMutasi);
      muatMutasi();
    }
  };
  function argMutasi(semua) { return { dari: fm.dari, sampai: fm.sampai, jenis: fm.jenis, pj: fm.pj, kelas: fm.kelas, serah: fm.serah, q: fm.q, page: semua ? 1 : fm.page, size: semua ? 5000 : fm.size }; }
  function muatMutasi(paksa) {
    const a = argMutasi();
    API.swr('mut_' + JSON.stringify(a), 'trx.mutasi', a, function (d, c, err) {
      const el = $('#mTbl'); if (!el) return;
      if (!d) { el.innerHTML = '<div class="note bad" style="margin:16px">' + msi('error') + esc(err ? err.message : 'Gagal memuat') + '</div>'; return; }
      if (JSON.stringify(a) !== JSON.stringify(argMutasi())) return;
      const s = d.sum;
      $('#mSum').innerHTML = '<div class="stat"><small>Transaksi</small><b>' + angka(d.total) + '</b></div><div class="stat"><small>Total Setor</small><b class="pos">' + rp(s.setor) + '</b></div>' +
        '<div class="stat"><small>Total Tarik</small><b class="neg">' + rp(s.tarik) + '</b></div><div class="stat"><small>Potongan</small><b>' + rp(s.pot) + '</b></div><div class="stat hl"><small>Kas Bersih</small><b>' + rp(s.kas) + '</b></div>';
      el.innerHTML = '<table class="tbl th-blue"><thead><tr><th>ID / Waktu</th><th>Penabung</th><th>Jenis</th><th class="n">Nominal</th><th class="n hide-sm">Bersih</th><th class="hide-sm">Petugas</th><th class="hide-sm">Penyerahan</th><th class="n">Aksi</th></tr></thead><tbody>' +
        (d.rows.length ? d.rows.map(function (x) {
          const masuk = x.jt === 'Setor' || x.jt === 'Koreksi Tarik';
          const bisaKoreksi = isB() && !x.serah && !x.ref && (x.jt === 'Setor' || x.jt === 'Tarik');
          return '<tr><td><span class="mono">' + esc(x.id) + '</span><span class="sub">' + esc(tglJam(x.tgl)) + '</span></td><td><b>' + esc(x.nama) + '</b><span class="sub">' + esc(x.pj === 'Guru' ? 'Guru' : 'Kelas ' + x.kelas) + (x.ket ? ' • ' + esc(x.ket) : '') + '</span></td>' +
            '<td>' + pillJenis(x.jt, x.pers) + (x.ref && x.jt.indexOf('Koreksi') < 0 ? '<span class="sub">dikoreksi</span>' : '') + '</td><td class="n ' + (masuk ? 'pos' : 'neg') + '">' + (masuk ? '+' : '−') + rp(Math.abs(x.nom)) + '</td>' +
            '<td class="n hide-sm">' + (x.jt.indexOf('Tarik') > -1 ? rp(x.bersih) : '') + '</td><td class="hide-sm">' + esc(x.petugas) + '</td>' +
            '<td class="hide-sm">' + (x.serah === 'MIGRASI' ? '<span class="pill gray">Migrasi</span>' : x.serah ? '<span class="mono">' + esc(x.serah) + '</span>' : '<span class="pill gold">Belum</span>') + '</td>' +
            '<td class="act"><button class="btn sm icon" data-slip="' + esc(x.id) + '" title="Cetak slip" aria-label="Cetak slip">' + msi('print') + '</button>' + (bisaKoreksi ? '<button class="btn sm icon danger" data-kor="' + esc(x.id) + '" title="Koreksi/batalkan" aria-label="Koreksi">' + msi('undo') + '</button>' : '') + '</td></tr>';
        }).join('') : '<tr><td colspan="8"><div class="empty">' + msi('receipt_long') + 'Tidak ada transaksi pada filter ini.</div></td></tr>') + '</tbody></table>';
      const hal = Math.max(1, Math.ceil(d.total / d.size));
      $('#mPg').innerHTML = '<span>' + (d.total ? ((d.page - 1) * d.size + 1) + '–' + Math.min(d.page * d.size, d.total) + ' dari ' + angka(d.total) : '0 data') + '</span>' +
        (hal > 1 ? '<div class="row"><button class="btn sm" data-pg="-1" ' + (d.page <= 1 ? 'disabled' : '') + '>' + msi('chevron_left') + '</button><span>Hal ' + d.page + '/' + hal + '</span><button class="btn sm" data-pg="1" ' + (d.page >= hal ? 'disabled' : '') + '>' + msi('chevron_right') + '</button></div>' : '');
    }, { paksa: paksa });
  }
  async function aksiMutasi(e) {
    const b = e.target.closest('[data-slip],[data-kor],[data-pg],[data-x]'); if (!b) return;
    if (b.dataset.slip) return cetakSlip(b.dataset.slip, b);
    if (b.dataset.pg) { fm.page += Number(b.dataset.pg); return muatMutasi(); }
    if (b.dataset.x) return sibuk(b, async function () {
      const r = await API.call('trx.mutasi', argMutasi(true), { timeout: 120000 });
      if (!r.success) return toast(r.message, 'bad');
      const head = ['ID Transaksi', 'Tanggal', 'Nama', 'Kelas/Guru', 'NIS/NIP', 'Jenis', 'Nominal', 'Potongan %', 'Potongan', 'Total Bersih', 'Saldo Sesudah', 'Petugas', 'Keterangan', 'Penyerahan'];
      const data = r.data.rows.map(function (x) { return [x.id, tglJam(x.tgl), x.nama, x.pj === 'Guru' ? 'Guru' : x.kelas, x.nis, x.jt, x.nom, x.pers, x.pot, x.bersih, x.ss, x.petugas, x.ket, x.serah]; });
      const judul = 'Mutasi ' + tgl(fm.dari) + ' – ' + tgl(fm.sampai);
      if (b.dataset.x === 'xlsx') return UI.unduhXlsx('mutasi', judul, head, data);
      return UI.unduhPdf('mutasi', judul, ['ID', 'Tanggal', 'Nama', 'Kelas', 'Jenis', 'Nominal', 'Potongan', 'Bersih', 'Saldo', 'Petugas'],
        r.data.rows.map(function (x) { return [x.id, tglJam(x.tgl), x.nama, x.pj === 'Guru' ? 'Guru' : x.kelas, x.jt, x.nom, x.pot, x.bersih, x.ss, x.petugas]; }), [0, 0, 0, 0, 0, 1, 1, 1, 1, 0], 'blue');
    });
    if (b.dataset.kor) {
      const alasan = await konfirmasi({ title: 'Koreksi transaksi ' + b.dataset.kor, text: 'Transaksi akan dibatalkan dengan transaksi koreksi (tidak dihapus) dan saldo penabung dikembalikan.', alasan: 'Alasan koreksi', ok: 'Batalkan Transaksi', bahaya: true });
      if (!alasan) return;
      sibuk(b, async function () {
        const r = await API.call('trx.koreksi', { idTrx: b.dataset.kor, alasan: alasan });
        if (!r.success) return toast(r.message, 'bad');
        APP.ubahSaldo(r.data.pid, r.data.ss);
        toast(r.message); muatMutasi(true);
      });
    }
  }

  /* =================================================================
   * PENYERAHAN KAS (Bendahara buat, Kepala terima/tolak)
   * =============================================================== */
  const fsr = { mode: 'hari', dari: '', sampai: '' };
  let tblSerah = null;
  P.penyerahan = {
    judul: 'Penyerahan Kas', roles: ['Bendahara', 'Kepala'], staf: true,
    onData: function () { muatSerah(); if (isB()) muatPreview(); },
    muatUlang: function () { muatSerah(true); },
    render: function (v) {
      v.innerHTML = '<div class="page-h"><div class="grow"><h2>Penyerahan Kas ke Kepala Madrasah</h2><p>Uang diserahkan = Total Setor − Total Tarik + Total Potongan. Berita acara PDF terbit otomatis saat diterima.</p></div></div>' +
        (isB() ? '<div class="card"><div class="card-h">' + ic('send', 'purple') + '<div class="grow"><h2>Buat Penyerahan Kas</h2><p>Semua transaksi yang belum diserahkan pada rentang tanggal dihitung otomatis.</p></div>' +
          '<div class="seg" id="segSr"><button data-m="hari">Hari Ini</button><button data-m="minggu">Minggu Ini</button><button data-m="bulan">Bulan Ini</button><button data-m="bebas">Rentang Bebas</button></div></div>' +
          '<div class="card-b form"><div class="f2" id="srTgl"><div class="field"><label>Dari tanggal</label><input class="inp" type="date" id="srDari"></div><div class="field"><label>Sampai tanggal</label><input class="inp" type="date" id="srSampai"></div></div>' +
          '<div id="srPrev">' + sk(3) + '</div></div></div>' : '') +
        '<div id="srMenunggu"></div>' +
        '<div class="card"><div class="card-h">' + ic('history', 'purple') + '<div class="grow"><h2>Riwayat Penyerahan</h2><p>Klik baris untuk melihat rincian' + (isK() ? ' dan memproses' : '') + '.</p></div></div><div id="srList">' + sk(4) + '</div></div>';
      if (isB()) {
        const seg = $('#segSr');
        function setMode(mo) {
          fsr.mode = mo; $$('button', seg).forEach(function (b) { b.classList.toggle('on', b.dataset.m === mo); });
          const now = new Date();
          if (mo === 'hari') { fsr.dari = fsr.sampai = ymd(); }
          else if (mo === 'minggu') { fsr.dari = ymd(UI.awalMinggu(now)); fsr.sampai = ymd(); }
          else if (mo === 'bulan') { fsr.dari = awalBulan(); fsr.sampai = ymd(); }
          else if (!fsr.dari) { fsr.dari = awalBulan(); fsr.sampai = ymd(); }
          $('#srDari').value = fsr.dari; $('#srSampai').value = fsr.sampai;
          $('#srDari').disabled = $('#srSampai').disabled = mo !== 'bebas';
          muatPreview();
        }
        $$('button', seg).forEach(function (b) { b.onclick = function () { setMode(b.dataset.m); }; });
        ['srDari', 'srSampai'].forEach(function (id) { $('#' + id).onchange = function () { fsr.dari = $('#srDari').value; fsr.sampai = $('#srSampai').value; muatPreview(); }; });
        setMode(fsr.mode);
      }
      v.addEventListener('click', function (e) {
        const tr = e.target.closest('tr[data-row]'); if (tr && tr.closest('#srList')) return detailSerah(tr.dataset.row);
        const b = e.target.closest('[data-cek]'); if (b) return detailSerah(b.dataset.cek);
        const bb = e.target.closest('#bBuatSr'); if (bb) buatSerah(bb);
      });
      muatSerah();
    }
  };
  function muatPreview() {
    const el = $('#srPrev'); if (!el || !fsr.dari || !fsr.sampai) return;
    const a = { dari: fsr.dari, sampai: fsr.sampai };
    API.swr('pv_' + a.dari + a.sampai, 'serah.preview', a, function (d, c, err) {
      if (!$('#srPrev') || a.dari !== fsr.dari || a.sampai !== fsr.sampai) return;
      if (!d) { el.innerHTML = '<div class="note bad">' + msi('error') + esc(err ? err.message : '') + '</div>'; return; }
      const s = d.sum;
      const cat = $('#srCat') ? $('#srCat').value : '';
      el.innerHTML = '<div class="stat-row"><div class="stat"><small>Jumlah transaksi</small><b>' + angka(s.n) + '</b></div><div class="stat"><small>Total setor</small><b class="pos">' + rp(s.setor) + '</b></div>' +
        '<div class="stat"><small>Total tarik</small><b class="neg">' + rp(s.tarik) + '</b></div><div class="stat"><small>Total potongan</small><b>' + rp(s.pot) + '</b></div><div class="stat hl"><small>Uang diserahkan</small><b>' + rp(s.kas) + '</b></div></div>' +
        (s.n ? '<div class="card" style="box-shadow:none;margin-top:14px"><div id="srPer"></div></div><div class="field" style="margin-top:14px"><label for="srCat">Catatan (opsional)</label><textarea class="inp" id="srCat" maxlength="300" placeholder="mis. Uang dititipkan di brankas">' + esc(cat) + '</textarea></div>' +
          '<button class="btn purple lg block" id="bBuatSr" data-busy="Mengirim…" style="margin-top:14px">' + msi('send') + 'Buat Penyerahan ' + rp(s.kas) + '</button>'
          : '<div class="empty">' + msi('task_alt') + 'Tidak ada transaksi yang belum diserahkan pada rentang ini.</div>');
      if (s.n) new Tabel({ th: 'purple', cari: false, size: 8, total: true, judul: 'Rincian Penyerahan ' + tgl(a.dari) + ' – ' + tgl(a.sampai), file: 'rincian-penyerahan', rows: d.per,
        cols: [{ k: 'grup', label: 'Kelompok' }, { k: 'n', label: 'Trx', num: true, sum: true }, { k: 'setor', label: 'Setor', rp: true, sum: true }, { k: 'tarik', label: 'Tarik', rp: true, sum: true, hide: true }, { k: 'pot', label: 'Potongan', rp: true, sum: true, hide: true }, { k: 'kas', label: 'Kas', rp: true, sum: true }] }).mount($('#srPer'));
    });
  }
  async function buatSerah(btn) {
    const a = { dari: fsr.dari, sampai: fsr.sampai, catatan: ($('#srCat') || {}).value || '' };
    if (!await konfirmasi({ title: 'Kirim penyerahan kas?', html: 'Transaksi <b>' + esc(tgl(a.dari)) + ' – ' + esc(tgl(a.sampai)) + '</b> yang belum diserahkan akan dikirim ke Kepala Madrasah untuk diperiksa. Pastikan uang fisik sudah disiapkan.', ok: 'Kirim Penyerahan' })) return;
    sibuk(btn, async function () {
      const r = await API.call('serah.buat', a);
      if (!r.success) return toast(r.message, 'bad');
      toast(r.message); muatSerah(true); muatPreview();
    });
  }
  function muatSerah(paksa) {
    API.swr('serah', 'serah.list', {}, function (list, c, err) {
      const el = $('#srList'); if (!el) return;
      if (!list) return gagal(el, err);
      const tunggu = list.filter(function (s) { return s.status === 'Menunggu'; });
      const mt = $('#srMenunggu');
      if (mt) mt.innerHTML = tunggu.length ? '<div class="grid ' + (tunggu.length > 1 ? 'g2' : '') + '">' + tunggu.map(function (s) {
        return '<div class="card tint-gold"><div class="card-h" style="border:0">' + ic('hourglass_top', 'gold') + '<div class="grow"><h2 class="mono">' + esc(s.id) + '</h2><p>' + esc(tgl(s.dari)) + ' – ' + esc(tgl(s.sampai)) + ' • oleh ' + esc(s.bendahara) + '</p></div>' + pill('Menunggu') + '</div>' +
          '<div class="card-b" style="padding-top:0"><div class="row between"><div><small class="muted">Uang diserahkan</small><div style="font-family:var(--f-head);font-size:22px;font-weight:700">' + rp(s.kas) + '</div><small class="muted">' + s.n + ' transaksi • setor ' + rp(s.setor) + ' • tarik ' + rp(s.tarik) + '</small></div>' +
          '<button class="btn ' + (isK() ? 'purple' : '') + '" data-cek="' + esc(s.id) + '">' + msi(isK() ? 'fact_check' : 'visibility') + (isK() ? 'Periksa & Proses' : 'Lihat') + '</button></div></div></div>';
      }).join('') + '</div>' : '';
      if (!tblSerah || !el.contains(tblSerah.el.firstChild)) {
        tblSerah = new Tabel({ th: 'purple', size: 10, total: true, judul: 'Rekap Penyerahan', file: 'rekap-penyerahan', rows: list, klik: function (r) { return r.id; }, kosong: 'Belum ada penyerahan.',
          cols: [
            { k: 'id', label: 'ID', html: function (r) { return '<span class="mono">' + esc(r.id) + '</span><span class="sub">' + esc(tglJam(r.tgl)) + '</span>'; } },
            { k: 'dari', label: 'Periode', v: function (r) { return tgl(r.dari) + ' – ' + tgl(r.sampai); } },
            { k: 'n', label: 'Trx', num: true, sum: true, hide: true },
            { k: 'setor', label: 'Total Setor', rp: true, sum: true, hide: true }, { k: 'tarik', label: 'Total Tarik', rp: true, sum: true, hide: true },
            { k: 'pot', label: 'Potongan', rp: true, sum: true, hide: true }, { k: 'kas', label: 'Diserahkan', rp: true, sum: true },
            { k: 'status', label: 'Status', html: function (r) { return pill(r.status); } },
            { k: 'oleh', label: 'Diperiksa', hide: true, v: function (r) { return r.oleh ? r.oleh : '-'; } }
          ] });
        tblSerah.mount(el);
      } else tblSerah.set(list);
    }, { paksa: paksa });
  }
  function beritaAcaraHtml(d) {
    const s = d.serah, set = S().set;
    return '<div class="doc">' + UI.kop(set) + '<h2 style="text-align:center">BERITA ACARA SERAH TERIMA KAS TABUNGAN</h2><p style="text-align:center;margin-top:-6px">Nomor: ' + esc(s.id) + '</p>' +
      '<p>Bendahara <b>' + esc(s.bendahara) + '</b> menyerahkan uang kas tabungan kepada Kepala Madrasah' + (s.oleh ? ' <b>' + esc(s.oleh) + '</b>' : '') + ' untuk transaksi ' + esc(tgl(s.dari, true)) + ' s.d. ' + esc(tgl(s.sampai, true)) + ' dengan rincian:</p>' +
      '<table><tr><th>Uraian</th><th class="n">Jumlah</th></tr><tr><td>Jumlah transaksi</td><td class="n">' + s.n + '</td></tr><tr><td>Total setoran</td><td class="n">' + rp(s.setor) + '</td></tr><tr><td>Total penarikan (kotor)</td><td class="n">' + rp(s.tarik) + '</td></tr>' +
      '<tr><td>Total potongan penarikan</td><td class="n">' + rp(s.pot) + '</td></tr><tr><td><b>Uang diserahkan</b></td><td class="n"><b>' + rp(s.kas) + '</b></td></tr></table>' +
      '<p><b>Rincian per kelas / guru</b></p><table><tr><th>Kelompok</th><th class="n">Trx</th><th class="n">Setor</th><th class="n">Tarik</th><th class="n">Potongan</th><th class="n">Kas</th></tr>' +
      d.per.map(function (g) { return '<tr><td>' + esc(g.grup) + '</td><td class="n">' + g.n + '</td><td class="n">' + rp(g.setor) + '</td><td class="n">' + rp(g.tarik) + '</td><td class="n">' + rp(g.pot) + '</td><td class="n">' + rp(g.kas) + '</td></tr>'; }).join('') + '</table>' +
      '<p>Status: <b>' + esc(s.status) + '</b>' + (s.waktu ? ' (' + esc(tglJam(s.waktu)) + ')' : '') + (s.catatan ? '. Catatan: ' + esc(s.catatan) : '') + '</p>' +
      '<div class="ttd"><div>Yang menyerahkan,<br>Bendahara<br><br><br><br><b>' + esc(s.bendahara) + '</b></div><div>Yang menerima,<br>Kepala Madrasah<br><br><br><br><b>' + esc(set.Nama_Kepala || s.oleh || '..........................') + '</b>' + (set.NIP_Kepala ? '<br>NIP ' + esc(set.NIP_Kepala) : '') + '</div></div></div>';
  }
  async function detailSerah(id) {
    const m = modal({ title: 'Penyerahan ' + id, icon: 'fact_check', warna: 'purple', wide: true, body: sk(5), noFocus: true });
    const r = await API.call('serah.detail', { id: id });
    if (!m.el.isConnected) return;
    if (!r.success) { $('.modal-b', m.el).innerHTML = '<div class="note bad">' + esc(r.message) + '</div>'; return; }
    const d = r.data, s = d.serah;
    const proses = isK() && s.status === 'Menunggu';
    $('.modal-b', m.el).innerHTML = '<div class="row between"><div>' + pill(s.status) + ' <span class="muted">' + esc(tgl(s.dari)) + ' – ' + esc(tgl(s.sampai)) + ' • dibuat ' + esc(tglJam(s.tgl)) + ' oleh ' + esc(s.bendahara) + '</span></div>' +
      (s.ba ? '<a class="btn sm" href="' + esc(s.ba) + '" target="_blank" rel="noopener">' + msi('picture_as_pdf') + 'Berita acara (Drive)</a>' : '') + '</div>' +
      '<div class="stat-row"><div class="stat"><small>Transaksi</small><b>' + s.n + '</b></div><div class="stat"><small>Total setor</small><b class="pos">' + rp(s.setor) + '</b></div><div class="stat"><small>Total tarik</small><b class="neg">' + rp(s.tarik) + '</b></div>' +
      '<div class="stat"><small>Potongan</small><b>' + rp(s.pot) + '</b></div><div class="stat hl"><small>Uang diserahkan</small><b>' + rp(s.kas) + '</b></div></div>' +
      (s.status !== 'Menunggu' ? '<div class="note ' + (s.status === 'Diterima' ? 'ok' : 'bad') + '">' + msi(s.status === 'Diterima' ? 'verified' : 'block') + '<span>' + esc(s.status) + ' oleh <b>' + esc(s.oleh) + '</b> pada ' + esc(tglJam(s.waktu)) + (s.catatan ? '. Catatan: ' + esc(s.catatan) : '') + '</span></div>' : (s.catatan ? '<div class="note info">' + msi('sticky_note_2') + esc(s.catatan) + '</div>' : '')) +
      (d.rows.length ? '<div class="card" style="box-shadow:none"><div id="dsPer"></div></div><div class="card" style="box-shadow:none"><div id="dsTrx"></div></div>' : '') +
      (proses ? '<div class="note warn">' + msi('payments') + '<span>Cocokkan uang fisik sebesar <b>' + rp(s.kas) + '</b> sebelum menekan Terima. Setelah diterima, transaksi terkunci dan berita acara terbit.</span></div>' : '');
    $('.modal-b', m.el).insertAdjacentHTML('afterend', '<div class="modal-f"><button class="btn" id="bBA">' + msi('print') + 'Cetak Berita Acara</button>' +
      (proses ? '<button class="btn danger" id="bTolak">' + msi('block') + 'Tolak</button><button class="btn primary" id="bTerima" data-busy="Memproses…">' + msi('verified') + 'Terima Penyerahan</button>' : '') + '</div>');
    if (d.rows.length) {
      new Tabel({ th: 'purple', cari: false, size: 10, total: true, judul: 'Rincian ' + s.id, file: 'rincian-' + s.id, rows: d.per,
        cols: [{ k: 'grup', label: 'Kelompok' }, { k: 'n', label: 'Trx', num: true, sum: true }, { k: 'setor', label: 'Setor', rp: true, sum: true }, { k: 'tarik', label: 'Tarik', rp: true, sum: true }, { k: 'pot', label: 'Potongan', rp: true, sum: true, hide: true }, { k: 'kas', label: 'Kas', rp: true, sum: true }] }).mount($('#dsPer', m.el));
      new Tabel({ th: 'blue', size: 10, judul: 'Transaksi ' + s.id, file: 'transaksi-' + s.id, rows: d.rows,
        cols: [{ k: 'id', label: 'ID', html: function (x) { return '<span class="mono">' + esc(x.id) + '</span><span class="sub">' + esc(tglJam(x.tgl)) + '</span>'; }, ex: function (x) { return x.id; } },
          { k: 'nama', label: 'Penabung', html: function (x) { return '<b>' + esc(x.nama) + '</b><span class="sub">' + esc(x.pj === 'Guru' ? 'Guru' : 'Kelas ' + x.kelas) + '</span>'; }, ex: function (x) { return x.nama; } },
          { k: 'jt', label: 'Jenis', html: function (x) { return pillJenis(x.jt, x.pers); } }, { k: 'nom', label: 'Nominal', rp: true }, { k: 'pot', label: 'Potongan', rp: true, hide: true }] }).mount($('#dsTrx', m.el));
    }
    $('#bBA', m.el).onclick = function () { UI.cetak(beritaAcaraHtml(d)); };
    if (proses) {
      $('#bTerima', m.el).onclick = function () {
        sibuk(this, async function () {
          const x = await API.call('serah.terima', { id: id });
          if (!x.success) return toast(x.message, 'bad');
          m.close(); toast(x.message); muatSerah(true);
        });
      };
      $('#bTolak', m.el).onclick = async function () {
        const alasan = await konfirmasi({ title: 'Tolak penyerahan ' + id + '?', text: 'Transaksi akan dikembalikan ke Bendahara untuk diperbaiki dan diserahkan ulang.', alasan: 'Alasan penolakan', ok: 'Tolak', bahaya: true });
        if (!alasan) return;
        const x = await API.call('serah.tolak', { id: id, catatan: alasan });
        if (!x.success) return toast(x.message, 'bad');
        toast(x.message); muatSerah(true);
      };
    }
  }
  window.detailSerah = detailSerah;

  /* =================================================================
   * LAPORAN & BUKU TABUNGAN
   * =============================================================== */
  const fl = { mode: 'bulan', n: 12, dari: '', sampai: '', bukuDari: '', bukuSampai: '' };
  const TAB_LAP = [['tren', 'show_chart', 'Grafik Tren'], ['kelas', 'class', 'Rekap Kelas'], ['guru', 'badge', 'Rekap Guru'], ['serah', 'verified', 'Rekap Penyerahan'], ['buku', 'menu_book', 'Buku Tabungan']];
  P.laporan = {
    judul: 'Laporan & Buku', roles: STAF, staf: true, auto: false,
    onData: function () { const t = APP.rute().arg[0] || 'tren'; if (t !== 'buku') isiLaporan(t); else if (APP.rute().arg[1]) muatBuku(APP.rute().arg[1]); },
    render: function (v, arg) {
      const tab = TAB_LAP.some(function (t) { return t[0] === arg[0]; }) ? arg[0] : 'tren';
      v.innerHTML = '<div class="page-h"><div class="grow"><h2>Laporan & Buku Tabungan</h2><p>Semua tabel bisa dicari, diurutkan, dan diunduh ke Excel/PDF.</p></div></div>' +
        '<div class="tabs-wrap"><div class="seg">' + TAB_LAP.map(function (t) { return '<button data-tab="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + msi(t[1]) + t[2] + '</button>'; }).join('') + '</div></div><div id="lapIsi"></div>';
      $$('[data-tab]', v).forEach(function (b) { b.onclick = function () { location.hash = '#/laporan/' + b.dataset.tab; }; });
      const el = $('#lapIsi');
      if (tab === 'tren') {
        el.innerHTML = '<div class="card"><div class="card-h">' + ic('show_chart', 'green') + '<div class="grow"><h2>Tren Setoran & Penarikan</h2><p>Nominal kotor per periode</p></div><div class="seg" id="segMode"><button data-m="bulan">Bulanan</button><button data-m="minggu">Mingguan</button></div>' +
          '<select class="inp" id="selN" style="width:auto;min-height:38px" aria-label="Jumlah periode"></select></div><div class="card-b"><div class="chart" style="height:300px"><canvas id="cLap"></canvas></div></div><div id="tLap"></div></div>';
        const gambarSel = function () {
          $$('#segMode button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === fl.mode); });
          const ops = fl.mode === 'bulan' ? [6, 12, 24] : [8, 12, 26];
          if (ops.indexOf(fl.n) < 0) fl.n = ops[1];
          $('#selN').innerHTML = ops.map(function (n) { return '<option value="' + n + '"' + (n === fl.n ? ' selected' : '') + '>' + n + (fl.mode === 'bulan' ? ' bulan' : ' minggu') + '</option>'; }).join('');
        };
        $$('#segMode button').forEach(function (b) { b.onclick = function () { fl.mode = b.dataset.m; gambarSel(); isiLaporan('tren'); }; });
        $('#selN').onchange = function () { fl.n = +this.value; isiLaporan('tren'); };
        gambarSel();
      } else if (tab === 'kelas' || tab === 'guru') {
        el.innerHTML = '<div class="card"><div class="card-h">' + ic(tab === 'kelas' ? 'class' : 'badge', tab === 'kelas' ? 'green' : 'gold') + '<div class="grow"><h2>' + (tab === 'kelas' ? 'Rekap Per Kelas' : 'Rekap Per Guru') + '</h2><p>Setor/tarik/potongan dalam periode; saldo = posisi saat ini.</p></div>' +
          '<div class="row"><input class="inp" type="date" id="lDari" value="' + fl.dari + '" style="width:auto;min-height:38px" aria-label="Dari"><span class="muted">s.d.</span><input class="inp" type="date" id="lSampai" value="' + fl.sampai + '" style="width:auto;min-height:38px" aria-label="Sampai">' +
          '<button class="btn sm ghost" id="lReset">Semua waktu</button></div></div><div id="tLap">' + sk(5) + '</div></div>';
        $('#lDari').onchange = $('#lSampai').onchange = function () { fl.dari = $('#lDari').value; fl.sampai = $('#lSampai').value; isiLaporan(tab); };
        $('#lReset').onclick = function () { fl.dari = fl.sampai = ''; $('#lDari').value = $('#lSampai').value = ''; isiLaporan(tab); };
      } else if (tab === 'serah') {
        el.innerHTML = '<div class="card"><div class="card-h">' + ic('verified', 'purple') + '<div class="grow"><h2>Rekap Penyerahan</h2><p>Klik baris untuk rincian & cetak berita acara.</p></div></div><div id="tLap">' + sk(5) + '</div></div>';
        el.addEventListener('click', function (e) { const tr = e.target.closest('tr[data-row]'); if (tr) detailSerah(tr.dataset.row); });
      } else {
        el.innerHTML = '<div class="card"><div class="card-h">' + ic('menu_book', 'teal') + '<div class="grow"><h2>Buku Tabungan Per Penabung</h2><p>Seperti buku tabungan bank: kredit, debit, dan saldo berjalan.</p></div></div><div class="card-b form"><div class="f3"><div id="bkPk" style="grid-column:span 1"></div>' +
          '<input class="inp" type="date" id="bkDari" value="' + fl.bukuDari + '" aria-label="Dari tanggal"><input class="inp" type="date" id="bkSampai" value="' + fl.bukuSampai + '" aria-label="Sampai tanggal"></div></div></div><div id="bkIsi"></div>';
        UI.pemilih($('#bkPk'), { data: function () { return S().pnb; }, terakhir: function () { return S().terakhir; }, onPick: function (p) { APP.catatTerakhir(p.id); location.hash = '#/laporan/buku/' + p.id; } });
        $('#bkDari').onchange = $('#bkSampai').onchange = function () { fl.bukuDari = $('#bkDari').value; fl.bukuSampai = $('#bkSampai').value; if (arg[1]) muatBuku(arg[1]); };
        if (arg[1]) muatBuku(arg[1]); else $('#bkIsi').innerHTML = '<div class="card"><div class="empty">' + msi('person_search') + 'Pilih penabung untuk menampilkan buku tabungannya.</div></div>';
        return;
      }
      isiLaporan(tab);
    }
  };
  function isiLaporan(tab) {
    const el = $('#tLap'); if (!el) return;
    if (tab === 'tren') {
      const a = { mode: fl.mode, n: fl.n };
      API.swr('tren_' + a.mode + a.n, 'lap.tren', a, function (d, c, err) {
        if (!$('#tLap')) return;
        if (!d) return gagal($('#tLap'), err);
        UI.grafikTren('cLap', d);
        const rows = d.label.map(function (l, i) { return { p: l, setor: d.setor[i], tarik: d.tarik[i], pot: d.pot[i], bersih: d.setor[i] - d.tarik[i] + d.pot[i] }; });
        new Tabel({ th: 'green', cari: false, size: 30, total: true, judul: 'Tren ' + (a.mode === 'bulan' ? 'Bulanan' : 'Mingguan'), file: 'tren-' + a.mode, rows: rows,
          cols: [{ k: 'p', label: a.mode === 'bulan' ? 'Bulan' : 'Minggu mulai', sort: false }, { k: 'setor', label: 'Setoran', rp: true, sum: true }, { k: 'tarik', label: 'Penarikan', rp: true, sum: true }, { k: 'pot', label: 'Potongan', rp: true, sum: true, hide: true }, { k: 'bersih', label: 'Kas Bersih', rp: true, sum: true }] }).mount($('#tLap'));
      });
    } else if (tab === 'kelas' || tab === 'guru') {
      const a = { dari: fl.dari, sampai: fl.sampai };
      const per = (a.dari || a.sampai) ? ' (' + (a.dari ? tgl(a.dari) : 'awal') + ' – ' + (a.sampai ? tgl(a.sampai) : 'kini') + ')' : '';
      API.swr((tab === 'kelas' ? 'rk_' : 'rg_') + a.dari + a.sampai, tab === 'kelas' ? 'lap.rekapKelas' : 'lap.rekapGuru', a, function (rows, c, err) {
        if (!$('#tLap')) return;
        if (!rows) return gagal($('#tLap'), err);
        new Tabel(tab === 'kelas' ? { th: 'green', size: 25, total: true, judul: 'Rekap Per Kelas' + per, file: 'rekap-kelas', rows: rows, klik: function (r) { return r.kelas; },
          cols: [{ k: 'kelas', label: 'Kelas' }, { k: 'siswa', label: 'Siswa Aktif', num: true, sum: true }, { k: 'setor', label: 'Total Setor', rp: true, sum: true }, { k: 'tarik', label: 'Total Tarik', rp: true, sum: true }, { k: 'pot', label: 'Potongan', rp: true, sum: true, hide: true }, { k: 'saldo', label: 'Saldo Akhir', rp: true, sum: true }] }
          : { th: 'gold', size: 25, total: true, judul: 'Rekap Per Guru' + per, file: 'rekap-guru', rows: rows, klik: function (r) { return r.id; },
            cols: [{ k: 'nama', label: 'Nama Guru', html: function (r) { return '<b>' + esc(r.nama) + '</b><span class="sub mono">' + esc(r.nip) + '</span>'; }, ex: function (r) { return r.nama; } }, { k: 'jabatan', label: 'Jabatan', hide: true },
              { k: 'setor', label: 'Total Setor', rp: true, sum: true }, { k: 'tarik', label: 'Total Tarik', rp: true, sum: true }, { k: 'pot', label: 'Potongan', rp: true, sum: true, hide: true }, { k: 'saldo', label: 'Saldo', rp: true, sum: true }] }).mount($('#tLap'));
        $('#tLap').onclick = function (e) {
          const tr = e.target.closest('tr[data-row]'); if (!tr) return;
          if (tab === 'guru') location.hash = '#/laporan/buku/' + tr.dataset.row;
          else { fp.tab = 'Siswa'; fp.kelas = tr.dataset.row; fp.status = ''; location.hash = '#/penabung'; }
        };
      });
    } else if (tab === 'serah') {
      API.swr('serah', 'serah.list', {}, function (list, c, err) {
        if (!$('#tLap')) return;
        if (!list) return gagal($('#tLap'), err);
        new Tabel({ th: 'purple', size: 20, total: true, judul: 'Rekap Penyerahan', file: 'rekap-penyerahan', rows: list, klik: function (r) { return r.id; },
          cols: [{ k: 'id', label: 'ID', html: function (r) { return '<span class="mono">' + esc(r.id) + '</span>'; } }, { k: 'dari', label: 'Periode', v: function (r) { return tgl(r.dari) + ' – ' + tgl(r.sampai); } },
            { k: 'bendahara', label: 'Bendahara', hide: true }, { k: 'n', label: 'Trx', num: true, sum: true, hide: true }, { k: 'setor', label: 'Setor', rp: true, sum: true }, { k: 'tarik', label: 'Tarik', rp: true, sum: true },
            { k: 'pot', label: 'Potongan', rp: true, sum: true, hide: true }, { k: 'kas', label: 'Diserahkan', rp: true, sum: true }, { k: 'status', label: 'Status', html: function (r) { return pill(r.status); } }] }).mount($('#tLap'));
      });
    }
  }
  function muatBuku(id) {
    const el = $('#bkIsi'); if (!el) return;
    const a = { id: id, dari: fl.bukuDari, sampai: fl.bukuSampai };
    if (!el.innerHTML) el.innerHTML = '<div class="card card-b">' + sk(6) + '</div>';
    API.swr('buku_' + id + a.dari + a.sampai, 'lap.buku', a, function (b, c, err) {
      if (!$('#bkIsi')) return;
      if (!b) return gagal($('#bkIsi'), err);
      BUKU.gambar($('#bkIsi'), b);
    });
  }

  /** Tampilan buku tabungan (dipakai staf & wali/guru) */
  window.BUKU = {
    gambar: function (el, b) {
      const p = b.profil;
      el.innerHTML = '<div class="grid g-12-4"><div class="card"><div class="card-h">' + '<span class="avatar" style="width:44px;height:44px">' + esc(UI.inisial(p.nama)) + '</span><div class="grow"><h2>' + esc(p.nama) + '</h2><p>' + esc(p.jenis === 'Guru' ? 'Guru' + (p.jabatan ? ' • ' + p.jabatan : '') : 'Kelas ' + p.kelas + (p.wali ? ' • Wali: ' + p.wali : '')) + ' • <span class="mono">' + esc(p.nis) + '</span></p></div>' + pill(p.status) + '</div>' +
        '<div class="card-b"><div class="stat-row"><div class="stat"><small>Total setor</small><b class="pos">' + rp(b.sum.setor) + '</b></div><div class="stat"><small>Total tarik</small><b class="neg">' + rp(b.sum.tarik) + '</b></div><div class="stat"><small>Potongan</small><b>' + rp(b.sum.pot) + '</b></div></div></div></div>' +
        '<div class="card tint-gold"><div class="card-b" style="display:grid;gap:6px"><small class="muted" style="font-weight:600;text-transform:uppercase">Saldo ' + (b.sampai ? 'per ' + esc(tgl(b.sampai)) : 'saat ini') + '</small><div style="font-family:var(--f-head);font-size:30px;font-weight:700;color:var(--ic-gold)" class="rp">' + rp(b.saldoAkhir) + '</div>' +
        '<button class="btn primary" id="bkCetak">' + msi('print') + 'Cetak Buku Tabungan</button></div></div></div>' +
        '<div class="card" id="bkTbl"></div>';
      const rows = b.rows.slice().reverse();
      new Tabel({ th: 'teal', size: 20, judul: 'Buku Tabungan ' + p.nama, file: 'buku-tabungan-' + p.nis, rows: rows, kosong: 'Belum ada transaksi.',
        cols: [{ k: 'tgl', label: 'Tanggal', v: function (r) { return tglJam(r.tgl); }, sort: false }, { k: 'id', label: 'No. Transaksi', hide: true, html: function (r) { return '<span class="mono">' + esc(r.id) + '</span>'; }, ex: function (r) { return r.id; } },
          { k: 'ket', label: 'Keterangan', html: function (r) { return pillJenis(r.jt, r.pers) + (r.ket ? '<span class="sub">' + esc(r.ket) + '</span>' : ''); }, ex: function (r) { return r.jt + (r.ket ? ' — ' + r.ket : ''); } },
          { k: 'kredit', label: 'Setor', rp: true }, { k: 'debit', label: 'Tarik', rp: true }, { k: 'pot', label: 'Potongan', rp: true, hide: true }, { k: 'saldo', label: 'Saldo', rp: true }] }).mount($('#bkTbl'));
      $('#bkCetak').onclick = function () { UI.cetak(UI.bukuHtml(b, APP.S.set)); };
    }
  };
})();
