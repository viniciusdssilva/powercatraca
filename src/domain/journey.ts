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
  return `${String(Math.floor(Math.abs(minute) / 60)).padStart(2, '0')}:${String(Math.abs(minute) % 60).padStart(2, '0')}`;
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
    const match = /^(\()?([01]\d|2[0-3]):([0-5]\d)(\))?$/.exec(token);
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
export function summarize(marks: readonly number[], config: Schedule, now: number) {
  if (!marks.length) return null;
  const motor = catraca(marks, config);
  const current = motor.dentro
    ? motor.credito(Math.max(now, Math.abs(motor.ultimaMarcacao)))
    : motor.credito();
  const targets: [string, number][] = [
    ['Mínimo', config.jornada / 2 - Math.min(15, motor.duracaoAlmoco)],
    ['Jornada 6h00', 360],
    ['Início do zero', config.jornada - 15],
    ['Jornada completa', config.jornada],
    ['Crédito máximo', config.jornada + config.max],
  ];
  return {
    current,
    open: motor.dentro,
    projections: motor.dentro
      ? targets.map(([label, duration]) => ({ label, time: motor.saidaPara(duration) }))
      : [],
    series: Array.from({ length: config.flexivel[1] - config.flexivel[0] + 1 }, (_, i) => {
      const minute = config.flexivel[0] + i;
      const preceding = marks.filter((mark) => Math.abs(mark) <= minute);
      const atTime = preceding.length ? catraca(preceding, config) : null;
      return {
        minute,
        value: atTime ? (atTime.dentro ? atTime.credito(minute) : atTime.credito()) : null,
      };
    }),
  };
}
