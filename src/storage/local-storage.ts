import { File, Paths } from 'expo-file-system';

function fileFor(key: string, suffix = '') {
  const directory = key === 'daily-marks' ? Paths.cache : Paths.document;
  return new File(directory, `powercatraca-${key}${suffix}.json`);
}

export function readLocal(key: string) {
  const file = fileFor(key);
  const readable = file.exists ? file : fileFor(key, '-previous');
  return readable.exists ? readable.textSync() : null;
}

export function writeLocal(key: string, value: string) {
  const file = fileFor(key);
  const next = fileFor(key, '-next');
  const previous = fileFor(key, '-previous');
  next.writeSync(value);
  if (file.exists) file.moveSync(previous, { overwrite: true });
  next.moveSync(fileFor(key));
}

export function removeLocal(key: string) {
  for (const suffix of ['', '-next', '-previous']) {
    const file = fileFor(key, suffix);
    if (file.exists) file.delete();
  }
}
