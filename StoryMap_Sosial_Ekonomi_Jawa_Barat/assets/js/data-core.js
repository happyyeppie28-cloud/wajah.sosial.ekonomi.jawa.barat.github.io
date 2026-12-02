/* ==========================================================================
   data-core.js — Modul inti data StoryMap "Wajah Sosial Ekonomi Jawa Barat"
   --------------------------------------------------------------------------
   - Membaca atribut ASLI dari variabel global json_batas_jawa_barat_1
     (dashboard/data/batas_jawa_barat_1.js). Nilai atribut TIDAK diubah.
   - Menyediakan: normalisasi nama/jenis wilayah, statistik deskriptif,
     peringkat, klasifikasi choropleth (Jenks, kuantil, interval sama),
     ketetanggaan (queen contiguity), Moran's I, proyeksi SVG, polylabel,
     format angka Indonesia, interpretasi otomatis, dan daftar referensi.
   - Dipakai bersama oleh index.html (StoryMap) dan dashboard/index.html.
   ========================================================================== */
(function (global) {
  'use strict';

  if (typeof global.json_batas_jawa_barat_1 === 'undefined') {
    console.error('[JB] Data batas_jawa_barat_1.js tidak termuat. Periksa path relatif.');
    return;
  }

  /* ---------------------------------------------------------------- format */
  const nfInt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf1 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const fmt = {
    int: v => nfInt.format(Math.round(v)),
    dec2: v => nf2.format(v),
    dec1: v => nf1.format(v),
    pct: v => nf2.format(v) + '%',
    pp: v => nf2.format(Math.abs(v)) + ' poin persen',
    jiwa: v => nfInt.format(Math.round(v)) + ' jiwa',
    juta: (v, d = 2) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }).format(v / 1e6) + ' juta',
    ribu: v => nf1.format(v / 1e3) + ' ribu',
    times: v => (v >= 10 ? nfInt.format(Math.round(v)) : nf1.format(v)) + '×',
    coordLat: v => nf2.format(Math.abs(v)) + '° ' + (v < 0 ? 'LS' : 'LU'),
    coordLon: v => nf2.format(Math.abs(v)) + '° ' + (v < 0 ? 'BB' : 'BT')
  };

  /* ------------------------------------------------------------ indikator */
  const INDICATORS = {
    poverty: {
      key: 'poverty', field: 'PDK_MISKIN', label: 'Persentase penduduk miskin', short: 'Kemiskinan',
      unit: '%', axis: 'Penduduk miskin (%)', period: 'Maret 2025', source: 'BPS · Susenas Maret 2025',
      palette: ['#deeef8', '#9fcbe6', '#5a9fcb', '#2a6a9c', '#102b46'], accent: '#2f82b7',
      format: v => fmt.pct(v), formatShort: v => nf2.format(v),
      legendFmt: v => nf2.format(v)
    },
    tpt: {
      key: 'tpt', field: 'TPT_PERSEN', label: 'Tingkat Pengangguran Terbuka', short: 'TPT',
      unit: '%', axis: 'TPT (%)', period: 'Agustus 2025', source: 'BPS · Sakernas Agustus 2025',
      palette: ['#fdf0d5', '#f6cf87', '#e8a33d', '#c06a12', '#7c3d07'], accent: '#d98b1f',
      format: v => fmt.pct(v), formatShort: v => nf2.format(v),
      legendFmt: v => nf2.format(v)
    },
    pop: {
      key: 'pop', field: 'JML_PDDK', label: 'Jumlah penduduk', short: 'Penduduk',
      unit: 'jiwa', axis: 'Jumlah penduduk (juta jiwa)', period: '2025', source: 'BPS · 2025',
      palette: ['#e1f3ee', '#a6dccb', '#5cb59c', '#25806a', '#0b4b3e'], accent: '#25806a',
      format: v => fmt.jiwa(v), formatShort: v => fmt.juta(v),
      legendFmt: v => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v / 1e6)
    }
  };
  const IND_KEYS = ['poverty', 'tpt', 'pop'];

  /* ----------------------------------------------------- normalisasi data */
  const titleCase = s => String(s || '').toLowerCase().replace(/(^|\s|-)([a-z])/g, (m, a, b) => a + b.toUpperCase());
  const raw = global.json_batas_jawa_barat_1;
  const features = raw.features;

  // Kode BPS 32xx: 3201–3218 kabupaten, 3271–3279 kota.
  function deriveKind(p) {
    const name = String(p.KABUPATEN || '').toUpperCase();
    const code = parseInt(p.STATISTIK, 10);
    if (/^KOTA\s/.test(name) || (code >= 3271 && code <= 3299)) return 'KOTA';
    return 'KABUPATEN';
  }

  const rows = features.map((f, i) => {
    const p = f.properties;
    const kind = deriveKind(p);
    const base = titleCase(String(p.KABUPATEN || '').replace(/^KOTA\s+/i, '').replace(/^KABUPATEN\s+/i, ''));
    const rawKind = p.JENIS_WILA == null ? '(kosong)' : String(p.JENIS_WILA);
    return {
      idx: i,
      id: String(p.STATISTIK),
      feature: f,
      base,
      kind,
      rawKind,
      kindCorrected: rawKind.toUpperCase() !== kind,
      name: (kind === 'KOTA' ? 'Kota ' : 'Kabupaten ') + base,
      short: (kind === 'KOTA' ? 'Kota ' : 'Kab. ') + base,
      slug: (kind === 'KOTA' ? 'kota-' : 'kab-') + base.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      poverty: Number(p.PDK_MISKIN),
      tpt: Number(p.TPT_PERSEN),
      pop: Number(p.JML_PDDK)
    };
  });
  const byId = new Map(rows.map(r => [r.id, r]));
  const bySlug = new Map(rows.map(r => [r.slug, r]));
  const N = rows.length;

  // Catatan kualitas data per wilayah (transparansi; atribut asli tidak diubah)
  const NOTES = {
    '3204': 'Poligon Kabupaten Bandung pada layer ini masih memakai batas sebelum pemekaran Kabupaten Bandung Barat (2007), sehingga wilayah Bandung Barat ikut tergambar di dalam poligon ini. Nilai atribut 2025 hanya mewakili Kabupaten Bandung.',
    '3207': 'Poligon Kabupaten Ciamis pada layer ini masih memakai batas sebelum pemekaran Kabupaten Pangandaran (2012), sehingga wilayah Pangandaran ikut tergambar di dalam poligon ini. Nilai atribut 2025 hanya mewakili Kabupaten Ciamis.'
  };
  rows.forEach(r => {
    r.notes = [];
    if (NOTES[r.id]) r.notes.push(NOTES[r.id]);
    if (r.kindCorrected) r.notes.push(`Atribut JENIS_WILA pada data asli bernilai “${r.rawKind}”. Untuk filter dan label, jenis wilayah dibaca dari kode BPS ${r.id} dan nama wilayah (${r.kind === 'KOTA' ? 'kota' : 'kabupaten'}). Nilai atribut tidak diubah.`);
  });

  /* ------------------------------------------------------------- statistik */
  const sum = a => a.reduce((s, v) => s + v, 0);
  const mean = a => a.length ? sum(a) / a.length : NaN;
  function median(a) {
    if (!a.length) return NaN;
    const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  const sd = a => { const m = mean(a); return Math.sqrt(sum(a.map(v => (v - m) ** 2)) / (a.length - 1)); };
  function pearson(x, y) {
    const mx = mean(x), my = mean(y);
    let n = 0, dx = 0, dy = 0;
    for (let i = 0; i < x.length; i++) { n += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
    return n / Math.sqrt(dx * dy);
  }
  function describe(list, key) {
    const v = list.map(r => r[key]);
    const sorted = [...list].sort((a, b) => b[key] - a[key]);
    return {
      n: v.length, mean: mean(v), median: median(v), sd: v.length > 1 ? sd(v) : 0, sum: sum(v),
      min: Math.min(...v), max: Math.max(...v), maxRow: sorted[0], minRow: sorted[sorted.length - 1]
    };
  }
  // Peringkat kompetisi (1 = nilai tertinggi; nilai sama mendapat peringkat sama)
  IND_KEYS.forEach(k => {
    const sorted = [...rows].sort((a, b) => b[k] - a[k]);
    sorted.forEach((r, i) => {
      const first = sorted.findIndex(x => x[k] === r[k]);
      r['rank_' + k] = first + 1;
    });
  });

  const stats = {};
  IND_KEYS.forEach(k => { stats[k] = describe(rows, k); });
  const totalPop = stats.pop.sum;
  // Rata-rata kemiskinan tertimbang penduduk (pendekatan): Σ(pop × %miskin) / Σpop
  stats.povertyWeighted = sum(rows.map(r => r.pop * r.poverty)) / totalPop;
  stats.pearsonPovTpt = pearson(rows.map(r => r.poverty), rows.map(r => r.tpt));
  const groups = {
    KABUPATEN: rows.filter(r => r.kind === 'KABUPATEN'),
    KOTA: rows.filter(r => r.kind === 'KOTA')
  };
  const groupStats = {};
  Object.keys(groups).forEach(g => {
    groupStats[g] = {};
    IND_KEYS.forEach(k => { groupStats[g][k] = describe(groups[g], k); });
  });

  /* ------------------------------------------------------ klasifikasi peta */
  function jenks(values, k) {
    const data = [...values].sort((a, b) => a - b), n = data.length;
    if (n <= k) return [data[0], ...data];
    const lower = Array.from({ length: n + 1 }, () => new Array(k + 1).fill(0));
    const varc = Array.from({ length: n + 1 }, () => new Array(k + 1).fill(0));
    for (let i = 1; i <= k; i++) { lower[1][i] = 1; for (let j = 2; j <= n; j++) varc[j][i] = Infinity; }
    for (let l = 2; l <= n; l++) {
      let s1 = 0, s2 = 0, w = 0, v = 0;
      for (let m = 1; m <= l; m++) {
        const i3 = l - m + 1, val = data[i3 - 1];
        s2 += val * val; s1 += val; w++; v = s2 - (s1 * s1) / w;
        const i4 = i3 - 1;
        if (i4 !== 0) for (let j = 2; j <= k; j++) {
          if (varc[l][j] >= v + varc[i4][j - 1]) { lower[l][j] = i3; varc[l][j] = v + varc[i4][j - 1]; }
        }
      }
      lower[l][1] = 1; varc[l][1] = v;
    }
    const breaks = new Array(k + 1); breaks[k] = data[n - 1]; breaks[0] = data[0];
    let c = n;
    for (let j = k; j >= 2; j--) { const id = lower[c][j] - 2; breaks[j - 1] = data[id]; c = lower[c][j] - 1; }
    return breaks;
  }
  function quantile(values, k) {
    const s = [...values].sort((a, b) => a - b), b = [s[0]];
    for (let i = 1; i < k; i++) b.push(s[Math.ceil((i * s.length) / k) - 1]);
    b.push(s[s.length - 1]);
    return b;
  }
  function equal(values, k) {
    const mn = Math.min(...values), mx = Math.max(...values), step = (mx - mn) / k, b = [];
    for (let i = 0; i <= k; i++) b.push(i === k ? mx : mn + step * i);
    return b;
  }
  const CLASS_METHODS = {
    jenks: { label: 'Natural breaks (Jenks)', fn: jenks },
    quantile: { label: 'Kuantil', fn: quantile },
    equal: { label: 'Interval sama', fn: equal }
  };
  const breakCache = {};
  function getBreaks(key, method = 'jenks', k = 5) {
    const ck = key + '|' + method + '|' + k;
    if (!breakCache[ck]) breakCache[ck] = CLASS_METHODS[method].fn(rows.map(r => r[key]), k);
    return breakCache[ck];
  }
  // Kelas i mencakup (breaks[i], breaks[i+1]]; kelas 0 mencakup nilai minimum.
  function classOf(v, breaks) {
    for (let i = 1; i < breaks.length; i++) if (v <= breaks[i] + 1e-9) return i - 1;
    return breaks.length - 2;
  }
  function colorOf(key, v, method = 'jenks') {
    const b = getBreaks(key, method);
    return INDICATORS[key].palette[classOf(v, b)];
  }

  /* ---------------------------------------- ketetanggaan (queen contiguity) */
  // Dua wilayah bertetangga jika berbagi minimal satu titik batas (presisi 1e-5°).
  const vertexSets = rows.map(r => {
    const s = new Set();
    r.feature.geometry.coordinates.forEach(poly => poly.forEach(ring => ring.forEach(([x, y]) => s.add(x.toFixed(5) + ',' + y.toFixed(5)))));
    return s;
  });
  rows.forEach(r => { r.neighbors = []; });
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
    const [a, b] = vertexSets[i].size < vertexSets[j].size ? [vertexSets[i], vertexSets[j]] : [vertexSets[j], vertexSets[i]];
    for (const v of a) if (b.has(v)) { rows[i].neighbors.push(rows[j]); rows[j].neighbors.push(rows[i]); break; }
  }
  rows.forEach(r => r.neighbors.sort((a, b) => a.name.localeCompare(b.name, 'id')));

  // Moran's I global, bobot terstandar baris, uji permutasi (seed tetap → hasil konsisten)
  function moranI(key, perms = 999) {
    const x = rows.map(r => r[key]);
    const W = rows.map(r => r.neighbors.map(nb => nb.idx));
    const calc = vals => {
      const m = mean(vals), z = vals.map(v => v - m);
      let num = 0, s0 = 0;
      for (let i = 0; i < N; i++) { const k = W[i].length; if (!k) continue; for (const j of W[i]) { num += z[i] * z[j] / k; s0 += 1 / k; } }
      return (N / s0) * num / sum(z.map(v => v * v));
    };
    const I = calc(x);
    let seed = 20250801;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    let ge = 0;
    for (let p = 0; p < perms; p++) {
      const y = [...x];
      for (let i = y.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [y[i], y[j]] = [y[j], y[i]]; }
      if (calc(y) >= I) ge++;
    }
    return { I, expected: -1 / (N - 1), p: (ge + 1) / (perms + 1), perms };
  }
  const moranCache = {};
  const moran = key => (moranCache[key] = moranCache[key] || moranI(key));

  /* ------------------------------------------------- geometri & proyeksi */
  // Polylabel (pole of inaccessibility), adaptasi ringkas algoritme Mapbox (ISC).
  function pointToSegDistSq(px, py, a, b) {
    let x = a[0], y = a[1], dx = b[0] - x, dy = b[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; }
    }
    dx = px - x; dy = py - y; return dx * dx + dy * dy;
  }
  function pointToPolygonDist(x, y, polygon) {
    let inside = false, minDistSq = Infinity;
    for (const ring of polygon) for (let i = 0, len = ring.length, j = len - 1; i < len; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > y) !== (b[1] > y) && (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])) inside = !inside;
      minDistSq = Math.min(minDistSq, pointToSegDistSq(x, y, a, b));
    }
    return (inside ? 1 : -1) * Math.sqrt(minDistSq);
  }
  function polylabel(polygon, precision = 0.002) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of polygon[0]) { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
    const w = maxX - minX, h = maxY - minY, cellSize = Math.min(w, h);
    if (cellSize === 0) return [minX, minY];
    const Cell = (x, y, hh) => { const d = pointToPolygonDist(x, y, polygon); return { x, y, h: hh, d, max: d + hh * Math.SQRT2 }; };
    const queue = [];
    for (let x = minX; x < maxX; x += cellSize) for (let y = minY; y < maxY; y += cellSize) queue.push(Cell(x + cellSize / 2, y + cellSize / 2, cellSize / 2));
    let best = Cell(minX + w / 2, minY + h / 2, 0);
    let guard = 0;
    while (queue.length && guard++ < 20000) {
      queue.sort((a, b) => a.max - b.max);
      const cell = queue.pop();
      if (cell.d > best.d) best = cell;
      if (cell.max - best.d <= precision) continue;
      const hh = cell.h / 2;
      queue.push(Cell(cell.x - hh, cell.y - hh, hh), Cell(cell.x + hh, cell.y - hh, hh), Cell(cell.x - hh, cell.y + hh, hh), Cell(cell.x + hh, cell.y + hh, hh));
    }
    return [best.x, best.y];
  }
  function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] + r[i][0]) * (r[j][1] - r[i][1]); return Math.abs(a / 2); }
  let gMinX = Infinity, gMinY = Infinity, gMaxX = -Infinity, gMaxY = -Infinity;
  rows.forEach(r => {
    let big = null, bigA = -1, minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    r.feature.geometry.coordinates.forEach(poly => {
      const a = ringArea(poly[0]); if (a > bigA) { bigA = a; big = poly; }
      poly[0].forEach(([x, y]) => { if (x < minX) minX = x; if (y < minY) minY = y; if (x > maxX) maxX = x; if (y > maxY) maxY = y; });
    });
    r.bbox = [minX, minY, maxX, maxY];
    const [lx, ly] = polylabel(big);
    r.label = { lon: lx, lat: ly };
    gMinX = Math.min(gMinX, minX); gMinY = Math.min(gMinY, minY); gMaxX = Math.max(gMaxX, maxX); gMaxY = Math.max(gMaxY, maxY);
  });
  const bounds = [[gMinY, gMinX], [gMaxY, gMaxX]];

  // Proyeksi equirectangular ber-skala cos(lat) untuk SVG (cukup akurat pada skala provinsi)
  const SVG_W = 1000;
  const lat0 = (gMinY + gMaxY) / 2, kx = Math.cos(lat0 * Math.PI / 180);
  const sc = SVG_W / ((gMaxX - gMinX) * kx);
  const SVG_H = Math.round((gMaxY - gMinY) * sc);
  const project = (lon, lat) => [(lon - gMinX) * kx * sc, (gMaxY - lat) * sc];
  rows.forEach(r => {
    let d = '';
    r.feature.geometry.coordinates.forEach(poly => poly.forEach(ring => {
      let last = null, seg = '';
      ring.forEach(([lon, lat], i) => {
        const [x, y] = project(lon, lat);
        if (last && i < ring.length - 1 && Math.abs(x - last[0]) + Math.abs(y - last[1]) < 1.1) return;
        seg += (seg ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        last = [x, y];
      });
      d += seg + 'Z';
    }));
    r.svgPath = d;
    r.svgLabel = project(r.label.lon, r.label.lat);
  });

  /* ------------------------------------------------------------- referensi */
  const REFS = {
    bps2025a: { cite: 'BPS, 2025a', kind: 'data', apa: 'Badan Pusat Statistik. (2025a). <i>Data dan informasi kemiskinan kabupaten/kota tahun 2025</i> (No. Publikasi 04300.25011). BPS.', url: 'https://www.bps.go.id/id/publication/2025/11/28/f7534097ff9c717e794cd6e1/data-dan-informasi-kemiskinan-kabupaten--kota-tahun-2025.html' },
    bps2025b: { cite: 'BPS, 2025b', kind: 'data', apa: 'Badan Pusat Statistik. (2025b). <i>Penghitungan dan analisis kemiskinan makro di Indonesia 2025</i> (No. Publikasi 04300.25009). BPS.', url: 'https://www.bps.go.id/id/publication/2025/11/28/69563c639b0a87bb38837064/penghitungan-dan-analisis-kemiskinan-makro-di-indonesia-2025.html' },
    bps2025c: { cite: 'BPS, 2025c', kind: 'data', apa: 'Badan Pusat Statistik. (2025c, 5 November). <i>Tingkat Pengangguran Terbuka (TPT) sebesar 4,85 persen, rata-rata upah buruh sebesar 3,33 juta rupiah</i> [Berita Resmi Statistik No. 103/11/Th. XXVIII]. BPS.', url: 'https://www.bps.go.id/id/pressrelease/2025/11/05/2479/tingkat-pengangguran-terbuka--tpt--sebesar-4-85-persen--rata-rata-upah-buruh-sebesar-3-33-juta-rupiah-.html' },
    bpsjabar2023: { cite: 'BPS Provinsi Jawa Barat, 2023', kind: 'data', apa: 'Badan Pusat Statistik Provinsi Jawa Barat. (2023). <i>Proyeksi penduduk kabupaten/kota Provinsi Jawa Barat 2020–2035 hasil Sensus Penduduk 2020</i>. BPS Provinsi Jawa Barat.', url: 'https://jabar.bps.go.id/en/publication/2023/07/14/d4031a435da8b027c61d0be1/proyeksi-penduduk-kabupaten-kota-provinsi-jawa-barat-20202035-hasil-sensus-penduduk-2020.html' },
    bpsjabar2025: { cite: 'BPS Provinsi Jawa Barat, 2025', kind: 'data', apa: 'Badan Pusat Statistik Provinsi Jawa Barat. (2025). <i>Provinsi Jawa Barat dalam angka 2025</i>. BPS Provinsi Jawa Barat.', url: 'https://jabar.bps.go.id/' },
    bpskbb2025: { cite: 'BPS Kabupaten Bandung Barat, 2025', kind: 'data', apa: 'Badan Pusat Statistik Kabupaten Bandung Barat. (2025). <i>Kabupaten Bandung Barat dalam angka 2025</i>. BPS Kabupaten Bandung Barat.', url: 'https://bandungbaratkab.bps.go.id/en/publication/2025/02/28/ff276bb297716b59c35e5e12/bandung-barat-regency-in-figures-2025.html' },
    bpspgd2025: { cite: 'BPS Kabupaten Pangandaran, 2025', kind: 'data', apa: 'Badan Pusat Statistik Kabupaten Pangandaran. (2025). <i>Kabupaten Pangandaran dalam angka 2025</i> (No. Publikasi 32180.25001). BPS Kabupaten Pangandaran.', url: 'https://pangandarankab.bps.go.id/en/publication/2025/02/28/30ba75352349ccb9fe1d9d35/pangandaran-regency-in-figures-2025.html' },
    lillah2025: { cite: 'Lillah & Wijayaningrum, 2025', kind: 'lit', apa: 'Lillah, I. R. I., & Wijayaningrum, T. N. (2025). Pola pengelompokan spasial kemiskinan di Provinsi Jawa Barat. <i>Jurnal Riset Ilmu Ekonomi, 5</i>(2), 126–144.', url: 'https://doi.org/10.23969/jrie.v5i2.398' },
    sulistiyowati2025: { cite: 'Sulistiyowati et al., 2025', kind: 'lit', apa: 'Sulistiyowati, A., Masjkur, M., & Susetyo, B. (2025). Application of the spatial Durbin panel model and geographically weighted panel regression on poverty data in West Java Province. <i>Indonesian Journal of Statistics and Its Applications, 9</i>(2), 240–260.', url: 'https://doi.org/10.29244/ijsa.v9i2p240-260' },
    mendez2023: { cite: 'Mendez & Siregar, 2023', kind: 'lit', apa: 'Mendez, C., & Siregar, T. H. (2023). Regional unemployment dynamics in Indonesia: Serial persistence, spatial dependence, and common factors. <i>Letters in Spatial and Resource Sciences, 16</i>(1), Article 40.', url: 'https://doi.org/10.1007/s12076-023-00364-6' },
    oktafianto2019: { cite: 'Oktafianto et al., 2019', kind: 'lit', apa: 'Oktafianto, E. K., Achsani, N. A., & Irawan, T. (2019). The determinant of regional unemployment in Indonesia: The spatial Durbin models. <i>Signifikan: Jurnal Ilmu Ekonomi, 8</i>(2), 179–194.', url: 'https://doi.org/10.15408/sjie.v8i2.10124' },
    elhorst2003: { cite: 'Elhorst, 2003', kind: 'lit', apa: 'Elhorst, J. P. (2003). The mystery of regional unemployment differentials: Theoretical and empirical explanations. <i>Journal of Economic Surveys, 17</i>(5), 709–748.', url: 'https://doi.org/10.1046/j.1467-6419.2003.00211.x' },
    jalan2002: { cite: 'Jalan & Ravallion, 2002', kind: 'lit', apa: 'Jalan, J., & Ravallion, M. (2002). Geographic poverty traps? A micro model of consumption growth in rural China. <i>Journal of Applied Econometrics, 17</i>(4), 329–346.', url: 'https://doi.org/10.1002/jae.645' },
    kanbur2005: { cite: 'Kanbur & Venables, 2005', kind: 'lit', apa: 'Kanbur, R., & Venables, A. J. (Eds.). (2005). <i>Spatial inequality and development</i>. Oxford University Press.', url: 'https://doi.org/10.1093/0199278636.001.0001' },
    tobler1970: { cite: 'Tobler, 1970', kind: 'lit', apa: 'Tobler, W. R. (1970). A computer movie simulating urban growth in the Detroit region. <i>Economic Geography, 46</i>(sup1), 234–240.', url: 'https://doi.org/10.2307/143141' },
    anselin1995: { cite: 'Anselin, 1995', kind: 'lit', apa: 'Anselin, L. (1995). Local indicators of spatial association—LISA. <i>Geographical Analysis, 27</i>(2), 93–115.', url: 'https://doi.org/10.1111/j.1538-4632.1995.tb00338.x' },
    brewer2002: { cite: 'Brewer & Pickle, 2002', kind: 'lit', apa: 'Brewer, C. A., & Pickle, L. (2002). Evaluation of methods for classifying epidemiological data on choropleth maps in series. <i>Annals of the Association of American Geographers, 92</i>(4), 662–681.', url: 'https://doi.org/10.1111/1467-8306.00310' },
    harrower2003: { cite: 'Harrower & Brewer, 2003', kind: 'lit', apa: 'Harrower, M., & Brewer, C. A. (2003). ColorBrewer.org: An online tool for selecting colour schemes for maps. <i>The Cartographic Journal, 40</i>(1), 27–37.', url: 'https://doi.org/10.1179/000870403235002042' },
    segel2010: { cite: 'Segel & Heer, 2010', kind: 'lit', apa: 'Segel, E., & Heer, J. (2010). Narrative visualization: Telling stories with data. <i>IEEE Transactions on Visualization and Computer Graphics, 16</i>(6), 1139–1148.', url: 'https://doi.org/10.1109/TVCG.2010.179' }
  };
  const cite = (...keys) => '<span class="cite">(' + keys.map(k => `<a href="#ref-${k}" data-ref="${k}">${REFS[k].cite}</a>`).join('; ') + ')</span>';

  /* --------------------------------------------------------- interpretasi */
  function positionPhrase(rank, n) {
    if (rank === 1) return `<b>tertinggi</b> di antara ${n} wilayah dalam dataset`;
    if (rank === n) return `<b>terendah</b> di antara ${n} wilayah dalam dataset`;
    if (rank <= Math.round(n / 3)) return `<b>tertinggi ke-${rank}</b> dari ${n} wilayah (sepertiga teratas)`;
    if (rank > Math.round(2 * n / 3)) return `<b>terendah ke-${n - rank + 1}</b> dari ${n} wilayah (sepertiga terbawah)`;
    return `di <b>urutan ke-${rank}</b> dari ${n} wilayah (kelompok tengah)`;
  }
  function diffPhrase(v, ref, label) {
    const d = v - ref;
    if (Math.abs(d) < 0.1) return `hampir sama dengan ${label} (${fmt.pct(ref)})`;
    return `${fmt.pp(d)} ${d > 0 ? 'di atas' : 'di bawah'} ${label} (${fmt.pct(ref)})`;
  }
  const listNames = arr => {
    const n = arr.map(r => r.short);
    if (n.length <= 1) return n.join('');
    return n.slice(0, -1).join(', ') + ' dan ' + n[n.length - 1];
  };
  function neighborMean(r, key) { return r.neighbors.length ? mean(r.neighbors.map(n => n[key])) : NaN; }

  function quadrant(r) {
    const hp = r.poverty > stats.poverty.mean, ht = r.tpt > stats.tpt.mean;
    const code = (hp ? 'P' : 'p') + (ht ? 'T' : 't');
    const label = {
      PT: 'kemiskinan dan TPT sama-sama di atas rata-rata',
      Pt: 'kemiskinan di atas rata-rata, tetapi TPT di bawah rata-rata',
      pT: 'kemiskinan di bawah rata-rata, tetapi TPT di atas rata-rata',
      pt: 'kemiskinan dan TPT sama-sama di bawah rata-rata'
    }[code];
    const peers = rows.filter(x => x !== r && ((x.poverty > stats.poverty.mean) === hp) && ((x.tpt > stats.tpt.mean) === ht));
    return { code, label, peers };
  }
  function mostSimilar(r) {
    const zp = v => (v - stats.poverty.mean) / stats.poverty.sd, zt = v => (v - stats.tpt.mean) / stats.tpt.sd;
    let best = null, bd = Infinity;
    rows.forEach(x => { if (x === r) return; const d = (zp(x.poverty) - zp(r.poverty)) ** 2 + (zt(x.tpt) - zt(r.tpt)) ** 2; if (d < bd) { bd = d; best = x; } });
    return best;
  }

  function interpret(r) {
    const n = N, g = groupStats[r.kind], gLabel = r.kind === 'KOTA' ? 'rata-rata kelompok kota' : 'rata-rata kelompok kabupaten';
    const out = {};

    // Kemiskinan
    const per100p = Math.round(r.poverty);
    const nbP = neighborMean(r, 'poverty');
    let p = `Persentase penduduk miskin ${r.name} sebesar <b>${fmt.pct(r.poverty)}</b>, ${positionPhrase(r.rank_poverty, n)}. Nilai ini ${diffPhrase(r.poverty, stats.poverty.mean, 'rata-rata sederhana')} dan ${diffPhrase(r.poverty, g.poverty.mean, gLabel)}. Secara sederhana, sekitar ${per100p} dari setiap 100 penduduk berada di bawah garis kemiskinan ${cite('bps2025a')}.`;
    if (!isNaN(nbP)) {
      const d = r.poverty - nbP;
      p += ` Dibanding ${r.neighbors.length} wilayah yang berbatasan langsung (rata-rata ${fmt.pct(nbP)}), kemiskinan di wilayah ini ${Math.abs(d) < 0.25 ? 'relatif setara' : (d > 0 ? 'lebih tinggi ' : 'lebih rendah ') + fmt.pp(d)}.`;
    }
    out.poverty = p;

    // Ketenagakerjaan
    const nbT = neighborMean(r, 'tpt');
    let t = `Tingkat Pengangguran Terbuka (TPT) tercatat <b>${fmt.pct(r.tpt)}</b>, ${positionPhrase(r.rank_tpt, n)}; ${diffPhrase(r.tpt, stats.tpt.mean, 'rata-rata sederhana')}. Angka ini berarti sekitar ${Math.round(r.tpt)} dari setiap 100 orang <i>angkatan kerja</i> berstatus penganggur terbuka — penyebutnya angkatan kerja, bukan seluruh penduduk ${cite('bps2025c')}.`;
    if (!isNaN(nbT)) {
      const d = r.tpt - nbT;
      t += ` Terhadap wilayah tetangganya (rata-rata ${fmt.pct(nbT)}), TPT di sini ${Math.abs(d) < 0.25 ? 'relatif setara' : (d > 0 ? 'lebih tinggi ' : 'lebih rendah ') + fmt.pp(d)}.`;
    }
    if (r.kind === 'KOTA' && r.tpt > stats.tpt.mean) t += ` TPT kota yang relatif tinggi ini konsisten dengan pola nasional bahwa TPT di perkotaan lebih tinggi daripada di perdesaan ${cite('bps2025c')}; pola ini bersifat deskriptif, bukan penjelasan sebab-akibat.`;
    if (r.poverty > stats.poverty.mean && r.rank_tpt > Math.round(2 * n / 3)) t += ` Perlu dicatat, TPT yang relatif rendah di wilayah dengan kemiskinan di atas rata-rata tidak otomatis menandakan kondisi kerja yang baik: TPT hanya menghitung penganggur terbuka, sehingga pekerja informal atau setengah menganggur tetap tergolong bekerja ${cite('bps2025c')}.`;
    out.tpt = t;

    // Kependudukan
    const share = r.pop / totalPop * 100, ratio = r.pop / stats.pop.mean;
    let k = `Jumlah penduduk <b>${fmt.jiwa(r.pop)}</b>, ${positionPhrase(r.rank_pop, n).replace('tertinggi', 'terbesar').replace('terendah', 'terkecil')}. Wilayah ini menampung ${fmt.dec2(share)}% dari total penduduk 25 wilayah dataset, atau ${ratio >= 1 ? 'sekitar ' + fmt.times(ratio) + ' rata-rata wilayah' : 'sekitar ' + fmt.dec2(ratio) + ' kali rata-rata wilayah'} (${fmt.juta(stats.pop.mean)} jiwa).`;
    k += ` Pada skala ini, setiap 1 poin persen dari penduduk setara ±${fmt.int(r.pop / 100)} jiwa — sebabnya persentase yang sama dapat mewakili jumlah orang yang sangat berbeda antarwilayah.`;
    out.pop = k;

    // Posisi relatif
    const q = quadrant(r), sim = mostSimilar(r);
    let o = `Jika kemiskinan dan TPT dibaca bersama, ${r.short} berada pada kelompok <b>${q.label}</b>`;
    o += q.peers.length ? `, bersama ${q.peers.length} wilayah lain${q.peers.length <= 6 ? ' (' + listNames(q.peers) + ')' : ''}.` : ' — satu-satunya wilayah pada kelompok ini.';
    o += ` Profil kedua indikator yang paling mirip dimiliki <b>${sim.short}</b> (${fmt.pct(sim.poverty)} · ${fmt.pct(sim.tpt)}). Perbandingan ini menggambarkan posisi relatif, bukan hubungan sebab-akibat.`;
    out.overall = o;
    out.quadrant = q; out.similar = sim;
    return out;
  }

  /* ------------------------------------------------------------- pencarian */
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\bkab(upaten)?\.?\b/g, 'kabupaten').replace(/\s+/g, ' ').trim();
  function search(q, list = rows) {
    const nq = norm(q);
    if (!nq) return [...list].sort((a, b) => a.name.localeCompare(b.name, 'id'));
    return list
      .map(r => { const nn = norm(r.name), nb = norm(r.base); let s = -1; if (nn.startsWith(nq) || nb.startsWith(nq)) s = 0; else if (nn.includes(nq)) s = 1; return { r, s }; })
      .filter(x => x.s >= 0)
      .sort((a, b) => a.s - b.s || a.r.name.localeCompare(b.r.name, 'id'))
      .map(x => x.r);
  }

  global.JB = {
    version: '2.0.0',
    raw, rows, byId, bySlug, N, fmt, INDICATORS, IND_KEYS, stats, groups, groupStats, totalPop,
    CLASS_METHODS, getBreaks, classOf, colorOf, moran, bounds,
    svg: { width: SVG_W, height: SVG_H, project },
    REFS, cite, interpret, quadrant, mostSimilar, neighborMean, search, mean, median,
    missing: [
      { code: '3217', name: 'Kabupaten Bandung Barat', note: 'dimekarkan dari Kabupaten Bandung (2007)', ref: 'bpskbb2025' },
      { code: '3218', name: 'Kabupaten Pangandaran', note: 'dimekarkan dari Kabupaten Ciamis (2012)', ref: 'bpspgd2025' }
    ],
    provincialPopulationProjection2025: 50759000 // BPS Provinsi Jawa Barat (2023), proyeksi penduduk 2025
  };
})(window);
