import { clock, schedules } from './journey';
import type { Schedule } from './motor';

export const scheduleFields = [
  ['flexStart', 'Início flexível'],
  ['flexEnd', 'Fim flexível'],
  ['lunchStart', 'Início almoço'],
  ['lunchEnd', 'Fim almoço'],
  ['journey', 'Jornada'],
  ['credit', 'Crédito máximo'],
] as const;

export type ScheduleDraft = Record<(typeof scheduleFields)[number][0], string>;
type Field = keyof ScheduleDraft;
export type ScheduleErrors = Partial<
  Record<Field, 'Preenchimento obrigatório' | 'Valor incorreto'>
>;

export const scheduleDescriptions: Record<string, string> = {
  '0107': 'padrão',
  '0117': '+1h',
  '0092': '-1h',
  '0127': '+2h',
  '0087': '-2h',
};

export function scheduleDraft(config: Schedule): ScheduleDraft {
  return {
    flexStart: clock(config.flexivel[0]),
    flexEnd: clock(config.flexivel[1]),
    lunchStart: config.almoco ? clock(config.almoco[0]) : '',
    lunchEnd: config.almoco ? clock(config.almoco[1]) : '',
    journey: clock(config.jornada),
    credit: clock(config.max),
  };
}

function minutes(input: string): number | undefined {
  const match = /^([0-9]|[01]\d|2[0-3]):([0-5]\d)$/.exec(input);
  return match ? Number(match[1]) * 60 + Number(match[2]) : undefined;
}

export function maskScheduleField(value: string) {
  const trimmed = value.trim();
  const time = minutes(trimmed);
  if (time !== undefined) return clock(time);
  const digits = trimmed.replace(/[^0-9]/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
}

export function validateSchedule(
  draft: ScheduleDraft,
): { config: Schedule } | { errors: ScheduleErrors } {
  const errors: ScheduleErrors = {};
  function read(field: Field, required: boolean) {
    const value = draft[field];
    if (value === '') {
      if (required) errors[field] = 'Preenchimento obrigatório';
      return undefined;
    }
    const time = minutes(value);
    if (time === undefined) errors[field] = 'Valor incorreto';
    return time;
  }
  const start = read('flexStart', true);
  const end = read('flexEnd', true);
  const lunchStart = read('lunchStart', draft.lunchEnd !== '');
  const lunchEnd = read('lunchEnd', draft.lunchStart !== '');
  const journey = read('journey', true);
  const credit = read('credit', false) ?? 0;

  if (start !== undefined && end !== undefined) {
    if (end <= start) errors.flexEnd = 'Valor incorreto';
    else {
      if (lunchStart !== undefined && (lunchStart < start || lunchStart >= end))
        errors.lunchStart = 'Valor incorreto';
      if (lunchEnd !== undefined && (lunchEnd <= start || lunchEnd > end))
        errors.lunchEnd = 'Valor incorreto';
      if (journey !== undefined && journey > end - start) errors.journey = 'Valor incorreto';
      if (credit > end - start) errors.credit = 'Valor incorreto';
    }
  }
  if (journey === 0) errors.journey = 'Valor incorreto';
  if (lunchStart !== undefined && lunchEnd !== undefined && lunchEnd <= lunchStart)
    errors.lunchEnd = 'Valor incorreto';
  if (
    Object.keys(errors).length ||
    start === undefined ||
    end === undefined ||
    journey === undefined
  )
    return { errors };

  const lunch: Schedule['almoco'] =
    lunchStart !== undefined && lunchEnd !== undefined ? [lunchStart, lunchEnd] : null;
  const preset = schedules.find(
    (config) =>
      config.flexivel[0] === start &&
      config.flexivel[1] === end &&
      config.almoco?.[0] === lunch?.[0] &&
      config.almoco?.[1] === lunch?.[1] &&
      config.jornada === journey &&
      config.max === credit,
  );
  return {
    config: preset ?? {
      id: 'custom',
      flexivel: [start, end],
      almoco: lunch,
      jornada: journey,
      max: credit,
    },
  };
}
