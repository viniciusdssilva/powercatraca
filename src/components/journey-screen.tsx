import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  AppState,
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JourneyButton } from '@/components/journey-button';
import { ScheduleEditor } from '@/components/schedule-editor';
import { JourneyColors, JourneyType, PowerCatracaColors, Spacing } from '@/constants/theme';
import {
  balance,
  canToggleServiceExit,
  clock,
  duplicateMarkWarnings,
  summarize,
} from '@/domain/journey';
import type { Schedule } from '@/domain/motor';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useDayMarks } from '@/hooks/use-day-marks';
import { localDay, unreadMarks } from '@/portal/cedserj';
import { PortalView } from '@/portal/portal-view';
import {
  defaultScheduleSettings,
  loadScheduleSettings,
  saveScheduleSettings,
  type ScheduleSettings,
} from '@/storage/journey-storage';

export default function JourneyScreen() {
  const dark = useColorScheme() === 'dark';
  const colors = JourneyColors[dark ? 'dark' : 'light'];
  const { ink, muted, surface, accent, error: errorColor } = colors;
  const { lightGreen, darkGreen, blue, red, gray } = PowerCatracaColors;
  const [settings, setSettings] = useState<ScheduleSettings | null>(null);
  const [scheduleReadError, setScheduleReadError] = useState(false);
  const [privacyExpanded, setPrivacyExpanded] = useState(false);
  const [inputHeight, setInputHeight] = useState<number>();
  const marksInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [now, setNow] = useState<Date | null>(() =>
    process.env.EXPO_OS === 'web' ? null : new Date(),
  );
  const [concealed, setConcealed] = useState(false);
  const refreshTime = useCallback(() => {
    setNow(new Date());
  }, []);
  const {
    marks,
    draft,
    setDraft,
    manualColor,
    conflict,
    ready,
    reading,
    portalLogin,
    readingState: reloadState,
    error,
    storageError,
    apply,
    changeServiceExit,
    reloadMarks,
    openPortalExternally,
    syncDay,
    receive,
    fail,
    showLogin,
  } = useDayMarks(refreshTime);
  const editingDisabled = !ready || reloadState === 'loading';
  const config = settings?.active;
  const markColor = manualColor ? { color: red } : null;

  function changeSchedule(next: Schedule) {
    const nextSettings = {
      active: next,
      custom: next.id === 'custom' ? next : (settings?.custom ?? null),
    };
    try {
      saveScheduleSettings(nextSettings);
      setSettings(nextSettings);
      setScheduleReadError(false);
      refreshTime();
      return true;
    } catch {
      return false;
    }
  }
  const updateClock = useCallback(() => {
    const date = new Date();
    syncDay(localDay(date));
    setNow(date);
  }, [syncDay]);
  useEffect(() => {
    const initialUpdate = setTimeout(() => {
      updateClock();
      try {
        setSettings(loadScheduleSettings());
      } catch {
        setSettings(defaultScheduleSettings);
        setScheduleReadError(true);
      }
    }, 0);
    const timer = setInterval(updateClock, 30000);
    const subscription = AppState.addEventListener('change', (state) => {
      setConcealed(state !== 'active');
      if (state === 'active') updateClock();
    });
    return () => {
      clearTimeout(initialUpdate);
      clearInterval(timer);
      subscription.remove();
    };
  }, [updateClock]);
  const resizeWebInput = useCallback(() => {
    const input = marksInput.current;
    if (input instanceof HTMLTextAreaElement) {
      input.style.height = 'auto';
      input.style.height = `${String(input.scrollHeight + 2)}px`;
    }
  }, []);
  useLayoutEffect(() => {
    if (process.env.EXPO_OS === 'web') resizeWebInput();
  }, [draft, resizeWebInput]);
  const minute = now ? now.getHours() * 60 + now.getMinutes() : 0;
  const summary = useMemo(
    () => (config ? summarize(marks, config, minute) : null),
    [marks, config, minute],
  );
  const visibleSummary = concealed ? null : summary;
  const warnings = useMemo(() => duplicateMarkWarnings(marks), [marks]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        accessibilityElementsHidden={portalLogin}
        importantForAccessibility={portalLogin ? 'no-hide-descendants' : 'auto'}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        style={{ backgroundColor: colors.canvas }}
        contentContainerStyle={styles.scrollContent}>
        <Pressable
          testID="journey-header"
          accessibilityRole="button"
          accessibilityHint="Atualiza o saldo da jornada"
          disabled={concealed}
          onPress={updateClock}
          style={[styles.header, { backgroundColor: darkGreen }]}>
          <Text accessibilityRole="header" style={[styles.headerTitle, { color: lightGreen }]}>
            PowerCatraca
          </Text>
          <View style={styles.headerSummary}>
            <Text style={[JourneyType.label, { color: lightGreen }]}>
              {now ? `Saldo Agora · ${clock(minute)}` : 'Saldo Agora'}
            </Text>
            <Text
              selectable={Boolean(visibleSummary)}
              style={[
                visibleSummary ? JourneyType.summary : styles.awaitingMarks,
                { color: lightGreen },
              ]}>
              {visibleSummary ? balance(visibleSummary.current) : 'Aguardando marcações'}
            </Text>
            {concealed || visibleSummary ? (
              <Text style={[JourneyType.label, { color: lightGreen }]}>
                {concealed
                  ? 'Conteúdo protegido'
                  : visibleSummary?.open
                    ? 'Jornada em andamento'
                    : 'Jornada encerrada'}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <View style={[styles.sections, concealed && styles.concealed]}>
          <View style={[styles.marksSection, { backgroundColor: surface }]}>
            <Text
              accessibilityRole="header"
              style={[JourneyType.title, styles.sectionTitle, { color: dark ? lightGreen : blue }]}>
              Marcações de hoje
            </Text>
            {marks.length ? (
              <View style={styles.marksList}>
                {marks.map((mark, index) => {
                  const time = clock(mark);
                  const serviceExit = mark < 0;
                  const label =
                    index % 2 === 0 ? 'Entrada' : serviceExit ? 'Saída a Serviço' : 'Saída';
                  const content = (
                    <>
                      <Text style={[styles.markTime, markColor]}>{time}</Text>
                      <Text style={[styles.markKind, markColor]}>({label})</Text>
                    </>
                  );
                  return canToggleServiceExit(marks, index) ? (
                    <Pressable
                      key={index}
                      accessibilityRole="togglebutton"
                      accessibilityLabel={`${label} às ${time}`}
                      accessibilityState={{
                        checked: serviceExit,
                        disabled: editingDisabled,
                      }}
                      disabled={editingDisabled}
                      onPress={() => {
                        changeServiceExit(index);
                      }}
                      style={({ pressed }) => [styles.markCard, pressed && styles.pressedMark]}>
                      {content}
                    </Pressable>
                  ) : (
                    <View key={index} style={styles.markCard}>
                      {content}
                    </View>
                  );
                })}
              </View>
            ) : ready && reloadState !== 'loading' ? (
              <View style={styles.emptyMark}>
                <Text style={styles.emptyMarkLabel}>Nenhuma marcação carregada</Text>
              </View>
            ) : null}
            <View style={styles.editor}>
              <Text style={[styles.editorLabel, { color: ink }]}>
                Editar marcações. Use parênteses para Saída a Serviço
              </Text>
              <View style={styles.editorControls}>
                <TextInput
                  ref={marksInput}
                  accessibilityLabel="Marcações de hoje"
                  value={draft}
                  editable={!editingDisabled}
                  onChangeText={(text) => {
                    setDraft(text.replace(/\r\n?|\n/g, ' '));
                  }}
                  onSubmitEditing={apply}
                  onKeyPress={
                    process.env.EXPO_OS === 'web'
                      ? (event) => {
                          const key = event.nativeEvent;
                          if (
                            key.key !== 'Enter' ||
                            ('isComposing' in key && key.isComposing) ||
                            ('keyCode' in key && key.keyCode === 229)
                          ) {
                            return;
                          }
                          event.preventDefault();
                          apply();
                        }
                      : undefined
                  }
                  onLayout={process.env.EXPO_OS === 'web' ? resizeWebInput : undefined}
                  onContentSizeChange={
                    process.env.EXPO_OS === 'web'
                      ? undefined
                      : ({ nativeEvent }) => {
                          setInputHeight(Math.ceil(nativeEvent.contentSize.height) + 2);
                        }
                  }
                  submitBehavior="blurAndSubmit"
                  enterKeyHint="done"
                  multiline
                  numberOfLines={process.env.EXPO_OS === 'web' ? 1 : undefined}
                  autoCorrect={false}
                  autoCapitalize="none"
                  maxLength={4096}
                  style={[styles.marksInput, { height: inputHeight }, markColor]}
                />
                <View style={styles.editorButtons}>
                  <JourneyButton label="Aplicar" disabled={editingDisabled} onPress={apply} />
                  <JourneyButton
                    label="Reler marcações"
                    disabled={editingDisabled}
                    onPress={reloadMarks}
                  />
                </View>
              </View>
            </View>
            {conflict ? (
              <Text accessibilityLiveRegion="polite" style={{ color: errorColor }}>
                As marcações de hoje foram editadas manualmente e estão diferentes das
                disponibilizadas pelo condomínio. Se quiser ler novamente as marcações clique no
                botão &apos;Reler marcações&apos;. Os valores manuais serão substituídos
              </Text>
            ) : null}
            {reloadState === 'loading' ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
                <ActivityIndicator color={accent} />
                <Text accessibilityLiveRegion="polite" style={{ color: muted }}>
                  Relendo marcações…
                </Text>
              </View>
            ) : null}
            {reloadState === 'success' && !conflict ? (
              <Text accessibilityLiveRegion="polite" style={{ color: colors.positive }}>
                Marcações de ponto relidas do site do CEDSERJ
              </Text>
            ) : null}
            {reloadState === 'failed' || reloadState === 'login' ? (
              <View
                style={{
                  gap: Spacing.two,
                  backgroundColor: surface,
                  borderColor: colors.line,
                  borderWidth: 1,
                  padding: 12,
                  borderRadius: 12,
                }}>
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={{ color: errorColor }}>
                  {reloadState === 'failed'
                    ? unreadMarks
                    : 'Entre no CEDSERJ para obter as marcações.'}
                </Text>
                <JourneyButton label="Acessar CEDSERJ" onPress={openPortalExternally} />
              </View>
            ) : null}
            {error ? (
              <Text selectable accessibilityRole="alert" style={{ color: errorColor }}>
                {error}
              </Text>
            ) : null}
            {storageError ? (
              <Text accessibilityRole="alert" style={{ color: errorColor }}>
                {storageError}
              </Text>
            ) : null}
            {summary?.open && config ? (
              <>
                <Text style={[JourneyType.label, { color: muted }]}>
                  Tabela em uso · {config.id === 'custom' ? 'Personalizada' : config.id} ·{' '}
                  {clock(config.flexivel[0])}–{clock(config.flexivel[1])}
                </Text>
                <View style={styles.projections}>
                  {[
                    { label: 'Agora', time: minute, balance: summary.current },
                    ...summary.projections,
                  ].map((projection) => (
                    <View key={projection.label} style={styles.projectionCard}>
                      <Text style={styles.projectionLabel}>{projection.label}</Text>
                      <Text selectable style={styles.projectionTime}>
                        {clock(projection.time)}
                      </Text>
                      {projection.time === null ? (
                        <Text style={{ color: '#466056' }}>Sem projeção na faixa</Text>
                      ) : (
                        <Text
                          selectable
                          style={[
                            styles.projectionBalance,
                            {
                              color:
                                projection.balance === null
                                  ? gray
                                  : projection.balance < 0
                                    ? red
                                    : blue,
                            },
                          ]}>
                          {balance(projection.balance)}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>
              </>
            ) : ready && reloadState !== 'loading' && !marks.length ? (
              <View style={styles.situationCard}>
                <Text style={styles.projectionLabel}>Situação</Text>
                <Text style={styles.projectionTime}>Sem marcações</Text>
              </View>
            ) : null}
            {warnings.map((warning) => (
              <Text key={warning} style={{ color: errorColor }}>
                {warning}
              </Text>
            ))}
          </View>
          {settings ? (
            <ScheduleEditor
              config={settings.active}
              custom={settings.custom}
              onChange={changeSchedule}
              colors={colors}
            />
          ) : null}
          {scheduleReadError ? (
            <Text accessibilityRole="alert" style={{ color: errorColor }}>
              Não foi possível abrir a tabela de horário salva.
            </Text>
          ) : null}
          <View style={{ gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: privacyExpanded }}
              onPress={() => {
                setPrivacyExpanded((expanded) => !expanded);
              }}>
              <Text style={[JourneyType.title, { color: ink }]}>
                Privacidade e Segurança - toque aqui para saber mais
              </Text>
            </Pressable>
            {privacyExpanded ? (
              <View style={{ gap: 8 }}>
                <Text style={{ color: muted }}>
                  A PowerCatraca não tem acesso ao seu usuário e senha. O login é feito diretamente
                  no site oficial do CEDSERJ e é utilizado apenas para obter as marcações de ponto.
                  Para ler os dados da área logada, o app usa apenas o endereço{' '}
                  <Text
                    accessibilityRole="link"
                    onPress={openPortalExternally}
                    style={{ color: ink }}>
                    https://app.cedserj.com.br/Marcacoes
                  </Text>
                  . Ou seja, nenhum outro dado do seu usuário que possa estar presente na área
                  logada do site do CEDSERJ é acessado.
                </Text>
                <Text style={{ color: muted }}>
                  Ao logar no portal do condomínio, você utiliza a infraestrutura oficial do
                  CEDSERJ, como se estivesse acessando diretamente pelo site ou app oficial deles. A
                  tela do portal pode passar pelas páginas de login e redirecionamento. O app lê a
                  tabela de marcações sem modificar os dados ou o código do site.
                </Text>
                <Text style={{ color: muted }}>
                  Os cookies utilizados são os definidos pelo próprio site do condomínio e são
                  utilizados apenas para manter sua sessão logada por mais tempo. O navegador ou a
                  tela do portal envia esses cookies diretamente ao CEDSERJ, sem que a PowerCatraca
                  os acesse.
                </Text>
                <Text style={{ color: muted }}>
                  Nenhum dado sobre sua jornada sai daqui. A PowerCatraca apenas obtém as marcações
                  de ponto do dia, realiza os cálculos localmente e exibe as informações no app.
                  Nada é transmitido para outros locais.
                </Text>
                <Text style={{ color: muted }}>
                  A PowerCatraca preza pelo correto uso da infraestrutura do CEDSERJ. Não são feitos
                  acessos contínuos ao site. Ele é requisitado apenas quando você precisa logar ou
                  ler as marcações do dia. O app lê as marcações de ponto apenas quando você o abre
                  ou clica no botão &apos;Reler marcações&apos;.
                </Text>
                <Text style={{ color: muted }}>
                  As marcações ficam salvas neste dispositivo para uso no próprio dia. A tabela de
                  horário fica salva para as próximas jornadas.
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </ScrollView>
      {reading ? (
        <PortalView
          key={reading.id}
          requestId={reading.id}
          day={reading.day}
          concealed={concealed}
          ink={ink}
          surface={surface}
          onFailure={fail}
          onMarks={receive}
          onLogin={showLogin}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    width: '100%',
    maxWidth: 1280,
    alignSelf: 'center',
    padding: Spacing.three,
    paddingBottom: 48,
    gap: Spacing.four,
  },
  header: {
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderRadius: 24,
    borderCurve: 'continuous',
  },
  headerTitle: { fontSize: 26, fontWeight: '700' },
  headerSummary: { gap: 4 },
  awaitingMarks: { fontSize: 24, fontWeight: '700' },
  sections: { width: '100%', minWidth: 0, gap: Spacing.four },
  concealed: { display: 'none' },
  marksSection: {
    width: '100%',
    minWidth: 0,
    gap: 14,
    padding: Spacing.three,
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  sectionTitle: { fontWeight: '700' },
  marksList: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emptyMark: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    padding: 12,
    borderRadius: 10,
    backgroundColor: PowerCatracaColors.lightGreen,
  },
  emptyMarkLabel: { color: '#172922', fontSize: 16, fontWeight: '800' },
  markCard: {
    width: 92,
    flexShrink: 1,
    maxWidth: '100%',
    minHeight: 60,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#C9DFD5',
    backgroundColor: PowerCatracaColors.lightGreen,
  },
  pressedMark: { borderColor: PowerCatracaColors.darkGreen },
  markTime: { color: '#172922', fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
  markKind: { color: '#172922', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  editor: { minWidth: 0, gap: 6 },
  editorLabel: { fontSize: 16, fontWeight: '700' },
  editorControls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  editorButtons: { flexDirection: 'row', flexWrap: 'wrap', maxWidth: '100%', gap: 8 },
  marksInput: {
    flexBasis: 280,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    maxWidth: '100%',
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A9C5B7',
    backgroundColor: '#FFFFFF',
    color: '#172922',
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    textAlignVertical: 'center',
  },
  projections: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  projectionCard: {
    flexBasis: 124,
    flexGrow: 1,
    flexShrink: 1,
    maxWidth: '100%',
    gap: 2,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F7',
  },
  situationCard: {
    gap: 2,
    padding: 12,
    borderRadius: 12,
    backgroundColor: PowerCatracaColors.lightGreen,
  },
  projectionLabel: {
    color: '#466056',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
    flexGrow: 1,
  },
  projectionTime: {
    color: '#172922',
    fontSize: 24,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  projectionBalance: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
