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

const date = '2026-11-24';
const url = portalMarksUrl(date);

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

test('a tabela da página salva produz as quatro batidas do dia truncadas em minutos', () => {
  const html = readFileSync('Marcacoes/exemploMarcacoes.htm', 'utf8');
  const messages = runReader(html);
  expect(messages).toHaveLength(1);
  expect(decodeMarksMessage(url, messages[0], date)).toEqual([771, 862, 893, 1160]);
  expect(readWebMarks(html, url, date)).toEqual([771, 862, 893, 1160]);
  expect(() => readWebMarks(html, url, '2026-11-25')).toThrow();
  expect(() => readWebMarks('<p>Login</p>', url, date)).toThrow();
  expect(runReader(html, 'https://app.cedserj.com.br/Identity/Account/Login')).toHaveLength(0);
  expect(() => decodeMarksMessage(url, messages[0], '2026-11-25')).toThrow();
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
  const html = readFileSync('Marcacoes/exemploMarcacoes.htm', 'utf8');
  const document = new DOMParser().parseFromString(html, 'text/html');
  const table = document.querySelector('table');
  const body = table?.tBodies[0];
  if (!table || !body) throw new Error('Tabela ausente na página de exemplo.');
  body.append(...Array.from(body.rows).reverse());
  table.insertAdjacentHTML(
    'afterend',
    '<ul class="pagination"><li class="active"><a href="#">1</a></li>' +
      '<li class="disabled"><a href="#">Próxima</a></li></ul>',
  );
  expect(readWebMarks(document.documentElement.outerHTML, url, date)).toEqual([
    771, 862, 893, 1160,
  ]);

  const nextPage = document.querySelector('li.disabled');
  if (!nextPage) throw new Error('Controle de paginação ausente.');
  nextPage.classList.remove('disabled');
  const [message] = runReader(document.documentElement.outerHTML);
  expect(JSON.parse(message)).toEqual({ kind: 'unreadable', reason: 'tabela-paginada' });
});

test('aceita um dia explicitamente sem marcações sem tratar erros da tabela como dia vazio', () => {
  const html = readFileSync('Marcacoes/exemploMarcacoes.htm', 'utf8');
  const document = new DOMParser().parseFromString(html, 'text/html');
  const table = document.querySelector('table');
  const body = table?.tBodies[0];
  if (!table || !body) throw new Error('Tabela ausente na página de exemplo.');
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

test('importa batidas repetidas no mesmo minuto sem apagar sentidos opostos', () => {
  const html = readFileSync('Marcacoes/exemploMarcacoes.htm', 'utf8');
  const document = new DOMParser().parseFromString(html, 'text/html');
  const body = document.querySelector('table')?.tBodies[0];
  if (!body) throw new Error('Tabela ausente na página de exemplo.');
  body.insertRow(1).innerHTML =
    '<td>12:51:35</td><td>Entrada</td><td>Catraca</td><td>Acesso Permitido</td>';
  body.insertRow(2).innerHTML =
    '<td>12:51:50</td><td>Saída</td><td>Catraca</td><td>Acesso Permitido</td>';
  body.insertRow(3).innerHTML =
    '<td>12:51:55</td><td>Entrada</td><td>Catraca</td><td>Acesso Permitido</td>';
  const page = document.documentElement.outerHTML;
  const [message] = runReader(page);
  const expected = [771, 771, 771, 862, 893, 1160];
  expect(decodeMarksMessage(url, message, date)).toEqual(expected);
  expect(readWebMarks(page, url, date)).toEqual(expected);

  body.rows[1].cells[0].textContent = '12:56:35';
  body.deleteRow(3);
  body.deleteRow(2);
  expect(() => readWebMarks(document.documentElement.outerHTML, url, date)).toThrow(
    PortalSequenceError,
  );
  expect(() => readWebMarks(document.documentElement.outerHTML, url, date)).toThrow(
    expect.objectContaining({ times: ['12:51', '12:56', '14:22', '14:53', '19:20'] }),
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
