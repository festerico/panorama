// Orden del listado "Todas las notas".
//
// Lo más reciente va primero, pero las horas de publicación de los feeds no son precisas: muchos medios sellan todas sus
// notas con la hora de actualización, y las de un mismo medio quedan una tras otra. Dentro de cada ventana de tiempo
// (por defecto 15 minutos) las notas se alternan entre medios, así el listado no se llena de tandas de un solo diario.
// Las notas con fecha futura (feeds con la zona horaria mal) se tratan como de "ahora"; las sin fecha van al final.

const MIN = 60000;

export function orderFeed(articles, { windowMin = 15, now = Date.now() } = {}) {
  const stamp = a => {
    const t = Date.parse(a?.pubDate);
    return Number.isFinite(t) ? Math.min(t, now) : null;
  };
  const dated = [], undated = [];
  for (const a of articles) (stamp(a) === null ? undated : dated).push(a);
  dated.sort((x, y) => stamp(y) - stamp(x));

  const out = [];
  for (let i = 0; i < dated.length;) {
    const top = stamp(dated[i]);
    let j = i;
    while (j < dated.length && top - stamp(dated[j]) <= windowMin * MIN) j++;
    out.push(...interleave(dated.slice(i, j)));
    i = j;
  }
  return [...out, ...interleave(undated)];
}

// Reparte por turnos entre medios; cada medio conserva su orden interno y los medios entran por la nota más nueva.
function interleave(list) {
  const bySource = new Map();
  for (const a of list) (bySource.get(a.source) || bySource.set(a.source, []).get(a.source)).push(a);
  const queues = [...bySource.values()], out = [];
  while (queues.some(q => q.length)) for (const q of queues) if (q.length) out.push(q.shift());
  return out;
}
