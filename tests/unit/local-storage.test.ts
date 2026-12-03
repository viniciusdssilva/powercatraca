import { beforeEach, expect, jest, test } from '@jest/globals';

import { readLocal, removeLocal, writeLocal } from '../../src/storage/local-storage';

const mockFiles = new Map<string, string>();
const mockPreferences = new Map<string, string>();
const mockMoveTarget = jest.fn<(target: string) => void>();
const mockWrite = jest.fn((key: string, value: string) => {
  mockPreferences.set(key, value);
});

jest.mock('expo', () => ({
  requireNativeModule: () => ({
    read: (key: string) => mockPreferences.get(key) ?? null,
    write: mockWrite,
  }),
}));

jest.mock('expo-file-system', () => ({
  Paths: { document: 'documents', cache: 'cache' },
  File: class {
    private readonly uri: string;

    constructor(directory: string, file: string) {
      this.uri = `${directory}/${file}`;
    }

    get exists() {
      return mockFiles.has(this.uri);
    }

    textSync() {
      return mockFiles.get(this.uri);
    }

    writeSync(value: string) {
      mockFiles.set(this.uri, value);
    }

    moveSync(destination: {
      textSync(): string | undefined;
      writeSync(value: string): void;
      uri: string;
    }) {
      mockMoveTarget(destination.uri);
      const value = this.textSync();
      if (value === undefined) throw new Error('Arquivo ausente');
      destination.writeSync(value);
      this.delete();
    }

    delete() {
      mockFiles.delete(this.uri);
    }
  },
}));

beforeEach(() => {
  mockFiles.clear();
  mockPreferences.clear();
  mockMoveTarget.mockReset();
});

test('migra a preferência anterior e só apaga a cópia antiga após a gravação privada', () => {
  const legacy = 'documents/powercatraca-preferred-exit-previous.json';
  mockFiles.set(legacy, '1125');
  mockWrite.mockImplementationOnce(() => {
    throw new Error('Falha ao gravar');
  });
  expect(() => readLocal('preferred-exit')).toThrow('Falha ao gravar');
  expect(mockFiles.get(legacy)).toBe('1125');
  expect(readLocal('preferred-exit')).toBe('1125');
  expect(mockFiles.has(legacy)).toBe(false);
  expect(mockPreferences.get('preferred-exit')).toBe('1125');
});

test('recupera a última marcação confirmada se a troca de arquivo for interrompida', () => {
  writeLocal('daily-marks', '09:00');
  mockMoveTarget.mockImplementation((target) => {
    if (target === 'cache/powercatraca-daily-marks.json') throw new Error('Interrompido');
  });
  expect(() => {
    writeLocal('daily-marks', '09:30');
  }).toThrow('Interrompido');
  expect(readLocal('daily-marks')).toBe('09:00');
  mockMoveTarget.mockReset();
  writeLocal('daily-marks', '09:45');
  expect(readLocal('daily-marks')).toBe('09:45');
  removeLocal('daily-marks');
  expect(readLocal('daily-marks')).toBeNull();
  expect(mockFiles.size).toBe(0);
});
