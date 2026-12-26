// Shared sample data and tiny SVG helpers for the three design-direction mockups.
// Sample numbers only; not connected to the app.
window.D = (() => {
  const tl = (n, d = 2) => n.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const sgn = (n, d = 2) => (n >= 0 ? '+' : '−') + tl(Math.abs(n), d);
  const pct = (n) => (n >= 0 ? '+%' : '−%') + tl(Math.abs(n), 2);

  // Deterministic pseudo-random walk so screenshots are stable.
  function walk(seed, n, start, drift, vol) {
    let x = seed, v = start; const out = [];
    for (let i = 0; i < n; i++) {
      x = (x * 9301 + 49297) % 233280;
      v = v * (1 + drift + (x / 233280 - 0.5) * vol);
      out.push(v);
    }
    return out;
  }

  const holdings = [
    { s: 'ASELS', n: 'Aselsan', lot: 300, avg: 58.23, px: 358.5, d: 1.2, c: '#3b5bdb', sp: walk(11, 30, 330, 0.003, 0.03) },
    { s: 'THYAO', n: 'Türk Hava Yolları', lot: 90, avg: 265.63, px: 339.5, d: 0.52, c: '#e03131', sp: walk(23, 30, 325, 0.0015, 0.03) },
    { s: 'TUPRS', n: 'Tüpraş', lot: 50, avg: 242.44, px: 351.0, d: 1.01, c: '#f08c00', sp: walk(37, 30, 320, 0.003, 0.025) },
    { s: 'BIMAS', n: 'BİM Mağazalar', lot: 40, avg: 480.3, px: 397.75, d: 1.86, c: '#d6336c', sp: walk(41, 30, 420, -0.002, 0.03) },
    { s: 'EREGL', n: 'Ereğli Demir Çelik', lot: 500, avg: 24.1, px: 30.44, d: -0.65, c: '#5f3dc4', sp: walk(53, 30, 31.5, -0.001, 0.035) },
  ].map(h => ({ ...h, v: h.lot * h.px, pnl: h.lot * (h.px - h.avg), pnlPct: (h.px / h.avg - 1) * 100 }));

  const total = holdings.reduce((a, h) => a + h.v, 0);
  const cost = holdings.reduce((a, h) => a + h.lot * h.avg, 0);
  holdings.forEach(h => { h.w = h.v / total * 100; });
  const perf = walk(7, 120, 92000, 0.006, 0.035).map((v, i, a) => v * total / a[a.length - 1]);
  const bench = walk(19, 120, 92000, 0.0035, 0.025).map((v, i, a) => v * total * 0.82 / a[a.length - 1]);

  function line(series, w, h, pad = 2) {
    const min = Math.min(...series), max = Math.max(...series), r = max - min || 1;
    return series.map((v, i) => `${(i / (series.length - 1) * w).toFixed(1)},${(pad + (1 - (v - min) / r) * (h - pad * 2)).toFixed(1)}`);
  }
  function spark(series, w, h, color, opts = {}) {
    const pts = line(series, w, h, opts.pad ?? 2);
    const id = 'g' + Math.random().toString(36).slice(2, 8);
    const area = opts.fill ? `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="${opts.fill}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="M${pts.join(' L')} L${w},${h} L0,${h}Z" fill="url(#${id})"/>` : '';
    return `<svg viewBox="0 0 ${w} ${h}" width="${opts.width ?? w}" height="${opts.height ?? h}" preserveAspectRatio="none" style="display:block;overflow:visible">${area}<path d="M${pts.join(' L')}" fill="none" stroke="${color}" stroke-width="${opts.stroke ?? 1.6}" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" ${opts.dash ? `stroke-dasharray="${opts.dash}"` : ''}/></svg>`;
  }
  function donut(parts, size, thick, gap = 1.5) {
    const r = (size - thick) / 2, C = 2 * Math.PI * r; let off = 0;
    const segs = parts.map(p => { const len = p.w / 100 * C - gap; const s = `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${p.c}" stroke-width="${thick}" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" stroke-linecap="butt"/>`; off += p.w / 100 * C; return s; });
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)">${segs.join('')}</svg>`;
  }
  const icon = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 5-6"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21h4"/>',
    up: '<path d="m7 17 10-10M9 7h8v8"/>',
    swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    cog: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2"/>',
  };
  const ic = (name, size = 20, sw = 1.8) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${icon[name]}</svg>`;

  return {
    tl, sgn, pct, holdings, total, cost, perf, bench, spark, donut, ic,
    daily: 2027.5, dailyPct: 1.1, open: total - cost, openPct: (total / cost - 1) * 100, realized: 1062.75,
  };
})();
