import { expect, jest, test } from '@jest/globals';

import { portalMarksUrl } from '../../src/portal/cedserj';
import { reloadWebMarks } from '../../src/portal/reload-web';

test('pede login sem seguir o redirecionamento devolvido à consulta web', async () => {
  const day = '2026-12-03';
  const body = jest.fn();
  const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue({
    type: 'opaqueredirect',
    text: body,
  } as unknown as Response);
  try {
    const { signal } = new AbortController();
    await expect(reloadWebMarks(day, signal)).resolves.toBe('login');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith(portalMarksUrl(day), {
      credentials: 'include',
      redirect: 'manual',
      cache: 'no-store',
      signal,
    });
    expect(body).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});

test.each([
  ['origem inesperada', 'https://example.invalid/Marcacoes', 'text/html'],
  ['tipo de conteúdo inválido', portalMarksUrl('2026-12-03'), 'text/html-other'],
])('rejeita %s sem ler o corpo', async (_, url, type) => {
  const cancel = jest.fn<() => void>();
  const body = new ReadableStream({ cancel });
  const getReader = jest.spyOn(body, 'getReader');
  const response = new Response(body, { headers: { 'Content-Type': type } });
  Object.defineProperty(response, 'url', { value: url });
  const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);
  try {
    await expect(reloadWebMarks('2026-12-03', new AbortController().signal)).rejects.toThrow();
    expect(getReader).not.toHaveBeenCalled();
  } finally {
    fetch.mockRestore();
  }
});

test('cancela a leitura de uma página acima do limite de tamanho', async () => {
  const cancel = jest.fn<() => void>();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new Uint8Array(256 * 1024));
      controller.enqueue(new Uint8Array(256 * 1024 + 1));
    },
    cancel,
  });
  const response = new Response(body, { headers: { 'Content-Type': 'Text/HTML; charset=utf-8' } });
  Object.defineProperty(response, 'url', { value: portalMarksUrl('2026-12-03') });
  const fetch = jest.spyOn(globalThis, 'fetch').mockResolvedValue(response);
  try {
    await expect(reloadWebMarks('2026-12-03', new AbortController().signal)).rejects.toThrow();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(body.locked).toBe(false);
  } finally {
    fetch.mockRestore();
  }
});
