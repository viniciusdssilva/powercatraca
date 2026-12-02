import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Linking } from 'react-native';

import {
  applyManualMarks,
  emptyMarks,
  matchesOfficial,
  receiveOfficialMarks,
  type DayMarks,
} from '@/domain/day-marks';
import { formatMarks, parseMarks, toggleServiceExit } from '@/domain/journey';
import { localDay, portalMarksUrl, PortalSequenceError } from '@/portal/cedserj';
import { reloadWebMarks } from '@/portal/reload-web';
import { loadDayMarks, saveDayMarks } from '@/storage/journey-storage';

interface Reading {
  id: number;
  day: string;
  replaceManual: boolean;
  controller: AbortController;
}

type ReadingState = 'idle' | 'loading' | 'login' | 'success' | 'failed' | 'review';

export function useDayMarks(refreshTime: () => void) {
  const [record, setRecord] = useState(emptyMarks);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState('');
  const [ready, setReady] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);
  const [readingState, setReadingState] = useState<ReadingState>('idle');
  const [portalLogin, setPortalLogin] = useState(false);
  const activeDay = useRef('');
  const pending = useRef<Reading | null>(null);
  const serial = useRef(0);
  const current = useRef(emptyMarks);
  const retryOnReturn = useRef<{ replaceManual: boolean; armed: boolean } | null>(null);

  const commit = useCallback(
    (day: string, next: DayMarks) => {
      try {
        saveDayMarks(day, next);
        setStorageError('');
      } catch {
        setStorageError('Não foi possível salvar as marcações neste dispositivo.');
      }
      current.current = next;
      setRecord(next);
      setDraft(formatMarks(next.marks));
      refreshTime();
    },
    [refreshTime],
  );

  const syncDay = useCallback(
    (day: string) => {
      if (day === activeDay.current) return;
      activeDay.current = day;
      pending.current?.controller.abort();
      pending.current = null;
      retryOnReturn.current = null;
      setReading(null);
      setReadingState('idle');
      setPortalLogin(false);
      setError('');
      let saved = emptyMarks;
      try {
        saved = loadDayMarks(day);
        setStorageError('');
      } catch {
        setStorageError('Não foi possível abrir as marcações salvas neste dispositivo.');
      }
      current.current = saved;
      setRecord(saved);
      setDraft(formatMarks(saved.marks));
      refreshTime();
    },
    [refreshTime],
  );

  const finishReading = useCallback((request: Reading, state: ReadingState) => {
    if (pending.current !== request) return false;
    pending.current = null;
    request.controller.abort();
    setReading(null);
    setPortalLogin(false);
    setReadingState(state);
    return true;
  }, []);

  const fail = useCallback(
    (id: number, issue?: unknown) => {
      const request = pending.current;
      if (request?.id !== id) return;
      if (issue instanceof PortalSequenceError) {
        if (finishReading(request, 'review')) setError(issue.message);
      } else if (finishReading(request, 'failed') && process.env.EXPO_OS === 'web') {
        retryOnReturn.current = { replaceManual: request.replaceManual, armed: false };
      }
    },
    [finishReading],
  );

  const receive = useCallback(
    (request: Reading, incoming: number[]) => {
      const today = localDay(new Date());
      if (request.day !== today) {
        syncDay(today);
        return;
      }
      if (!finishReading(request, 'success')) return;
      // Read the latest writes from another tab before merging an automatic fetch.
      let saved = current.current;
      if (process.env.EXPO_OS === 'web') {
        try {
          const persisted = loadDayMarks(today);
          if (persisted !== emptyMarks) saved = persisted;
        } catch {
          // The in-memory copy is still available.
        }
      }
      commit(today, receiveOfficialMarks(saved, incoming, request.replaceManual));
    },
    [commit, finishReading, syncDay],
  );

  const beginReading = useCallback(
    (replaceManual: boolean) => {
      const day = localDay(new Date());
      syncDay(day);
      if (pending.current) return;
      retryOnReturn.current = null;
      setError('');
      setReadingState('loading');
      const request: Reading = {
        id: ++serial.current,
        day,
        replaceManual,
        controller: new AbortController(),
      };
      pending.current = request;
      if (process.env.EXPO_OS !== 'web') {
        setReading(request);
        return;
      }
      const timeout = setTimeout(() => {
        fail(request.id);
      }, 30000);
      void reloadWebMarks(day, request.controller.signal)
        .then((incoming) => {
          if (incoming === 'login') {
            if (finishReading(request, 'login'))
              retryOnReturn.current = { replaceManual, armed: false };
          } else receive(request, incoming);
        })
        .catch((issue: unknown) => {
          fail(request.id, issue);
        })
        .finally(() => {
          clearTimeout(timeout);
        });
    },
    [fail, finishReading, receive, syncDay],
  );

  useEffect(() => {
    const start = setTimeout(() => {
      beginReading(false);
      setReady(true);
    }, 0);
    return () => {
      clearTimeout(start);
      pending.current?.controller.abort();
      pending.current = null;
    };
  }, [beginReading]);

  useEffect(() => {
    if (process.env.EXPO_OS !== 'web') return;
    function retry() {
      const previous = retryOnReturn.current;
      if (document.visibilityState === 'visible' && previous?.armed)
        beginReading(previous.replaceManual);
    }
    document.addEventListener('visibilitychange', retry);
    return () => {
      document.removeEventListener('visibilitychange', retry);
    };
  }, [beginReading]);

  const receivePortal = useCallback(
    (id: number, day: string, incoming: number[]) => {
      const request = pending.current;
      if (request?.id === id && request.day === day) receive(request, incoming);
    },
    [receive],
  );
  const showLogin = useCallback((id: number) => {
    if (pending.current?.id === id) setPortalLogin(true);
  }, []);

  function apply() {
    if (!ready || pending.current) return;
    const day = localDay(new Date());
    if (day !== activeDay.current) {
      syncDay(day);
      return;
    }
    try {
      const edited = parseMarks(draft);
      commit(day, applyManualMarks(current.current, edited));
      setError('');
      if (readingState === 'success') setReadingState('idle');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Não foi possível ler as marcações.');
    }
  }

  function changeServiceExit(index: number) {
    if (!ready || pending.current) return;
    const day = localDay(new Date());
    if (day !== activeDay.current) {
      syncDay(day);
      return;
    }
    try {
      const previous = current.current;
      if (formatMarks(parseMarks(draft)) !== formatMarks(previous.marks)) {
        setError('Aplique as edições das marcações antes de alterar a Saída a Serviço.');
        return;
      }
      const next = toggleServiceExit(previous.marks, index);
      const source =
        previous.source === 'manual'
          ? 'manual'
          : matchesOfficial(next, previous.official)
            ? 'portal'
            : 'service-toggle';
      commit(day, { ...previous, marks: next, source });
      setError('');
    } catch {
      setError('Corrija e aplique as edições antes de alterar a Saída a Serviço.');
    }
  }

  function reloadMarks() {
    Keyboard.dismiss();
    beginReading(true);
  }

  function openPortalExternally() {
    const url = portalMarksUrl(localDay(new Date()));
    const retry = retryOnReturn.current;
    if (retry) retry.armed = true;
    void Linking.openURL(url).catch(() => {
      if (retry) retry.armed = false;
      setError('Não foi possível abrir o site do CEDSERJ.');
    });
  }

  return {
    marks: record.marks,
    manualColor: record.source === 'manual',
    conflict:
      record.source !== 'portal' &&
      record.official !== null &&
      !matchesOfficial(record.marks, record.official),
    draft,
    setDraft,
    error,
    storageError,
    ready,
    reading,
    readingState,
    portalLogin,
    syncDay,
    apply,
    changeServiceExit,
    reloadMarks,
    openPortalExternally,
    receive: receivePortal,
    fail,
    showLogin,
  };
}
