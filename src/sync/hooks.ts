import { useEffect, useState } from 'react'
import { type Link, type People, type Winner, type Room, key, enabled } from './types'
import type { Board } from '../game'
import { local } from './local'
export function useRoom(room: Room, role: 'host' | 'tv' | 'guest', password = '') {
  const [link, set] = useState<Link>(),
    [board, show] = useState<Board>(),
    [error, fail] = useState(''),
    [connected, status] = useState(false)
  const [people, members] = useState<People>({}),
    [winner, buzz] = useState<Winner | null>(null),
    [displays, count] = useState(0)
  useEffect(() => {
    let stopped = false,
      release = () => {},
      unsubscribe = () => {}
    async function connect() {
      if (room.online && !enabled) throw Error('Online Mode needs Firebase configuration.')
      const l = room.online
        ? await (await import('./firebase')).online(room.code, password, role === 'tv')
        : local(room.code)
      if (stopped) return
      unsubscribe = l.monitor(
        { board: show, connected: status, members, winner: buzz, displays: count, error: fail },
        role,
      )
      set(l)
    }
    async function start() {
      try {
        if (role !== 'host') {
          await connect()
          return
        }
        if (!navigator.locks) throw Error('Open the host using localhost or HTTPS in a current browser.')
        await navigator.locks.request('cs-' + key(room), { ifAvailable: true }, async (lock) => {
          if (!lock)
            throw Error(
              'This room is already being hosted in another tab. Close that tab before resuming.',
            )
          await connect()
          if (!stopped)
            await new Promise<void>((resolve) => {
              release = resolve
            })
        })
      } catch (e) {
        if (!stopped) fail(e instanceof Error ? e.message : 'Connection failed.')
      }
    }
    void start()
    return () => {
      stopped = true
      unsubscribe()
      release()
    }
  }, [room.code, room.online, role, password])
  return { link, board, error, connected, people, winner, displays }
}
