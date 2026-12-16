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
