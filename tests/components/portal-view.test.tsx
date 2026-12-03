import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { requireOptionalNativeModule } from 'expo';
import type { PropsWithChildren } from 'react';
import { BackHandler, Platform } from 'react-native';

import { portalLoginUrl, portalMarksUrl, readMarksScript } from '@/portal/cedserj';
import { PortalView } from '@/portal/portal-view';

jest.mock('@expo/ui', () => ({
  Button: () => null,
  Host: ({ children }: PropsWithChildren) => children,
}));

jest.mock('expo', () => ({
  requireOptionalNativeModule: jest.fn(() => ({})),
}));

const mockInjectJavaScript = jest.fn();
const mockStopLoading = jest.fn();
jest.mock('react-native-webview', () => {
  const { createElement, useImperativeHandle } =
    jest.requireActual<typeof import('react')>('react');
  return {
    WebView: ({ ref, ...props }: { ref?: import('react').Ref<unknown> }) => {
      useImperativeHandle(ref, () => ({
        injectJavaScript: mockInjectJavaScript,
        stopLoading: mockStopLoading,
      }));
      return createElement('WebView', { ...props, testID: 'portal' });
    },
  };
});

test('o botão voltar do Android cancela o login e para de carregar o portal', async () => {
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  const remove = jest.fn();
  const add = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove });
  const onCancel = jest.fn();
  try {
    const { unmount } = await render(
      <PortalView
        requestId={8}
        day="2026-12-03"
        interactive
        concealed={false}
        ink="#000"
        surface="#fff"
        onLogin={jest.fn()}
        onCancel={onCancel}
        onMarks={jest.fn()}
        onFailure={jest.fn()}
      />,
    );
    const handler = add.mock.calls[0][1];
    expect(handler({ type: 'hardwareBackPress', timeStamp: 0 })).toBe(true);
    expect(mockStopLoading).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledWith(8);
    await unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  } finally {
    platform.restore();
    add.mockRestore();
  }
});

test('a consulta silenciosa detecta a tela de login e bloqueia a abertura do formulário', async () => {
  const day = '2026-12-02';
  const onLogin = jest.fn();
  await render(
    <PortalView
      requestId={1}
      day={day}
      interactive={false}
      concealed={false}
      ink="#000"
      surface="#fff"
      onLogin={onLogin}
      onCancel={jest.fn()}
      onMarks={jest.fn()}
      onFailure={jest.fn()}
    />,
  );
  const web = screen.getByTestId('portal', { includeHiddenElements: true });
  let allowed: unknown;
  await act(() => {
    const authorize = web.props.onShouldStartLoadWithRequest as (request: {
      isTopFrame: boolean;
      url: string;
    }) => boolean;
    allowed = authorize({ isTopFrame: true, url: portalLoginUrl(day) });
  });
  expect(allowed).toBe(false);
  expect(onLogin).toHaveBeenCalledWith(1);
  expect(screen.queryByText('Portal do CEDSERJ')).toBeNull();
});

test('o portal não abre em uma instalação sem o módulo nativo de privacidade', async () => {
  jest.mocked(requireOptionalNativeModule).mockReturnValueOnce(null);
  const onFailure = jest.fn();
  await render(
    <PortalView
      requestId={6}
      day="2026-12-02"
      interactive
      concealed={false}
      ink="#000"
      surface="#fff"
      onLogin={jest.fn()}
      onCancel={jest.fn()}
      onMarks={jest.fn()}
      onFailure={onFailure}
    />,
  );
  expect(screen.queryByTestId('portal', { includeHiddenElements: true })).toBeNull();
  expect(onFailure).toHaveBeenCalledTimes(1);
});

test('o login explícito volta à consulta do dia e importa apenas uma resposta validada', async () => {
  const day = '2026-12-02';
  const target = portalMarksUrl(day);
  const onMarks = jest.fn();
  await render(
    <PortalView
      requestId={2}
      day={day}
      interactive
      concealed={false}
      ink="#000"
      surface="#fff"
      onLogin={jest.fn()}
      onCancel={jest.fn()}
      onMarks={onMarks}
      onFailure={jest.fn()}
    />,
  );
  const web = screen.getByTestId('portal', { includeHiddenElements: true });
  expect(web.props.source).toMatchObject({ uri: portalLoginUrl(day) });
  await fireEvent(web, 'load', { nativeEvent: { url: portalLoginUrl(day) } });
  expect(screen.getByText('Portal do CEDSERJ')).toBeOnTheScreen();
  expect(screen.getByTestId('portal')).toBeOnTheScreen();
  await fireEvent(web, 'load', { nativeEvent: { url: 'https://app.cedserj.com.br/Home/Index' } });
  expect(mockInjectJavaScript).toHaveBeenCalledWith(
    expect.stringContaining(`location.replace(${JSON.stringify(target)}); true;`),
  );
  await fireEvent(web, 'load', { nativeEvent: { url: target } });
  expect(screen.getByLabelText('Carregando CEDSERJ')).toBeOnTheScreen();
  expect(onMarks).not.toHaveBeenCalled();
  expect(mockInjectJavaScript).toHaveBeenLastCalledWith(readMarksScript);
  const data = JSON.stringify({ kind: 'marks', day, marks: [['09:00', 'Entrada']] });
  // Only the validated reader response completes the request.
  const hiddenWeb = screen.getByTestId('portal', { includeHiddenElements: true });
  await fireEvent(hiddenWeb, 'message', { nativeEvent: { url: portalLoginUrl(day), data } });
  expect(onMarks).not.toHaveBeenCalled();
  await fireEvent(hiddenWeb, 'message', { nativeEvent: { url: target, data } });
  await fireEvent(hiddenWeb, 'message', { nativeEvent: { url: target, data } });
  expect(onMarks).toHaveBeenCalledTimes(1);
  expect(onMarks).toHaveBeenCalledWith(2, day, [540]);
});

