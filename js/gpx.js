// Ler e gerar arquivos GPX.

export function parseGpx(text) {
  if (!/<gpx[\s>]/i.test(text.slice(0, 5000))) {
    throw new Error('Esse arquivo não é um GPX. Escolha o arquivo .gpx exportado pelo gravador de GPS.');
  }
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('Arquivo GPX inválido ou corrompido.');
  const nodes = [...doc.getElementsByTagName('trkpt')];
  const fallback = nodes.length ? nodes : [...doc.getElementsByTagName('rtept')];
  const name = doc.querySelector('trk > name, metadata > name')?.textContent?.trim() || '';
  const points = [];
  for (const n of fallback) {
    const lat = parseFloat(n.getAttribute('lat'));
    const lon = parseFloat(n.getAttribute('lon'));
    const ele = n.getElementsByTagName('ele')[0]?.textContent;
    const time = n.getElementsByTagName('time')[0]?.textContent;
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    const t = time ? Date.parse(time) : NaN;
    points.push({
      lat,
      lon,
      alt: ele != null && ele !== '' ? parseFloat(ele) : null,
      t,
      acc: null,
      spd: null,
    });
  }
  if (!points.length) throw new Error('Nenhum ponto de percurso encontrado no arquivo.');
  if (points.some((p) => !Number.isFinite(p.t))) {
    throw new Error('O arquivo não tem os horários de cada ponto, então não dá para calcular tempo e velocidade.');
  }
  points.sort((a, b) => a.t - b.t);
  return { name, points };
}

const esc = (s) =>
  String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);

export function buildGpx(activity) {
  const segs = [];
  let cur = [];
  for (const p of activity.points) {
    if (p.b && cur.length) {
      segs.push(cur);
      cur = [];
    }
    cur.push(p);
  }
  if (cur.length) segs.push(cur);
  const seg = (pts) =>
    '    <trkseg>\n' +
    pts
      .map(
        (p) =>
          `      <trkpt lat="${p.lat}" lon="${p.lon}">` +
          (p.alt != null ? `<ele>${p.alt}</ele>` : '') +
          `<time>${new Date(p.t).toISOString()}</time></trkpt>`
      )
      .join('\n') +
    '\n    </trkseg>';
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Rumo" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(activity.title)}</name><time>${new Date(activity.start).toISOString()}</time></metadata>
  <trk>
    <name>${esc(activity.title)}</name>
    <type>${esc(activity.type)}</type>
${activity.description ? `    <desc>${esc(activity.description)}</desc>\n` : ''}${segs.map(seg).join('\n')}
  </trk>
</gpx>
`;
}
