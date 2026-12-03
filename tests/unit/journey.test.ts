import { expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';

import {
  balance,
  formatMarks,
  journeyStatus,
  parseMarks,
  projectPreferredExit,
  schedules,
  summarize,
  toggleServiceExit,
} from '../../src/domain/journey';
import { catraca, type Motor, type Schedule } from '../../src/domain/motor';
import { maskScheduleField, scheduleDraft, validateSchedule } from '../../src/domain/schedule';

test('preserva literalmente o motor do bookmarklet atual', () => {
  const legacy = readFileSync('legacy/src/powercatraca.js', 'utf8');
  const mobile = readFileSync('src/domain/motor.js', 'utf8');
  expect(/function catraca\(.*\r?\n/.exec(mobile)?.[0].trim()).toBe(
    /function catraca\(.*\r?\n/.exec(legacy)?.[0].trim(),
  );
  const bookmarklet = readFileSync('legacy/dist/powercatraca.txt', 'utf8');
  const payload = /atob\('([^']+)'\)/.exec(bookmarklet)?.[1];
  if (!payload) throw new Error('Não encontrei o código do bookmarklet distribuído.');
  const distributed = Buffer.from(payload, 'base64').toString('utf8');
  expect(/function catraca\(.*\r?\n/.exec(distributed)?.[0].trim()).toBe(
    /function catraca\(.*\r?\n/.exec(legacy)?.[0].trim(),
  );
});

interface HistoricalMotor {
  getCredito: Motor['credito'];
  getSaidaParaDuracao: Motor['saidaPara'];
}

test('mostra o saldo do motor em jornadas encerradas', () => {
  const config = schedules[0];
  const marks = [540, 720, 780, 1080];
  const result = summarize(marks, config, 1100);
  expect(result?.open).toBe(false);
  expect(result?.current).toBe(catraca(marks, config).credito());
  expect(result?.projections).toEqual([]);
});
function historical(marks: number[], c: Schedule): HistoricalMotor {
  const source = readFileSync('legacy/referencia-historica-powercatraca-original.js', 'utf8');
  const start = source.indexOf('function rodaCatraca(');
  const end = source.indexOf('// configura', start);
  const result: unknown = runInNewContext(`${source.slice(start, end)}; rodaCatraca(marks)`, {
    marks,
    config: {
      flexivel: { ini: c.flexivel[0], fim: c.flexivel[1] },
      almoco: c.almoco ? { ini: c.almoco[0], fim: c.almoco[1] } : null,
      jornadaNormal: c.jornada,
      creditoMaximo: c.max,
    },
    clamp: (value: number, min: number, max: number) => Math.max(min, Math.min(value, max)),
  });
  return result as HistoricalMotor;
}

test('reproduz os cartões do bookmarklet com as marcações relatadas na tabela 0127', () => {
  const config = schedules[3];
  const marks = parseMarks('12:04 13:16 13:46');
  expect(config.id).toBe('0127');
  expect(summarize(marks, config, 1204)?.projections).toEqual([
    { label: 'Mínimo', time: 949, balance: -195 },
    { label: 'Jornada 6h00', time: 1114, balance: -30 },
    { label: 'Início do zero', time: 1189, balance: 0 },
    { label: 'Jornada Completa', time: 1204, balance: 0 },
    { label: 'Crédito máximo', time: 1320, balance: 116 },
    { label: 'Fim da faixa', time: 1320, balance: 116 },
  ]);
  expect(summarize(marks, schedules[0], 1204)?.projections.slice(3)).toEqual([
    { label: 'Jornada Completa', time: null, balance: null },
    { label: 'Crédito máximo', time: 1200, balance: 0 },
    { label: 'Fim da faixa', time: 1200, balance: 0 },
  ]);
  expect(summarize(marks, config, 826)?.current).toBeNull();
  expect(summarize(marks, config, 1320)?.current).toBe(116);
  expect(projectPreferredExit([...marks, 1204], config, null)).toEqual({
    time: 1125,
    balance: -64,
  });
  expect(projectPreferredExit([660, 780, 840], config, null)).toEqual({ time: 1125, balance: 0 });
});

test('seleciona o emoji a partir da situação e dos horários calculados', () => {
  const config = schedules[3];
  const marks = [660, 780, 840];
  const emojiAt = (now: number, input: readonly number[] = marks, table = config) =>
    journeyStatus({
      summary: summarize(input, table, now),
      config: table,
      marks: input,
      now,
      invalidMarks: false,
    }).emoji;

  expect(emojiAt(690, [])).toBe('🤷');
  expect(emojiAt(690)).toBe('😔');
  const cases = [
    [1049, '🫪'],
    [1050, '🫣'],
    [1074, '🫣'],
    [1075, '🤯'],
    [1079, '🤯'],
    [1080, '🫣'],
    [1125, '🫡'],
    [1139, '🫡'],
    [1140, '🏃‍➡️'],
    [1141, '😎'],
    [1200, '😎'],
    [1201, '🤩'],
    [1320, '🤩'],
    [1321, '🫩'],
  ] as const;
  for (const [now, emoji] of cases) expect(emojiAt(now)).toBe(emoji);
  expect(emojiAt(1350, [...marks, 1139])).toBe('🫡');
  expect(emojiAt(1350, [...marks, 1140])).toBe('🏃‍➡️');
  expect(emojiAt(1350, [...marks, 1320])).toBe('🤩');
  const extended = { ...config, max: 180, flexivel: [660, 1380] } satisfies Schedule;
  expect(emojiAt(1321, marks, extended)).toBe('🫩');
  expect(emojiAt(1280, [...marks, 1180, 1200], { ...config, max: 0 })).toBe('🏃‍➡️');
});

test('compara cartões e saldo minuto a minuto com o bookmarklet RC7 em cenários sintéticos', () => {
  const source = readFileSync('legacy/src/powercatraca.js', 'utf8');
  const motor = /^function catraca\(.+$/m.exec(source)?.[0];
  const configs = /^const configs=\[[\s\S]+?^\];/m.exec(source)?.[0];
  const cases = /const nowCardDate=new Date\(\),nowCard=.+?(?=;cards=pts\.map)/.exec(source)?.[0];
  if (!motor || !configs || !cases)
    throw new Error('Não encontrei motor, tabelas ou cartões no RC7.');
  interface Legacy {
    configs: Schedule[];
    catraca: typeof catraca;
    cards: (marks: number[], config: Schedule, now: number) => [string, number | null][];
  }
  const reference: unknown = new Script(`
    const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
    ${motor}
    ${configs}
    ({ configs, catraca, cards(marks, c, now) {
      const ca = catraca(marks, c);
      const Date = class { getHours() { return Math.floor(now / 60); } getMinutes() { return now % 60; } };
      ${cases};
      return pts;
    } })
  `).runInNewContext();
  const legacy = reference as Legacy;
  expect(
    legacy.configs.map(({ id, flexivel, almoco, jornada, max }) => ({
      id,
      flexivel,
      almoco,
      jornada,
      max,
    })),
  ).toEqual(schedules);

  let seed = 20261201;
  function random(upper: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % upper;
  }
  const custom = {
    id: 'custom',
    flexivel: [500, 1000],
    almoco: null,
    jornada: 391,
    max: 45,
  } satisfies Schedule;
  const alternate = { ...schedules[3], id: 'custom', jornada: 359, max: 0 };
  let comparisons = 0;
  for (const config of [...schedules, custom, alternate]) {
    const [start, end] = config.flexivel;
    const sets = [
      [start - 30],
      [end + 10],
      [start, start],
      [start, end + 10],
      ...[0, 1, 14, 15, 16, 59, 60, 61].flatMap((gap) => {
        const out = config.almoco?.[0] ?? start + 120;
        return [
          [start, out, out + gap],
          [start, -out, out + gap],
        ];
      }),
    ];
    for (let i = 0; i < 160; i++) {
      const count = 1 + (i % 10);
      const marks = Array.from({ length: count }, () => start - 45 + random(end - start + 91))
        .sort((a, b) => a - b)
        .map((mark, index) =>
          index % 2 === 1 && index + 1 < count && random(3) === 0 ? -mark : mark,
        );
      sets.push(marks);
    }

    for (const marks of sets) {
      const expected = legacy.catraca(marks, config);
      const actual = catraca(marks, config);
      const now = start + random(end - start + 1);
      expect(actual.dentro).toBe(expected.dentro);
      expect(actual.duracaoAlmoco).toBe(expected.duracaoAlmoco);
      expect(actual.multaAlmoco).toBe(expected.multaAlmoco);
      if (!expected.dentro) {
        expect(actual.credito()).toBe(expected.credito());
        expect(summarize(marks, config, now)?.projections).toEqual([]);
        comparisons++;
        continue;
      }
      for (let minute = start - 1; minute <= end + 1; minute++) {
        if (actual.credito(minute) !== expected.credito(minute)) {
          throw new Error(
            `Divergência no saldo: ${config.id} · ${marks.join(' ')} · ${String(minute)}`,
          );
        }
        comparisons++;
      }
      for (const duration of [
        config.jornada / 2,
        359,
        360,
        361,
        config.jornada - 15,
        config.jornada,
        config.jornada + config.max,
      ]) {
        expect(actual.saidaPara(duration)).toBe(expected.saidaPara(duration));
        comparisons++;
      }
      const legacyCards = legacy.cards(marks, config, now).map(([, time]) => ({
        time,
        balance: time !== null && time > expected.ultimaMarcacao ? expected.credito(time) : null,
      }));
      const result = summarize(marks, config, now);
      expect([
        { time: now, balance: result?.current },
        ...(result?.projections.map(({ time, balance: value }) => ({ time, balance: value })) ??
          []),
      ]).toEqual(legacyCards);
    }
  }
  expect(comparisons).toBeGreaterThan(390000);
});

test('permite alternar F1 em pares com retorno e conserva a edição manual', () => {
  const marks = parseMarks('12:04:58 13:16:59 13:46:01 19:20:18');
  expect(marks).toEqual([724, 796, 826, 1160]);
  expect(toggleServiceExit(marks, 3)).toBe(marks);
  expect(toggleServiceExit(marks, 0)).toBe(marks);
  const service = toggleServiceExit(marks, 1);
  expect(formatMarks(service)).toBe('12:04 (13:16 13:46) 19:20');
  expect(parseMarks(formatMarks(service))).toEqual(service);
  expect(toggleServiceExit(service, 1)).toEqual(marks);
});

test('confere todos os campos da tabela e reconhece as cinco predefinições', () => {
  for (const preset of schedules) {
    expect(validateSchedule(scheduleDraft(preset))).toEqual({ config: preset });
  }
  const draft = scheduleDraft(schedules[3]);
  expect(
    validateSchedule({ ...draft, lunchStart: '', lunchEnd: '', journey: '6:30', credit: '' }),
  ).toEqual({
    config: { id: 'custom', flexivel: [660, 1320], almoco: null, jornada: 390, max: 0 },
  });
  expect(maskScheduleField('9:00')).toBe('09:00');
  expect(validateSchedule({ ...draft, flexStart: '00:00', flexEnd: '23:59' })).toMatchObject({
    config: { flexivel: [0, 1439] },
  });
  expect(validateSchedule({ ...draft, flexStart: '', flexEnd: '20:3' })).toEqual({
    errors: { flexStart: 'Preenchimento obrigatório', flexEnd: 'Valor incorreto' },
  });
  for (const invalid of [
    { flexStart: '23:00' },
    { flexEnd: '24:00' },
    { flexEnd: '20:60' },
    { lunchStart: '' },
    { lunchStart: '10:59' },
    { lunchEnd: '12:00' },
    { journey: '00:00' },
    { journey: '12:00' },
    { credit: '11:01' },
    { flexStart: ' 11:00' },
    { journey: '6h30' },
  ]) {
    expect(validateSchedule({ ...draft, ...invalid })).toHaveProperty('errors');
  }
});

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
