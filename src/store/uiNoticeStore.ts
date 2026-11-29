import { create } from 'zustand'

export type UiNoticeTone = 'error' | 'warning' | 'info' | 'success'

export type UiNotice = {
  id: number
  tone: UiNoticeTone
  message: string
}

type UiNoticeState = {
  notice: UiNotice | null
  showNotice: (tone: UiNoticeTone, message: string, durationMs?: number) => void
  clearNotice: () => void
}

let seq = 0
const timers = new Map<number, number>()

export const useUiNoticeStore = create<UiNoticeState>((set) => ({
  notice: null,
  showNotice: (tone, message, durationMs = 7000) => {
    const id = ++seq
    for (const timer of timers.values()) window.clearTimeout(timer)
    timers.clear()
    set({ notice: { id, tone, message } })
    if (durationMs > 0) {
      const timer = window.setTimeout(() => {
        timers.delete(id)
        set((state) => (state.notice?.id === id ? { notice: null } : state))
      }, durationMs)
      timers.set(id, timer)
    }
  },
  clearNotice: () => {
    for (const timer of timers.values()) window.clearTimeout(timer)
    timers.clear()
    set({ notice: null })
  },
}))

export function showNotice(tone: UiNoticeTone, message: string, durationMs?: number) {
  useUiNoticeStore.getState().showNotice(tone, message, durationMs)
}
