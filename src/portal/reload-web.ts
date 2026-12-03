import {
  decodeMarksMessage,
  marksPath,
  portalMarksUrl,
  portalPath,
  PortalRequestError,
  unreadMarks,
} from './cedserj';
import { localMarksPath, localReaderFlag, readMarksPage } from './read-marks-page.cjs';

const maxHtmlBytes = 512 * 1024;

function contentType(response: Response) {
  return response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
}

async function readText(response: Response, maxBytes: number) {
  const body = response.body;
  if (!body) throw new Error(unreadMarks);
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parts: string[] = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return parts.join('') + decoder.decode();
      bytes += value.byteLength;
      if (bytes > maxBytes) {
        await reader.cancel();
        throw new Error(unreadMarks);
      }
      parts.push(decoder.decode(value, { stream: true }));
    }
  } finally {
    reader.releaseLock();
  }
}

export async function reloadWebMarks(
  day: string,
  signal: AbortSignal,
): Promise<number[] | 'login'> {
  if (typeof window !== 'undefined' && __DEV__ && Object.hasOwn(window, localReaderFlag)) {
    const response = await fetch(`${localMarksPath}?day=${encodeURIComponent(day)}`, {
      redirect: 'error',
      cache: 'no-store',
      signal,
    });
    if (response.status === 401) return 'login';
    if (!response.ok || contentType(response) !== 'application/json') throw new Error(unreadMarks);
    return decodeMarksMessage(portalMarksUrl(day), await readText(response, 8192), day);
  }
  let response: Response;
  try {
    response = await fetch(portalMarksUrl(day), {
      credentials: 'include',
      redirect: 'manual',
      cache: 'no-store',
      signal,
    });
  } catch {
    throw new PortalRequestError(
      'O navegador não conseguiu consultar o CEDSERJ. A leitura depende da conexão e das permissões do portal para esta aba.',
    );
  }
  // Fetch exposes a redirect without exposing its destination or sending a request there.
  if (response.type === 'opaqueredirect') return 'login';
  const path = portalPath(response.url);
  if (response.status === 401 && path === marksPath) return 'login';
  if (!response.ok || path !== marksPath || contentType(response) !== 'text/html') {
    throw new Error(unreadMarks);
  }

  return readWebMarks(await readText(response, maxHtmlBytes), response.url, day);
}

export function readWebMarks(html: string, url: string, day: string): number[] | 'login' {
  // A template's contents are inert. Do not insert the remote page into the DOM.
  const template = document.createElement('template');
  template.innerHTML = html;
  const result = readMarksPage(template.content);
  return result.kind === 'login' && portalPath(url) === marksPath
    ? 'login'
    : decodeMarksMessage(url, JSON.stringify(result), day);
}
