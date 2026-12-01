import { Button, Host, Picker, Slider } from '@expo/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, ScrollView, Text, TextInput, useColorScheme, View } from 'react-native';

import { balance, clock, parseMarks, schedules, summarize } from '@/domain/journey';

export default function JourneyScreen() {
  const dark = useColorScheme() === 'dark';
  const [draft, setDraft] = useState('');
  const [marks, setMarks] = useState<number[]>([]);
  const [scheduleId, setScheduleId] = useState('0107');
  const [error, setError] = useState('');
  const [now, setNow] = useState(new Date());
  const [selected, setSelected] = useState<number | null>(null);
  const [concealed, setConcealed] = useState(false);
  const activeDay = useRef(new Date().toDateString());
  useEffect(() => {
    const updateClock = () => {
      const date = new Date();
      if (activeDay.current !== date.toDateString()) {
        activeDay.current = date.toDateString();
        setMarks([]);
        setDraft('');
        setSelected(null);
        setError('');
      }
      setNow(date);
    };
    const timer = setInterval(updateClock, 15000);
    const subscription = AppState.addEventListener('change', (state) => {
      setConcealed(state !== 'active');
      if (state === 'active') updateClock();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  const config = schedules.find((item) => item.id === scheduleId) ?? schedules[0];
  const minute = now.getHours() * 60 + now.getMinutes();
  const summary = useMemo(() => summarize(marks, config, minute), [marks, config, minute]);
  const ink = dark ? '#F1F5F3' : '#142D28';
  const muted = dark ? '#A6BDB5' : '#526D63';
  const surface = dark ? '#182B25' : '#FFFFFF';
  const accent = dark ? '#80DCB1' : '#007D49';
  const point = summary?.series.find((p) => p.minute === selected);
  const apply = () => {
    try {
      setMarks(parseMarks(draft));
      setError('');
      setSelected(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível ler as marcações.');
    }
  };
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: dark ? '#0B1914' : '#EFF4F0' }}
      contentContainerStyle={{
        padding: 20,
        paddingBottom: 48,
        gap: 24,
        width: '100%',
        maxWidth: 820,
        alignSelf: 'center',
      }}>
      {concealed ? (
        <Text style={{ color: ink }}>PowerCatraca · conteúdo protegido</Text>
      ) : (
        <>
          <Text style={{ color: muted, fontSize: 16 }}>SUA JORNADA, COM CLAREZA</Text>
          <View
            style={{
              borderRadius: 28,
              borderCurve: 'continuous',
              padding: 28,
              gap: 12,
              backgroundColor: surface,
            }}>
            <Text style={{ color: muted, fontSize: 17 }}>
              {summary ? (summary.open ? 'Saldo agora' : 'Situação final') : 'Um novo dia'}
            </Text>
            <Text
              selectable
              style={{
                color: accent,
                fontSize: 40,
                fontWeight: '700',
                fontVariant: ['tabular-nums'],
              }}>
              {summary ? balance(summary.current) : 'Vamos começar'}
            </Text>
            <Text style={{ color: muted, fontSize: 16 }}>
              {summary
                ? summary.open
                  ? 'Jornada em andamento · atualização automática'
                  : 'Jornada encerrada'
                : 'Informe as marcações de hoje para acompanhar sua jornada.'}
            </Text>
            <Text style={{ color: muted }}>Cálculo de apoio. Confira os registros oficiais.</Text>
          </View>
          <View style={{ gap: 12 }}>
            <Text
              accessibilityRole="header"
              style={{ color: ink, fontSize: 22, fontWeight: '600' }}>
              Marcações de hoje
            </Text>
            <Text style={{ color: muted }}>
              HH:MM em ordem crescente. Para Saída a Serviço: 09:00 (12:00 13:00) 18:00.
            </Text>
            <TextInput
              accessibilityLabel="Marcações de hoje"
              value={draft}
              onChangeText={setDraft}
              multiline
              autoCorrect={false}
              autoCapitalize="none"
              maxLength={4096}
              placeholder="09:00 12:00 13:00"
              placeholderTextColor={muted}
              style={{
                color: ink,
                backgroundColor: surface,
                borderRadius: 16,
                padding: 18,
                minHeight: 70,
                fontSize: 20,
                fontVariant: ['tabular-nums'],
              }}
            />
            {error ? (
              <Text
                selectable
                accessibilityRole="alert"
                style={{ color: dark ? '#FFB4AB' : '#A50101' }}>
                {error}
              </Text>
            ) : null}
            <Host matchContents>
              <Button onPress={apply}>Aplicar marcações</Button>
            </Host>
            {marks.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {marks.map((mark, index) => (
                  <View
                    key={`${String(index)}:${String(mark)}`}
                    style={{ padding: 12, borderRadius: 14, backgroundColor: surface }}>
                    <Text selectable style={{ color: ink, fontSize: 20 }}>
                      {clock(mark)}
                    </Text>
                    <Text style={{ color: muted }}>
                      {index % 2 === 0 ? 'Entrada' : mark < 0 ? 'Saída a Serviço' : 'Saída'}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
          {summary ? (
            <View style={{ gap: 12 }}>
              <Text
                accessibilityRole="header"
                style={{ color: ink, fontSize: 22, fontWeight: '600' }}>
                Planeje sua saída
              </Text>
              {summary.projections.map((p) => (
                <View
                  key={p.label}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 12,
                    padding: 18,
                    backgroundColor: surface,
                    borderRadius: 16,
                  }}>
                  <Text style={{ color: ink, fontSize: 17 }}>{p.label}</Text>
                  <Text selectable style={{ color: accent, fontSize: 20, fontWeight: '600' }}>
                    {clock(p.time)}
                  </Text>
                </View>
              ))}
              <Text style={{ color: muted }}>Fim da faixa · {clock(config.flexivel[1])}</Text>
            </View>
          ) : null}
          {summary ? (
            <View style={{ padding: 20, backgroundColor: surface, borderRadius: 24, gap: 16 }}>
              <Text
                accessibilityRole="header"
                style={{ color: ink, fontSize: 22, fontWeight: '600' }}>
                Ao longo do dia
              </Text>
              <View
                accessible
                accessibilityLabel="Evolução do saldo. Use o controle abaixo para consultar cada minuto."
                style={{ height: 130, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
                {summary.series
                  .filter((_, i) => i % 10 === 0)
                  .map((p) => (
                    <View
                      key={p.minute}
                      style={{
                        flex: 1,
                        height: p.value === null ? 4 : Math.max(4, ((p.value + 240) / 360) * 120),
                        backgroundColor:
                          p.value === null ? '#7F7F7F' : p.value < 0 ? '#A50101' : accent,
                        borderRadius: 2,
                      }}
                    />
                  ))}
              </View>
              <Text selectable style={{ color: ink }}>
                {clock(selected ?? minute)} · {balance(point ? point.value : summary.current)}
              </Text>
              <Host matchContents>
                <Slider
                  value={
                    selected ?? Math.max(config.flexivel[0], Math.min(minute, config.flexivel[1]))
                  }
                  min={config.flexivel[0]}
                  max={config.flexivel[1]}
                  step={1}
                  onValueChange={setSelected}
                />
                <Button
                  variant="text"
                  onPress={() => {
                    setSelected(null);
                  }}>
                  Horário atual
                </Button>
              </Host>
              <Text style={{ color: muted }}>
                Cinza: ausência · vermelho: débito · verde: saldo sem débito
              </Text>
            </View>
          ) : null}
          <View style={{ gap: 12 }}>
            <Text
              accessibilityRole="header"
              style={{ color: ink, fontSize: 22, fontWeight: '600' }}>
              Sua tabela
            </Text>
            <Host matchContents>
              <Picker
                accessibilityLabel="Tabela de horário"
                selectedValue={scheduleId}
                onValueChange={(value) => {
                  setScheduleId(value);
                  setSelected(null);
                }}>
                {schedules.map((s) => (
                  <Picker.Item
                    key={s.id}
                    value={s.id}
                    label={`${s.id} · ${clock(s.flexivel[0])}–${clock(s.flexivel[1])}`}
                  />
                ))}
              </Picker>
            </Host>
            <Text style={{ color: muted }}>
              Jornada {clock(config.jornada)} · almoço {clock(config.almoco[0])}–
              {clock(config.almoco[1])}
            </Text>
          </View>
          <View style={{ gap: 12 }}>
            <Text
              accessibilityRole="header"
              style={{ color: ink, fontSize: 22, fontWeight: '600' }}>
              Privacidade por princípio
            </Text>
            <Text style={{ color: muted }}>
              As marcações ficam apenas na memória desta sessão. Esta versão usa entrada manual; a
              conexão ao CEDSERJ aguarda validação do portal autenticado.
            </Text>
            <Host matchContents>
              <Button
                variant="outlined"
                onPress={() => {
                  setDraft('');
                  setMarks([]);
                  setError('');
                  setSelected(null);
                }}>
                Limpar marcações
              </Button>
            </Host>
          </View>
        </>
      )}
    </ScrollView>
  );
}
