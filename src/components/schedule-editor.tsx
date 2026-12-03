import { Host, Picker } from '@expo/ui';
import { useState } from 'react';
import { Platform, Text, TextInput, useWindowDimensions, View } from 'react-native';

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
  maskScheduleField,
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
  const { surface, muted, error: errorColor, accent, field } = colors;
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
  const [showPresetMatch, setShowPresetMatch] = useState(false);
  const [errors, setErrors] = useState<ScheduleErrors>({});
  const [saveError, setSaveError] = useState(false);
  const validation = validateSchedule(draft);
  const presetId =
    'config' in validation && validation.config.id !== 'custom' ? validation.config.id : null;

  function applySchedule(next: Schedule) {
    if (next !== config && !onChange(next)) {
      setSaveError(true);
      return;
    }
    setSelectedId(next.id);
    setDraft(scheduleDraft(next));
    setErrors({});
    setSaveError(false);
  }

  function select(id: string) {
    setShowPresetMatch(false);
    const next = id === 'custom' ? custom : schedules.find((preset) => preset.id === id);
    if (next) {
      applySchedule(next);
      return;
    }
    setSelectedId(id);
    setDraft(scheduleDraft(config));
    setErrors({});
    setSaveError(false);
  }

  function save() {
    setSaveError(false);
    if ('errors' in validation) {
      setErrors(validation.errors);
      return;
    }
    applySchedule(validation.config);
  }

  function edit(key: keyof ScheduleDraft, text: string) {
    const nextDraft = { ...draft, [key]: maskScheduleField(text) };
    setDraft(nextDraft);
    const result = validateSchedule(nextDraft);
    if ('config' in result && result.config.id !== 'custom') {
      applySchedule(result.config);
      setShowPresetMatch(true);
      return;
    }
    setShowPresetMatch(false);
    setErrors((previous) => ({ ...previous, [key]: undefined }));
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
      <Text
        accessibilityRole="header"
        style={[JourneyType.sectionTitle, { color: colors.sectionTitle }]}>
        Sua tabela de horário
      </Text>
      <Host
        matchContents={{ vertical: true, horizontal: Platform.OS === 'ios' }}
        seedColor={accent}
        style={
          Platform.OS === 'ios' ? { alignSelf: 'flex-start', maxWidth: '100%' } : { width: '100%' }
        }>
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
                keyboardType="number-pad"
                selectTextOnFocus
                maxLength={5}
                autoCorrect={false}
                autoComplete="off"
                onBlur={() => {
                  setShowPresetMatch(false);
                }}
                onChangeText={(text) => {
                  edit(key, text);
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
      {presetId && showPresetMatch ? (
        <Text accessibilityLiveRegion="polite" style={{ color: muted }}>
          Os valores correspondem à tabela {presetId}
        </Text>
      ) : null}
      {!presetId ? <JourneyButton label="Salvar tabela personalizada" onPress={save} /> : null}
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
