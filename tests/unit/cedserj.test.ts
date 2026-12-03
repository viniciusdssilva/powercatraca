/**
 * @jest-environment jsdom
 */
import { expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import {
  allowPortalNavigation,
  decodeMarksMessage,
  portalMarksUrl,
  PortalSequenceError,
  readMarksScript,
} from '../../src/portal/cedserj';
import { readWebMarks } from '../../src/portal/reload-web';

const date = '2026-01-19';
const url = portalMarksUrl(date);
const fixture = readFileSync('tests/fixtures/cedserj-marcacoes.html', 'utf8');

function runReader(html: string, frameUrl = url): string[] {
  const messages: string[] = [];
  const frame = {
    get top() {
      return this;
    },
    ReactNativeWebView: {
      postMessage: (data: string) => {
        messages.push(data);
      },
    },
  };
  runInNewContext(readMarksScript, {
    URL,
    window: frame,
    location: new URL(frameUrl),
    document: new DOMParser().parseFromString(html, 'text/html'),
  });
  return messages;
}

test('a tabela sintética produz as quatro batidas do dia truncadas em minutos', () => {
  const messages = runReader(fixture);
  expect(messages).toHaveLength(1);
  expect(decodeMarksMessage(url, messages[0], date)).toEqual([633, 764, 812, 1088]);
  expect(readWebMarks(fixture, url, date)).toEqual([633, 764, 812, 1088]);
  expect(() => readWebMarks(fixture, url, '2026-01-20')).toThrow();
  expect(() => readWebMarks('<p>Login</p>', url, date)).toThrow();
  expect(runReader(fixture, 'https://app.cedserj.com.br/Identity/Account/Login')).toHaveLength(0);
  expect(() => decodeMarksMessage(url, messages[0], '2026-01-20')).toThrow();
});

test('identifica formulário oficial na resposta de marcações e rejeita formulários externos', () => {
  const form =
    '<form method="post" action="/Identity/Account/Login?ReturnUrl=%2FMarcacoes">' +
    '<input type="password" name="Input.Password"></form>';
  expect(runReader(form)).toEqual(['{"kind":"login"}']);
  expect(readWebMarks(form, url, date)).toBe('login');
  expect(() => readWebMarks(form, 'https://other.example/Marcacoes', date)).toThrow();
  const external = form.replace('action="/', 'action="https://other.example/');
  expect(() => readWebMarks(external, url, date)).toThrow();
  expect(() => readWebMarks(form.replace('type="password"', 'type="text"'), url, date)).toThrow();
});

test('lê a tabela em ordem decrescente com paginação de uma única página', () => {
  const document = new DOMParser().parseFromString(fixture, 'text/html');
  const table = document.querySelector('table');
  const body = table?.tBodies[0];
  if (!table || !body) throw new Error('Tabela ausente na página de exemplo.');
  body.append(body.rows[body.rows.length - 1].cloneNode(true));
  body.append(...Array.from(body.rows).reverse());
  table.insertAdjacentHTML(
    'afterend',
    '<ul class="pagination"><li class="active"><a href="#">1</a></li>' +
      '<li class="disabled"><a href="#">Próxima</a></li></ul>',
  );
  expect(readWebMarks(document.documentElement.outerHTML, url, date)).toEqual([
    633, 764, 812, 1088,
  ]);

  const nextPage = document.querySelector('li.disabled');
  if (!nextPage) throw new Error('Controle de paginação ausente.');
  nextPage.classList.remove('disabled');
  const [message] = runReader(document.documentElement.outerHTML);
  expect(JSON.parse(message)).toEqual({ kind: 'unreadable', reason: 'tabela-paginada' });
});

test('aceita um dia explicitamente sem marcações sem tratar erros da tabela como dia vazio', () => {
  const document = new DOMParser().parseFromString(fixture, 'text/html');
  const table = document.querySelector('table');
  const body = table?.tBodies[0];
  if (!table || !body) throw new Error('Tabela ausente na página de exemplo.');
  body.replaceChildren();
  expect(() => readWebMarks(document.documentElement.outerHTML, url, date)).toThrow();
  body.innerHTML = '<tr><td colspan="4">Nenhuma marcação encontrada.</td></tr>';
  expect(readWebMarks(document.documentElement.outerHTML, url, date)).toEqual([]);

  const notice = document.createElement('p');
  notice.className = 'alert';
  notice.textContent = 'Nenhum registro encontrado para esta data.';
  table.replaceWith(notice);
  expect(readWebMarks(document.documentElement.outerHTML, url, date)).toEqual([]);

  notice.textContent = 'Erro ao carregar os registros.';
  expect(() => readWebMarks(document.documentElement.outerHTML, url, date)).toThrow();
});

test('rejeita uma página com mais de um filtro de data', () => {
  const document = new DOMParser().parseFromString(fixture, 'text/html');
  const filter = document.querySelector('form');
  if (!filter) throw new Error('Filtro ausente.');
  filter.after(filter.cloneNode(true));
  expect(() => readWebMarks(document.documentElement.outerHTML, url, date)).toThrow();
});

test('importa batidas repetidas no mesmo minuto sem apagar sentidos opostos', () => {
  const document = new DOMParser().parseFromString(fixture, 'text/html');
  const body = document.querySelector('table')?.tBodies[0];
  if (!body) throw new Error('Tabela ausente na página de exemplo.');
  body.insertRow(1).innerHTML =
    '<td>10:33:35</td><td>Entrada</td><td>Catraca</td><td>Acesso Permitido</td>';
  body.insertRow(2).innerHTML =
    '<td>10:33:50</td><td>Saída</td><td>Catraca</td><td>Acesso Permitido</td>';
  body.insertRow(3).innerHTML =
    '<td>10:33:55</td><td>Entrada</td><td>Catraca</td><td>Acesso Permitido</td>';
  const page = document.documentElement.outerHTML;
  const [message] = runReader(page);
  const expected = [633, 633, 633, 764, 812, 1088];
  expect(decodeMarksMessage(url, message, date)).toEqual(expected);
  expect(readWebMarks(page, url, date)).toEqual(expected);

  body.rows[1].cells[0].textContent = '10:38:35';
  body.deleteRow(3);
  body.deleteRow(2);
  expect(() => readWebMarks(document.documentElement.outerHTML, url, date)).toThrow(
    PortalSequenceError,
  );
  expect(() => readWebMarks(document.documentElement.outerHTML, url, date)).toThrow(
    expect.objectContaining({ times: ['10:33', '10:38', '12:44', '13:32', '18:08'] }),
  );
});

test('rejeita origens e páginas fora do fluxo, bem como marcações ambíguas ou inválidas', () => {
  expect(allowPortalNavigation(url)).toBe(true);
  expect(
    allowPortalNavigation(
      'https://app.cedserj.com.br/Identity/Account/Login?ReturnUrl=%2FMarcacoes',
    ),
  ).toBe(true);
  for (const badUrl of [
    'http://app.cedserj.com.br/Marcacoes',
    'https://app.cedserj.com.br.example.com/Marcacoes',
    'https://app.cedserj.com.br@other.example/Marcacoes',
    'https://user@app.cedserj.com.br/Marcacoes',
    'https://app.cedserj.com.br:8443/Marcacoes',
    'https://app.cedserj.com.br/Marcacoes/extra',
    'https://app.cedserj.com.br/Identity/Account/Manage/ChangePassword',
  ]) {
    expect(allowPortalNavigation(badUrl)).toBe(false);
    expect(() => decodeMarksMessage(badUrl, '{}', date)).toThrow();
  }
  for (const marks of [
    [['12:00:00', 'Saída']],
    [['12:00:60', 'Entrada']],
    [
      ['13:00:00', 'Entrada'],
      ['12:00:00', 'Saída'],
    ],
    [['(12:00', 'Entrada']],
    [['12:00:00', 'Entrada', 'extra']],
  ]) {
    expect(() =>
      decodeMarksMessage(url, JSON.stringify({ kind: 'marks', day: date, marks }), date),
    ).toThrow();
  }
  expect(
    decodeMarksMessage(url, JSON.stringify({ kind: 'marks', day: date, marks: [] }), date),
  ).toEqual([]);
});

test.each([
  'https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css',
  'https://cdn.datatables.net/1.13.6/css/dataTables.bootstrap5.min.css',
  'https://code.jquery.com/jquery-3.7.1.min.js',
])('rejeita o CDN %s como página de navegação ou origem de marcações', (cdnUrl) => {
  expect(allowPortalNavigation(cdnUrl)).toBe(false);
  const spoofedMarksPage = new URL('/Marcacoes', cdnUrl).href;
  const payload = JSON.stringify({ kind: 'marks', day: date, marks: [] });
  expect(() => decodeMarksMessage(spoofedMarksPage, payload, date)).toThrow();
});
