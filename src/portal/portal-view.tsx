import { Button, Host } from '@expo/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import {
  allowPortalNavigation,
  decodeMarksMessage,
  loginPath,
  portalMarksUrl,
  portalOrigin,
  portalPath,
  readMarksScript,
} from './cedserj';
import type { PortalViewProps } from './portal-view.types';

export function PortalView({
  requestId,
  day,
  concealed,
  ink,
  surface,
  onMarks,
  onFailure,
  onLogin,
}: PortalViewProps) {
  const web = useRef<WebView<unknown>>(null);
  const attemptedRedirect = useRef(false);
  const loadedDocument = useRef<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const target = portalMarksUrl(day);
  const visible = showLogin && !concealed;
  const fail = useCallback(() => {
    onFailure(requestId);
  }, [onFailure, requestId]);

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(fail, 30000);
    return () => {
      clearTimeout(timer);
    };
  }, [loading, fail]);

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
            <Button
              label="Fechar"
              variant="text"
              onPress={() => {
                web.current?.stopLoading();
                fail();
              }}
            />
          </Host>
        </View>
      ) : null}
      {visible && loading ? <ActivityIndicator accessibilityLabel="Carregando CEDSERJ" /> : null}
      <WebView
        ref={web}
        source={{ uri: target, headers: { 'Cache-Control': 'no-cache, no-store' } }}
        originWhitelist={['*']}
        cacheMode="LOAD_NO_CACHE"
        sharedCookiesEnabled={false}
        thirdPartyCookiesEnabled={false}
        domStorageEnabled={false}
        saveFormDataDisabled
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        javaScriptCanOpenWindowsAutomatically={false}
        webviewDebuggingEnabled={false}
        onShouldStartLoadWithRequest={(request) => {
          if (Platform.OS === 'ios' && !request.isTopFrame) return false;
          if (allowPortalNavigation(request.url)) return true;
          fail();
          return false;
        }}
        onFileDownload={fail}
        onOpenWindow={fail}
        onLoadStart={() => {
          loadedDocument.current = null;
          setLoading(true);
        }}
        onLoad={({ nativeEvent }) => {
          const path = portalPath(nativeEvent.url);
          if (path === '/Marcacoes') {
            loadedDocument.current = nativeEvent.url;
            web.current?.injectJavaScript(readMarksScript);
          } else if (path === loginPath) {
            setShowLogin(true);
            onLogin(requestId);
            setLoading(false);
          } else if (path === '/' || path === '/Home' || path === '/Home/Index') {
            if (attemptedRedirect.current) {
              fail();
              return;
            }
            attemptedRedirect.current = true;
            web.current?.injectJavaScript(`location.replace(${JSON.stringify(target)}); true;`);
          } else {
            fail();
          }
        }}
        onError={fail}
        onHttpError={({ nativeEvent }) => {
          if (allowPortalNavigation(nativeEvent.url)) fail();
        }}
        onContentProcessDidTerminate={fail}
        onRenderProcessGone={fail}
        onMessage={({ nativeEvent }) => {
          const documentUrl = loadedDocument.current;
          // Android's WebMessageListener provides the source origin. The legacy
          // bridge reports the WebView URL and cannot prove the sender's origin.
          const trustedSender =
            Platform.OS === 'android'
              ? nativeEvent.url === portalOrigin || nativeEvent.url === `${portalOrigin}/`
              : portalPath(nativeEvent.url) === '/Marcacoes';
          if (!documentUrl || !trustedSender) return;
          loadedDocument.current = null;
          try {
            onMarks(requestId, day, decodeMarksMessage(documentUrl, nativeEvent.data, day));
          } catch (issue) {
            onFailure(requestId, issue);
          }
        }}
      />
    </View>
  );
}
