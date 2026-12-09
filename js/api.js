/* SIKOLAB BK — penghubung frontend GitHub Pages ↔ backend Google Apps Script.
 * Meniru google.script.run sehingga seluruh kode aplikasi berjalan tanpa perubahan.
 * POST memakai Content-Type text/plain agar tidak memicu CORS preflight (yang tidak didukung GAS). */
(function () {
  'use strict';
  var URL_GAS = String(window.SIKOLAB_GAS_URL || '');
  var siap = /\/exec$/.test(URL_GAS) && URL_GAS.indexOf('GANTI_DENGAN') < 0;
  function kirim(token, action, payload) {
    if (!siap) return Promise.reject(new Error('Alamat server belum diatur. Isi SIKOLAB_GAS_URL di js/config.js dengan URL /exec dari Apps Script.'));
    return fetch(URL_GAS, {
      method: 'POST', redirect: 'follow', cache: 'no-store',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: token || '', action: action, payload: payload || {} })
    }).then(function (r) {
      if (!r.ok) throw new Error('Server membalas ' + r.status + '.');
      return r.text();
    }).then(function (t) {
      try { return JSON.parse(t); } catch (e) { throw new Error('Balasan server tidak terbaca. Pastikan Web App di-deploy dengan akses "Anyone".'); }
    });
  }
  // v1.18 (opsional, hanya bila sekolah memakai Supabase): lima halaman lambat (masuk pertama, absensi, murid dampingan,
  // garis waktu, hubungi orang tua) menampilkan SALINAN hasil terakhir langsung dari Supabase (±0,1 detik) lebih dulu.
  // Salinan itu persis keluaran Apps Script untuk pengguna ini, ditandai "basi", sehingga aplikasi otomatis meminta hasil
  // segar ke Apps Script di latar belakang dan menggambar ulang bila berbeda (mekanisme v1.14). Bila salinan tidak ada,
  // kedaluwarsa, atau Supabase tidak menjawab dalam 3,5 detik, permintaan langsung ke Apps Script seperti biasa.
  var SB_URL = String(window.SIKOLAB_SB_URL || '').replace(/\/+$/, ''), SB_KEY = String(window.SIKOLAB_SB_KEY || '');
  var sbSiap = /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(SB_URL) && SB_KEY.length > 20 && !!window.fetch;
  var SNAP = { 'boot': 1, 'absensi.roster': 1, 'dampingan.daftar': 1, 'riwayat.murid': 1, 'murid.daftar': 1 };
  // Bentuk baku payload — HARUS sama dengan sbKanon_ di 26_Supabase.gs
  function kanon(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(kanon).join(',') + ']';
    return '{' + Object.keys(v).sort().filter(function (k) { return v[k] !== undefined; }).map(function (k) { return JSON.stringify(k) + ':' + kanon(v[k]); }).join(',') + '}';
  }
  function kunciSnap(payload) {
    var o = {};
    Object.keys(payload || {}).forEach(function (k) { if (k !== '__mode' && k !== '__segar') o[k] = payload[k]; });
    return kanon(o);
  }
  function ambilSnap(token, action, payload) {
    var h = { 'Content-Type': 'application/json', apikey: SB_KEY };
    if (SB_KEY.indexOf('eyJ') === 0) h.Authorization = 'Bearer ' + SB_KEY; // kunci lama (JWT) perlu header ini; kunci baru (sb_publishable_…) tidak
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 3500);
    return fetch(SB_URL + '/rest/v1/rpc/sb_ambil', {
      method: 'POST', cache: 'no-store', headers: h, signal: ctl ? ctl.signal : undefined,
      body: JSON.stringify({ p_token: token, p_aksi: action, p_kunci: kunciSnap(payload), p_mode: String((payload && payload.__mode) || '') })
    }).then(function (r) { clearTimeout(t); return r.ok ? r.json() : null; }).then(function (d) { return d && typeof d === 'object' ? d : null; }).catch(function () { clearTimeout(t); return null; });
  }
  function runner(ok, gagal) {
    return {
      withSuccessHandler: function (fn) { return runner(fn, gagal); },
      withFailureHandler: function (fn) { return runner(ok, fn); },
      api: function (token, action, payload) {
        var gas = function () { kirim(token, action, payload).then(function (r) { if (ok) ok(r); }, function (e) { if (gagal) gagal(e); }); };
        if (sbSiap && SNAP[action] && token && !(payload && payload.__segar)) {
          ambilSnap(token, action, payload).then(function (d) { if (d) { if (ok) ok({ success: true, data: d, basi: true }); } else gas(); });
          return;
        }
        gas();
      }
    };
  }
  window.google = window.google || {};
  window.google.script = { run: runner(null, null) };
  // Status awal (nama sekolah, logo, layar masuk) disimpan di perangkat agar layar masuk tampil seketika.
  try {
    var awal = JSON.parse(localStorage.getItem('sk_awal_fe') || 'null');
    if (awal && (awal.state === 'login' || awal.state === 'ok')) window.SK_AWAL = Object.assign({}, awal, { state: 'login' });
  } catch (e) { /* abaikan */ }
  if (siap && window.fetch) {
    fetch(URL_GAS + '?api=status', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (r) {
      if (r && r.success && r.data) {
        try {
          if (r.data.state === 'login' || r.data.state === 'ok') localStorage.setItem('sk_awal_fe', JSON.stringify(Object.assign({}, r.data, { state: 'login' })));
          else localStorage.removeItem('sk_awal_fe');
        } catch (e) { /* abaikan */ }
      }
    }).catch(function () { /* abaikan */ });
  }
})();
