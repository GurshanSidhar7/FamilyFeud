import type { Config, Game, Save } from '../game'

// Undo snapshots usually reference the same pack. Persist each distinct version once,
// including old versions when the host edits a live answer.
type Snapshot = Omit<Game, 'cfg'> & { config: number }
export type Archive = { packs: Config[]; states: Snapshot[] }
export function pack(save: Save): Archive {
  const packs: Config[] = []
  const keys = new Map<string, number>()
  const states = [save.game, ...save.history].map(({ cfg, ...game }) => {
    const key = JSON.stringify(cfg)
    if (!keys.has(key)) {
      keys.set(key, packs.length)
      packs.push(cfg)
    }
    return { ...game, config: keys.get(key)! }
  })
  return { packs, states }
}
export function restore(data: Archive | Save): Save {
  if ('game' in data) return data
  const [game, ...history] = data.states.map(({ config, ...snapshot }) => ({
    ...snapshot,
    cfg: data.packs[config],
  }))
  return { game, history }
}
