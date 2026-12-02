import { formatMarks } from './journey';

export type MarksSource = 'portal' | 'manual' | 'service-toggle';

export interface DayMarks {
  marks: readonly number[];
  official: readonly number[] | null;
  source: MarksSource;
}

export const emptyMarks: DayMarks = { marks: [], official: null, source: 'portal' };

export function matchesOfficial(marks: readonly number[], official: readonly number[] | null) {
  return official !== null && formatMarks(marks) === formatMarks(official);
}

export function applyManualMarks(current: DayMarks, marks: readonly number[]): DayMarks {
  return {
    ...current,
    marks,
    source: matchesOfficial(marks, current.official) ? 'portal' : 'manual',
  };
}

export function receiveOfficialMarks(
  current: DayMarks,
  official: readonly number[],
  replaceManual: boolean,
): DayMarks {
  if (replaceManual || !current.marks.length || current.source === 'portal') {
    return { marks: official, official, source: 'portal' };
  }
  return { ...current, official };
}
