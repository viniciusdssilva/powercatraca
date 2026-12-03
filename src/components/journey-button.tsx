import { Pressable, StyleSheet, Text } from 'react-native';

import { PowerCatracaColors } from '@/constants/theme';

interface JourneyButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'danger';
}

export function JourneyButton({
  label,
  onPress,
  disabled,
  variant = 'primary',
}: JourneyButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'danger' && styles.danger,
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
  danger: { backgroundColor: PowerCatracaColors.red },
  label: {
    color: PowerCatracaColors.lightGreen,
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
  },
  pressed: { transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.55 },
});
