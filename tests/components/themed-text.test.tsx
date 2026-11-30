import { expect, test } from '@jest/globals';
import { render, screen } from '@testing-library/react-native';

import { ThemedText } from '@/components/themed-text';

test('renders the text supplied to the component', async () => {
  await render(<ThemedText>Infrastructure ready</ThemedText>);
  expect(screen.getByText('Infrastructure ready')).toBeOnTheScreen();
});
