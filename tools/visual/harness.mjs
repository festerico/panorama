// Banco de pruebas visual: sirve la app compilada, simula la API y saca capturas y mediciones en varios tamaños de pantalla.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DIST = path.resolve(process.env.DIST || path.join(HERE, '..', '..', 'dist'));
const FONTS = path.join(HERE, 'node_modules', '@fontsource');
if (!fs.existsSync(path.join(DIST, 'index.html'))) { console.error('Falta compilar la app: corré `npm run build` en la carpeta principal.'); process.exit(2); }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let file = url.pathname.startsWith('/_fonts/') ? path.join(FONTS, url.pathname.replace('/_fonts/', '')) : path.join(DIST, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise(r => server.listen(4173, r));

// ---- datos de prueba ----
const ago = h => new Date(Date.now() - h * 36e5).toISOString();
const A = (source, title, country, topic, language = 'es', h = 2, entities = []) => ({ source, title, summary: 'Resumen de la nota: ' + title + '. Más detalles sobre el hecho y su contexto.', link: 'https://ejemplo.test/' + encodeURIComponent(title), country, language, pubDate: ago(h), topic, topics: [{ id: topic, label: topic }], entities });
const articles = [
  A('Clarín', 'El Gobierno anunció un nuevo régimen de importaciones', 'Argentina', 'economy', 'es', 1),
  A('La Nación', 'Milei firmó el decreto que cambia las importaciones', 'Argentina', 'economy', 'es', 2),
  A('Página/12', 'Decreto de importaciones: críticas de industriales y sindicatos', 'Argentina', 'economy', 'es', 3),
  A('Infobae', 'Importaciones: qué cambia con el decreto del Gobierno', 'Argentina', 'economy', 'es', 2),
  A('BBC News', 'Mass protests in France prompted deployment of 70,000 police officers', 'Reino Unido', 'politics', 'en', 3, [{ name: 'Francia' }]),
  A('The Guardian', 'France protests: police deployed across the country', 'Reino Unido', 'politics', 'en', 4, [{ name: 'Francia' }]),
  A('El País', 'Francia despliega 70.000 policías ante las protestas', 'España', 'politics', 'es', 4, [{ name: 'Francia' }]),
  A('Fox News', 'Pentagon plans troop deployment to Guantánamo', 'Estados Unidos', 'war', 'en', 5, [{ name: 'Estados Unidos' }]),
  A('Wall Street Journal', 'Marines head to Guantánamo as pressure on Cuba grows', 'Estados Unidos', 'war', 'en', 6, [{ name: 'Cuba' }]),
  A('TN', 'Sismo en China deja más de 60 muertos', 'Argentina', 'society', 'es', 7, [{ name: 'China' }]),
  A('Wired', 'AI shopping is glitchy, messy, and maybe great for business', 'Estados Unidos', 'technology', 'en', 8),
  A('The Verge', 'EU accepts AliExpress plan to adapt to online content rulebook', 'Estados Unidos', 'technology', 'en', 9)
];
const G = (title, topic, srcs, brief) => ({ title, topic, articles: srcs.map(s => articles.find(a => a.source === s) || A(s, title + ' (' + s + ')', 'Argentina', topic, 'es', 3)), ...(brief ? { brief } : {}) });
const groups = [
  G('El Gobierno cambia el régimen de importaciones por decreto', 'economy', ['Clarín', 'La Nación', 'Página/12', 'Infobae'], { common: 'El Gobierno firmó un decreto que modifica las importaciones.', differ: 'Página/12 destaca las críticas sindicales y La Nación el respaldo empresario.' }),
  G('Francia despliega 70.000 policías ante protestas masivas', 'politics', ['BBC News', 'The Guardian', 'El País', 'DW Español', 'RFI Español']),
  G('Estados Unidos planea enviar tropas a Guantánamo', 'war', ['Fox News', 'Wall Street Journal', 'CNN']),
  G('Terremoto en el noroeste de China', 'society', ['TN', 'Clarín', 'Infobae', 'BBC News']),
  G('La Argentina y EE. UU. firman un acuerdo tecnológico', 'technology', ['Wired', 'Infobae']),
  G('Hecho que solo cubren medios de izquierda', 'politics', ['Página/12', 'El Destape', 'La Izquierda Diario'])
];
const claims = [
  { claim: 'El Gobierno firmó el decreto el martes', support: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' } },
  { claim: 'Industriales advirtieron sobre el impacto en el empleo', support: { 2: 'x', 3: 'x' } },
  { claim: 'El decreto elimina aranceles a bienes de capital', support: { 1: 'x' } },
  { claim: 'Los sindicatos convocaron a un paro', support: { 2: 'x' } },
  { claim: 'La medida rige desde el lunes próximo', support: { 0: 'x', 1: 'x', 3: 'x' } },
  { claim: 'El ministro defendió la medida en conferencia', support: { 0: 'x', 1: 'x' } },
  { claim: 'La oposición pidió explicaciones', support: { 2: 'x' } }
];
const texts = [{ title: 'Nuevo régimen de importaciones', focus: 'destaca el alcance de la medida', terms: 'lo llama régimen' }, { title: 'Decreto de Milei', focus: 'destaca el respaldo empresario', terms: 'lo llama desregulación' }, { title: 'Críticas al decreto', focus: 'destaca el impacto en el empleo', terms: 'lo llama apertura' }, { title: 'Qué cambia', focus: 'destaca los detalles técnicos', terms: 'lo llama cambio de reglas' }];
const para = n => Array.from({ length: n }, (_, i) => `Párrafo ${i + 1} de la nota con bastante texto para comprobar cómo se lee en pantallas de distintos tamaños, con saltos de línea y longitud realista para una crónica periodística.`);
const color = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

const DEFAULT_VIEWPORTS = [{ name: 'celular-320', w: 320, h: 640 }, { name: 'celular-360', w: 360, h: 740 }, { name: 'celular-412', w: 412, h: 915 }, { name: 'tablet8-vertical', w: 800, h: 1280 }, { name: 'tablet-horizontal-1024', w: 1024, h: 768 }, { name: 'tablet8-horizontal', w: 1280, h: 800 }, { name: 'escritorio-1440', w: 1440, h: 900 }];
const VIEWPORTS = process.env.VIEWPORTS ? JSON.parse(process.env.VIEWPORTS) : DEFAULT_VIEWPORTS;
const SCENES = (process.env.SCENES || 'portada,burbuja,notas,medios,detalle,lectura,mapa').split(',');
const OUT = path.resolve(process.env.OUT || path.join(HERE, 'out'));
fs.mkdirSync(OUT, { recursive: true });
const MINE = process.env.MINE !== '0';

// En Linux se usa el Chromium incluido; en Windows o Mac, indicá tu Chrome con CHROME_PATH.
const executablePath = process.env.CHROME_PATH || (process.platform === 'linux' ? await chromium.executablePath() : null);
if (!executablePath) { console.error('Indicá la ruta de Chrome o Edge con la variable CHROME_PATH.'); process.exit(2); }
const browser = await puppeteer.launch({ args: process.env.CHROME_PATH ? ['--no-sandbox'] : [...chromium.args, '--no-sandbox'], executablePath, headless: 'shell' });
const report = [];
for (const vp of VIEWPORTS) {
  const page = await browser.newPage();
  await page.setViewport({ width: vp.w, height: vp.h, deviceScaleFactor: vp.dpr || 1, isMobile: vp.w <= 820, hasTouch: vp.w <= 1100 });
  await page.setRequestInterception(true);
  page.on('request', async req => {
    const u = new URL(req.url());
    const json = body => req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.hostname === 'fonts.googleapis.com') {
      const face = (fam, w, file, style = 'normal') => `@font-face{font-family:'${fam}';font-style:${style};font-weight:${w};src:url(http://127.0.0.1:4173/_fonts/${file}) format('woff2')}`;
      return req.respond({ status: 200, contentType: 'text/css', body: [500, 600, 900].map(w => face('Playfair Display', w, `playfair-display/files/playfair-display-latin-${w}-normal.woff2`)).join('') + face('Playfair Display', 500, 'playfair-display/files/playfair-display-latin-500-italic.woff2', 'italic') + [400, 500, 600, 700].map(w => face('DM Sans', w, `dm-sans/files/dm-sans-latin-${w}-normal.woff2`)).join('') });
    }
    if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') return req.abort();
    if (u.pathname === '/api/news') return json({ articles, articlesCount: articles.length, fetchedAt: new Date().toISOString(), feedStatus: [{ feed: 'Clarín', status: 'active', articles: 20 }, { feed: 'El Destape', status: 'error', articles: 0 }] });
    if (u.pathname === '/api/state') return json({ at: Date.now(), groups: process.env.NOGROUPS ? [] : groups }); // NOGROUPS=1 simula que la agrupación no encontró hechos
    if (u.pathname === '/api/refresh') return json({ ok: true });
    if (u.pathname === '/api/article') return json({ ok: true, paragraphs: para(7) });
    if (u.pathname === '/api/analyze') { const b = JSON.parse(req.postData() || '{}'); return json(b.mode === 'frame' ? { claims, texts } : b.mode === 'expand' ? { terms: [b.term] } : { groups: [] }); }
    if (u.pathname === '/api/logo') { const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 60 + color(u.searchParams.get('domain')) % 160, g: 90, b: 140 } } }).png().toBuffer(); return req.respond({ status: 200, contentType: 'image/png', body: png }); }
    if (u.pathname === '/api/translate') return json({});
    return req.continue();
  });
  await page.evaluateOnNewDocument(mine => { try { if (mine) localStorage.setItem('panorama:mis-medios', JSON.stringify(['Infobae', 'TN'])); localStorage.setItem('panorama:burbuja-aviso', '1'); } catch {} }, MINE);
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/Failed to load resource|net::/.test(m.text()) && errors.push(m.text()));
  await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle0' });
  await new Promise(r => setTimeout(r, 600));
  const click = async text => page.evaluate(t => { const b = [...document.querySelectorAll('button, a')].find(x => x.textContent.trim().toLowerCase().startsWith(t.toLowerCase()) && x.offsetParent !== null); if (b) b.click(); return Boolean(b); }, text);
  const measure = async scene => page.evaluate(() => {
    const vw = document.documentElement.clientWidth, over = [];
    document.querySelectorAll('body *').forEach(el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (r.width && cs.position !== 'fixed' && (r.right > vw + 0.4 || r.left < -0.4) && !el.closest('[hidden]')) { let p = el.parentElement, scrolls = false; while (p) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') { scrolls = true; break; } p = p.parentElement; } if (!scrolls) over.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} (${Math.round(r.left)}→${Math.round(r.right)}) ws=${cs.whiteSpace} disp=${cs.display} minW=${cs.minWidth} ov=${cs.overflowX} parent=${el.parentElement.tagName.toLowerCase()}.${String(el.parentElement.className).split(' ')[0]}/${getComputedStyle(el.parentElement).display}/${getComputedStyle(el.parentElement).overflowX}`); } });
    const clip = [...document.querySelectorAll('.bottom-nav button, .main-nav button, .update-btn, .cross-tabs button')].filter(b => b.offsetParent && (b.scrollWidth > b.clientWidth + 1)).map(b => b.textContent.trim().slice(0, 20));
    return { pageOverflow: document.documentElement.scrollWidth - vw, elementsOutside: [...new Set(over)].slice(0, 6), clippedButtons: clip };
  });
  for (const scene of SCENES) {
    let ok = true;
    if (scene === 'portada') { await click('Portada'); }
    if (scene === 'burbuja') ok = await click('Tu burbuja') || await click('Burbuja');
    if (scene === 'notas') ok = await click('Todas las notas') || await click('Notas');
    if (scene === 'medios') ok = await click('Medios');
    if (scene === 'mapa') ok = await click('Mapa');
    if (scene === 'detalle') { await click('Portada'); await new Promise(r => setTimeout(r, 300)); ok = await page.evaluate(() => { const b = document.querySelector('.cross-lead .cross-story > button, .cross-story > button'); if (b) b.click(); return Boolean(b); }); await new Promise(r => setTimeout(r, 900)); }
    if (scene === 'lectura') { await click('Todas las notas') || await click('Notas'); await new Promise(r => setTimeout(r, 300)); ok = await click('Lectura rápida'); await new Promise(r => setTimeout(r, 700)); }
    await new Promise(r => setTimeout(r, 500));
    const m = ok ? await measure(scene) : { skipped: true };
    const file = `${OUT}/${vp.name}-${scene}.png`;
    await page.screenshot({ path: file, fullPage: false });
    report.push({ vp: vp.name, scene, ...m });
    if (scene === 'detalle' || scene === 'lectura') await page.keyboard.press('Escape').catch(() => {}), await page.evaluate(() => document.querySelector('.icon-button')?.click());
    await new Promise(r => setTimeout(r, 200));
  }
  if (errors.length) report.push({ vp: vp.name, errores: errors.slice(0, 3) });
  await page.close();
}
await browser.close(); server.close();
const bad = report.filter(r => r.scene && !r.skipped && (r.pageOverflow > 1 || r.elementsOutside?.length || r.clippedButtons?.length));
for (const r of report) {
  if (r.errores) console.log(`${r.vp}: errores de la página -> ${r.errores.join(' | ')}`);
  else if (r.skipped) console.log(`${r.vp.padEnd(24)} ${r.scene.padEnd(8)} no disponible en este tamaño`);
  else console.log(`${r.vp.padEnd(24)} ${r.scene.padEnd(8)} ${r.pageOverflow > 1 || r.elementsOutside.length || r.clippedButtons.length ? 'PROBLEMA' : 'ok'}${r.pageOverflow > 1 ? ` (la página se desborda ${r.pageOverflow}px)` : ''}${r.elementsOutside.length ? ` fuera de pantalla: ${r.elementsOutside.slice(0, 2).join(', ')}` : ''}${r.clippedButtons.length ? ` recortados: ${r.clippedButtons.join(', ')}` : ''}`);
}
console.log(`\n${report.filter(r => r.scene).length} pantallas medidas, ${bad.length} con problemas. Capturas en ${OUT}`);
process.exit(bad.length || report.some(r => r.errores) ? 1 : 0);
