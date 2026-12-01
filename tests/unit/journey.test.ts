import { expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

import { balance, parseMarks, schedules, summarize } from '../../src/domain/journey';
import { catraca, type Motor, type Schedule } from '../../src/domain/motor';

test('preserva literalmente o motor do bookmarklet atual', () => {
  const legacy = readFileSync('legacy/src/powercatraca.js', 'utf8');
  const mobile = readFileSync('src/domain/motor.js', 'utf8');
  expect(/function catraca\(.*\r?\n/.exec(mobile)?.[0].trim()).toBe(
    /function catraca\(.*\r?\n/.exec(legacy)?.[0].trim(),
  );
});

interface HistoricalMotor {
  getCredito: Motor['credito'];
  getSaidaParaDuracao: Motor['saidaPara'];
}

test('a série preserva o histórico antes da última marcação e inclui jornadas encerradas', () => {
  const config = schedules[0];
  const marks = [540, 720, 780, 1080];
  const result = summarize(marks, config, 1100);
  expect(result?.open).toBe(false);
  expect(result?.series.find((point) => point.minute === 700)?.value).toBe(
    catraca([540], config).credito(700),
  );
  expect(result?.series.find((point) => point.minute === 1100)?.value).toBe(
    catraca(marks, config).credito(),
  );
});
function historical(marks: number[], c: Schedule): HistoricalMotor {
  const source = readFileSync('legacy/referencia-historica-powercatraca-original.js', 'utf8');
  const start = source.indexOf('function rodaCatraca(');
  const end = source.indexOf('// configura', start);
  const result: unknown = runInNewContext(`${source.slice(start, end)}; rodaCatraca(marks)`, {
    marks,
    config: {
      flexivel: { ini: c.flexivel[0], fim: c.flexivel[1] },
      almoco: { ini: c.almoco[0], fim: c.almoco[1] },
      jornadaNormal: c.jornada,
      creditoMaximo: c.max,
    },
    clamp: (value: number, min: number, max: number) => Math.max(min, Math.min(value, max)),
  });
  return result as HistoricalMotor;
}

test('equivalência diferencial com o original nas cinco tabelas, incluindo F1 e limites', () => {
  for (const config of schedules) {
    const cases = [
      [config.flexivel[0] - 30],
      [540, 720, 780],
      [540, -720, 780],
      [540, 720, 780, 1080],
      [540, 540],
      [540, 720, 735],
    ];
    for (const marks of cases) {
      const original = historical(marks, config);
      const mobile = catraca(marks, config);
      if (mobile.dentro) {
        for (let minute = config.flexivel[0]; minute <= config.flexivel[1]; minute++)
          expect(mobile.credito(minute)).toBe(original.getCredito(minute));
        for (const duration of [209, 210, 345, 360, 361, 405, 420, 540])
          expect(mobile.saidaPara(duration)).toBe(original.getSaidaParaDuracao(duration));
      } else expect(mobile.credito()).toBe(original.getCredito());
    }
  }
});

test('valida horários e pares de serviço sem alterar as marcações anteriores', () => {
  expect(parseMarks('09:00 (12:00 13:00) 18:00')).toEqual([540, -720, 780, 1080]);
  expect(parseMarks('09:00 09:00')).toEqual([540, 540]);
  for (const invalid of [
    '24:00',
    '09:60',
    '18:00 09:00',
    '(09:00 10:00)',
    '09:00 (12:00)',
    '09:00 (12:00 13:00',
    '09:00 lixo',
  ])
    expect(() => parseMarks(invalid)).toThrow();
  expect(summarize([], schedules[0], 600)).toBeNull();
  expect(balance(-15)).toBe('−00:15');
});
