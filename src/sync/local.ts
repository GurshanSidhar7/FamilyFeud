import { pack, restore, type Archive } from './save'
import { project, type Board, type Save } from '../game'
import { read, write, type Link } from './types'

export function local(code: string): Link {
  const name = 'showdown-' + code,
    saved = name + '-save',
    pub = name + '-board'
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(name)
  const id = crypto.randomUUID()
  function signal(type: string, board?: Board) {
    const packet = { id, type, board, at: Date.now() }
    channel?.postMessage(packet)
    // Also support windows where BroadcastChannel is unavailable.
    if (!channel || !board) write(name + '-ping', packet)
  }
  const unsupported = async (): Promise<never> => {
    throw Error('Use an online room to connect other devices.')
  }
  return {
    uid: id,
    join: unsupported,
    remove: unsupported,
    buzz: unsupported,
    async load() {
      const data = read<Archive | Save | null>(saved, null)
      return data ? restore(data) : null
    },
    async publish(save, settings) {
      const board = project(save.game, settings)
      write(saved, pack(save))
      write(pub, board)
      signal('board', board)
    },
    refresh: () => signal('hello'),
    async close() {
      for (const k of [saved, pub, name + '-ping']) localStorage.removeItem('cs:' + k)
    },
    monitor(e, role) {
      const seen = new Map<string, number>()
      function receive(packet: { type: string; id: string; board?: Board }) {
        if (!packet || packet.id === id) return
        if (packet.board && role === 'tv') e.board(packet.board)
        if (packet.type === 'hello') ping()
        if (packet.type === 'bye') seen.delete(packet.id)
        if ((role === 'tv' && packet.type === 'host') || (role === 'host' && packet.type === 'tv'))
          seen.set(packet.id, Date.now())
        status()
      }
      function status() {
        seen.forEach((time, k) => {
          if (Date.now() - time > 8500) seen.delete(k)
        })
        e.displays(seen.size)
        e.connected(role === 'host' || seen.size > 0)
      }
      function storage(event: StorageEvent) {
        if (event.key === 'cs:' + name + '-ping' && event.newValue) receive(JSON.parse(event.newValue))
        if (event.key === 'cs:' + pub && role === 'tv' && event.newValue)
          e.board(JSON.parse(event.newValue))
      }
      function ping() {
        signal(role)
        status()
      }
      const bye = () => signal('bye')
      if (channel) channel.onmessage = (m) => receive(m.data)
      window.addEventListener('storage', storage)
      window.addEventListener('pagehide', bye)
      if (role === 'tv') {
        const board = read<Board | null>(pub, null)
        if (board) e.board(board)
      }
      signal('hello')
      ping()
      const timer = setInterval(ping, 2400)
      return () => {
        clearInterval(timer)
        bye()
        channel?.close()
        window.removeEventListener('storage', storage)
        window.removeEventListener('pagehide', bye)
      }
    },
  }
}
