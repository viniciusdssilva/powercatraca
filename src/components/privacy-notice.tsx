import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { JourneyType, type JourneyPalette } from '@/constants/theme';

interface PrivacyNoticeProps {
  colors: JourneyPalette;
  onOpenPortal: () => void;
  onExpandedLayout: (y: number, height: number) => void;
}

export function PrivacyNotice({
  colors: { ink, muted },
  onOpenPortal,
  onExpandedLayout,
}: PrivacyNoticeProps) {
  const [privacyExpanded, setPrivacyExpanded] = useState(false);
  const privacyScroll = useRef(false);
  const frame = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  return (
    <View
      testID="privacy-notice"
      onLayout={({ nativeEvent }) => {
        if (!privacyExpanded || !privacyScroll.current || frame.current !== null) return;
        const { y, height } = nativeEvent.layout;
        frame.current = requestAnimationFrame(() => {
          frame.current = null;
          if (!privacyScroll.current) return;
          privacyScroll.current = false;
          onExpandedLayout(y, height);
        });
      }}
      style={{ gap: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: privacyExpanded }}
        onPress={() => {
          if (frame.current !== null) {
            cancelAnimationFrame(frame.current);
            frame.current = null;
          }
          privacyScroll.current = !privacyExpanded;
          setPrivacyExpanded(!privacyExpanded);
        }}>
        <Text style={[JourneyType.title, { color: ink }]}>
          Privacidade e Segurança{'\n'}Toque aqui para saber mais
        </Text>
      </Pressable>
      {privacyExpanded ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: muted }}>
            A PowerCatraca não lê, armazena nem envia seu usuário e senha. O login é feito
            diretamente no site oficial do CEDSERJ e é utilizado apenas para obter as marcações de
            ponto. A leitura dos dados da área logada é limitada à página{' '}
            <Text accessibilityRole="link" onPress={onOpenPortal} style={{ color: ink }}>
              https://app.cedserj.com.br/Marcacoes
            </Text>
            .
          </Text>
          <Text style={{ color: muted }}>
            Ao logar no portal do condomínio, você utiliza a infraestrutura oficial do CEDSERJ, como
            se estivesse acessando diretamente pelo site ou aplicativo oficial deles. A PowerCatraca
            lê a tabela de marcações sem modificar os dados ou o código do site. A tela carrega
            estilos, fontes e scripts dos provedores usados pelo portal.
          </Text>
          <Text style={{ color: muted }}>
            Os cookies são definidos pelo CEDSERJ. O navegador ou a tela do portal gerencia esses
            cookies para autenticar e manter sua sessão. A PowerCatraca não lê nem copia os valores
            desses cookies.
          </Text>
          <Text style={{ color: muted }}>
            A PowerCatraca obtém as marcações de ponto do dia, realiza os cálculos localmente e
            exibe as informações no app. A PowerCatraca não envia suas marcações nem suas
            preferências de jornada a outros serviços.
          </Text>
          <Text style={{ color: muted }}>
            A PowerCatraca preza pelo correto uso da infraestrutura do CEDSERJ. Não são feitos
            acessos contínuos ao site. Ele é requisitado apenas quando você precisa logar ou ler as
            marcações do dia. O app consulta as marcações ao abrir, ao concluir a autenticação ou ao
            tocar em &apos;Reler&apos;.
          </Text>
          <Text style={{ color: muted }}>
            As marcações ficam salvas neste dispositivo para uso no próprio dia. As configurações de
            tabela de horário e jornada preferida ficam salvas para os próximos dias.
            {process.env.EXPO_OS !== 'web'
              ? ' Ao desinstalar completamente a PowerCatraca, o sistema apaga os dados guardados no armazenamento privado do app. A sessão aberta no navegador externo é gerenciada separadamente pelo navegador.'
              : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
