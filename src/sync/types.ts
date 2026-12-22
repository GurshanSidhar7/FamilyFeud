import type { Board, Save, Settings } from '../game'

export type Member = { name: string; role: 'player' | 'viewer' | 'tv'; team: number }
export type People = Record<string, Member>
export type Winner = { uid: string; epoch: number }
export type Room = { code: string; online: boolean }
export type Link = {
  publish: (save: Save, settings: Settings) => Promise<void>
  monitor: (
    events: {
      board: (b: Board) => void
      connected: (online: boolean) => void
      error: (message: string) => void
      members: (people: People) => void
      winner: (w: Winner | null) => void
      displays: (n: number) => void
    },
    role: 'host' | 'tv' | 'guest',
  ) => () => void
  load: () => Promise<Save | null>
  refresh: () => void
  remove: (uid: string) => Promise<void>
  join: (m: Member) => Promise<void>
  buzz: (epoch: number) => Promise<boolean>
  close: () => Promise<void>
  uid: string
}
const env = import.meta.env
export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: env.VITE_FIREBASE_DATABASE_URL,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
}
export const emulator = import.meta.env.DEV && env.VITE_LOCAL_EMULATORS === 'true'
export const enabled = emulator || Object.values(firebaseConfig).every((v) => v?.trim())
export const key = (r: Room) => (r.online ? 'online-' : 'local-') + r.code
export const url = (path: string, r: Room) =>
  '/' + path + '?' + (r.online ? 'room' : 'local') + '=' + r.code
export function code() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => alphabet[n % 32]).join('')
}
export function read<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem('cs:' + name) ?? 'null') ?? fallback
  } catch {
    return fallback
  }
}
export function write(name: string, value: unknown) {
  localStorage.setItem('cs:' + name, JSON.stringify(value))
}
export type SavedRoom = Room & { title: string; when: number; practice: boolean }
export function saves() {
  return read<SavedRoom[]>('saves', [])
}
export function remember(r: Room, g: Save['game']) {
  write('saves', [
    { ...r, title: g.cfg.title, practice: g.cfg.practice, when: Date.now() },
    ...saves().filter((s) => key(s) !== key(r)),
  ])
}
export function forget(r: Room) {
  write(
    'saves',
    saves().filter((s) => key(s) !== key(r)),
  )
}
