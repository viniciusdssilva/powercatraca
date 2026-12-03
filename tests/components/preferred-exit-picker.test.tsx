import { expect, jest, test } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { Platform } from 'react-native';

import { PreferredExitPicker } from '@/components/preferred-exit-picker';
import { JourneyColors } from '@/constants/theme';

jest.mock('@expo/ui', () => {
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Host: ({ children }: PropsWithChildren) => <View>{children}</View>,
    Picker: Object.assign((props: object) => createElement('Picker', props), {
      Item: () => null,
    }),
  };
});

jest.mock('@expo/ui/community/datetime-picker', () => ({
  DateTimePicker: () => null,
}));

test('limita os minutos nas horas de início e fim e permite tentar salvar outra vez', async () => {
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  const onSave = jest.fn<(minute: number | null) => boolean>();
  onSave.mockReturnValueOnce(false).mockReturnValueOnce(true);
  const onClose = jest.fn();
  try {
    await render(
      <PreferredExitPicker
        range={[510, 615]}
        initialTime={585}
        colors={JourneyColors.light}
        onSave={onSave}
        onClose={onClose}
      />,
    );
    const hour = screen.getByLabelText('Hora da saída preferida');
    const minute = screen.getByLabelText('Minuto da saída preferida');
    const save = screen.getByRole('button', { name: 'OK' });

    await fireEvent(hour, 'valueChange', '10');
    expect(minute).toHaveProp('selectedValue', '15');
    await fireEvent.press(save);
    expect(onSave).toHaveBeenLastCalledWith(615);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível salvar o horário.');

    await fireEvent(hour, 'valueChange', '8');
    expect(minute).toHaveProp('selectedValue', '30');
    await fireEvent(minute, 'valueChange', '40');
    await fireEvent.press(save);
    expect(onSave).toHaveBeenLastCalledWith(520);
    expect(onClose).toHaveBeenCalledTimes(1);
  } finally {
    platform.restore();
  }
});
