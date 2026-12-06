import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { FieldOperationCompletionPayload } from '../api/fieldOperation.api'

type ActionBase = {
  id: string
  operationId: number
  /** Momentul real al apăsării, ISO; serverul îl folosește în locul orei la care ajunge cererea. */
  at: string
  /** Pentru mesaje: „Încep lucrul – Arat, Tarla Nord”. */
  label: string
}

/** O acțiune a operatorului apăsată fără semnal, păstrată pe telefon până la reconectare (T71). */
export type OfflineAction =
  | (ActionBase & { kind: 'start' })
  | (ActionBase & { kind: 'stop'; progress: number })
  | (ActionBase & { kind: 'complete'; payload: FieldOperationCompletionPayload })

export type NewOfflineAction =
  | Omit<Extract<OfflineAction, { kind: 'start' }>, 'id'>
  | Omit<Extract<OfflineAction, { kind: 'stop' }>, 'id'>
  | Omit<Extract<OfflineAction, { kind: 'complete' }>, 'id'>

type OfflineActionsState = {
  items: OfflineAction[]
  enqueue: (action: NewOfflineAction) => void
  remove: (id: string) => void
}

let counter = 0

export const useOfflineActionsStore = create<OfflineActionsState>()(
  persist(
    (set) => ({
      items: [],
      enqueue: (action) =>
        set((state) => ({
          items: [...state.items, { ...action, id: `${Date.now()}-${++counter}` } as OfflineAction],
        })),
      remove: (id) => set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
    }),
    { name: 'offline-actions' }
  )
)
