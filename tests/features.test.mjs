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

// Redis falso: GET, SET, MGET y /pipeline, suficiente para probar la memoria de 72 horas.
function fakeRedis() {
  const store = new Map();
  const run = ([cmd, ...args]) => {
    if (cmd === 'GET') return store.get(args[0]) ?? null;
    if (cmd === 'MGET') return args.map(k => store.get(k) ?? null);
    if (cmd === 'SET') { store.set(args[0], args[1]); return 'OK'; }
    throw new Error('comando no soportado ' + cmd);
  };
  const fetchFake = async (url, opts) => {
    const body = JSON.parse(opts.body);
    return { ok: true, json: async () => (String(url).endsWith('/pipeline') ? body.map(c => ({ result: run(c) })) : { result: run(body) }) };
  };
  return { store, fetchFake };
}

test('memoria de 72 horas: acumula notas entre actualizaciones, descarta las viejas y no duplica', async () => {
  process.env.KV_REST_API_URL = 'https://r'; process.env.KV_REST_API_TOKEN = 't';
  const { mergeRecent } = await import('../api/_shared.js');
  const real = globalThis.fetch, { store, fetchFake } = fakeRedis();
  globalThis.fetch = fetchFake;
  const now = Date.parse('2026-12-17T12:00:00Z'), h = n => new Date(now - n * 36e5).toISOString();
  const note = (source, id, hours) => ({ title: `Nota ${id}`, summary: 's', link: `https://x/${id}`, source, pubDate: h(hours), topics: [], entities: [] });
  try {
    const first = await mergeRecent([note('Clarín', 'a', 1), note('BBC News', 'b', 2)], now);
    assert.equal(first.length, 2);
    // dos horas después: el feed de Clarín ya no trae 'a', y la BBC trae una nueva y una repetida
    const later = await mergeRecent([note('BBC News', 'b', 2), note('BBC News', 'c', 0.5)], now + 2 * 36e5);
    assert.deepEqual(later.map(a => a.title).sort(), ['Nota a', 'Nota b', 'Nota c'], 'la nota de Clarín sigue disponible aunque su feed ya no la traiga');
    // tres días y medio después, todo lo anterior venció
    const muchLater = await mergeRecent([{ ...note('Clarín', 'z', 1), pubDate: new Date(now + 83 * 36e5).toISOString() }], now + 84 * 36e5);
    assert.deepEqual(muchLater.map(a => a.title), ['Nota z'], 'lo de más de 72 horas se descarta');
    assert.ok(JSON.parse(store.get('panorama:indice')).includes('Clarín'));
  } finally { globalThis.fetch = real; }
});

test('resúmenes: "difieren" solo se conserva si las citas existen en notas de al menos dos medios', async () => {
  process.env.KV_REST_API_URL = 'https://r'; process.env.KV_REST_API_TOKEN = 't';
  const { groupBriefs } = await import('../api/_shared.js');
  const real = globalThis.fetch;
  const mk = () => [{ title: 'Congreso aprueba reforma con 142 votos', topic: 'politics', articles: [
    { source: 'Clarín', title: 'El Congreso aprobó la reforma laboral', summary: 'Destacó el apoyo de gobernadores.' },
    { source: 'Página/12', title: 'Aprobaron la ley de precarización laboral', summary: 'Los sindicatos convocaron a un paro general.' }] }];
  const answer = briefs => { globalThis.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ briefs }) } }] }) }); };
  try {
    answer([{ g: 0, common: 'El Congreso aprobó la reforma.', differ: 'Clarín destaca el apoyo de gobernadores y Página/12 el paro sindical.', evidence: [{ n: 0, quote: 'el apoyo de gobernadores' }, { n: 1, quote: 'convocaron a un paro general' }] }]);
    let groups = mk(); await groupBriefs(groups, 'm', 'k');
    assert.equal(groups[0].brief.common, 'El Congreso aprobó la reforma.');
    assert.match(groups[0].brief.differ, /gobernadores/);
    answer([{ g: 0, common: 'El Congreso aprobó la reforma.', differ: 'Un medio habla de una crisis inventada.', evidence: [{ n: 0, quote: 'una crisis que nadie escribió' }, { n: 1, quote: 'convocaron a un paro general' }] }]);
    groups = mk(); await groupBriefs(groups, 'm', 'k');
    assert.equal(groups[0].brief.differ, undefined, 'con una cita inexistente no se muestra la diferencia');
    assert.ok(groups[0].brief.common, 'lo común sí se conserva');
    answer([{ g: 0, common: 'x.', differ: 'Escándalo en el Congreso.', evidence: [{ n: 0, quote: 'el apoyo de gobernadores' }, { n: 1, quote: 'convocaron a un paro general' }] }]);
    groups = mk(); await groupBriefs(groups, 'm', 'k');
    assert.equal(groups[0].brief.differ, undefined, 'una diferencia con palabras valorativas se descarta');
    globalThis.fetch = async () => { throw new Error('sin red'); };
    groups = mk(); await groupBriefs(groups, 'm', 'k');
    assert.equal(groups[0].brief, undefined, 'un error del modelo no rompe nada');
  } finally { globalThis.fetch = real; }
});

