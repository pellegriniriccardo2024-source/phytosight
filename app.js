/* PhytoSight · logica dell'app (meteo, sensori, avvisi, scansione, energia, 3D, demo) */
{
'use strict';

/* ======================= utilità ======================= */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = (id, st) => `<svg class="i"${st ? ` style="${st}"` : ''}><use href="#i-${id}"/></svg>`;
const fmt = (n, d) => Number(n).toLocaleString('it-IT', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const hhmm = d => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { const v = localStorage.getItem('ps_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ps_' + k, JSON.stringify(v)); } catch (e) { /* niente spazio o niente storage */ } }
};
function ago(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'adesso';
  if (s < 3600) return Math.round(s / 60) + ' min fa';
  if (s < 86400) return Math.round(s / 3600) + ' h fa';
  return new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}
function loadScript(src) {
  return new Promise((ok, ko) => {
    if ($$('script').some(s => s.src === src)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('script ' + src));
    document.head.appendChild(s);
  });
}
function dayOfYear(d) { const s = new Date(d.getFullYear(), 0, 0); return Math.floor((d - s) / 86400000); }
function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/* ======================= città e impostazioni ======================= */
const CITIES = [
  ['Roma', 41.89, 12.48], ['Milano', 45.46, 9.19], ['Napoli', 40.85, 14.27], ['Torino', 45.07, 7.69], ['Palermo', 38.12, 13.36],
  ['Genova', 44.41, 8.93], ['Bologna', 44.49, 11.34], ['Firenze', 43.77, 11.26], ['Bari', 41.12, 16.87], ['Catania', 37.5, 15.09],
  ['Venezia', 45.44, 12.32], ['Verona', 45.44, 10.99], ['Messina', 38.19, 15.55], ['Padova', 45.41, 11.88], ['Trieste', 45.65, 13.78],
  ['Brescia', 45.54, 10.21], ['Bergamo', 45.7, 9.67], ['Trento', 46.07, 11.12], ['Ancona', 43.62, 13.52], ['Perugia', 43.11, 12.39],
  ['Pescara', 42.46, 14.21], ['Latina', 41.47, 12.9], ['Salerno', 40.68, 14.77], ['Foggia', 41.46, 15.55], ['Lecce', 40.35, 18.17],
  ['Reggio Calabria', 38.11, 15.65], ['Cagliari', 39.22, 9.12], ['Sassari', 40.73, 8.56], ['Siracusa', 37.08, 15.29], ['Ragusa', 36.93, 14.73]
];
const CFG = window.PS_CONFIG || {};
const settings = Object.assign({ city: CFG.city || 'Roma', lat: CFG.lat || 41.89, lon: CFG.lon || 12.48, model: CFG.model || '', hub: CFG.hub || '' }, store.get('settings', {}));

/* ======================= sole ======================= */
function sunTimes(lat, lon, d) {
  const rad = Math.PI / 180, g = 2 * Math.PI / 365 * (dayOfYear(d) - 1);
  const eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const x = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  const ha = Math.acos(clamp(x, -1, 1)) / rad;
  const noon = 720 - 4 * lon - eqt - d.getTimezoneOffset();
  const base = new Date(d); base.setHours(0, 0, 0, 0);
  return { rise: new Date(base.getTime() + (noon - 4 * ha) * 60000), set: new Date(base.getTime() + (noon + 4 * ha) * 60000) };
}

