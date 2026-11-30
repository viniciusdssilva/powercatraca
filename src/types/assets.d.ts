declare module '*.png' {
  const source: number | { uri: string; width?: number; height?: number };
  export default source;
}
