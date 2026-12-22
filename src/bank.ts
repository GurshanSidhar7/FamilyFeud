import Papa from 'papaparse'
import original from './questions.json'
import { defaults, newGame, type Question, type Config, type Team, type Answer } from './game'
import { code, read, write, remember, url } from './sync/types'
import { local } from './sync/local'
export const bank = () => read<Question[]>('bank', original)
export const used = () => read<string[]>('used', [])
export function markPlayed(q: Question) {
  const seen = used()
  if (!seen.includes(q.prompt)) write('used', [...seen, q.prompt])
}
export const emptyAnswer = (): Answer => ({ text: '', points: 0, aliases: '' })
export const emptyQuestion = (): Question => ({
  id: crypto.randomUUID(),
  category: 'General',
  active: true,
  prompt: '',
  answers: [emptyAnswer(), emptyAnswer()],
})
export function validate(q: Question) {
  const text = (v: unknown, max: number) => typeof v === 'string' && v.trim() && v.length <= max
  if (!q || !text(q.prompt, 180) || !text(q.category, 40) || typeof q.active !== 'boolean')
    return 'Enter a question and category.'
  if (!Array.isArray(q.answers) || q.answers.length < 2 || q.answers.length > 8)
    return 'Include two to eight answers.'
  for (const a of q.answers) {
    if (
      !a ||
      !text(a.text, 70) ||
      !Number.isInteger(a.points) ||
      a.points < 0 ||
      a.points > 9999 ||
      typeof a.aliases !== 'string' ||
      a.aliases.length > 180
    )
      return 'Give each answer text and a whole number of points from 0 to 9999.'
  }
  return ''
}
export function bulk(source: string) {
  return source
    .trim()
    .split(/\n\s*\n/)
    .map((block) => {
      const [prompt, ...lines] = block.trim().split(/\r?\n/)
      const answers = lines.map((line) => {
        const m = line.trim().match(/^(?:- )?(.+?)\s*(?:[—–,:-]|\s)\s*(\d+)$/)
        if (!m) throw Error('Expected an answer and points on “' + line + '”.')
        return { text: m[1].trim(), points: +m[2], aliases: '' }
      })
      return { ...emptyQuestion(), prompt, answers }
    })
}
export function csv(questions: Question[]) {
  return Papa.unparse(
    questions.flatMap((q, i) =>
      q.answers.map((a) => ({
        group: i + 1,
        prompt: q.prompt,
        category: q.category,
        active: q.active,
        ...a,
      })),
    ),
    { escapeFormulae: true },
  )
}
export function fromCsv(source: string) {
  const rows = Papa.parse<Record<string, string>>(source, { header: true, skipEmptyLines: true })
  if (rows.errors.length) throw Error(rows.errors[0].message)
  const qs = new Map<string, Question>()
  for (const r of rows.data) {
    const k = r.group || r.prompt
    if (!qs.has(k))
      qs.set(k, {
        ...emptyQuestion(),
        prompt: r.prompt,
        category: r.category || 'General',
        active: r.active !== 'false',
        answers: [],
      })
    qs.get(k)!.answers.push({
      text: r.text,
      points: r.points?.trim() ? Number(r.points) : NaN,
      aliases: r.aliases || '',
    })
  }
  return [...qs.values()]
}
export function checkPack(value: unknown): Question[] {
  if (!Array.isArray(value) || !value.length) throw Error('No questions found.')
  return value.map((q) => {
    const issue = validate(q)
    if (issue) throw Error(issue)
    return { ...q, id: crypto.randomUUID() }
  })
}
export function shuffle<T>(items: T[]) {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export const team = (n: number): Team => ({
  name: ['Blue Comets', 'Pink Rockets'][n] ?? 'Team ' + (n + 1),
  color: ['#469bff', '#ff527f', '#ffab1e', '#1cceac'][n % 4],
  icon: '',
  players: [],
  captain: '',
})
export const config = (): Config => ({
  title: 'Cousin Showdown',
  event: 'Family game night',
  host: 'Host',
  prize: '',
  teams: [team(0), team(1)],
  matches: [[0, 1]],
  multipliers: [1, 1, 2, 2, 3],
  strikes: 3,
  limit: 0,
  stealPoints: true,
  tiebreak: true,
  deck: [],
  bonus: [],
  target: 200,
  timers: [20, 25],
  practice: false,
})
export async function start(cfg: Config, online = false, password = '') {
  const save = { game: newGame(cfg), history: [] },
    settings = read('settings', defaults)
  let id = code()
  if (online) id = await (await import('./sync/firebase')).createOnline(save, settings, password)
  else {
    while (localStorage.getItem('cs:showdown-' + id + '-save')) id = code()
    await local(id).publish(save, settings)
  }
  const room = { code: id, online }
  remember(room, save.game)
  location.assign(url('host', room))
}
export function practice() {
  const cfg = config()
  cfg.practice = true
  cfg.title = 'Practice studio'
  cfg.multipliers = [1, 2]
  cfg.tiebreak = false
  cfg.teams[0].players = ['Ava', 'Sam']
  cfg.teams[1].players = ['Jay', 'Riya']
  cfg.deck = bulk(
    'Name something you pack for a beach day.\nTowel 40\nSunscreen 30\nSwimsuit 20\nBook 10\n\nName a classic pizza topping.\nPepperoni 45\nCheese 25\nMushrooms 20\nOlives 10',
  )
  return start(cfg)
}
