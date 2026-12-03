import { Host, Picker } from '@expo/ui';
import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { JourneyButton } from '@/components/journey-button';
import type { JourneyPalette } from '@/constants/theme';

interface PreferredExitPickerProps {
  range: readonly [number, number];
  initialTime: number | null;
  colors: JourneyPalette;
  onSave: (minute: number | null) => boolean;
  onClose: () => void;
}

function within(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function pickerTime(minute: number) {
  return new Date(Date.UTC(2000, 0, 1, 0, minute));
}

export function PreferredExitPicker({
  range,
  initialTime,
  colors,
  onSave,
  onClose,
}: PreferredExitPickerProps) {
  const [start, end] = range;
  const [selected, setSelected] = useState(() => within(initialTime ?? end, start, end));
  const [saveError, setSaveError] = useState(false);
  const hour = Math.floor(selected / 60);
  const firstHour = Math.floor(start / 60);
  const lastHour = Math.floor(end / 60);
  const firstMinute = hour === firstHour ? start % 60 : 0;
  const lastMinute = hour === lastHour ? end % 60 : 59;

  function save(value: number | null) {
    if (onSave(value)) onClose();
    else setSaveError(true);
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Fechar seletor de horário"
          onPress={onClose}
        />
        <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.surface }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            Jornada preferida
          </Text>
          {Platform.OS === 'ios' ? (
            <DateTimePicker
              testID="preferred-exit-time"
              mode="time"
              display="spinner"
              locale="pt_BR"
              timeZoneName="UTC"
              value={pickerTime(selected)}
              minimumDate={pickerTime(start)}
              maximumDate={pickerTime(end)}
              onValueChange={(_, value) => {
                setSelected(within(value.getUTCHours() * 60 + value.getUTCMinutes(), start, end));
              }}
              style={styles.nativePicker}
            />
          ) : (
            <View style={styles.row}>
              <Host style={styles.picker} matchContents={{ vertical: true }}>
                <Picker
                  accessibilityLabel="Hora da saída preferida"
                  selectedValue={String(hour)}
                  onValueChange={(value) => {
                    setSelected(within(Number(value) * 60 + (selected % 60), start, end));
                  }}>
                  {Array.from({ length: lastHour - firstHour + 1 }, (_, index) => {
                    const value = firstHour + index;
                    return (
                      <Picker.Item
                        key={value}
                        value={String(value)}
                        label={String(value).padStart(2, '0')}
                      />
                    );
                  })}
                </Picker>
              </Host>
              <Text style={{ color: colors.ink }}>:</Text>
              <Host style={styles.picker} matchContents={{ vertical: true }}>
                <Picker
                  accessibilityLabel="Minuto da saída preferida"
                  selectedValue={String(selected % 60)}
                  onValueChange={(value) => {
                    setSelected(within(hour * 60 + Number(value), start, end));
                  }}>
                  {Array.from({ length: lastMinute - firstMinute + 1 }, (_, index) => {
                    const value = firstMinute + index;
                    return (
                      <Picker.Item
                        key={value}
                        value={String(value)}
                        label={String(value).padStart(2, '0')}
                      />
                    );
                  })}
                </Picker>
              </Host>
            </View>
          )}
          {saveError ? (
            <Text accessibilityRole="alert" style={{ color: colors.error }}>
              Não foi possível salvar o horário.
            </Text>
          ) : null}
          <View style={[styles.row, styles.actions]}>
            <JourneyButton
              label="OK"
              onPress={() => {
                save(selected);
              }}
            />
            <JourneyButton
              label="Limpar"
              variant="danger"
              onPress={() => {
                save(null);
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#0008',
  },
  dialog: { width: '100%', maxWidth: 360, gap: 12, padding: 20, borderRadius: 20 },
  title: { fontSize: 20, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  actions: { justifyContent: 'center' },
  picker: { flex: 1, minWidth: 70 },
  nativePicker: { width: '100%' },
});
