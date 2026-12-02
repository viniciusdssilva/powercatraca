import { Pressable, StyleSheet, Text } from 'react-native';

import { PowerCatracaColors } from '@/constants/theme';

interface JourneyButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

export function JourneyButton({ label, onPress, disabled }: JourneyButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: 48,
    maxWidth: '100%',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: PowerCatracaColors.green,
  },
  label: {
    color: PowerCatracaColors.lightGreen,
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
  },
  pressed: { transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.55 },
});
