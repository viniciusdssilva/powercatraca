import { decodeMarksMessage, portalMarksUrl, portalPath, unreadMarks } from './cedserj';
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
  const response = await fetch(portalMarksUrl(day), {
    credentials: 'include',
    redirect: 'error',
    cache: 'no-store',
    signal,
  });
  if (response.status === 401 && portalPath(response.url) === '/Marcacoes') return 'login';
  if (
    !response.ok ||
    portalPath(response.url) !== '/Marcacoes' ||
    !response.headers.get('content-type')?.toLowerCase().startsWith('text/html')
  ) {
    throw new Error(unreadMarks);
  }

  return readWebMarks(await response.text(), response.url, day);
}

export function readWebMarks(html: string, url: string, day: string): number[] {
  // A template's contents are inert. Do not insert the remote page into the DOM.
  const template = document.createElement('template');
  template.innerHTML = html;
  return decodeMarksMessage(url, JSON.stringify(readMarksPage(template.content)), day);
}
