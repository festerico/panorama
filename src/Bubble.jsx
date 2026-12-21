import React, { useState } from 'react';
import { GroupCard } from './CrossView.jsx';
import { MineSelector } from './MineSelector.jsx';
import { OutletTag, spectrumColor } from './MediaMark.jsx';
import { SIDES, dietOf, bubbleReport, contrastFor, theirGaps, sidePhrase } from './perspectives.js';
import { groupScore } from './ranking.js';

const byScore = list => [...list].sort((a, b) => groupScore(b) - groupScore(a));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const LANG = { en: 'inglés', pt: 'portugués', fr: 'francés', de: 'alemán', it: 'italiano', ru: 'ruso' };

// Los titulares tal como los publicó cada medio, agrupados por posición. Sin resumen del modelo: no hay nada que verificar.
function HeadlineContrast({ group, mine, onRead, showMine }) {
  const c = contrastFor(group, mine);
  const row = a => <li key={a.link || a.title}>
    <OutletTag name={a.source} strong size={18} />{a.language && a.language !== 'es' && <small className="lang"> en {LANG[a.language] || a.language}</small>}
    <button type="button" className="linklike" onClick={() => onRead?.(a)}>{a.title}</button>
  </li>;
  if (!(showMine && c.mine.length) && !c.sides.length) return null;
  return <div className="bubble-contrast" aria-label="Así lo titula cada posición">
    <p className="lbl">Así lo titula cada uno</p>
    <div className="bubble-contrast-grid">
      {showMine && c.mine.length > 0 && <div><h5>Tus medios</h5><ul>{c.mine.map(row)}</ul></div>}
      {c.sides.map(s => <div key={s.id}><h5>{showMine ? `Otra posición: ${s.label}` : s.label}</h5><ul>{s.articles.map(row)}</ul></div>)}
    </div>
    <p className="bubble-note"><small>Son los titulares de cada medio, sin resumir. Abrí el hecho para ver qué datos dan y qué dejan afuera.</small></p>
  </div>;
}

