export type Answer = { text: string; points: number; aliases: string }
export type Question = {
  id: string
  prompt: string
  category: string
  active: boolean
  answers: Answer[]
}
export type Team = { name: string; color: string; icon: string; players: string[]; captain: string }
export type Config = {
  title: string
  event: string
  host: string
  prize: string
  teams: Team[]
  matches: [number, number][]
  multipliers: number[]
  strikes: number
  limit: number
  stealPoints: boolean
  tiebreak: boolean
  deck: Question[]
  bonus: Question[]
  target: number
  timers: number[]
  practice: boolean
}
export type Phase =
  | 'intro'
  | 'round'
  | 'face'
  | 'respond'
  | 'choice'
  | 'guess'
  | 'strike'
  | 'steal'
  | 'award'
  | 'reveal'
  | 'next'
  | 'tie'
  | 'bonus'
  | 'over'
export type Side = 0 | 1
export type Sound =
  | 'theme'
  | 'question'
  | 'correct'
  | 'wrong'
  | 'triple'
  | 'buzz'
  | 'tick'
  | 'steal'
  | 'win'
  | 'suspense'
  | 'victory'
  | 'stop'
export type Settings = {
  master: number
  music: number
  effects: number
  muted: boolean
  reduced: boolean
}
export const defaults: Settings = { master: 75, music: 60, effects: 85, muted: false, reduced: false }
export type Result = { round: number; side: Side; amount: number; prompt: string }
export type Game = {
  cfg: Config
  phase: Phase
  match: number
  round: number
  scores: number[]
  results: Result[]
  side: Side
  turns: number[]
  first: null | { side: Side; rank: number }
  strikes: number
  bank: number
  shown: number[]
  paused: boolean
  blank: boolean
  hidden: boolean
  locked: boolean
  buzzOpen: boolean
  epoch: number
  cue: Sound
  cueId: string
  animation: number
  speed: {
    person: number
    index: number
    until: number
    remaining: number
    picks: number[][]
    names: string[]
  }
}
export type Save = { game: Game; history: Game[] }
export const sides: Side[] = [0, 1]
export const other = (s: Side): Side => (s === 0 ? 1 : 0)
export const teams = (g: Game) => g.cfg.matches[g.match].map((i) => g.cfg.teams[i])
export const tie = (g: Game) => g.round >= g.cfg.multipliers.length
export const question = (g: Game) =>
  g.cfg.deck[g.match * (g.cfg.multipliers.length + Number(g.cfg.tiebreak)) + g.round]
export const factor = (g: Game) => g.cfg.multipliers[g.round] ?? 1
export const leader = (g: Game) =>
  g.scores[0] === g.scores[1] ? null : g.scores[0] > g.scores[1] ? 0 : 1
export const finished = (g: Game) =>
  tie(g) ||
  g.round + 1 >= g.cfg.multipliers.length ||
  (g.cfg.limit > 0 && Math.max(...g.scores) >= g.cfg.limit)
export const bonusDeck = (g: Game) => g.cfg.bonus.slice(g.match * 5, g.match * 5 + 5)
export const speedTotal = (g: Game) =>
  g.speed.picks.reduce(
    (sum, row) => sum + row.reduce((n, a, i) => n + (bonusDeck(g)[i]?.answers[a]?.points ?? 0), 0),
    0,
  )
export function newGame(cfg: Config, match = 0): Game {
  return {
    cfg,
    match,
    phase: 'intro',
    round: 0,
    scores: [0, 0],
    results: [],
    side: 0,
    turns: [0, 0],
    first: null,
    strikes: 0,
    bank: 0,
    shown: [],
    paused: false,
    blank: false,
    hidden: false,
    locked: false,
    buzzOpen: false,
    epoch: 0,
    cue: 'stop',
    cueId: '',
    animation: 0,
    speed: { person: 0, index: 0, until: 0, remaining: 0, picks: [[], []], names: ['', ''] },
  }
}
export type Action =
  | {
      type:
        | 'next'
        | 'miss'
        | 'play'
        | 'pass'
        | 'pause'
        | 'restart'
        | 'skip'
        | 'end'
        | 'switch'
        | 'hide'
        | 'blank'
        | 'lock'
        | 'test'
        | 'all'
        | 'undo'
        | 'timer'
        | 'timeout'
        | 'rematch'
    }
  | { type: 'buzz'; side: Side; turn?: number }
  | { type: 'buzzer'; open: boolean }
  | { type: 'turn'; side: Side; value: number }
  | { type: 'answer' | 'speed'; index: number }
  | { type: 'sound'; sound: Sound }
  | { type: 'edit'; index: number; answer: Answer }
  | { type: 'score'; side: Side; value: number }
  | { type: 'award'; side: Side }
  | { type: 'name'; value: string }

