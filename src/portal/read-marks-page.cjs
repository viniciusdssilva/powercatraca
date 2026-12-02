const portalOrigin = 'https://app.cedserj.com.br';
const marksPath = '/Marcacoes';
const loginPath = '/Identity/Account/Login';
const localMarksPath = '/__cedserj/marks';
const localReaderFlag = 'powerCatracaLocalCedserj';

/** @param {Document | DocumentFragment} root */
function readMarksPage(root) {
  const date = root.querySelector('form[action="/Marcacoes"] input[type="date"][name="datadodia"]');
  const text = (node) => (node.textContent ?? '').trim();
  const tables = Array.from(root.querySelectorAll('table')).filter(
    (table) =>
      Array.from(table.querySelectorAll('thead th'), text).join('|') ===
      'Hora|Sentido|Equipamento|Tipo de Acesso',
  );
  if (!date || tables.length !== 1 || root.querySelector('.pagination a[href]')) return null;
  const body = tables[0].tBodies.item(0);
  if (!body || body.rows.length > 128) return null;

  const marks = [];
  for (const row of Array.from(body.rows)) {
    if (row.cells.length !== 4) return null;
    const access = text(row.cells[3]);
    if (access === 'Acesso Negado') continue;
    const time = text(row.cells[0]);
    const index = marks.length;
    const direction = text(row.cells[1]);
    if (
      access !== 'Acesso Permitido' ||
      !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time) ||
      direction !== (index % 2 === 0 ? 'Entrada' : 'Saída')
    )
      return null;
    marks.push([time, direction]);
  }
  return { kind: 'marks', day: date.value, marks };
}

module.exports = {
  portalOrigin,
  marksPath,
  loginPath,
  localMarksPath,
  localReaderFlag,
  readMarksPage,
};
