import { Host, Picker } from '@expo/ui';
import { useState } from 'react';
import { Text, TextInput, useWindowDimensions, View } from 'react-native';

import { JourneyButton } from '@/components/journey-button';
import {
  JourneyColors,
  JourneyType,
  PowerCatracaColors,
  Spacing,
  type JourneyPalette,
} from '@/constants/theme';
import { clock, schedules } from '@/domain/journey';
import type { Schedule } from '@/domain/motor';
import {
  normalizeScheduleField,
  scheduleDescriptions,
  scheduleDraft,
  scheduleFields,
  validateSchedule,
  type ScheduleDraft,
  type ScheduleErrors,
} from '@/domain/schedule';

interface ScheduleEditorProps {
  config: Schedule;
  custom: Schedule | null;
  onChange: (schedule: Schedule) => boolean;
  colors: JourneyPalette;
}

export function ScheduleEditor({ config, custom, onChange, colors }: ScheduleEditorProps) {
  const { ink, surface, muted, error: errorColor, accent, field } = colors;
  const { fontScale } = useWindowDimensions();
  const [gridWidth, setGridWidth] = useState(0);
  const fieldGap = 12;
  const minimumWidth = 112 * Math.max(1, fontScale);
  const columnCount = Math.max(
    1,
    Math.min(3, Math.floor((gridWidth + fieldGap) / (minimumWidth + fieldGap))),
  );
  const fieldWidth =
    gridWidth > 0 ? Math.floor((gridWidth - (columnCount - 1) * fieldGap) / columnCount) : '100%';
  const [draft, setDraft] = useState(() => scheduleDraft(config));
  const [selectedId, setSelectedId] = useState(config.id);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<ScheduleErrors>({});
  const [saveError, setSaveError] = useState(false);

  function select(id: string) {
    const next = id === 'custom' ? custom : schedules.find((preset) => preset.id === id);
    if (next && !onChange(next)) {
      setSaveError(true);
      return;
    }
    setSelectedId(id);
    setDraft(scheduleDraft(next ?? config));
    setDirty(!next);
    setErrors({});
    setSaveError(false);
  }

  function save() {
    const result = validateSchedule(draft);
    setSaveError(false);
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    const next = result.config;
    if (!onChange(next)) {
      setSaveError(true);
      return;
    }
    setSelectedId(next.id);
    setDraft(scheduleDraft(next));
    setDirty(false);
    setErrors({});
  }

  function edit(key: keyof ScheduleDraft, text: string) {
    setDraft((previous) => ({ ...previous, [key]: text }));
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    setDirty(true);
  }

  return (
    <View
      style={{
        width: '100%',
        minWidth: 0,
        gap: 12,
        padding: Spacing.three,
        backgroundColor: surface,
        borderRadius: 20,
        borderCurve: 'continuous',
      }}>
      <Text accessibilityRole="header" style={[JourneyType.title, { color: ink }]}>
        Sua tabela de horário
      </Text>
      <Host matchContents={{ vertical: true }} seedColor={accent} style={{ width: '100%' }}>
        <Picker
          accessibilityLabel="Tabela de horário"
          selectedValue={selectedId}
          onValueChange={select}>
          {schedules.map((preset) => (
            <Picker.Item
              key={preset.id}
              value={preset.id}
              label={`${preset.id} · ${clock(preset.flexivel[0])}-${clock(preset.flexivel[1])} (${scheduleDescriptions[preset.id]})`}
            />
          ))}
          <Picker.Item value="custom" label="Personalizada" />
        </Picker>
      </Host>
      <View
        testID="schedule-fields"
        onLayout={({ nativeEvent }) => {
          setGridWidth(nativeEvent.layout.width);
        }}
        style={{
          width: '100%',
          minWidth: 0,
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: fieldGap,
        }}>
        {scheduleFields.map(([key, label]) => (
          <View
            key={key}
            testID={`schedule-field-${key}`}
            style={{ width: fieldWidth, minWidth: 0, gap: 6 }}>
            <Text style={[JourneyType.label, { color: muted }]}>{label}</Text>
            <View style={{ backgroundColor: field, borderRadius: 12, minWidth: 0 }}>
              <TextInput
                accessibilityLabel={label}
                autoCorrect={false}
                autoComplete="off"
                onChangeText={(text) => {
                  edit(key, text);
                }}
                onBlur={() => {
                  setDraft((previous) => ({
                    ...previous,
                    [key]: normalizeScheduleField(previous[key]),
                  }));
                }}
                placeholder="HH:MM"
                placeholderTextColor={JourneyColors.light.muted}
                value={draft[key]}
                style={{
                  color: JourneyColors.light.ink,
                  minWidth: 0,
                  minHeight: 48,
                  padding: 12,
                  fontSize: 14,
                  fontVariant: ['tabular-nums'],
                }}
              />
              {errors[key] ? (
                <Text
                  accessibilityRole="alert"
                  style={{
                    color: PowerCatracaColors.red,
                    fontSize: 14,
                    fontWeight: '700',
                    paddingHorizontal: 12,
                    paddingBottom: 10,
                  }}>
                  {errors[key]}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
      </View>
      {dirty ? <JourneyButton label="Salvar tabela personalizada" onPress={save} /> : null}
      {saveError ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{ color: errorColor }}>
          Não foi possível salvar a tabela de horário neste dispositivo.
        </Text>
      ) : null}
    </View>
  );
}
