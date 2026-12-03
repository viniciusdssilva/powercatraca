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
import {
  localDay,
  portalMarksUrl,
  PortalRequestError,
  PortalSequenceError,
} from '@/portal/cedserj';
import { reloadWebMarks } from '@/portal/reload-web';
import { loadDayMarks, saveDayMarks } from '@/storage/journey-storage';

type ReadingIntent = 'automatic' | 'reload' | 'authenticate';

interface Reading {
  id: number;
  day: string;
  intent: ReadingIntent;
  controller: AbortController;
}

type ReadingState = 'idle' | 'loading' | 'login' | 'success' | 'failed' | 'unavailable' | 'review';

const marksReadError = 'Não foi possível abrir as marcações salvas neste dispositivo.';

export function useDayMarks(refreshTime: () => void) {
  const [initial] = useState(() => {
    if (process.env.EXPO_OS === 'web') return { day: '', record: emptyMarks, error: '' };
    const day = localDay(new Date());
    try {
      const record = loadDayMarks(day, { removeInvalid: false });
      return { day: record === emptyMarks ? '' : day, record, error: '' };
    } catch {
      return { day: '', record: emptyMarks, error: marksReadError };
    }
  });
  const [record, setRecord] = useState(initial.record);
  const [draft, setDraft] = useState(() => formatMarks(initial.record.marks));
  const [invalidDraft, setInvalidDraft] = useState(false);
  const [incompleteTimes, setIncompleteTimes] = useState<readonly string[] | null>(null);
  const [error, setError] = useState('');
  const [storageError, setStorageError] = useState(initial.error);
  const [ready, setReady] = useState(Boolean(initial.day));
  const [reading, setReading] = useState<Reading | null>(null);
  const [readingState, setReadingState] = useState<ReadingState>('idle');
  const activeDay = useRef(initial.day);
  const pending = useRef<Reading | null>(null);
  const serial = useRef(0);
  const current = useRef(initial.record);
  const retryOnReturn = useRef<ReadingIntent | null>(null);
  const session = useRef<'unknown' | 'login-required' | 'verified'>('unknown');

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
      setInvalidDraft(false);
      setIncompleteTimes(null);
      setError('');
      let saved = emptyMarks;
      try {
        saved = loadDayMarks(day);
        setStorageError('');
      } catch {
        setStorageError(marksReadError);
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
    setReadingState(state);
    return true;
  }, []);

  const fail = useCallback(
    (id: number, issue?: unknown) => {
      const request = pending.current;
      if (request?.id !== id) return;
      if (issue instanceof PortalSequenceError) {
        const today = localDay(new Date());
        if (request.day !== today) {
          syncDay(today);
          return;
        }
        session.current = 'verified';
        if (finishReading(request, 'review')) setIncompleteTimes(issue.times);
        return;
      }
      const state =
        request.intent === 'reload' && session.current === 'verified' ? 'failed' : 'unavailable';
      if (finishReading(request, state)) {
        if (issue instanceof PortalRequestError) setError(issue.message);
        else if (state === 'unavailable') {
          setError('Não foi possível consultar o CEDSERJ. Toque em Reler para tentar novamente.');
        }
      }
    },
    [finishReading, syncDay],
  );

  const receive = useCallback(
    (request: Reading, incoming: number[]) => {
      const today = localDay(new Date());
      if (request.day !== today) {
        syncDay(today);
        return;
      }
      if (!finishReading(request, 'success')) return;
      session.current = 'verified';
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
      commit(today, receiveOfficialMarks(saved, incoming, request.intent === 'reload'));
    },
    [commit, finishReading, syncDay],
  );

  const beginReading = useCallback(
    (intent: ReadingIntent) => {
      const day = localDay(new Date());
      syncDay(day);
      if (pending.current) return;
      retryOnReturn.current = null;
      setError('');
      setInvalidDraft(false);
      setIncompleteTimes(null);
      setReadingState('loading');
      const request: Reading = {
        id: ++serial.current,
        day,
        intent,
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
          if (pending.current !== request) return;
          if (incoming === 'login') {
            session.current = 'login-required';
            finishReading(request, 'login');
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
      beginReading('automatic');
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
      if (document.visibilityState === 'visible' && previous) beginReading(previous);
    }
    document.addEventListener('visibilitychange', retry);
    window.addEventListener('focus', retry);
    return () => {
      document.removeEventListener('visibilitychange', retry);
      window.removeEventListener('focus', retry);
    };
  }, [beginReading]);

  const receivePortal = useCallback(
    (id: number, day: string, incoming: number[]) => {
      const request = pending.current;
      if (request?.id === id && request.day === day) receive(request, incoming);
    },
    [receive],
  );
  const showLogin = useCallback(
    (id: number) => {
      const request = pending.current;
      if (request?.id !== id) return;
      session.current = 'login-required';
      if (request.intent !== 'authenticate') finishReading(request, 'login');
    },
    [finishReading],
  );
  const cancelAuthentication = useCallback(
    (id: number) => {
      const request = pending.current;
      if (request?.id === id) {
        finishReading(request, session.current === 'login-required' ? 'login' : 'unavailable');
      }
    },
    [finishReading],
  );

  function apply() {
    if (!ready || pending.current) return;
    const day = localDay(new Date());
    if (day !== activeDay.current) {
      syncDay(day);
      return;
    }
    setIncompleteTimes(null);
    setError('');
    if (readingState === 'success' || readingState === 'review') setReadingState('idle');
    let edited: number[];
    try {
      edited = parseMarks(draft);
    } catch {
      setInvalidDraft(true);
      return;
    }
    setInvalidDraft(false);
    commit(day, applyManualMarks(current.current, edited));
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
    beginReading('reload');
  }

  function openPortalExternally() {
    void Linking.openURL(portalMarksUrl(localDay(new Date()))).catch(() => {
      setError('Não foi possível abrir o site do CEDSERJ.');
    });
  }

  function authenticate() {
    Keyboard.dismiss();
    if (process.env.EXPO_OS !== 'web') {
      beginReading('authenticate');
      return;
    }
    retryOnReturn.current = 'authenticate';
    const url = portalMarksUrl(localDay(new Date()));
    void Linking.openURL(url).catch(() => {
      retryOnReturn.current = null;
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
    invalidDraft,
    incompleteTimes,
    error,
    storageError,
    ready,
    reading,
    readingState,
    portalLogin: reading?.intent === 'authenticate',
    syncDay,
    apply,
    changeServiceExit,
    reloadMarks,
    openPortalExternally,
    receive: receivePortal,
    fail,
    showLogin,
    cancelAuthentication,
    authenticate,
  };
}