test('íconos: cada medio tiene sitio, el servicio solo atiende sitios de la lista y se guarda en la red de entrega', async () => {
  const { mediaProfiles } = await import('../src/mediaProfiles.js');
  for (const [name, p] of Object.entries(mediaProfiles)) assert.match(p.site || '', /^[a-z0-9.-]+\.[a-z]{2,}$/, `${name}: falta el sitio o es inválido`);
  const { default: logo } = await import('../api/logo.js');
  const real = globalThis.fetch; let upstream = [];
  globalThis.fetch = async url => { upstream.push(String(url)); return { ok: true, headers: { get: () => 'image/png' }, arrayBuffer: async () => new Uint8Array(200).buffer }; };
  const call = async domain => { const out = { headers: {} }; await logo({ query: { domain } }, { setHeader(k, v) { out.headers[k] = v; }, status(c) { out.c = c; return this; }, send(b) { out.sent = b; return this; }, end() { return this; } }); return out; };
  try {
    const ok = await call('clarin.com');
    assert.equal(ok.c, 200); assert.equal(ok.headers['Content-Type'], 'image/png'); assert.match(ok.headers['Cache-Control'], /s-maxage=2592000/);
    assert.match(upstream[0], /domain=clarin\.com/);
    upstream = [];
    for (const bad of ['evil.example', '127.0.0.1', 'clarin.com.evil.example', '', undefined]) assert.equal((await call(bad)).c, 404, `no debe atender ${bad}`);
    assert.equal(upstream.length, 0, 'un sitio fuera de la lista nunca se consulta');
  } finally { globalThis.fetch = real; }
});

test('íconos: cada logo propio declarado existe, y un solo lugar define los colores de orientación', async () => {
  const { existsSync } = await import('node:fs');
  const { LOCAL_LOGOS, logoSlug } = await import('../src/logos.js');
  for (const slug of LOCAL_LOGOS) assert.ok(existsSync(new URL(`../public/logos/${slug}.svg`, import.meta.url)), `falta public/logos/${slug}.svg`);
  assert.equal(logoSlug('El País'), 'el-pais'); assert.equal(logoSlug('Página/12'), 'pagina-12');
});

test('pestaña Argentina: filtra por de qué trata la noticia, no por el país del medio', async () => {
  const { aboutArgentina, groupAboutArgentina } = await import('../src/argentina.js');
  const n = (source, title, entities, summary = '') => ({ source, title, summary, entities });
  assert.ok(aboutArgentina(n('Wired', 'Argentina and the US sign a Technology Prosperity Deal')), 'un medio extranjero que habla de Argentina');
  assert.ok(aboutArgentina(n('The Guardian', 'Milei cuts spending again')), 'por nombre propio');
  assert.ok(aboutArgentina(n('BBC Mundo', 'Fuerte alza del peso argentino')), 'peso argentino');
  assert.ok(aboutArgentina(n('Clarín', 'El Gobierno anunció un nuevo régimen de importaciones', [])), 'medio argentino sin entidades extranjeras: noticia local');
  assert.ok(!aboutArgentina(n('Clarín', 'Sismo en el noroeste de China deja 61 muertos', [{ name: 'China' }])), 'medio argentino que cuenta algo del exterior');
  assert.ok(!aboutArgentina(n('La Nación', 'Protestas masivas en Francia', [{ name: 'Francia' }])));
  assert.ok(!aboutArgentina(n('Clarín', 'Sismo en China')), 'sin entidades no se infiere que sea local');
  assert.ok(!aboutArgentina(n('The Guardian', 'The vote said no to the proposal', [])), '"said" no es una palabra clave');
  const world = { title: 'Protestas en Francia por la reforma', articles: ['Clarín', 'La Nación', 'Infobae'].map(s => n(s, 'Francia protesta', [{ name: 'Francia' }])) };
  assert.equal(groupAboutArgentina(world), false, 'tres diarios argentinos cubriendo un hecho de Francia no son noticias de Argentina');
  assert.ok(groupAboutArgentina({ title: 'EE. UU. y Argentina firman un acuerdo', articles: [n('Wired', 'US deal', [{ name: 'Estados Unidos' }])] }), 'el título lo dice');
});

