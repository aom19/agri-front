import { create } from 'zustand'

type ConnectionState = {
  /** Fals când browserul e offline sau ultima cerere n-a primit răspuns (T71). */
  online: boolean
  setOnline: (online: boolean) => void
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  setOnline: (online) => set((state) => (state.online === online ? state : { online })),
}))
