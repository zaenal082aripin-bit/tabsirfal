/* =====================================================================
 * api.js — Komunikasi ke backend GAS + cache lokal (stale-while-revalidate)
 * - POST selalu text/plain (tanpa preflight CORS)
 * - Permintaan baca kembar digabung (dedupe in-flight)
 * - Data tersimpan di localStorage per pengguna → layar tampil instan,
 *   lalu disegarkan diam-diam bila versi data server (dv) berubah
 * ===================================================================== */
(function () {
  'use strict';
  const URL_GAS = (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || '';
  const LS = window.localStorage;
  const inflight = {};
  const pendengar = { dv: [], auth: [], net: [] };
  let token = LS.getItem('ts_token') || '';
  let dv = LS.getItem('ts_dv') || '';
  let aktif = 0;

  function emit(ev, x) { pendengar[ev].forEach(function (f) { try { f(x); } catch (e) { console.error(e); } }); }
  function on(ev, f) { pendengar[ev].push(f); }
  function siap() { return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(URL_GAS); }

  const BACA = /^(boot|sync|set\.get|audit\.list|user\.list|penabung\.list|trx\.(mutasi|slip)|serah\.(list|detail|preview)|lap\.\w+)$/;

  async function kirim(body, ms) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(function () { ctrl.abort(); }, ms || 60000) : null;
    aktif++; emit('net', aktif);
    try {
      const res = await fetch(URL_GAS, {
        method: 'POST', redirect: 'follow', signal: ctrl ? ctrl.signal : undefined,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body)
      });
      const txt = await res.text();
      try { return JSON.parse(txt); } catch (e) { return { success: false, code: 'NET', message: 'Server membalas tidak valid. Periksa URL /exec dan akses deployment "Siapa saja".' }; }
    } catch (e) {
      return { success: false, code: 'NET', message: e.name === 'AbortError' ? 'Server terlalu lama merespons. Coba lagi.' : 'Tidak dapat terhubung ke server. Periksa koneksi internet.' };
    } finally {
      if (t) clearTimeout(t);
      aktif--; emit('net', aktif);
    }
  }

  function terimaDv(baru, dariTulis) {
    if (!baru || baru === dv) return;
    const lama = dv;
    dv = baru;
    try { LS.setItem('ts_dv', dv); } catch (e) { }
    if (lama) emit('dv', { dv: dv, dariTulis: !!dariTulis });
  }

  /** Panggil satu action. Baca kembar berbagi satu promise. */
  async function call(action, data, opt) {
    opt = opt || {};
    if (!siap()) return { success: false, code: 'CONFIG', message: 'Konfigurasi belum lengkap: isi GAS_URL di js/config.js.' };
    const baca = BACA.test(action);
    const kunci = baca ? action + '|' + JSON.stringify(data || {}) : null;
    if (kunci && inflight[kunci]) return inflight[kunci];
    const p = kirim({ action: action, data: data || {}, token: token }, opt.timeout).then(function (r) {
      if (r && r.dv) terimaDv(r.dv, !baca);
      if (r && r.code === 'AUTH' && !opt.tanpaAuth) emit('auth', r);
      return r;
    });
    if (kunci) { inflight[kunci] = p; p.finally(function () { delete inflight[kunci]; }); }
    return p;
  }

  /** Gabungkan beberapa baca dalam SATU eksekusi server */
  async function batch(calls) {
    if (!siap()) return calls.map(function () { return { success: false, message: 'Konfigurasi belum lengkap.' }; });
    const r = await kirim({ action: 'batch', token: token, calls: calls });
    if (r && r.dv) terimaDv(r.dv, false);
    if (!r.success) return calls.map(function () { return r; });
    return r.data;
  }

  /* ---------- cache lokal per pengguna ---------- */
  function ns() { const me = API.me(); return 'ts_c_' + (me ? me.id : 'anon') + '_'; }
  function cacheGet(k) { try { const s = LS.getItem(ns() + k); return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function cacheSet(k, data) {
    const v = JSON.stringify({ dv: dv, t: Date.now(), d: data });
    try { LS.setItem(ns() + k, v); }
    catch (e) { bersihCache(true); try { LS.setItem(ns() + k, v); } catch (e2) { } }
  }
  function bersihCache(semua) {
    Object.keys(LS).forEach(function (k) {
      if (k.indexOf('ts_c_') !== 0) return;
      if (semua || k.indexOf(ns()) !== 0) LS.removeItem(k);
    });
  }

  /** Stale-while-revalidate: tampilkan cache seketika, ambil data baru bila versi berubah.
   *  cb(data, dariCache) bisa terpanggil dua kali. */
  async function swr(kunci, action, data, cb, opt) {
    opt = opt || {};
    const c = cacheGet(kunci);
    if (c) cb(c.d, true);
    if (c && c.dv === dv && dv && !opt.paksa && Date.now() - c.t < (opt.maxUmur || 30 * 60e3)) return c.d;
    const r = await call(action, data);
    if (!r.success) { if (!c) cb(null, false, r); else if (opt.onError) opt.onError(r); return null; }
    const sama = c && JSON.stringify(c.d) === JSON.stringify(r.data);
    cacheSet(kunci, r.data);
    if (!sama) cb(r.data, false);
    return r.data;
  }

  const API = {
    call: call, batch: batch, swr: swr, on: on, siap: siap,
    cacheGet: cacheGet, cacheSet: cacheSet, bersihCache: bersihCache,
    dv: function () { return dv; },
    sibuk: function () { return aktif > 0; },
    token: function () { return token; },
    me: function () { try { return JSON.parse(LS.getItem('ts_me') || 'null'); } catch (e) { return null; } },
    masuk: function (tok, me) { token = tok; LS.setItem('ts_token', tok); LS.setItem('ts_me', JSON.stringify(me)); },
    setToken: function (tok) { token = tok; LS.setItem('ts_token', tok); },
    setMe: function (me) { LS.setItem('ts_me', JSON.stringify(me)); },
    keluar: function () { bersihCache(true); token = ''; ['ts_token', 'ts_me', 'ts_dv'].forEach(function (k) { LS.removeItem(k); }); dv = ''; },
    publik: async function (q) {
      try { const r = await fetch(URL_GAS + '?' + new URLSearchParams(q).toString()); return await r.json(); }
      catch (e) { return { success: false, message: 'Tidak dapat terhubung ke server.' }; }
    }
  };
  window.API = API;
})();
