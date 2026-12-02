import { spawn } from 'node:child_process';
import { createConnection } from 'node:net';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { chromium } from 'playwright';
import portal from '../src/portal/read-marks-page.cjs';

const { portalOrigin, marksPath, loginPath, localMarksPath, localReaderFlag, readMarksPage } =
  portal;
const appOrigin = 'http://localhost:8081';
const evaluateMarks = `location.origin === ${JSON.stringify(portalOrigin)} &&
  location.pathname === ${JSON.stringify(marksPath)}
    ? (${readMarksPage.toString()})(document)
    : null`;

function portIsOpen() {
  return new Promise((resolve) => {
    const socket = createConnection({ host: 'localhost', port: 8081 });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', (error) => resolve(error.code !== 'ECONNREFUSED'));
    socket.setTimeout(1000, () => {
      socket.destroy();
      resolve(true);
    });
  });
}

async function waitForExpo(child) {
  for (let attempt = 0; attempt < 60 && child.exitCode === null; attempt += 1) {
    try {
      const status = await fetch(`${appOrigin}/status`, { signal: AbortSignal.timeout(500) });
      if (status.ok && (await status.text()).trim() === 'packager-status:running') return;
    } catch {
      // Metro may still be starting.
    }
    await delay(500);
  }
  throw new Error('O servidor Expo não abriu na porta 8081.');
}

function today() {
  const date = new Date();
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

async function start() {
  if (!(process.platform === 'win32' && process.env.LOCALAPPDATA))
    throw new Error('O leitor local está configurado para o Edge no Windows.');
  if (await portIsOpen())
    throw new Error(
      'A porta 8081 está em uso. Encerre o Expo anterior e rode o comando novamente.',
    );

  const profile = join(process.env.LOCALAPPDATA, 'PowerCatraca', 'cedserj-playwright');
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: 'msedge',
      headless: false,
      chromiumSandbox: true,
      serviceWorkers: 'block',
      acceptDownloads: false,
    });
  } catch {
    throw new Error(
      'Não foi possível abrir o perfil do Edge. Feche a janela anterior do Playwright.',
    );
  }

  const metro = spawn(
    process.execPath,
    ['node_modules/expo/bin/cli', 'start', '--web', '--localhost', '--port', '8081'],
    {
      env: { ...process.env, BROWSER: 'none' },
      stdio: ['ignore', 'inherit', 'inherit'],
    },
  );
  let stopping;
  const stop = () => {
    metro.kill();
    stopping ??= context.close().catch(() => undefined);
    return stopping;
  };
  process.once('SIGINT', () => {
    void stop();
  });
  process.once('SIGTERM', () => {
    void stop();
  });
  context.once('close', () => metro.kill());
  metro.once('exit', () => {
    void stop();
  });

  try {
    const appPage =
      context.pages().find((page) => page.url() === 'about:blank') ?? (await context.newPage());
    await appPage.addInitScript(
      ({ origin, flag }) => {
        if (window.top === window && location.origin === origin)
          Object.defineProperty(window, flag, { value: true });
      },
      { origin: appOrigin, flag: localReaderFlag },
    );
    let portalPage;
    let pending;

    async function read(day) {
      if (!portalPage || portalPage.isClosed()) {
        portalPage = await context.newPage();
        await appPage.bringToFront();
      }
      const target = new URL(marksPath, portalOrigin);
      target.searchParams.set('datadodia', day);
      await portalPage.goto(target.href, { waitUntil: 'domcontentloaded', timeout: 7500 });
      const pageUrl = new URL(portalPage.url());
      if (pageUrl.origin !== portalOrigin) return { status: 502 };
      if (pageUrl.pathname === loginPath) {
        await portalPage.bringToFront();
        return { status: 401 };
      }
      if (pageUrl.pathname !== marksPath) return { status: 502 };
      const payload = await portalPage.evaluate(evaluateMarks);
      return payload?.day === day ? { status: 200, json: payload } : { status: 502 };
    }

    await appPage.route(
      (url) => url.origin === appOrigin && url.pathname === localMarksPath,
      async (route) => {
        const request = route.request();
        const day = new URL(request.url()).searchParams.get('day');
        const headers = { 'cache-control': 'no-store' };
        if (
          request.method() !== 'GET' ||
          request.resourceType() !== 'fetch' ||
          request.frame() !== appPage.mainFrame() ||
          new URL(request.frame().url()).origin !== appOrigin ||
          day !== today()
        ) {
          await route.fulfill({ status: 403, headers });
          return;
        }
        pending ??= read(day)
          .catch(() => ({ status: 502 }))
          .finally(() => {
            pending = undefined;
          });
        const response = await pending;
        await route.fulfill({ ...response, headers });
      },
    );
    appPage.once('close', () => {
      void stop();
    });
    await waitForExpo(metro);
    await appPage.goto(appOrigin, { waitUntil: 'domcontentloaded' });
  } catch (error) {
    await stop();
    throw error;
  }
}

start().catch((error) => {
  console.error(error instanceof Error ? error.message : 'O leitor local não iniciou.');
  process.exitCode = 1;
});
