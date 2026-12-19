import test from 'node:test';
import assert from 'node:assert/strict';
import { timeAgo, timeSpan } from '../src/time.js';
import { makeMatcher, matchArticles, matchGroup } from '../src/keywords.js';
import { connectedBatches } from '../api/_shared.js';

const NOW = Date.parse('2026-12-16T12:00:00Z');
const ago = ms => new Date(NOW - ms).toISOString();

test('antigüedad: minutos, horas, ayer, días, fecha y valores inválidos', () => {
  assert.equal(timeAgo(ago(20_000), NOW), 'ahora');
  assert.equal(timeAgo(ago(15 * 60000), NOW), 'hace 15 min');
  assert.equal(timeAgo(ago(3 * 36e5), NOW), 'hace 3 h');
  assert.equal(timeAgo(ago(30 * 36e5), NOW), 'ayer');
  assert.equal(timeAgo(ago(4 * 864e5), NOW), 'hace 4 días');
  assert.match(timeAgo(ago(60 * 864e5), NOW), /oct/);
  assert.equal(timeAgo('no es una fecha', NOW), '');
  assert.equal(timeAgo(undefined, NOW), '');
});

test('rango de un hecho: última y primera nota, y aviso de cobertura vieja', () => {
  const r = timeSpan([{ pubDate: ago(2 * 36e5) }, { pubDate: ago(9 * 36e5) }, {}], NOW);
  assert.equal(r.last, 'hace 2 h'); assert.equal(r.first, 'hace 9 h'); assert.equal(r.stale, false);
  assert.equal(timeSpan([{ pubDate: ago(72 * 36e5) }], NOW).stale, true);
  assert.equal(timeSpan([{}], NOW), null);
});

test('buscador: palabra completa, sin acentos, plurales y frases', () => {
  const m = makeMatcher(['AI', 'inteligencia artificial', 'arancel']);
  assert.ok(m('Milei rechaza regular la Inteligencia Artificial'));
  assert.ok(m('New AI model released'));
  assert.ok(!m('She said the proposal failed'), '"ai" no debe encontrar "said"');
  assert.ok(m('Suben los aranceles al acero'));
  assert.ok(!m('El arancelamiento'), 'no es la palabra ni su plural');
});

test('buscador: encuentra notas y hechos en otro idioma gracias a los términos equivalentes', () => {
  const articles = [{ title: 'Milei rechaza regular la inteligencia artificial' }, { title: 'AI shopping is glitchy' }, { title: 'Otra cosa' }];
  assert.equal(matchArticles(articles, ['inteligencia artificial']).length, 1);
  assert.equal(matchArticles(articles, ['inteligencia artificial', 'AI']).length, 2);
  assert.ok(matchGroup({ title: 'x', articles }, ['AI']));
});

test('reparto por temas: tecnología y economía entran aunque guerra tenga más medios', () => {
  const mk = (source, title, topic) => ({ source, title, summary: '', link: source + title, topics: [{ id: topic }], entities: [] });
  const war = ['A', 'B', 'C', 'D', 'E', 'F'].map(s => mk(s, 'Informe: Marlen Quiroga presenta Plan Austral con 300 metas', 'war'));
  const war2 = ['A', 'B', 'C', 'D', 'E'].map(s => mk(s, 'Reporte: Teodoro Vidal inaugura Puente Colosal con 45 pilares', 'war'));
  const tech = ['A', 'B'].map(s => mk(s, 'Aviso: Orbitron lanza Zafiro con 128 núcleos', 'technology'));
  const eco = ['C', 'D'].map(s => mk(s, 'Nota: Cuprium negocia Fusión con Minera Delta por 900 millones', 'economy'));
  const [first] = connectedBatches([...war, ...war2, ...tech, ...eco], { size: 14, maxBatches: 1 });
  const titles = new Set(first.map(a => a.title));
  assert.ok([...titles].some(t => t.includes('Orbitron')), 'tecnología debe entrar');
  assert.ok([...titles].some(t => t.includes('Cuprium')), 'economía debe entrar');
});

test('una palabra rara compartida alcanza para conectar notas de dos medios', () => {
  const a = { source: 'A', title: 'Tras la cumbre, Zelenrik anuncia un viaje', summary: '', link: 'a', topics: [{ id: 'politics' }] };
  const b = { source: 'B', title: 'El viaje de Zelenrik preocupa en la región', summary: '', link: 'b', topics: [{ id: 'politics' }] };
  const out = connectedBatches([a, b], { size: 10 });
  assert.equal(out.length, 1);
});

test('lectura rápida (servidor): devuelve los párrafos, avisa si no hay texto y rechaza direcciones inseguras', async () => {
  const { default: articleHandler } = await import('../api/article.js');
  const p = 'Párrafo largo con información relevante sobre el hecho, que supera el mínimo de sesenta caracteres por mucho margen.';
  const html = `<article>${[1, 2, 3, 4].map(n => `<p>${p} Número ${n}.</p>`).join('')}</article>`;
  const real = globalThis.fetch;
  globalThis.fetch = async url => (String(url).includes('vacia')
    ? { ok: true, status: 200, headers: { get: () => 'text/html' }, text: async () => '<article><p>corto</p></article>' }
    : { ok: true, status: 200, headers: { get: () => 'text/html' }, text: async () => html });
  const call = async url => { let out; await articleHandler({ method: 'GET', query: { url } }, { setHeader() {}, status(c) { this.c = c; return this; }, json(d) { out = { c: this.c, ...d }; } }); return out; };
  try {
    const good = await call('https://medio.example/nota');
    assert.equal(good.c, 200); assert.equal(good.ok, true); assert.equal(good.paragraphs.length, 4);
    assert.equal((await call('https://medio.example/vacia')).ok, false);
    assert.equal((await call('http://medio.example/nota')).c, 400);
    assert.equal((await call('no es una dirección')).c, 400);
    assert.equal((await call('https://127.0.0.1/admin')).ok, false, 'no visita direcciones internas');
  } finally { globalThis.fetch = real; }
});

