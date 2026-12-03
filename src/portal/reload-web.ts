import {
  decodeMarksMessage,
  loginPath,
  marksPath,
  portalMarksUrl,
  portalPath,
  PortalRequestError,
  unreadMarks,
} from './cedserj';
import { localMarksPath, localReaderFlag, readMarksPage } from './read-marks-page.cjs';

export async function reloadWebMarks(
  day: string,
  signal: AbortSignal,
): Promise<number[] | 'login'> {
  if (__DEV__ && typeof window !== 'undefined' && Object.hasOwn(window, localReaderFlag)) {
    const response = await fetch(`${localMarksPath}?day=${encodeURIComponent(day)}`, {
      redirect: 'error',
      cache: 'no-store',
      signal,
    });
    if (response.status === 401) return 'login';
    if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json'))
      throw new Error(unreadMarks);
    return decodeMarksMessage(portalMarksUrl(day), await response.text(), day);
  }
  let response: Response;
  try {
    response = await fetch(portalMarksUrl(day), {
      credentials: 'include',
      redirect: 'follow',
      cache: 'no-store',
      signal,
    });
  } catch {
    throw new PortalRequestError(
      'O navegador não conseguiu consultar o CEDSERJ. A leitura depende da conexão e das permissões do portal para esta aba.',
    );
  }
  const path = portalPath(response.url);
  if (path === loginPath || (response.status === 401 && path === marksPath)) return 'login';
  if (
    !response.ok ||
    path !== marksPath ||
    !response.headers.get('content-type')?.toLowerCase().startsWith('text/html')
  ) {
    throw new Error(unreadMarks);
  }

  return readWebMarks(await response.text(), response.url, day);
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
