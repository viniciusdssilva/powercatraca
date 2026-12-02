import { parseMarks } from '../domain/journey';
import { loginPath, marksPath, portalOrigin, readMarksPage } from './read-marks-page.cjs';

export { loginPath, portalOrigin };
export const unreadMarks = 'Erro ao obter as marcações';

export class PortalSequenceError extends Error {
  constructor(records: string) {
    super(
      'Confira as entradas e saídas do CEDSERJ. Ajuste os horários no campo de edição e clique em Aplicar.\n' +
        records,
    );
  }
}

export function localDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${String(date.getFullYear())}-${month}-${day}`;
}

export function portalMarksUrl(day: string): string {
  return `${portalOrigin}${marksPath}?datadodia=${encodeURIComponent(day)}`;
}

export function portalPath(url: string): string | null {
  // Accept only the canonical HTTPS origin and a literal path. URL implementations
  // differ between the native runtime and the browser.
  const match =
    /^https:\/\/app\.cedserj\.com\.br(\/[^?#\s\\]*)?(?:\?[^#\s\\]*)?(?:#[^\s\\]*)?$/.exec(url);
  if (match?.[0] !== url) return null;
  return match[1] || '/';
}

export function allowPortalNavigation(url: string): boolean {
  const path = portalPath(url);
  return (
    path === marksPath ||
    path === loginPath ||
    path === '/' ||
    path === '/Home' ||
    path === '/Home/Index'
  );
}

// Fixed script, executed in the portal's main document. Only the date, time and
// direction of permitted accesses cross the WebView bridge.
export const readMarksScript = String.raw`
(() => {
  if (window.top !== window || location.origin !== '${portalOrigin}' || location.pathname !== '${marksPath}') return;
  const result = (${readMarksPage.toString()})(document);
  window.ReactNativeWebView.postMessage(JSON.stringify(result));
})(); true;
`;

export function decodeMarksMessage(url: string, data: unknown, expectedDay: string): number[] {
  if (portalPath(url) !== marksPath || typeof data !== 'string' || data.length > 8192)
    throw new Error(unreadMarks);
  let message: unknown;
  try {
    message = JSON.parse(data);
  } catch {
    throw new Error(unreadMarks);
  }
  if (
    typeof message !== 'object' ||
    message === null ||
    !('kind' in message) ||
    message.kind !== 'marks' ||
    !('day' in message) ||
    message.day !== expectedDay ||
    !('marks' in message) ||
    !Array.isArray(message.marks) ||
    message.marks.length > 128
  ) {
    throw new Error(unreadMarks);
  }
  const entries: unknown[] = message.marks;
  let previousTime = '';
  const records = entries.map((entry) => {
    if (!Array.isArray(entry) || entry.length !== 2) throw new Error(unreadMarks);
    const fields: unknown[] = entry;
    const [time, direction] = fields;
    if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time))
      throw new Error(unreadMarks);
    if (direction !== 'Entrada' && direction !== 'Saída') throw new Error(unreadMarks);
    const orderedTime = time.length === 5 ? `${time}:00` : time;
    if (orderedTime < previousTime) throw new Error(unreadMarks);
    previousTime = orderedTime;
    return { time, direction };
  });
  // Jornada has minute precision. Keep opposite directions even in the same minute.
  const distinct = records.filter(({ time, direction }, index) => {
    if (index === 0) return true;
    const previous = records[index - 1];
    return previous.direction !== direction || previous.time.slice(0, 5) !== time.slice(0, 5);
  });
  if (
    distinct.some(({ direction }, index) => direction !== (index % 2 === 0 ? 'Entrada' : 'Saída'))
  )
    throw new PortalSequenceError(
      records.map(({ time, direction }) => `${time} ${direction}`).join(' · '),
    );
  return parseMarks(distinct.map(({ time }) => time).join(' '));
}
