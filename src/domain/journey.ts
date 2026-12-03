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

function startOfZeroDuration(config: Schedule) {
  return config.jornada - 15;
}

const sixHourLabel = 'Jornada 6h00';
const fullJourneyLabel = 'Jornada Completa';

export function summarize(marks: readonly number[], config: Schedule, now: number) {
  if (!marks.length) return null;
  const motor = catraca(marks, config);
  const projectedBalance = (time: number | null) =>
    time !== null && time > motor.ultimaMarcacao ? motor.credito(time) : null;
  const current = motor.dentro ? projectedBalance(now) : motor.credito();
  const targets: [string, number][] = [
    ['Mínimo', config.jornada / 2 - Math.min(15, motor.duracaoAlmoco)],
    [sixHourLabel, 360],
    ['Início do zero', startOfZeroDuration(config)],
    [fullJourneyLabel, config.jornada],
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

export function journeyStatus({
  summary,
  config,
  marks,
  now,
  invalidMarks,
}: {
  summary: ReturnType<typeof summarize>;
  config: Schedule | undefined;
  marks: readonly number[];
  now: number;
  invalidMarks: boolean;
}) {
  if (invalidMarks) return { emoji: '😵‍💫', label: 'Marcações incorretas' };
  if (!summary || !config) return { emoji: '🤷', label: 'Sem marcações' };

  const { open, current, projections } = summary;
  if ((open && now > config.flexivel[1]) || (current !== null && current > 120)) {
    return { emoji: '🫩', label: 'Fim flexível ultrapassado ou saldo acima de duas horas' };
  }

  const sixHourTime = projections.find(({ label }) => label === sixHourLabel)?.time;
  if (sixHourTime != null && now >= sixHourTime - 5 && now < sixHourTime) {
    return { emoji: '🤯', label: 'Até cinco minutos para a jornada de seis horas' };
  }
  if (current === null) return { emoji: '😔', label: 'Ausência no momento' };
  if (current < -60) return { emoji: '🫪', label: 'Saldo negativo acima de uma hora' };
  if (current < 0) return { emoji: '🫣', label: 'Saldo negativo de até uma hora' };
  if (current > 60) return { emoji: '🤩', label: 'Saldo positivo de até duas horas' };
  if (current > 0) return { emoji: '😎', label: 'Saldo positivo de até uma hora' };

  // A jornada encerrada usa a última saída, como o saldo mostrado no cabeçalho.
  const fullJourney = open
    ? projections.find(({ label }) => label === fullJourneyLabel)?.time
    : catraca(marks.slice(0, -1), config).saidaPara(config.jornada);
  const reference = open ? now : marks[marks.length - 1];
  if (fullJourney != null && reference >= fullJourney) {
    return { emoji: '🏃‍➡️', label: 'Jornada completa' };
  }
  if (fullJourney == null && config.max === 0) {
    // A jornada pode já ter sido atingida antes de uma nova entrada. O teto
    // zero esconde o excedente, e nesse caso o MOTOR não retorna nova projeção.
    const motor = catraca(marks, { ...config, max: 1 });
    if (motor.credito(open ? now : undefined) === 1) {
      return { emoji: '🏃‍➡️', label: 'Jornada completa' };
    }
  }
  return { emoji: '🫡', label: 'Na faixa de início do zero' };
}

export function projectPreferredExit(
  marks: readonly number[],
  config: Schedule,
  preferredMinute: number | null,
) {
  if (!marks.length) return null;
  // For a finished day, project a different final exit using the preceding marks.
  const motor = catraca(marks.length % 2 === 0 ? marks.slice(0, -1) : marks, config);
  const time =
    preferredMinute ?? catraca([config.flexivel[0]], config).saidaPara(startOfZeroDuration(config));
  const balance =
    time !== null &&
    time > motor.ultimaMarcacao &&
    time >= config.flexivel[0] &&
    time <= config.flexivel[1]
      ? motor.credito(time)
      : null;
  return { time, balance };
}