test('titulares neutrales: detecta palabras valorativas, signos y preguntas, sin falsos positivos', async () => {
  const { isLoaded } = await import('../api/_shared.js');
  for (const t of ['Escándalo en el Congreso por la reforma', 'Histórico acuerdo entre dos países', '¿Qué implica la nueva ley?', 'El Gobierno anunció un ajuste!', 'Brutal golpe al dólar', 'Un fracaso rotundo del plan'])
    assert.ok(isLoaded(t), `debía marcarse: ${t}`);
  for (const t of ['El Congreso aprobó la reforma laboral con 142 votos', 'Carvania y Belmora firman un acuerdo de pesca por diez años', 'La inflación de noviembre fue de 2,4%', 'El club ganó el torneo en penales'])
    assert.ok(!isLoaded(t), `no debía marcarse: ${t}`);
});

test('titulares neutrales: solo se reescriben los marcados y no se acepta un reemplazo que siga siendo valorativo', async () => {
  const { neutralizeTitles } = await import('../api/_shared.js');
  const real = globalThis.fetch; let calls = 0;
  const answer = titles => { globalThis.fetch = async () => { calls++; return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ titles }) } }] }) }; }; };
  const mk = (title, head) => ({ title, headlines: [head, head + ' bis'] });
  try {
    answer([{ i: 0, title: 'El Congreso aprobó la reforma laboral' }]);
    let groups = [mk('Escándalo: aprueban la reforma laboral', 'Congreso aprueba reforma'), mk('El club ganó el torneo', 'Club gana torneo')];
    await neutralizeTitles(groups, 'm', 'k');
    assert.equal(groups[0].title, 'El Congreso aprobó la reforma laboral');
    assert.equal(groups[1].title, 'El club ganó el torneo', 'el titular correcto no se toca');
    assert.equal(calls, 1);
    calls = 0; groups = [mk('El club ganó el torneo', 'a')];
    await neutralizeTitles(groups, 'm', 'k'); assert.equal(calls, 0, 'sin titulares marcados no se consulta al modelo');
    answer([{ i: 0, title: 'Escándalo histórico en el Congreso' }]);
    groups = [mk('Escándalo en el Congreso', 'x')];
    await neutralizeTitles(groups, 'm', 'k'); assert.equal(groups[0].title, 'Escándalo en el Congreso', 'si el reemplazo también es valorativo se conserva el original');
    globalThis.fetch = async () => { throw new Error('sin red'); };
    groups = [mk('¿Qué pasó?', 'x')];
    await neutralizeTitles(groups, 'm', 'k'); assert.equal(groups[0].title, '¿Qué pasó?', 'un error del modelo no rompe la actualización');
  } finally { globalThis.fetch = real; }
});

test('fichas argentinas: toda orientación asignada cita su evidencia, y lo que no tiene respaldo se declara', async () => {
  const { mediaProfiles, profileFor } = await import('../src/mediaProfiles.js');
  const evidence = /(Digital News Report|Del Pozo|Dialnet|Media Bias|Chequeado|asignada por el usuario)/;
  const argentine = Object.entries(mediaProfiles).filter(([, p]) => p.country === 'Argentina');
  assert.ok(argentine.length >= 16, 'hay una cantidad razonable de medios argentinos');
  for (const [name, p] of argentine) {
    if (p.spectrum === 'unknown') assert.equal(p.confidence, 'none', `${name}: sin orientación no puede tener confianza`);
    else { assert.match(p.note, evidence, `${name}: la orientación debe citar su evidencia`); assert.notEqual(p.confidence, 'none', name); }
  }
  assert.equal(profileFor('Infobae').confidence, 'low');
  assert.match(profileFor('Infobae').note, /no la respalda/, 'se declara que la evidencia no respalda la etiqueta asignada');
  const spectra = new Set(argentine.map(([, p]) => p.spectrum));
  for (const s of ['left', 'center', 'right']) assert.ok(spectra.has(s), `debe haber medios argentinos de espectro ${s}`);
  for (const n of ['elDiarioAR', 'Chequeado', 'Diario Río Negro', 'Ámbito']) assert.equal(profileFor(n).spectrum, 'unknown', `${n}: no se asigna orientación sin fuente`);
  for (const n of ['Perfil', 'El Cronista', 'Cenital', 'TN']) { const p = profileFor(n); assert.equal(p.confidence, 'low'); assert.match(p.note, /asignada por el usuario/, `${n}: se declara que la clasificación es del usuario`); }
  assert.equal(profileFor('Cenital').orientation, 'Progresista');
  assert.match(profileFor('TN').note, /otra dirección/, 'TN: se deja constancia de los indicios contrarios');
});
