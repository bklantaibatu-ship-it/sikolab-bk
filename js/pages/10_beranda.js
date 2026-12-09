/* SIKOLAB BK v1.19 — js/pages/10_beranda.js (dimuat setelah core.js dan shell.js; lihat urutan di core.js) */
'use strict';
// ════════════════════════════════════════════════════════════
// Beranda (dashboard) — insight bergaya AI, deteksi dini, distribusi
// ════════════════════════════════════════════════════════════
function sapaan() { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
function tglPanjang(s) { const d = new Date(+s.substr(0, 4), +s.substr(5, 2) - 1, +s.substr(8, 2)); return HRI[d.getDay()] + ', ' + d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear(); }
const ROLE_DESC = {
  guru_bk: 'Layani semua murid: tinjau laporan guru, tanggapi rujukan, pantau pola kehadiran, dan catat layanan BK hari ini.',
  wali_kelas: 'Ringkasan kelas perwalian. Buka Kelas Saya untuk melihat kondisi setiap murid.',
  guru_mapel: 'Catat kehadiran kelas yang Anda ampu dan laporkan kejadian dengan cepat.',
  waka: 'Kasus yang dieskalasikan ke kesiswaan beserta tindak lanjut Anda.',
  kepsek: 'Gambaran menyeluruh kehadiran dan penanganan kasus (data agregat, tanpa nama murid).',
  admin: 'Kelola pengguna, data master, dan pengaturan sistem.'
};

function homeType() { return ['guru_bk', 'kepsek', 'waka', 'wali_kelas', 'guru_mapel', 'admin'].filter(hasRole)[0]; }

PAGES.beranda = function (_, tok) {
  const pre = S.pre && S.pre.beranda, basi = !!(S.pre && S.pre.basi); S.pre = null;
  if (pre) { ccSeed('dashboard.get', undefined, pre); if (basi) { const e = CC[ccKey('dashboard.get', undefined)]; if (e) e.t = 0; } }
  return (pre ? Promise.resolve(pre) : apiC('dashboard.get')).then(function (d) {
    if (stale(tok)) return;
    P.home = d;
    // v1.14: angka dari hitungan terakhir ditampilkan dulu, lalu diperbarui diam-diam (digambar ulang bila berubah)
    if (basi) setTimeout(function () { if (!stale(tok)) apiC('dashboard.get').catch(function () { }); }, 300);
    const first = S.user.nama.replace(/,.*$/, '').split(' ').slice(0, 2).join(' ');
    const lapor = hasAny(['guru_mapel', 'wali_kelas', 'guru_bk']);
    const acts = (hasRole('guru_mapel') ? '<button class="btn" data-act="nav" data-page="absensi"><i class="bi bi-person-check"></i> Presensi Kelas</button>' : '') +
      (lapor ? '<button class="btn primary" data-act="nav" data-page="lapor"><i class="bi bi-plus-circle"></i> Lapor Kejadian</button>' : '');
    const nk = d.kpis.length;
    let h = pageHead(tglPanjang(d.tanggal), sapaan() + ', ' + first, ROLE_DESC[d.tipe] || '', acts) + bannerVersi() + pemanasHtml(d) + ringkasHtml(d.ringkas);
    h += '<div class="grid g-kpi ' + (nk >= 6 ? 'k6' : nk === 5 ? 'k5' : 'k4') + '">' + d.kpis.map(function (k) {
      const isi = k.key === 'isi';
      if (isi && d.isi) k = isiKpi(k, d);
      return '<button class="kpi ' + esc(k.color) + '" data-act="' + (isi ? 'isi-buka' : 'kpi') + '" data-go="' + esc(k.go) + '" data-filter="' + esc(k.filter) + '"><span class="k-ic"><i class="bi ' + esc(k.icon) + '"></i></span><div class="k-lb">' + esc(k.label) + '</div><div><div class="k-v">' + esc(k.value) + '</div><div class="k-s">' + (isi ? kpiPanah(k.sub) : esc(k.sub)) + '</div></div></button>';
    }).join('') + '</div>';

    if (d.kelasHariIni && d.kelasHariIni.length) {
      const adaJdw = d.kelasHariIni.some(function (k) { return k.jadwal; });
      P.jhIdx = {};
      h += '<div class="card mt-16"><div class="card-head"><h3>' + (adaJdw ? 'Jadwal Anda hari ini' : 'Kelas yang Anda ampu') + '</h3><span class="xs muted">Ketuk untuk mulai absensi</span></div><div class="card-body"><div class="grid g-3">' + d.kelasHariIni.map(function (k, i) {
        P.jhIdx[i] = k;
        const chip = k.sudah ? '<span class="chip st-Dipantau"><i class="bi bi-check2"></i> Tercatat</span>' : k.tiada ? '<span class="chip neutral">Tidak ada pelajaran</span>' : '<span class="chip st-Baru">Belum</span>';
        const aksi = k.jadwal && !k.sudah ? (k.tiada ? '<div class="jh-aksi"><span class="xs muted">' + esc(k.tiada) + '</span><button class="link-btn" data-act="jh-batal" data-i="' + i + '">Batalkan</button></div>' : '<div class="jh-aksi"><button class="link-btn" data-act="jh-tiada" data-i="' + i + '"><i class="bi bi-calendar-x"></i> Tidak ada pelajaran?</button></div>') : '';
        return '<div class="card jh-kls' + (k.tiada && !k.sudah ? ' jh-tiada' : '') + '"><button class="jh-main" data-act="absen-go" data-k="' + esc(k.id_kelas) + '" data-m="' + esc(k.id_mapel) + '" data-j="' + esc(k.jam || '') + '"><div class="row between"><b class="fw7" style="font-family:var(--font-h)">' + esc(k.kelas) + '</b>' + chip + '</div><div class="xs muted mt-8">' + esc(k.mapel) + (k.jam ? ' · Jam ' + esc(k.jam) : '') + '</div></button>' + aksi + '</div>';
      }).join('') + '</div></div></div>';
    }

    if (d.harian && d.harian.length) {
      const hs = d.harian.filter(function (x) { return x.tercatat; }).length;
      const hk = d.hadirSekolah;
      h += '<div class="card mt-16"><div class="card-head har-head"><div class="grow"><h3><i class="bi bi-calendar-check" style="color:var(--teal)"></i> Absensi Harian Hari Ini</h3><div class="xs muted">' + hs + ' dari ' + d.harian.length + ' kelas sudah dicatat</div></div>' +
        (hk ? '<div class="har-pct"><div class="har-pct-v">' + esc(String(hk.persen).replace('.', ',')) + '%</div><div class="xs muted">kehadiran sekolah' + (hk.tidakMasuk || hk.terlambat ? ' · ' + [hk.tidakMasuk ? hk.tidakMasuk + ' tidak masuk' : '', hk.terlambat ? hk.terlambat + ' terlambat' : ''].filter(Boolean).join(' · ') : '') + '</div></div>' : '') +
        '<button class="btn sm ghost" data-act="ke-harian">Buka <i class="bi bi-arrow-right"></i></button></div><div class="card-body"><div class="grid g-3">' + d.harian.slice(0, 12).map(function (k) {
        return '<button class="card pad har-kls" data-act="ke-harian"><div class="row between"><b class="fw7" style="font-family:var(--font-h)">' + esc(k.nama) + '</b>' + (k.tercatat ? '<span class="chip st-Dipantau"><i class="bi bi-check2"></i> Tercatat</span>' : k.sementara ? '<span class="chip st-Baru" title="Dicatat guru jam pertama; perlu dikonfirmasi wali kelas">Sementara</span>' : (k.qr ? '<span class="chip blue">Sebagian</span>' : '<span class="chip st-Baru">Belum</span>')) + '</div><div class="xs muted mt-8">' + (k.tercatat ? 'Hadir ' + k.hadir + '/' + k.jumlah + (k.S ? ' · S ' + k.S : '') + (k.I ? ' · I ' + k.I : '') + (k.A ? ' · <b style="color:var(--rose)">A ' + k.A + '</b>' : '') : (k.qr ? '<i class="bi bi-qr-code-scan"></i> ' + k.qr + '/' + k.jumlah + ' sudah memindai · lengkapi' : k.jumlah + ' murid')) + '</div></button>';
      }).join('') + '</div></div></div>';
    }
    if (d.tipe !== 'admin') h += arahanBerandaHtml();
    const KIRI = '<div class="grid g-2 mt-16"><div class="col gap-16">', KANAN = '</div><div class="col gap-16">';
    h += KIRI;
    if (d.tipe === 'guru_bk') h += tugasBKHtml();
    if (d.perluDicek && (d.tipe === 'guru_bk' || d.tipe === 'wali_kelas' || d.tipe === 'waka')) h += perluDicekHtml(d.perluDicek, d.perluDicekN);
    else if (d.tipe === 'guru_bk' || d.tipe === 'wali_kelas') {
      h += '<div class="card"><div class="card-head"><div><h3><i class="bi bi-radar" style="color:var(--rose)"></i> Deteksi Dini Pola Kehadiran</h3><div class="xs muted">30 hari terakhir · ' + d.polaTotal + ' murid ditandai' + (d.polaKritis ? ' · ' + d.polaKritis + ' kritis' : '') + '</div></div></div><div style="margin-top:8px">' +
        (d.pola.length ? d.pola.map(function (x) {
          return '<div class="pola-item"><div class="row between wrap"><div class="row"><div class="avatar" style="width:34px;height:34px;font-size:11px;background:' + (x.level === 'kritis' ? 'var(--rose)' : x.level === 'perhatian' ? 'var(--amber)' : 'var(--teal)') + '">' + esc(initials(x.nama)) + '</div><div><div class="fw7" style="font-family:var(--font-h)">' + esc(x.nama) + '</div><div class="xs muted">' + esc(x.kelas) + ' · NIS ' + esc(x.nis) + '</div></div></div>' + chipLevel(x.level) + '</div>' +
            '<div class="muted-2">' + esc(x.deskripsi) + '</div>' + (polaTanda(x) ? '<div class="row wrap" style="gap:6px">' + polaTanda(x) + '</div>' : '') + '<div class="row wrap"><button class="btn sm" data-act="open-murid" data-id="' + esc(x.id_murid) + '"><i class="bi bi-activity"></i> Garis waktu</button><button class="btn sm dark" data-act="pola-rujuk" data-id="' + esc(x.id_murid) + '"><i class="bi bi-send"></i> Buat rujukan</button>' + polaTombol(x) + '</div></div>';
        }).join('') : empty('bi-shield-check', 'Tidak ada pola yang mengkhawatirkan', 'Sistem memeriksa pola alpa berulang, bolos di tengah hari, dan keterlambatan.')) + '</div></div>';
      P.polaIdx = {}; d.pola.forEach(function (x) { P.polaIdx[x.id_murid] = x; });
    }
    if (d.rujukanTerkini && d.rujukanTerkini.length) {
      h += '<div class="card"><div class="card-head"><h3>Kasus terbaru</h3><button class="btn sm ghost" data-act="nav" data-page="kasus">Lihat semua <i class="bi bi-arrow-right"></i></button></div><div class="cases" style="margin-top:8px">' + d.rujukanTerkini.map(caseRow).join('') + '</div></div>';
    }
    if (d.tipe === 'admin') {
      if (S.saranTA && S.saranTA.perlu) h += '<div class="card pad" style="border-color:var(--amber)"><div class="row"><span class="step-n"><i class="bi bi-calendar-event"></i></span><div class="grow"><h3>Saatnya pergantian tahun ajaran?</h3><div class="xs muted">Kalender: ' + esc(S.saranTA.tahun_ajaran) + ' ' + esc(S.saranTA.semester) + ' · aplikasi: ' + esc(S.saranTA.sekarang) + '</div></div></div><button class="btn dark block mt-12" data-act="ke-tahun"><i class="bi bi-archive"></i> Arsip, kenaikan kelas & tahun ajaran baru</button></div>';
      h += '<div class="card pad"><h3>Mulai dari sini</h3><p class="muted mt-8" style="margin-top:4px">Lengkapi data master agar guru dapat bekerja: kelas, murid, mata pelajaran, lalu penugasan pengampu.</p><div class="row wrap mt-16"><button class="btn dark" data-act="nav" data-page="admin"><i class="bi bi-gear"></i> Buka Administrasi</button><button class="btn" data-act="nav" data-page="laporan"><i class="bi bi-bar-chart"></i> Laporan & Rekap</button></div></div>';
    }
    if (d.tipe === 'kepsek') {
      h += '<div class="card pad"><h3>Laporan resmi</h3><p class="muted mt-8" style="margin-top:4px">Unduh rekap kehadiran dan kasus per periode dalam bentuk PDF untuk rapat dan pelaporan.</p><div class="row wrap mt-16"><button class="btn dark" data-act="nav" data-page="laporan"><i class="bi bi-file-earmark-pdf"></i> Laporan & Rekap</button></div></div>';
    }
    h += KANAN;
    if (d.tipe === 'guru_bk') h += '<div class="card" id="bk-ceklist"><div class="card-body">' + skeleton(1) + '</div></div>';
    if (d.insight && d.insight.length) {
      h += '<div class="insight"><span class="ai-tag"><i class="bi bi-stars"></i> Insight otomatis</span><ul>' + d.insight.map(function (t) { return '<li><i class="bi bi-lightbulb"></i><span>' + esc(t) + '</span></li>'; }).join('') + '</ul><div class="xs muted mt-12">Dihitung dari data absensi dan kasus (agregat). Bukan diagnosis.</div></div>';
    }
    if (d.distribusi) {
      h += '<div class="card"><div class="card-head"><div><h3>Distribusi Kasus</h3><div class="xs muted">Per kategori kejadian</div></div><div class="fchips" id="dist-tabs">' + ['minggu', 'bulan', 'semester'].map(function (r) { return '<button class="fchip ' + (r === 'bulan' ? 'active' : '') + '" data-act="dist" data-r="' + r + '">' + { minggu: 'Minggu', bulan: 'Bulan', semester: 'Semester' }[r] + '</button>'; }).join('') + '</div></div><div class="card-body"><div class="chart-box sm"><canvas id="ch-dist" aria-label="Grafik distribusi kasus"></canvas></div><div class="legend mt-12" id="dist-leg"></div></div></div>';
    }
    if (d.tipe === 'guru_bk') h += petaBK();
    // Kolom kanan kosong (mis. Beranda guru mapel): tampilkan satu kolom penuh.
    if (h.slice(-KANAN.length) === KANAN) { const i = h.lastIndexOf(KIRI); h = h.slice(0, i) + '<div class="col gap-16 mt-16">' + h.slice(i + KIRI.length, -KANAN.length) + '</div>'; }
    else h += '</div></div>';
    $('#app-container').innerHTML = h;
    if (d.distribusi) drawDist(d.distribusi);
    if (d.tipe === 'guru_bk') ceklistBK();
    berandaSiapkan(d, tok);
  });
};
/**
 * v1.17: setelah Beranda tampil dan tenang, siapkan di latar data yang paling mungkin diketuk berikutnya:
 * daftar murid untuk sesi jadwal hari ini yang belum diabsen (guru mapel) dan daftar nama "perlu dicek".
 */
function berandaSiapkan(d, tok) {
  setTimeout(function () {
    if (stale(tok) || !S.user) return;
    const sesi = (d.kelasHariIni || []).filter(function (k) { return k.jadwal && !k.sudah && !k.tiada && k.jam; });
    if (sesi.length && hasRole('guru_mapel')) rosterPrafetchBanyak('absensi.roster', sesi.slice(0, 4).map(function (k) { return { id_kelas: k.id_kelas, id_mapel: k.id_mapel, tanggal: S.today, jam_ke: k.jam }; }), 180000);
    if (d.perluDicekN > (d.perluDicek || []).length || (d.ringkas && d.ringkas.lazy)) muatBanyak([{ a: 'cek.daftar', p: {} }]);
  }, 1200);
}
ACT.kpi = function (el) {
  const go = el.dataset.go;
  if (!go) return;
  if (!S.menu.some(function (m) { return m.id === go; })) return;
  const f = el.dataset.filter;
  if (go === 'absensi') { navigateTo('absensi', f ? { tab: f } : {}); return; }
  if (f === 'tinjau') { navigateTo('kasus', { filter: 'tinjau' }); return; }
  navigateTo(go, f ? { status: f === 'Baru' && go === 'kasus' ? '' : f, rujukan: go === 'kasus' && f === 'Baru' ? 'Baru' : '' } : {});
};
function drawDist(dist) {
  chart('ch-dist', { kind: 'stack', labels: dist.labels, series: dist.series.map(function (s, i) { return { name: s.nama, data: s.data, color: KAT_COL[i % KAT_COL.length] }; }), label: 'Distribusi kasus' });
  $('#dist-leg').innerHTML = dist.total ? dist.perKategori.map(function (k, i) { return '<div><span class="dotc" style="background:' + KAT_COL[i % KAT_COL.length] + '"></span>' + esc(k.nama) + '<b>' + k.persen + '%</b></div>'; }).join('') : '<div class="xs muted" style="grid-column:1/-1">Belum ada kasus pada rentang ini.</div>';
}
ACT.dist = function (el) {
  $$('#dist-tabs .fchip').forEach(function (b) { b.classList.toggle('active', b === el); });
  apiC('dashboard.distribusi', { rentang: el.dataset.r }).then(drawDist).catch(fail);
};
// ── v1.16: kalimat "Hari ini" (PRD 9.2). Angka yang bisa diketuk membuka daftar nama. ──
// v1.17: kotak tertutup secara bawaan (satu baris ringkas + titik warna); ketuk untuk membuka rincian. Pilihan buka/tutup
// diingat di perangkat ini.
const HI_WARNA = { rose: 'var(--rose)', amber: 'var(--amber)', teal: 'var(--teal)', blue: 'var(--blue)' };
function hiBuka() { return lstore('sk_hi_buka') === '1'; }
function ringkasHtml(r) {
  if (!r || !r.butir || !r.butir.length) return '';
  P.hiDaftar = r.daftar || {}; P.hiLazy = r.lazy || {};
  // v1.16: kalimat "sesi belum diabsen" hanya menyebut sesi yang jamnya sudah lewat (jam perangkat; hasil server boleh dari cache)
  const kini = menitKini(), hariIni = !P.home || P.home.tanggal === ymd(new Date());
  const butir = r.butir.map(function (b) {
    if (!b.sesi) return b;
    const lewat = b.sesi.filter(function (x) { return !hariIni || x.s === null || x.s === undefined || kini >= x.s; });
    return lewat.length ? Object.assign({}, b, { teks: lewat.length + ' sesi terjadwal hari ini belum diabsen: ' + lewat.map(function (x) { return x.l; }).join(', ') + '.' }) : null;
  }).filter(Boolean);
  if (!butir.length) return '';
  const perlu = butir.filter(function (b) { return b.warna === 'rose' || b.warna === 'amber'; }).length;
  const ringkas = perlu ? perlu + ' hal perlu perhatian' : (butir.some(function (b) { return b.warna === 'teal'; }) ? 'Semua beres' : butir.length + ' informasi');
  const buka = hiBuka();
  return '<div class="card mt-16 hi-card' + (buka ? ' buka' : '') + '" id="hi-card"><button class="hi-head" data-act="hi-toggle" aria-expanded="' + buka + '" aria-controls="hi-isi">' +
    '<span class="hi-ic' + (perlu ? ' perlu' : '') + '"><i class="bi bi-sun"></i></span><span class="grow hi-tx"><b>' + esc(r.judul || 'Hari ini') + '</b><span>' + esc(ringkas) + '</span></span>' +
    '<span class="hi-dots" aria-hidden="true">' + butir.slice(0, 6).map(function (b) { return '<i style="background:' + (HI_WARNA[b.warna] || HI_WARNA.blue) + '"></i>'; }).join('') + '</span>' +
    '<span class="hi-chev"><span class="hi-lbl">' + (buka ? 'Tutup' : 'Lihat') + '</span><i class="bi bi-chevron-down"></i></span></button>' +
    '<div class="hi-isi" id="hi-isi"' + (buka ? '' : ' hidden') + '><ul class="hi-list">' + butir.map(function (b) {
      const isi = '<span class="hi-dot" style="background:' + (HI_WARNA[b.warna] || HI_WARNA.blue) + '"></span><span class="grow">' + esc(b.teks) + '</span>';
      const bisa = b.kunci && ((P.hiDaftar[b.kunci] || []).length || P.hiLazy[b.kunci]);
      return '<li>' + (bisa ? '<button class="hi-row hi-btn" data-act="hi-daftar" data-k="' + esc(b.kunci) + '" data-t="' + esc(b.teks) + '">' + isi + '<span class="hi-lihat"><span class="hi-lt">Lihat nama</span> <i class="bi bi-chevron-right"></i></span></button>' : '<div class="hi-row">' + isi + '</div>') + '</li>';
    }).join('') + '</ul></div></div>';
}
ACT['hi-toggle'] = function (el) {
  const c = $('#hi-card'); if (!c) return;
  const buka = !c.classList.contains('buka');
  c.classList.toggle('buka', buka); $('#hi-isi').hidden = !buka; el.setAttribute('aria-expanded', buka);
  const l = $('.hi-lbl', c); if (l) l.textContent = buka ? 'Tutup' : 'Lihat';
  lstore('sk_hi_buka', buka ? '1' : '0');
};
ACT['hi-daftar'] = function (el) {
  const k = el.dataset.k, t = el.dataset.t;
  if (P.hiLazy && P.hiLazy[k]) { daftarLazyModal(t, P.hiLazy[k], el); return; }
  daftarNamaModal(t, (P.hiDaftar || {})[k] || []);
};
/** v1.17: daftar nama yang diambil saat diketuk (biasanya sudah disiapkan di latar, jadi langsung tampil). */
function daftarLazyModal(judul, aksi, el) {
  const hit = CC[ccKey(aksi, {})];
  if (hit && hit.v !== undefined && !hit.pending) { daftarNamaModal(judul, hit.v); return; }
  run(el, apiC(aksi, {})).then(function (list) { daftarNamaModal(judul, list); }).catch(fail);
}
ACT['cek-semua'] = function (el) { daftarLazyModal('Murid perlu dicek (alpa berulang atau meninggalkan pelajaran)', 'cek.daftar', el); };
/** Modal daftar murid di balik sebuah angka (dipakai Beranda dan Laporan & Rekap). */
function daftarNamaModal(judul, list) {
  const bolehGaris = S.menu.some(function (m) { return m.id === 'riwayat'; });
  openModal({
    title: list.length + ' murid', sub: judul, noFocus: true,
    body: list.length ? '<div class="col gap-8">' + list.map(function (x) {
      return '<div class="sec row between" style="gap:10px"><div class="grow"><div class="fw6">' + esc(x.nama) + (x.kelas ? ' <span class="xs muted">· ' + esc(x.kelas) + '</span>' : '') + '</div>' + (x.ket ? '<div class="xs muted">' + esc(x.ket) + '</div>' : '') + '</div>' +
        (x.id && bolehGaris ? '<button class="btn sm" data-act="open-murid" data-id="' + esc(x.id) + '" title="Garis waktu"><i class="bi bi-activity"></i></button>' : '') + '</div>';
    }).join('') + '</div>' : empty('bi-people', 'Tidak ada nama', ''),
    foot: '<button class="btn" data-close>Tutup</button>'
  });
}
/** Daftar "Murid perlu dicek" (menggantikan Deteksi Dini Pola). */
function perluDicekHtml(list, total) {
  total = total || list.length;
  P.polaIdx = {};
  list.forEach(function (x) { P.polaIdx[x.id_murid] = { id_murid: x.id_murid, nama: x.nama, kelas: x.kelas, level: x.tinggi ? 'kritis' : 'perhatian', deskripsi: x.alasan.join('; ') }; });
  ingatMurid(list);
  return '<div class="card"><div class="card-head"><div><h3><i class="bi bi-shield-exclamation" style="color:var(--rose)"></i> Murid perlu dicek' + (total ? ' <span class="chip st-Eskalasi">' + total + '</span>' : '') + '</h3><div class="xs muted">Alpa berulang (30 hari) atau masuk sekolah tetapi meninggalkan pelajaran. Tanda untuk dicek, bukan vonis.</div></div></div><div style="margin-top:8px">' +
    (list.length ? list.slice(0, 12).map(function (x) {
      return '<div class="pola-item"><div class="row between wrap"><div class="row"><div class="avatar" style="width:34px;height:34px;font-size:11px;background:' + (x.tinggi ? 'var(--rose)' : 'var(--amber)') + '">' + esc(initials(x.nama)) + '</div><div><div class="fw7" style="font-family:var(--font-h)">' + esc(x.nama) + '</div><div class="xs muted">' + esc(x.kelas) + '</div></div></div></div>' +
        '<ul class="cek-alasan">' + x.alasan.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>' +
        '<div class="row wrap"><button class="btn sm" data-act="open-murid" data-id="' + esc(x.id_murid) + '"><i class="bi bi-activity"></i> Garis waktu</button>' +
        (hasRole('guru_bk') ? '' : '<button class="btn sm dark" data-act="pola-rujuk" data-id="' + esc(x.id_murid) + '"><i class="bi bi-send"></i> Rujuk ke BK</button>') +
        '<button class="btn sm" data-act="pola-konf" data-id="' + esc(x.id_murid) + '" data-k="' + esc(x.kunci) + '" data-v="benar" data-cek="1" title="Sudah dicek (dihubungi/ditangani)"><i class="bi bi-check2-circle"></i> Sudah dicek</button>' +
        '<button class="btn sm ghost" data-act="pola-konf" data-id="' + esc(x.id_murid) + '" data-k="' + esc(x.kunci) + '" data-v="salah" title="Data absensi keliru"><i class="bi bi-x-octagon"></i> Salah catat</button></div></div>';
    }).join('') + (total > 12 ? '<div class="pad" style="padding-top:4px"><button class="btn sm block" data-act="cek-semua"><i class="bi bi-list-check"></i> Lihat semua ' + total + ' murid</button></div>' : '') : empty('bi-shield-check', 'Tidak ada murid yang perlu dicek', 'Sistem memeriksa alpa berulang dan murid yang masuk sekolah tetapi tidak mengikuti pelajaran.')) + '</div></div>';
}

ACT['ke-harian'] = function () { navigateTo('absensi', { tab: 'harian' }); };

// ── v1.16: Absen mapel hari ini (keterisian) & "tidak ada pelajaran" ──
function menitKini() { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); }
/** Kartu keterisian: "belum waktunya" dihitung di perangkat dari jam selesai setiap sesi (hasil server boleh dari cache). */
function isiKpi(k, d) {
  const o = d.isi;
  if (o.libur || !o.adaJadwal || !o.n) return k;
  const hari = ymd(new Date());
  const nanti = hari === d.tanggal ? o.belum.filter(function (m) { return m !== null && menitKini() < m; }).length : hari < d.tanggal ? o.belum.length : 0;
  const dasar = o.n - o.tiada, terisi = o.diisi + o.otomatis, telat = o.belum.length - nanti;
  let sub = o.otomatis ? o.diisi + ' diisi guru · ' + o.otomatis + ' diisi otomatis' : 'sesi terjadwal sudah diisi';
  if (nanti) sub += ' · ' + nanti + ' belum waktunya';
  if (d.tipe === 'wali_kelas' && o.tinggal) sub += ' · ' + o.tinggal + ' murid meninggalkan pelajaran';
  return Object.assign({}, k, { value: terisi + '/' + dasar, sub: sub, color: telat ? 'amber' : terisi >= dasar ? 'teal' : 'blue' });
}
ACT['isi-buka'] = function () { isiModal((P.home && P.home.tanggal) || S.today); };
const ISI_LABEL = { semua: 'Semua', belum: 'Belum diisi', nanti: 'Belum waktunya', diisi: 'Diisi guru', otomatis: 'Diisi otomatis', tiada: 'Ditiadakan' };
function isiModal(tgl) {
  const m = openModal({ title: 'Absen mapel per sesi', size: 'lg', noFocus: true, body: skeleton(3), foot: '<button class="btn" data-close>Tutup</button>',
    onClose: function () { if (P.isiM && P.isiM.ubah && S.page === 'beranda') navigateTo('beranda'); P.isiM = null; } });
  P.isiM = { m: m, tgl: tgl, f: 'semua', kelas: '', ubah: false };
  isiMuat();
}
function isiMuat() {
  const st = P.isiM; if (!st) return;
  st.m.body.innerHTML = skeleton(3);
  apiC('isi.hari', { tanggal: st.tgl }).then(function (r) { if (P.isiM !== st) return; st.r = r; isiGambar(); }).catch(function (e) { if (P.isiM === st) st.m.body.innerHTML = errBox(e); });
}
function isiStatusKini(x, tgl) {
  if (x.status !== 'belum') return x.status;
  const hari = ymd(new Date());
  return (hari === tgl && x.selesai !== null && menitKini() < x.selesai) || hari < tgl ? 'nanti' : 'belum';
}
function isiGambar() {
  const st = P.isiM, r = st.r;
  const rows = r.sesi.map(function (x) { return Object.assign({}, x, { st: isiStatusKini(x, r.tanggal) }); });
  const hit = { semua: rows.length, belum: 0, nanti: 0, diisi: 0, otomatis: 0, tiada: 0 };
  rows.forEach(function (x) { hit[x.st]++; });
  if (st.f !== 'semua' && !hit[st.f]) st.f = 'semua';
  let h = '<div class="isi-nav"><button class="icon-btn" data-act="isi-hari" data-d="-1" aria-label="Hari sebelumnya"><i class="bi bi-chevron-left"></i></button><b>' + esc(tglPanjang(r.tanggal)) + '</b><button class="icon-btn" data-act="isi-hari" data-d="1" aria-label="Hari berikutnya"><i class="bi bi-chevron-right"></i></button></div>';
  if (r.libur) h += empty('bi-calendar-heart', 'Hari libur', r.libur);
  else if (!r.adaJadwal) h += '<div class="note info"><i class="bi bi-info-circle"></i><div>Jadwal pelajaran belum diisi, jadi sesi yang belum diabsen tidak dapat diketahui. ' + r.tanpaJadwal + ' sesi diabsen pada tanggal ini.' + (akunAdmin() ? ' Isi jadwal di Administrasi → Jadwal Pelajaran.' : '') + '</div></div>';
  else if (!rows.length) h += empty('bi-journal-check', 'Tidak ada sesi terjadwal pada tanggal ini', '');
  else {
    const dasar = rows.length - hit.tiada, terisi = hit.diisi + hit.otomatis;
    h += '<div class="isi-sum"><div><b>' + terisi + ' dari ' + dasar + '</b> sesi terjadwal sudah diisi' + (hit.tiada ? ' · ' + hit.tiada + ' ditiadakan' : '') + '</div>' + (r.bolehTiada ? '<button class="btn sm" data-act="tiada-massal"><i class="bi bi-calendar-x"></i> Tiadakan beberapa sesi</button>' : '') + '</div>';
    h += '<div class="fchips isi-f">' + ['semua', 'belum', 'nanti', 'diisi', 'otomatis', 'tiada'].filter(function (k) { return k === 'semua' || hit[k]; }).map(function (k) {
      return '<button class="fchip' + (st.f === k ? ' active' : '') + '" data-act="isi-f" data-f="' + k + '">' + ISI_LABEL[k] + ' · ' + hit[k] + '</button>';
    }).join('') + '</div>';
    const kelasL = []; rows.forEach(function (x) { if (kelasL.indexOf(x.kelas) < 0) kelasL.push(x.kelas); });
    if (kelasL.length > 1) h += '<div class="field isi-kls-pilih"><select class="select" id="isi-kelas" aria-label="Kelas"><option value="">Semua kelas (' + kelasL.length + ')</option>' + kelasL.map(function (k) { return '<option' + (st.kelas === k ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select></div>';
    const tampil = rows.filter(function (x) { return (st.f === 'semua' || x.st === st.f) && (!st.kelas || x.kelas === st.kelas); });
    st.idx = tampil;
    let kini = '';
    h += '<div class="isi-list">' + (tampil.length ? tampil.map(function (x, i) {
      let g = '';
      if (x.kelas !== kini) {
        kini = x.kelas;
        const kr = rows.filter(function (y) { return y.kelas === x.kelas; }), kd = kr.filter(function (y) { return y.st !== 'tiada'; }).length, ki = kr.filter(function (y) { return y.st === 'diisi' || y.st === 'otomatis'; }).length;
        g = '<div class="isi-kls"><b>' + esc(x.kelas) + '</b><span class="xs muted">' + ki + '/' + kd + ' diisi</span></div>';
      }
      const ket = x.st === 'diisi' ? 'Hadir ' + (x.H + x.T) + '/' + x.n + (x.A ? ' · alpa ' + x.A : '') + (x.S + x.I ? ' · sakit/izin ' + (x.S + x.I) : '') + (x.oleh ? ' · diisi ' + x.oleh : '')
        : x.st === 'otomatis' ? 'Diisi dari absen harian pukul ' + fJamMenit(r.batas) + (x.A ? ' · alpa ' + x.A : '')
        : x.st === 'tiada' ? x.alasan + (x.catatan ? ' — ' + x.catatan : '')
        : x.st === 'nanti' ? (x.selesai !== null ? 'Selesai pukul ' + fJamMenit(x.selesai) : 'Belum dimulai')
        : (x.selesai !== null ? 'Selesai pukul ' + fJamMenit(x.selesai) + ', belum diabsen' : 'Belum diabsen');
      const chip = { diisi: '<span class="chip st-Dipantau"><i class="bi bi-check2"></i> Diisi</span>', otomatis: '<span class="chip purple">Otomatis</span>', tiada: '<span class="chip neutral">Ditiadakan</span>', nanti: '<span class="chip blue">Belum waktunya</span>', belum: '<span class="chip st-Baru">Belum diisi</span>' }[x.st];
      const aksi = !r.bolehTiada ? '' : (x.st === 'belum' || x.st === 'nanti') ? '<button class="btn sm ghost" data-act="isi-tiada" data-i="' + i + '">Tiadakan</button>' : x.st === 'tiada' && x.idTiada ? '<button class="btn sm ghost" data-act="isi-batal" data-id="' + esc(x.idTiada) + '">Batalkan</button>' : '';
      return g + '<div class="isi-row isi-' + x.st + '"><div class="isi-jam">Jam ' + esc(String(x.jam).replace('-', '–')) + '</div><div class="grow isi-isi"><div class="fw6">' + esc(x.mapel) + (x.guru ? ' <span class="xs muted fw4">· ' + esc(x.guru) + '</span>' : '') + '</div><div class="xs muted">' + esc(ket) + '</div></div><div class="isi-st">' + chip + aksi + '</div></div>';
    }).join('') : empty('bi-funnel', 'Tidak ada sesi untuk pilihan ini', '')) + '</div>';
  }
  if (r.tiada && r.tiada.length) {
    h += '<div class="isi-tiada-l"><div class="isi-kls"><b>Penanda tidak ada pelajaran</b></div>' + r.tiada.map(function (t) {
      return '<div class="isi-row isi-tiada"><div class="isi-jam">Jam ' + esc(String(t.jam).replace('-', '–')) + '</div><div class="grow isi-isi"><div class="fw6">' + esc(t.kelas) + '</div><div class="xs muted">' + esc(t.alasan + (t.catatan ? ' — ' + t.catatan : '') + (t.oleh ? ' · ' + t.oleh : '')) + '</div></div><div class="isi-st">' + (t.bolehBatal ? '<button class="btn sm ghost" data-act="isi-batal" data-id="' + esc(t.id) + '">Batalkan</button>' : '') + '</div></div>';
    }).join('') + '</div>';
  }
  st.m.body.innerHTML = h;
  const sel = $('#isi-kelas', st.m.el);
  if (sel) sel.addEventListener('change', function () { st.kelas = sel.value; isiGambar(); });
}
function fJamMenit(m) { return m === null || m === undefined ? '' : String(Math.floor(m / 60)).padStart(2, '0') + '.' + String(m % 60).padStart(2, '0'); }
ACT['isi-hari'] = function (el) { const st = P.isiM; if (!st) return; const d = new Date(st.tgl + 'T00:00:00'); d.setDate(d.getDate() + (+el.dataset.d)); st.tgl = ymd(d); st.f = 'semua'; isiMuat(); };
ACT['isi-f'] = function (el) { const st = P.isiM; if (!st) return; st.f = el.dataset.f; isiGambar(); };
function isiSetelahUbah() { const st = P.isiM; if (!st) return; st.ubah = true; isiMuat(); }
ACT['isi-tiada'] = function (el) {
  const st = P.isiM, x = st && st.idx[+el.dataset.i]; if (!x) return;
  tiadaModal({ tanggal: st.r.tanggal, id_kelas: x.id_kelas, id_mapel: x.id_mapel, jam: x.jam, kelas: x.kelas, mapel: x.mapel, alasan: st.r.alasan }, isiSetelahUbah);
};
ACT['tiada-massal'] = function () { const st = P.isiM; tiadaModal({ massal: true, tanggal: st ? st.r.tanggal : S.today, alasan: st && st.r.alasan, jamMaks: st && st.r.jamMaks }, isiSetelahUbah); };
ACT['isi-batal'] = function (el) { tiadaBatal(el.dataset.id, isiSetelahUbah); };
ACT['jh-tiada'] = function (el) {
  const k = (P.jhIdx || {})[el.dataset.i]; if (!k) return;
  tiadaModal({ tanggal: P.home.tanggal, id_kelas: k.id_kelas, id_mapel: k.id_mapel, jam: k.jam, kelas: k.kelas, mapel: k.mapel }, function () { navigateTo('beranda'); });
};
ACT['jh-batal'] = function (el) { const k = (P.jhIdx || {})[el.dataset.i]; if (k && k.idTiada) tiadaBatal(k.idTiada, function () { navigateTo('beranda'); }); };
const ALASAN_TIADA = ['Guru dinas/izin', 'Ujian/asesmen', 'Kegiatan sekolah', 'Lainnya'];
/**
 * Form "Tidak ada pelajaran". Per sesi (guru untuk sesinya, waka/admin untuk sesi mana pun) atau massal (waka/admin:
 * tanggal + kelas + rentang jam, juga untuk pulang cepat). Sesi yang ditiadakan tidak dihitung, tidak diisi otomatis, tidak diingatkan.
 */
function tiadaModal(o, after) {
  const mx = o.jamMaks || S.jamMaks || 10, alasan = o.alasan || ALASAN_TIADA;
  const jamOpt = function (v) { const a = []; for (let i = 1; i <= mx; i++) a.push({ v: String(i), l: 'Jam ke-' + i }); return a; };
  const r = String(o.jam || '').split('-');
  let body = '';
  if (!o.massal) body += '<div class="note info"><i class="bi bi-calendar-x"></i><div><b>' + esc(o.kelas) + ' · ' + esc(o.mapel) + '</b><br>Jam ke-' + esc(String(o.jam).replace('-', '–')) + ' · ' + esc(tglPanjang(o.tanggal)) + '</div></div>';
  body += '<form id="f-td" class="form-grid' + (o.massal ? '' : ' mt-12') + '" novalidate>';
  if (o.massal) {
    body += fld({ name: 'tanggal', label: 'Tanggal', type: 'date', value: o.tanggal, req: true }) +
      '<div class="field" data-f="kelas"><label>Kelas <span class="req" aria-hidden="true">*</span></label><div class="seg td-seg"><button type="button" class="on" data-td="semua">Semua kelas</button><button type="button" data-td="pilih">Pilih kelas</button></div>' +
      '<div class="checks td-kelas" data-multi="id_kelas" hidden>' + (S.refs.kelas || []).map(function (k) { return '<label class="check"><input type="checkbox" value="' + esc(k.id) + '"> ' + esc(k.nama) + '</label>'; }).join('') + '</div><div class="err" role="alert"></div></div>' +
      '<div class="form-grid td-jam">' + fld({ name: 'jam_dari', label: 'Dari', type: 'select', opts: jamOpt(), value: '1' }) + fld({ name: 'jam_sampai', label: 'Sampai', type: 'select', opts: jamOpt(), value: String(mx) }) + '</div>' +
      '<div class="xs muted" style="margin-top:-4px">Pulang cepat setelah jam ke-4? Pilih jam ke-5 sampai jam ke-' + mx + '.</div>';
  }
  body += fld({ name: 'alasan', label: 'Alasan', type: 'select', req: true, blank: 'Pilih alasan', opts: alasan }) +
    fld({ name: 'catatan', label: 'Keterangan', type: 'textarea', rows: 2, max: 300, ph: 'Contoh: dinas ke dinas pendidikan; PTS hari ke-2; class meeting' }) + '</form>' +
    '<div class="xs muted mt-12">Sesi yang ditiadakan tidak dihitung dalam keterisian, tidak diisi otomatis pukul 16.00, dan tidak diingatkan. Absen harian tidak terpengaruh. Bila ternyata pelajaran tetap berlangsung, batalkan penanda ini atau langsung isi absennya.</div>';
  const m = openModal({ title: o.massal ? 'Tiadakan beberapa sesi' : 'Tidak ada pelajaran', body: body, noFocus: !o.massal,
    foot: '<button class="btn" data-close>Batal</button><button class="btn primary" id="td-ok"><i class="bi bi-check2"></i> Simpan</button>' });
  let semua = true;
  $$('[data-td]', m.el).forEach(function (b) {
    b.addEventListener('click', function () { semua = b.dataset.td === 'semua'; $$('[data-td]', m.el).forEach(function (x) { x.classList.toggle('on', x === b); }); $('.td-kelas', m.el).hidden = semua; });
  });
  $('#td-ok', m.el).addEventListener('click', function (e) {
    const f = $('#f-td', m.el), d = formData(f);
    if (!validate(f, d, { alasan: { label: 'Alasan', req: true } })) return;
    if (d.alasan === 'Lainnya' && !String(d.catatan || '').trim()) { setErr(f, 'catatan', 'Tulis keterangan untuk alasan "Lainnya".'); return; }
    let p;
    if (o.massal) {
      if (!semua && !d.id_kelas.length) { setErr(f, 'kelas', 'Pilih minimal satu kelas.'); return; }
      if (+d.jam_sampai < +d.jam_dari) { setErr(f, 'jam_sampai', 'Jam akhir tidak boleh sebelum jam awal.'); return; }
      p = { tanggal: d.tanggal, semua: semua, id_kelas: semua ? [] : d.id_kelas, jam_dari: d.jam_dari, jam_sampai: d.jam_sampai, alasan: d.alasan, catatan: d.catatan };
    } else {
      p = { tanggal: o.tanggal, id_kelas: o.id_kelas, id_mapel: o.id_mapel, jam_dari: r[0], jam_sampai: r[1] || r[0], alasan: d.alasan, catatan: d.catatan };
    }
    run(e.currentTarget, api('tiada.simpan', p)).then(function (res) {
      m.close();
      toast(res.n ? 'Tersimpan: tidak ada pelajaran.' : 'Sesi itu sudah ditandai sebelumnya.');
      if (after) after(res);
    }).catch(fail);
  });
}
function tiadaBatal(id, after) {
  confirmDlg('Batalkan penanda "tidak ada pelajaran"? Sesi kembali dihitung dan diingatkan bila belum diabsen.', 'Ya, batalkan').then(function (ok) {
    if (!ok) return;
    api('tiada.batal', { id: id }).then(function () { toast('Penanda dibatalkan.'); if (after) after(); }).catch(fail);
  });
}
/** Admin: peringatan merah selama Pemanas otomatis belum aktif (tanpa pemanas: pagi lambat & tidak ada isi otomatis 16.00). */
function pemanasHtml(d) {
  if (!d.pemanasMati || !akunAdmin()) return '';
  return '<div class="note rose mb-16 pemanas-note"><i class="bi bi-exclamation-triangle"></i><div class="grow"><b>Pemanas otomatis belum aktif.</b> Tanpa pemanas, halaman pertama setiap pagi terasa lambat, dan absen mapel yang terlewat tidak diisi otomatis pukul 16.00.' +
    '<div class="row wrap mt-8"><button class="btn sm danger" data-act="pemanas-on"><i class="bi bi-clock-history"></i> Aktifkan sekarang</button><button class="btn sm ghost" data-act="ke-sistem">Buka Kesehatan Sistem</button></div></div></div>';
}
ACT['ke-sistem'] = function () { navigateTo('admin', { tab: 'sistem' }); };
ACT['pemanas-on'] = function (el) {
  run(el, api('sistem.atur', { apa: 'pemanas', aktif: true })).then(function () { toast('Pemanas otomatis aktif.'); const n = $('.pemanas-note'); if (n) n.remove(); if (P.home) P.home.pemanasMati = false; }).catch(fail);
};
ACT['ke-tahun'] = function () { navigateTo('admin', { tab: 'tahun' }); };
ACT['absen-go'] = function (el) { navigateTo('absensi', { id_kelas: el.dataset.k, id_mapel: el.dataset.m, jam: el.dataset.j || '' }); };

/** Baris kasus (dipakai di beranda dan daftar kasus). */
function caseRow(k) {
  return '<button class="case" data-act="kasus-open" data-id="' + esc(k.id) + '"><div class="c-main"><div class="c-top"><span class="mono muted">' + esc(k.kode) + '</span>' + chipUrg(k.urgensi) + chipStatus(k.status) + (k.eskalasi ? '<span class="chip st-Eskalasi"><i class="bi bi-arrow-up-right"></i> Waka</span>' : '') + (k.berulang ? '<span class="chip st-Eskalasi" title="Dilaporkan ' + k.ulang + ' kali dalam 30 hari"><i class="bi bi-arrow-repeat"></i> Berulang ' + k.ulang + '×</span>' : '') + (k.limpah ? '<span class="chip st-Ditangani-Wali-Kelas" title="Dilimpahkan ke wali kelas"><i class="bi bi-arrow-left-right"></i> ' + esc(k.limpah) + '</span>' : '') + (k.mode === 'info' ? '<span class="chip st-Pembinaan-Guru" title="Pelapor sudah membina; BK cukup mengetahui"><i class="bi bi-check2"></i> Sudah dibina guru</span>' : '') + (k.perluTinjau && hasRole('guru_bk') ? '<span class="chip blue"><i class="bi bi-eye"></i> Belum ditinjau</span>' : (k.ditinjau ? '<span class="chip neutral" title="Sudah ditinjau Guru BK"><i class="bi bi-check2-all"></i> Ditinjau BK</span>' : '')) + '</div>' +
    '<div class="c-name" style="margin-top:4px">' + esc(k.murid) + ' <span class="muted fw6" style="font-size:12px">· ' + esc(k.kelas) + '</span></div>' +
    '<div class="xs muted-2 mt-8" style="margin-top:2px">' + esc(k.kategori) + ' — ' + esc(k.ringkas) + '</div></div>' +
    '<div class="xs muted" style="text-align:right;flex:none">' + esc(fTgl(k.tanggal)) + '<br>' + esc(k.pelapor) + (k.penangani ? '<br><span class="muted-2"><i class="bi bi-person-badge"></i> ' + esc(k.penangani) + '</span>' : (k.pj ? '<br><span class="muted-2"><i class="bi bi-person-badge"></i> ' + esc(k.pj) + '</span>' : '')) + '</div></button>';
}

// ── Rujukan langsung dari deteksi pola ──
ACT['pola-rujuk'] = function (el) {
  const x = (P.polaIdx || {})[el.dataset.id]; if (!x) return;
  const urg = S.refs.urgensi.map(function (u) { return u.nama; });
  const defU = x.level === 'kritis' ? urg[0] : x.level === 'perhatian' ? (urg[1] || urg[0]) : (urg[2] || urg[urg.length - 1]);
  const kat = S.refs.kejadian.indexOf('Kehadiran') >= 0 ? 'Kehadiran' : S.refs.kejadian[0];
  const m = openModal({
    title: 'Rujuk ke Guru BK', sub: x.nama + ' · ' + x.kelas,
    body: '<div class="note info"><i class="bi bi-info-circle"></i><div>Pola terdeteksi sistem: <b>' + esc(x.deskripsi) + '</b>. Sistem akan membuat laporan kejadian otomatis lalu rujukan.</div></div><form class="form-grid mt-12" id="f-pr" novalidate>' +
      fld({ name: 'kategori', label: 'Kategori', type: 'select', opts: S.refs.kejadian, value: kat }) +
      fld({ name: 'urgensi', label: 'Tingkat urgensi', type: 'select', opts: urg, value: defU }) +
      fld({ name: 'alasan', label: 'Alasan rujukan', type: 'textarea', req: true, rows: 3, max: 1500, value: 'Pola ketidakhadiran: ' + x.deskripsi }) +
      fld({ name: 'kronologi', label: 'Kronologi / catatan', type: 'textarea', req: true, rows: 3, max: 5000, value: 'Terdeteksi dari data absensi 30 hari terakhir: ' + x.deskripsi + '.' }) + '</form>',
    foot: '<button class="btn" data-close>Batal</button><button class="btn primary" id="pr-ok">Kirim rujukan</button>'
  });
  $('#pr-ok', m.el).addEventListener('click', function (e) {
    const f = $('#f-pr', m.el), d = formData(f);
    if (!validate(f, d, { alasan: { label: 'Alasan', req: true }, kronologi: { label: 'Kronologi', req: true } })) return;
    d.id_murid = x.id_murid;
    run(e.currentTarget, api('rujukan.buat', d)).then(function (r) { m.close(); toast('Rujukan terkirim (' + r.kode + ').'); navigateTo('kasus', { open: r.id_laporan }); }).catch(fail);
  });
};

/** Modal rujukan untuk kasus yang sudah ada. */
function openRujukanModal(idLap, kode, defUrg, after) {
  const urg = S.refs.urgensi.map(function (u) { return u.nama; });
  const m = openModal({
    title: 'Rujuk ke Guru BK', sub: kode,
    body: '<form class="form-grid" id="f-rj" novalidate>' +
      fld({ name: 'urgensi', label: 'Tingkat urgensi', type: 'select', opts: urg, value: defUrg || urg[1] || urg[0] }) +
      fld({ name: 'alasan', label: 'Alasan rujukan', type: 'textarea', req: true, rows: 4, max: 1500, ph: 'Mengapa kasus ini perlu penanganan Guru BK?' }) + '</form>' +
      '<div class="xs muted mt-12">Ringkasan pembimbingan awal akan dilampirkan otomatis. Guru BK dapat menerima, menunda, atau menolak disertai alasan.</div>',
    foot: '<button class="btn" data-close>Batal</button><button class="btn primary" id="rj-ok">Kirim rujukan</button>'
  });
  $('#rj-ok', m.el).addEventListener('click', function (e) {
    const f = $('#f-rj', m.el), d = formData(f);
    if (!validate(f, d, { alasan: { label: 'Alasan rujukan', req: true, min: 10 } })) return;
    d.id_laporan = idLap;
    run(e.currentTarget, api('rujukan.buat', d)).then(function () { m.close(); toast('Rujukan terkirim ke Guru BK.'); if (after) after(); }).catch(fail);
  });
}
// Kata terakhir + panah tidak dipisah baris (ikon berupa inline-block, &nbsp; saja tidak cukup di Chrome)
function kpiPanah(t) { t = String(t || ''); const i = t.lastIndexOf(' '); return esc(t.slice(0, i + 1)) + '<span class="nw">' + esc(t.slice(i + 1)) + '&nbsp;<i class="bi bi-chevron-right"></i></span>'; }