export const canAnswer = (g: Game) => ['respond', 'guess', 'steal'].includes(g.phase)
const validPoints = (x: number) => Number.isSafeInteger(x) && x >= 0 && x <= 999999
export function transition(prev: Game, a: Action, now = Date.now()): Game {
  const g = structuredClone(prev)
  const q = question(g),
    p = g.phase,
    s = g.side,
    b = g.speed
  const sound = (cue: Sound) => {
    g.cue = cue
    g.cueId = crypto.randomUUID()
  }
  function award(winner: Side) {
    g.side = winner
    const amount = g.bank * factor(g)
    g.scores[winner] += amount
    g.results.push({ round: g.round, side: winner, amount, prompt: q.prompt })
    g.phase = 'award'
    g.buzzOpen = false
    sound('win')
  }
  function reset() {
    g.phase = tie(g) ? 'tie' : 'round'
    g.bank = 0
    g.first = null
    g.shown = []
    g.strikes = 0
    g.side = 0
    g.hidden = false
    g.buzzOpen = false
    g.turns = [g.round, g.round]
    sound('question')
  }
  function open() {
    g.phase = 'face'
    g.first = null
    g.buzzOpen = true
    g.epoch++
    sound('suspense')
  }
  function finish() {
    g.phase = 'over'
    g.buzzOpen = false
    b.until = 0
    sound('victory')
  }
  if (g.paused && !['pause', 'blank', 'sound', 'lock', 'hide'].includes(a.type)) return prev
  switch (a.type) {
    case 'undo':
      return prev
    case 'next':
      if (p === 'intro') reset()
      else if (p === 'round' || p === 'tie') open()
      else if (p === 'strike') {
        if (g.strikes >= g.cfg.strikes) {
          g.phase = 'steal'
          g.side = other(s)
          sound('steal')
        } else g.phase = 'guess'
      } else if (p === 'award') g.phase = 'reveal'
      else if (p === 'reveal' && g.shown.length === q.answers.length) g.phase = 'next'
      else if (p === 'next') {
        if (!finished(g)) {
          g.round++
          reset()
        } else if (leader(g) === null && g.cfg.tiebreak && !tie(g)) {
          g.round = g.cfg.multipliers.length
          reset()
        } else if (bonusDeck(g).length === 5 && leader(g) !== null) {
          g.phase = 'bonus'
          g.side = leader(g)!
          sound('theme')
        } else finish()
      } else if (p === 'bonus' && b.index === 5) {
        if (b.person === 0) {
          b.person = 1
          b.index = 0
          b.until = 0
        } else finish()
      } else return prev
      break
    case 'buzzer':
      if (p !== 'face') return prev
      g.epoch++
      g.buzzOpen = a.open
      break
    case 'buzz':
      if (p !== 'face') return prev
      g.buzzOpen = false
      g.side = a.side
      g.phase = 'respond'
      if (a.turn !== undefined) g.turns[a.side] = a.turn
      sound('buzz')
      break
    case 'play':
    case 'pass':
      if (p !== 'choice') return prev
      if (a.type === 'pass') g.side = other(s)
      else g.turns[s]++
      g.phase = 'guess'
      break
    case 'answer':
    case 'miss': {
      const i = a.type === 'answer' ? a.index : -1
      const hit = i >= 0
      if (a.type === 'answer' && (!q.answers[i] || g.shown.includes(i))) return prev
      if (p === 'reveal' && hit) {
        g.shown.push(i)
        sound('correct')
        break
      }
      if (!canAnswer(g)) return prev
      if (hit) {
        g.shown.push(i)
        if (p !== 'steal' || g.cfg.stealPoints) g.bank += q.answers[i].points
        sound('correct')
      } else sound('wrong')
      if (p === 'respond') {
        if (tie(g)) {
          if (hit) award(s)
          else {
            g.turns[s]++
            open()
            sound('wrong')
          }
        } else if (i === 0 || g.first) {
          if (g.first && !hit && g.first.rank === 99) {
            g.turns = g.turns.map((n) => n + 1)
            open()
            sound('wrong')
          } else {
            if (g.first && (!hit || g.first.rank < i)) g.side = g.first.side
            g.phase = 'choice'
            if (g.shown.length === q.answers.length) award(g.side)
          }
        } else {
          g.first = { side: s, rank: hit ? i : 99 }
          g.side = other(s)
        }
      } else if (p === 'steal') award(hit ? s : other(s))
      else {
        g.turns[s]++
        if (!hit) {
          g.strikes++
          g.phase = 'strike'
          if (g.strikes === g.cfg.strikes) sound('triple')
        } else if (g.shown.length === q.answers.length) award(s)
      }
      break
    }
    case 'award':
      if (!['choice', 'guess', 'strike', 'steal', 'respond'].includes(p)) return prev
      award(a.side)
      break
    case 'all':
      if (!['award', 'reveal'].includes(p)) return prev
      g.phase = 'reveal'
      g.shown = q.answers.map((_, i) => i)
      sound('correct')
      break
    case 'edit':
      if (
        g.shown.includes(a.index) ||
        !q.answers[a.index] ||
        !a.answer.text.trim() ||
        !validPoints(a.answer.points)
      )
        return prev
      q.answers[a.index] = a.answer
      break
    case 'turn':
      g.turns[a.side] = a.value
      break
    case 'switch':
      if (!['guess', 'choice', 'respond'].includes(p)) return prev
      g.side = other(s)
      break
    case 'score':
      if (!validPoints(a.value)) return prev
      g.scores[a.side] = a.value
      break
    case 'restart':
    case 'skip':
      if (['over', 'bonus', 'intro', 'award', 'reveal', 'next'].includes(p)) return prev
      if (a.type === 'skip') {
        if (tie(g) || g.round + 1 >= g.cfg.multipliers.length) return prev
        g.round++
      }
      reset()
      break
    case 'end':
      if (p === 'over') return prev
      finish()
      break
    case 'rematch': {
      if (p !== 'over' || g.match + 1 >= g.cfg.matches.length) return prev
      const next = newGame(g.cfg, g.match + 1)
      next.epoch = g.epoch + 1
      next.locked = g.locked
      return next
    }
    case 'name':
      if (p !== 'bonus' || b.until) return prev
      b.names[b.person] = a.value
      break
    case 'timer':
      if (p !== 'bonus' || b.index === 5 || b.until) return prev
      b.until = now + g.cfg.timers[b.person] * 1000
      sound('tick')
      break
    case 'timeout':
      if (p !== 'bonus' || !b.until || now < b.until) return prev
      b.until = 0
      b.index = 5
      sound('wrong')
      break
    case 'speed':
      if (p !== 'bonus' || !b.until || now >= b.until || b.index >= 5) return prev
      if (
        a.index !== -1 &&
        (!bonusDeck(g)[b.index].answers[a.index] || (b.person === 1 && b.picks[0][b.index] === a.index))
      )
        return prev
      b.picks[b.person][b.index++] = a.index
      if (b.index === 5) b.until = 0
      sound(a.index === -1 ? 'tick' : 'correct')
      break
    case 'pause':
      g.paused = !g.paused
      if (p === 'face') g.epoch++
      if (g.paused && b.until) {
        b.remaining = Math.max(b.until - now, 1)
        b.until = 0
      } else if (!g.paused && b.remaining) {
        b.until = now + b.remaining
        b.remaining = 0
      }
      sound('stop')
      break
    case 'sound':
      sound(a.sound)
      break
    case 'blank':
      g.blank = !g.blank
      if (p === 'face') g.epoch++
      break
    case 'hide':
      g.hidden = !g.hidden
      break
    case 'test':
      g.animation++
      sound('correct')
      break
    case 'lock':
      g.locked = !g.locked
      break
  }
  return g
}

