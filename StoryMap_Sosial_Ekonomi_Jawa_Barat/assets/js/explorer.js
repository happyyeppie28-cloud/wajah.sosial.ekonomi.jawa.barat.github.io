/* ==========================================================================
   explorer.js — Eksplorasi wilayah: peta Leaflet, panel detail, grafik
   perbandingan, mini-map, pencarian, filter, dan sinkronisasi URL (#hash).
   Dipakai oleh StoryMap (index.html) dan Dasbor (dashboard/index.html).
   Semua angka dibaca dari JB (data-core.js) → konsisten di peta, grafik, panel.
   ========================================================================== */
(function (global) {
  'use strict';
  const JB = global.JB;
  if (!JB) return;
  const { rows, byId, bySlug, fmt, INDICATORS, stats, N } = JB;

  /* ------------------------------------------------------------ utilitas */
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isMobile = () => window.matchMedia('(max-width: 980px)').matches;
  const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

  /* ---------------------------------------------------------------- state */
  const state = { ind: 'poverty', filter: 'ALL', sel: null, cls: 'jenks', sort: 'desc', q: '' };
  const subs = [];
  let cfg = {};
  function set(patch, opts = {}) {
    const prev = Object.assign({}, state);
    Object.assign(state, patch);
    if (state.sel && !passes(byId.get(state.sel))) state.sel = null;
    subs.forEach(fn => fn(state, prev, opts));
    if (!opts.fromHash) writeHash(!!opts.push);
    updateCarry();
  }
  const passes = r => !!r && (state.filter === 'ALL' || r.kind === state.filter);
  const filtered = () => rows.filter(passes);
  const sel = () => (state.sel ? byId.get(state.sel) : null);

  /* ----------------------------------------------------------------- hash */
  function readHash() {
    const h = location.hash.replace(/^#/, '');
    if (!/(^|&)(wilayah|indikator)=/.test(h)) return null;
    const p = new URLSearchParams(h);
    const r = p.get('wilayah') ? (bySlug.get(p.get('wilayah')) || byId.get(p.get('wilayah'))) : null;
    const ind = INDICATORS[p.get('indikator')] ? p.get('indikator') : null;
    return { sel: r ? r.id : null, ind };
  }
  function paramHash() {
    const parts = [];
    if (state.sel) parts.push('wilayah=' + byId.get(state.sel).slug);
    if (state.ind !== 'poverty') parts.push('indikator=' + state.ind);
    return parts.length ? '#' + parts.join('&') : '';
  }
  function updateCarry() { const h = paramHash(); $$('a[data-carry-hash]').forEach(a => { a.href = a.dataset.base + h; }); }
  function writeHash(push) {
    const h = paramHash();
    if (cfg.useHash === false) return;
    if (!h) {
      if (readHash()) history.replaceState(null, '', location.pathname + location.search + (cfg.anchor ? '#' + cfg.anchor : ''));
      return;
    }
    if (location.hash === h) return;
    const url = location.pathname + location.search + h;
    if (push) history.pushState({ jb: 1 }, '', url); else history.replaceState({ jb: 1 }, '', url);
  }
  function applyHash(fromLoad) {
    const h = readHash();
    if (!h) { if (!fromLoad && state.sel) set({ sel: null }, { fromHash: true }); return false; }
    set({ sel: h.sel, ind: h.ind || state.ind }, { fromHash: true, fly: true });
    return true;
  }

  /* -------------------------------------------------------------- Chart.js */
  function chartDefaults() {
    if (!global.Chart) return;
    const C = global.Chart;
    C.defaults.font.family = 'Inter, "Segoe UI", system-ui, sans-serif';
    C.defaults.font.size = 11;
    C.defaults.color = '#627a8d';
    C.defaults.plugins.tooltip.backgroundColor = '#102b46';
    C.defaults.plugins.tooltip.padding = 10;
    C.defaults.plugins.tooltip.cornerRadius = 8;
    C.defaults.plugins.tooltip.titleFont = { weight: '700', size: 12 };
    C.defaults.animation.duration = 450;
    C.register({
      id: 'refLines',
      afterDatasetsDraw(chart, args, o) {
        if (!o || (o.x == null && o.y == null)) return;
        const { ctx, chartArea: a, scales } = chart;
        ctx.save(); ctx.setLineDash([5, 4]); ctx.lineWidth = 1.2; ctx.strokeStyle = o.color || '#102b46'; ctx.fillStyle = o.color || '#102b46';
        ctx.font = '600 10px Inter, sans-serif';
        const xs = scales[o.xScale || 'x'], ys = scales[o.yScale || 'y'];
        if (o.x != null && xs) { const x = xs.getPixelForValue(o.x); ctx.beginPath(); ctx.moveTo(x, a.top); ctx.lineTo(x, a.bottom); ctx.stroke(); if (o.xLabel) { ctx.textAlign = 'left'; ctx.fillText(o.xLabel, x + 4, a.bottom - 6); } }
        if (o.y != null && ys) { const y = ys.getPixelForValue(o.y); ctx.beginPath(); ctx.moveTo(a.left, y); ctx.lineTo(a.right, y); ctx.stroke(); if (o.yLabel) { ctx.textAlign = 'right'; ctx.fillText(o.yLabel, a.right - 2, y - 4); } }
        if (o.corners) {
          ctx.setLineDash([]); ctx.fillStyle = 'rgba(98,122,141,.75)'; ctx.font = '600 9.5px Inter, sans-serif';
          const c = o.corners;
          ctx.textAlign = 'left'; ctx.fillText(c.tl, a.left + 6, a.top + 12); ctx.fillText(c.bl, a.left + 6, a.bottom - 6);
          ctx.textAlign = 'right'; ctx.fillText(c.tr, a.right - 6, a.top + 12); ctx.fillText(c.br, a.right - 6, a.bottom - 6);
        }
        ctx.restore();
      }
    });
  }

  /* --------------------------------------------------------------- SVG map */
  function svgMap(svg, opts = {}) {
    const NS = 'http://www.w3.org/2000/svg';
    svg.setAttribute('viewBox', `0 0 ${JB.svg.width} ${JB.svg.height}`);
    svg.innerHTML = '';
    const g = document.createElementNS(NS, 'g'); svg.appendChild(g);
    const paths = new Map();
    const order = [...rows].sort((a, b) => (a.kind === 'KOTA') - (b.kind === 'KOTA')); // kota di atas
    order.forEach(r => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', r.svgPath); p.dataset.id = r.id;
      const t = document.createElementNS(NS, 'title'); t.textContent = r.name; p.appendChild(t);
      if (opts.onClick) p.addEventListener('click', () => opts.onClick(r));
      if (opts.onHover) { p.addEventListener('mouseenter', e => opts.onHover(r, e)); p.addEventListener('mouseleave', e => opts.onHover(null, e)); }
      g.appendChild(p); paths.set(r.id, p);
    });
    const hl = document.createElementNS(NS, 'path'); hl.setAttribute('class', 'hl'); svg.appendChild(hl);
    return {
      svg, paths,
      fill(fn) { paths.forEach((p, id) => p.setAttribute('fill', fn(byId.get(id)))); },
      each(fn) { paths.forEach((p, id) => fn(p, byId.get(id))); },
      highlight(id) { hl.setAttribute('d', id ? byId.get(id).svgPath : ''); }
    };
  }

  /* ------------------------------------------------------------------ map */
  let map, geoLayer, hlGroup, hoverGroup, labelGroup, basemap, basemapOn = true;
  const layerById = new Map();

  function styleFor(r) {
    if (!passes(r)) return { fillColor: '#e9eff4', fillOpacity: .85, color: '#ffffff', weight: 1, opacity: 1 };
    const dimmed = state.sel && state.sel !== r.id;
    return { fillColor: JB.colorOf(state.ind, r[state.ind], state.cls), fillOpacity: dimmed ? .7 : .92, color: '#ffffff', weight: r.kind === 'KOTA' ? 1 : 1.4, opacity: 1 };
  }
  function tipHtml(r) {
    const ind = INDICATORS[state.ind];
    return `<b>${esc(r.name)}</b><br><span class="v" style="color:${ind.accent}">${ind.format(r[state.ind])}</span> <small>${ind.short} · peringkat ${r['rank_' + state.ind]}/${N}</small><br><small>Klik untuk profil lengkap</small>`;
  }
  // Kota (enclave kecil) diletakkan di atas kabupaten sekali saat inisialisasi.
  // Sorotan hover/terpilih digambar di pane terpisah sehingga urutan poligon
  // tidak pernah diubah saat hover (mencegah loop mouseover & klik yang hilang).
  function kotaFront() { layerById.forEach((l, id) => { if (byId.get(id).kind === 'KOTA') l.bringToFront(); }); }
  function hoverOutline(r) {
    if (!hoverGroup) return;
    hoverGroup.clearLayers();
    if (r) L.geoJSON(r.feature, { pane: 'hoverPane', interactive: false, style: { color: '#102b46', weight: 3, opacity: .95, fill: false } }).addTo(hoverGroup);
  }

  function initMap() {
    const elMap = document.getElementById(cfg.map);
    if (!elMap || !global.L) return;
    map = L.map(elMap, { zoomSnap: .25, zoomDelta: .5, minZoom: 7, maxZoom: 13, maxBounds: L.latLngBounds(JB.bounds).pad(.8), worldCopyJump: false });
    [['hoverPane', 450], ['selPane', 460], ['labels', 640]].forEach(([n, z]) => { map.createPane(n); map.getPane(n).style.zIndex = z; map.getPane(n).style.pointerEvents = 'none'; });
    basemap = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a> · Batas: BAKOSURTANAL/BPS (layer QGIS2Web)' }).addTo(map);
    geoLayer = L.geoJSON(JB.raw, {
      style: f => styleFor(byId.get(String(f.properties.STATISTIK))),
      onEachFeature: (f, layer) => {
        const r = byId.get(String(f.properties.STATISTIK));
        layerById.set(r.id, layer);
        layer.bindTooltip('', { sticky: true, className: 'rtip', direction: 'top', offset: [0, -10], opacity: 1 });
        layer.on('mouseover', () => {
          if (!passes(r)) { layer.setTooltipContent(`<b>${esc(r.name)}</b><br><small>Di luar filter “${state.filter === 'KOTA' ? 'Kota' : 'Kabupaten'}”</small>`); return; }
          layer.setTooltipContent(tipHtml(r));
          layer.setStyle({ fillOpacity: .97 });
          hoverOutline(r);
          hideHint();
        });
        layer.on('mouseout', () => { layer.setStyle(styleFor(r)); hoverOutline(null); });
        layer.on('click', () => { if (passes(r)) set({ sel: r.id }, { push: true, source: 'map' }); });
      }
    }).addTo(map);
    kotaFront();
    labelGroup = L.layerGroup().addTo(map);
    rows.forEach(r => {
      const txt = r.kind === 'KOTA' ? r.name : r.base;
      const m = L.marker([r.label.lat, r.label.lon], { pane: 'labels', interactive: false, keyboard: false, icon: L.divIcon({ className: 'rlabel ' + (r.kind === 'KOTA' ? 'kota' : 'kab'), html: `<span>${esc(txt)}</span>`, iconSize: [0, 0] }) });
      m._jbRow = r; labelGroup.addLayer(m);
    });
    hlGroup = L.featureGroup().addTo(map);
    hoverGroup = L.featureGroup().addTo(map);
    fitHome(false);
    map.on('zoomend', updateLabels);
    updateLabels();
    setTimeout(() => map.invalidateSize(), 200);
    window.addEventListener('resize', () => map.invalidateSize());
  }
  function fitHome(anim = true) { if (map) map.fitBounds(JB.bounds, { padding: isMobile() ? [8, 8] : [20, 20], animate: anim }); }
  function updateLabels() {
    if (!map) return;
    const z = map.getZoom(), c = map.getContainer();
    c.classList.toggle('show-kab', z >= (isMobile() ? 8.5 : 8.25));
    c.classList.toggle('show-kota', z >= 9.5);
    labelGroup.eachLayer(m => {
      const r = m._jbRow, el = m.getElement(); if (!el) return;
      const dark = passes(r) && JB.classOf(r[state.ind], JB.getBreaks(state.ind, state.cls)) >= 3;
      el.classList.toggle('dark', dark);
      el.style.opacity = passes(r) ? 1 : .35;
    });
  }
  function restyleMap() {
    if (!geoLayer) return;
    layerById.forEach((l, id) => l.setStyle(styleFor(byId.get(id))));
    updateLabels();
  }
  function highlightMap(r, fly) {
    if (!map) return;
    hlGroup.clearLayers();
    if (!r) return;
    L.geoJSON(r.feature, { pane: 'selPane', interactive: false, style: { color: '#102b46', weight: 7, opacity: .85, fill: false } }).addTo(hlGroup);
    L.geoJSON(r.feature, { pane: 'selPane', interactive: false, style: { color: '#ffc93c', weight: 3, opacity: 1, fill: false } }).addTo(hlGroup);
    if (fly) {
      const [x0, y0, x1, y1] = r.bbox;
      const pad = isMobile() ? [30, 30] : [70, 70];
      map.flyToBounds([[y0, x0], [y1, x1]], { padding: pad, maxZoom: r.kind === 'KOTA' ? 10.75 : 9.25, duration: .7 });
    }
  }
  function hideHint() { const h = $('#' + (cfg.hint || 'mapHint')); if (h) h.classList.add('hide'); }

  /* ---------------------------------------------------------------- legend */
  function legendRanges(key, method) {
    const ind = INDICATORS[key], b = JB.getBreaks(key, method), f = ind.legendFmt;
    const out = [];
    for (let i = 0; i < b.length - 1; i++) {
      const lo = b[i], hi = b[i + 1];
      const members = rows.filter(r => JB.classOf(r[key], b) === i);
      let txt;
      if (i === 0) txt = lo === hi ? f(hi) : `${f(lo)} – ${f(hi)}`;
      else txt = `> ${f(lo)} – ${f(hi)}`;
      out.push({ i, color: ind.palette[i], txt, members });
    }
    return out;
  }
  function renderLegend() {
    const box = document.getElementById(cfg.legend); if (!box) return;
    const ind = INDICATORS[state.ind];
    const unit = state.ind === 'pop' ? 'juta jiwa' : '%';
    const lr = legendRanges(state.ind, state.cls);
    box.innerHTML = `<div class="lt">${ind.label} (${unit})</div><div class="ls">${JB.CLASS_METHODS[state.cls].label} · 5 kelas · ${ind.source}</div>` +
      lr.map(c => `<div class="row" data-cls="${c.i}"><i style="background:${c.color}"></i><span class="num">${c.txt}</span><em>${c.members.length} wil.</em></div>`).join('') +
      (state.filter !== 'ALL' ? `<div class="na"><i></i>Di luar filter</div>` : '');
    $$('.row', box).forEach(rw => {
      rw.addEventListener('mouseenter', () => {
        const ci = +rw.dataset.cls, b = JB.getBreaks(state.ind, state.cls);
        layerById.forEach((l, id) => { const r = byId.get(id); if (passes(r)) l.setStyle({ fillOpacity: JB.classOf(r[state.ind], b) === ci ? .95 : .12 }); });
      });
      rw.addEventListener('mouseleave', restyleMap);
    });
  }

  /* ---------------------------------------------------------------- panel */
  let panelCharts = [];
  function destroyPanelCharts() { panelCharts.forEach(c => c.destroy()); panelCharts = []; }
  function navOrder() { return filtered().sort((a, b) => a.name.localeCompare(b.name, 'id')); }

  function renderPanel() {
    const box = document.getElementById(cfg.panel); if (!box) return;
    destroyPanelCharts();
    const r = sel();
    box.innerHTML = r ? detailHtml(r) : overviewHtml();
    box.scrollTop = 0;
    if (r) mountDetail(box, r); else mountOverview(box);
    const ms = document.getElementById(cfg.mapSel);
    if (ms) {
      ms.classList.toggle('show', !!r);
      const shell = ms.closest('.map-shell'); if (shell) shell.classList.toggle('has-sel', !!r);
      if (r) {
        ms.innerHTML = `<div class="ms-t"><b>${esc(r.name)}</b>${fmt.pct(r.poverty)} miskin · TPT ${fmt.pct(r.tpt)} · ${fmt.juta(r.pop)} jiwa</div><button type="button">Detail ↓</button>`;
        $('button', ms).onclick = () => box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  function overviewHtml() {
    const ind = INDICATORS[state.ind], list = filtered();
    const vals = list.map(r => r[state.ind]);
    const m = JB.mean(vals), md = JB.median(vals), mx = Math.max(...vals), mn = Math.min(...vals);
    const fl = state.filter === 'ALL' ? `${list.length} kabupaten/kota` : (state.filter === 'KOTA' ? `${list.length} kota` : `${list.length} kabupaten`);
    const f = state.ind === 'pop' ? (v => fmt.juta(v)) : ind.format;
    const sorted = [...list].sort((a, b) => b[state.ind] - a[state.ind]);
    const extra = state.ind === 'poverty' && state.filter === 'ALL' ? `<div><b class="num">${fmt.pct(stats.povertyWeighted)}</b><span>Tertimbang penduduk*</span></div>` : '';
    const sumBox = state.ind === 'pop' ? `<div><b class="num">${fmt.juta(JB.mean(vals) * list.length)}</b><span>Total penduduk</span></div>` : '';
    return `<div class="panel-inner p-overview">
      <span class="p-kind">Ringkasan · ${fl}</span>
      <h3 class="p-title" style="font-size:22px">${ind.label}</h3>
      <div class="ov-big">
        ${sumBox}<div><b class="num">${f(m)}</b><span>Rata-rata sederhana</span></div>${extra}
        <div><b class="num">${f(md)}</b><span>Median</span></div>
      </div>
      <div class="p-help"><span class="ic">i</span><div>Klik poligon pada peta, ketik nama di kolom pencarian, atau pilih dari daftar untuk membuka <b>profil lengkap</b> kabupaten/kota. Rentang nilai: <b class="num">${f(mn)} – ${f(mx)}</b>.</div></div>
      <div class="p-sec"><h4><span>Peringkat · tertinggi ke terendah</span><span>${ind.source}</span></h4>
        <ol class="rank-list">${sorted.map((r, i) => `<li tabindex="0" data-sel="${r.id}"><span class="n">${r['rank_' + state.ind]}</span><span>${esc(r.short)}</span><span class="bar"><span style="width:${(r[state.ind] / mx * 100).toFixed(1)}%;background:${JB.colorOf(state.ind, r[state.ind], state.cls)}"></span></span><span class="v">${state.ind === 'pop' ? fmt.juta(r.pop) : fmt.pct(r[state.ind])}</span></li>`).join('')}</ol>
      </div>
      ${extra ? `<p class="chart-note">* Σ(penduduk × % miskin) ÷ Σ penduduk — pendekatan jumlah penduduk miskin relatif terhadap total penduduk 25 wilayah. Peringkat dihitung terhadap ${N} wilayah.</p>` : `<p class="chart-note">Peringkat dihitung terhadap seluruh ${N} wilayah dalam dataset.</p>`}
    </div>`;
  }
  function mountOverview(box) {
    $$('[data-sel]', box).forEach(li => {
      li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set({ sel: li.dataset.sel }, { push: true, fly: true, source: 'list' }); } });
    });
  }

  function tileHtml(r, key) {
    const ind = INDICATORS[key], v = r[key], s = stats[key], on = state.ind === key;
    const pos = ((v - s.min) / (s.max - s.min) * 100).toFixed(1), mpos = ((s.mean - s.min) / (s.max - s.min) * 100).toFixed(1);
    let diff;
    if (key === 'pop') { const ratio = v / s.mean; diff = `<span class="${ratio >= 1 ? 'up' : 'down'}">${ratio >= 1 ? '▲' : '▼'} ${fmt.dec2(ratio)}× rata-rata wilayah</span>`; }
    else { const d = v - s.mean; diff = Math.abs(d) < .05 ? `<span class="flat">≈ rata-rata</span>` : `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${fmt.dec2(Math.abs(d))} poin ${d > 0 ? 'di atas' : 'di bawah'} rata-rata</span>`; }
    const valHtml = key === 'pop' ? `${fmt.int(v)}<small>jiwa</small>` : `${fmt.dec2(v)}<small>%</small>`;
    const lo = key === 'pop' ? fmt.juta(s.min) : fmt.pct(s.min), hi = key === 'pop' ? fmt.juta(s.max) : fmt.pct(s.max);
    return `<div class="tile ${on ? 'on' : ''} ${key === 'pop' ? 'pop-tile' : ''}" data-ind="${key}" role="button" tabindex="0" style="--accent:${ind.accent};--g0:${ind.palette[0]};--g4:${ind.palette[4]}" title="Tampilkan ${ind.short} di peta">
      <div class="th"><span class="tl">${ind.label}</span><span class="rk">Peringkat <b>${r['rank_' + key]}</b>/${N}</span></div>
      <div class="tv num">${valHtml}</div>
      <div class="td">${diff}</div>
      <div class="gauge"><span class="m" style="left:${mpos}%" title="Rata-rata"></span><span class="v" style="left:${pos}%"></span></div>
      <div class="gauge-l"><span>min ${lo}</span><span>${ind.source}</span><span>maks ${hi}</span></div>
    </div>`;
  }

  function detailHtml(r) {
    const order = navOrder(), i = order.indexOf(r);
    const it = JB.interpret(r);
    const nb = r.neighbors.map(n => `<a data-sel="${n.id}" tabindex="0">${esc(n.short)}</a>`).join(', ') || '—';
    const ind = INDICATORS[state.ind];
    return `<div class="panel-inner" data-region="${r.id}">
      <div class="p-nav">
        <button type="button" data-act="back" title="Kembali ke ringkasan (Esc)">← Ringkasan</button>
        <div class="grp"><button type="button" data-act="prev" title="Wilayah sebelumnya, urut abjad (←)">‹ Sebelumnya</button><button type="button" data-act="next" title="Wilayah berikutnya, urut abjad (→)">Berikutnya ›</button></div>
      </div>
      <span class="p-kind">${r.kind === 'KOTA' ? 'Kota' : 'Kabupaten'} <span class="code">· Kode BPS ${r.id} · ${i + 1}/${order.length}</span></span>
      <h3 class="p-title">${esc(r.name)}</h3>
      <div class="p-id">
        <svg class="locator" aria-label="Lokasi ${esc(r.name)} di Jawa Barat"></svg>
        <dl>
          <dt>Posisi geografis</dt><dd class="num">${fmt.coordLat(r.label.lat)} · ${fmt.coordLon(r.label.lon)}<br><small style="color:var(--muted)">titik tengah visual poligon</small></dd>
          <dt>Berbatasan langsung (${r.neighbors.length})</dt><dd>${nb}</dd>
        </dl>
      </div>
      <div class="tiles">${['poverty', 'tpt', 'pop'].map(k => tileHtml(r, k)).join('')}</div>
      <div class="p-sec"><h4><span>Dibanding rata-rata</span><span style="text-transform:none;letter-spacing:0;font-weight:600">dalam %</span></h4><div class="chart-box"><canvas data-chart="compare"></canvas></div>
        <p class="chart-note">Jumlah penduduk dibandingkan pada kartu di atas karena satuannya (jiwa) berbeda dari persentase.</p></div>
      <div class="p-sec"><h4><span>Posisi di antara ${N} wilayah</span><span class="seg sm" data-seg="ind">${['poverty', 'tpt', 'pop'].map(k => `<button type="button" data-v="${k}" aria-pressed="${state.ind === k}">${INDICATORS[k].short}</button>`).join('')}</span></h4>
        <div class="chart-box sm"><canvas data-chart="rank"></canvas></div>
        <p class="chart-note">Batang diurutkan dari nilai ${state.ind === 'pop' ? 'terbesar' : 'tertinggi'}; garis putus-putus = rata-rata sederhana. Klik batang untuk berpindah wilayah.</p></div>
      <div class="p-sec"><h4>Interpretasi singkat</h4>
        <div class="interp">
          <article style="--c:${INDICATORS.poverty.accent}"><h5>Kondisi kemiskinan</h5><p>${it.poverty}</p></article>
          <article style="--c:${INDICATORS.tpt.accent}"><h5>Kondisi ketenagakerjaan</h5><p>${it.tpt}</p></article>
          <article style="--c:${INDICATORS.pop.accent}"><h5>Kondisi kependudukan</h5><p>${it.pop}</p></article>
          <article style="--c:#102b46"><h5>Posisi dibanding wilayah lain</h5><p>${it.overall}</p></article>
        </div>
      </div>
      ${r.notes.map(n => `<div class="note"><b>Catatan data.</b> ${n}</div>`).join('')}
      <div class="p-foot">
        <button type="button" data-act="share">🔗 Salin tautan wilayah</button>
        <button type="button" data-act="zoom">⌖ Fokuskan peta</button>
        ${cfg.compareAnchor ? `<a href="#${cfg.compareAnchor}" data-act="cmp">Bandingkan di grafik ↓</a>` : ''}
      </div>
      <p class="chart-note" style="margin-top:10px">Indikator aktif di peta: <b>${ind.label}</b>. Klik kartu indikator untuk mengganti layer peta.</p>
    </div>`;
  }

  function mountDetail(box, r) {
    // Locator
    const loc = $('svg.locator', box);
    if (loc) {
      const m = svgMap(loc, { onClick: x => { if (passes(x)) set({ sel: x.id }, { push: true, fly: true }); } });
      m.each((p, x) => { if (x.id === r.id) p.classList.add('on'); else if (r.neighbors.includes(x)) p.classList.add('nb'); });
      const on = m.paths.get(r.id); on.parentNode.appendChild(on);
    }
    // Navigasi & aksi (klik ditangani panelClick yang dipasang sekali di init)
    $$('[data-sel]', box).forEach(a => a.addEventListener('keydown', e => { if (e.key === 'Enter') set({ sel: a.dataset.sel }, { push: true, fly: true }); }));
    $$('.tile', box).forEach(t => t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set({ ind: t.dataset.ind }); } }));
    bindSegs(box);
    if (!global.Chart) return;
    // Grafik pembanding
    const g = JB.groupStats[r.kind];
    const nbP = JB.neighborMean(r, 'poverty'), nbT = JB.neighborMean(r, 'tpt');
    const c1 = new Chart($('[data-chart="compare"]', box), {
      type: 'bar',
      data: {
        labels: ['Kemiskinan', 'TPT'],
        datasets: [
          { label: r.short, data: [r.poverty, r.tpt], backgroundColor: [INDICATORS.poverty.palette[4], INDICATORS.tpt.palette[3]], borderRadius: 4, barPercentage: .9, categoryPercentage: .82 },
          { label: 'Rata-rata 25 wilayah', data: [stats.poverty.mean, stats.tpt.mean], backgroundColor: '#b9c9d6', borderRadius: 4, barPercentage: .9, categoryPercentage: .82 },
          { label: r.kind === 'KOTA' ? 'Rata-rata kota' : 'Rata-rata kabupaten', data: [g.poverty.mean, g.tpt.mean], backgroundColor: '#dce6ee', borderRadius: 4, barPercentage: .9, categoryPercentage: .82 },
          { label: 'Rata-rata tetangga', data: [nbP, nbT], backgroundColor: '#ffffff', borderColor: '#8aa3b6', borderWidth: 1.5, borderRadius: 4, barPercentage: .9, categoryPercentage: .82 }
        ]
      },
      options: {
        indexAxis: 'y', responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, boxHeight: 10, padding: 8, font: { size: 10.5 } } }, tooltip: { callbacks: { label: c => `${c.dataset.label}: ${fmt.pct(c.raw)}` } } },
        scales: { x: { beginAtZero: true, grid: { color: '#eef3f7' }, ticks: { callback: v => v + '%' } }, y: { grid: { display: false }, ticks: { font: { weight: '700', size: 11.5 }, color: '#17324a' } } }
      }
    });
    panelCharts.push(c1);
    // Grafik peringkat
    const key = state.ind, ind = INDICATORS[key];
    const sorted = [...rows].sort((a, b) => b[key] - a[key]);
    const val = x => key === 'pop' ? x.pop / 1e6 : x[key];
    const c2 = new Chart($('[data-chart="rank"]', box), {
      type: 'bar',
      data: { labels: sorted.map(x => x.short), datasets: [{ data: sorted.map(val), backgroundColor: sorted.map(x => x === r ? ind.palette[4] : (passes(x) ? hexA(ind.palette[2], .45) : '#e6edf2')), borderRadius: 2, barPercentage: .92, categoryPercentage: .95 }] },
      options: {
        responsive: true, maintainAspectRatio: false,
        onClick: (e, els) => { if (els.length) { const x = sorted[els[0].index]; if (passes(x)) set({ sel: x.id }, { push: true, fly: true }); } },
        onHover: (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
        plugins: { legend: { display: false }, refLines: { y: key === 'pop' ? stats.pop.mean / 1e6 : stats[key].mean, color: '#102b46' }, tooltip: { callbacks: { label: c => key === 'pop' ? fmt.jiwa(sorted[c.dataIndex].pop) : fmt.pct(c.raw) } } },
        scales: { x: { display: false }, y: { beginAtZero: true, grid: { color: '#eef3f7' }, ticks: { maxTicksLimit: 4, callback: v => key === 'pop' ? v + ' jt' : v + '%' } } }
      }
    });
    panelCharts.push(c2);
  }
  function panelClick(e) {
    const t = e.target.closest('[data-act],[data-sel],.tile'); if (!t) return;
    if (t.dataset.sel) { e.preventDefault(); const x = byId.get(t.dataset.sel); if (passes(x)) set({ sel: x.id }, { push: true, fly: true }); else set({ filter: 'ALL', sel: x.id }, { push: true, fly: true }); return; }
    if (t.classList.contains('tile')) { set({ ind: t.dataset.ind }); return; }
    const act = t.dataset.act;
    if (act === 'back') set({ sel: null }, { push: true });
    if (act === 'prev' || act === 'next') step(act === 'next' ? 1 : -1);
    if (act === 'zoom') highlightMap(sel(), true);
    if (act === 'share') copyLink();
  }
  function step(d) {
    const order = navOrder(); if (!order.length) return;
    const i = order.indexOf(sel());
    const nx = order[(i + d + order.length) % order.length];
    set({ sel: nx.id }, { push: true, fly: true, source: 'step' });
  }
  function copyLink() {
    const url = location.href;
    const done = () => toast('Tautan wilayah disalin ke clipboard');
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(done, () => fallbackCopy(url, done));
    else fallbackCopy(url, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (err) { toast('Salin manual: ' + text); }
    ta.remove();
  }

  /* ----------------------------------------------------------- segmented */
  function bindSegs(root = document) {
    $$('[data-seg]', root).forEach(g => {
      if (g._jbBound) return; g._jbBound = true;
      g.addEventListener('click', e => {
        const b = e.target.closest('button[data-v]'); if (!b) return;
        const type = g.dataset.seg, v = b.dataset.v;
        if (type === 'ind') set({ ind: v });
        if (type === 'filter') set({ filter: v });
        if (type === 'sort') set({ sort: v });
      });
    });
    renderSegs();
  }
  function renderSegs() {
    $$('[data-seg]').forEach(g => {
      const v = { ind: state.ind, filter: state.filter, sort: state.sort }[g.dataset.seg];
      $$('button[data-v]', g).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    });
    const cs = document.getElementById(cfg.classSelect); if (cs) cs.value = state.cls;
  }

  /* -------------------------------------------------------------- search */
  function initSearch(rootId, onPick, opts = {}) {
    const root = document.getElementById(rootId); if (!root) return;
    const input = $('input', root), ul = $('ul', root);
    let items = [], active = -1;
    const render = () => {
      items = JB.search(input.value).slice(0, 27);
      active = items.length ? 0 : -1;
      ul.innerHTML = items.length ? items.map((r, i) => `<li role="option" data-id="${r.id}" aria-selected="${i === active}">${esc(r.name)}<small>${passes(r) ? INDICATORS[state.ind].format(r[state.ind]) : 'di luar filter'}</small></li>`).join('') : '<li class="empty">Tidak ditemukan</li>';
      root.classList.add('open');
      if (opts.onType) opts.onType(input.value, items);
    };
    const pick = r => { if (!r) return; input.value = ''; root.classList.remove('open'); input.blur(); onPick(r); if (opts.onType) opts.onType('', []); };
    input.addEventListener('focus', render);
    input.addEventListener('input', render);
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!items.length) return; active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; $$('li', ul).forEach((li, i) => li.setAttribute('aria-selected', String(i === active))); const a = $$('li', ul)[active]; if (a) a.scrollIntoView({ block: 'nearest' }); }
      if (e.key === 'Enter') { e.preventDefault(); pick(items[active]); }
      if (e.key === 'Escape') { root.classList.remove('open'); input.blur(); }
    });
    ul.addEventListener('mousedown', e => { const li = e.target.closest('li[data-id]'); if (li) { e.preventDefault(); pick(byId.get(li.dataset.id)); } });
    document.addEventListener('click', e => { if (!root.contains(e.target)) root.classList.remove('open'); });
  }

  /* ------------------------------------------------------- perbandingan */
  let barChart, scatterChart, mini, cmpHover = null, cmpQuery = '';
  function cmpRows() {
    const list = filtered();
    const k = state.ind;
    if (state.sort === 'desc') list.sort((a, b) => b[k] - a[k]);
    else if (state.sort === 'asc') list.sort((a, b) => a[k] - b[k]);
    else list.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    return list;
  }
  function matchesQuery(r) { return cmpQuery && JB.search(cmpQuery).includes(r); }

  function initCompare() {
    const c = cfg.compare; if (!c || !global.Chart) return;
    const bc = document.getElementById(c.bar);
    if (bc) {
      barChart = new Chart(bc, {
        type: 'bar', data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderColor: [], borderWidth: [], borderRadius: 4, barPercentage: .82, categoryPercentage: .9 }] },
        options: {
          indexAxis: 'y', responsive: true, maintainAspectRatio: false,
          onClick: (e, els) => { if (els.length) pickFromChart(barChart._rows[els[0].index]); },
          onHover: (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; const r = els.length ? barChart._rows[els[0].index] : null; if (r !== cmpHover) { cmpHover = r; renderMiniHover(); } },
          plugins: { legend: { display: false }, refLines: {}, tooltip: { callbacks: { title: it => barChart._rows[it[0].dataIndex].name, label: it => { const r = barChart._rows[it.dataIndex]; return `${INDICATORS[state.ind].label}: ${INDICATORS[state.ind].format(r[state.ind])} · peringkat ${r['rank_' + state.ind]}/${N}`; } } } },
          scales: { x: { beginAtZero: true, grid: { color: '#eef3f7' } }, y: { grid: { display: false }, ticks: { autoSkip: false, font: c => ({ size: 11, weight: barChart && barChart._rows && barChart._rows[c.index] === sel() ? '800' : '500' }), color: c => (barChart && barChart._rows && barChart._rows[c.index] === sel() ? '#102b46' : '#3c5a72') } } }
        }
      });
      bc.addEventListener('mouseleave', () => { cmpHover = null; renderMiniHover(); });
    }
    const sc = document.getElementById(c.scatter);
    if (sc) {
      const maxPop = stats.pop.max;
      const rad = r => 4 + 15 * Math.sqrt(r.pop / maxPop);
      const ds = kind => rows.filter(r => r.kind === kind).map(r => ({ x: r.poverty, y: r.tpt, r: rad(r), row: r }));
      scatterChart = new Chart(sc, {
        type: 'bubble',
        data: { datasets: [
          { label: 'Kabupaten', data: ds('KABUPATEN'), backgroundColor: [], borderColor: [], borderWidth: [] },
          { label: 'Kota', data: ds('KOTA'), backgroundColor: [], borderColor: [], borderWidth: [] }
        ] },
        options: {
          responsive: true, maintainAspectRatio: false,
          onClick: (e, els) => { if (els.length) pickFromChart(scatterChart.data.datasets[els[0].datasetIndex].data[els[0].index].row); },
          onHover: (e, els) => { e.native.target.style.cursor = els.length ? 'pointer' : 'default'; const r = els.length ? scatterChart.data.datasets[els[0].datasetIndex].data[els[0].index].row : null; if (r !== cmpHover) { cmpHover = r; renderMiniHover(); } },
          plugins: {
            legend: { position: 'bottom', labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, padding: 12 } },
            refLines: { x: stats.poverty.mean, y: stats.tpt.mean, color: '#7d93a5', xLabel: 'rata-rata', corners: { tl: 'Miskin ↓ · TPT ↑', tr: 'Miskin ↑ · TPT ↑', bl: 'Miskin ↓ · TPT ↓', br: 'Miskin ↑ · TPT ↓' } },
            tooltip: { callbacks: { title: it => it[0].raw.row.name, label: it => { const r = it.raw.row; return [`Penduduk miskin: ${fmt.pct(r.poverty)}`, `TPT: ${fmt.pct(r.tpt)}`, `Penduduk: ${fmt.jiwa(r.pop)}`]; } } }
          },
          scales: {
            x: { title: { display: true, text: 'Penduduk miskin (%)', font: { weight: '700' } }, grid: { color: '#eef3f7' }, suggestedMin: 1.5, suggestedMax: 12 },
            y: { title: { display: true, text: 'TPT (%)', font: { weight: '700' } }, grid: { color: '#eef3f7' }, suggestedMin: 3, suggestedMax: 9.5 }
          }
        }
      });
      sc.addEventListener('mouseleave', () => { cmpHover = null; renderMiniHover(); });
      const note = document.getElementById(c.scatterNote);
      if (note) {
        const rr = stats.pearsonPovTpt;
        const dir = rr < 0 ? 'wilayah dengan persentase kemiskinan lebih tinggi cenderung memiliki TPT lebih rendah' : 'wilayah dengan persentase kemiskinan lebih tinggi cenderung memiliki TPT lebih tinggi';
        const str = Math.abs(rr) < .3 ? 'lemah' : Math.abs(rr) < .5 ? 'sedang' : 'kuat';
        note.innerHTML = `Korelasi Pearson <b>r = ${fmt.dec2(rr)}</b> (n = ${N}, hubungan ${str}): ${dir} dalam dataset ini. Korelasi bersifat deskriptif dan tidak menunjukkan sebab-akibat. Ukuran lingkaran sebanding dengan jumlah penduduk; garis putus-putus = rata-rata sederhana.`;
      }
    }
    const mm = document.getElementById(c.mini);
    if (mm) {
      mini = svgMap(mm, {
        onClick: r => { if (passes(r)) pickFromChart(r); },
        onHover: r => { cmpHover = r; renderMiniHover(); }
      });
      const selPath = document.createElementNS('http://www.w3.org/2000/svg', 'path'); selPath.setAttribute('class', 'sel'); mm.insertBefore(selPath, mm.lastChild); mini.selPath = selPath;
    }
    initSearch(c.search, r => { if (!passes(r)) set({ filter: 'ALL' }); pickFromChart(r); }, { onType: q => { cmpQuery = q; renderCompare(); } });
  }
  function pickFromChart(r) {
    if (!r) return;
    set({ sel: r.id }, { push: true, fly: true, source: 'chart' });
    if (cfg.scrollTarget) toast(`<b>${esc(r.name)}</b> dipilih`, 'Lihat di peta ↑', () => document.getElementById(cfg.scrollTarget).scrollIntoView({ behavior: 'smooth' }));
  }
  function renderCompare() {
    const k = state.ind, ind = INDICATORS[k], s = sel();
    if (barChart) {
      const list = cmpRows();
      barChart._rows = list;
      const box = barChart.canvas.parentNode; box.style.height = Math.max(300, list.length * 24 + 50) + 'px';
      barChart.data.labels = list.map(r => r.short);
      const d = barChart.data.datasets[0];
      d.data = list.map(r => k === 'pop' ? r.pop / 1e6 : r[k]);
      d.backgroundColor = list.map(r => JB.colorOf(k, r[k], state.cls));
      d.borderColor = list.map(r => (s === r ? '#ffc93c' : matchesQuery(r) ? '#2f82b7' : 'transparent'));
      d.borderWidth = list.map(r => (s === r ? 3 : matchesQuery(r) ? 2.5 : 0));
      barChart.options.scales.x.ticks = { callback: v => k === 'pop' ? v + ' jt' : v + '%' };
      barChart.options.scales.x.title = { display: true, text: k === 'pop' ? 'Jumlah penduduk (juta jiwa)' : ind.axis, font: { weight: '700' } };
      const fv = filtered().map(r => r[k]);
      const mv = JB.mean(fv);
      barChart.options.plugins.refLines = { x: k === 'pop' ? mv / 1e6 : mv, color: '#102b46', xLabel: 'rata-rata ' + (k === 'pop' ? fmt.juta(mv) : fmt.pct(mv)) };
      barChart.update();
      const t = document.getElementById(cfg.compare.barTitle); if (t) t.textContent = ind.label + ' menurut kabupaten/kota';
      const st = document.getElementById(cfg.compare.barSub); if (st) st.textContent = `${list.length} wilayah · ${ind.source} · warna mengikuti kelas peta (${JB.CLASS_METHODS[state.cls].label})`;
    }
    if (scatterChart) {
      scatterChart.data.datasets.forEach((ds, di) => {
        const base = di === 0 ? '#174b70' : '#e8a33d';
        ds.backgroundColor = ds.data.map(p => !passes(p.row) ? 'rgba(200,212,222,.35)' : (s && s !== p.row ? hexA(base, .35) : hexA(base, .72)));
        ds.borderColor = ds.data.map(p => (s === p.row ? '#102b46' : matchesQuery(p.row) ? '#2f82b7' : '#ffffff'));
        ds.borderWidth = ds.data.map(p => (s === p.row ? 3.5 : matchesQuery(p.row) ? 3 : 1));
      });
      scatterChart.update();
    }
    if (mini) {
      mini.each((p, r) => { p.setAttribute('fill', passes(r) ? JB.colorOf(k, r[k], state.cls) : '#e9eff4'); p.classList.toggle('dim', !!cmpQuery && !matchesQuery(r)); });
      mini.selPath.setAttribute('d', s ? s.svgPath : '');
      renderMiniHover();
    }
  }
  function renderMiniHover() {
    if (!mini) return;
    const r = cmpHover;
    mini.highlight(r ? r.id : null);
    const info = document.getElementById(cfg.compare.miniInfo);
    if (info) {
      const show = r || sel();
      const ind = INDICATORS[state.ind];
      info.innerHTML = show ? `<b>${esc(show.name)}</b><span class="mv num" style="color:${ind.accent}">${ind.format(show[state.ind])}</span><br>Peringkat ${show['rank_' + state.ind]} dari ${N}<br><span style="color:var(--muted)">${r ? 'Klik untuk membuka profil' : 'Wilayah terpilih'}</span>` : `<span style="color:var(--muted)">Arahkan kursor ke batang, titik, atau wilayah untuk melihat lokasinya. Klik untuk membuka profil di peta eksplorasi.</span>`;
    }
    if (barChart && barChart._rows) {
      const i = r ? barChart._rows.indexOf(r) : -1;
      barChart.setActiveElements(i >= 0 ? [{ datasetIndex: 0, index: i }] : []);
      barChart.update('none');
    }
  }

  /* ---------------------------------------------------------------- toast */
  let toastTimer;
  function toast(html, actionLabel, action) {
    const t = document.getElementById('toast'); if (!t) return;
    t.innerHTML = `<span>${html}</span>` + (actionLabel ? `<button type="button">${actionLabel}</button>` : '');
    if (actionLabel) $('button', t).onclick = () => { t.classList.remove('show'); action(); };
    t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 4200);
  }

  /* ------------------------------------------------------------------ init */
  let exploreVisible = false;
  function init(options) {
    cfg = Object.assign({ map: 'map', panel: 'panel', legend: 'mapLegend', classSelect: 'classSel', basemapBtn: 'basemapBtn', homeBtn: 'homeBtn', mapSel: 'mapSel', search: 'searchMain', scrollTarget: null, compareAnchor: null, anchor: null }, options);
    chartDefaults();
    initMap();
    bindSegs();
    initSearch(cfg.search, r => { if (!passes(r)) set({ filter: 'ALL' }); set({ sel: r.id }, { push: true, fly: true, source: 'search' }); });
    const cs = document.getElementById(cfg.classSelect);
    if (cs) { cs.innerHTML = Object.entries(JB.CLASS_METHODS).map(([k, m]) => `<option value="${k}">${m.label}</option>`).join(''); cs.addEventListener('change', () => set({ cls: cs.value })); }
    const bb = document.getElementById(cfg.basemapBtn);
    if (bb) bb.addEventListener('click', () => { basemapOn = !basemapOn; if (basemapOn) basemap.addTo(map); else map.removeLayer(basemap); bb.textContent = basemapOn ? 'Basemap: terang' : 'Basemap: tanpa'; bb.setAttribute('aria-pressed', String(basemapOn)); });
    const hb = document.getElementById(cfg.homeBtn);
    if (hb) hb.addEventListener('click', () => fitHome(true));
    initCompare();

    subs.push((s, prev, opts) => {
      if (s.ind !== prev.ind || s.filter !== prev.filter || s.cls !== prev.cls || s.sel !== prev.sel) restyleMap();
      if (s.ind !== prev.ind || s.filter !== prev.filter || s.cls !== prev.cls) renderLegend();
      if (s.sel !== prev.sel) { highlightMap(sel(), opts.fly !== false && !!s.sel); if (!s.sel && prev.sel && opts.source !== 'filter') fitHome(true); }
      if (s.sel !== prev.sel || s.ind !== prev.ind || s.filter !== prev.filter || s.cls !== prev.cls) renderPanel();
      renderSegs();
      renderCompare();
    });

    // Keyboard: ← → antarwilayah, Esc kembali (saat bagian eksplorasi terlihat)
    const sec = cfg.scrollTarget && document.getElementById(cfg.scrollTarget);
    if (sec && 'IntersectionObserver' in window) new IntersectionObserver(es => { exploreVisible = es[0].isIntersecting; }, { threshold: .25 }).observe(sec); else exploreVisible = true;
    document.addEventListener('keydown', e => {
      if (!exploreVisible || /input|select|textarea/i.test(e.target.tagName)) return;
      if (state.sel && e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      if (state.sel && e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      if (state.sel && e.key === 'Escape') set({ sel: null }, { push: true });
    });
    window.addEventListener('popstate', () => applyHash(false));
    window.addEventListener('hashchange', () => { if (readHash()) applyHash(false); });

    const pb = document.getElementById(cfg.panel); if (pb) pb.addEventListener('click', panelClick);
    renderLegend(); renderPanel(); renderSegs(); renderCompare();
    const had = applyHash(true);
    updateCarry();
    if (had && cfg.scrollTarget) setTimeout(() => document.getElementById(cfg.scrollTarget).scrollIntoView({ behavior: 'auto' }), 60);
    return api;
  }

  const api = { init, set, state, svgMap, toast, on: fn => subs.push(fn), select: id => set({ sel: id }, { push: true, fly: true }), get map() { return map; } };
  global.JBX = api;
})(window);
