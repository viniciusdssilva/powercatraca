export interface PortalViewProps {
  requestId: number;
  day: string;
  interactive: boolean;
  concealed: boolean;
  ink: string;
  surface: string;
  onMarks: (requestId: number, day: string, marks: number[]) => void;
  onCancel: (requestId: number) => void;
  onLogin: (requestId: number) => void;
  onFailure: (requestId: number, issue?: unknown) => void;
}