export function reduce(save: Save, action: Action): Save {
  const { game, history } = save
  if (action.type === 'undo') {
    if (!history.length || game.paused) return save
    return {
      history: history.slice(0, -1),
      game: {
        ...history.at(-1)!,
        epoch: game.epoch + 1,
        locked: game.locked,
        blank: game.blank,
        hidden: game.hidden,
        cue: 'stop',
        cueId: crypto.randomUUID(),
      },
    }
  }
  const next = transition(game, action)
  if (next === game) return save
  const track = ![
    'sound',
    'test',
    'lock',
    'pause',
    'blank',
    'hide',
    'buzzer',
    'name',
    'timeout',
  ].includes(action.type)
  return { game: next, history: track ? [...history.slice(-11), game] : history }
}

// This is the only game data sent to an audience. Never spread a private game or question here.
export function project(g: Game, settings: Settings = defaults) {
  const q = question(g),
    b = g.speed
  const live = !g.hidden && !['intro', 'round', 'tie', 'over', 'bonus'].includes(g.phase)
  const bonus = g.phase === 'bonus'
  return {
    title: g.cfg.title,
    event: g.cfg.event,
    prize: g.cfg.prize,
    match: g.match + 1,
    teams: teams(g).map(({ name, color, icon }, i) => ({
      name,
      color,
      icon,
      id: g.cfg.matches[g.match][i],
      score: g.scores[i],
    })),
    round: g.round + 1,
    tie: tie(g),
    multiplier: factor(g),
    bank: g.bank * factor(g),
    side: g.side,
    phase: g.phase,
    leader: leader(g),
    strikes: g.strikes,
    max: g.cfg.strikes,
    question: live
      ? q.prompt
      : bonus && !g.hidden && b.until
        ? (bonusDeck(g)[b.index]?.prompt ?? '')
        : '',
    slots: q.answers.map(({ text, points }, i) => (g.shown.includes(i) ? { text, points } : null)),
    paused: g.paused,
    blank: g.blank,
    locked: g.locked,
    buzzOpen: g.phase === 'face' && g.buzzOpen && !g.paused && !g.blank,
    epoch: g.epoch,
    cue: g.cue,
    cueId: g.cueId,
    animation: g.animation,
    settings,
    results: g.results.map(({ round, side, amount }) => ({ round, side, amount })),
    speed: {
      person: b.person,
      index: b.index,
      until: b.until,
      name: b.names[b.person],
      total: g.phase === 'over' || (b.person === 1 && b.index === 5) ? speedTotal(g) : null,
      target: g.cfg.target,
      enabled: bonusDeck(g).length === 5 && b.person === 1 && b.index === 5,
    },
  }
}
export type Board = ReturnType<typeof project>
