import { requireNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';

function privatePreferences() {
  return requireNativeModule<{
    read(key: string): string | null;
    write(key: string, value: string): void;
  }>('PowerCatracaStorage');
}

function fileFor(key: string, suffix = '') {
  const directory = key === 'daily-marks' ? Paths.cache : Paths.document;
  return new File(directory, `powercatraca-${key}${suffix}.json`);
}

function readLegacyFile(key: string) {
  const file = fileFor(key);
  const readable = file.exists ? file : fileFor(key, '-previous');
  return readable.exists ? readable.textSync() : null;
}

export function readLocal(key: string) {
  if (key === 'daily-marks') return readLegacyFile(key);
  const preferences = privatePreferences();
  const stored = preferences.read(key);
  if (stored !== null) {
    removeLegacyFiles(key);
    return stored;
  }
  const previous = readLegacyFile(key);
  if (previous !== null) {
    preferences.write(key, previous);
    removeLegacyFiles(key);
  }
  return previous;
}

export function writeLocal(key: string, value: string) {
  if (key !== 'daily-marks') {
    privatePreferences().write(key, value);
    removeLegacyFiles(key);
    return;
  }
  const file = fileFor(key);
  const next = fileFor(key, '-next');
  const previous = fileFor(key, '-previous');
  next.writeSync(value);
  if (file.exists) file.moveSync(previous, { overwrite: true });
  next.moveSync(fileFor(key));
}

export function removeLocal(key: 'daily-marks') {
  removeLegacyFiles(key);
}

function removeLegacyFiles(key: string) {
  for (const suffix of ['', '-next', '-previous']) {
    const file = fileFor(key, suffix);
    if (file.exists) file.delete();
  }
}
