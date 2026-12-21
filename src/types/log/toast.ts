export type ToastTone = "success" | "error";

export interface Toast {
  id: number;
  key: string | null;
  text: string;
  tone: ToastTone;
  onUndo?: () => void;
}

export type ToastInput = Omit<Toast, "id" | "key"> & { key?: string };
