/* ==========================================================================
   storymap.js — Bagian naratif StoryMap: hero, potret, metode, referensi,
   penutup, navigasi. Semua angka dihitung dari JB (data asli).
   ========================================================================== */
(function () {
  'use strict';
  const JB = window.JB;
  if (!JB) { document.body.insertAdjacentHTML('afterbegin', '<div style="background:#b4471b;color:#fff;padding:12px;text-align:center;position:relative;z-index:5000">Data tidak termuat. Jalankan folder melalui Live Server/hosting statis dan pastikan folder <b>dashboard/data</b> tidak dipindahkan.</div>'); return; }
  const { rows, fmt, INDICATORS, stats, N, groupStats } = JB;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const goExplore = id => { if (window.JBX) window.JBX.select(id); const s = document.getElementById('jelajahi'); if (s) s.scrollIntoView({ behavior: 'smooth' }); };

  /* --------------------------------------------------------- eksplorasi */
  const X = window.JBX && window.JBX.init({
    map: 'map', panel: 'panel', legend: 'mapLegend', classSelect: 'classSel', basemapBtn: 'basemapBtn', homeBtn: 'homeBtn', mapSel: 'mapSel', search: 'searchMain',
    scrollTarget: 'jelajahi', compareAnchor: 'bandingkan', anchor: 'jelajahi',
    compare: { bar: 'barChart', barTitle: 'barTitle', barSub: 'barSub', scatter: 'scatterChart', scatterNote: 'scatterNote', mini: 'miniMap', miniInfo: 'miniInfo', search: 'searchCmp' }
  });

  /* --------------------------------------------------------------- hero */
  (function hero() {
    const svg = $('#heroMap'); if (!svg || !window.JBX) return;
    const fig = svg.closest('figure'), tip = $('#heroTip'), cap = $('#heroCap'), sw = $('#heroSwitch');
    const m = window.JBX.svgMap(svg, {
      onClick: r => goExplore(r.id),
      onHover: (r, e) => {
        m.highlight(r ? r.id : null);
        if (!r) { tip.style.opacity = 0; return; }
        const ind = INDICATORS[cur], b = fig.getBoundingClientRect(), p = e.target.getBoundingClientRect();
        tip.innerHTML = `<b>${esc(r.name)}</b>${ind.short}: ${ind.format(r[cur])}`;
        tip.style.left = (p.left + p.width / 2 - b.left) + 'px'; tip.style.top = (p.top + p.height / 2 - b.top) + 'px'; tip.style.opacity = 1;
      }
    });
    const keys = ['poverty', 'tpt', 'pop'];
    let cur = 'poverty', auto = true, visible = true;
    sw.innerHTML = keys.map(k => `<button type="button" data-k="${k}" aria-pressed="false"><i style="background:${INDICATORS[k].palette[3]}"></i>${INDICATORS[k].short}</button>`).join('');
    function paint(k) {
      cur = k; const ind = INDICATORS[k];
      m.fill(r => JB.colorOf(k, r[k]));
      $$('button', sw).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
      const lo = k === 'pop' ? fmt.juta(stats.pop.min) : fmt.pct(stats[k].min), hi = k === 'pop' ? fmt.juta(stats.pop.max) : fmt.pct(stats[k].max);
      cap.innerHTML = `<span><b>${ind.label}</b> · ${ind.source}<br>Klik wilayah untuk membuka profilnya</span><span class="hero-ramp"><span>${lo}</span><span class="r">${ind.palette.map(c => `<i style="background:${c}"></i>`).join('')}</span><span>${hi}</span></span>`;
    }
    sw.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; auto = false; paint(b.dataset.k); });
    fig.addEventListener('mouseenter', () => { auto = false; });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(svg);
    paint('poverty');
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(() => { if (auto && visible && !document.hidden) paint(keys[(keys.indexOf(cur) + 1) % 3]); }, 4200);
    $$('[data-bind="coverage"]').forEach(e => { e.textContent = `${N} dari 27 kabupaten/kota`; });
  })();

  /* ------------------------------------------------------------- potret */
  (function portrait() {
    const grid = $('#statGrid'); if (!grid) return;
    const strip = key => {
      const s = stats[key], span = s.max - s.min, f = key === 'pop' ? v => fmt.juta(v) : fmt.pct;
      const dots = rows.map(r => `<button type="button" class="dot" data-id="${r.id}" style="left:${((r[key] - s.min) / span * 100).toFixed(2)}%;background:${JB.colorOf(key, r[key])}" title="${esc(r.name)}: ${key === 'pop' ? fmt.jiwa(r.pop) : fmt.pct(r[key])}" aria-label="${esc(r.name)}"></button>`).join('');
      return `<div class="strip">${dots}<span class="mean" style="left:${((s.mean - s.min) / span * 100).toFixed(2)}%" title="Rata-rata sederhana"></span><div class="ends"><span>${esc(s.minRow.short)} · ${f(s.min)}</span><span>${f(s.max)} · ${esc(s.maxRow.short)}</span></div></div>`;
    };
    const cov = N / 27, R = 26, C = 2 * Math.PI * R;
    const share = JB.totalPop / JB.provincialPopulationProjection2025 * 100;
    grid.innerHTML = `
      <article class="card stat reveal">
        <div class="lbl"><i style="background:var(--navy)"></i>Cakupan wilayah</div>
        <div class="big num">${N}<small>/ 27</small></div>
        <div class="coverage">
          <svg class="ring" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" fill="none" stroke="#e3ebf1" stroke-width="9"/><circle cx="32" cy="32" r="${R}" fill="none" stroke="#174b70" stroke-width="9" stroke-dasharray="${(C * cov).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)" stroke-linecap="round"/><text x="32" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="#102b46">${Math.round(cov * 100)}%</text></svg>
          <div class="cov-list">${groupStats.KABUPATEN.pop.n} kabupaten · ${groupStats.KOTA.pop.n} kota.<br>Belum tercakup: <b>${JB.missing.map(m => m.name.replace('Kabupaten', 'Kab.')).join('</b> dan <b>')}</b>. <a href="#cakupan">Rinciannya →</a></div>
        </div>
      </article>
      <article class="card stat reveal">
        <div class="lbl"><i style="background:${INDICATORS.pop.palette[3]}"></i>Total penduduk</div>
        <div class="big num">${fmt.dec2(JB.totalPop / 1e6)}<small>juta jiwa</small></div>
        <div class="sub">Jumlah <code>JML_PDDK</code> ${N} wilayah (${fmt.int(JB.totalPop)} jiwa) · setara ±${fmt.dec1(share)}% proyeksi penduduk Jawa Barat 2025.</div>
        ${strip('pop')}
      </article>
      <article class="card stat reveal">
        <div class="lbl"><i style="background:${INDICATORS.poverty.palette[3]}"></i>Rata-rata penduduk miskin</div>
        <div class="big num">${fmt.dec2(stats.poverty.mean)}<small>%</small></div>
        <div class="sub">Rata-rata sederhana · median ${fmt.pct(stats.poverty.median)} · tertimbang penduduk ${fmt.pct(stats.povertyWeighted)}.</div>
        ${strip('poverty')}
      </article>
      <article class="card stat reveal">
        <div class="lbl"><i style="background:${INDICATORS.tpt.palette[3]}"></i>Rata-rata TPT</div>
        <div class="big num">${fmt.dec2(stats.tpt.mean)}<small>%</small></div>
        <div class="sub">Rata-rata sederhana · median ${fmt.pct(stats.tpt.median)} · Sakernas Agustus 2025.</div>
        ${strip('tpt')}
      </article>`;
    grid.addEventListener('click', e => { const d = e.target.closest('.dot'); if (d) goExplore(d.dataset.id); });
    const note = $('#statNote');
    if (note) note.innerHTML = `<b>Cara membaca.</b> Setiap titik pada garis adalah satu kabupaten/kota (klik untuk membuka profilnya); garis tegak = rata-rata. <b>Rata-rata sederhana</b> = jumlah nilai ${N} wilayah ÷ ${N}, sehingga setiap wilayah berbobot sama. <b>Rata-rata tertimbang penduduk</b> hanya dihitung untuk kemiskinan, Σ(penduduk × % miskin) ÷ Σ penduduk. TPT tidak ditimbang dengan jumlah penduduk karena penyebutnya adalah angkatan kerja, yang tidak tersedia dalam dataset. Angka resmi tingkat provinsi dari BPS dihitung untuk 27 kabupaten/kota dengan penimbang survei, sehingga tidak sama dengan ringkasan ini.`;
  })();

  /* -------------------------------------------------- metode & referensi */
  (function method() {
    $$('[data-bind="kindFix"]').forEach(e => { e.innerHTML = rows.filter(r => r.kindCorrected).map(r => `${r.name} (“${esc(r.rawKind)}”)`).join(' dan '); });
    $$('[data-bind="totalPop"]').forEach(e => { e.textContent = fmt.int(JB.totalPop); });
    $$('[data-bind="gapPop"]').forEach(e => { e.textContent = fmt.juta(JB.provincialPopulationProjection2025 - JB.totalPop); });
    $$('[data-bind="nKab"]').forEach(e => { e.textContent = groupStats.KABUPATEN.pop.n; });
    $$('[data-bind="nKota"]').forEach(e => { e.textContent = groupStats.KOTA.pop.n; });
    const lists = { data: $('#refsData'), lit: $('#refsLit') };
    const entries = Object.entries(JB.REFS).sort((a, b) => a[1].apa.replace(/<[^>]+>/g, '').localeCompare(b[1].apa.replace(/<[^>]+>/g, ''), 'id'));
    entries.forEach(([k, r]) => { const ol = lists[r.kind]; if (ol) ol.insertAdjacentHTML('beforeend', `<li id="ref-${k}">${r.apa} <a href="${r.url}" target="_blank" rel="noopener">${r.url.replace(/^https?:\/\//, '')}</a></li>`); });
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#ref-"]'); if (!a) return;
      const li = document.getElementById(a.getAttribute('href').slice(1)); if (!li) return;
      e.preventDefault(); li.scrollIntoView({ behavior: 'smooth', block: 'center' });
      li.classList.add('flash'); setTimeout(() => li.classList.remove('flash'), 1800);
    });
  })();

  /* ------------------------------------------------------------ penutup */
  (function closing() {
    const grid = $('#closeGrid'); if (!grid) return;
    const card = (key, text) => {
      const s = stats[key], ind = INDICATORS[key], ratio = s.max / s.min;
      const f = key === 'pop' ? fmt.jiwa : fmt.pct;
      const gap = key === 'pop' ? `selisih ${fmt.juta(s.max - s.min)} jiwa` : `selisih ${fmt.dec2(s.max - s.min)} poin`;
      return `<article class="card range-card reveal"><div class="rh"><i style="background:${ind.palette[3]}"></i>${ind.label}</div>
        <div class="ratio num">${fmt.times(ratio)}<small>${gap}</small></div><p class="chart-note" style="margin:0">${text(ratio)}</p>
        <div class="ends"><div data-id="${s.maxRow.id}">${key === 'pop' ? 'Terbesar' : 'Tertinggi'}<b>${esc(s.maxRow.short)}</b><strong class="num">${f(s.max)}</strong></div><div data-id="${s.minRow.id}">${key === 'pop' ? 'Terkecil' : 'Terendah'}<b>${esc(s.minRow.short)}</b><strong class="num">${f(s.min)}</strong></div></div></article>`;
    };
    grid.innerHTML =
      card('poverty', r => `Persentase penduduk miskin tertinggi sekitar ${fmt.dec1(r)} kali nilai terendah: variasi kemiskinan antarwilayah sangat lebar untuk satu provinsi.`) +
      card('tpt', r => `Rentang TPT lebih sempit (±${fmt.dec1(r)} kali), tetapi wilayah dengan TPT tinggi tidak sama dengan wilayah berkemiskinan tinggi.`) +
      card('pop', r => `Skala penduduk berbeda sekitar ${fmt.int(r)} kali — satu poin persen di wilayah terbesar mewakili jauh lebih banyak orang.`);
    grid.addEventListener('click', e => { const d = e.target.closest('[data-id]'); if (d) goExplore(d.dataset.id); });

    const top5 = k => { const l = [...rows].sort((a, b) => b[k] - a[k]).slice(0, 5).map(r => r.short); return l.slice(0, -1).join(', ') + ' dan ' + l[4]; };
    $$('[data-bind="topPov"]').forEach(e => { e.textContent = top5('poverty'); });
    $$('[data-bind="topTpt"]').forEach(e => { e.textContent = top5('tpt'); });
    const gb = $('#groupBars');
    if (gb) {
      gb.innerHTML = ['poverty', 'tpt', 'pop'].map(k => {
        const ind = INDICATORS[k], a = groupStats.KABUPATEN[k].mean, b = groupStats.KOTA[k].mean, mx = Math.max(a, b);
        const f = k === 'pop' ? v => fmt.juta(v) : fmt.pct;
        return `<div class="gr"><b style="color:var(--navy)">${ind.label}</b>
          <div><span>Kabupaten</span><span class="track"><span style="width:${(a / mx * 100).toFixed(1)}%;background:${ind.palette[4]}"></span></span><span class="val">${f(a)}</span></div>
          <div><span>Kota</span><span class="track"><span style="width:${(b / mx * 100).toFixed(1)}%;background:${ind.palette[2]}"></span></span><span class="val">${f(b)}</span></div></div>`;
      }).join('');
      const gn = $('#groupNote');
      const pk = groupStats.KABUPATEN.poverty.mean, pc = groupStats.KOTA.poverty.mean, tk = groupStats.KABUPATEN.tpt.mean, tc = groupStats.KOTA.tpt.mean;
      if (gn) gn.innerHTML = `Rata-rata kemiskinan kabupaten (${fmt.pct(pk)}) ${pk > pc ? 'lebih tinggi' : 'lebih rendah'} daripada kota (${fmt.pct(pc)}), sementara rata-rata TPT kota (${fmt.pct(tc)}) ${tc > tk ? 'lebih tinggi' : 'lebih rendah'} daripada kabupaten (${fmt.pct(tk)}). Tetapi variasi di dalam kelompok tetap besar: Kota Tasikmalaya (${fmt.pct(JB.byId.get('3278').poverty)}) dan Kota Cirebon (${fmt.pct(JB.byId.get('3274').poverty)}) memiliki kemiskinan di atas rata-rata kabupaten.`;
    }

    const mo = $('#moranBox');
    if (mo) {
      const lbl = { poverty: 'Kemiskinan', tpt: 'TPT', pop: 'Penduduk' };
      mo.innerHTML = ['poverty', 'tpt', 'pop'].map(k => { const m = JB.moran(k); return `<div><b class="num">${fmt.dec2(m.I)}</b><span>${lbl[k]} · pseudo-p ${m.p <= 0.001 ? '≤ 0,001' : m.p.toFixed(3).replace('.', ',')}${m.p <= 0.05 ? ' · mengelompok' : ' · tidak signifikan'}</span></div>`; }).join('');
      const s = stats.poverty;
      const lag = r => JB.neighborMean(r, 'poverty');
      const hh = rows.filter(r => r.poverty > s.mean && lag(r) > s.mean).sort((a, b) => (b.poverty - s.mean) * (lag(b) - s.mean) - (a.poverty - s.mean) * (lag(a) - s.mean)).slice(0, 6);
      const ll = rows.filter(r => r.poverty < s.mean && lag(r) < s.mean).sort((a, b) => (b.poverty - s.mean) * (lag(b) - s.mean) - (a.poverty - s.mean) * (lag(a) - s.mean)).slice(0, 6);
      const names = a => a.map(r => `<a href="#jelajahi" data-id="${r.id}">${esc(r.short)}</a>`).join(', ');
      const mn = $('#moranNote');
      if (mn) mn.innerHTML = `Moran's I mengukur apakah wilayah bernilai mirip cenderung berdekatan ${JB.cite('anselin1995')}. Untuk kemiskinan, wilayah dengan nilai tinggi yang dikelilingi tetangga bernilai tinggi antara lain ${names(hh)}; nilai rendah yang dikelilingi nilai rendah antara lain ${names(ll)}. Pola ini sejalan dengan temuan klaster kemiskinan Jawa Barat data 2024 ${JB.cite('lillah2025')}. Catatan: dihitung dengan ketetanggaan <i>queen</i> dari ${N} poligon (999 permutasi), termasuk batas Kab. Bandung dan Ciamis sebelum pemekaran.`;
      mn && mn.addEventListener('click', e => { const a = e.target.closest('[data-id]'); if (a) { e.preventDefault(); goExplore(a.dataset.id); } });
    }
  })();

  /* ----------------------------------------------------------- navigasi */
  (function nav() {
    const top = $('#topbar'), bar = $('#progressBar'), links = $$('#nav a'), toggle = $('#navToggle'), navEl = $('#nav');
    const onScroll = () => {
      const y = window.scrollY, h = document.documentElement.scrollHeight - window.innerHeight;
      top.classList.toggle('solid', y > 30);
      if (bar) bar.style.width = (h > 0 ? y / h * 100 : 0) + '%';
    };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    if (toggle) toggle.addEventListener('click', () => { const o = navEl.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(o)); });
    links.forEach(a => a.addEventListener('click', () => navEl.classList.remove('open')));
    if ('IntersectionObserver' in window) {
      const secs = links.map(a => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
      const io = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id)); });
      }, { rootMargin: '-45% 0px -50% 0px' });
      secs.forEach(s => io.observe(s));
      const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { threshold: .12 });
      $$('.reveal').forEach(el => rv.observe(el));
    } else $$('.reveal').forEach(el => el.classList.add('in'));
  })();
})();
