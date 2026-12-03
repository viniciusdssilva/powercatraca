import { afterEach, beforeEach, expect, jest, test } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { Linking, Platform } from 'react-native';

import { emptyMarks } from '@/domain/day-marks';
import { useDayMarks } from '@/hooks/use-day-marks';
import { reloadWebMarks } from '@/portal/reload-web';
import { loadDayMarks, saveDayMarks } from '@/storage/journey-storage';

jest.mock('@/storage/journey-storage', () => ({
  loadDayMarks: jest.fn(),
  saveDayMarks: jest.fn(),
}));

jest.mock('@/portal/reload-web', () => ({
  reloadWebMarks: jest.fn(),
}));

const mockLoad = jest.mocked(loadDayMarks);
const mockSave = jest.mocked(saveDayMarks);
const mockFetch = jest.mocked(reloadWebMarks);
const today = '2026-12-03';
const beforeMidnight = new Date(2026, 11, 3, 23, 59, 58);
const afterMidnight = new Date(2026, 11, 4, 0, 0, 1);

beforeEach(() => {
  jest.useFakeTimers({ now: beforeMidnight });
  mockLoad.mockReset().mockReturnValue(emptyMarks);
  mockSave.mockReset();
  mockFetch.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

async function open() {
  const refreshTime = jest.fn();
  const hook = await renderHook(() => useDayMarks(refreshTime));
  await act(() => {
    jest.advanceTimersByTime(1);
  });
  return hook;
}

test('a consulta inicial preserva marcações apagadas manualmente no mesmo dia', async () => {
  mockLoad.mockReturnValue({ marks: [], official: [540], source: 'manual' });
  const { result } = await open();
  const request = result.current.reading;
  if (!request) throw new Error('Consulta inicial ausente.');
  await act(() => {
    result.current.receive(request.id, today, [550]);
  });
  expect(result.current.marks).toEqual([]);
  expect(mockSave).toHaveBeenLastCalledWith(today, {
    marks: [],
    official: [550],
    source: 'manual',
  });
});

test('um evento atrasado de login não altera o estado do novo dia', async () => {
  const { result } = await open();
  const previous = result.current.reading;
  if (!previous) throw new Error('Consulta inicial ausente.');
  await act(() => {
    jest.setSystemTime(afterMidnight);
    result.current.showLogin(previous.id);
  });
  expect(result.current.readingState).toBe('idle');
  expect(previous.controller.signal.aborted).toBe(true);
  await act(() => {
    result.current.reloadMarks();
  });
  const current = result.current.reading;
  expect(current).toMatchObject({ day: '2026-12-04' });
  await act(() => {
    result.current.receive(previous.id, today, [540]);
  });
  expect(result.current.reading).toBe(current);
  expect(mockSave).not.toHaveBeenCalled();
});

function emulateWeb() {
  const platform = jest.replaceProperty(Platform, 'OS', 'web');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: new EventTarget() });
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: Object.assign(new EventTarget(), { visibilityState: 'visible' }),
  });
  return () => {
    platform.restore();
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  };
}

test('a consulta web expira, cancela e permite uma nova tentativa', async () => {
  jest.setSystemTime(new Date(2026, 11, 3, 12));
  const restore = emulateWeb();
  const schedule = jest.spyOn(globalThis, 'setTimeout');
  const clear = jest.spyOn(globalThis, 'clearTimeout');
  mockFetch.mockImplementation(() => new Promise(() => undefined));
  try {
    const { result, unmount } = await open();
    try {
      const signal = mockFetch.mock.calls[0][1];
      await act(() => {
        result.current.reloadMarks();
        jest.advanceTimersByTime(30_000);
      });
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(signal.aborted).toBe(true);
      expect(result.current.readingState).toBe('unavailable');
      await act(() => {
        result.current.reloadMarks();
      });
      expect(mockFetch).toHaveBeenCalledTimes(2);
    } finally {
      await unmount();
    }
    expect(mockFetch.mock.calls[1][1].aborted).toBe(true);
    const deadlines = schedule.mock.results.filter(
      (_, index) => schedule.mock.calls[index][1] === 30_000,
    );
    expect(deadlines).toHaveLength(2);
    expect(clear.mock.calls.some(([timer]) => timer === deadlines[1].value)).toBe(true);
  } finally {
    clear.mockRestore();
    schedule.mockRestore();
    restore();
  }
});

test('revalida a sessão web uma vez ao retornar e preserva uma edição ainda não gravada', async () => {
  const restore = emulateWeb();
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  mockLoad.mockReturnValue({ marks: [520], official: [520], source: 'portal' });
  mockSave.mockImplementationOnce(() => {
    throw new Error('Armazenamento indisponível');
  });
  mockFetch.mockResolvedValueOnce('login').mockResolvedValueOnce([540]);
  try {
    const { result, unmount } = await open();
    try {
      expect(result.current.readingState).toBe('login');
      await act(() => {
        result.current.setDraft('09:15');
      });
      await act(() => {
        result.current.apply();
      });
      expect(result.current.storageError).toMatch(/Não foi possível salvar/);
      await act(() => {
        result.current.authenticate();
      });
      expect(openURL).toHaveBeenCalledTimes(1);
      await act(() => {
        window.dispatchEvent(new Event('focus'));
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(result.current.marks).toEqual([555]);
      expect(result.current.storageError).toBe('');
      expect(mockSave).toHaveBeenLastCalledWith(today, {
        marks: [555],
        official: [540],
        source: 'manual',
      });
    } finally {
      await unmount();
    }
  } finally {
    openURL.mockRestore();
    restore();
  }
});
