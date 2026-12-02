import { catraca, type Schedule } from './motor';

export const schedules: Schedule[] = [
  { id: '0107', flexivel: [540, 1200], almoco: [660, 960], jornada: 420, max: 120 },
  { id: '0117', flexivel: [600, 1260], almoco: [720, 1020], jornada: 420, max: 120 },
  { id: '0092', flexivel: [480, 1140], almoco: [600, 900], jornada: 420, max: 120 },
  { id: '0127', flexivel: [660, 1320], almoco: [780, 1080], jornada: 420, max: 120 },
  { id: '0087', flexivel: [420, 1080], almoco: [600, 900], jornada: 420, max: 120 },
];

export function clock(minute: number | null): string {
  if (minute === null) return '—';
  const wholeMinutes = Math.abs(Math.round(minute));
  return `${String(Math.floor(wholeMinutes / 60)).padStart(2, '0')}:${String(wholeMinutes % 60).padStart(2, '0')}`;
}
export function balance(value: number | null): string {
  return value === null ? 'Ausência' : `${value < 0 ? '−' : value > 0 ? '+' : ''}${clock(value)}`;
}
export function parseMarks(text: string): number[] {
  if (!text.trim()) return [];
  if (text.length > 4096) throw new Error('Texto de marcações muito longo.');
  let service = false;
  let last = -1;
  const result: number[] = [];
  for (const [index, token] of text.trim().split(/\s+/).entries()) {
    const match = /^(\()?([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?(\))?$/.exec(token);
    if (!match) throw new Error('Use horários HH:MM separados por espaços.');
    const starts = Boolean(match[1]);
    const ends = Boolean(match[4]);
    const minute = Number(match[2]) * 60 + Number(match[3]);
    if (minute < last)
      throw new Error('Use ordem crescente. Jornadas noturnas não são suportadas.');
    if (starts && (service || index % 2 === 0 || ends || minute === 0))
      throw new Error('Saída a Serviço deve começar em uma saída e terminar no retorno.');
    if (service !== ends) throw new Error('Feche o par de Saída a Serviço no retorno seguinte.');
    service = starts;
    last = minute;
    result.push(starts ? -minute : minute);
  }
  if (service) throw new Error('Falta o retorno da Saída a Serviço.');
  return result;
}

export function formatMarks(marks: readonly number[]): string {
  return marks
    .map((mark, index) => {
      if (mark < 0) return `(${clock(mark)}`;
      if (marks[index - 1] < 0) return `${clock(mark)})`;
      return clock(mark);
    })
    .join(' ');
}

export function canToggleServiceExit(marks: readonly number[], index: number): boolean {
  return index >= 0 && index % 2 === 1 && index + 1 < marks.length && marks[index] !== 0;
}

export function toggleServiceExit(marks: readonly number[], index: number): readonly number[] {
  if (!canToggleServiceExit(marks, index)) return marks;
  return marks.map((mark, i) => (i === index ? -mark : mark));
}

export function restoreServiceExits(
  incoming: readonly number[],
  previous: readonly number[],
): number[] {
  const restored = [...incoming];
  for (const [index, mark] of previous.entries()) {
    if (mark >= 0) continue;
    const next = restored.findIndex(
      (time, i) => i % 2 === 1 && time === -mark && restored[i + 1] === previous[index + 1],
    );
    if (next >= 0) restored[next] = mark;
  }
  return restored;
}

export function duplicateMarkWarnings(marks: readonly number[]): string[] {
  return marks.flatMap((mark, index) =>
    index > 0 && Math.abs(mark) === Math.abs(marks[index - 1])
      ? [`As marcações ${String(index)} e ${String(index + 1)} estão duplicadas (${clock(mark)}).`]
      : [],
  );
}

export function summarize(marks: readonly number[], config: Schedule, now: number) {
  if (!marks.length) return null;
  const motor = catraca(marks, config);
  const projectedBalance = (time: number | null) =>
    time !== null && time > motor.ultimaMarcacao ? motor.credito(time) : null;
  const current = motor.dentro ? projectedBalance(now) : motor.credito();
  const targets: [string, number][] = [
    ['Mínimo', config.jornada / 2 - Math.min(15, motor.duracaoAlmoco)],
    ['Jornada 6h00', 360],
    ['Início do zero', config.jornada - 15],
    ['Jornada Completa', config.jornada],
  ];
  const projections = motor.dentro
    ? [
        ...targets.map(([label, duration]) => ({ label, time: motor.saidaPara(duration) })),
        {
          label: 'Crédito máximo',
          time: motor.saidaPara(config.jornada + config.max) ?? config.flexivel[1],
        },
        { label: 'Fim da faixa', time: config.flexivel[1] },
      ].map((projection) => ({ ...projection, balance: projectedBalance(projection.time) }))
    : [];
  return {
    current,
    open: motor.dentro,
    projections,
  };
}
