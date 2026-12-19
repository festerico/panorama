import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreGroups, scoreFacts, scoreCoverage } from './eval.mjs';
import { expectedGroups } from './cases.mjs';
import { coverageStats } from '../src/coverage.js';

test('puntaje de agrupación: perfecto, unión errónea y pérdida', () => {
  assert.deepEqual(scoreGroups(expectedGroups, expectedGroups), { precision: 1, recall: 1 });
  const merged = scoreGroups([[...expectedGroups[1], ...expectedGroups[2]], expectedGroups[0], expectedGroups[3]], expectedGroups);
  assert.ok(merged.precision < 1 && merged.recall === 1);
  assert.ok(scoreGroups(expectedGroups.map(g => g.slice(0, 2)), expectedGroups).recall < 1);
});

test('puntaje de datos: detecta ausencias falsas y datos no hallados', () => {
  const perfect = { pesca: [{ claim: 'cuotas de 40.000 toneladas', support: { 0: 'x', 1: 'x', 2: 'x' } }, { claim: 'sin consulta a pescadores', support: { 0: 'x', 3: 'x' } }],
    huelga: [{ claim: 'exigen 30%', support: { 0: 'x', 1: 'x', 2: 'x' } }, { claim: 'oferta de 18%', support: { 0: 'x', 1: 'x', 2: 'x' } }],
    ley: [{ claim: 'aprobada con 142 votos', support: { 0: 'x', 1: 'x', 2: 'x' } }, { claim: 'paro general', support: { 2: 'x' } }] };
  assert.deepEqual(scoreFacts(perfect), { datosEncontrados: 1, ausenciasFalsas: 0 });
  const flawed = { ...perfect, huelga: [{ claim: 'exigen 30%', support: { 0: 'x' } }] };
  const r = scoreFacts(flawed);
  assert.ok(r.datosEncontrados < 1 && r.ausenciasFalsas > 0);
});

test('cobertura: clasifica datos y cuenta aportes, exclusivos y omisiones por medio', () => {
  const claims = [{ support: { 0: 'x', 1: 'x', 2: 'x', 3: 'x' } }, { support: { 0: 'x', 1: 'x', 2: 'x' } }, { support: { 3: 'x' } }, { support: { 1: 'x', 2: 'x' } }];
  const r = coverageStats(claims, 4);
  assert.deepEqual(r.kinds, ['todos', 'mayoria', 'exclusivo', 'minoria']);
  assert.equal(r.common, 1);
  assert.equal(r.exclusive, 1);
  assert.deepEqual(r.media.map(m => m.reported), [2, 3, 3, 2]);
  assert.deepEqual(r.media.map(m => m.exclusive), [0, 0, 0, 1]);
  assert.deepEqual(r.media.map(m => m.missed), [0, 0, 0, 1]); // solo el medio 3 no trae un dato que informan 3 de 4
});

test('cobertura: cuenta notas comparadas, uniones erróneas y notas sueltas metidas en un grupo', () => {
  assert.deepEqual(scoreCoverage(expectedGroups, expectedGroups), { comparadas: 1, unionesErroneas: 0, sueltasUnidas: 0 });
  const missing = scoreCoverage(expectedGroups.slice(1), expectedGroups);
  assert.ok(missing.comparadas < 1 && missing.unionesErroneas === 0);
  const wrong = scoreCoverage([[...expectedGroups[0], 12]], expectedGroups);
  assert.ok(wrong.unionesErroneas > 0 && wrong.sueltasUnidas === 1);
});
