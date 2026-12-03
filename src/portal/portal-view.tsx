import { Button, Host } from '@expo/ui';
import { requireOptionalNativeModule } from 'expo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import {
  allowPortalNavigation,
  decodeMarksMessage,
  loginPath,
  marksPath,
  portalLoginUrl,
  portalMarksUrl,
  portalPath,
  PortalRequestError,
  PortalSequenceError,
  readMarksScript,
} from './cedserj';
import type { PortalViewProps } from './portal-view.types';

export function PortalView({
  requestId,
  day,
  interactive,
  concealed,
  ink,
  surface,
  onMarks,
  onFailure,
  onLogin,
  onCancel,
}: PortalViewProps) {
  const nativePrivacyAvailable = requireOptionalNativeModule('PowerCatracaStorage') !== null;
  const web = useRef<WebView<unknown>>(null);
  const finished = useRef(false);
  const attemptedRedirect = useRef(false);
  const loadedDocument = useRef<string | null>(null);
  const [phase, setPhase] = useState<'loading' | 'login' | 'reading'>('loading');
  const target = portalMarksUrl(day);
  const visible = interactive && !concealed;
  const formVisible = visible && phase === 'login';
  const fail = useCallback(
    (message: string) => {
      if (finished.current) return;
      finished.current = true;
      loadedDocument.current = null;
      onFailure(requestId, new PortalRequestError(message));
    },
    [onFailure, requestId],
  );
  const cancel = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    web.current?.stopLoading();
    onCancel(requestId);
  }, [onCancel, requestId]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !visible || !nativePrivacyAvailable) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      cancel();
      return true;
    });
    return () => {
      back.remove();
    };
  }, [cancel, nativePrivacyAvailable, visible]);

  function requireLogin() {
    if (finished.current) return;
    loadedDocument.current = null;
    if (interactive) {
      attemptedRedirect.current = false;
      setPhase('login');
    } else {
      finished.current = true;
    }
    onLogin(requestId);
  }

  useEffect(() => {
    if (!nativePrivacyAvailable) {
      fail('Atualize o app instalado para acessar o CEDSERJ com os controles de privacidade.');
      return;
    }
    if (phase === 'login') return;
    const timer = setTimeout(() => {
      fail('O CEDSERJ demorou para responder. Tente novamente.');
    }, 30000);
    return () => {
      clearTimeout(timer);
    };
  }, [phase, fail, nativePrivacyAvailable]);

  if (!nativePrivacyAvailable) return null;
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: surface,
          opacity: visible ? 1 : 0,
          pointerEvents: visible ? 'auto' : 'none',
        },
      ]}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      accessibilityViewIsModal={visible}>
      {visible ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            paddingHorizontal: 16,
          }}>
          <Text style={{ color: ink, flexShrink: 1 }}>Portal do CEDSERJ</Text>
          <Host matchContents>
            <Button label="Fechar" variant="text" onPress={cancel} />
          </Host>
        </View>
      ) : null}
      {visible && phase !== 'login' ? (
        <ActivityIndicator accessibilityLabel="Carregando CEDSERJ" />
      ) : null}
      <WebView
        ref={web}
        containerStyle={{
          opacity: formVisible ? 1 : 0,
          pointerEvents: formVisible ? 'auto' : 'none',
        }}
        accessibilityElementsHidden={!formVisible}
        importantForAccessibility={formVisible ? 'auto' : 'no-hide-descendants'}
        source={{
          uri: interactive ? portalLoginUrl(day) : target,
          headers: { 'Cache-Control': 'no-cache, no-store' },
        }}
        originWhitelist={['*']}
        cacheMode="LOAD_NO_CACHE"
        limitsNavigationsToAppBoundDomains
        sharedCookiesEnabled={false}
        thirdPartyCookiesEnabled={false}
        domStorageEnabled={false}
        saveFormDataDisabled
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        javaScriptCanOpenWindowsAutomatically={false}
        mediaCapturePermissionGrantType="deny"
        webviewDebuggingEnabled={false}
        onShouldStartLoadWithRequest={(request) => {
          if (finished.current) return false;
          if (Platform.OS === 'ios' && !request.isTopFrame) return false;
          if (portalPath(request.url) === loginPath && !interactive) {
            requireLogin();
            return false;
          }
          if (allowPortalNavigation(request.url)) return true;
          fail('O CEDSERJ tentou abrir uma página fora do fluxo de autenticação.');
          return false;
        }}
        onFileDownload={() => {
          fail('O CEDSERJ tentou baixar um arquivo durante a consulta.');
        }}
        onOpenWindow={() => {
          fail('O CEDSERJ tentou abrir outra janela durante a consulta.');
        }}
        onLoadStart={({ nativeEvent }) => {
          if (finished.current) return;
          loadedDocument.current = null;
          if (!allowPortalNavigation(nativeEvent.url)) {
            web.current?.stopLoading();
            fail('O CEDSERJ tentou abrir uma página fora do fluxo de autenticação.');
            return;
          }
          setPhase('loading');
        }}
        onLoad={({ nativeEvent }) => {
          if (finished.current) return;
          const path = portalPath(nativeEvent.url);
          if (path === marksPath) {
            setPhase('reading');
            loadedDocument.current = nativeEvent.url;
            web.current?.injectJavaScript(readMarksScript);
          } else if (path === loginPath) {
            requireLogin();
          } else if (path === '/' || path === '/Home' || path === '/Home/Index') {
            if (attemptedRedirect.current) {
              fail('O CEDSERJ voltou à página inicial sem carregar as marcações do dia.');
              return;
            }
            attemptedRedirect.current = true;
            web.current?.injectJavaScript(
              `if (window.top === window && location.href === new URL(${JSON.stringify(nativeEvent.url)}).href) ` +
                `location.replace(${JSON.stringify(target)}); true;`,
            );
          } else {
            fail('O CEDSERJ abriu uma página fora do fluxo de autenticação.');
          }
        }}
        onError={() => {
          fail('Não foi possível carregar a página do CEDSERJ. Tente novamente.');
        }}
        onHttpError={({ nativeEvent }) => {
          const path = portalPath(nativeEvent.url);
          if (path === marksPath && nativeEvent.statusCode === 401) {
            if (interactive) fail('O CEDSERJ recusou a sessão. Tente autenticar novamente.');
            else requireLogin();
          } else if (allowPortalNavigation(nativeEvent.url)) {
            fail(`O CEDSERJ respondeu com erro HTTP ${String(nativeEvent.statusCode)}.`);
          }
        }}
        onContentProcessDidTerminate={() => {
          fail('A tela do CEDSERJ foi interrompida. Tente novamente.');
        }}
        onRenderProcessGone={() => {
          fail('A tela do CEDSERJ foi interrompida. Tente novamente.');
        }}
        onMessage={({ nativeEvent }) => {
          const documentUrl = loadedDocument.current;
          if (finished.current || !documentUrl || nativeEvent.url !== documentUrl) return;
          loadedDocument.current = null;
          if (nativeEvent.data === '{"kind":"login"}') {
            if (interactive) fail('O CEDSERJ solicitou autenticação novamente.');
            else requireLogin();
            return;
          }
          let marks: number[];
          try {
            marks = decodeMarksMessage(documentUrl, nativeEvent.data, day);
          } catch (issue) {
            if (issue instanceof PortalSequenceError) {
              finished.current = true;
              onFailure(requestId, issue);
            } else {
              fail('O CEDSERJ não retornou marcações válidas para o dia consultado.');
            }
            return;
          }
          finished.current = true;
          onMarks(requestId, day, marks);
        }}
      />
    </View>
  );
}
