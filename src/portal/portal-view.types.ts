export interface PortalViewProps {
  requestId: number;
  day: string;
  concealed: boolean;
  ink: string;
  surface: string;
  onMarks: (requestId: number, day: string, marks: number[]) => void;
  onLogin: (requestId: number) => void;
  onFailure: (requestId: number, issue?: unknown) => void;
}
