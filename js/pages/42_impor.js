/* SIKOLAB BK v1.21 — js/pages/42_impor.js (dimuat setelah core.js dan shell.js; lihat urutan di core.js) */
'use strict';
// ════════════════════════════════════════════════════════════
// v1.17 — Impor data sekolah dari templat Excel (Administrasi → Impor Data)
// Templat .xlsx dibuat langsung di perangkat (tanpa pustaka luar): judul berwarna, kolom teks, daftar pilihan, petunjuk
// per kolom. Berkas yang diunggah (.xlsx atau .csv) dibaca di perangkat, diperiksa server (uji), baru diimpor.
// Pembaca .xlsx memakai DecompressionStream bawaan peramban (Chrome/Edge/Safari/Firefox versi 2023 ke atas).
// ════════════════════════════════════════════════════════════

// ── Zip sederhana (tanpa kompresi) & pembaca zip ──
const CRC_TABEL = (function () { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABEL[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipSimpan(files, mime) {
  const enc = new TextEncoder(), parts = [], central = [];
  let off = 0;
  files.forEach(function (f) {
    const nm = enc.encode(f.name), d = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(d);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(12, 0x21, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, d.length, true); lh.setUint32(22, d.length, true); lh.setUint16(26, nm.length, true);
    parts.push(new Uint8Array(lh.buffer), nm, d);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(14, 0x21, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, d.length, true); ch.setUint32(24, d.length, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    central.push(new Uint8Array(ch.buffer), nm);
    off += 30 + nm.length + d.length;
  });
  const cd = central.reduce(function (a, b) { return a + b.length; }, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cd, true); end.setUint32(16, off, true);
  return new Blob(parts.concat(central, [new Uint8Array(end.buffer)]), { type: mime || 'application/zip' });
}
function zipDaftar(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder();
  let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Berkas bukan .xlsx yang sah. Simpan ulang dari Excel/Google Sheets sebagai .xlsx.');
  const n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const out = {};
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metode = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const nama = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    const mulai = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true);
    out[nama] = { metode: metode, data: u8.subarray(mulai, mulai + csize) };
    p += 46 + nlen + elen + clen;
  }
  return out;
}
function zipAmbil(ent) {
  if (!ent) return Promise.resolve(null);
  if (ent.metode === 0) return Promise.resolve(ent.data);
  if (ent.metode !== 8) return Promise.reject(new Error('Format kompresi berkas tidak didukung.'));
  if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('Peramban ini belum dapat membaca .xlsx. Perbarui peramban, atau simpan setiap lembar sebagai .csv lalu unggah.'));
  const s = new Blob([ent.data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(s).arrayBuffer().then(function (b) { return new Uint8Array(b); });
}

// ── Penulis .xlsx ──
function xmlEsc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
function kolomHuruf(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
/**
 * sheets: [{ nama, kolom: [{ judul, lebar, teks, petunjuk, pilihan: ['L','P'] | rumus 'Kelas!$A$2:$A$500' }], baris: [[...]],
 *            petunjuk: true (lembar teks) , warna }]
 * Gaya: 1 judul kolom, 2 sel teks, 3 judul besar, 4 paragraf, 5 catatan, 6 subjudul, 7 judul tabel contoh, 8 sel contoh.
 */
function xlsxTulis(sheets) {
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const files = [];
  const head = '<' + '?xml version="1.0" encoding="UTF-8" standalone="yes"?' + '>\n'; // ditulis terpisah: "<" + "?" tidak boleh muncul utuh di JavaScript.html (templat Apps Script)
  files.push({ name: '[Content_Types].xml', data: head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>' });
  files.push({ name: '_rels/.rels', data: head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' });
  files.push({ name: 'xl/workbook.xml', data: head + '<workbook ' + NS + '><bookViews><workbookView activeTab="0"/></bookViews><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + xmlEsc(s.nama) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>' });
  files.push({ name: 'xl/_rels/workbook.xml.rels', data: head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' });
  files.push({ name: 'xl/styles.xml', data: head + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="6"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF0A2A66"/><name val="Calibri"/></font><font><i/><sz val="10"/><color rgb="FF64748B"/><name val="Calibri"/></font><font><b/><sz val="12"/><color rgb="FF0A2A66"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0D9488"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="9">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '<xf numFmtId="0" fontId="5" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' });
  sheets.forEach(function (s, si) {
    let x = head + '<worksheet ' + NS + '><sheetPr><tabColor rgb="' + (s.warna || 'FF0D9488') + '"/></sheetPr>';
    const sel = function (c, r, v, st) { return v === '' || v === null || v === undefined ? (st ? '<c r="' + kolomHuruf(c) + r + '" s="' + st + '"/>' : '') : '<c r="' + kolomHuruf(c) + r + '" t="inlineStr"' + (st ? ' s="' + st + '"' : '') + '><is><t xml:space="preserve">' + xmlEsc(v) + '</t></is></c>'; };
    if (s.petunjuk) {
      x += '<sheetViews><sheetView workbookViewId="0" showGridLines="0"' + (si === 0 ? ' tabSelected="1"' : '') + '/></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>' + (s.lebar || [100]).map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>';
      s.baris.forEach(function (b, i) {
        const r = i + 1;
        x += '<row r="' + r + '"' + (b.tinggi ? ' ht="' + b.tinggi + '" customHeight="1"' : '') + '>' + b.sel.map(function (v, c) { return sel(c, r, v, b.gaya); }).join('') + '</row>';
      });
      x += '</sheetData><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/></worksheet>';
    } else {
      const N = 1000;
      x += '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>';
      x += '<cols>' + s.kolom.map(function (k, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (k.lebar || 20) + '" customWidth="1"' + (k.teks !== false ? ' style="2"' : '') + '/>'; }).join('') + '</cols><sheetData>';
      x += '<row r="1" ht="32" customHeight="1">' + s.kolom.map(function (k, i) { return sel(i, 1, k.judul, 1); }).join('') + '</row>';
      (s.baris || []).forEach(function (b, i) { x += '<row r="' + (i + 2) + '">' + b.map(function (v, c) { return sel(c, i + 2, v, s.kolom[c] && s.kolom[c].teks !== false ? 2 : 0); }).join('') + '</row>'; });
      x += '</sheetData><autoFilter ref="A1:' + kolomHuruf(s.kolom.length - 1) + '1"/>';
      const dv = [];
      s.kolom.forEach(function (k, i) {
        const ref = kolomHuruf(i) + '2:' + kolomHuruf(i) + N;
        const pr = k.petunjuk ? ' showInputMessage="1" promptTitle="' + xmlEsc(k.judul.replace(/\s*\*$/, '').slice(0, 32)) + '" prompt="' + xmlEsc(k.petunjuk.slice(0, 250)) + '"' : '';
        if (k.pilihan) dv.push('<dataValidation type="list" allowBlank="1" showErrorMessage="0"' + pr + ' sqref="' + ref + '"><formula1>' + xmlEsc(Array.isArray(k.pilihan) ? '"' + k.pilihan.join(',') + '"' : k.pilihan) + '</formula1></dataValidation>');
        else if (pr) dv.push('<dataValidation allowBlank="1"' + pr + ' sqref="' + ref + '"/>');
      });
      if (dv.length) x += '<dataValidations count="' + dv.length + '">' + dv.join('') + '</dataValidations>';
      x += '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/></worksheet>';
    }
    files.push({ name: 'xl/worksheets/sheet' + (si + 1) + '.xml', data: x });
  });
  return zipSimpan(files, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

// ── Pembaca .xlsx / .csv → { namaLembar: [[sel, ...], ...] } ──
function xmlDok(teks) { return new DOMParser().parseFromString(teks, 'application/xml'); }
function tagSemua(el, nama) { return Array.prototype.slice.call(el.getElementsByTagNameNS('*', nama)); }
function xlsxBaca(buf) {
  const z = zipDaftar(buf), dec = new TextDecoder();
  const teks = function (n) { return zipAmbil(z[n]).then(function (u) { return u ? dec.decode(u) : ''; }); };
  return Promise.all([teks('xl/workbook.xml'), teks('xl/_rels/workbook.xml.rels'), teks('xl/sharedStrings.xml')]).then(function (t) {
    if (!t[0]) throw new Error('Berkas bukan .xlsx yang sah.');
    const rel = {};
    tagSemua(xmlDok(t[1]), 'Relationship').forEach(function (r) { rel[r.getAttribute('Id')] = r.getAttribute('Target'); });
    const ss = t[2] ? tagSemua(xmlDok(t[2]), 'si').map(function (si) { return tagSemua(si, 't').filter(function (x) { return x.parentNode.localName !== 'rPh'; }).map(function (x) { return x.textContent; }).join(''); }) : [];
    const daftar = tagSemua(xmlDok(t[0]), 'sheet').map(function (sh) {
      let rid = ''; for (let i = 0; i < sh.attributes.length; i++) if (/(^|:)id$/.test(sh.attributes[i].name) && sh.attributes[i].name !== 'sheetId') rid = sh.attributes[i].value;
      let tg = rel[rid] || ''; tg = tg.charAt(0) === '/' ? tg.slice(1) : 'xl/' + tg.replace(/^\.\//, '');
      return { nama: sh.getAttribute('name'), path: tg };
    });
    return Promise.all(daftar.map(function (d) { return teks(d.path); })).then(function (isi) {
      const out = {};
      daftar.forEach(function (d, i) {
        const rows = [];
        tagSemua(xmlDok(isi[i] || '<x/>'), 'row').forEach(function (row) {
          const r = (+row.getAttribute('r') || rows.length + 1) - 1, arr = [];
          let ci = 0;
          tagSemua(row, 'c').forEach(function (c) {
            const ref = c.getAttribute('r');
            if (ref) { const m = /^([A-Z]+)/.exec(ref); ci = 0; for (let k = 0; k < m[1].length; k++) ci = ci * 26 + m[1].charCodeAt(k) - 64; ci--; }
            const tipe = c.getAttribute('t'), v = tagSemua(c, 'v')[0];
            let val = '';
            if (tipe === 's') val = v ? ss[+v.textContent] || '' : '';
            else if (tipe === 'inlineStr') val = tagSemua(c, 't').map(function (x) { return x.textContent; }).join('');
            else if (tipe === 'b') val = v && v.textContent === '1' ? 'TRUE' : 'FALSE';
            else val = v ? v.textContent : '';
            arr[ci] = val; ci++;
          });
          rows[r] = arr;
        });
        out[d.nama] = rows;
      });
      return out;
    });
  });
}
function csvBaca(teks) {
  teks = teks.replace(/^﻿/, '');
  const awal = teks.split(/\r?\n/)[0] || '', pemisah = (awal.match(/;/g) || []).length > (awal.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < teks.length; i++) {
    const ch = teks[i];
    if (q) { if (ch === '"') { if (teks[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
    if (ch === '"') q = true; else if (ch === pemisah) { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; } else cur += ch;
  }
  if (cur || row.length) { row.push(cur.replace(/\r$/, '')); rows.push(row); }
  return rows;
}

// ── Templat ──
const IMPOR_NAMA = { pengguna: 'Pengguna', kelas: 'Kelas', mapel: 'Mapel', pengampu: 'Pengampu', murid: 'Murid', jadwal: 'Jadwal' };
function imporLembarKey(nama) {
  const k = String(nama || '').toLowerCase().replace(/[^a-z]/g, '');
  return { pengguna: 'pengguna', guru: 'pengguna', users: 'pengguna', akun: 'pengguna', kelas: 'kelas', rombel: 'kelas', mapel: 'mapel', matapelajaran: 'mapel', pengampu: 'pengampu', penugasan: 'pengampu', murid: 'murid', siswa: 'murid', peserta: 'murid', jadwal: 'jadwal', jadwalpelajaran: 'jadwal' }[k] || '';
}
function imporTebakCsv(head) {
  const h = head.map(function (x) { return String(x || '').toLowerCase().replace(/[^a-z0-9]/g, ''); });
  if (h.indexOf('nis') >= 0) return 'murid';
  if (h.indexOf('hari') >= 0) return 'jadwal';
  if (h.indexOf('peran') >= 0) return 'pengguna';
  if (h.some(function (x) { return /^emailguru/.test(x); }) && h.some(function (x) { return /^(mapel|matapelajaran)/.test(x); })) return 'pengampu';
  if (h.some(function (x) { return /^namakelas/.test(x); })) return 'kelas';
  if (h.some(function (x) { return /^(namamatapelajaran|matapelajaran|mapel)$/.test(x); })) return 'mapel';
  return '';
}
function templatImporBlob() {
  const hs = String(S.cfg && S.cfg.hariSekolah) === '6' ? 6 : 5;
  const hari = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].slice(0, hs);
  const peran = 'Guru Mapel, Wali Kelas, Guru BK, Waka, Kepala Sekolah, Admin';
  const kelas = (S.refs.kelas || []).map(function (k) { return [k.nama]; }), mapel = (S.refs.mapel || []).map(function (m) { return [m.nama]; });
  const ta = (S.cfg && S.cfg.tahunAjaran) || '';
  const P0 = function (sel, gaya, tinggi) { return { sel: sel, gaya: gaya, tinggi: tinggi }; };
  const petunjuk = [
    P0(['TEMPLAT IMPOR DATA SIKOLAB BK'], 3, 26),
    P0([(S.cfg && S.cfg.namaSekolah ? S.cfg.namaSekolah + ' · ' : '') + 'Tahun ajaran ' + ta + ' · dibuat ' + fTgl(S.today)], 5),
    P0(['']),
    P0(['CARA MENGISI'], 6, 20),
    P0(['1. Isi lembar sesuai kebutuhan. Lembar yang tidak dipakai biarkan kosong (cukup baris judul). Jangan mengubah atau menghapus baris judul.'], 4, 32),
    P0(['2. Urutan yang disarankan untuk sekolah baru: Pengguna → Kelas → Mapel → Pengampu → Murid → Jadwal. Semua lembar boleh diimpor sekaligus dalam satu berkas; aplikasi memprosesnya sesuai urutan itu.'], 4, 46),
    P0(['3. Kolom bertanda * wajib diisi. Arahkan kursor ke sel di bawah judul untuk melihat petunjuk kolom (Excel). Kolom L/P, Hari, Kelas, dan Mapel menyediakan daftar pilihan.'], 4, 46),
    P0(['4. Kolom NIS dan nomor WhatsApp sudah berformat teks agar angka 0 di depan tidak hilang. Bila menempel dari berkas lain, pilih Tempel → Nilai saja.'], 4, 32),
    P0(['5. Simpan sebagai .xlsx, lalu buka Administrasi → Impor Data → pilih berkas → Periksa data. Aplikasi menampilkan baris yang bermasalah sebelum apa pun disimpan.'], 4, 32),
    P0(['6. Aman diulang: data yang sama tidak digandakan. Pengguna dikenali dari email, kelas dari nama kelas, murid dari NIS. Baris yang sudah ada diperbarui; tidak ada data yang dihapus.'], 4, 32),
    P0(['7. Jadwal: setiap kelas yang muncul di lembar Jadwal diganti seluruhnya dengan isi lembar ini. Kelas yang tidak muncul tidak berubah. Pengampu yang belum ada ditambahkan otomatis dari jadwal.'], 4, 46),
    P0(['8. Pengguna baru mendapat PIN acak yang ditampilkan SEKALI setelah impor (dapat diunduh/dicetak). Setiap pengguna wajib mengganti PIN saat masuk pertama.'], 4, 32),
    P0(['']),
    P0(['ISI SETIAP LEMBAR'], 6, 20),
    P0(['Pengguna  — Email*, Nama lengkap*, Peran* (boleh lebih dari satu, pisahkan koma: ' + peran + '), NIP, No. WhatsApp.'], 4, 32),
    P0(['Kelas  — Nama kelas* (mis. VII-A), Email wali kelas, Email Guru BK pemegang kelas, Tahun ajaran (kosong = ' + ta + '). Kelas yang sudah ada di aplikasi sudah tercantum.'], 4, 32),
    P0(['Mapel  — Nama mata pelajaran*. Mata pelajaran yang sudah ada sudah tercantum; tambahkan yang belum ada (mis. Kokurikuler).'], 4, 32),
    P0(['Pengampu  — Email guru*, Mata pelajaran*, Kelas* (boleh beberapa, pisahkan koma: VII-A, VII-B). Guru harus berperan Guru Mapel.'], 4, 32),
    P0(['Murid  — NIS*, Nama murid*, Kelas*, L/P* (wajib untuk murid baru), Nama orang tua/wali, No. WhatsApp orang tua, Email orang tua, Email guru wali.'], 4, 32),
    P0(['Jadwal  — Hari* (' + hari.join('/') + '), Jam ke* (angka, atau rentang 3-4 untuk dua jam berurutan), Kelas*, Mata pelajaran*, Email guru*. Satu baris = satu mapel di satu kelas.'], 4, 46),
    P0(['']),
    P0(['CONTOH PENGISIAN (jangan ditulis di lembar ini; tulis di lembar masing-masing)'], 6, 20),
    P0(['Pengguna:  budi.santoso@sekolah.sch.id  |  Budi Santoso, S.Pd.  |  Guru Mapel, Wali Kelas  |  198001012005011001  |  081234567890'], 8),
    P0(['Kelas:  VII-A  |  budi.santoso@sekolah.sch.id  |  rina.bk@sekolah.sch.id  |  ' + ta], 8),
    P0(['Pengampu:  budi.santoso@sekolah.sch.id  |  IPS  |  VII-A, VII-B'], 8),
    P0(['Murid:  20261001  |  Ahmad Fauzi  |  VII-A  |  L  |  Bapak Hasan  |  081298765432  |  (kosong)  |  budi.santoso@sekolah.sch.id'], 8),
    P0(['Jadwal:  Senin  |  3-4  |  VII-A  |  IPS  |  budi.santoso@sekolah.sch.id'], 8),
    P0(['']),
    P0(['Data murid bersifat pribadi. Simpan berkas ini di tempat aman dan hapus salinan yang tidak diperlukan setelah impor.'], 5, 30)
  ];
  return xlsxTulis([
    // satu kolom lebar; tinggi baris mengikuti panjang kalimat (Excel tidak menyesuaikan sendiri baris berukuran tetap)
    { nama: 'Petunjuk', petunjuk: true, lebar: [125], warna: 'FF0A2A66', baris: petunjuk.map(function (b) { const n = String(b.sel[0] || '').length; return { sel: b.sel, gaya: b.gaya, tinggi: b.gaya === 3 ? 28 : b.gaya === 6 ? 22 : Math.max(18, Math.ceil(n / 118) * 15 + 4) }; }) },
    { nama: 'Pengguna', kolom: [
      { judul: 'Email *', lebar: 32, petunjuk: 'Email Google/sekolah untuk masuk aplikasi. Kunci pengenal: email yang sudah ada akan diperbarui.' },
      { judul: 'Nama lengkap *', lebar: 32, petunjuk: 'Nama dengan gelar, seperti tertulis di surat.' },
      { judul: 'Peran *', lebar: 30, petunjuk: 'Pisahkan koma bila lebih dari satu: ' + peran + '.' },
      { judul: 'NIP', lebar: 22, petunjuk: 'Opsional. Dipakai pada tanda tangan dokumen.' },
      { judul: 'No. WhatsApp', lebar: 18, petunjuk: 'Opsional, mis. 081234567890.' }] },
    { nama: 'Kelas', kolom: [
      { judul: 'Nama kelas *', lebar: 18, petunjuk: 'Mis. VII-A. Kunci pengenal: kelas yang sudah ada akan diperbarui.' },
      { judul: 'Email wali kelas', lebar: 32, petunjuk: 'Harus pengguna berperan Wali Kelas (boleh ditambahkan di lembar Pengguna pada berkas yang sama).' },
      { judul: 'Email Guru BK', lebar: 32, petunjuk: 'Opsional: Guru BK pemegang kelas ini.' },
      { judul: 'Tahun ajaran', lebar: 14, petunjuk: 'Format 2026/2027. Kosong = tahun ajaran aplikasi (kelas lama: tetap).' }], baris: kelas },
    { nama: 'Mapel', kolom: [{ judul: 'Nama mata pelajaran *', lebar: 36, petunjuk: 'Mis. Ilmu Pengetahuan Sosial, Kokurikuler.' }], baris: mapel },
    { nama: 'Pengampu', kolom: [
      { judul: 'Email guru *', lebar: 32, petunjuk: 'Pengguna berperan Guru Mapel.' },
      { judul: 'Mata pelajaran *', lebar: 30, pilihan: 'Mapel!$A$2:$A$300', petunjuk: 'Pilih dari daftar (lembar Mapel).' },
      { judul: 'Kelas *', lebar: 30, pilihan: 'Kelas!$A$2:$A$300', petunjuk: 'Satu kelas, atau beberapa dipisah koma: VII-A, VII-B.' }] },
    { nama: 'Murid', kolom: [
      { judul: 'NIS *', lebar: 14, petunjuk: 'Kunci pengenal murid (huruf/angka 3–20). Murid dengan NIS yang sudah ada akan diperbarui.' },
      { judul: 'Nama murid *', lebar: 32 },
      { judul: 'Kelas *', lebar: 12, pilihan: 'Kelas!$A$2:$A$300', petunjuk: 'Pilih dari daftar (lembar Kelas).' },
      { judul: 'L/P *', lebar: 7, pilihan: ['L', 'P'], petunjuk: 'L = laki-laki, P = perempuan. Wajib untuk murid baru.' },
      { judul: 'Nama orang tua/wali', lebar: 28 },
      { judul: 'No. WhatsApp orang tua', lebar: 22, petunjuk: 'Mis. 081234567890. Dipakai tombol Hubungi Orang Tua.' },
      { judul: 'Email orang tua', lebar: 28 },
      { judul: 'Email guru wali', lebar: 30, petunjuk: 'Opsional: guru pendamping murid sampai lulus.' }] },
    { nama: 'Jadwal', kolom: [
      { judul: 'Hari *', lebar: 11, pilihan: hari },
      { judul: 'Jam ke *', lebar: 9, petunjuk: 'Angka (3) atau rentang jam berurutan (3-4).' },
      { judul: 'Kelas *', lebar: 12, pilihan: 'Kelas!$A$2:$A$300' },
      { judul: 'Mata pelajaran *', lebar: 30, pilihan: 'Mapel!$A$2:$A$300' },
      { judul: 'Email guru *', lebar: 32, petunjuk: 'Guru pengampu pada sesi ini (Guru Mapel).' }] }
  ]);
}

// Judul kolom yang dikenali per lembar (cermin IMPOR_KOLOM di 22_Admin.gs; n = nama tampil, w = wajib, a = ejaan yang diterima, sudah dinormalkan).
const IMPOR_JUDUL = {
  pengguna: [{ n: 'Email', w: 1, a: ['email', 'emailgoogle', 'emailguru', 'emailakun'] }, { n: 'Nama lengkap', w: 1, a: ['namalengkap', 'nama', 'namaguru'] }, { n: 'Peran', w: 1, a: ['peran', 'role', 'jabatan'] }, { n: 'NIP', a: ['nip'] }, { n: 'No. WhatsApp', a: ['nowhatsapp', 'nowa', 'whatsapp', 'nohp', 'hp'] }],
  kelas: [{ n: 'Nama kelas', w: 1, a: ['namakelas', 'kelas', 'nama'] }, { n: 'Email wali kelas', a: ['emailwalikelas', 'walikelas', 'wali'] }, { n: 'Email Guru BK', a: ['emailgurubk', 'gurubk', 'bk'] }, { n: 'Tahun ajaran', a: ['tahunajaran', 'ta'] }],
  mapel: [{ n: 'Nama mata pelajaran', w: 1, a: ['namamatapelajaran', 'matapelajaran', 'mapel', 'nama'] }],
  pengampu: [{ n: 'Email guru', w: 1, a: ['emailguru', 'guru', 'email'] }, { n: 'Mata pelajaran', w: 1, a: ['matapelajaran', 'mapel'] }, { n: 'Kelas', w: 1, a: ['kelas', 'namakelas'] }],
  murid: [{ n: 'NIS', w: 1, a: ['nis', 'nisn'] }, { n: 'Nama murid', w: 1, a: ['namamurid', 'nama'] }, { n: 'Kelas', w: 1, a: ['kelas', 'namakelas'] }, { n: 'L/P', a: ['lp', 'jk', 'jeniskelamin'] }, { n: 'Nama orang tua/wali', a: ['namaorangtuawali', 'namaorangtua', 'namaortu', 'ortu'] }, { n: 'No. WhatsApp orang tua', a: ['nowhatsapporangtua', 'nowaortu', 'nowhatsapportu', 'nohporangtua', 'nohp', 'hp', 'wa'] }, { n: 'Email orang tua', a: ['emailorangtua', 'emailortu'] }, { n: 'Email guru wali', a: ['emailguruwali', 'guruwali'] }],
  jadwal: [{ n: 'Hari', w: 1, a: ['hari'] }, { n: 'Jam ke', w: 1, a: ['jamke', 'jam', 'jampelajaran'] }, { n: 'Kelas', w: 1, a: ['kelas', 'namakelas'] }, { n: 'Mata pelajaran', w: 1, a: ['matapelajaran', 'mapel'] }, { n: 'Email guru', w: 1, a: ['emailguru', 'guru'] }]
};
// ── Halaman Administrasi → Impor Data ──
function adImpor() {
  P.imp = P.imp || {};
  $('#ad-body').innerHTML = '<div class="grid g-2 imp-grid">' +
    '<div class="card pad"><div class="imp-step"><span class="step-n">1</span><div><h3>Unduh templat Excel</h3><p class="xs muted mt-8">Satu berkas berisi lembar <b>Pengguna, Kelas, Mapel, Pengampu, Murid, Jadwal</b> dan <b>Petunjuk</b>. Judul berwarna, kolom teks (0 di depan nomor tidak hilang), daftar pilihan, dan petunjuk setiap kolom. Kelas dan mata pelajaran yang sudah ada ikut tercantum.</p></div></div>' +
      '<button class="btn primary block mt-16" data-act="imp-templat"><i class="bi bi-file-earmark-excel"></i> Unduh templat (.xlsx)</button>' +
      '<p class="xs muted mt-12">Dapat diisi di Microsoft Excel, Google Sheets (File → Download → .xlsx), atau WPS. Untuk sekolah baru, isi berurutan: Pengguna → Kelas → Mapel → Pengampu → Murid → Jadwal (boleh sekaligus dalam satu berkas).</p></div>' +
    '<div class="card pad"><div class="imp-step"><span class="step-n">2</span><div><h3>Unggah dan periksa</h3><p class="xs muted mt-8">Pilih berkas .xlsx yang sudah diisi (atau .csv satu lembar). Aplikasi memeriksa setiap baris dulu; belum ada yang disimpan sampai Anda menekan <b>Impor sekarang</b>.</p></div></div>' +
      '<label class="imp-drop mt-16" id="imp-drop"><input type="file" id="imp-file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" hidden><i class="bi bi-upload"></i><b id="imp-nama">Pilih berkas…</b><span class="xs muted">.xlsx atau .csv · maksimal 4.000 baris</span></label>' +
      '<div id="imp-lembar" class="mt-12"></div></div></div>' +
    '<div id="imp-hasil" class="mt-16"></div>';
  const inp = $('#imp-file');
  inp.addEventListener('change', function () { if (inp.files && inp.files[0]) imporBacaFile(inp.files[0]); });
  const drop = $('#imp-drop');
  ['dragover', 'dragenter'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('on'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('on'); }); });
  drop.addEventListener('drop', function (e) { const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) imporBacaFile(f); });
  return Promise.resolve();
}
ACT['imp-templat'] = function () {
  try { downloadBlob(templatImporBlob(), 'Templat-Impor-SIKOLAB-BK.xlsx'); toast('Templat diunduh. Buka dengan Excel atau Google Sheets.'); } catch (e) { fail(e); }
};
function imporBacaFile(f) {
  P.imp = { file: f.name };
  $('#imp-nama').textContent = f.name;
  $('#imp-hasil').innerHTML = '';
  $('#imp-lembar').innerHTML = '<div class="xs muted"><span class="spin"></span> Membaca berkas…</div>';
  if (f.size > 8 * 1024 * 1024) { $('#imp-lembar').innerHTML = errBox(new Error('Berkas terlalu besar (maksimal 8 MB).')); return; }
  f.arrayBuffer().then(function (buf) {
    if (/\.csv$/i.test(f.name)) { const rows = csvBaca(new TextDecoder().decode(buf)); const k = imporTebakCsv(rows[0] || []); const o = {}; o[k ? IMPOR_NAMA[k] : f.name] = rows; return o; }
    return xlsxBaca(buf);
  }).then(function (wb) {
    const data = {}, ringkas = [], info = [];
    let fatal = false;
    Object.keys(wb).forEach(function (nama) {
      const key = imporLembarKey(nama);
      if (!key) return;
      const rows = wb[nama] || [];
      const norm = function (v) { return String(v || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
      // Baris judul = baris (dalam 12 baris pertama) yang paling banyak cocok dengan nama kolom lembar itu; judul besar/baris kosong di atasnya dilewati.
      let hi = -1, skor = 0;
      for (let i = 0; i < Math.min(rows.length, 12); i++) {
        const sk = (rows[i] || []).filter(function (v) { return IMPOR_JUDUL[key].some(function (c) { return c.a.indexOf(norm(v)) >= 0 && norm(v); }); }).length;
        if (sk > skor) { skor = sk; hi = i; }
      }
      if (hi < 0) { for (let i = 0; i < rows.length; i++) if (rows[i] && rows[i].some(function (v) { return String(v || '').trim(); })) { hi = i; break; } }
      if (hi < 0) return;
      const head = rows[hi].map(norm);
      const dikenali = IMPOR_JUDUL[key].filter(function (c) { return head.some(function (h) { return c.a.indexOf(h) >= 0 && h; }); });
      const hilang = IMPOR_JUDUL[key].filter(function (c) { return c.w && dikenali.indexOf(c) < 0; });
      const asing = (rows[hi] || []).filter(function (v) { const h = norm(v); return h && !IMPOR_JUDUL[key].some(function (c) { return c.a.indexOf(h) >= 0; }); });
      const isi = [];
      for (let i = hi + 1; i < rows.length; i++) {
        const r = rows[i]; if (!r || !r.some(function (v) { return String(v || '').trim(); })) continue;
        const o = { _baris: i + 1 };
        head.forEach(function (h, c) { if (h) o[h] = String(r[c] === undefined ? '' : r[c]).trim(); });
        isi.push(o);
      }
      if (!isi.length) return;
      data[key] = (data[key] || []).concat(isi);
      if (hilang.length) fatal = true;
      info.push('<div class="imp-info' + (hilang.length ? ' bad' : '') + '"><b>' + IMPOR_NAMA[key] + '</b> · ' + isi.length + ' baris · judul dibaca di baris ' + (hi + 1) +
        '<div class="xs">Kolom dikenali: ' + (dikenali.map(function (c) { return esc(c.n); }).join(', ') || '—') + '</div>' +
        (hilang.length ? '<div class="xs" style="color:var(--rose)"><b>Kolom wajib tidak ditemukan:</b> ' + hilang.map(function (c) { return esc(c.n); }).join(', ') + '. Periksa penulisan judul kolom (jangan diubah) atau pakai templat terbaru.</div>' : '') +
        (asing.length ? '<div class="xs muted">Diabaikan (bukan kolom SIKOLAB): ' + asing.map(esc).join(', ') + '</div>' : '') +
        '<details class="xs mt-8"><summary>Lihat 3 baris pertama seperti yang terbaca</summary><div class="tbl-wrap"><table class="tbl"><thead><tr>' + dikenali.map(function (c) { return '<th>' + esc(c.n) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        isi.slice(0, 3).map(function (o) { return '<tr>' + dikenali.map(function (c) { const v = c.a.map(function (h) { return o[h]; }).filter(Boolean)[0] || ''; return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div></details></div>');
    });
    Object.keys(IMPOR_NAMA).forEach(function (k) { if (data[k]) ringkas.push('<span class="chip blue">' + IMPOR_NAMA[k] + ' · ' + data[k].length + ' baris</span>'); });
    if (!ringkas.length) throw new Error('Tidak ada data yang dikenali. Pastikan memakai templat SIKOLAB BK dan mengisi di bawah baris judul (nama lembar: Pengguna, Kelas, Mapel, Pengampu, Murid, Jadwal).');
    P.imp.data = data;
    $('#imp-lembar').innerHTML = '<div class="row wrap" style="gap:6px">' + ringkas.join('') + '</div><div class="mt-12">' + info.join('') + '</div>' +
      (fatal ? '<div class="note rose mt-12"><i class="bi bi-exclamation-triangle"></i><div>Ada lembar yang kolom wajibnya tidak terbaca, jadi belum dapat diperiksa. Perbaiki judul kolomnya di Excel, lalu pilih berkas lagi.</div></div>'
        : '<button class="btn dark block mt-12" data-act="imp-periksa"><i class="bi bi-search"></i> Periksa data</button>');
  }).catch(function (e) { $('#imp-lembar').innerHTML = errBox(e); });
}
ACT['imp-periksa'] = function (el) {
  if (!P.imp || !P.imp.data) return;
  run(el, api('impor.data', { data: P.imp.data, uji: true })).then(function (r) { P.imp.uji = r; imporHasilHtml(r); }).catch(fail);
};
ACT['imp-jalan'] = function (el) {
  if (!P.imp || !P.imp.data) return;
  confirmDlg('Impor data sekarang? Baris yang bermasalah dilewati. Data yang sudah ada diperbarui, tidak ada yang dihapus' + (P.imp.data.jadwal ? '; jadwal kelas yang ada di berkas diganti.' : '.'), 'Impor sekarang').then(function (ok) {
    if (!ok) return;
    run(el, api('impor.data', { data: P.imp.data, uji: false })).then(function (r) {
      P.imp.selesai = r; imporHasilHtml(r);
      isiHtml('#imp-lembar', '<div class="note info"><i class="bi bi-check2-circle"></i><div>Berkas ini sudah diimpor. Untuk impor berikutnya, pilih berkas lain di atas.</div></div>');
      toast('Impor selesai.');
      // daftar kelas/mapel/pengguna di perangkat ikut diperbarui (formulir lain langsung memakai data baru)
      api('boot', {}, true).then(function (b) { if (b && b.refs) { S.refs = b.refs; S.kelasWali = b.kelasWali || S.kelasWali; } }).catch(function () { });
      apiC('admin.meta', undefined, true).then(function (m) { if (P.ad) P.ad.meta = m; }).catch(function () { });
    }).catch(fail);
  });
};
const IMPOR_LABEL = { pengguna: 'Pengguna', kelas: 'Kelas', mapel: 'Mata pelajaran', pengampu: 'Pengampu', murid: 'Murid', jadwal: 'Jadwal' };
function imporHasilHtml(r) {
  const R = r.ringkas, uji = r.uji;
  const sel = function (v, warna) { return v ? '<b' + (warna ? ' style="color:var(--' + warna + ')"' : '') + '>' + v + '</b>' : '<span class="muted">0</span>'; };
  const gagalPer = {}; r.gagal.forEach(function (g) { gagalPer[g.lembar] = (gagalPer[g.lembar] || 0) + 1; });
  const namaLembar = { pengguna: 'Pengguna', kelas: 'Kelas', mapel: 'Mata Pelajaran', pengampu: 'Pengampu', murid: 'Murid', jadwal: 'Jadwal' };
  let akan = 0;
  let h = '<div class="card"><div class="card-head"><div><h3>' + (uji ? '3. Hasil pemeriksaan' : 'Impor selesai') + '</h3><div class="xs muted">' + esc(P.imp.file || '') + (uji ? ' · belum ada yang disimpan' : ' · tersimpan') + '</div></div></div>' +
    '<div class="tbl-wrap"><table class="tbl imp-tbl"><thead><tr><th>Lembar</th><th>' + (uji ? 'Akan ditambah' : 'Ditambah') + '</th><th>' + (uji ? 'Akan diperbarui' : 'Diperbarui') + '</th><th>Sudah sama</th><th>Bermasalah</th></tr></thead><tbody>' +
    Object.keys(IMPOR_LABEL).filter(function (k) { return P.imp.data[k]; }).map(function (k) {
      const x = R[k] || {};
      if (k === 'jadwal') { akan += x.sesi; return '<tr><td class="fw6">Jadwal</td><td colspan="3">' + sel(x.sesi, 'teal') + ' sesi untuk ' + x.kelas + ' kelas' + (x.kelas ? ' <span class="xs muted">(jadwal kelas itu ' + (uji ? 'akan diganti' : 'diganti') + ')</span>' : '') + '</td><td>' + sel(gagalPer.Jadwal, 'rose') + '</td></tr>'; }
      akan += (x.tambah || 0) + (x.ubah || 0);
      return '<tr><td class="fw6">' + IMPOR_LABEL[k] + '</td><td>' + sel(x.tambah, 'teal') + (k === 'pengampu' && R.pengampu.dariJadwal ? ' <span class="xs muted">+ ' + R.pengampu.dariJadwal + ' dari jadwal</span>' : '') + '</td><td>' + (x.ubah === undefined ? '<span class="muted">—</span>' : sel(x.ubah, 'indigo')) + '</td><td>' + sel(x.sama) + '</td><td>' + sel(gagalPer[namaLembar[k]], 'rose') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  if (r.totalGagal) {
    h += '<div class="card-body"><div class="note rose"><i class="bi bi-exclamation-triangle"></i><div><b>' + r.totalGagal + ' baris bermasalah</b> ' + (uji ? 'akan dilewati' : 'dilewati') + '. Perbaiki di Excel lalu unggah ulang; data yang sudah masuk tidak akan digandakan.</div></div>' +
      '<div class="tbl-wrap mt-12" style="max-height:340px;overflow:auto"><table class="tbl"><thead><tr><th style="width:130px">Lembar</th><th style="width:70px">Baris</th><th>Masalah</th></tr></thead><tbody>' + r.gagal.map(function (g) { return '<tr><td>' + esc(g.lembar) + '</td><td>' + esc(g.baris) + '</td><td>' + esc(g.pesan) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      (r.totalGagal > r.gagal.length ? '<div class="xs muted mt-8">Ditampilkan ' + r.gagal.length + ' dari ' + r.totalGagal + ' masalah.</div>' : '') + '</div>';
  }
  if (r.peringatan && r.peringatan.length) h += '<div class="card-body"><div class="note"><i class="bi bi-info-circle"></i><div><b>Perlu dicek (tidak menghalangi impor):</b><ul class="xs" style="margin:6px 0 0 16px;padding:0">' + r.peringatan.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div></div>';
  if (uji) {
    h += '<div class="card-body row between wrap" style="gap:10px"><span class="xs muted">' + (akan ? akan + ' baris siap diimpor.' : 'Tidak ada data baru atau perubahan untuk diimpor.') + '</span><button class="btn primary" data-act="imp-jalan"' + (akan ? '' : ' disabled') + '><i class="bi bi-cloud-arrow-up"></i> Impor sekarang</button></div>';
  } else if (r.akunBaru && r.akunBaru.length) {
    P.imp.akun = r.akunBaru;
    h += '<div class="card-body"><div class="note info"><i class="bi bi-key"></i><div><b>' + r.akunBaru.length + ' akun baru dibuat.</b> PIN hanya ditampilkan sekali ini. Unduh atau cetak sekarang, bagikan ke masing-masing guru, lalu hapus berkasnya. Setiap guru wajib mengganti PIN saat masuk pertama.</div></div>' +
      '<div class="row wrap mt-12" style="gap:8px"><button class="btn" data-act="imp-akun-csv"><i class="bi bi-filetype-csv"></i> Unduh daftar akun</button><button class="btn primary" data-act="imp-akun-cetak"><i class="bi bi-printer"></i> Cetak kartu akun</button></div>' +
      '<div class="tbl-wrap mt-12"><table class="tbl"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>PIN</th></tr></thead><tbody>' + r.akunBaru.map(function (a) { return '<tr><td>' + esc(a.nama) + '</td><td class="xs">' + esc(a.email) + '</td><td class="xs">' + esc(a.peran) + '</td><td class="mono fw6">' + esc(a.pin) + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
  }
  $('#imp-hasil').innerHTML = h + '</div>';
  $('#imp-hasil').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
ACT['imp-akun-csv'] = function () {
  const a = (P.imp && P.imp.akun) || []; if (!a.length) return;
  const rows = [['Nama', 'Email', 'Peran', 'PIN awal', 'Alamat aplikasi']].concat(a.map(function (x) { return [x.nama, x.email, x.peran, x.pin, urlAplikasi() || '']; }));
  downloadBlob(new Blob(['﻿' + rows.map(function (x) { return x.map(csvCell).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'akun_baru_sikolab_bk.csv');
  toast('Daftar akun diunduh. Hapus berkas ini setelah dibagikan.', 'warn');
};
ACT['imp-akun-cetak'] = function () {
  const a = (P.imp && P.imp.akun) || []; if (!a.length) return;
  const url = urlAplikasi();
  cetakHtml('<div class="pr-doc"><div class="akun-grid">' + a.map(function (x) {
    return '<div class="akun-kartu"><div class="akun-h">SIKOLAB BK · ' + esc(S.cfg.namaSekolah || '') + '</div><div class="akun-n">' + esc(x.nama) + '</div><div class="akun-p">' + esc(x.peran) + '</div>' +
      '<table><tr><td>Email</td><td><b>' + esc(x.email) + '</b></td></tr><tr><td>PIN awal</td><td><b class="akun-pin">' + esc(x.pin) + '</b></td></tr>' + (url ? '<tr><td>Alamat</td><td>' + esc(url) + '</td></tr>' : '') + '</table>' +
      '<div class="akun-k">Ganti PIN saat masuk pertama. Jangan bagikan PIN kepada siapa pun.</div></div>';
  }).join('') + '</div></div>', { judul: 'Kartu akun ' + a.length + ' pengguna', ket: 'A4 tegak · gunting per kartu' });
};
