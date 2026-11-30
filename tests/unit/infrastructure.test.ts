import { expect, test } from '@jest/globals';

test('executes TypeScript in Node without React Native', () => {
  const value: { message: string } = { message: 'Infrastructure ready' };
  expect(value.message).toBe('Infrastructure ready');
  expect(typeof window).toBe('undefined');
});