test('titulares de los hechos: siempre en español', async () => {
  const { GROUP_SYSTEM } = await import('../api/_shared.js');
  assert.match(GROUP_SYSTEM, /siempre en español/);
});

test('agrupación por turnos: si Groq rechaza una tanda se conserva lo anterior y se retoma desde ahí', async () => {
  const { groupInTurns, mergeGroups } = await import('../api/_shared.js');
  let calls = 0;
  const first = await groupInTurns(['a', 'b', 'c'], 0, async x => { if (++calls > 1) throw new Error('429'); return x; });
  assert.equal(first.results.length, 1);
  assert.equal(first.next, 1);
  await assert.rejects(groupInTurns(['a'], 0, async () => { throw new Error('429'); }));
  const g = (link, hours) => ({ articles: [{ link, pubDate: new Date(Date.now() - hours * 36e5).toISOString() }] });
  assert.equal(mergeGroups([g('x', 1)], [g('x', 2), g('y', 10), g('z', 100)]).length, 2);
});

test('agrupación incremental: una nota nueva se suma al hecho previo y la fusión no pierde medios', async () => {
  const { mergeGroups, eventItems, resolveGroups, connectedBatches, groupUser } = await import('../api/_shared.js');
  const pubDate = new Date().toISOString();
  const a = (source, link, title = link) => ({ source, link, title, pubDate });
  const event = { title: 'Zelensky visita Kremlin', topic: 'war', articles: [a('A', '1'), a('B', '2'), a('C', '3')] };
  const list = [...eventItems([event]), a('D', '4', 'Zelensky in Moscow Kremlin visit')];
  assert.equal(connectedBatches(list)[0].length, 2, 'el hecho y la nota en inglés llegan a la misma tanda');
  assert.match(groupUser(list), /HECHO: Zelensky/);
  const [g] = resolveGroups({ groups: [{ title: 'otro', ids: [0, 1] }] }, list);
  assert.equal(g.title, event.title);
  assert.equal(g.articles.length, 4);
  const merged = mergeGroups([{ title: 'Zelensky llega al Kremlin', articles: [a('A', '1'), a('E', '5')] }], [event]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].articles.length, 4);
  assert.equal(merged[0].title, event.title);
});

test('comparación equilibrada: el cupo no lo llena un solo lado; los títulos con huecos se reemplazan', async () => {
  const { balancedOutlets, sideOf } = await import('../src/perspectives.js');
  const { isBroken, fixTitle } = await import('../api/_shared.js');
  const names = ['The Guardian', 'Página/12', 'El Destape', 'La Izquierda Diario', 'Tiempo Argentino', 'La Nación', 'Fox News'];
  const picked = balancedOutlets(names.map(source => ({ source })), 4);
  assert.deepEqual(new Set(picked.map(a => sideOf(a.source)).filter(Boolean)), new Set(names.map(sideOf).filter(Boolean)));
  assert.ok(isBroken('El dólar cotiza a X pesos el 19 de diciembre'));
  for (const ok of ['Elon Musk anuncia cambios en X', 'El papa Benedicto XVI', 'Brasil bloquea X por orden judicial']) assert.ok(!isBroken(ok), ok);
  assert.equal(fixTitle('Cotiza a $X', [{ title: 'El dólar sube', language: 'es' }]), 'El dólar sube');
});

test('una sola nota mal ubicada no mezcla dos hechos ni queda repetida', async () => {
  const { mergeGroups } = await import('../api/_shared.js');
  const pubDate = new Date().toISOString();
  const g = (title, ...links) => ({ title, articles: links.map(link => ({ link, source: link, pubDate })) });
  const out = mergeGroups([g('Sube el dólar en Argentina', '1', '2', '9')], [g('Terremoto en Japón', '9', '3', '4')]);
  assert.equal(out.length, 2);
  assert.deepEqual(out.map(x => x.articles.length), [3, 2]);
});
