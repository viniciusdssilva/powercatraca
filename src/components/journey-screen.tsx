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
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { JourneyButton } from '@/components/journey-button';
import { PreferredExitPicker } from '@/components/preferred-exit-picker';
import { ScheduleEditor } from '@/components/schedule-editor';
import { JourneyColors, JourneyType, PowerCatracaColors, Spacing } from '@/constants/theme';
import {
  balance,
  canToggleServiceExit,
  clock,
  duplicateMarkWarnings,
  journeyStatus,
  projectPreferredExit,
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
  loadPreferredExit,
  savePreferredExit,
  saveScheduleSettings,
} from '@/storage/journey-storage';

const minuteMilliseconds = 60_000;

function readPreferences() {
  let settings = defaultScheduleSettings;
  let preferredExit: number | null = null;
  let scheduleReadError = false;
  let preferredExitReadError = false;
  try {
    settings = loadScheduleSettings();
  } catch {
    scheduleReadError = true;
  }
  try {
    preferredExit = loadPreferredExit();
  } catch {
    preferredExitReadError = true;
  }
  return { settings, preferredExit, scheduleReadError, preferredExitReadError };
}

export default function JourneyScreen() {
  const dark = useColorScheme() === 'dark';
  const colors = JourneyColors[dark ? 'dark' : 'light'];
  const { ink, muted, surface, accent, error: errorColor } = colors;
  const { lightGreen, blue, red } = PowerCatracaColors;
  const [preferences, setPreferences] = useState(() =>
    process.env.EXPO_OS === 'web' ? null : readPreferences(),
  );
  const { settings, preferredExit, scheduleReadError, preferredExitReadError } = preferences ?? {};
  const [privacyExpanded, setPrivacyExpanded] = useState(false);
  const [editingMarks, setEditingMarks] = useState(false);
  const [pickingExit, setPickingExit] = useState(false);
  const [emojiBoxSize, setEmojiBoxSize] = useState(28);
  const [easterEgg, setEasterEgg] = useState(false);
  const [showGhost, setShowGhost] = useState(false);
  const headerTaps = useRef(0);
  const emojiTaps = useRef(0);
  const marksInput = useRef<ComponentRef<typeof TextInput>>(null);
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewportHeight = useRef(0);
  const privacyScroll = useRef(false);
  const [now, setNow] = useState<Date | null>(() =>
    process.env.EXPO_OS === 'web' ? null : new Date(),
  );
  const [portalConcealed, setPortalConcealed] = useState(false);
  const refreshTime = useCallback(() => {
    setNow(new Date());
  }, []);
  const {
    marks,
    draft,
    setDraft,
    invalidDraft,
    incompleteTimes,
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
    cancelAuthentication,
    authenticate,
  } = useDayMarks(refreshTime);
  const editingDisabled = !ready || reloadState === 'loading';
  const showEmptyMarks = ready && reloadState !== 'loading' && marks.length === 0;
  const config = settings?.active;
  const markColor = manualColor ? { color: red } : null;

  function changeSchedule(next: Schedule) {
    const nextSettings = {
      active: next,
      custom: next.id === 'custom' ? next : (settings?.custom ?? null),
    };
    try {
      saveScheduleSettings(nextSettings);
      setPreferences(
        (previous) => previous && { ...previous, settings: nextSettings, scheduleReadError: false },
      );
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
    const initialUpdate =
      process.env.EXPO_OS === 'web'
        ? setTimeout(() => {
            updateClock();
            setPreferences(readPreferences());
          }, 0)
        : undefined;
    let timer: ReturnType<typeof setTimeout>;
    function scheduleMinuteUpdate() {
      const delay = minuteMilliseconds - (Date.now() % minuteMilliseconds);
      timer = setTimeout(() => {
        updateClock();
        scheduleMinuteUpdate();
      }, delay);
    }
    scheduleMinuteUpdate();
    const subscription = AppState.addEventListener('change', (state) => {
      setPortalConcealed(state !== 'active');
      if (state === 'active') {
        updateClock();
        clearTimeout(timer);
        scheduleMinuteUpdate();
      }
    });
    return () => {
      clearTimeout(initialUpdate);
      clearTimeout(timer);
      subscription.remove();
    };
  }, [updateClock]);
  useEffect(() => {
    if (!easterEgg) return;
    const timer = setTimeout(() => {
      setEasterEgg(false);
    }, 10_000);
    return () => {
      clearTimeout(timer);
    };
  }, [easterEgg]);
  useEffect(() => {
    if (!showGhost) return;
    const timer = setTimeout(() => {
      setShowGhost(false);
    }, 1_000);
    return () => {
      clearTimeout(timer);
    };
  }, [showGhost]);

  function pressHeader() {
    updateClock();
    headerTaps.current += 1;
    if (headerTaps.current === 5) {
      headerTaps.current = 0;
      setEasterEgg(true);
    }
  }

  function pressEmojiCard() {
    emojiTaps.current += 1;
    if (emojiTaps.current === 11) {
      emojiTaps.current = 0;
      setShowGhost(true);
    }
  }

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
  const pastFlexibleEnd = config && minute > config.flexivel[1];
  const ongoingJourneyLabel = pastFlexibleEnd ? 'Está fazendo hora extra?' : 'Jornada em andamento';
  const status = journeyStatus({
    summary,
    config,
    marks,
    now: minute,
    invalidMarks: invalidDraft || Boolean(incompleteTimes),
  });
  const headerEmoji = showGhost
    ? { emoji: '👻', label: 'Fantasma' }
    : easterEgg
      ? { emoji: '🤖', label: 'Robô' }
      : status;
  const warnings = useMemo(() => duplicateMarkWarnings(marks), [marks]);
  const preferredProjection = config
    ? projectPreferredExit(marks, config, preferredExit ?? null)
    : null;
  const preferredTime = preferredProjection?.time ?? null;
  const preferredBalance = preferredProjection?.balance ?? null;

  function changePreferredExit(time: number | null) {
    try {
      savePreferredExit(time);
      setPreferences(
        (previous) =>
          previous && { ...previous, preferredExit: time, preferredExitReadError: false },
      );
      return true;
    } catch {
      return false;
    }
  }

  const preferredCard = (
    <Pressable
      key="preferred-exit"
      testID="preferred-exit-card"
      accessibilityRole="button"
      accessibilityLabel="Jornada preferida"
      accessibilityValue={{
        text:
          preferredTime === null
            ? 'Toque para definir'
            : `${clock(preferredTime)}, ${balance(preferredBalance)}`,
      }}
      style={styles.projectionCard}
      onPress={() => {
        setPickingExit(true);
      }}>
      <Text style={styles.projectionLabel}>Jornada preferida</Text>
      <Text style={[styles.projectionTime, preferredTime === null && styles.unsetPreferredTime]}>
        {clock(preferredTime)}
      </Text>
      <Text
        style={[
          styles.projectionBalance,
          {
            color:
              preferredTime === null || (preferredBalance !== null && preferredBalance >= 0)
                ? blue
                : red,
          },
        ]}>
        {preferredTime === null ? 'Toque para definir' : balance(preferredBalance)}
      </Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        ref={scrollView}
        onLayout={({ nativeEvent }) => {
          viewportHeight.current = nativeEvent.layout.height;
        }}
        accessibilityElementsHidden={portalLogin || pickingExit}
        importantForAccessibility={portalLogin || pickingExit ? 'no-hide-descendants' : 'auto'}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        style={{ backgroundColor: colors.canvas }}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerRow}>
          <Pressable
            testID="journey-header"
            accessibilityRole="button"
            accessibilityHint="Atualiza o saldo da jornada"
            onPress={pressHeader}
            style={[styles.headerCard, styles.header]}>
            <View style={styles.headerContent}>
              <Text accessibilityRole="header" style={[styles.headerTitle, { color: lightGreen }]}>
                PowerCatraca
              </Text>
              {easterEgg ? (
                <Text
                  accessibilityLiveRegion="polite"
                  style={[styles.easterEggText, { color: lightGreen }]}>
                  Leia muitos livros e beba bastante água
                </Text>
              ) : (
                <View style={styles.headerSummary}>
                  <Text style={[JourneyType.label, { color: lightGreen }]}>
                    {now ? `Situação Agora - ${clock(minute)}` : 'Situação Agora'}
                  </Text>
                  <Text
                    selectable={Boolean(summary)}
                    style={[
                      summary ? JourneyType.summary : styles.awaitingMarks,
                      { color: lightGreen },
                    ]}>
                    {summary ? balance(summary.current) : 'Aguardando marcações'}
                  </Text>
                  {summary ? (
                    <Text style={[JourneyType.label, { color: lightGreen }]}>
                      {summary.open ? ongoingJourneyLabel : 'Jornada encerrada'}
                    </Text>
                  ) : null}
                </View>
              )}
            </View>
          </Pressable>
          <Pressable
            testID="journey-emoji-card"
            accessibilityRole="button"
            onPress={pressEmojiCard}
            style={styles.emojiCard}>
            <View
              style={styles.emojiContent}
              onLayout={({ nativeEvent }) => {
                const { width, height } = nativeEvent.layout;
                setEmojiBoxSize(Math.max(1, Math.floor(Math.min(width, height))));
              }}>
              <Text
                accessibilityLabel={headerEmoji.label}
                adjustsFontSizeToFit
                allowFontScaling={false}
                numberOfLines={1}
                style={[
                  styles.emoji,
                  {
                    width: emojiBoxSize,
                    height: emojiBoxSize,
                    lineHeight: emojiBoxSize,
                    fontSize: Math.max(1, Math.floor(emojiBoxSize * 0.85)),
                  },
                ]}>
                {headerEmoji.emoji}
              </Text>
            </View>
          </Pressable>
        </View>
        <View style={[styles.section, { backgroundColor: surface }]}>
          <Text
            accessibilityRole="header"
            style={[JourneyType.sectionTitle, { color: colors.sectionTitle }]}>
            Marcações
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
          ) : null}
          <View style={styles.editor}>
            {editingMarks ? (
              <Text style={[styles.editorLabel, { color: ink }]}>
                Use parênteses para a Saída a Serviço
              </Text>
            ) : null}
            <View style={styles.editorControls}>
              <View testID="marks-input-frame" style={styles.marksInputFrame}>
                <TextInput
                  ref={marksInput}
                  accessibilityLabel="Marcações de hoje"
                  value={draft}
                  editable={!editingDisabled}
                  onFocus={() => {
                    setEditingMarks(true);
                  }}
                  onBlur={() => {
                    setEditingMarks(false);
                  }}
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
                  submitBehavior="blurAndSubmit"
                  enterKeyHint="done"
                  multiline
                  numberOfLines={process.env.EXPO_OS === 'web' ? 1 : undefined}
                  autoCorrect={false}
                  autoCapitalize="none"
                  maxLength={4096}
                  style={[styles.marksInput, markColor]}
                />
              </View>
              {invalidDraft ? (
                <Text
                  accessibilityRole="alert"
                  accessibilityLiveRegion="polite"
                  style={{ color: errorColor }}>
                  Marcações inválidas
                </Text>
              ) : null}
              <View style={styles.editorButtons}>
                <JourneyButton label="Aplicar" disabled={editingDisabled} onPress={apply} />
                <JourneyButton label="Reler" disabled={editingDisabled} onPress={reloadMarks} />
              </View>
            </View>
          </View>
          {incompleteTimes ? (
            <View style={styles.incompleteNotice}>
              <Text style={[styles.emptyMarkLabel, { color: errorColor }]}>
                Nenhuma marcação carregada
              </Text>
              <Text
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                style={{ color: errorColor }}>
                As marcações lidas parecem estar incompletas:
                {'\n\n'}
                <Text style={styles.incompleteTimes}>{incompleteTimes.join(' · ')}</Text>
                {'\n\n'}
                Clique no botão abaixo e verifique no site do CEDSERJ
              </Text>
              <JourneyButton label="Acessar CEDSERJ" onPress={openPortalExternally} />
            </View>
          ) : null}
          {conflict ? (
            <Text accessibilityLiveRegion="polite" style={{ color: errorColor }}>
              As marcações de hoje foram editadas manualmente e estão diferentes das
              disponibilizadas pelo condomínio. Se quiser ler novamente as marcações clique no botão
              &apos;Reler&apos;. Os valores manuais serão substituídos
            </Text>
          ) : null}
          {reloadState === 'loading' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.two }}>
              <ActivityIndicator color={accent} />
              <Text accessibilityLiveRegion="polite" style={{ color: muted }}>
                {portalLogin
                  ? 'Aguardando autenticação…'
                  : reading?.intent === 'reload'
                    ? 'Relendo marcações…'
                    : 'Consultando marcações…'}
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
                {reloadState === 'failed' ? unreadMarks : 'Usuário não autenticado'}
              </Text>
              {reloadState === 'login' ? (
                <JourneyButton label="Autenticar no CEDSERJ" onPress={authenticate} />
              ) : (
                <JourneyButton label="Acessar CEDSERJ" onPress={openPortalExternally} />
              )}
            </View>
          ) : null}
          {reloadState === 'unavailable' ? (
            <JourneyButton label="Autenticar no CEDSERJ" onPress={authenticate} />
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
          {warnings.map((warning) => (
            <Text key={warning} style={{ color: errorColor }}>
              {warning}
            </Text>
          ))}
        </View>
        {config && (summary || showEmptyMarks || preferredExitReadError) ? (
          <View style={[styles.section, { backgroundColor: surface }]}>
            <Text
              accessibilityRole="header"
              style={[JourneyType.sectionTitle, { color: colors.sectionTitle }]}>
              Jornadas
            </Text>
            {summary?.open ? (
              <View style={styles.projections}>
                {[
                  { label: 'Agora', time: minute, balance: summary.current },
                  ...summary.projections,
                ].flatMap((projection) => {
                  const card = (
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
                                projection.balance === null || projection.balance < 0 ? red : blue,
                            },
                          ]}>
                          {balance(projection.balance)}
                        </Text>
                      )}
                    </View>
                  );
                  return projection.label === 'Jornada 6h00' ? [card, preferredCard] : [card];
                })}
              </View>
            ) : summary || showEmptyMarks ? (
              <View style={styles.projections}>
                {summary ? (
                  preferredCard
                ) : (
                  <View style={styles.situationCard}>
                    <Text style={styles.projectionLabel}>Situação</Text>
                    <Text style={styles.projectionTime}>Sem marcações</Text>
                  </View>
                )}
              </View>
            ) : null}
            {preferredExitReadError ? (
              <Text accessibilityRole="alert" style={{ color: errorColor }}>
                Não foi possível abrir o horário de saída preferido.
              </Text>
            ) : null}
          </View>
        ) : null}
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
        <View
          onLayout={({ nativeEvent }) => {
            if (!privacyExpanded || !privacyScroll.current) return;
            const { y, height } = nativeEvent.layout;
            requestAnimationFrame(() => {
              if (!privacyScroll.current) return;
              privacyScroll.current = false;
              const margin = Math.max(0, (viewportHeight.current - height) / 2);
              scrollView.current?.scrollTo({ y: Math.max(0, y - margin), animated: true });
            });
          }}
          style={{ gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: privacyExpanded }}
            onPress={() => {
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
                A PowerCatraca não tem acesso ao seu usuário e senha. O login é feito diretamente no
                site oficial do CEDSERJ e é utilizado apenas para obter as marcações de ponto. Para
                ler os dados da área logada, o app usa apenas o endereço{' '}
                <Text
                  accessibilityRole="link"
                  onPress={openPortalExternally}
                  style={{ color: ink }}>
                  https://app.cedserj.com.br/Marcacoes
                </Text>
                . Ou seja, nenhum outro dado do seu usuário que possa estar presente na área logada
                do site do CEDSERJ é acessado.
              </Text>
              <Text style={{ color: muted }}>
                Ao logar no portal do condomínio, você utiliza a infraestrutura oficial do CEDSERJ,
                como se estivesse acessando diretamente pelo site ou aplicativo oficial deles. A
                PowerCatraca lê a tabela de marcações sem modificar os dados ou o código do site.
              </Text>
              <Text style={{ color: muted }}>
                Os cookies utilizados são os definidos pelo próprio site do condomínio e são
                utilizados apenas para manter sua sessão logada por mais tempo. O navegador ou a
                tela do portal envia esses cookies diretamente ao CEDSERJ, sem que a PowerCatraca os
                acesse.
              </Text>
              <Text style={{ color: muted }}>
                Nenhum dado sobre sua jornada sai daqui. A PowerCatraca apenas obtém as marcações de
                ponto do dia, realiza os cálculos localmente e exibe as informações no app. Nada é
                transmitido para outros locais.
              </Text>
              <Text style={{ color: muted }}>
                A PowerCatraca preza pelo correto uso da infraestrutura do CEDSERJ. Não são feitos
                acessos contínuos ao site. Ele é requisitado apenas quando você precisa logar ou ler
                as marcações do dia. O app consulta as marcações ao abrir, ao concluir a
                autenticação ou ao tocar em &apos;Reler&apos;.
              </Text>
              <Text style={{ color: muted }}>
                As marcações ficam salvas neste dispositivo para uso no próprio dia. A tabela de
                horário fica salva para as próximas jornadas.
                {process.env.EXPO_OS !== 'web'
                  ? ' Todos os dados armazenados são excluídos se você desinstalar o app da PowerCatraca.'
                  : ''}
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
      {pickingExit && config ? (
        <PreferredExitPicker
          range={config.flexivel}
          initialTime={preferredTime}
          colors={colors}
          onSave={changePreferredExit}
          onClose={() => {
            setPickingExit(false);
          }}
        />
      ) : null}
      {reading ? (
        <PortalView
          key={reading.id}
          requestId={reading.id}
          day={reading.day}
          interactive={reading.intent === 'authenticate'}
          concealed={portalConcealed}
          ink={ink}
          surface={surface}
          onFailure={fail}
          onMarks={receive}
          onLogin={showLogin}
          onCancel={cancelAuthentication}
        />
      ) : null}
      {easterEgg ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar mensagem"
          onPress={() => {
            setEasterEgg(false);
            updateClock();
          }}
          style={StyleSheet.absoluteFill}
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
  headerRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  headerCard: {
    backgroundColor: PowerCatracaColors.darkGreen,
    borderRadius: 24,
    borderCurve: 'continuous',
  },
  header: { flexGrow: 2, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  headerContent: { gap: 4, paddingHorizontal: 16, paddingVertical: 20 },
  emojiCard: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  emojiContent: {
    position: 'absolute',
    top: 10,
    bottom: 10,
    left: 10,
    right: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emoji: {
    fontFamily: Platform.OS === 'ios' ? 'AppleColorEmoji' : undefined,
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  headerTitle: { fontSize: 26, fontWeight: '700' },
  headerSummary: { gap: 4 },
  easterEggText: { fontSize: 22, fontWeight: '700' },
  awaitingMarks: { fontSize: 24, fontWeight: '700' },
  section: {
    width: '100%',
    minWidth: 0,
    gap: 14,
    padding: Spacing.three,
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  marksList: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  emptyMarkLabel: { fontWeight: '700' },
  incompleteNotice: { gap: 10 },
  incompleteTimes: { fontWeight: '700', fontVariant: ['tabular-nums'] },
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
  editorControls: { width: '100%', gap: 10 },
  editorButtons: { flexDirection: 'row', flexWrap: 'wrap', maxWidth: '100%', gap: 8 },
  marksInputFrame: {
    width: '100%',
    minHeight: 48,
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A9C5B7',
    backgroundColor: '#FFFFFF',
  },
  marksInput: {
    width: '100%',
    minWidth: 0,
    paddingHorizontal: 12,
    paddingVertical: 12,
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
  unsetPreferredTime: { color: '#000000' },
  projectionBalance: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
