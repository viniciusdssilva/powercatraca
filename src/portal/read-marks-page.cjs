const portalOrigin = 'https://app.cedserj.com.br';
const marksPath = '/Marcacoes';
const loginPath = '/Identity/Account/Login';
const localMarksPath = '/__cedserj/marks';
const localReaderFlag = 'powerCatracaLocalCedserj';

/** @param {Document | DocumentFragment} root */
function readMarksPage(root) {
  const fail = (reason) => ({ kind: 'unreadable', reason });
  const loginForm = Array.from(root.querySelectorAll('form[action]')).some((form) => {
    if (!form.querySelector('input[type="password"]')) return false;
    try {
      const action = new URL(form.getAttribute('action'), portalOrigin);
      return (
        action.origin === portalOrigin &&
        !action.username &&
        !action.password &&
        action.pathname.replace(/\/$/, '').toLowerCase() === loginPath.toLowerCase()
      );
    } catch {
      return false;
    }
  });
  if (loginForm) return { kind: 'login' };

  const dates = root.querySelectorAll(
    'form[action="/Marcacoes" i] input[type="date"][name="datadodia"]',
  );
  const [date] = dates;
  if (dates.length !== 1 || !/^\d{4}-\d{2}-\d{2}$/.test(date.value)) return fail('filtro-de-data');

  const text = (node) => (node.textContent ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  const empty = (node) =>
    /^(?:nenhuma marcação (?:encontrada|registrada)|nenhum (?:registro|resultado) encontrado|não há marcações)(?: (?:para (?:esta|essa|a) data(?: selecionada)?|na data selecionada))?\.?$/i.test(
      text(node),
    );
  const result = (marks) => ({ kind: 'marks', day: date.value, marks });
  const tables = Array.from(root.querySelectorAll('table')).filter(
    (table) =>
      Array.from(table.querySelectorAll('thead th'), text).join('|') ===
      'Hora|Sentido|Equipamento|Tipo de Acesso',
  );
  if (tables.length === 0) {
    const section = date.closest('.card-body');
    if (
      section &&
      !section.querySelector('table') &&
      Array.from(section.querySelectorAll('.alert, p')).some(empty)
    )
      return result([]);
  }
  if (tables.length !== 1) return fail('tabela-de-marcacoes');
  const pagination = Array.from(root.querySelectorAll('.pagination a[href]'));
  if (
    pagination.some(
      (link) => !link.closest('.disabled, .active, [aria-disabled="true"], [aria-current="page"]'),
    )
  )
    return fail('tabela-paginada');
  const bodies = tables[0].tBodies;
  if (bodies.length !== 1 || !bodies[0].rows.length || bodies[0].rows.length > 128)
    return fail('corpo-da-tabela');
  const body = bodies[0];
  if (
    body.rows.length === 1 &&
    body.rows[0].cells.length === 1 &&
    body.rows[0].cells[0].colSpan === 4 &&
    empty(body.rows[0].cells[0])
  )
    return result([]);

  const marks = [];
  for (const row of Array.from(body.rows)) {
    if (row.cells.length !== 4) return fail('colunas-da-marcacao');
    const access = text(row.cells[3]);
    if (access === 'Acesso Negado') continue;
    if (access !== 'Acesso Permitido') return fail('tipo-de-acesso');
    const time = text(row.cells[0]);
    const direction = text(row.cells[1]);
    if (!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)) return fail('horario-da-marcacao');
    if (direction !== 'Entrada' && direction !== 'Saída') return fail('sentido-da-marcacao');
    marks.push([time.length === 5 ? `${time}:00` : time, direction]);
  }
  if (marks.some(([time], index) => index > 0 && time < marks[index - 1][0])) {
    if (marks.some(([time], index) => index > 0 && time > marks[index - 1][0]))
      return fail('ordem-dos-horarios');
    marks.reverse();
  }
  return result(marks);
}

module.exports = {
  portalOrigin,
  marksPath,
  loginPath,
  localMarksPath,
  localReaderFlag,
  readMarksPage,
};
