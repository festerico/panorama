import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreGroups, scoreFacts } from './eval.mjs';
import { expectedGroups } from './cases.mjs';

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
