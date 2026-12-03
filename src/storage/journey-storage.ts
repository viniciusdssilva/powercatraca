import { emptyMarks, type DayMarks } from '@/domain/day-marks';
import { formatMarks, parseMarks, schedules } from '@/domain/journey';
import type { Schedule } from '@/domain/motor';
import {
  scheduleDraft,
  scheduleFields,
  validateSchedule,
  type ScheduleDraft,
} from '@/domain/schedule';

import { readLocal, removeLocal, writeLocal } from './local-storage';

const marksKey = 'daily-marks';
const scheduleKey = 'schedule';

function readRecord(key: string): Record<string, unknown> | null {
  const raw = readLocal(key);
  // Two texts of at most 4096 characters plus JSON fields fit within this limit.
  if (raw === null || raw.length > 10_000) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === 'object' && !Array.isArray(value)) return { ...value };
  } catch {
    // Invalid local data is ignored.
  }
  return null;
}

export function loadDayMarks(day: string, { removeInvalid = true } = {}): DayMarks {
  const value = readRecord(marksKey);
  if (value?.day !== day) {
    if (removeInvalid) removeLocal(marksKey);
    return emptyMarks;
  }
  const { marks, official, source } = value;
  if (
    typeof marks === 'string' &&
    (official === null || typeof official === 'string') &&
    (source === 'portal' || source === 'manual' || source === 'service-toggle')
  ) {
    try {
      return {
        marks: parseMarks(marks),
        official: official === null ? null : parseMarks(official),
        source,
      };
    } catch {
      // Invalid data for today is treated as an empty day.
    }
  }
  if (removeInvalid) removeLocal(marksKey);
  return emptyMarks;
}

export function saveDayMarks(day: string, record: DayMarks) {
  writeLocal(
    marksKey,
    JSON.stringify({
      day,
      marks: formatMarks(record.marks),
      official: record.official === null ? null : formatMarks(record.official),
      source: record.source,
    }),
  );
}

export interface ScheduleSettings {
  active: Schedule;
  custom: Schedule | null;
}

export const defaultScheduleSettings: ScheduleSettings = { active: schedules[0], custom: null };

function isScheduleDraft(value: unknown): value is ScheduleDraft {
  return Boolean(
    value &&
    typeof value === 'object' &&
    scheduleFields.every(([key]) => {
      const fields: Record<string, unknown> = { ...value };
      return typeof fields[key] === 'string';
    }),
  );
}

export function loadScheduleSettings(): ScheduleSettings {
  const value = readRecord(scheduleKey);
  if (!value) return defaultScheduleSettings;
  const candidate = isScheduleDraft(value.custom) ? validateSchedule(value.custom) : null;
  const storedSchedule = candidate && 'config' in candidate ? candidate.config : null;
  const custom = storedSchedule?.id === 'custom' ? storedSchedule : null;
  const active =
    value.active === 'custom'
      ? storedSchedule
      : schedules.find((preset) => preset.id === value.active);
  return { active: active ?? defaultScheduleSettings.active, custom };
}

export function saveScheduleSettings({ active, custom }: ScheduleSettings) {
  writeLocal(
    scheduleKey,
    JSON.stringify({ active: active.id, custom: custom && scheduleDraft(custom) }),
  );
}

const preferredExitKey = 'preferred-exit';

export function loadPreferredExit(): number | null {
  const saved = readLocal(preferredExitKey);
  if (saved === null || !/^\d{1,4}$/.test(saved)) return null;
  const minute = Number(saved);
  return minute < 1440 ? minute : null;
}

export function savePreferredExit(minute: number | null) {
  writeLocal(preferredExitKey, minute === null ? '' : String(minute));
}
