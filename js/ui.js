/* =====================================================================
 * ui.js — Komponen antarmuka: format, toast, modal, tabel (cari/urut/
 * halaman/unduh Excel & PDF), pemilih penabung, grafik, cetak dokumen
 * ===================================================================== */
(function () {
  'use strict';
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rp(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + 'Rp' + Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function rpT(n) { n = Number(n) || 0; return (n > 0 ? '+' : '') + rp(n); }
  function angka(n) { return (Math.round(Number(n) || 0)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function bacaRp(s) { const n = Number(String(s || '').replace(/[^\d]/g, '')); return isFinite(n) ? n : 0; }
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const BLN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function pd(n) { return (n < 10 ? '0' : '') + n; }
  function tgl(iso, panjang) {
    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return '';
    return (+m[3]) + ' ' + (panjang ? BLN_P : BLN)[+m[2] - 1] + ' ' + m[1];
  }
  function tglJam(iso) { const s = String(iso || ''); return s.length > 10 ? tgl(s) + ', ' + s.slice(11, 16) : tgl(s); }
  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + pd(d.getMonth() + 1) + '-' + pd(d.getDate()); }
  function geserHari(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function awalMinggu(d) { d = d || new Date(); return geserHari(d, -((d.getDay() + 6) % 7)); }
  function inisial(n) { return String(n || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }
  function ic(nama, warna, ekstra) { return '<span class="ic ' + (warna || 'green') + ' ' + (ekstra || '') + '"><span class="ms">' + nama + '</span></span>'; }
  function msi(n) { return '<span class="ms" aria-hidden="true">' + n + '</span>'; }

  const PILL_STATUS = { Menunggu: 'gold', Diterima: 'green', Ditolak: 'red', Aktif: 'green', Lulus: 'blue', Pindah: 'purple', Nonaktif: 'gray' };
  function pill(s) { return '<span class="pill ' + (PILL_STATUS[s] || 'gray') + '">' + esc(s) + '</span>'; }
  function pillJenis(jt, pers) {
    if (jt === 'Setor') return '<span class="pill green">Setor</span>';
    if (jt === 'Tarik') return '<span class="pill blue">Tarik' + (pers ? ' (' + pers + '%)' : '') + '</span>';
    return '<span class="pill red">' + esc(jt) + '</span>';
  }

  /* ---------- toast ---------- */
  function toast(msg, jenis) {
    const t = document.createElement('div');
    t.className = 'toast ' + (jenis || 'ok');
    t.setAttribute('role', 'status');
    t.innerHTML = msi(jenis === 'bad' ? 'error' : jenis === 'info' ? 'info' : 'check_circle') + '<span></span>';
    t.lastChild.textContent = msg;
    $('#toasts').appendChild(t);
    setTimeout(function () { t.remove(); }, jenis === 'bad' ? 5000 : 2800);
  }

  /* ---------- modal ---------- */
  let modalAktif = null;
  function modal(o) {
    tutupModal();
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal ' + (o.wide ? 'wide' : '') + '" role="dialog" aria-modal="true"><div class="modal-h">' + (o.icon ? ic(o.icon, o.warna) : '') +
      '<h3></h3><button class="btn ghost icon" data-x aria-label="Tutup">' + msi('close') + '</button></div><div class="modal-b">' + (o.body || '') + '</div>' +
      (o.foot ? '<div class="modal-f">' + o.foot + '</div>' : '') + '</div>';
    $('h3', bg).textContent = o.title || '';
    $('#modal').appendChild(bg);
    const m = { el: bg, close: function () { bg.remove(); document.removeEventListener('keydown', esc_); if (modalAktif === m) modalAktif = null; if (o.onClose) o.onClose(); } };
    function esc_(e) { if (e.key === 'Escape') m.close(); }
    document.addEventListener('keydown', esc_);
    bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('[data-x]')) m.close(); });
    modalAktif = m;
    if (o.onMount) o.onMount(bg, m);
    const f = $('input:not([type=hidden]),select,textarea', $('.modal-b', bg));
    if (f && !o.noFocus) setTimeout(function () { f.focus(); }, 30);
    return m;
  }
  function tutupModal() { if (modalAktif) modalAktif.close(); }
  function konfirmasi(o) {
    return new Promise(function (res) {
      let jawab = false;
      const m = modal({
        title: o.title, icon: o.icon || 'help', warna: o.warna || 'gold',
        body: '<p style="margin:0">' + (o.html || esc(o.text)) + '</p>' + (o.alasan ? '<div class="field"><label>' + esc(o.alasan) + '</label><textarea class="inp" id="mAlasan" maxlength="200"></textarea></div>' : ''),
        foot: '<button class="btn" data-x>Batal</button><button class="btn ' + (o.bahaya ? 'danger solid' : 'primary') + '" id="mOk">' + esc(o.ok || 'Ya, lanjutkan') + '</button>',
        onClose: function () { res(jawab); }
      });
      $('#mOk', m.el).onclick = function () {
        if (o.alasan) { const v = $('#mAlasan', m.el).value.trim(); if (!v) { toast('Isi ' + o.alasan.toLowerCase() + ' dulu.', 'bad'); return; } jawab = v; } else jawab = true;
        m.close();
      };
    });
  }

  /** Jalankan aksi dengan tombol berstatus sibuk (tombol tetap mati selama permintaannya berjalan) */
  async function sibuk(btn, fn) {
    if (!btn || btn.classList.contains('busy')) return;
    const asli = btn.innerHTML;
    btn.classList.add('busy');
    btn.innerHTML = '<span class="spin"></span>' + (btn.dataset.busy ? esc(btn.dataset.busy) : '');
    try { return await fn(); } finally { if (btn.isConnected) { btn.classList.remove('busy'); btn.innerHTML = asli; } }
  }

  /* ---------- pustaka dimuat saat dibutuhkan (layar pertama tetap ringan) ---------- */
  const LIB = {
    chart: ['https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.js'],
    xlsx: ['https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'],
    pdf: ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', 'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'],
    qr: ['https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js']
  };
  const _lib = {};
  function muatSkrip(src) {
    return new Promise(function (res, rej) { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Gagal memuat ' + src)); }; document.head.appendChild(s); });
  }
  function lib(n) {
    if (!_lib[n]) _lib[n] = LIB[n].reduce(function (p, src) { return p.then(function () { return muatSkrip(src); }); }, Promise.resolve()).catch(function (e) { delete _lib[n]; throw e; });
    return _lib[n];
  }
  function pramuat() { setTimeout(function () { lib('chart').catch(function () { }); }, 50); }

  /* ---------- tabel: cari, urut, halaman, total, unduh ---------- */
  function Tabel(o) {
    this.o = Object.assign({ size: 15, th: 'green', cari: true, judul: 'Data', file: 'data' }, o);
    this.q = ''; this.sk = this.o.sortAwal || null; this.sd = this.o.sortArah || 1; this.p = 1; this.rows = o.rows || [];
  }
  Tabel.prototype.nilai = function (c, r) { return typeof c.v === 'function' ? c.v(r) : r[c.k]; };
  Tabel.prototype.saring = function () {
    const q = this.q.toLowerCase(), self = this;
    let rows = this.rows;
    if (q) rows = rows.filter(function (r) { return self.o.cols.some(function (c) { const v = self.nilai(c, r); return v !== undefined && String(v).toLowerCase().indexOf(q) > -1; }); });
    if (this.sk !== null) {
      const c = this.o.cols[this.sk], d = this.sd;
      rows = rows.slice().sort(function (a, b) {
        const x = self.nilai(c, a), y = self.nilai(c, b);
        return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'id', { numeric: true })) * d;
      });
    }
    return rows;
  };
  Tabel.prototype.mount = function (el) {
    this.el = el;
    const o = this.o;
    el.innerHTML = (o.cari || o.unduh !== false ? '<div class="tbl-tools">' +
      (o.cari ? '<div class="inp-ic">' + msi('search') + '<input class="inp" type="search" placeholder="Cari…" data-t="q" aria-label="Cari di tabel"></div>' : '') +
      '<div class="row" style="margin-left:auto">' + (o.alat || '') + (o.unduh === false ? '' : '<button class="btn sm" data-t="xlsx">' + msi('table_view') + 'Unduh Excel</button><button class="btn sm" data-t="pdf">' + msi('picture_as_pdf') + 'Unduh PDF</button>') + '</div></div>' : '') +
      '<div class="tbl-wrap"></div><div class="pager"></div>';
    const self = this;
    const qi = $('[data-t=q]', el);
    if (qi) qi.addEventListener('input', function () { self.q = qi.value.trim(); self.p = 1; self.gambar(); });
    el.addEventListener('click', function (e) {
      const t = e.target.closest('[data-t]');
      if (!t) return;
      const a = t.dataset.t;
      if (a === 'xlsx') sibuk(t, function () { return self.unduh('xlsx'); });
      else if (a === 'pdf') sibuk(t, function () { return self.unduh('pdf'); });
      else if (a === 'prev') { self.p--; self.gambar(); }
      else if (a === 'next') { self.p++; self.gambar(); }
      else if (a === 'sort') { const i = +t.dataset.i; if (self.sk === i) self.sd = -self.sd; else { self.sk = i; self.sd = 1; } self.gambar(); }
    });
    this.gambar();
    return this;
  };
  Tabel.prototype.set = function (rows) { this.rows = rows || []; if (this.el) this.gambar(); };
  Tabel.prototype.gambar = function () {
    const o = this.o, self = this, rows = this.saring();
    const hal = Math.max(1, Math.ceil(rows.length / o.size));
    this.p = Math.min(Math.max(1, this.p), hal);
    const lihat = rows.slice((this.p - 1) * o.size, this.p * o.size);
    let h = '<table class="tbl th-' + o.th + '"><thead><tr>' + o.cols.map(function (c, i) {
      const cls = [c.num ? 'n' : '', c.hide ? 'hide-sm' : '', c.sort === false ? '' : 'sort', self.sk === i ? (self.sd > 0 ? 'asc' : 'desc') : ''].join(' ');
      return '<th class="' + cls + '"' + (c.sort === false ? '' : ' data-t="sort" data-i="' + i + '"') + '>' + esc(c.label) + '</th>';
    }).join('') + (o.aksi ? '<th class="n">Aksi</th>' : '') + '</tr></thead><tbody>';
    if (!lihat.length) h += '<tr><td colspan="' + (o.cols.length + (o.aksi ? 1 : 0)) + '"><div class="empty">' + msi('inbox') + (this.q ? 'Tidak ada data yang cocok dengan pencarian.' : (o.kosong || 'Belum ada data.')) + '</div></td></tr>';
    lihat.forEach(function (r) {
      h += '<tr' + (o.klik ? ' class="click" data-row="' + esc(o.klik(r)) + '"' : '') + '>' + o.cols.map(function (c) {
        const v = self.nilai(c, r);
        const isi = c.html ? c.html(r) : c.rp ? rp(v) : esc(v);
        return '<td class="' + (c.num || c.rp ? 'n ' : '') + (c.hide ? 'hide-sm' : '') + '">' + isi + '</td>';
      }).join('') + (o.aksi ? '<td class="act">' + o.aksi(r) + '</td>' : '') + '</tr>';
    });
    h += '</tbody>';
    if (o.total && rows.length) {
      h += '<tfoot><tr>' + o.cols.map(function (c, i) {
        if (i === 0) return '<td>TOTAL</td>';
        if (c.sum) { const s = rows.reduce(function (a, r) { return a + (Number(self.nilai(c, r)) || 0); }, 0); return '<td class="n ' + (c.hide ? 'hide-sm' : '') + '">' + (c.rp ? rp(s) : angka(s)) + '</td>'; }
        return '<td class="' + (c.hide ? 'hide-sm' : '') + '"></td>';
      }).join('') + (o.aksi ? '<td></td>' : '') + '</tr></tfoot>';
    }
    h += '</table>';
    $('.tbl-wrap', this.el).innerHTML = h;
    $('.pager', this.el).innerHTML = '<span>' + (rows.length ? ((this.p - 1) * o.size + 1) + '–' + Math.min(this.p * o.size, rows.length) + ' dari ' + angka(rows.length) : '0 data') + '</span>' +
      (hal > 1 ? '<div class="row"><button class="btn sm" data-t="prev" ' + (this.p <= 1 ? 'disabled' : '') + '>' + msi('chevron_left') + '</button><span>Hal ' + this.p + '/' + hal + '</span><button class="btn sm" data-t="next" ' + (this.p >= hal ? 'disabled' : '') + '>' + msi('chevron_right') + '</button></div>' : '');
  };
  Tabel.prototype.unduh = async function (jenis) {
    const o = this.o, self = this;
    const rows = o.semua ? await o.semua() : this.saring();
    const cols = o.cols.filter(function (c) { return c.ekspor !== false; });
    const data = rows.map(function (r) { return cols.map(function (c) { const v = c.ex ? c.ex(r) : self.nilai(c, r); return v === undefined || v === null ? '' : v; }); });
    if (o.total) data.push(cols.map(function (c, i) { return i === 0 ? 'TOTAL' : c.sum ? rows.reduce(function (a, r) { return a + (Number(self.nilai(c, r)) || 0); }, 0) : ''; }));
    if (jenis === 'xlsx') return unduhXlsx(o.file, o.judul, cols.map(function (c) { return c.label; }), data);
    return unduhPdf(o.file, o.judul, cols.map(function (c) { return c.label; }), data, cols.map(function (c) { return !!(c.num || c.rp); }), o.th);
  };

  async function unduhXlsx(file, judul, head, data) {
    await lib('xlsx');
    const ws = window.XLSX.utils.aoa_to_sheet([head].concat(data));
    ws['!cols'] = head.map(function (h, i) { return { wch: Math.min(40, Math.max(String(h).length, ...data.slice(0, 200).map(function (r) { return String(r[i]).length; })) + 2) }; });
    const wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, String(judul).slice(0, 30).replace(/[\\\/?*\[\]:]/g, ' '));
    window.XLSX.writeFile(wb, file + '-' + ymd() + '.xlsx');
  }
  const WARNA_TH = { green: [46, 158, 79], blue: [47, 128, 237], gold: [224, 148, 12], purple: [126, 87, 194], teal: [38, 166, 154], navy: [15, 42, 68] };
  async function unduhPdf(file, judul, head, data, angkaKol, th) {
    await lib('pdf');
    const set = (window.APP && window.APP.S.set) || {};
    const doc = new window.jspdf.jsPDF({ orientation: head.length > 6 ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
    doc.setFontSize(13); doc.setFont(undefined, 'bold'); doc.text(String(set.Nama_Madrasah || 'TAB-SIRFAL'), 14, 14);
    doc.setFontSize(11); doc.setFont(undefined, 'normal'); doc.text(String(judul), 14, 21);
    doc.setFontSize(8); doc.setTextColor(100); doc.text('Dicetak ' + tglJam(ymd() + 'T' + new Date().toTimeString().slice(0, 5)), 14, 26);
    const isi = data.map(function (r) { return r.map(function (v, i) { return angkaKol[i] && typeof v === 'number' ? (head[i].match(/jumlah|siswa|trx|^n$/i) ? angka(v) : rp(v)) : String(v); }); });
    const cs = {}; angkaKol.forEach(function (a, i) { if (a) cs[i] = { halign: 'right' }; });
    doc.autoTable({ head: [head], body: isi, startY: 30, styles: { fontSize: 8, cellPadding: 1.8 }, headStyles: { fillColor: WARNA_TH[th] || WARNA_TH.green }, columnStyles: cs, alternateRowStyles: { fillColor: [247, 250, 248] } });
    doc.save(file + '-' + ymd() + '.pdf');
  }

  /* ---------- pemilih penabung (pencarian instan dari data lokal) ---------- */
  function pemilih(el, o) {
    el.innerHTML = '<div class="picker"><div class="inp-ic">' + msi('person_search') + '<input class="inp" type="search" autocomplete="off" placeholder="' + esc(o.placeholder || 'Ketik nama, NIS/NIP, atau kelas…') + '" aria-label="Cari penabung"></div><div class="pick-res" hidden></div></div>';
    const inp = $('input', el), res = $('.pick-res', el);
    let hasil = [], pilih = 0, qTerakhir = null;
    function cari() {
      const q = inp.value.trim().toLowerCase();
      qTerakhir = q;
      const semua = o.data();
      if (!q) {
        const terakhir = (o.terakhir ? o.terakhir() : []).map(function (id) { return semua.find(function (p) { return p.id === id; }); }).filter(Boolean);
        hasil = terakhir.slice(0, 6);
      } else {
        const kata = q.split(/\s+/);
        hasil = semua.filter(function (p) {
          if (o.saring && !o.saring(p)) return false;
          const s = (p.nama + ' ' + p.nis + ' ' + (p.jenis === 'Guru' ? 'guru ' + p.jabatan : 'kelas ' + p.kelas + ' ' + p.wali)).toLowerCase();
          return kata.every(function (k) { return s.indexOf(k) > -1; });
        }).slice(0, 8);
      }
      pilih = 0;
      if (!hasil.length) { res.innerHTML = q ? '<div class="empty" style="padding:16px">Penabung tidak ditemukan.</div>' : ''; res.hidden = !q; return; }
      res.innerHTML = (!q ? '<div class="hint" style="padding:8px 14px">Terakhir dipilih</div>' : '') + hasil.map(function (p, i) {
        return '<button type="button" data-i="' + i + '" class="' + (i === 0 ? 'on' : '') + '"><span class="avatar">' + esc(inisial(p.nama)) + '</span><span class="grow"><b>' + esc(p.nama) + '</b><small>' +
          esc(p.jenis === 'Guru' ? 'Guru' + (p.jabatan ? ' • ' + p.jabatan : '') : 'Kelas ' + p.kelas) + ' • ' + esc(p.nis) + (p.status !== 'Aktif' ? ' • ' + esc(p.status) : '') + '</small></span><span class="amt">' + rp(p.saldo) + '</span></button>';
      }).join('');
      res.hidden = false;
    }
    function ambil(i) { const p = hasil[i]; if (!p) return; res.hidden = true; inp.value = ''; o.onPick(p); }
    inp.addEventListener('input', cari);
    inp.addEventListener('focus', cari);
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && inp.value.trim().toLowerCase() !== qTerakhir) cari();
      if (res.hidden) return;
      const b = $$('button', res);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pilih = (pilih + (e.key === 'ArrowDown' ? 1 : -1) + b.length) % b.length; b.forEach(function (x, i) { x.classList.toggle('on', i === pilih); }); b[pilih] && b[pilih].scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { e.preventDefault(); ambil(pilih); }
      else if (e.key === 'Escape') res.hidden = true;
    });
    res.addEventListener('mousedown', function (e) { e.preventDefault(); });
    res.addEventListener('click', function (e) { const b = e.target.closest('button[data-i]'); if (b) ambil(+b.dataset.i); });
    inp.addEventListener('blur', function () { setTimeout(function () { res.hidden = true; }, 120); });
    return { fokus: function () { inp.focus(); } };
  }

  /* ---------- grafik ---------- */
  const _chart = {};
  const WARNA = { green: '#2E9E4F', blue: '#2F80ED', gold: '#F5A623', purple: '#7E57C2', teal: '#26A69A', red: '#E5484D', navy: '#0F2A44' };
  const PALET = ['#2E9E4F', '#2F80ED', '#F5A623', '#7E57C2', '#26A69A', '#E5484D', '#0F2A44', '#8BC34A', '#00ACC1', '#FF7043', '#9E9D24', '#5C6BC0'];
  async function grafik(id, cfg) {
    const cv = document.getElementById(id);
    if (!cv) return;
    try { await lib('chart'); } catch (e) { cv.parentNode.innerHTML = '<div class="empty">Grafik tidak dapat dimuat (offline).</div>'; return; }
    if (!document.getElementById(id)) return;
    if (_chart[id]) { _chart[id].destroy(); }
    const gelap = document.documentElement.getAttribute('data-theme') === 'dark';
    window.Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
    window.Chart.defaults.color = gelap ? '#95ADCD' : '#48607D';
    window.Chart.defaults.borderColor = gelap ? '#274361' : '#E2EDE6';
    cfg.options = Object.assign({ responsive: true, maintainAspectRatio: false, animation: { duration: 300 } }, cfg.options || {});
    _chart[id] = new window.Chart(cv, cfg);
  }
  function rpPendek(v) { v = Number(v) || 0; const a = Math.abs(v); return a >= 1e9 ? (v / 1e9).toFixed(1).replace('.', ',') + ' M' : a >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' jt' : a >= 1e3 ? Math.round(v / 1e3) + ' rb' : String(v); }
  function grafikTren(id, tren) {
    return grafik(id, {
      type: 'bar',
      data: { labels: tren.label, datasets: [
        { label: 'Setoran', data: tren.setor, backgroundColor: WARNA.green, borderRadius: 6, maxBarThickness: 28 },
        { label: 'Penarikan', data: tren.tarik, backgroundColor: WARNA.blue, borderRadius: 6, maxBarThickness: 28 }
      ] },
      options: { plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 10, boxHeight: 10, useBorderRadius: true, borderRadius: 3 } }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ': ' + rp(c.raw); } } } },
        scales: { y: { ticks: { callback: rpPendek }, beginAtZero: true }, x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } } } }
    });
  }
  function grafikDonat(id, label, data) {
    return grafik(id, {
      type: 'doughnut',
      data: { labels: label, datasets: [{ data: data, backgroundColor: PALET, borderWidth: 2, borderColor: getComputedStyle(document.documentElement).getPropertyValue('--surface') || '#fff' }] },
      options: { cutout: '62%', plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return c.label + ': ' + rp(c.raw); } } } } }
    });
  }
  function cincin(pct, warna, isi) {
    pct = Math.max(0, Math.min(100, pct || 0));
    const r = 60, k = 2 * Math.PI * r;
    return '<div class="ring"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="' + r + '" fill="none" stroke="var(--surface-c)" stroke-width="14"/>' +
      '<circle cx="75" cy="75" r="' + r + '" fill="none" stroke="' + (warna || WARNA.green) + '" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + (k * pct / 100) + ' ' + k + '"/></svg><div class="v"><div><b>' + Math.round(pct) + '%</b>' + (isi || '') + '</div></div></div>';
  }

  /* ---------- cetak dokumen (slip, buku tabungan, kartu PIN, berita acara) ---------- */
  async function qrSvg(teks) {
    try { await lib('qr'); const q = window.qrcode(0, 'M'); q.addData(teks); q.make(); return q.createSvgTag({ cellSize: 3, margin: 1, scalable: true }); }
    catch (e) { return '<div style="font-size:9px;word-break:break-all">' + esc(teks) + '</div>'; }
  }
  function kop(set) {
    return '<div class="kop">' + (set.Logo_URL ? '<img src="' + esc(set.Logo_URL) + '" alt="">' : '') + '<div><b>' + esc(set.Nama_Madrasah || 'TAB-SIRFAL') + '</b><small>' + esc(set.Alamat || '') + '</small></div></div>';
  }
  function urlApp() { return location.href.split('#')[0]; }
  function cetak(html) {
    $('#cetak').innerHTML = html;
    const imgs = $$('img', $('#cetak'));
    Promise.all(imgs.map(function (i) { return i.complete ? 1 : new Promise(function (r) { i.onload = i.onerror = r; setTimeout(r, 2000); }); })).then(function () { setTimeout(function () { window.print(); }, 60); });
  }
  async function slipHtml(x, set) {
    const tarik = x.jt === 'Tarik' || x.jt === 'Koreksi Tarik';
    const qr = await qrSvg(urlApp() + '#/verifikasi/' + x.id + '.' + x.sig);
    let r = '<tr><td>No. Transaksi</td><td><b>' + esc(x.id) + '</b></td></tr><tr><td>Tanggal</td><td>' + esc(tglJam(x.tgl)) + '</td></tr>' +
      '<tr><td>Penabung</td><td>' + esc(x.nama) + '</td></tr><tr><td>' + (x.pj === 'Guru' ? 'NIP' : 'NIS / Kelas') + '</td><td>' + esc(x.nis) + (x.pj === 'Guru' ? '' : ' / ' + esc(x.kelas)) + '</td></tr>' +
      '<tr><td>Jenis</td><td>' + esc(x.jt) + '</td></tr><tr><td>Nominal</td><td class="n"><b>' + rp(x.nom) + '</b></td></tr>';
    if (tarik) r += '<tr><td>Potongan (' + x.pers + '%)</td><td class="n">' + rp(x.pot) + '</td></tr><tr><td><b>Total bersih diterima</b></td><td class="n"><b>' + rp(x.bersih) + '</b></td></tr>';
    r += '<tr><td>Saldo sesudah</td><td class="n">' + rp(x.ss) + '</td></tr><tr><td>Petugas</td><td>' + esc(x.petugas) + '</td></tr>' + (x.ket ? '<tr><td>Keterangan</td><td>' + esc(x.ket) + '</td></tr>' : '');
    return '<div class="doc slip">' + kop(set) + '<h2>SLIP ' + (tarik ? 'PENARIKAN' : 'SETORAN') + ' TABUNGAN</h2><table>' + r + '</table>' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:12px"><div class="qr">' + qr + '<div style="font-size:9px">Pindai untuk cek keaslian</div></div>' +
      '<div style="text-align:center">' + (tarik ? 'Penerima' : 'Petugas') + ',<br><br><br><br>(' + esc(tarik ? x.nama : x.petugas) + ')</div></div></div>';
  }
  function bukuHtml(b, set) {
    const p = b.profil;
    let h = '<div class="doc">' + kop(set) + '<h2>BUKU TABUNGAN</h2><table style="margin-bottom:10px"><tr><td>Nama</td><td><b>' + esc(p.nama) + '</b></td><td>' + (p.jenis === 'Guru' ? 'NIP' : 'NIS') + '</td><td>' + esc(p.nis) + '</td></tr>' +
      '<tr><td>' + (p.jenis === 'Guru' ? 'Jabatan' : 'Kelas') + '</td><td>' + esc(p.jenis === 'Guru' ? p.jabatan : p.kelas) + '</td><td>Periode</td><td>' + (b.dari ? esc(tgl(b.dari)) : 'Awal') + ' s.d. ' + (b.sampai ? esc(tgl(b.sampai)) : 'Sekarang') + '</td></tr></table>' +
      '<table><thead><tr><th>Tanggal</th><th>No. Transaksi</th><th>Keterangan</th><th class="n">Setor (Kredit)</th><th class="n">Tarik (Debit)</th><th class="n">Potongan</th><th class="n">Saldo</th></tr></thead><tbody>';
    if (b.dari) h += '<tr><td colspan="6"><i>Saldo awal</i></td><td class="n">' + rp(b.saldoAwal) + '</td></tr>';
    b.rows.forEach(function (r) {
      h += '<tr><td>' + esc(tglJam(r.tgl)) + '</td><td>' + esc(r.id) + '</td><td>' + esc(r.jt + (r.ket ? ' — ' + r.ket : '')) + '</td><td class="n">' + (r.kredit ? rp(r.kredit) : '') + '</td><td class="n">' + (r.debit ? rp(r.debit) : '') + '</td><td class="n">' + (r.pot ? rp(r.pot) : '') + '</td><td class="n">' + rp(r.saldo) + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><td colspan="3"><b>Jumlah</b></td><td class="n"><b>' + rp(b.sum.setor) + '</b></td><td class="n"><b>' + rp(b.sum.tarik) + '</b></td><td class="n"><b>' + rp(b.sum.pot) + '</b></td><td class="n"><b>' + rp(b.saldoAkhir) + '</b></td></tr></tfoot></table>' +
      '<div class="ttd"><div></div><div>' + esc(tgl(ymd(), true)) + '<br>Bendahara,<br><br><br><br>(...........................)</div></div></div>';
    return h;
  }
  function kartuPinHtml(list, set) {
    return '<div class="doc">' + kop(set) + '<h2>KARTU AKSES TABUNGAN</h2><div class="kartu-pin">' + list.map(function (x) {
      return '<div><b>' + esc(x.nama) + '</b><br>' + esc(x.jenis === 'Guru' ? 'Guru' : 'Kelas ' + (x.kelas || '')) + '<br>Login: <b>' + esc(x.nis) + '</b><br>PIN awal: <b style="font-size:15px;letter-spacing:2px">' + esc(x.pin) + '</b><br><small>Buka ' + esc(urlApp()) + ' → Wali Murid &amp; Guru. Wajib ganti PIN saat masuk pertama.</small></div>';
    }).join('') + '</div></div>';
  }

  window.UI = {
    $: $, $$: $$, esc: esc, rp: rp, rpT: rpT, angka: angka, bacaRp: bacaRp, tgl: tgl, tglJam: tglJam, ymd: ymd, geserHari: geserHari, awalMinggu: awalMinggu,
    inisial: inisial, ic: ic, msi: msi, pill: pill, pillJenis: pillJenis, toast: toast, modal: modal, tutupModal: tutupModal, konfirmasi: konfirmasi, sibuk: sibuk,
    lib: lib, pramuat: pramuat, Tabel: Tabel, unduhXlsx: unduhXlsx, unduhPdf: unduhPdf, pemilih: pemilih, grafik: grafik, grafikTren: grafikTren, grafikDonat: grafikDonat,
    cincin: cincin, PALET: PALET, WARNA: WARNA, rpPendek: rpPendek, cetak: cetak, slipHtml: slipHtml, bukuHtml: bukuHtml, kartuPinHtml: kartuPinHtml, kop: kop, qrSvg: qrSvg, BLN_P: BLN_P
  };
})();
