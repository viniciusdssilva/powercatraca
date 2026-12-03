/**
 * @jest-environment jsdom
 */
import { expect, test } from '@jest/globals';

import { readLocal, removeLocal, writeLocal } from '../../src/storage/local-storage.web';

test('guarda dados no navegador sem substituir nem remover chaves de outro app', () => {
  window.localStorage.setItem('daily-marks', 'independente');
  writeLocal('daily-marks', 'marcação');
  writeLocal('schedule', 'tabela');
  expect(readLocal('daily-marks')).toBe('marcação');
  expect(readLocal('schedule')).toBe('tabela');
  removeLocal('daily-marks');
  expect(readLocal('daily-marks')).toBeNull();
  expect(readLocal('schedule')).toBe('tabela');
  expect(window.localStorage.getItem('daily-marks')).toBe('independente');
});
