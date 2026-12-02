export interface Schedule {
  id: string;
  flexivel: [number, number];
  almoco: [number, number] | null;
  jornada: number;
  max: number;
}
export interface Motor {
  ultimaMarcacao: number;
  dentro: boolean;
  multaAlmoco: number;
  duracaoAlmoco: number;
  credito: (saida?: number) => number | null;
  saidaPara: (duracao: number) => number | null;
}
export function catraca(marcacoes: readonly number[], config: Schedule): Motor;
