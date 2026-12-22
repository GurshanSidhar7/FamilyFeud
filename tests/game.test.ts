import { describe, it, expect } from 'vitest'
import { config, csv, fromCsv, validate, bulk } from '../src/bank'
import questions from '../src/questions.json'
import { newGame, project, reduce, transition, speedTotal, type Action, type Game } from '../src/game'
const game = () =>
  newGame({ ...config(), deck: structuredClone(questions), multipliers: [2], strikes: 2 })
function move(g: Game, ...actions: (Action | number | string)[]) {
  return actions.reduce<Game>(
    (prev, a) =>
      transition(
        prev,
        typeof a === 'string'
          ? ({ type: a } as Action)
          : typeof a === 'number'
            ? { type: 'answer', index: a }
            : a,
        1000,
      ),
    g,
  )
}
const face = () => move(game(), 'next', 'next', { type: 'buzz', side: 0 })
const steal = () => move(face(), 0, 'play', 'miss', 'next', 'miss', 'next')
describe('surveys', () => {
  it('contains 16 approved six-answer boards totaling 100 each', () => {
    expect(questions).toHaveLength(16)
    for (const q of questions) {
      expect(validate(q)).toBe('')
      expect(q.answers).toHaveLength(6)
      expect(q.answers.reduce((n, a) => n + a.points, 0)).toBe(100)
    }
  })
  it('round trips CSV including apostrophes and commas', () => {
    const list = fromCsv(csv(questions))
    list.forEach((q, i) => expect({ ...q, id: questions[i].id }).toEqual(questions[i]))
  })
  it('accepts custom totals and rejects missing answers, fractional and negative points', () => {
    const [q] = bulk('Name a colour\nBlue — 12\nRed 42')
    expect(validate(q)).toBe('')
    q.answers[0].points = -1
    expect(validate(q)).toBeTruthy()
    q.answers[0].points = 0.3
    expect(validate(q)).toBeTruthy()
    q.answers.pop()
    expect(validate(q)).toBeTruthy()
  })
})
describe('host state machine', () => {
  it('opens only in a live face-off and resets each epoch', () => {
    const g = move(game(), 'next', 'next')
    expect(project(g).buzzOpen).toBe(true)
    expect(project(move(g, 'pause')).buzzOpen).toBe(false)
    expect(project(move(g, 'blank')).buzzOpen).toBe(false)
    expect(move(g, { type: 'buzzer', open: true }).epoch).toBe(g.epoch + 1)
    expect(project(face()).buzzOpen).toBe(false)
  })
  it('keeps all private data off the wire', () => {
    const g = face()
    g.cfg.deck[0].answers[0].aliases = 'confidential'
    const safe = JSON.stringify(project(g))
    for (const q of questions) for (const a of q.answers) expect(safe).not.toContain(a.text)
    const shown = JSON.stringify(project(move(g, 0)))
    expect(shown).toContain('Talk to themselves')
    expect(shown).not.toContain('confidential')
    expect(shown).not.toContain(questions[1].prompt)
    expect(project(move(g, 'hide')).question).toBe('')
  })
  it('resolves top, alternate, missed and rotated face-offs', () => {
    expect(move(face(), 0).phase).toBe('choice')
    expect(move(face(), 2, 1).side).toBe(1)
    expect(move(face(), 1, 3).side).toBe(0)
    expect(move(face(), 'miss', 4).side).toBe(1)
    expect(move(face(), 'miss', 'miss').phase).toBe('face')
    expect(move(face(), 0, 'pass').side).toBe(1)
  })
  it('ignores duplicate answers and blocks premature advancement', () => {
    const g = move(face(), 0, 'play')
    expect(move(g, 0, 'next')).toEqual(g)
    expect(move(g, 1, 2, 3, 4, 5).scores).toEqual([200, 0])
    expect(move(g, 'miss').phase).toBe('strike')
  })
  it('awards one multiplied bank after a successful steal', () => {
    expect(steal().phase).toBe('steal')
    const won = move(steal(), 1)
    expect(won.scores).toEqual([0, 102])
    const reveal = move(won, { type: 'award', side: 0 }, 'next', 'next')
    expect(reveal.phase).toBe('reveal')
    expect(move(reveal, 2, 'all', 'next', 'next').scores).toEqual([0, 102])
    expect(move(reveal, 'all', 'next', 'next').phase).toBe('over')
  })
  it('supports failed steals, house rule and score corrections', () => {
    expect(move(steal(), 'miss').scores).toEqual([54, 0])
    const g = steal()
    g.cfg.stealPoints = false
    expect(move(g, 1).scores).toEqual([0, 54])
    expect(move(g, { type: 'score', side: 1, value: 123 }).scores).toEqual([0, 123])
    expect(move(g, { type: 'score', side: 1, value: -123 }).scores).toEqual([0, 0])
  })
  it('resolves a sudden death tie and skips it when disabled', () => {
    const g = move(steal(), 'miss', { type: 'score', side: 1, value: 54 }, 'all', 'next')
    expect(move(g, 'next').phase).toBe('tie')
    expect(move(g, 'next', 'next', { type: 'buzz', side: 0 }, 1).scores).toEqual([77, 54])
    g.cfg.tiebreak = false
    expect(move(g, 'next').phase).toBe('over')
  })
  it('restores from a JSON save and undoes an award', () => {
    const s = reduce({ game: steal(), history: [] }, { type: 'answer', index: 3 })
    const undo = reduce(JSON.parse(JSON.stringify(s)), { type: 'undo' })
    expect(undo.game.scores).toEqual([0, 0])
    expect(undo.game.phase).toBe('steal')
  })
  it('runs a timed bonus, prevents duplicates and hides first-player answers', () => {
    const g = steal()
    g.cfg.bonus = questions.slice(5, 10)
    const start = move(g, 'miss', 'all', 'next', 'next', 'timer')
    expect(start.phase).toBe('bonus')
    const pick = { type: 'speed', index: 0 } as const
    const second = move(start, pick, pick, pick, pick, pick, 'next', 'timer')
    expect(move(second, pick)).toBe(second)
    expect(JSON.stringify(project(second))).not.toContain('When are you getting married?')
    expect(project(second).speed.total).toBeNull()
    const done = transition(second, { type: 'timeout' }, 50000)
    expect(project(done).speed.total).toBe(speedTotal(done))
    expect(move(done, 'next').phase).toBe('over')
  })
})

import { pack, restore } from '../src/sync/save'
it('persists one copy of a pack, keeping changes undoable after a refresh', () => {
  const start = { game: face(), history: [] }
  const s = reduce(
    reduce(start, { type: 'edit', index: 0, answer: { text: 'Changed', points: 33, aliases: '' } }),
    { type: 'answer', index: 0 },
  )
  expect(pack(s).packs).toHaveLength(2)
  expect(restore(JSON.parse(JSON.stringify(pack(s))))).toEqual(s)
})
it('locks out delayed presses after pause or blanking and resumes play', () => {
  const g = move(game(), 'next', 'next')
  const resumed = move(g, 'pause', 'pause')
  expect(resumed.epoch).toBeGreaterThan(g.epoch)
  expect(project(resumed).buzzOpen).toBe(true)
  expect(project(move(resumed, 'blank')).buzzOpen).toBe(false)
})
it('moves to a new pair and an unused deck in the next match', () => {
  const g = move(steal(), 'miss', 'all', 'next', 'next')
  g.cfg.matches.push([1, 0])
  const next = move(g, 'rematch')
  expect(next.match).toBe(1)
  expect(next.scores).toEqual([0, 0])
  expect(project(move(next, 'next', 'next')).question).toBe(questions[2].prompt)
})
