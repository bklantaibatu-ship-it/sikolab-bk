/* SIKOLAB BK v1.19 — js/pages/16_ortu.js (dimuat setelah core.js dan shell.js; lihat urutan di core.js) */
'use strict';
// ════════════════════════════════════════════════════════════
// Hubungi Orang Tua (F7) — tautan WhatsApp/email, bukan kirim otomatis
// ════════════════════════════════════════════════════════════
PAGES.ortu = function (params, tok) {
  P.or = { q: '', kasus: params.id_kasus || '' };
  if (params.id_murid) return orLoad(params.id_murid, tok, params.templat, params.tanggal);
  // v1.17: pilih kelas + cari + daftar lengkap bertahap (dulu hanya 30 murid pertama tampil tanpa pencarian)
  P.orL = P.orL || { q: '', kelas: (S.kelasWali || [])[0] || '' };
  P.orL.hal = 1;
  $('#app-container').innerHTML = pageHead('Kemitraan orang tua', 'Hubungi Orang Tua', 'Siapkan pesan WhatsApp dari templat, buat surat panggilan resmi, dan catat setiap komunikasi.', hasAny(['guru_bk', 'wali_kelas']) ? '<button class="btn" data-act="ortu-daftar"><i class="bi bi-list-check"></i> Semua komunikasi tercatat</button>' : '') +
    '<div class="card pad"><div class="row wrap" style="gap:10px"><select id="or-kelas" class="select" style="width:auto;min-width:160px" aria-label="Kelas"><option value="">Semua kelas</option></select>' +
    '<div class="search grow" style="max-width:none;min-width:200px"><i class="bi bi-search"></i><input id="or-q" class="input" style="padding-left:36px" type="search" placeholder="Cari nama atau NIS murid…" autocomplete="off" value="' + esc(P.orL.q || '') + '"></div></div>' +
    '<div class="xs muted mt-8" id="or-info"></div></div><div id="or-list" class="card mt-16">' + skeleton(3) + '</div>';
  const go = function (tambah) {
    P.orL.q = $('#or-q').value.trim(); P.orL.kelas = $('#or-kelas').value;
    P.orL.hal = tambah ? P.orL.hal + 1 : 1;
    const btn = $('#or-more'); if (btn) btn.disabled = true;
    apiC('murid.daftar', { q: P.orL.q, id_kelas: P.orL.kelas, hal: P.orL.hal, ortu: 1 }).then(function (r) {
      if (!$('#or-list') || stale(tok)) return;
      const sel = $('#or-kelas');
      if (sel.options.length <= 1 || sel.dataset.isi !== '1') {
        sel.innerHTML = '<option value="">Semua kelas (' + r.semua + ' murid)</option>' + r.kelas.map(function (k) { return '<option value="' + esc(k.id) + '">' + esc(k.nama) + ' (' + k.n + ')</option>'; }).join('');
        sel.value = r.idKelas || ''; sel.dataset.isi = '1';
        if (r.kelas.length <= 1) sel.classList.add('hide');
      }
      $('#or-info').textContent = r.total ? 'Menampilkan ' + r.rows.length + ' dari ' + r.total + ' murid' + (r.idKelas ? ' di kelas ini' : '') + (P.orL.q ? ' yang cocok dengan "' + P.orL.q + '"' : '') + '.' : '';
      ingatMurid(r.rows);
      // v1.19: data Hubungi Orang Tua untuk murid yang tampil disiapkan di latar belakang (satu panggilan), sehingga mengetuk nama
      // murid langsung menampilkan halamannya. Hanya murid yang kelihatan (maks 15); tidak disimpan di perangkat (CC_TIDAK_DISIMPAN).
      const tampil = r.rows.slice(0, 15).map(function (m) { return { a: 'ortu.siapkan', p: ortuPayload(m.id) }; });
      setTimeout(function () { if ($('#or-list') && !stale(tok)) muatBanyak(tampil); }, 400);
      let kls = '';
      $('#or-list').innerHTML = r.rows.length ? '<div class="cases">' + r.rows.map(function (m) {
        const pemisah = !r.idKelas && !P.orL.q && m.kelas !== kls ? '<div class="rw-sep">' + esc(kls = m.kelas) + '</div>' : '';
        return pemisah + '<button class="case" data-act="ortu-murid" data-id="' + esc(m.id) + '" style="flex-direction:row;align-items:center"><div class="avatar">' + esc(initials(m.nama)) + '</div><div class="grow"><div class="c-name">' + esc(m.nama) + '</div><div class="xs muted">' + esc(m.kelas) + ' · NIS ' + esc(m.nis) + (m.gw ? ' · <b>dampingan Anda</b>' : '') + '</div></div><i class="bi bi-chevron-right muted"></i></button>';
      }).join('') + '</div>' + (r.rows.length < r.total ? '<div class="pad" style="text-align:center"><button class="btn" id="or-more" data-act="or-more"><i class="bi bi-plus-circle"></i> Tampilkan ' + Math.min(r.per, r.total - r.rows.length) + ' murid berikutnya</button></div>' : '')
        : empty('bi-person-x', 'Murid tidak ditemukan', P.orL.q ? 'Coba kata kunci lain atau pilih Semua kelas.' : 'Wali kelas hanya dapat menghubungi orang tua murid perwaliannya; guru wali, orang tua murid dampingannya.');
    }).catch(function (e) { isiHtml('#or-list', errBox(e)); });
  };
  P.orGo = go;
  $('#or-q').addEventListener('input', debounce(function () { go(false); }, 280));
  $('#or-kelas').addEventListener('change', function () { go(false); });
  if (P.orL.kelas) $('#or-kelas').innerHTML = '<option value="' + esc(P.orL.kelas) + '" selected>…</option>';
  go(false);
};
ACT['or-more'] = function () { if (P.orGo) P.orGo(true); };
function orLoad(id, tok, tpl, tgl) {
  tpl = waTpl().some(function (t) { return t[0] === tpl; }) ? tpl : 'undangan';
  // v1.17: satu panggilan (semua templat + riwayat); kerangka nama murid langsung tampil sambil menunggu
  const pl = ortuPayload(id, tgl);
  const hit = CC[ccKey('ortu.siapkan', pl)];
  if (!(hit && hit.v !== undefined)) { const kr = kerangkaMurid(id, 'ortu', 'Hubungi orang tua'); if (kr) $('#app-container').innerHTML = kr; }
  return apiC('ortu.siapkan', pl).then(function (s) {
    if (stale(tok)) return;
    const rw = s.riwayat || [];
    s = Object.assign({}, s, { pesan: (s.pesanSemua && s.pesanSemua[tpl]) || s.pesan });
    P.or.id = id; P.or.s = s; P.or.rw = rw; P.or.templat = tpl; P.or.tgl = tgl || '';
    let h = '<button class="btn sm ghost mb-8" data-act="nav" data-page="ortu"><i class="bi bi-arrow-left"></i> Daftar murid</button>' + pageHead('Kemitraan orang tua', 'Hubungi Orang Tua — ' + s.nama_murid, s.kelas + ' · ' + (s.nama_ortu || 'Orang tua/wali belum tercatat'), '<button class="btn" data-act="or-surat"><i class="bi bi-file-earmark-text"></i> Surat panggilan</button><button class="btn primary" data-act="or-catat"><i class="bi bi-journal-plus"></i> Catat komunikasi</button>');
    h += '<div class="grid g-2"><div class="col gap-16"><div class="card pad"><div class="row between wrap"><h3><i class="bi bi-whatsapp" style="color:#25D366"></i> Pesan WhatsApp</h3><div class="fchips" id="or-tpl">' + waTpl().map(function (t, i) { return '<button class="fchip ' + (t[0] === tpl ? 'active' : '') + '" data-act="or-tpl" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="note info mt-12"><i class="bi bi-info-circle"></i><div>Sistem menyiapkan tautan WhatsApp. Pesan <b>tidak dikirim otomatis</b> — Anda yang menekan kirim di aplikasi WhatsApp.</div></div>' +
      '<div class="field mt-12"><label for="or-msg">Isi pesan (dapat diubah)</label><textarea id="or-msg" class="textarea" rows="6" maxlength="1000">' + esc(s.pesan) + '</textarea></div>' +
      '<div class="row wrap mt-12" id="or-links"></div><div id="or-sesudah" class="wa-after hide"><i class="bi bi-chat-dots"></i><div class="grow"><b>Sudah terkirim?</b><span>Satu ketukan untuk mencatat.</span></div><button class="btn sm" data-act="or-belum">Belum</button><button class="btn sm primary" data-act="or-cepat"><i class="bi bi-check-lg"></i> Ya, catat</button></div></div></div>' +
      '<div class="card"><div class="card-head"><h3>Riwayat komunikasi</h3><span class="xs muted" id="or-hn"></span></div><div class="card-body" id="or-hist"></div></div></div>';
    $('#app-container').innerHTML = h;
    orLinks(); orHist();
    $('#or-msg').addEventListener('input', orLinks);
  });
}
/** Setelah mencatat: riwayat diperbarui di layar dan cache halaman murid ini dibuang (dibuka lagi = data terbaru). */
function orRiwayatUlang() {
  return api('ortu.riwayat', { id_murid: P.or.id }, true).then(function (rw) { P.or.rw = rw; orHist(); }).catch(function () { });
}
function orLinks() {
  const s = P.or.s, msg = ($('#or-msg') || {}).value || '';
  const wa = s.hp ? 'https://wa.me/' + s.hp + '?text=' + encodeURIComponent(msg) : '';
  const mail = s.email ? 'mailto:' + s.email + '?subject=' + encodeURIComponent('Informasi dari ' + S.cfg.namaSekolah) + '&body=' + encodeURIComponent(msg) : '';
  $('#or-links').innerHTML = (wa ? '<a class="btn teal" style="background:#25D366;border-color:#25D366" href="' + esc(wa) + '" target="_blank" rel="noopener" id="or-wa"><i class="bi bi-whatsapp"></i> Buka WhatsApp</a>' : '<span class="chip st-Baru"><i class="bi bi-exclamation-triangle"></i> No. WhatsApp orang tua belum valid — perbaiki di data murid</span>') +
    (mail ? '<a class="btn" href="' + esc(mail) + '"><i class="bi bi-envelope"></i> Buka email</a>' : '') + '<button class="btn" data-act="or-copy"><i class="bi bi-clipboard"></i> Salin pesan</button>';
  const a = $('#or-wa'); if (a) a.addEventListener('click', function () { setTimeout(function () { show('#or-sesudah', true); }, 500); });
}
ACT['or-belum'] = function () { show('#or-sesudah', false); };
ACT['or-cepat'] = function () {
  const tpl = (waTpl().filter(function (t) { return t[0] === P.or.templat; })[0] || ['', 'Komunikasi'])[1];
  const d = { id_murid: P.or.id, tanggal: S.today, media: 'WhatsApp', tujuan: tpl, ringkasan_pembahasan: $('#or-msg').value, hasil: 'Pesan terkirim; menunggu tanggapan orang tua.' };
  if (P.or.kasus) d.id_kasus = P.or.kasus;
  show('#or-sesudah', false);
  // v1.17: langsung tampil di riwayat (terasa instan); bila server menolak, baris itu ditarik kembali
  const sem = { id: 'sem', tanggal: d.tanggal, media: d.media, tujuan: d.tujuan, ringkasan: d.ringkasan_pembahasan, hasil: d.hasil, oleh: S.user.nama, sem: 1 };
  P.or.rw = [sem].concat(P.or.rw || []); orHist(); toast('Komunikasi tercatat.');
  api('ortu.catat', d).then(orRiwayatUlang).catch(function (e) { P.or.rw = (P.or.rw || []).filter(function (x) { return x !== sem; }); orHist(); toast('Gagal mencatat: ' + e.message, 'err'); });
};
ACT['or-copy'] = function () {
  const t = $('#or-msg').value;
  const ok = function () { toast('Pesan disalin.'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { $('#or-msg').select(); document.execCommand('copy'); ok(); });
  else { $('#or-msg').select(); document.execCommand('copy'); ok(); }
};
ACT['or-tpl'] = function (el) {
  $$('#or-tpl .fchip').forEach(function (b) { b.classList.toggle('active', b === el); });
  P.or.templat = el.dataset.t;
  // v1.17: semua templat sudah ikut terkirim → berganti templat tanpa menunggu server
  const ps = P.or.s.pesanSemua;
  if (ps && ps[el.dataset.t]) { P.or.s = Object.assign({}, P.or.s, { pesan: ps[el.dataset.t] }); $('#or-msg').value = P.or.s.pesan; orLinks(); return; }
  apiC('ortu.siapkan', { id_murid: P.or.id, templat: el.dataset.t }).then(function (s) { P.or.s = Object.assign({}, P.or.s, { pesan: s.pesan }); $('#or-msg').value = s.pesan; orLinks(); }).catch(fail);
};
function orHist() {
  const rw = P.or.rw || [];
  const hn = $('#or-hn'); if (hn) hn.textContent = rw.length ? rw.length + ' catatan' : '';
  $('#or-hist').innerHTML = rw.length ? rw.map(function (k) {
    return '<div class="sec mb-8' + (k.sem ? ' sem' : '') + '"><div class="row between wrap"><span class="chip blue">' + esc(k.media) + '</span><span class="xs muted">' + esc(fTgl(k.tanggal)) + ' · ' + esc(k.oleh) + (k.sem ? ' · <i class="bi bi-cloud-arrow-up"></i> menyimpan…' : '') + '</span></div><div class="fw6 mt-8">' + esc(k.tujuan) + '</div><div class="muted-2" style="line-height:20px">' + esc(k.ringkasan) + '</div>' + (k.hasil ? '<div class="xs mt-8"><b>Hasil:</b> ' + esc(k.hasil) + '</div>' : '') + (k.id_berkas ? '<button class="btn sm mt-8" data-act="berkas" data-id="' + esc(String(k.id_berkas).split(',')[0]) + '"><i class="bi bi-file-earmark-pdf"></i> Buka surat</button>' : '') + '</div>';
  }).join('') : empty('bi-chat-square-dots', 'Belum ada komunikasi', 'Catat setiap kontak dengan orang tua agar tampil di garis waktu murid.');
}
ACT['or-catat'] = function () {
  const m = openModal({
    title: 'Catat komunikasi orang tua', sub: P.or.s.nama_murid,
    body: '<form id="f-oc" class="form-grid" novalidate><div class="form-grid c2">' + fld({ name: 'tanggal', label: 'Tanggal', type: 'date', req: true, value: S.today, maxv: S.today }) + fld({ name: 'media', label: 'Media', type: 'select', req: true, value: 'WhatsApp', opts: ['WhatsApp', 'Email', 'Telepon', 'Tatap muka', 'Surat Panggilan'] }) + '</div>' +
      fld({ name: 'tujuan', label: 'Tujuan komunikasi', req: true, max: 300, ph: 'mis. Undangan diskusi perkembangan' }) +
      fld({ name: 'ringkasan_pembahasan', label: 'Ringkasan pembahasan', type: 'textarea', req: true, rows: 4, max: 2000 }) + fld({ name: 'hasil', label: 'Hasil / kesepakatan', type: 'textarea', rows: 2, max: 1500 }) + '</form>',
    foot: '<button class="btn" data-close>Batal</button><button class="btn primary" id="oc-ok">Simpan</button>'
  });
  $('#oc-ok', m.el).addEventListener('click', function (e) {
    const f = $('#f-oc', m.el), d = formData(f);
    if (!validate(f, d, { tujuan: { label: 'Tujuan', req: true, min: 3 }, ringkasan_pembahasan: { label: 'Ringkasan', req: true, min: 5 } })) return;
    d.id_murid = P.or.id; if (P.or.kasus) d.id_kasus = P.or.kasus;
    run(e.currentTarget, api('ortu.catat', d)).then(function () { m.close(); toast('Komunikasi tercatat.'); return orRiwayatUlang(); }).catch(fail);
  });
};
ACT['or-surat'] = function () { siapKop().then(orSuratModal); };
/** Ganti isian {..} yang sudah diketahui di layar; sisanya ({tanggal}, {jam}, …) diisi server saat surat dibuat. */
function isiSuratLokal(t) {
  const s = P.or.s || {}, v = { nama_murid: s.nama_murid, kelas: s.kelas, nama_ortu: s.nama_ortu || 'Bapak/Ibu', sekolah: (KOP && KOP.sekolah) || S.cfg.namaSekolah, pengirim: S.user.nama };
  return String(t || '').replace(/\{([a-z_]+)\}/g, function (a, k) { return v[k] ? v[k] : a; });
}
function orSuratModal() {
  const J = [{ v: 'panggilan', l: 'Surat panggilan (pertemuan)' }, { v: 'pemberitahuan', l: 'Surat pemberitahuan' }, { v: 'konseling', l: 'Persetujuan layanan konseling' }];
  const T = (KOP && KOP.templat) || {}, B = (KOP && KOP.bagian) || {};
  const kalimat = function (j) {
    return Object.keys(T[j] || {}).map(function (k) {
      const isi = k === 'isi';
      return '<div class="field"><label for="sr-t-' + j + '-' + k + '">' + esc(B[k] || k) + (isi ? ' <span class="req">*</span>' : '') + '</label><textarea class="textarea" id="sr-t-' + j + '-' + k + '" data-bg="' + k + '" rows="' + (isi ? 7 : k === 'salam' ? 1 : 3) + '"' + (k === 'salam' ? ' style="min-height:44px"' : '') + ' maxlength="' + (isi ? 3000 : 1500) + '">' + esc(isiSuratLokal(T[j][k])) + '</textarea></div>';
    }).join('');
  };
  const m = openModal({
    title: 'Buat surat untuk orang tua', sub: P.or.s.nama_murid + ' · ' + (P.or.s.kelas || ''), size: 'lg',
    body: '<form id="f-sr" class="form-grid" novalidate>' + fld({ name: 'jenis', label: 'Jenis surat', type: 'select', req: true, value: 'panggilan', opts: J }) +
      '<div data-j="panggilan" class="form-grid"><div class="form-grid c2">' + fld({ name: 'tanggal_pertemuan', label: 'Tanggal pertemuan', type: 'date', min: S.today, value: addD(S.today, 3) }) + fld({ name: 'jam', label: 'Pukul', max: 20, value: '09.00 WIB' }) + '</div>' +
      fld({ name: 'tempat', label: 'Tempat', max: 120, value: 'Ruang BK' }) + fld({ name: 'keperluan', id: 'sr_kep_p', label: 'Keperluan', type: 'textarea', rows: 2, max: 400, value: 'Diskusi perkembangan dan pendampingan ananda' }) + '</div>' +
      '<div data-j="pemberitahuan" class="form-grid hide">' + fld({ name: 'perihal', label: 'Perihal', max: 100, ph: 'Contoh: Pemberitahuan ketidakhadiran ananda' }) + '</div>' +
      '<div data-j="konseling" class="form-grid hide">' + fld({ name: 'ket_konseling', label: 'Keterangan tambahan (opsional)', type: 'textarea', rows: 2, max: 400, hint: 'Jangan menuliskan isi permasalahan yang bersifat rahasia.' }) + '</div></form>' +
      '<div class="sr-kal mt-16"><div class="row between wrap" style="gap:8px"><div><b>Kalimat surat</b><div class="xs muted">Terisi dari templat sekolah. Ubah seperlunya untuk surat ini saja. Tanda {…} diisi otomatis.</div></div><button class="btn sm ghost" type="button" id="sr-reset"><i class="bi bi-arrow-counterclockwise"></i> Kembalikan ke templat</button></div>' +
      J.map(function (x) { return '<div class="form-grid mt-12' + (x.v === 'panggilan' ? '' : ' hide') + '" data-jk="' + x.v + '">' + kalimat(x.v) + '</div>'; }).join('') + '</div>' +
      '<div class="xs muted mt-12">Kop, nomor, dan tanda tangan mengikuti Administrasi → Surat &amp; Cetak. <b>Pratinjau</b> tidak memakai nomor surat; nomor resmi diberikan saat <b>Terbitkan</b>.</div>',
    foot: '<button class="btn" data-close>Batal</button><button class="btn" id="sr-prev"><i class="bi bi-eye"></i> Pratinjau</button><button class="btn primary" id="sr-ok"><i class="bi bi-file-earmark-check"></i> Terbitkan</button>'
  });
  const f = $('#f-sr', m.el);
  const jenis = function () { return $('[name=jenis]', f).value; };
  $('[name=jenis]', f).addEventListener('change', function (e) {
    $$('[data-j]', f).forEach(function (x) { x.classList.toggle('hide', x.dataset.j !== e.target.value); });
    $$('[data-jk]', m.el).forEach(function (x) { x.classList.toggle('hide', x.dataset.jk !== e.target.value); });
  });
  $('#sr-reset', m.el).addEventListener('click', function () {
    const j = jenis();
    $$('[data-jk="' + j + '"] [data-bg]', m.el).forEach(function (ta) { ta.value = isiSuratLokal(T[j][ta.dataset.bg]); });
    toast('Kalimat dikembalikan ke templat sekolah.');
  });
  const kumpul = function () {
    const d = formData(f), j = d.jenis;
    const rules = j === 'panggilan' ? { tanggal_pertemuan: { label: 'Tanggal', req: true }, jam: { label: 'Pukul', req: true }, tempat: { label: 'Tempat', req: true }, keperluan: { label: 'Keperluan', req: true, min: 5 } } : j === 'pemberitahuan' ? { perihal: { label: 'Perihal', req: true } } : {};
    if (!validate(f, d, rules)) return null;
    const teks = {};
    $$('[data-jk="' + j + '"] [data-bg]', m.el).forEach(function (ta) { teks[ta.dataset.bg] = ta.value.trim(); });
    if (j === 'pemberitahuan') {
      const ta = $('[data-jk="pemberitahuan"] [data-bg="isi"]', m.el);
      if (teks.isi.length < 10 || /\.\.\./.test(teks.isi)) { toast(teks.isi.length < 10 ? 'Isi surat wajib diisi.' : 'Lengkapi bagian "..." pada isi surat.', 'warn'); ta.focus(); return null; }
    }
    const p = { jenis: j, id_murid: P.or.id, teks: teks };
    if (P.or.kasus) p.id_kasus = P.or.kasus;
    if (j === 'panggilan') Object.assign(p, { tanggal_pertemuan: d.tanggal_pertemuan, jam: d.jam, tempat: d.tempat, keperluan: d.keperluan });
    else if (j === 'pemberitahuan') Object.assign(p, { perihal: d.perihal });
    else p.keperluan = d.ket_konseling || '';
    return p;
  };
  const terbit = function (btn, pv) {
    const p = kumpul(); if (!p) return;
    run(btn, api('ortu.surat', p)).then(function (r) {
      if (pv) pv.close();
      m.close(); toast('Surat ' + r.nomor + ' diterbitkan.');
      orRiwayatUlang();
      previewFile({ nama: r.nama, mime: r.mime, base64: r.base64, blok: r.blok });
    }).catch(fail);
  };
  $('#sr-ok', m.el).addEventListener('click', function (e) { terbit(e.currentTarget); });
  $('#sr-prev', m.el).addEventListener('click', function (e) {
    const p = kumpul(); if (!p) return;
    run(e.currentTarget, api('ortu.suratPratinjau', p)).then(function (r) {
      const pv = openModal({
        title: 'Pratinjau surat', sub: 'Nomor ' + r.nomor + ' masih sementara · belum tersimpan', size: 'lg',
        body: '<div class="preview doc" id="sp-body">' + renderBlokHtml(r.blok) + '</div>',
        foot: '<button class="btn" data-close><i class="bi bi-pencil"></i> Kembali menyunting</button><button class="btn primary" id="sp-ok"><i class="bi bi-file-earmark-check"></i> Terbitkan</button>'
      });
      fitPaper(pv.el); setTimeout(function () { fitPaper(pv.el); }, 150);
      $('#sp-ok', pv.el).addEventListener('click', function (ev) { terbit(ev.currentTarget, pv); });
    }).catch(fail);
  });
}

// ── v1.17: daftar semua komunikasi orang tua per periode (kartu Program BK, halaman Hubungi Orang Tua) ──
// Guru BK & waka: semua murid; wali kelas: kelasnya; kepala sekolah: angka saja (tanpa nama murid dan isi pembicaraan).
ACT['ortu-daftar'] = function () { ortuDaftarModal(); };
function ortuDaftarModal() {
  const sm = semesterIni();
  const st = P.od = { dari: sm.dari, sampai: sm.sampai, kelas: '', media: '', preset: 'sem' };
  const m = openModal({ title: 'Komunikasi dengan orang tua', sub: 'Siapa yang sudah dihubungi, kapan, lewat apa, dan untuk apa', size: 'xl', noFocus: true, body: skeleton(3),
    foot: '<button class="btn" data-act="od-csv"><i class="bi bi-filetype-csv"></i> CSV</button><button class="btn" data-act="od-cetak"><i class="bi bi-printer"></i> Cetak</button><button class="btn primary" data-close>Tutup</button>',
    onClose: function () { if (P.od === st) P.od = null; } });
  st.m = m;
  odMuat();
}
function odPreset(k) {
  const t = S.today, sm = semesterIni();
  if (k === 'bulan') return { dari: t.substr(0, 8) + '01', sampai: t };
  if (k === '30') return { dari: addD(t, -29), sampai: t };
  if (k === 'ta') { const a = +String(S.cfg.tahunAjaran || '').split('/')[0]; return { dari: a ? a + '-07-01' : addD(t, -364), sampai: t }; }
  return sm;
}
function odMuat() {
  const st = P.od; if (!st) return;
  st.m.body.innerHTML = skeleton(3);
  apiC('ortu.daftar', { dari: st.dari, sampai: st.sampai, id_kelas: st.kelas, media: st.media }).then(function (r) { if (P.od !== st) return; st.r = r; odGambar(); }).catch(function (e) { if (P.od === st) st.m.body.innerHTML = errBox(e); });
}
function odGambar() {
  const st = P.od, r = st.r;
  const pre = [['30', '30 hari'], ['bulan', 'Bulan ini'], ['sem', 'Semester ini'], ['ta', 'Tahun ajaran']];
  let h = '<div class="od-filter"><div class="fchips">' + pre.map(function (p) { return '<button class="fchip' + (st.preset === p[0] ? ' active' : '') + '" data-act="od-pre" data-k="' + p[0] + '">' + p[1] + '</button>'; }).join('') + '</div>' +
    '<div class="od-f2"><input class="input" type="date" id="od-dari" value="' + esc(st.dari) + '" max="' + esc(S.today) + '" aria-label="Dari"><span class="muted">s.d.</span><input class="input" type="date" id="od-sampai" value="' + esc(st.sampai) + '" max="' + esc(S.today) + '" aria-label="Sampai">' +
    (r.kelas.length > 1 ? '<select class="select" id="od-kelas" aria-label="Kelas"><option value="">Semua kelas</option>' + r.kelas.map(function (k) { return '<option value="' + esc(k.id) + '"' + (st.kelas === k.id ? ' selected' : '') + '>' + esc(k.nama) + '</option>'; }).join('') + '</select>' : '') +
    '<select class="select" id="od-media" aria-label="Media"><option value="">Semua media</option>' + r.media.map(function (x) { return '<option' + (st.media === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></div></div>';
  h += '<div class="od-sum"><div><b>' + r.total + '</b><span>komunikasi</span></div><div><b>' + r.murid + '</b><span>murid/orang tua</span></div>' + Object.keys(r.perMedia).sort(function (a, b) { return r.perMedia[b] - r.perMedia[a]; }).slice(0, 4).map(function (k) { return '<div><b>' + r.perMedia[k] + '</b><span>' + esc(k) + '</span></div>'; }).join('') + '</div>';
  if (r.angkaSaja) {
    h += '<div class="note info mt-12"><i class="bi bi-shield-lock"></i><div>Untuk kepala sekolah ditampilkan angka saja. Nama murid dan isi pembicaraan dapat dilihat Guru BK dan wali kelas.</div></div>' +
      '<div class="grid g-2 mt-12"><div class="card"><div class="card-head"><h3>Per kelas</h3></div><div class="tbl-wrap"><table class="tbl" style="min-width:0;width:100%"><tbody>' + Object.keys(r.perKelas).sort().map(function (k) { return '<tr><td>' + esc(k) + '</td><td style="text-align:right" class="fw6">' + r.perKelas[k] + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
      '<div class="card"><div class="card-head"><h3>Per bulan</h3></div><div class="tbl-wrap"><table class="tbl" style="min-width:0;width:100%"><tbody>' + Object.keys(r.perBulan).sort().map(function (k) { return '<tr><td>' + esc(blnPanjang(k)) + '</td><td style="text-align:right" class="fw6">' + r.perBulan[k] + '</td></tr>'; }).join('') + '</tbody></table></div></div></div>';
  } else if (!r.rows.length) {
    h += empty('bi-chat-square-dots', 'Belum ada komunikasi pada periode ini', 'Catat komunikasi dari menu Hubungi Orang Tua, atau dari tombol WhatsApp di garis waktu murid.');
  } else {
    h += '<div class="tbl-wrap mt-12 od-tbl"><table class="tbl"><thead><tr><th style="width:96px">Tanggal</th><th>Murid</th><th style="width:110px">Media</th><th>Keperluan dan hasil</th><th style="width:140px">Pencatat</th></tr></thead><tbody>' + r.rows.map(function (k) {
      return '<tr><td class="xs">' + esc(fTgl(k.tanggal)) + '</td><td><button class="link-btn fw6" data-act="ortu-murid" data-id="' + esc(k.id_murid) + '">' + esc(k.murid) + '</button><div class="xs muted">' + esc(k.kelas) + (k.kasus ? ' · ' + esc(k.kasus) : '') + '</div></td><td><span class="chip blue">' + esc(k.media) + '</span></td>' +
        '<td><div class="fw6">' + esc(k.tujuan) + '</div>' + (k.hasil ? '<div class="xs muted">Hasil: ' + esc(k.hasil) + '</div>' : '') + '</td><td class="xs">' + esc(k.oleh) + '</td></tr>';
    }).join('') + '</tbody></table></div>' +
      '<div class="od-list mt-12">' + r.rows.map(function (k) {
        return '<div class="sec"><div class="row between wrap" style="gap:6px"><button class="link-btn fw6" data-act="ortu-murid" data-id="' + esc(k.id_murid) + '">' + esc(k.murid) + '</button><span class="chip blue">' + esc(k.media) + '</span></div><div class="xs muted">' + esc(k.kelas) + ' · ' + esc(fTgl(k.tanggal)) + ' · ' + esc(k.oleh) + '</div><div class="mt-8">' + esc(k.tujuan) + '</div>' + (k.hasil ? '<div class="xs muted mt-8">Hasil: ' + esc(k.hasil) + '</div>' : '') + '</div>';
      }).join('') + '</div>' + (r.total > r.rows.length ? '<div class="xs muted mt-8">Ditampilkan ' + r.rows.length + ' terbaru dari ' + r.total + '. Persempit periode atau unduh per kelas.</div>' : '');
  }
  st.m.body.innerHTML = h;
  const ubah = function () {
    st.dari = $('#od-dari', st.m.el).value || st.dari; st.sampai = $('#od-sampai', st.m.el).value || st.sampai; st.preset = '';
    const k = $('#od-kelas', st.m.el); st.kelas = k ? k.value : ''; st.media = $('#od-media', st.m.el).value;
    odMuat();
  };
  ['#od-dari', '#od-sampai', '#od-kelas', '#od-media'].forEach(function (sel) { const el = $(sel, st.m.el); if (el) el.addEventListener('change', ubah); });
}
ACT['od-pre'] = function (el) { const st = P.od; if (!st) return; const r = odPreset(el.dataset.k); st.dari = r.dari; st.sampai = r.sampai; st.preset = el.dataset.k; odMuat(); };
ACT['od-csv'] = function () {
  const st = P.od; if (!st || !st.r) return;
  const r = st.r;
  const rows = r.angkaSaja ? [['Komunikasi orang tua', fTgl(r.dari) + ' s.d. ' + fTgl(r.sampai)], ['Jumlah', r.total], ['Murid', r.murid], [], ['Kelas', 'Jumlah']].concat(Object.keys(r.perKelas).sort().map(function (k) { return [k, r.perKelas[k]]; }))
    : [['Tanggal', 'Murid', 'NIS', 'Kelas', 'Media', 'Keperluan', 'Ringkasan pembicaraan', 'Hasil', 'Pencatat', 'Kasus']].concat(r.rows.map(function (k) { return [k.tanggal, k.murid, k.nis, k.kelas, k.media, k.tujuan, k.ringkasan, k.hasil, k.oleh, k.kasus]; }));
  downloadBlob(new Blob(['﻿' + rows.map(function (x) { return x.map(csvCell).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'komunikasi_ortu_' + r.dari + '_' + r.sampai + '.csv');
  toast('CSV diunduh.');
};
ACT['od-cetak'] = function (el) {
  const st = P.od; if (!st || !st.r) return;
  const r = st.r;
  run(el, siapKop()).then(function () {
    const isi = r.angkaSaja ? '<table class="pr-tbl"><thead><tr><th>Kelas</th><th>Jumlah komunikasi</th></tr></thead><tbody>' + Object.keys(r.perKelas).sort().map(function (k) { return '<tr><td>' + esc(k) + '</td><td style="text-align:center">' + r.perKelas[k] + '</td></tr>'; }).join('') + '</tbody></table>'
      : '<table class="pr-tbl" style="font-size:9pt"><thead><tr><th style="width:4%">No</th><th style="width:11%">Tanggal</th><th style="width:20%">Murid / kelas</th><th style="width:11%">Media</th><th>Keperluan dan hasil</th><th style="width:15%">Pencatat</th></tr></thead><tbody>' + r.rows.map(function (k, i) { return '<tr><td style="text-align:center">' + (i + 1) + '</td><td>' + esc(fTgl(k.tanggal)) + '</td><td>' + esc(k.murid) + '<br><span style="font-size:8pt">' + esc(k.kelas) + '</span></td><td>' + esc(k.media) + '</td><td>' + esc(k.tujuan) + (k.hasil ? '<br><i>Hasil:</i> ' + esc(k.hasil) : '') + '</td><td>' + esc(k.oleh) + '</td></tr>'; }).join('') + '</tbody></table>';
    cetakHtml('<div class="pr-doc">' + kopCetak({}) + '<h2 class="pr-title">REKAP KOMUNIKASI DENGAN ORANG TUA/WALI MURID</h2><div class="pr-sub">Periode ' + esc(fTgl(r.dari)) + ' s.d. ' + esc(fTgl(r.sampai)) + ' · ' + r.total + ' komunikasi · ' + r.murid + ' murid</div>' + isi +
      '<p class="pr-ket">Dokumen internal sekolah. Ringkasan pembicaraan tidak dicantumkan.</p>' + ttdCetak(ttdKepsek(), ttdOrang(hasRole('guru_bk') ? 'Guru BK,' : hasRole('wali_kelas') ? 'Wali Kelas,' : '', S.user.nama, S.user.nip), '') + '</div>', { judul: 'Rekap komunikasi orang tua', ket: 'A4 tegak' });
  }).catch(fail);
};
