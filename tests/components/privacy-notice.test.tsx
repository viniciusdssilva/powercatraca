import { expect, jest, test } from '@jest/globals';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PrivacyNotice } from '@/components/privacy-notice';
import { JourneyColors } from '@/constants/theme';

test('rola após medir o texto expandido e cancela a rolagem ao recolher a seção', async () => {
  jest.useFakeTimers();
  const scroll = jest.fn();
  try {
    await render(
      <PrivacyNotice
        colors={JourneyColors.light}
        onOpenPortal={jest.fn()}
        onExpandedLayout={scroll}
      />,
    );
    const disclosure = screen.getByRole('button', { name: /Privacidade e Segurança/ });
    const panel = screen.getByTestId('privacy-notice');
    const layout = { nativeEvent: { layout: { x: 0, y: 300, width: 200, height: 160 } } };
    await fireEvent.press(disclosure);
    await fireEvent(panel, 'layout', layout);
    await act(() => {
      jest.advanceTimersByTime(20);
    });
    expect(scroll).toHaveBeenCalledWith(300, 160);

    await fireEvent.press(disclosure);
    await fireEvent.press(disclosure);
    await fireEvent(panel, 'layout', layout);
    await fireEvent.press(disclosure);
    await act(() => {
      jest.advanceTimersByTime(20);
    });
    expect(scroll).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});