// Sección propia: de dónde viene lo que el lector lee, qué quedó afuera hoy y cómo leer el otro lado.
// Usa solo los medios que el lector marca y los guarda en su navegador.
export function BubbleView({ groups = [], mine, onMineChange, onOpen, onRead }) {
  const [confirming, setConfirming] = useState(false);
  const diet = dietOf(mine);
  const report = bubbleReport(groups, mine);
  const gaps = theirGaps(groups, mine);
  const parts = [['left', 'de izquierda o centroizquierda'], ['center', 'de centro'], ['right', 'de derecha o centroderecha'], ['other', 'sin clasificar']].filter(([k]) => diet.counts[k]);
  const clearAll = () => {
    try { Object.keys(localStorage).filter(k => k.startsWith('panorama:') || k.startsWith('pan3:') || k.startsWith('pan4:')).forEach(k => localStorage.removeItem(k)); } catch { /* sin almacenamiento */ }
    onMineChange([]); setConfirming(false);
  };
  return <section className="bubble" aria-label="Tu burbuja">
    <header className="bubble-head">
      <span className="eyebrow">Tu burbuja</span>
      <h2>Lo que tus medios te muestran, y lo que no</h2>
      <p>Panorama no sabe qué leés: usa solo los medios que marcás acá y los guarda en tu navegador. Sirve para ver qué queda fuera de tu mirada habitual, no para decirte qué pensar.</p>
    </header>

    {mine.length === 0 ? <>
      <p className="bubble-empty">Elegí los medios que leés seguido y te mostramos qué hechos importantes no cubrieron, cuáles cubren desde un solo lado y cómo los cuentan los demás.</p>
      <MineSelector mine={mine} onChange={onMineChange} startOpen />
    </> : <>
      <section className="bubble-block" aria-label="De dónde viene lo que leés">
        <h3>De dónde viene lo que leés</h3>
        <div className="bubble-diet" role="img" aria-label="Composición de tus medios por posición">{['left', 'center', 'right', 'other'].filter(k => diet.counts[k]).map(k => <i key={k} style={{ flex: diet.counts[k], background: spectrumColor(k === 'other' ? 'unknown' : k) }} />)}</div>
        <p>Tus {plural(diet.total, 'medio', 'medios')}: {parts.map(([k, label]) => `${diet.counts[k]} ${label}`).join(', ')}.{diet.missing.length > 0 && ` Ninguno se ubica en ${diet.missing.map(sidePhrase).join(' ni en ')}.`}</p>
        <p className="bubble-note">Esto describe a tus medios, no a vos, y las clasificaciones tienen distinta confianza (ver la sección Medios).</p>
      </section>

      <section className="bubble-block" aria-label="El balance de hoy">
        <h3>Lo que quedó afuera hoy</h3>
        {report.total === 0 ? <p>Todavía no hay hechos cubiertos por al menos tres medios en las últimas 72 horas. Probá actualizar.</p> : <>
          <div className="bubble-stats">
            <div><strong>{report.absent.length}</strong><span>no los cubrió ninguno de tus medios</span></div>
            <div><strong>{report.oneSide.length}</strong><span>los ves desde un solo lado</span></div>
            <div><strong>{report.balanced.length}</strong><span>los ves desde más de una posición</span></div>
          </div>
          <p>De {plural(report.total, 'hecho cubierto', 'hechos cubiertos')} por al menos tres medios en las últimas 72 horas.</p>
        </>}
      </section>

      {report.absent.length > 0 && <section className="bubble-block" aria-label="Lo que tus medios no cubrieron">
        <h3>Lo que tus medios no cubrieron</h3>
        <p className="bubble-note">Una ausencia no prueba que lo hayan ocultado: puede ser que la app no siga a todos los medios o que no lo hayan considerado noticia.</p>
        <div className="cross-list">{byScore(report.absent).slice(0, 6).map(g => <div key={g.title} className="bubble-item"><GroupCard g={g} mine={mine} onOpen={onOpen} /><HeadlineContrast group={g} mine={mine} onRead={onRead} showMine={false} /></div>)}</div>
      </section>}

      {report.oneSide.length > 0 && <section className="bubble-block" aria-label="Lo que ves desde un solo lado">
        <h3>Lo que ves desde un solo lado</h3>
        <p className="bubble-note">Los otros lados también tienen sus puntos ciegos: en cada hecho vas a ver qué deja afuera cada posición.</p>
        <div className="cross-list">{report.oneSide.sort((a, b) => groupScore(b.group) - groupScore(a.group)).slice(0, 6).map(({ group }) => <div key={group.title} className="bubble-item">
          <GroupCard g={group} mine={mine} onOpen={onOpen} />
          <HeadlineContrast group={group} mine={mine} onRead={onRead} showMine />
        </div>)}</div>
      </section>}

      {gaps.length > 0 && <section className="bubble-block" aria-label="Lo que cubre tu lado y el otro no">
        <h3>Lo que cubren solo medios de tu lado</h3>
        <p className="bubble-note">La contracara: hechos que solo contaron medios de las mismas posiciones que los tuyos y que las otras posiciones no cubrieron en las notas analizadas. Los puntos ciegos no son solo de un lado.</p>
        <div className="cross-list">{byScore(gaps).slice(0, 4).map(g => <GroupCard key={g.title} g={g} mine={mine} onOpen={onOpen} />)}</div>
      </section>}

      <MineSelector mine={mine} onChange={onMineChange} startOpen={false} />
    </>}

    <footer className="bubble-privacy">
      <p><small>Todo esto se calcula y se guarda en tu navegador. No se envía a ningún servidor.</small></p>
      {!confirming ? <button type="button" onClick={() => setConfirming(true)}>Borrar mis datos de este navegador</button>
        : <span>¿Borrar tus medios, favoritos y búsquedas guardadas? <button type="button" onClick={clearAll}>Sí, borrar</button> <button type="button" onClick={() => setConfirming(false)}>Cancelar</button></span>}
    </footer>
  </section>;
}
