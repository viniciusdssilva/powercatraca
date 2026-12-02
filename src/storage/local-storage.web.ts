export function readLocal(key: string) {
  return window.localStorage.getItem(`powercatraca-${key}`);
}

export function writeLocal(key: string, value: string) {
  window.localStorage.setItem(`powercatraca-${key}`, value);
}

export function removeLocal(key: string) {
  window.localStorage.removeItem(`powercatraca-${key}`);
}