test('um erro HTTP nas marcações não é aceito como consulta concluída após o login', async () => {
  const day = '2026-12-02';
  const url = portalMarksUrl(day);
  const onMarks = jest.fn();
  const onLogin = jest.fn();
  const onFailure = jest.fn();
  await render(
    <PortalView
      requestId={3}
      day={day}
      interactive
      concealed={false}
      ink="#000"
      surface="#fff"
      onLogin={onLogin}
      onCancel={jest.fn()}
      onMarks={onMarks}
      onFailure={onFailure}
    />,
  );
  const web = screen.getByTestId('portal', { includeHiddenElements: true });
  await fireEvent(web, 'httpError', { nativeEvent: { url, statusCode: 401 } });
  await fireEvent(web, 'load', { nativeEvent: { url } });
  await fireEvent(web, 'message', { nativeEvent: { url, data: '{"kind":"login"}' } });
  expect(onMarks).not.toHaveBeenCalled();
  expect(onLogin).not.toHaveBeenCalled();
  expect(onFailure).toHaveBeenCalledTimes(1);
  expect(onFailure).toHaveBeenCalledWith(
    3,
    new Error('O CEDSERJ recusou a sessão. Tente autenticar novamente.'),
  );
});

test('a consulta silenciosa trata formulário devolvido pela própria URL de marcações como login', async () => {
  const day = '2026-12-02';
  const url = portalMarksUrl(day);
  const onLogin = jest.fn();
  const onFailure = jest.fn();
  await render(
    <PortalView
      requestId={4}
      day={day}
      interactive={false}
      concealed={false}
      ink="#000"
      surface="#fff"
      onLogin={onLogin}
      onCancel={jest.fn()}
      onMarks={jest.fn()}
      onFailure={onFailure}
    />,
  );
  const web = screen.getByTestId('portal', { includeHiddenElements: true });
  const data = '{"kind":"login"}';
  await fireEvent(web, 'load', { nativeEvent: { url } });
  await fireEvent(web, 'message', {
    nativeEvent: { url: 'https://other.example/Marcacoes', data },
  });
  expect(onLogin).not.toHaveBeenCalled();
  await fireEvent(web, 'message', { nativeEvent: { url, data } });
  expect(onLogin).toHaveBeenCalledWith(4);
  expect(onFailure).not.toHaveBeenCalled();
});

test.each(['origem inesperada', 'download', 'resposta inválida'])(
  'encerra a consulta em caso de %s e descarta eventos posteriores',
  async (failure) => {
    const day = '2026-12-03';
    const url = portalMarksUrl(day);
    const onFailure = jest.fn();
    const onMarks = jest.fn();
    await render(
      <PortalView
        requestId={9}
        day={day}
        interactive={false}
        concealed={false}
        ink="#000"
        surface="#fff"
        onLogin={jest.fn()}
        onCancel={jest.fn()}
        onMarks={onMarks}
        onFailure={onFailure}
      />,
    );
    const web = screen.getByTestId('portal', { includeHiddenElements: true });
    if (failure === 'origem inesperada') {
      await fireEvent(web, 'loadStart', { nativeEvent: { url: 'https://example.invalid/' } });
    } else if (failure === 'download') {
      await fireEvent(web, 'fileDownload');
    } else {
      await fireEvent(web, 'load', { nativeEvent: { url } });
      await fireEvent(web, 'message', { nativeEvent: { url, data: 'não é JSON' } });
    }
    expect(onFailure).toHaveBeenCalledTimes(1);
    await fireEvent(web, 'load', { nativeEvent: { url } });
    await fireEvent(web, 'message', {
      nativeEvent: { url, data: JSON.stringify({ kind: 'marks', day, marks: [] }) },
    });
    expect(onMarks).not.toHaveBeenCalled();
  },
);

test('no Android, só importa mensagens com o endereço da página carregada', async () => {
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  try {
    const day = '2026-12-02';
    const url = portalMarksUrl(day);
    const onMarks = jest.fn();
    await render(
      <PortalView
        requestId={5}
        day={day}
        interactive={false}
        concealed={false}
        ink="#000"
        surface="#fff"
        onLogin={jest.fn()}
        onCancel={jest.fn()}
        onMarks={onMarks}
        onFailure={jest.fn()}
      />,
    );
    const web = screen.getByTestId('portal', { includeHiddenElements: true });
    const data = JSON.stringify({ kind: 'marks', day, marks: [['09:00', 'Entrada']] });
    await fireEvent(web, 'load', { nativeEvent: { url } });
    await fireEvent(web, 'message', { nativeEvent: { url: new URL(url).origin, data } });
    await fireEvent(web, 'message', { nativeEvent: { url: 'https://other.example', data } });
    await fireEvent(web, 'message', {
      nativeEvent: { url: portalMarksUrl('2026-12-01'), data },
    });
    expect(onMarks).not.toHaveBeenCalled();
    await fireEvent(web, 'message', { nativeEvent: { url, data } });
    expect(onMarks).toHaveBeenCalledWith(5, day, [540]);
  } finally {
    platform.restore();
  }
});