/* ======================= meteo ======================= */
const WMO = {
  0: ['Sereno', 'sun'], 1: ['Quasi sereno', 'sun'], 2: ['Poco nuvoloso', 'part'], 3: ['Coperto', 'cloud'],
  45: ['Nebbia', 'fog'], 48: ['Nebbia con brina', 'fog'], 51: ['Pioggerella debole', 'drizzle'], 53: ['Pioggerella', 'drizzle'], 55: ['Pioggerella fitta', 'drizzle'],
  56: ['Pioggerella gelata', 'drizzle'], 57: ['Pioggerella gelata', 'drizzle'], 61: ['Pioggia debole', 'rain'], 63: ['Pioggia', 'rain'], 65: ['Pioggia forte', 'rain'],
  66: ['Pioggia gelata', 'rain'], 67: ['Pioggia gelata forte', 'rain'], 71: ['Neve debole', 'snow'], 73: ['Neve', 'snow'], 75: ['Neve forte', 'snow'], 77: ['Granelli di neve', 'snow'],
  80: ['Rovesci deboli', 'rain'], 81: ['Rovesci', 'rain'], 82: ['Rovesci forti', 'rain'], 85: ['Rovesci di neve', 'snow'], 86: ['Rovesci di neve forti', 'snow'],
  95: ['Temporale', 'storm'], 96: ['Temporale con grandine', 'storm'], 99: ['Temporale con grandine', 'storm']
};
function wxIcon(code, day) {
  const k = (WMO[code] || WMO[2])[1];
  const sun = day ? '<circle cx="24" cy="24" r="9" fill="#F5B82E"/><g stroke="#F5B82E" stroke-width="3" stroke-linecap="round"><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/></g>'
    : '<path d="M33 30A13 13 0 0 1 20 12a13 13 0 1 0 13 18z" fill="#C9D7F2"/>';
  const cloud = (x, y, c) => `<path transform="translate(${x} ${y})" d="M14 34h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2A9 9 0 0 0 14 34z" fill="${c}"/>`;
  const drops = c => `<g stroke="${c}" stroke-width="3" stroke-linecap="round"><path d="M17 40l-2 5M25 40l-2 5M33 40l-2 5"/></g>`;
  let g = '';
  if (k === 'sun') g = sun;
  else if (k === 'part') g = `<g transform="translate(-6 -6) scale(.9)">${sun}</g>${cloud(2, 4, '#E7EEF5')}`;
  else if (k === 'cloud') g = cloud(-2, -2, '#C5D1DC') + cloud(4, 4, '#E7EEF5');
  else if (k === 'fog') g = cloud(0, -4, '#D5DEE6') + '<g stroke="#AFBCC8" stroke-width="3" stroke-linecap="round"><path d="M8 38h32M12 44h24"/></g>';
  else if (k === 'drizzle') g = cloud(0, -6, '#C5D1DC') + drops('#5AA9E6');
  else if (k === 'rain') g = cloud(0, -6, '#A9B8C6') + drops('#2B93D6');
  else if (k === 'snow') g = cloud(0, -6, '#D9E3EC') + '<g fill="#9FC3E8"><circle cx="16" cy="42" r="2.5"/><circle cx="25" cy="44" r="2.5"/><circle cx="34" cy="42" r="2.5"/></g>';
  else g = cloud(0, -6, '#8E9CAA') + '<path d="M25 30l-6 9h6l-3 8 9-11h-6l3-6z" fill="#F5B82E"/>';
  return `<svg viewBox="0 0 48 48" aria-hidden="true">${g}</svg>`;
}
const WX = { data: null, demo: false, at: null };
function demoWeather(lat, lon) {
  const now = new Date(), doy = dayOfYear(now);
  const mean = 17.5 - 0.65 * (lat - 38) + 8 * Math.cos(2 * Math.PI * (doy - 200) / 365);
  const r = seeded(now.getFullYear() * 1000 + doy + Math.round(lat * 10));
  const codes = [0, 1, 2, 2, 3, 3, 61, 45, 1, 2];
  const dayCode = codes[Math.floor(r() * codes.length)];
  const st = sunTimes(lat, lon, now);
  const tAt = h => mean + 4.2 * Math.sin(2 * Math.PI * (h - 9) / 24);
  const hours = [];
  const h0 = new Date(now); h0.setMinutes(0, 0, 0);
  for (let i = 0; i < 24; i++) {
    const t = new Date(h0.getTime() + i * 3600000);
    const hh = t.getHours() + t.getMinutes() / 60;
    const isDay = t >= st.rise && t <= st.set ? 1 : 0;
    const code = r() < 0.7 ? dayCode : codes[Math.floor(r() * codes.length)];
    hours.push({ time: t, t: tAt(hh) + (r() - 0.5), code, pp: code >= 51 ? 55 + Math.round(r() * 30) : Math.round(r() * 15), isDay, cloud: code === 0 ? 5 : code === 1 ? 20 : code === 2 ? 45 : 85 });
  }
  const hn = now.getHours() + now.getMinutes() / 60;
  return {
    now: { t: tAt(hn), rh: 72 + Math.round(r() * 12), feels: tAt(hn) - 1.5, isDay: now >= st.rise && now <= st.set ? 1 : 0, code: dayCode, cloud: hours[0].cloud, wind: 6 + Math.round(r() * 14), precip: dayCode >= 51 ? 0.4 : 0 },
    hours, today: { max: mean + 4.2, min: mean - 4.2, code: dayCode, rise: st.rise, set: st.set, pp: hours[0].pp }
  };
}
function normWeather(j) {
  const H = j.hourly, now = new Date();
  const hours = H.time.map((t, i) => ({ time: new Date(t), t: H.temperature_2m[i], code: H.weather_code[i], pp: H.precipitation_probability[i], isDay: H.is_day[i], cloud: H.cloud_cover[i] }));
  const start = Math.max(0, hours.findIndex(h => h.time.getTime() + 3600000 > now.getTime()));
  const c = j.current, d = j.daily;
  return {
    now: { t: c.temperature_2m, rh: c.relative_humidity_2m, feels: c.apparent_temperature, isDay: c.is_day, code: c.weather_code, cloud: c.cloud_cover, wind: c.wind_speed_10m, precip: c.precipitation },
    hours: hours.slice(start, start + 24),
    allHours: hours,
    today: { max: d.temperature_2m_max[0], min: d.temperature_2m_min[0], code: d.weather_code[0], rise: new Date(d.sunrise[0]), set: new Date(d.sunset[0]), pp: d.precipitation_probability_max[0] }
  };
}
async function loadWeather() {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${settings.lat}&longitude=${settings.lon}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,wind_speed_10m,precipitation' +
    '&hourly=temperature_2m,weather_code,precipitation_probability,is_day,cloud_cover' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&timezone=auto&forecast_days=2';
  try {
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 7000);
    const r = await fetch(u, { signal: ctl.signal }); clearTimeout(to);
    if (!r.ok) throw new Error('http ' + r.status);
    WX.data = normWeather(await r.json()); WX.demo = false;
  } catch (e) {
    WX.data = demoWeather(settings.lat, settings.lon); WX.demo = true;
  }
  WX.at = new Date();
  renderWeather(); buildPvDay(); drawPvChart();
}
function sunNow() {
  const now = new Date();
  const st = WX.data ? WX.data.today : sunTimes(settings.lat, settings.lon, now);
  return st;
}
function advice() {
  const w = WX.data; if (!w) return '…';
  const next = w.hours.slice(0, 12);
  const minT = Math.min.apply(null, next.map(h => h.t));
  const rain = next.find(h => h.pp >= 60);
  if (minT < 3) return `Nelle prossime ore si scende a ${fmt(minT)} °C: chiudo le aperture, ventola spenta e luci LED per scaldare un po’.`;
  if (rain) return `Pioggia probabile verso le ${hhmm(rain.time)}: il serbatoio raccoglierà acqua, rimando l’irrigazione non urgente.`;
  if (w.now.wind > 35) return `Vento forte (${fmt(w.now.wind)} km/h): tengo chiuse le finestre laterali.`;
  if (w.now.cloud > 75 && w.now.isDay) return 'Cielo coperto: i pannelli producono meno, attivo il risparmio energetico.';
  if (w.today.max > 28) return 'Giornata calda: ventola automatica e irrigazione al mattino presto.';
  if (!w.now.isDay) return `Notte tranquilla: fuori ${fmt(w.now.t)} °C, in serra ${fmt(S.air.t, 1)} °C. Le telecamere controllano ogni 30 minuti.`;
  return 'Buona luce oggi: niente da fare, la serra lavora da sola.';
}
function renderWeather() {
  const w = WX.data; if (!w) return;
  const lab = WMO[w.now.code] || WMO[2];
  $('#wx-city-t').textContent = settings.city;
  $('#wx-ico').innerHTML = wxIcon(w.now.code, w.now.isDay);
  $('#wx-t').innerHTML = `${fmt(Math.round(w.now.t))}<sup>°C</sup>`;
  $('#wx-desc').textContent = `${lab[0]} · percepiti ${fmt(Math.round(w.now.feels))} °C`;
  $('#wx-mm').innerHTML = `max <b>${fmt(Math.round(w.today.max))}°</b><br>min <b>${fmt(Math.round(w.today.min))}°</b>`;
  const src = $('#wx-src');
  if (WX.demo) { src.className = 'pill warn'; src.textContent = 'Meteo dimostrativo'; src.title = 'In questa anteprima il meteo dal vivo è bloccato: nella versione online i dati arrivano da Open-Meteo.'; }
  else { src.className = 'pill ok'; src.textContent = 'Dal vivo · ' + hhmm(WX.at); src.title = 'Dati Open-Meteo'; }
  $('#wx-meta').innerHTML = [
    ['Umidità', fmt(w.now.rh) + '%'], ['Vento', fmt(Math.round(w.now.wind)) + ' km/h'],
    ['Alba', hhmm(w.today.rise)], ['Tramonto', hhmm(w.today.set)]
  ].map(m => `<div><b>${m[1]}</b><span>${m[0]}</span></div>`).join('');
  $('#wx-hours').innerHTML = w.hours.slice(0, 12).map((h, i) => `<div class="hour"><span>${i ? hhmm(h.time).slice(0, 2) : 'Ora'}</span>${wxIcon(h.code, h.isDay)}<b>${fmt(Math.round(h.t))}°</b><span>${h.pp >= 20 ? fmt(h.pp) + '%' : '&nbsp;'}</span></div>`).join('');
  drawSunArc();
  $('#wx-advice').textContent = advice();
}
function drawSunArc() {
  const w = WX.data; if (!w) return;
  const el = $('#sunarc'); const W = el.clientWidth || 320, H = 64;
  const now = new Date(), r = w.today.rise, s = w.today.set;
  const k = clamp((now - r) / (s - r), 0, 1), day = now >= r && now <= s;
  const x0 = 18, x1 = W - 18, y0 = H - 14, top = 8;
  const px = lerp(x0, x1, k), py = y0 - Math.sin(Math.PI * k) * (y0 - top);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}"><path d="M${x0} ${y0} Q ${W / 2} ${top - (y0 - top)} ${x1} ${y0}" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="3 5"/>
  <line x1="6" x2="${W - 6}" y1="${y0}" y2="${y0}" stroke="currentColor" stroke-opacity=".2"/>
  <text x="${x0}" y="${H - 1}" font-size="11" fill="currentColor" opacity=".7">${hhmm(r)}</text>
  <text x="${x1}" y="${H - 1}" font-size="11" fill="currentColor" opacity=".7" text-anchor="end">${hhmm(s)}</text>
  ${day ? `<circle cx="${px}" cy="${py}" r="9" fill="#F5B82E"/><circle cx="${px}" cy="${py}" r="15" fill="#F5B82E" opacity=".2"/>` : `<text x="${W / 2}" y="${y0 - 6}" font-size="12" text-anchor="middle" fill="currentColor" opacity=".75">Notte · i pannelli riposano</text>`}
  </svg>`;
}

/* ======================= simulazione della serra ======================= */
const BEDS = { A: { name: 'Lattuga', m: 64 }, B: { name: 'Basilico', m: 33.5 }, C: { name: 'Pomodorini', m: 61 } };
const S = {
  beds: BEDS, air: { t: 13, rh: 72, co2: 640, lux: 0 }, tank: { lvl: 78, ec: 1.6, ph: 6.1, t: 12 },
  batt: { soc: 84, temp: 11 }, pvW: 0, loadW: 0, prod: 0, cons: 0,
  fan: 'auto', led: 'auto', fanOn: false, ledOn: false, irr: null, capturing: null, c3: 'sick', hubOk: false,
  hist: { t: [], m: [], b: [], l: [] }
};
const DEV = [
  { id: 'cam1', name: 'Camera AI 1', ico: 'eye', kind: 'Visione', buf: 96, where: 'Colmo · bancali A e B', w: 0.03 },
  { id: 'cam2', name: 'Camera AI 2', ico: 'eye', kind: 'Visione', buf: 41, onBuf: true, where: 'Colmo · bancali B e C', w: 0.03 },
  { id: 'valveA', name: 'Irrigatore A', ico: 'drop', kind: 'Acqua', buf: 88, where: 'Bancale A · lattuga', w: 0.02 },
  { id: 'valveB', name: 'Irrigatore B', ico: 'drop', kind: 'Acqua', buf: 79, where: 'Bancale B · basilico', w: 0.02 },
  { id: 'valveC', name: 'Irrigatore C', ico: 'drop', kind: 'Acqua', buf: 93, where: 'Bancale C · pomodorini', w: 0.02 },
  { id: 'pump', name: 'Pompa 12 V', ico: 'pump', kind: 'Acqua', buf: null, where: 'Serbatoio a ciclo chiuso', w: 0 },
  { id: 'controller', name: 'Centralina', ico: 'chip', kind: 'Cervello', buf: 100, where: 'Testata ovest', w: 0.6 },
  { id: 'fan', name: 'Ventola', ico: 'fan', kind: 'Clima', buf: null, where: 'Testata ovest', w: 0 },
  { id: 'led', name: 'Luci LED', ico: 'bulb', kind: 'Luce', buf: null, where: 'Sotto il colmo', w: 0 }
];
const devById = id => DEV.find(d => d.id === id);
const PV_PEAK = 200, BATT_WH = 1280;
function pvWatts(t, cloud) {
  const st = (WX.data && WX.data.today) || sunTimes(settings.lat, settings.lon, t);
  const rise = new Date(t); rise.setHours(st.rise.getHours(), st.rise.getMinutes(), 0, 0);
  const set = new Date(t); set.setHours(st.set.getHours(), st.set.getMinutes(), 0, 0);
  if (t < rise || t > set) return 0;
  const k = (t - rise) / (set - rise);
  const sf = Math.pow(Math.sin(Math.PI * k), 1.25);
  const season = 0.62 + 0.38 * Math.cos(2 * Math.PI * (dayOfYear(t) - 172) / 365);
  const clear = 1 - 0.72 * ((cloud == null ? 40 : cloud) / 100);
  return PV_PEAK * 0.8 * sf * season * clear;
}
function cloudAt(t) {
  const w = WX.data; if (!w) return 40;
  const arr = w.allHours || w.hours;
  let best = null, bd = 1e12;
  for (const h of arr) { const d = Math.abs(h.time - t); if (d < bd) { bd = d; best = h; } }
  return best && bd < 2 * 3600000 ? best.cloud : (w.now ? w.now.cloud : 40);
}
function baseLoad(t, ledOn, fanOn, irr) { return 0.6 + 0.06 + (ledOn ? 18 : 0) + (fanOn ? 6 : 0) + (irr ? 18.3 : 0); }
let PVDAY = [];
function buildPvDay() {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  PVDAY = [];
  for (let i = 0; i <= 96; i++) { const t = new Date(d0.getTime() + i * 900000); PVDAY.push({ t, w: pvWatts(t, cloudAt(t)) }); }
  // energia di oggi fino ad adesso (stima per il riepilogo)
  const now = Date.now(); let prod = 0, cons = 0;
  const st = sunNow();
  PVDAY.forEach((p, i) => {
    if (i === 0 || p.t.getTime() > now) return;
    prod += p.w * 0.25;
    const h = p.t.getHours();
    const led = p.t > st.set && p.t.getTime() < st.set.getTime() + 3 * 3600000;
    cons += baseLoad(p.t, led, h >= 12 && h < 15 && p.w > 40, (h === 7 && p.t.getMinutes() < 15)) * 0.25;
  });
  S.prod = prod; S.cons = cons;
}

function tick() {
  const now = new Date(), dt = 2 / 3600;
  const w = WX.data; const outT = w ? w.now.t : 10; const cloud = w ? w.now.cloud : 40;
  const st = sunNow(); const day = now >= st.rise && now <= st.set;
  const sf = day ? Math.sin(Math.PI * (now - st.rise) / (st.set - st.rise)) : 0;
  // modalità automatiche
  if (S.led === 'auto') S.ledOn = now > st.set && now.getTime() < st.set.getTime() + 3 * 3600000 && S.batt.soc > 60;
  else S.ledOn = S.led === 'on';
  if (S.fan === 'auto') S.fanOn = S.air.t > 26 || S.air.rh > 85;
  else S.fanOn = S.fan === 'on';
  // irrigazione
  if (S.irr) {
    const b = S.beds[S.irr.bed]; b.m = Math.min(92, b.m + 0.22); S.tank.lvl = Math.max(0, S.tank.lvl - 0.03);
    if (Date.now() > S.irr.until) {
      notify({ cat: 'water', title: `Irrigazione bancale ${S.irr.bed} finita`, body: `Terreno ora al ${fmt(b.m)}%. Acqua usata: circa 0,6 litri.` });
      S.irr = null;
    }
  }
  // energia
  if (!S.hubOk) S.pvW = pvWatts(now, cloud) * (0.96 + Math.random() * 0.08);
  S.loadW = baseLoad(now, S.ledOn, S.fanOn, S.irr) + (S.capturing ? 1.8 : 0);
  const net = S.pvW - S.loadW;
  if (!S.hubOk) S.batt.soc = clamp(S.batt.soc + (net > 0 ? net * 0.95 : net) * dt / BATT_WH * 100, 5, 100);
  S.prod += S.pvW * dt; S.cons += S.loadW * dt;
  // clima interno
  if (!S.hubOk) {
    const target = outT + (day ? 4 + 9 * sf * (1 - cloud / 140) : 2.4) + (S.ledOn ? 0.6 : 0) - (S.fanOn ? 1.5 : 0);
    S.air.t = lerp(S.air.t, target, 0.01) + (Math.random() - 0.5) * 0.04;
    const rhT = (day ? 66 - 16 * sf : 78) + (S.irr ? 6 : 0) - (S.fanOn ? 10 : 0);
    S.air.rh = clamp(lerp(S.air.rh, rhT, 0.01) + (Math.random() - 0.5) * 0.3, 30, 98);
    S.air.co2 = lerp(S.air.co2, S.fanOn ? 430 : (day ? 470 - 60 * sf : 640), 0.02) + (Math.random() - 0.5) * 3;
    Object.values(S.beds).forEach(b => { b.m = clamp(b.m - 0.0004 + (Math.random() - 0.5) * 0.06, 8, 95); });
  }
  S.air.lux = Math.round(sf * (1 - cloud / 130) * 22000 + (S.ledOn ? 4200 : 0));
  S.tank.ec = clamp(S.tank.ec + (Math.random() - 0.5) * 0.01, 1.3, 1.9);
  S.tank.ph = clamp(S.tank.ph + (Math.random() - 0.5) * 0.01, 5.7, 6.5);
  S.tank.t = lerp(S.tank.t, S.air.t - 1.5, 0.01);
  S.batt.temp = lerp(S.batt.temp, S.air.t - 1, 0.01);
  // batterie tampone
  DEV.forEach(d => {
    if (d.buf == null) return;
    if (d.onBuf) d.buf = Math.max(3, d.buf - 0.0016);
    else d.buf = Math.min(100, d.buf + 0.002);
  });
  // storico per i mini grafici
  const H = S.hist; const avgM = (S.beds.A.m + S.beds.B.m + S.beds.C.m) / 3;
  [['t', S.air.t], ['m', avgM], ['b', S.batt.soc], ['l', S.tank.lvl]].forEach(([k, v]) => { H[k].push(v); if (H[k].length > 40) H[k].shift(); });
  checkThresholds();
  renderLive();
}
function health() {
  let s = 100;
  if (S.c3 === 'sick') s -= 7;
  Object.values(S.beds).forEach(b => { if (b.m < 30) s -= 8; else if (b.m < 38) s -= 3; if (b.m > 85) s -= 4; });
  DEV.forEach(d => { if (d.onBuf) s -= 3; if (d.buf != null && d.buf < 20) s -= 5; });
  if (S.batt.soc < 25) s -= 10;
  if (S.air.t < 6 || S.air.t > 32) s -= 6;
  if (S.tank.lvl < 25) s -= 6;
  return clamp(Math.round(s), 0, 100);
}
const fired = {};
function checkThresholds() {
  const once = (k, fn) => { if (!fired[k]) { fired[k] = true; fn(); } };
  Object.entries(S.beds).forEach(([id, b]) => {
    if (b.m < 30) once('dry' + id, () => { notify({ cat: 'water', level: 'warn', title: `Bancale ${id} secco (${fmt(b.m)}%)`, body: 'Parte l’irrigazione automatica. Se le foglie sono mosce, è sete: non malattia.', push: true }); setTimeout(() => startIrrigation(id), 1500); });
    if (b.m > 40) fired['dry' + id] = false;
  });
  if (S.air.t < 6) once('cold', () => notify({ cat: 'climate', level: 'warn', title: `Freddo in serra: ${fmt(S.air.t, 1)} °C`, body: 'Aperture chiuse e ventola spenta per trattenere il calore.', push: true }));
  if (S.air.t > 8) fired.cold = false;
  if (S.batt.soc < 25) once('lowbatt', () => notify({ cat: 'energy', level: 'warn', title: `Batteria al ${fmt(S.batt.soc)}%`, body: 'Risparmio energetico: luci LED spente, foto ogni ora invece che ogni 30 minuti.', push: true }));
  const c2 = devById('cam2');
  if (c2.buf < 20) once('cam2low', () => notify({ cat: 'energy', level: 'alert', title: `Camera AI 2: batteria tampone al ${fmt(c2.buf)}%`, body: 'Ricollega il cavo di alimentazione prima che si spenga.', push: true }));
}

/* ======================= avvisi ======================= */
const NOTES = [];
let unread = 0;
const CAT_ICO = { plant: 'leaf', water: 'drop', energy: 'bolt', climate: 'therm' };
function notify(n) {
  n = Object.assign({ id: Math.random().toString(36).slice(2), t: Date.now(), level: 'info', read: false }, n);
  NOTES.unshift(n); if (NOTES.length > 80) NOTES.pop();
  if (!n.silent) { unread++; toast(n); maybePush(n); }
  renderFeeds();
  return n;
}
function noteHTML(n) {
  const c = n.level === 'alert' ? 'c-alert' : 'c-' + n.cat;
  return `<li class="note${n.read ? '' : ' unread'}"><span class="ic ${c}">${ico(n.level === 'alert' ? 'alert' : CAT_ICO[n.cat])}</span><div><b>${esc(n.title)}</b><p>${esc(n.body)}</p></div><time datetime="${new Date(n.t).toISOString()}">${ago(n.t)}</time></li>`;
}
let feedFilter = 'all';
function renderFeeds() {
  const b = $('#badge'); b.hidden = unread <= 0; b.textContent = unread > 9 ? '9+' : unread;
  $('#home-feed').innerHTML = NOTES.slice(0, 3).map(noteHTML).join('');
  const list = NOTES.filter(n => feedFilter === 'all' || n.cat === feedFilter);
  $('#feed').innerHTML = list.length ? list.map(noteHTML).join('') : '<li class="card plain muted">Nessun avviso in questa categoria.</li>';
}
function toast(n) {
  const box = $('#toasts');
  const c = n.level === 'alert' ? 'c-alert' : 'c-' + n.cat;
  const el = document.createElement('button');
  el.className = 'toast';
  el.innerHTML = `<span class="ic ${c}">${ico(n.level === 'alert' ? 'alert' : CAT_ICO[n.cat])}</span><div><b>${esc(n.title)}</b><span>${esc(n.body)}</span></div>`;
  el.addEventListener('click', () => { el.remove(); go('avvisi'); });
  box.prepend(el);
  while (box.children.length > 2) box.lastChild.remove();
  setTimeout(() => el.remove(), 5200);
}
let swReg = null;
function maybePush(n) {
  if (!n.push) return;
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const o = { body: n.body, icon: 'icon-192.png', badge: 'icon-192.png', tag: n.id };
    if (swReg) swReg.showNotification('PhytoSight · ' + n.title, o); else new Notification('PhytoSight · ' + n.title, o);
  } catch (e) { /* notifiche non disponibili qui */ }
}
function seedNotes() {
  const now = Date.now(), st = sunNow();
  const seeds = [];
  if (st.set.getTime() < now) {
    seeds.push({ t: st.set.getTime(), cat: 'energy', title: 'Tramonto: pannelli a riposo', body: `Batteria all’${fmt(Math.round(S.batt.soc + 2))}%: autonomia per circa due settimane.` });
    seeds.push({ t: st.set.getTime() + 300000, cat: 'energy', title: 'Luci LED accese per 3 ore', body: 'Giornata corta: uso l’energia in più dei pannelli per far crescere le piante.' });
  } else if (st.rise.getTime() < now) {
    seeds.push({ t: st.rise.getTime() + 1800000, cat: 'energy', title: 'Pannelli al lavoro', body: 'Alba passata: la batteria ha ripreso a caricarsi.' });
  }
  seeds.push({ t: now - 2.2 * 3600000, cat: 'water', title: 'Irrigazione bancale A finita', body: 'Terreno al 66%. Acqua recuperata nel serbatoio: 0,2 litri.' });
  seeds.push({ t: now - 75 * 60000, cat: 'water', title: 'Bancale B si sta asciugando (34%)', body: 'Il basilico beve più della lattuga. Sotto il 30% parte l’irrigazione automatica.' });
  seeds.push({ t: now - 52 * 60000, cat: 'plant', level: 'warn', title: 'Pianta C3: foglie gialle', body: 'Vista dalla Camera AI 2. Il terreno è umido (61%), quindi non è sete: da controllare.' });
  seeds.push({ t: now - 34 * 60000, cat: 'energy', level: 'warn', title: 'Camera AI 2 va a batteria tampone', body: 'Il cavo di alimentazione sembra staccato. Autonomia rimasta: circa 20 ore.' });
  seeds.push({ t: now - 18 * 60000, cat: 'plant', title: 'Controllo foto completato', body: 'Camera AI 1: 12 piante viste, tutte sane.' });
  seeds.sort((a, b) => a.t - b.t).forEach(s => { notify(Object.assign({ silent: true, read: s.t < now - 40 * 60000 }, s)); });
  unread = NOTES.filter(n => !n.read).length;
  renderFeeds();
}
const LIVE = [
  () => ({ cat: 'plant', title: 'Controllo foto completato', body: `Camera AI 1: ${12} piante viste, tutte sane.` }),
  () => { const b = S.beds.B; return { cat: 'water', title: `Bancale B al ${fmt(b.m)}% di umidità`, body: b.m < 40 ? 'Si sta asciugando: sotto il 30% irrigo da solo.' : 'Terreno a posto, nessuna irrigazione necessaria.' }; },
  () => S.pvW > 5 ? { cat: 'energy', title: `I pannelli producono ${fmt(S.pvW)} W`, body: `Batteria al ${fmt(S.batt.soc)}% e in carica.` } : { cat: 'energy', title: `Consumo notturno: ${fmt(S.loadW, 1)} W`, body: `Batteria al ${fmt(S.batt.soc)}%. Tutto regolare.` },
  () => ({ cat: 'climate', title: `In serra ${fmt(S.air.t, 1)} °C · ${fmt(S.air.rh)}% di umidità`, body: S.air.rh > 82 ? 'Umidità alta: tengo d’occhio le muffe, la ventola parte all’85%.' : 'Clima nella norma per lattuga, basilico e pomodorini.' }),
  () => ({ cat: 'water', title: `Serbatoio al ${fmt(S.tank.lvl)}%`, body: `Acqua riciclata · EC ${fmt(S.tank.ec, 1)} mS/cm · pH ${fmt(S.tank.ph, 1)}.` }),
  () => { const nx = WX.data && WX.data.hours.find(h => h.pp >= 50); return nx ? { cat: 'climate', title: `Pioggia verso le ${hhmm(nx.time)}`, body: 'Il tetto raccoglie l’acqua piovana nel serbatoio.' } : { cat: 'climate', title: 'Nessuna pioggia in vista', body: 'Irrigazione solo quando i sensori lo chiedono.' }; }
];
let liveI = 0;
function liveLoop() {
  const gen = LIVE[liveI % LIVE.length]; liveI++;
  const n = gen(); if (n) notify(n);
  // ogni tanto una telecamera scatta
  if (liveI % 2 === 0) capture('cam1', true);
  setTimeout(liveLoop, 32000 + Math.random() * 22000);
}
function capture(id, quiet) {
  S.capturing = id;
  setTimeout(() => {
    S.capturing = null;
    if (quiet) return;
    if (id === 'cam2') notify({ cat: 'plant', level: 'warn', title: 'Camera AI 2: pianta C3 ancora gialla', body: 'Le altre 9 piante sono sane. Terreno di C umido: non è sete.' });
    else notify({ cat: 'plant', title: 'Camera AI 1: foto analizzate', body: '12 piante viste nei bancali A e B, tutte sane.' });
  }, 2600);
}

/* ======================= render: home e serra ======================= */
function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Buonanotte' : h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
}
function spark(arr, color) {
  if (arr.length < 2) return '<svg class="spark"></svg>';
  const mn = Math.min.apply(null, arr), mx = Math.max.apply(null, arr), r = (mx - mn) || 1;
  const pts = arr.map((v, i) => `${(i / (arr.length - 1) * 100).toFixed(1)},${(26 - (v - mn) / r * 22).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
function renderHome() {
  const now = new Date();
  $('#h-date').textContent = now.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · ' + hhmm(now);
  $('#h-home').textContent = `${greeting()}, Agronext`;
  const hs = health();
  $('#health-v').textContent = hs;
  $('#health-arc').style.strokeDashoffset = (327 * (1 - hs / 100)).toFixed(1);
  $('#health').setAttribute('aria-label', `Salute della serra: ${hs} su 100`);
  const issues = [];
  if (S.c3 === 'sick') issues.push('1 pianta da controllare');
  if (devById('cam2').onBuf) issues.push('1 cavo da ricollegare');
  Object.entries(S.beds).forEach(([k, b]) => { if (b.m < 30) issues.push(`bancale ${k} secco`); });
  $('#h-sum').textContent = issues.length ? 'Quasi tutto a posto: ' + issues.join(', ') + '.' : 'Tutto sotto controllo.';
  $('#h-status').innerHTML = [
    `<span class="pill">${ico('therm', 'width:15px;height:15px')}${fmt(S.air.t, 1)} °C in serra</span>`,
    `<span class="pill">${ico('batt', 'width:15px;height:15px')}${fmt(S.batt.soc)}%</span>`,
    S.irr ? `<span class="pill alert">${ico('drop', 'width:15px;height:15px')}Irrigo il bancale ${S.irr.bed}</span>` : '',
    S.capturing ? `<span class="pill alert">${ico('eye', 'width:15px;height:15px')}Foto in corso</span>` : ''
  ].join('');
  const avgM = (S.beds.A.m + S.beds.B.m + S.beds.C.m) / 3;
  $('#tiles').innerHTML = [
    ['therm', 'In serra', fmt(S.air.t, 1), '°C', `fuori ${WX.data ? fmt(WX.data.now.t, 0) : '–'} °C`, S.hist.t, '#e0492f'],
    ['drop', 'Terreno', fmt(avgM), '%', 'media dei 3 bancali', S.hist.m, '#2b93d6'],
    ['batt', 'Batteria', fmt(S.batt.soc), '%', S.pvW > 1 ? `in carica +${fmt(S.pvW - S.loadW)} W` : `consumo ${fmt(S.loadW, 1)} W`, S.hist.b, '#1f9d57'],
    ['tank', 'Serbatoio', fmt(S.tank.lvl), '%', 'acqua riciclata', S.hist.l, '#2b93d6']
  ].map(t => `<button class="tile" data-go="serra"><span class="lab">${ico(t[0], 'width:16px;height:16px')}${t[1]}</span><span class="val">${t[2]}<small>${t[3]}</small></span><span class="sub">${t[4]}</span>${spark(t[5], t[6])}</button>`).join('');
}
function flowSVG() {
  return `<defs><linearGradient id="gS" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#c6f25e"/><stop offset="1" stop-color="#37c26f"/></linearGradient></defs>
  <g fill="none" stroke-width="3" stroke-linecap="round">
    <path id="p1" class="dash" d="M50 46 H86" stroke="#F5B82E"/>
    <path id="p2" class="dash" d="M140 46 H164" stroke="#F5B82E"/>
    <path id="p3" class="dash" d="M190 66 V100" stroke="#c6f25e"/>
    <path id="p4" class="dash" d="M216 46 C 260 46, 262 82, 286 84" stroke="#c6f25e"/>
    <path id="p5" class="dash" d="M216 126 C 260 126, 262 98, 286 96" stroke="#5fd4ff"/>
  </g>
  <g><circle cx="30" cy="46" r="13" fill="#F5B82E"/><g stroke="#F5B82E" stroke-width="2.5" stroke-linecap="round"><path d="M30 24v5M30 63v5M8 46h5M47 46h3M14.5 30.5l3.5 3.5M42 58l3.5 3.5M14.5 61.5l3.5-3.5"/></g>
  <text x="30" y="90" text-anchor="middle" font-size="11" fill="#b9dcc6">Sole</text></g>
  <g transform="translate(90 30)"><path d="M0 28 L10 0 H48 L38 28Z" fill="#1d3d78" stroke="#cfe0ff" stroke-width="1.5"/><path d="M12.7 0 L3 28 M25 0 L15 28 M37 0 L27 28 M5 14 H44" stroke="#cfe0ff" stroke-width="1" opacity=".6"/>
  <text x="24" y="60" text-anchor="middle" font-size="11" fill="#b9dcc6">2 × 100 W</text></g>
  <g transform="translate(166 28)"><rect width="48" height="36" rx="8" fill="#1f6f4a" stroke="#c6f25e" stroke-width="1.5"/><text x="24" y="23" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">MPPT</text></g>
  <g transform="translate(164 102)"><rect width="52" height="46" rx="9" fill="none" stroke="#e9f2ec" stroke-width="2.5"/><rect x="20" y="-6" width="12" height="6" rx="2" fill="#e9f2ec"/><rect id="fb" x="5" y="5" width="42" height="36" rx="5" fill="url(#gS)"/>
  <text x="26" y="64" text-anchor="middle" font-size="11" fill="#b9dcc6">Batteria</text></g>
  <g transform="translate(288 62)"><path d="M0 52 V22 L28 2 L56 22 V52Z" fill="rgba(255,255,255,.08)" stroke="#e9f2ec" stroke-width="2"/><path d="M28 2 V52 M0 34 H56" stroke="#e9f2ec" stroke-width="1" opacity=".5"/><circle cx="14" cy="44" r="4" fill="#37c26f"/><circle cx="42" cy="44" r="4" fill="#37c26f"/>
  <text x="28" y="70" text-anchor="middle" font-size="11" fill="#b9dcc6">Serra</text></g>
  <text id="lb1" x="68" y="38" text-anchor="middle" font-size="11" font-weight="700" fill="#fff"></text>
  <text id="lb4" x="316" y="56" text-anchor="middle" font-size="11" font-weight="700" fill="#fff"></text>
  <text id="lb3" x="198" y="88" font-size="11" font-weight="700" fill="#fff"></text>`;
}
function renderSerra() {
  const net = S.pvW - S.loadW;
  const on = (id, v) => { const p = $('#' + id); if (p) p.classList.toggle('off', !v); };
  on('p1', S.pvW > 1); on('p2', S.pvW > 1); on('p3', net > 0.5); on('p4', S.pvW > 1); on('p5', net < -0.5);
  const fb = $('#fb'); if (fb) { const h = 36 * S.batt.soc / 100; fb.setAttribute('height', h.toFixed(1)); fb.setAttribute('y', (41 - h).toFixed(1)); }
  const lb1 = $('#lb1'); if (lb1) lb1.textContent = S.pvW > 1 ? fmt(S.pvW) + ' W' : '';
  const lb4 = $('#lb4'); if (lb4) lb4.textContent = fmt(S.loadW, 1) + ' W';
  const lb3 = $('#lb3'); if (lb3) lb3.textContent = net > 0.5 ? '+' + fmt(net) + ' W' : '';
  $('#flow-mode').textContent = S.pvW > 1 ? (net > 0 ? 'Pannelli → batteria' : 'Pannelli + batteria') : 'Notte · va a batteria';
  $('#f-in').textContent = fmt(S.pvW) + ' W';
  $('#f-out').textContent = fmt(S.loadW, 1) + ' W';
  $('#f-net').textContent = (net >= 0 ? '+' : '−') + fmt(Math.abs(net), Math.abs(net) < 10 ? 1 : 0) + ' W';
  $('#b-fill').style.height = S.batt.soc + '%';
  $('#b-pct').textContent = fmt(S.batt.soc) + '%';
  const usable = BATT_WH * (S.batt.soc - 10) / 100, perDay = 72;
  $('#b-title').textContent = net > 0.5 ? 'In carica dal sole' : (S.pvW > 1 ? 'Il sole copre quasi tutto' : 'Notte: alimenta la serra');
  $('#b-sub').textContent = `${fmt(usable)} Wh disponibili. Consumo medio stimato: ${perDay} Wh al giorno.`;
  $('#b-prod').textContent = fmt(S.prod) + ' Wh';
  $('#b-cons').textContent = fmt(S.cons) + ' Wh';
  $('#b-auto').textContent = '≈ ' + fmt(Math.max(0, usable / perDay)) + ' giorni';
  $('#b-temp').textContent = fmt(S.batt.temp, 1) + ' °C';
  // dispositivi
  const warn = DEV.filter(d => d.onBuf || (d.buf != null && d.buf < 20)).length;
  $('#dev-sum').textContent = warn ? `${warn} da controllare` : 'tutti a posto';
  $('#devs').innerHTML = DEV.map(d => {
    const busy = (d.id === 'pump' && S.irr) || (d.id === 'valve' + (S.irr && S.irr.bed)) || (d.id === 'fan' && S.fanOn) || (d.id === 'led' && S.ledOn) || (S.capturing === d.id);
    const st = d.onBuf ? '<span class="pill warn">A batteria</span>' : (d.buf != null && d.buf < 20 ? '<span class="pill bad">Scarica</span>' : busy ? '<span class="pill info">In funzione</span>' : '<span class="pill ok">OK</span>');
    const w = deviceWatts(d);
    const meta = d.buf != null ? `Batteria tampone ${fmt(d.buf)}% · ${fmt(w, w < 1 ? 2 : 1)} W` : `Dalla batteria centrale · ${fmt(w, w < 1 ? 2 : 1)} W`;
    const col = d.buf == null ? '' : `<div class="bar"><i style="width:${d.buf}%;background:${d.buf < 20 ? 'var(--alert)' : d.buf < 50 ? 'var(--warn)' : 'var(--leaf)'}"></i></div>`;
    return `<button class="dev" data-dev="${d.id}"><span class="ic">${ico(d.ico)}</span><div><b><span>${esc(d.name)}</span>${st}</b><div class="meta">${meta}</div>${col}</div></button>`;
  }).join('');
  // clima e acqua
  const envs = [
    ['therm', 'Aria', fmt(S.air.t, 1) + ' °C'], ['drop', 'Umidità aria', fmt(S.air.rh) + '%'], ['co2', 'CO₂', fmt(S.air.co2) + ' ppm'], ['lux', 'Luce', S.air.lux > 999 ? fmt(S.air.lux / 1000, 1) + 'k lux' : fmt(S.air.lux) + ' lux'],
    ['leaf', 'Terreno A · lattuga', fmt(S.beds.A.m) + '%', S.beds.A.m], ['leaf', 'Terreno B · basilico', fmt(S.beds.B.m) + '%', S.beds.B.m], ['leaf', 'Terreno C · pomodorini', fmt(S.beds.C.m) + '%', S.beds.C.m],
    ['tank', 'Serbatoio', fmt(S.tank.lvl) + '%', S.tank.lvl], ['flask', 'Nutrienti (EC)', fmt(S.tank.ec, 2) + ' mS/cm'], ['flask', 'pH acqua', fmt(S.tank.ph, 1)]
  ];
  $('#env').innerHTML = envs.map(e => `<div><span>${ico(e[0], 'width:15px;height:15px')}${e[1]}</span><b>${e[2]}</b>${e[3] != null ? `<div class="bar"><i style="width:${e[3]}%;background:${e[3] < 30 ? 'var(--warn)' : 'var(--water)'}"></i></div>` : ''}</div>`).join('');
  $$('#irr-seg button').forEach(b => b.setAttribute('aria-pressed', S.irr && S.irr.bed === b.dataset.bed ? 'true' : 'false'));
  $('#fan-note').textContent = S.fanOn ? 'Accesa adesso' : (S.fan === 'auto' ? 'Automatica sopra 26 °C o 85% di umidità' : 'Spenta');
  $('#led-note').textContent = S.ledOn ? 'Accese adesso · 18 W' : (S.led === 'auto' ? 'Automatiche: 3 ore dopo il tramonto se la batteria è sopra il 60%' : 'Spente');
}
function deviceWatts(d) {
  if (d.id === 'pump') return S.irr ? 18 : 0;
  if (d.id === 'fan') return S.fanOn ? 6 : 0;
  if (d.id === 'led') return S.ledOn ? 18 : 0;
  if (d.id.startsWith('valve')) return S.irr && d.id === 'valve' + S.irr.bed ? 0.3 : 0.02;
  if (S.capturing === d.id) return 0.9;
  return d.w;
}
function whyTable() {
  const rows = [
    ['Consumo stimato con luci LED d’inverno', '≈ 98 Wh/giorno'],
    ['Consumo in risparmio energetico (senza LED)', '≈ 44 Wh/giorno'],
    ['Produzione di 2 × 100 W in dicembre', '≈ 300–400 Wh/giorno'],
    ['Produzione media annua (sud Italia)', '≈ 840 Wh/giorno'],
    ['Energia utile della batteria (90% di 1.280 Wh)', '1.150 Wh'],
    ['Autonomia senza sole', '12–26 giorni'],
    ['Costo del kit energia (pannelli, MPPT, batterie)', '≈ 525–620 €']
  ];
  $('#why-t').innerHTML = '<thead><tr><th>Voce</th><th>Valore</th></tr></thead><tbody>' + rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('') + '</tbody>';
}
function drawPvChart() {
  const box = $('#pv-chart'); if (!box) return;
  const svg = box.querySelector('svg');
  const W = box.clientWidth, H = box.clientHeight || 170; if (!W) return;
  const narrow = W < 520;
  const pl = 34, pr = 10, pt = 14, pb = 22;
  const mx = Math.max(60, Math.max.apply(null, PVDAY.map(p => p.w)) * 1.15);
  const x = i => pl + (W - pl - pr) * i / 96, y = v => pt + (H - pt - pb) * (1 - v / mx);
  const nowI = (Date.now() - new Date().setHours(0, 0, 0, 0)) / 900000;
  const ptsAll = PVDAY.map((p, i) => `${x(i).toFixed(1)},${y(p.w).toFixed(1)}`);
  const past = PVDAY.slice(0, Math.floor(nowI) + 1).map((p, i) => `${x(i).toFixed(1)},${y(p.w).toFixed(1)}`);
  const peak = PVDAY.reduce((a, b) => b.w > a.w ? b : a, PVDAY[0]);
  const ticks = [0, Math.round(mx / 2 / 10) * 10];
  let g = `<defs><linearGradient id="gpv" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#F5B82E" stop-opacity=".55"/><stop offset="1" stop-color="#F5B82E" stop-opacity=".05"/></linearGradient></defs>`;
  ticks.forEach(t => { g += `<line x1="${pl}" x2="${W - pr}" y1="${y(t)}" y2="${y(t)}" stroke="currentColor" stroke-opacity=".12"/><text x="${pl - 6}" y="${y(t) + 4}" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">${t}</text>`; });
  g += `<text x="${pl - 6}" y="${pt - 2}" font-size="11" text-anchor="end" fill="currentColor" opacity=".6">W</text>`;
  [0, 6, 12, 18, 24].forEach(h => { if (narrow && (h === 0 || h === 24)) return; g += `<text x="${x(h * 4)}" y="${H - 4}" font-size="11" text-anchor="middle" fill="currentColor" opacity=".6">${h}:00</text>`; });
  g += `<polyline points="${ptsAll.join(' ')}" fill="none" stroke="#F5B82E" stroke-width="2" stroke-dasharray="4 5" opacity=".7"/>`;
  if (past.length > 1) g += `<polygon points="${x(0)},${y(0)} ${past.join(' ')} ${x(Math.floor(nowI))},${y(0)}" fill="url(#gpv)"/><polyline points="${past.join(' ')}" fill="none" stroke="#e39a12" stroke-width="2.5"/>`;
  g += `<line x1="${x(nowI)}" x2="${x(nowI)}" y1="${pt}" y2="${H - pb}" stroke="currentColor" stroke-opacity=".5" stroke-dasharray="2 3"/><text x="${x(nowI)}" y="${pt - 3}" font-size="11" text-anchor="middle" fill="currentColor">ora</text>`;
  if (peak.w > 1) g += `<circle cx="${x(PVDAY.indexOf(peak))}" cy="${y(peak.w)}" r="4" fill="#e39a12"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = g;
  $('#chart-note').textContent = peak.w > 1 ? `picco ${fmt(peak.w)} W alle ${hhmm(peak.t)} · tratteggio = previsione` : 'nessuna produzione oggi';
}

/* ======================= scansione ======================= */
const SCAN = { bed: 'A', src: null, heat: null, last: null, busy: false, model: null, modelState: 'none' };
const CLASSES = [
  { k: 'sana', label: 'Pianta sana' }, { k: 'giallo', label: 'Virus e ingiallimento' },
  { k: 'marciume', label: 'Marciume' }, { k: 'terriccio', label: 'Terriccio' }
];
function setShot(canvas, tag) {
  const c = $('#shot-c'), h = $('#shot-heat');
  c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0);
  h.width = canvas.width; h.height = canvas.height; h.getContext('2d').clearRect(0, 0, h.width, h.height);
  c.hidden = false; h.hidden = true; $('#shot-empty').hidden = true; $('#shot').classList.add('has');
  const t = $('#shot-tag'); t.hidden = !tag; t.textContent = tag || '';
  SCAN.src = c;
}
async function fromFile(file) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const max = 1024, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    setShot(cv, 'La tua foto');
    analyze();
  } catch (e) {
    showResultError('Non riesco ad aprire questa foto. Prova con un’altra (JPG o PNG).');
  } finally { URL.revokeObjectURL(url); }
}
function sampleCanvas(kind) {
  const W = 640, H = 480, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'), r = seeded(kind.length * 97 + 3);
  if (kind === 'terriccio') {
    g.fillStyle = '#5a3d27'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) { const v = r(); g.fillStyle = v < .45 ? 'rgba(40,26,16,.6)' : v < .8 ? 'rgba(118,82,52,.55)' : 'rgba(160,140,120,.6)'; const s = 1 + r() * 4; g.fillRect(r() * W, r() * H, s, s); }
    for (let i = 0; i < 28; i++) { g.fillStyle = `rgba(${150 + r() * 50},${135 + r() * 40},${115 + r() * 30},.9)`; g.beginPath(); g.ellipse(r() * W, r() * H, 4 + r() * 9, 3 + r() * 6, r() * 3, 0, 7); g.fill(); }
    return cv;
  }
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#e4dfd3'); bg.addColorStop(1, '#c9c2b2');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2500; i++) { g.fillStyle = 'rgba(120,110,95,.06)'; g.fillRect(r() * W, r() * H, 2, 2); }
  const leaf = () => { g.beginPath(); g.moveTo(96, 250); g.bezierCurveTo(170, 70, 470, 60, 560, 236); g.bezierCurveTo(470, 410, 190, 420, 96, 250); g.closePath(); };
  g.save(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
  leaf();
  const lg = g.createLinearGradient(100, 100, 540, 400);
  if (kind === 'gialla') { lg.addColorStop(0, '#8fae35'); lg.addColorStop(.5, '#c9bd3a'); lg.addColorStop(1, '#e0c23c'); }
  else { lg.addColorStop(0, '#2f7f35'); lg.addColorStop(1, '#5fb24f'); }
  g.fillStyle = lg; g.fill(); g.restore();
  g.save(); leaf(); g.clip();
  if (kind === 'gialla') {
    for (let i = 0; i < 26; i++) { g.fillStyle = r() < .5 ? 'rgba(236,206,64,.75)' : 'rgba(150,175,60,.6)'; g.beginPath(); g.ellipse(140 + r() * 380, 130 + r() * 230, 14 + r() * 30, 10 + r() * 20, r() * 3, 0, 7); g.fill(); }
  }
  if (kind === 'marciume') {
    for (let i = 0; i < 9; i++) {
      const x = 170 + r() * 320, y = 150 + r() * 190, s = 16 + r() * 26;
      const sg = g.createRadialGradient(x, y, 1, x, y, s);
      sg.addColorStop(0, '#2a1a0e'); sg.addColorStop(.55, '#6b4020'); sg.addColorStop(.85, '#8e6a2c'); sg.addColorStop(1, 'rgba(160,150,60,0)');
      g.fillStyle = sg; g.beginPath(); g.ellipse(x, y, s, s * .8, r() * 3, 0, 7); g.fill();
    }
    g.fillStyle = 'rgba(92,58,28,.85)'; g.beginPath(); g.ellipse(520, 250, 60, 70, .3, 0, 7); g.fill();
  }
  g.strokeStyle = kind === 'gialla' ? 'rgba(250,240,170,.75)' : 'rgba(200,240,170,.65)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(100, 250); g.quadraticCurveTo(330, 222, 556, 238); g.stroke();
  g.lineWidth = 2;
  for (let i = 0; i < 7; i++) { const x = 150 + i * 55; const yy = 250 - (x - 100) * .05; g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + 40, yy - 60, x + 70, yy - 110 + i * 6); g.moveTo(x, yy); g.quadraticCurveTo(x + 40, yy + 60, x + 70, yy + 105 - i * 6); g.stroke(); }
  g.restore();
  g.strokeStyle = '#3c6b2a'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(98, 250); g.lineTo(30, 290); g.stroke();
  return cv;
}
function rgb2hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx];
}
function colorAnalysis(src) {
  const Wd = 200, k = Wd / src.width, Hd = Math.max(1, Math.round(src.height * k));
  const cv = document.createElement('canvas'); cv.width = Wd; cv.height = Hd;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, Wd, Hd);
  const px = g.getImageData(0, 0, Wd, Hd).data, N = Wd * Hd;
  const cls = new Uint8Array(N); // 1 verde, 2 giallo, 3 marrone, 4 scuro
  for (let i = 0; i < N; i++) {
    const [h, s, v] = rgb2hsv(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    if (h >= 68 && h <= 170 && s > 0.2 && v > 0.16) cls[i] = 1;
    else if (h >= 38 && h < 68 && s > 0.32 && v > 0.38) cls[i] = 2;
    else if (h >= 5 && h < 40 && s > 0.28 && v > 0.08 && v < 0.72) cls[i] = 3;
    else if (v < 0.14) cls[i] = 4;
  }
  // zona della foglia: righe e colonne che contengono verde/giallo, poi vicinanza (dilatazione)
  const rowMin = new Int16Array(Hd).fill(Wd), rowMax = new Int16Array(Hd).fill(-1), colMin = new Int16Array(Wd).fill(Hd), colMax = new Int16Array(Wd).fill(-1);
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    const c = cls[y * Wd + x]; if (c !== 1 && c !== 2) continue;
    if (x < rowMin[y]) rowMin[y] = x; if (x > rowMax[y]) rowMax[y] = x;
    if (y < colMin[x]) colMin[x] = y; if (y > colMax[x]) colMax[x] = y;
  }
  const R = 9, near = new Uint8Array(N), tmp = new Uint8Array(N);
  for (let y = 0; y < Hd; y++) { let last = -999; for (let x = 0; x < Wd; x++) { const c = cls[y * Wd + x]; if (c === 1 || c === 2) last = x; if (x - last <= R) tmp[y * Wd + x] = 1; } last = 9999; for (let x = Wd - 1; x >= 0; x--) { const c = cls[y * Wd + x]; if (c === 1 || c === 2) last = x; if (last - x <= R) tmp[y * Wd + x] = 1; } }
  for (let x = 0; x < Wd; x++) { let last = -999; for (let y = 0; y < Hd; y++) { if (tmp[y * Wd + x]) last = y; if (y - last <= R) near[y * Wd + x] = 1; } last = 9999; for (let y = Hd - 1; y >= 0; y--) { if (tmp[y * Wd + x]) last = y; if (last - y <= R) near[y * Wd + x] = 1; } }
  let G = 0, Y = 0, Bi = 0, Bk = 0, Bo = 0, D = 0;
  const heat = g.createImageData(Wd, Hd), hp = heat.data;
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    const i = y * Wd + x, c = cls[i];
    const inside = x >= rowMin[y] && x <= rowMax[y] && y >= colMin[x] && y <= colMax[x] && near[i];
    let col = null;
    if (c === 1) G++;
    else if (c === 2) { Y++; col = [255, 196, 0, 190]; }
    else if (c === 3 || (c === 4 && inside)) { if (inside) { if (c === 3) Bi++; else Bk++; col = [255, 45, 30, 210]; } else Bo++; }
    else if (c === 4) D++;
    if (!col && !inside && c !== 1) col = [8, 16, 12, 120];
    if (col) { hp[i * 4] = col[0]; hp[i * 4 + 1] = col[1]; hp[i * 4 + 2] = col[2]; hp[i * 4 + 3] = col[3]; }
  }
  g.putImageData(heat, 0, 0);
  const rot = Bi + 0.4 * Bk, veg = G + Y + rot;
  let sc;
  if (veg / N < 0.05) sc = { sana: -2, giallo: -2, marciume: -1.5, terriccio: (Bo + D) / N > 0.25 ? 3 : 1.2 };
  else {
    const gr = G / veg, yr = Y / veg, br = rot / veg;
    sc = { sana: 3 * gr - 5 * yr - 14 * br, giallo: 7 * yr - 0.6 - 3 * br, marciume: 25 * br - 0.6, terriccio: veg / N < 0.12 ? 0.5 : -2.5 };
  }
  const ex = {}; let sum = 0; for (const kk in sc) { ex[kk] = Math.exp(sc[kk] * 0.9); sum += ex[kk]; }
  const probs = {}; for (const kk in ex) probs[kk] = 0.92 * ex[kk] / sum + 0.02;
  return { probs, heat: cv, stats: { G: G / N, Y: Y / N, B: rot / N, veg: veg / N } };
}
function mapLabel(name) {
  const n = String(name).toLowerCase();
  if (/san|health|ok|buon/.test(n)) return 'sana';
  if (/vir|giall|yellow|clor/.test(n)) return 'giallo';
  if (/marc|rot|muff|fung|macch/.test(n)) return 'marciume';
  if (/terr|soil|suol|vuot|sfondo/.test(n)) return 'terriccio';
  return null;
}
async function loadModel(url) {
  url = String(url || '').trim(); if (!url) { SCAN.model = null; SCAN.modelState = 'none'; renderEngine(); return; }
  if (!/\/$/.test(url)) url += '/';
  SCAN.modelState = 'loading'; renderEngine();
  try {
    await loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@1.3.1/dist/tf.min.js');
    await loadScript('https://cdn.jsdelivr.net/npm/@teachablemachine/image@0.8/dist/teachablemachine-image.min.js');
    SCAN.model = await window.tmImage.load(url + 'model.json', url + 'metadata.json');
    SCAN.modelState = 'ok';
  } catch (e) { SCAN.model = null; SCAN.modelState = 'error'; }
  renderEngine();
}
function renderEngine() {
  const m = {
    none: `${ico('eye', 'width:16px;height:16px')}Motore: analisi del colore sul telefono. <button class="link" id="eng-set">Collega il modello del team</button>`,
    loading: `${ico('eye', 'width:16px;height:16px')}Carico il modello Teachable Machine…`,
    ok: `<span class="pill ok">${ico('check', 'width:14px;height:14px')}Modello del team collegato</span> Teachable Machine · 4 classi, più la mappa delle zone sospette.`,
    error: `<span class="pill warn">Modello non raggiungibile</span> Uso l’analisi del colore. Nella versione online il link funziona.`
  }[SCAN.modelState];
  $('#engine').innerHTML = m;
  const b = $('#eng-set'); if (b) b.addEventListener('click', () => openSheet('sheet-settings'));
  const st = $('#set-model-st'); if (st) st.textContent = { none: '', loading: 'Collegamento…', ok: 'Collegato.', error: 'Non riesco a caricarlo da qui: controlla il link.' }[SCAN.modelState];
}
async function analyze() {
  if (!SCAN.src) return;
  if (SCAN.busy) { SCAN.again = true; return; }
  SCAN.busy = true; $('#shot').classList.add('busy');
  $('#result').innerHTML = `<div class="card"><h3>Analizzo la foto…</h3><p class="muted" style="margin:6px 0 0">Guardo il colore delle foglie e leggo il sensore del bancale ${SCAN.bed}.</p></div>`;
  const t0 = performance.now();
  const ca = colorAnalysis(SCAN.src);
  let probs = ca.probs, engine = 'colore';
  if (SCAN.model) {
    try {
      const pred = await SCAN.model.predict(SCAN.src);
      const p = { sana: 0, giallo: 0, marciume: 0, terriccio: 0 }; let ok = false;
      pred.forEach(q => { const k = mapLabel(q.className); if (k) { p[k] += q.probability; ok = true; } });
      if (ok) { probs = p; engine = 'modello'; }
    } catch (e) { /* resta l'analisi del colore */ }
  }
  const wait = 1500 - (performance.now() - t0); if (wait > 0) await sleep(wait);
  const h = $('#shot-heat'); const hg = h.getContext('2d'); hg.clearRect(0, 0, h.width, h.height); hg.imageSmoothingEnabled = true; hg.drawImage(ca.heat, 0, 0, h.width, h.height);
  SCAN.busy = false; $('#shot').classList.remove('busy');
  const res = verdict(probs, engine);
  SCAN.last = res;
  if (SCAN.again) { SCAN.again = false; analyze(); return; }
  renderResult(res);
  saveHistory(res);
  if (window.innerWidth < 900) setTimeout(() => { const r = $('#result'); window.scrollTo({ top: r.getBoundingClientRect().top + window.scrollY - 84, behavior: 'smooth' }); }, 250);
}
function verdict(probs, engine) {
  const top = CLASSES.map(c => c.k).reduce((a, b) => probs[b] > probs[a] ? b : a, 'sana');
  const bed = SCAN.bed, m = S.beds[bed].m, dry = m < 35, wet = m > 78;
  let v;
  if (top === 'terriccio') v = { cls: 'none', title: 'Non vedo una pianta', text: 'Nella foto c’è soprattutto terriccio. Avvicinati a una foglia e riprova.', steps: ['Inquadra una foglia sola, da 15–20 cm.', 'Usa la luce del giorno, senza flash.'], act: null };
  else if (top === 'sana') v = dry
    ? { cls: 'thirst', title: 'Sana, ma il terreno è secco', text: `Le foglie stanno bene. Il terreno del bancale ${bed} però è al ${fmt(m)}%: tra poco avrà sete.`, steps: [`Irriga il bancale ${bed} per 2 minuti.`, 'Ricontrolla domani.'], act: 'irr' }
    : { cls: 'ok', title: 'Pianta sana', text: 'Foglie verdi e uniformi, nessuna macchia sospetta.', steps: ['Niente da fare: il prossimo controllo automatico è tra 30 minuti.'], act: null };
  else if (top === 'giallo') v = dry
    ? { cls: 'thirst', title: 'Ha sete, non è malata', text: `Le foglie ingialliscono ma il terreno del bancale ${bed} è secco (${fmt(m)}%). È la sete.`, steps: [`Irriga il bancale ${bed} adesso.`, 'Scatta una nuova foto tra 24 ore: il verde dovrebbe tornare.', 'Se resta gialla con il terreno umido, allora è malattia.'], act: 'irr' }
    : { cls: 'sick', title: 'Possibile virus o carenza', text: `Foglie gialle con terreno umido (${fmt(m)}%): non è sete. Può essere un virus o una carenza di nutrienti.`, steps: ['Sposta o isola la pianta dalle vicine.', 'Guarda sotto le foglie: gli afidi trasmettono molti virus.', 'Controlla i nutrienti dell’acqua: EC tra 1,2 e 1,8 mS/cm per lattuga e basilico, tra 2 e 3 per i pomodori.'], act: 'flag' };
  else v = wet
    ? { cls: 'rot', title: 'Troppa acqua: marciume', text: `Macchie scure e terreno fradicio (${fmt(m)}%). Le radici soffrono l’acqua in eccesso.`, steps: ['Sospendi l’irrigazione di questo bancale.', 'Togli le foglie colpite con forbici pulite.', 'Accendi la ventola per abbassare l’umidità.'], act: 'fan' }
    : { cls: 'rot', title: 'Possibile marciume o fungo', text: 'Ci sono macchie scure sulla foglia. Spesso è un fungo che si diffonde con l’umidità.', steps: ['Togli le foglie colpite e buttale fuori dalla serra.', 'Accendi la ventola: l’umidità sotto l’85% frena i funghi.', 'Ricontrolla le piante vicine con una foto.'], act: 'fan' };
  return Object.assign(v, { probs, top, bed, m, engine, t: Date.now() });
}
function renderResult(v) {
  const pct = Math.round(v.probs[v.top] * 100);
  const ringOff = (2 * Math.PI * 32 * (1 - v.m / 100)).toFixed(1);
  const dry = v.m < 35;
  const actBtn = v.act === 'irr' ? `<button class="btn" data-act="irr">${ico('drop')}Irriga il bancale ${v.bed}</button>`
    : v.act === 'fan' ? `<button class="btn" data-act="fan">${ico('fan')}Accendi la ventola</button>`
    : v.act === 'flag' ? `<button class="btn" data-act="flag">${ico('alert')}Segna da controllare</button>` : '';
  $('#result').innerHTML = `
  <div class="verdict ${v.cls}"><span class="conf">${v.engine === 'modello' ? 'Modello del team' : 'Analisi del colore'} · sicurezza ${pct}%</span><h3>${esc(v.title)}</h3><p style="margin:0">${esc(v.text)}</p></div>
  ${v.cls === 'none' ? '' : `<div class="card"><div class="row between" style="margin-bottom:10px"><h3>Sete o malattia?</h3><span class="pill ${dry ? 'info' : 'ok'}">Bancale ${v.bed}</span></div>
    <div class="gauge"><div class="ring"><svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="32" stroke="var(--surf2)" stroke-width="9" fill="none"/><circle cx="38" cy="38" r="32" stroke="${dry ? 'var(--warn)' : 'var(--water)'}" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 32).toFixed(1)}" stroke-dashoffset="${ringOff}"/></svg><b>${fmt(v.m)}%</b></div>
    <p style="margin:0">${dry ? 'Il terreno è <b>secco</b>: se la pianta soffre, la causa più probabile è la sete.' : 'Il terreno è <b>umido</b>: la pianta ha acqua, quindi un sintomo sulle foglie non viene dalla sete.'}</p></div></div>`}
  <div class="card"><h3 style="margin-bottom:10px">Cosa fare</h3><ol class="steps">${v.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <div class="row" style="gap:10px;flex-wrap:wrap;margin-top:14px">${actBtn}<button class="btn ghost" id="heat-btn" aria-pressed="false">${ico('target')}Mostra zone sospette</button></div></div>
  <div class="card"><h3 style="margin-bottom:12px">Le 4 classi del modello</h3><div class="probs">${CLASSES.map(c => { const p = Math.round(v.probs[c.k] * 100); return `<div class="prob"><span>${c.label}</span><div class="bar"><i style="width:${p}%;background:${c.k === v.top ? 'var(--leaf)' : 'var(--muted)'}"></i></div><b>${p}%</b></div>`; }).join('')}</div>
    <p class="small muted" style="margin:12px 0 0">Il risultato aiuta, non sostituisce l’occhio di un esperto.</p></div>`;
  const hb = $('#heat-btn');
  hb.addEventListener('click', () => { const on = hb.getAttribute('aria-pressed') !== 'true'; hb.setAttribute('aria-pressed', on); $('#shot-heat').hidden = !on; hb.lastChild.textContent = on ? 'Nascondi zone sospette' : 'Mostra zone sospette'; });
  const ab = $('#result [data-act]');
  if (ab) ab.addEventListener('click', () => {
    if (v.act === 'irr') startIrrigation(v.bed);
    if (v.act === 'fan') { setMode('fan', 'on'); notify({ cat: 'climate', title: 'Ventola accesa', body: 'Abbasso l’umidità per fermare muffe e funghi.' }); }
    if (v.act === 'flag') notify({ cat: 'plant', level: 'warn', title: `Pianta del bancale ${v.bed} da controllare`, body: 'Segnata dalla scansione: isolala e ricontrolla tra 2 giorni.' });
    ab.disabled = true; ab.lastChild.textContent = 'Fatto';
  });
}
function showResultError(msg) { $('#result').innerHTML = `<div class="card"><h3>Ops</h3><p class="muted">${esc(msg)}</p></div>`; }
const HIST = store.get('history', []);
function saveHistory(v) {
  const th = document.createElement('canvas'); const k = 160 / SCAN.src.width; th.width = 160; th.height = Math.round(SCAN.src.height * k);
  th.getContext('2d').drawImage(SCAN.src, 0, 0, th.width, th.height);
  HIST.unshift({ img: th.toDataURL('image/jpeg', 0.7), title: v.title, cls: v.cls, bed: v.bed, t: v.t });
  while (HIST.length > 12) HIST.pop();
  store.set('history', HIST); renderHistory();
}
function renderHistory() {
  $('#history').innerHTML = HIST.length ? HIST.map(h => `<div class="hist"><img alt="" src="${esc(h.img)}"><div><b>${esc(h.title)}</b><span>Bancale ${esc(h.bed)} · ${ago(h.t)}</span></div></div>`).join('')
    : '<p class="muted small" style="margin:0">Le tue scansioni appariranno qui.</p>';
}

/* ======================= comandi ======================= */
function startIrrigation(bed) {
  if (S.irr) { toast({ cat: 'water', title: 'Sto già irrigando', body: `Bancale ${S.irr.bed}: aspetta che finisca.` }); return; }
  S.irr = { bed, until: Date.now() + 120000 };
  notify({ cat: 'water', title: `Irrigo il bancale ${bed}`, body: `2 minuti a goccia. Terreno ora al ${fmt(S.beds[bed].m)}%.` });
  renderLive();
}
function setMode(kind, v) {
  S[kind] = v; $$(`#${kind}-seg button`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v ? 'true' : 'false'));
  tick();
}

/* ======================= fogli (sheet) ======================= */
let openId = null;
function openSheet(id) { closeSheet(); openId = id; $('#' + id).classList.add('on'); $('#scrim').classList.add('on'); const f = $('#' + id + ' button, #' + id + ' select'); if (f) f.focus({ preventScroll: true }); }
function closeSheet() { if (!openId) return; $('#' + openId).classList.remove('on'); $('#scrim').classList.remove('on'); openId = null; }
function openDevice(id) {
  const d = devById(id); if (!d) return;
  const info = (window.Serra3D && Serra3D.INFO[id]) || {};
  const w = deviceWatts(d);
  const acts = [];
  if (id.startsWith('cam')) acts.push(`<button class="btn" data-a="shot">${ico('camera')}Scatta e analizza ora</button>`);
  if (id.startsWith('valve')) acts.push(`<button class="btn" data-a="irr">${ico('drop')}Irriga 2 minuti</button>`);
  if (id === 'pump') acts.push(`<button class="btn" data-a="irrA">${ico('drop')}Prova la pompa (bancale A)</button>`);
  if (id === 'fan') acts.push(`<button class="btn" data-a="fan">${ico('fan')}${S.fanOn ? 'Spegni' : 'Accendi'}</button>`);
  if (id === 'led') acts.push(`<button class="btn" data-a="led">${ico('bulb')}${S.ledOn ? 'Spegni' : 'Accendi'}</button>`);
  const hot = { controller: 'controller', pump: 'pump', fan: 'fan', led: 'led' }[id] || id;
  acts.push(`<button class="btn ghost" data-a="3d">${ico('cube')}Vedi nel 3D</button>`);
  $('#dev-body').innerHTML = `<div class="row between"><h2 id="dev-h">${esc(d.name)}</h2><span class="pill">${esc(d.kind)}</span></div>
    <p class="muted">${esc(info.text || d.where)}</p>
    <div class="kv" style="margin:14px 0">
      <div><b>${d.buf != null ? fmt(d.buf) + '%' : '—'}</b><span>batteria tampone</span></div>
      <div><b>${fmt(w, w < 1 ? 2 : 1)} W</b><span>consumo adesso</span></div>
      <div><b>${d.onBuf ? 'Tampone' : 'Centrale'}</b><span>alimentazione</span></div>
      <div><b>−${54 + (id.length * 3) % 17} dBm</b><span>segnale Wi-Fi</span></div>
    </div>
    ${d.onBuf ? '<p class="pill warn" style="white-space:normal">Il cavo dalla batteria centrale non porta corrente: controlla il connettore.</p>' : ''}
    <div class="row" style="gap:10px;flex-wrap:wrap;margin-top:12px">${acts.join('')}</div>`;
  $$('#dev-body [data-a]').forEach(b => b.addEventListener('click', () => {
    const a = b.dataset.a; closeSheet();
    if (a === 'shot') { notify({ cat: 'plant', title: `${d.name}: scatto in corso`, body: 'Foto e analisi in pochi secondi.' }); capture(id); }
    if (a === 'irr') startIrrigation(id.slice(-1));
    if (a === 'irrA') startIrrigation('A');
    if (a === 'fan') setMode('fan', S.fanOn ? 'off' : 'on');
    if (a === 'led') setMode('led', S.ledOn ? 'off' : 'on');
    if (a === '3d') { go('modello-3d'); setTimeout(() => { V3.want = { mode: 'proto', focus: hot }; apply3DWant(); }, 60); }
  }));
  openSheet('sheet-dev');
}

/* ======================= 3D ======================= */
const V3 = { ready: false, loading: false, mode: 'proto', night: false, rot: true, scenes: {}, cur: null, sel: null, selPoint: null, want: null, tween: null };
const PARTS = {
  proto: ['plantC3', 'cam1', 'cam2', 'valveA', 'soilA', 'controller', 'tank', 'pump', 'fan', 'led', 'pv', 'battery'],
  module: ['gantry', 'nft', 'mpv', 'mtank', 'hut', 'fans', 'pad']
};
async function init3D() {
  if (V3.ready || V3.loading || V3.failed) return;
  V3.loading = true;
  try {
    await loadScript(new URL('three.min.js', location.href).href);
    $('#v3d-load-t').textContent = 'Quasi pronto…';
    await loadScript(new URL('OrbitControls.js', location.href).href);
  } catch (e) {
    $('#v3d-load-t').textContent = 'Non riesco a caricare il motore 3D. Controlla la connessione e riapri questa scheda.';
    V3.loading = false; return;
  }
  const wrap = $('#v3d');
  let r;
  try { r = new THREE.WebGLRenderer({ antialias: true }); }
  catch (e) {
    $('#v3d-load-t').textContent = 'Questo browser non riesce a disegnare in 3D (WebGL spento). Prova con Chrome o Safari aggiornati.';
    V3.loading = false; V3.failed = true; return;
  }
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  wrap.insertBefore(r.domElement, wrap.firstChild);
  V3.r = r;
  V3.cam = new THREE.PerspectiveCamera(45, 1, 0.05, 4000);
  V3.ctl = new THREE.OrbitControls(V3.cam, r.domElement);
  V3.ctl.enableDamping = true; V3.ctl.dampingFactor = 0.08; V3.ctl.autoRotate = true; V3.ctl.autoRotateSpeed = 0.7;
  V3.ctl.maxPolarAngle = Math.PI * 0.49;
  V3.ctl.addEventListener('start', () => { V3.tween = null; if (V3.rot) { V3.rot = false; V3.ctl.autoRotate = false; $('#t-rot').setAttribute('aria-pressed', 'false'); } $('#v3d-hint').hidden = true; });
  let down = null;
  r.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  r.domElement.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) pick(e); down = null; });
  const ro = new ResizeObserver(size3D); ro.observe(wrap);
  V3.ready = true; V3.loading = false;
  $('#v3d-load').hidden = true;
  setScene(V3.mode);
  size3D();
  loop3D();
  apply3DWant();
}
function size3D() {
  if (!V3.r) return;
  const w = $('#v3d').clientWidth, h = $('#v3d').clientHeight; if (!w || !h) return;
  V3.r.setSize(w, h, false); V3.cam.aspect = w / h; V3.cam.updateProjectionMatrix();
  V3.cam.fov = w < 520 ? 55 : 45; V3.cam.updateProjectionMatrix();
}
function buildScene(mode) {
  const scene = new THREE.Scene();
  const proto = mode === 'proto';
  const env = Serra3D.environment(scene, proto ? { ground: 40, shadowSize: 5, night: V3.night, sunPos: [6, 10, -8] } : { ground: 240, shadowSize: 50, night: V3.night });
  const obj = proto ? Serra3D.buildPrototype() : Serra3D.buildModule();
  scene.add(obj.group);
  if (V3.night) { const a = new THREE.AmbientLight(0x6070a0, 0.35); scene.add(a); }
  return { scene, obj, mode, view: proto ? { pos: [3.6, 2.4, -3.8], target: [0, 0.75, -0.35], min: 1.2, max: 14 } : { pos: [42, 24, -48], target: [0, 2, 0], min: 4, max: 160 } };
}
function setScene(mode) {
  V3.mode = mode;
  $$('#m3d-seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode ? 'true' : 'false'));
  if (!V3.ready) return;
  const key = mode + (V3.night ? '-n' : '');
  if (!V3.scenes[key]) V3.scenes[key] = buildScene(mode);
  V3.cur = V3.scenes[key];
  resetView();
  V3.sel = null; V3.selPoint = null; $('#v3d-pin').style.display = 'none';
  renderParts(); renderInfo3D(null);
}
function resetView() {
  const v = V3.cur.view;
  V3.cam.position.set(v.pos[0], v.pos[1], v.pos[2]);
  V3.ctl.target.set(v.target[0], v.target[1], v.target[2]);
  V3.ctl.minDistance = v.min; V3.ctl.maxDistance = v.max;
  V3.ctl.update();
}
function findHot(id) {
  let found = null;
  V3.cur.scene.traverse(o => { if (!found && o.userData.hotspot === id && (!o.parent || o.parent.userData.hotspot !== id)) found = o; });
  return found;
}
function focusHot(id) {
  const o = findHot(id); if (!o) return;
  const box = new THREE.Box3().setFromObject(o);
  const c = box.getCenter(new THREE.Vector3()); const sz = box.getSize(new THREE.Vector3()).length();
  const dist = clamp(sz * 2.6, V3.cur.mode === 'proto' ? 1.4 : 10, V3.cur.mode === 'proto' ? 6 : 90);
  const dir = new THREE.Vector3().subVectors(V3.cam.position, V3.ctl.target).normalize();
  if (dir.y < 0.25) { dir.y = 0.35; dir.normalize(); }
  V3.tween = { t0: performance.now(), d: 800, fromP: V3.cam.position.clone(), fromT: V3.ctl.target.clone(), toP: c.clone().addScaledVector(dir, dist), toT: c.clone() };
  V3.rot = false; V3.ctl.autoRotate = false; $('#t-rot').setAttribute('aria-pressed', 'false');
  V3.sel = id; V3.selPoint = c; renderInfo3D(id); renderParts();
}
function pick(e) {
  const rect = V3.r.domElement.getBoundingClientRect();
  const m = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  const rc = new THREE.Raycaster(); rc.setFromCamera(m, V3.cam);
  const hits = rc.intersectObjects(V3.cur.scene.children, true);
  const h = hits.find(x => x.object.userData.hotspot && x.object.visible && !(x.object.material && x.object.material.blending === THREE.AdditiveBlending));
  if (!h) { V3.sel = null; V3.selPoint = null; $('#v3d-pin').style.display = 'none'; renderInfo3D(null); renderParts(); return; }
  const id = h.object.userData.hotspot;
  const key = /^bed[ABC]$/.test(id) ? id : id;
  V3.sel = key; V3.selPoint = h.point.clone(); renderInfo3D(key); renderParts();
}
function liveFor(id) {
  const d = devById(id === 'battery' || id === 'pv' ? '' : id);
  if (d) {
    const parts = [];
    if (d.buf != null) parts.push(`<span class="pill ${d.onBuf ? 'warn' : 'ok'}">Batteria tampone ${fmt(d.buf)}%</span>`);
    parts.push(`<span class="pill">${fmt(deviceWatts(d), 2)} W</span>`);
    if (d.onBuf) parts.push('<span class="pill warn">Cavo da ricollegare</span>');
    return parts.join('');
  }
  const bed = (id.match(/^(?:bed|soil|valve)([ABC])$/) || [])[1];
  if (bed) return `<span class="pill info">Terreno ${fmt(S.beds[bed].m)}%</span>${S.irr && S.irr.bed === bed ? '<span class="pill info">Irrigazione in corso</span>' : ''}`;
  const map = {
    plantC3: `<span class="pill bad">Foglie gialle</span><span class="pill info">Terreno C ${fmt(S.beds.C.m)}%</span>`,
    battery: `<span class="pill ok">${fmt(S.batt.soc)}%</span><span class="pill">${S.pvW - S.loadW > 0 ? 'in carica' : 'in uso'}</span>`,
    pv: `<span class="pill">${fmt(S.pvW)} W adesso</span><span class="pill">${fmt(S.prod)} Wh oggi</span>`,
    tank: `<span class="pill info">Livello ${fmt(S.tank.lvl)}%</span><span class="pill">EC ${fmt(S.tank.ec, 1)} · pH ${fmt(S.tank.ph, 1)}</span>`,
    gantry: '<span class="pill">6 telecamere</span><span class="pill">12.960 piante a passaggio</span>',
    nft: '<span class="pill">18 banconi × 36 m</span><span class="pill">5 piante segnalate</span>',
    mpv: '<span class="pill">48 pannelli</span>', mtank: '<span class="pill">≈ 75 m³</span>'
  };
  return map[id] || '';
}
function renderInfo3D(id) {
  const el = $('#info3d');
  if (!id) {
    el.innerHTML = V3.mode === 'proto'
      ? '<h3>Il prototipo del team</h3><p class="muted" style="margin:0">Serra da 2,4 × 1,6 m con 3 bancali, 2 telecamere AI, irrigazione a goccia a ciclo chiuso e 2 pannelli solari. Tocca un pezzo o scegli dalla lista.</p>'
      : '<h3>Modulo di produzione · 1.000 m²</h3><p class="muted" style="margin:0">Serra in vetro da 40 × 25 m con 18 banconi idroponici e 12.960 piante. Al posto di una telecamera per pianta, un carrello con 6 telecamere scorre sopra le file: i cerchi rossi sono le piante malate che ha trovato.</p>';
    return;
  }
  const inf = Serra3D.INFO[id] || { name: id, kind: '', text: '' };
  const isDev = !!devById(id);
  el.innerHTML = `<div class="row between"><h3>${esc(inf.name)}</h3><span class="pill">${esc(inf.kind)}</span></div><p class="muted" style="margin:0">${esc(inf.text)}</p><div class="row" id="live3d">${liveFor(id)}</div>${isDev ? `<div><button class="btn ghost" data-open="${id}">${ico('chip')}Apri il dispositivo</button></div>` : ''}`;
  const b = el.querySelector('[data-open]'); if (b) b.addEventListener('click', () => openDevice(id));
}
function renderParts() {
  $('#parts').innerHTML = PARTS[V3.mode].map(id => `<button class="chip" data-part="${id}" aria-pressed="${V3.sel === id}">${esc((Serra3D.INFO[id] || {}).name || id)}</button>`).join('');
}
function apply3DWant() {
  if (!V3.want || !V3.ready) return;
  const w = V3.want; V3.want = null;
  if (w.mode && w.mode !== V3.mode) setScene(w.mode);
  if (w.focus) focusHot(w.focus);
}
let last3D = 0;
function loop3D(ts) {
  requestAnimationFrame(loop3D);
  if (!V3.ready || cur !== 'modello-3d' || document.hidden) return;
  const t = (ts || 0) / 1000;
  if (V3.tween) {
    const k = clamp((performance.now() - V3.tween.t0) / V3.tween.d, 0, 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    V3.cam.position.lerpVectors(V3.tween.fromP, V3.tween.toP, e); V3.ctl.target.lerpVectors(V3.tween.fromT, V3.tween.toT, e);
    if (k >= 1) V3.tween = null;
  }
  V3.ctl.update();
  V3.cur.obj.update(t, { lights: S.ledOn || V3.night, irrigating: !!S.irr, fanOn: S.fanOn || !V3.night, scanning: !!S.capturing });
  V3.r.render(V3.cur.scene, V3.cam);
  const pin = $('#v3d-pin');
  if (V3.selPoint) {
    const p = V3.selPoint.clone().project(V3.cam);
    const w = V3.r.domElement.clientWidth, h = V3.r.domElement.clientHeight;
    pin.style.display = p.z < 1 ? 'block' : 'none';
    pin.style.left = ((p.x + 1) / 2 * w) + 'px'; pin.style.top = ((1 - p.y) / 2 * h) + 'px';
  }
  last3D = t;
}

/* ======================= navigazione ======================= */
const VIEWS = ['home', 'serra', 'scansiona', 'modello-3d', 'avvisi'];
let cur = null;
function go(v) { if (location.hash.slice(1) !== v) location.hash = v; else show(v); }
function show(v) {
  if (!VIEWS.includes(v)) v = 'home';
  cur = v;
  $$('.view').forEach(s => s.classList.toggle('on', s.id === 'v-' + v));
  $$('.tab').forEach(b => { if (b.dataset.go === v) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  window.scrollTo(0, 0);
  if (v === 'modello-3d') { init3D(); setTimeout(size3D, 30); }
  if (v === 'avvisi') { NOTES.forEach(n => { n.read = true; }); unread = 0; setTimeout(renderFeeds, 1500); $('#badge').hidden = true; }
  if (v === 'serra') { renderSerra(); requestAnimationFrame(drawPvChart); }
  if (v === 'home') { renderHome(); requestAnimationFrame(drawSunArc); }
}
function renderLive() {
  if (cur === 'home') renderHome();
  if (cur === 'serra') renderSerra();
  if (cur === 'modello-3d' && V3.sel) { const row = $('#live3d'); if (row) row.innerHTML = liveFor(V3.sel); }
}

/* ======================= demo per la giuria ======================= */
let demoRun = 0;
async function runDemo() {
  const id = ++demoRun;
  const bar = $('#demo-bar'), txt = $('#demo-t'), prog = $('#demo-p');
  const steps = [
    { v: 'home', d: 6000, s: 'PhytoSight controlla la serra giorno e notte: meteo dal vivo, salute delle piante, energia.' },
    { v: 'home', d: 5000, s: 'Un avviso arriva in tempo reale: la Camera AI 2 ha visto foglie gialle.', f: () => notify({ cat: 'plant', level: 'warn', title: 'Camera AI 2: foglie gialle sulla pianta C3', body: 'Terreno di C al 61%: non sembra sete. Apri per scansionare.', push: true }) },
    { v: 'scansiona', d: 8000, s: 'Basta una foto: l’AI riconosce l’ingiallimento e il sensore del terreno esclude la sete.', f: () => { pickBed('C'); setShot(sampleCanvas('gialla'), 'Esempio · pianta C3'); analyze(); } },
    { v: 'serra', d: 7000, s: 'Tutto va a energia solare: 2 pannelli da 100 W, una batteria centrale e batterie tampone sui dispositivi.' },
    { v: 'modello-3d', d: 8000, s: 'Nel modello 3D ogni componente mostra il suo stato. Ecco la pianta C3.', f: () => { V3.want = { mode: 'proto', focus: 'plantC3' }; setTimeout(apply3DWant, 900); } },
    { v: 'modello-3d', d: 8000, s: 'Domani: un modulo da 1.000 m² dove un carrello con 6 telecamere controlla 12.960 piante.', f: () => { V3.want = { mode: 'module', focus: 'gantry' }; apply3DWant(); } },
    { v: 'home', d: 4000, s: 'PhytoSight: dal prototipo al campo. Grazie!' }
  ];
  const total = steps.reduce((a, b) => a + b.d, 0); let done = 0;
  bar.classList.add('on');
  for (const st of steps) {
    if (id !== demoRun) return;
    go(st.v); txt.textContent = st.s;
    if (st.f) st.f();
    const t0 = performance.now();
    while (performance.now() - t0 < st.d) {
      if (id !== demoRun) return;
      prog.style.width = ((done + (performance.now() - t0)) / total * 100).toFixed(1) + '%';
      await sleep(100);
    }
    done += st.d;
  }
  bar.classList.remove('on');
}
function stopDemo() { demoRun++; $('#demo-bar').classList.remove('on'); }
function pickBed(b) { SCAN.bed = b; $$('#bed-pick .chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.bed === b ? 'true' : 'false')); }

/* ======================= centralina reale (facoltativa) ======================= */
async function pollHub() {
  if (!settings.hub) { S.hubOk = false; return; }
  try {
    const r = await fetch(settings.hub, { cache: 'no-store' }); if (!r.ok) throw 0;
    const j = await r.json();
    const num = v => typeof v === 'number' && isFinite(v);
    if (num(j.temp)) S.air.t = j.temp; if (num(j.hum)) S.air.rh = j.hum; if (num(j.co2)) S.air.co2 = j.co2;
    ['A', 'B', 'C'].forEach(b => { if (num(j['soil' + b])) S.beds[b].m = j['soil' + b]; });
    if (num(j.batt)) S.batt.soc = j.batt; if (num(j.pv)) S.pvW = j.pv; if (num(j.tank)) S.tank.lvl = j.tank;
    if (!S.hubOk) notify({ cat: 'energy', title: 'Centralina collegata', body: 'Ora vedi i dati veri dei sensori.' });
    S.hubOk = true;
  } catch (e) {
    if (S.hubOk) notify({ cat: 'energy', level: 'warn', title: 'Centralina non raggiungibile', body: 'Torno ai dati dimostrativi finché non risponde.' });
    S.hubOk = false;
  }
}

/* ======================= avvio ======================= */
function bind() {
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); stopDemoIfUser(e); go(g.dataset.go); return; }
    const d = e.target.closest('[data-dev]'); if (d) { openDevice(d.dataset.dev); return; }
    const p = e.target.closest('[data-part]'); if (p) { focusHot(p.dataset.part); const w = $('#v3d').getBoundingClientRect(); if (w.top < 70 || w.bottom > window.innerHeight - 80) window.scrollTo({ top: w.top + window.scrollY - 84, behavior: 'smooth' }); return; }
  });
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));
  $('#btn-bell').addEventListener('click', () => go('avvisi'));
  $('#btn-settings').addEventListener('click', () => openSheet('sheet-settings'));
  $('#wx-city').addEventListener('click', () => openSheet('sheet-settings'));
  $('#scrim').addEventListener('click', closeSheet);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeSheet(); stopDemo(); } });
  // scansione
  $('#in-cam').addEventListener('change', e => fromFile(e.target.files[0]));
  $('#in-gal').addEventListener('change', e => fromFile(e.target.files[0]));
  $$('#samples [data-sample]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.sample;
    if (k === 'gialla' && SCAN.bed === 'A') pickBed('C');
    setShot(sampleCanvas(k), 'Esempio · ' + b.textContent.toLowerCase()); analyze();
  }));
  $$('#bed-pick [data-bed]').forEach(b => b.addEventListener('click', () => { pickBed(b.dataset.bed); if (SCAN.src && SCAN.last) analyze(); }));
  $('#hist-clear').addEventListener('click', () => { HIST.length = 0; store.set('history', HIST); renderHistory(); });
  const sh = $('#shot'); sh.addEventListener('dragover', e => e.preventDefault()); sh.addEventListener('drop', e => { e.preventDefault(); fromFile(e.dataTransfer.files[0]); });
  // comandi
  $$('#irr-seg button').forEach(b => b.addEventListener('click', () => startIrrigation(b.dataset.bed)));
  $$('#fan-seg button').forEach(b => b.addEventListener('click', () => setMode('fan', b.dataset.v)));
  $$('#led-seg button').forEach(b => b.addEventListener('click', () => setMode('led', b.dataset.v)));
  // 3D
  $$('#m3d-seg button').forEach(b => b.addEventListener('click', () => setScene(b.dataset.m)));
  $('#t-rot').addEventListener('click', () => { V3.rot = !V3.rot; if (V3.ctl) V3.ctl.autoRotate = V3.rot; $('#t-rot').setAttribute('aria-pressed', V3.rot); });
  $('#t-night').addEventListener('click', () => { V3.night = !V3.night; $('#t-night').setAttribute('aria-pressed', V3.night); $('#t-night use').setAttribute('href', V3.night ? '#i-sun' : '#i-moon'); setScene(V3.mode); });
  $('#t-reset').addEventListener('click', () => { if (V3.cur) { resetView(); V3.sel = null; V3.selPoint = null; $('#v3d-pin').style.display = 'none'; renderInfo3D(null); renderParts(); } });
  // avvisi
  $$('#filters .chip').forEach(c => c.addEventListener('click', () => { feedFilter = c.dataset.f; $$('#filters .chip').forEach(x => x.setAttribute('aria-pressed', x === c)); renderFeeds(); }));
  $('#read-all').addEventListener('click', () => { NOTES.forEach(n => { n.read = true; }); unread = 0; renderFeeds(); });
  $('#push-btn').addEventListener('click', enablePush);
  // impostazioni
  const sel = $('#set-city');
  sel.innerHTML = CITIES.map(c => `<option value="${esc(c[0])}">${esc(c[0])}</option>`).join('') + '<option value="__geo">Posizione attuale</option>';
  sel.value = CITIES.some(c => c[0] === settings.city) ? settings.city : '__geo';
  $('#set-model').value = settings.model; $('#set-hub').value = settings.hub;
  $('#set-geo').addEventListener('click', () => {
    const note = $('#set-geo-note');
    try {
      navigator.geolocation.getCurrentPosition(p => {
        settings.lat = +p.coords.latitude.toFixed(3); settings.lon = +p.coords.longitude.toFixed(3); settings.city = 'Posizione attuale';
        sel.value = '__geo'; store.set('settings', settings); note.textContent = 'Posizione trovata.'; loadWeather();
      }, () => { note.textContent = 'Posizione non disponibile qui: scegli la città dalla lista.'; }, { timeout: 8000 });
    } catch (e) { note.textContent = 'Posizione non disponibile qui: scegli la città dalla lista.'; }
  });
  $('#set-model-go').addEventListener('click', () => { settings.model = $('#set-model').value.trim(); store.set('settings', settings); loadModel(settings.model); });
  $('#set-save').addEventListener('click', () => {
    const v = sel.value; const c = CITIES.find(x => x[0] === v);
    if (c) { settings.city = c[0]; settings.lat = c[1]; settings.lon = c[2]; }
    const m = $('#set-model').value.trim(); const modelChanged = m !== settings.model; settings.model = m;
    settings.hub = $('#set-hub').value.trim();
    store.set('settings', settings); closeSheet(); loadWeather(); pollHub();
    if (modelChanged) loadModel(m);
    toast({ cat: 'climate', title: 'Impostazioni salvate', body: `Meteo di ${settings.city}.` });
  });
  $('#set-reset').addEventListener('click', () => { try { localStorage.clear(); } catch (e) { } location.hash = 'home'; location.reload(); });
  // demo
  $('#btn-demo').addEventListener('click', runDemo);
  $('#demo-x').addEventListener('click', stopDemo);
}
function stopDemoIfUser(e) { if (e.isTrusted && $('#demo-bar').classList.contains('on') && !e.target.closest('#demo-bar')) stopDemo(); }
async function enablePush() {
  const note = $('#push-note');
  try {
    if (!('Notification' in window)) throw new Error('none');
    const p = await Notification.requestPermission();
    if (p === 'granted') {
      note.textContent = 'Attive: ti avviso per piante malate, terreno secco, freddo e batterie scariche.';
      maybePush({ id: 'test', push: true, title: 'Notifiche attive', body: 'Ti scriverò solo per le cose importanti.' });
    } else note.textContent = 'Permesso negato: puoi riattivarlo dalle impostazioni del browser.';
  } catch (e) {
    note.textContent = 'Qui le notifiche di sistema non sono disponibili: funzionano dall’app installata sul telefono (versione online). Gli avvisi in app restano attivi.';
  }
}

bind();
whyTable();
renderHistory();
renderEngine();
$('#flow-svg').innerHTML = flowSVG();
WX.data = demoWeather(settings.lat, settings.lon); WX.demo = true;
buildPvDay();
seedNotes();
show(location.hash.slice(1) || 'home');
renderWeather();
loadWeather();
setInterval(tick, 2000); tick();
setInterval(loadWeather, 10 * 60000);
setInterval(() => { if (cur === 'home') drawSunArc(); if (cur === 'serra') drawPvChart(); renderFeeds(); }, 60000);
setTimeout(() => notify({ cat: 'plant', title: 'Serra collegata', body: 'Ricevo i dati di 9 dispositivi ogni 2 secondi.' }), 6000);
setTimeout(liveLoop, 22000);
if (settings.model) loadModel(settings.model);
if (settings.hub) { pollHub(); setInterval(pollHub, 10000); }
new ResizeObserver(() => { if (cur === 'serra') drawPvChart(); if (cur === 'home') drawSunArc(); }).observe(document.body);
// app installabile e offline (solo nella versione online)
try {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window.self) {
    navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => { });
  }
} catch (e) { /* in anteprima non serve */ }
}
