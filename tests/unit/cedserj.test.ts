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
