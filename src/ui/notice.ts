import { create } from 'zustand';

export interface Notice {
  id: number;
  text: string;
}

interface NoticeState {
  notice: Notice | null;
  show(text: string): void;
  hide(): void;
}

/** One short message at a time, announced by screen readers. */
export const useNotice = create<NoticeState>()((set, get) => ({
  notice: null,
  show: (text) => set({ notice: { id: (get().notice?.id ?? 0) + 1, text } }),
  hide: () => set({ notice: null }),
}));
