import test from 'node:test';
import assert from 'node:assert/strict';
import { sideOf, blindSpot, bubbleNote, sharedAcrossSides, panorama, sidesPresent } from '../src/perspectives.js';

const a = source => ({ source });
const claim = (text, ...support) => ({ claim: text, support: Object.fromEntries(support.map(n => [n, 'x'])) });

test('lados: solo cuentan los medios con orientación; público y sin clasificar quedan afuera', () => {
  assert.equal(sideOf('Página/12'), 'left');
  assert.equal(sideOf('Clarín'), 'center');
  assert.equal(sideOf('La Nación'), 'right');
  assert.equal(sideOf('RFI Español'), null);
  assert.equal(sideOf('Medio inventado'), null);
  assert.deepEqual([...sidesPresent([a('Página/12'), a('El Destape'), a('Medio inventado')])], ['left']);
});

test('punto ciego: dos o más medios clasificados y todos del mismo lado', () => {
  assert.deepEqual(blindSpot([a('Página/12'), a('El Destape'), a('RFI Español')]), { only: 'left' });
  assert.equal(blindSpot([a('Página/12'), a('La Nación')]), null, 'dos lados: no es punto ciego');
  assert.equal(blindSpot([a('Página/12'), a('RFI Español')]), null, 'un solo medio clasificado no alcanza');
  assert.equal(blindSpot([a('RFI Español'), a('France 24')]), null, 'sin clasificar no se interpreta');
});

test('tu burbuja: avisa cuando tus medios no lo cubrieron o lo cubren desde un solo lado', () => {
  const group = [a('Página/12'), a('El Destape'), a('La Nación'), a('Clarín')];
  assert.equal(bubbleNote(group, []), null, 'sin medios elegidos no hay aviso');
  assert.deepEqual(bubbleNote(group, ['Infobae', 'TN']), { kind: 'absent' });
  assert.deepEqual(bubbleNote(group, ['Página/12', 'El Destape']), { kind: 'oneSide', mine: 'left', others: ['center', 'right'] });
  assert.equal(bubbleNote(group, ['Página/12', 'La Nación']), null, 'si ya lees dos lados no hay aviso');
  assert.equal(bubbleNote([a('Página/12'), a('El Destape')], ['Página/12']), null, 'no hay otro lado que mostrar');
});

test('piso común: datos que reconocen medios de lados distintos', () => {
  const list = [a('Página/12'), a('La Nación'), a('El Destape')];
  const claims = [claim('lo reconocen ambos lados', 0, 1), claim('solo un lado', 0, 2), claim('solo derecha', 1)];
  assert.deepEqual(sharedAcrossSides(list, claims).map(c => c.claim), ['lo reconocen ambos lados']);
});

test('panorama: lo que solo cuenta cada lado y lo que no menciona', () => {
  const list = [a('Página/12'), a('El Destape'), a('Clarín'), a('La Nación')];
  const claims = [claim('todos', 0, 1, 2, 3), claim('solo izquierda', 0), claim('izquierda y derecha no; centro y derecha sí', 2, 3), claim('solo derecha', 3)];
  const [left, center, right] = panorama(list, claims);
  assert.deepEqual(left.outlets, [0, 1]);
  assert.deepEqual(left.only.map(c => c.claim), ['solo izquierda']);
  assert.deepEqual(left.missing.map(c => c.claim), ['izquierda y derecha no; centro y derecha sí', 'solo derecha'], 'lo que informa al menos la mitad de los otros medios y la izquierda no menciona');
  assert.ok(!left.missing.some(c => c.claim === 'todos'));
  assert.deepEqual(right.only.map(c => c.claim), ['solo derecha']);
  assert.equal(center.only.length, 0);
  assert.ok(!center.missing.some(c => c.claim === 'todos'));
});

test('panorama: un lado sin medios no inventa contenido, y un solo lado no se compara consigo mismo', () => {
  const list = [a('Página/12'), a('El Destape')];
  const [left, center, right] = panorama(list, [claim('x', 0)]);
  assert.equal(center.outlets.length, 0); assert.equal(right.outlets.length, 0);
  assert.equal(left.only.length, 0, 'sin otros lados con quién comparar no hay "solo este lado"');
  assert.equal(left.missing.length, 0);
});

import { outletCount, dietOf, bubbleReport, articlesFromSides, mineContrast } from '../src/perspectives.js';

const grp = (title, ...sources) => ({ title, articles: sources.map(source => ({ source })) });

test('dieta: cuenta los medios por posición, deja aparte lo sin clasificar y dice qué posiciones faltan', () => {
  const d = dietOf(['Página/12', 'El Destape', 'RFI Español']);
  assert.deepEqual(d.counts, { left: 2, center: 0, right: 0, other: 1 });
  assert.deepEqual(d.missing, ['center', 'right']);
  assert.deepEqual(dietOf([]).missing, ['left', 'center', 'right']);
  assert.equal(outletCount(grp('x', 'Clarín', 'Clarín', 'La Nación')), 2, 'un medio cuenta una sola vez');
});

test('balance de la burbuja: solo hechos bien cubiertos, separados en ausentes, de un solo lado y equilibrados', () => {
  const groups = [
    grp('ausente', 'Página/12', 'Clarín', 'La Nación'),
    grp('un solo lado', 'Infobae', 'Página/12', 'RFI Español'),
    grp('equilibrado', 'Página/12', 'Infobae', 'TN'),
    grp('poco cubierto', 'Página/12', 'La Nación')
  ];
  const r = bubbleReport(groups, ['Infobae', 'TN']);
  assert.equal(r.total, 3, 'el hecho con dos medios no se considera');
  assert.deepEqual(r.absent.map(g => g.title), ['ausente']);
  assert.deepEqual(r.oneSide.map(x => x.group.title), ['un solo lado']);
  assert.deepEqual(r.oneSide[0].others, ['left']);
  assert.deepEqual(r.balanced.map(g => g.title), ['equilibrado']);
  const none = bubbleReport(groups, []);
  assert.equal(none.absent.length + none.oneSide.length, 0, 'sin medios elegidos no se afirma nada');
});

test('camino al otro lado: las notas del hecho que vienen de las otras posiciones', () => {
  const g = grp('x', 'Infobae', 'Página/12', 'El Destape', 'La Nación');
  assert.deepEqual(articlesFromSides(g, ['left']).map(a => a.source), ['Página/12', 'El Destape']);
});

test('contraste con tus medios: lo que no mencionan y lo que solo informan', () => {
  const list = [a('Infobae'), a('Página/12'), a('La Nación')];
  const claims = [claim('lo cuentan todos', 0, 1, 2), claim('tus medios no lo mencionan', 1, 2), claim('solo tus medios', 0), claim('otros dos', 1)];
  const r = mineContrast(list, claims, ['Infobae']);
  assert.equal(r.covered, true);
  assert.deepEqual(r.theyMiss.map(c => c.claim), ['tus medios no lo mencionan', 'otros dos']);
  assert.deepEqual(r.onlyMine.map(c => c.claim), ['solo tus medios']);
  assert.equal(mineContrast(list, claims, ['TN']).covered, false);
  assert.deepEqual(mineContrast(list, claims, ['Infobae', 'Página/12', 'La Nación']).onlyMine, [], 'si todos son tuyos no hay "los demás" con quién comparar');
});
