import { useState, useEffect } from 'react'
import { Monitor, Globe2, ArrowRight, Plus, Shuffle, ChevronUp, Trash2 } from 'lucide-react'
import { bank, used, config, team, start, shuffle } from '../bank'
import { enabled } from '../sync/types'
import { BoardView } from './TV'
import { newGame, project, type Config, type Question, type Team, sides } from '../game'
import { Field, Num, Check, Header, message } from './shared'
const steps = ['Game details', 'Teams', 'Format', 'TV check']
function TeamCard({
  t,
  index,
  set,
  drop,
}: {
  t: Team
  index: number
  set: (t: Team) => void
  drop?: () => void
}) {
  const [name, edit] = useState('')
  const patch = (v: Partial<Team>) => set({ ...t, ...v })
  const roster = (players: string[]) =>
    patch({ players, captain: players.includes(t.captain) ? t.captain : '' })
  function add() {
    if (!name.trim()) return
    roster([...t.players, name.trim()])
    edit('')
  }
  return (
    <section className="panel stack" style={{ borderTop: '4px solid ' + t.color }}>
      <div className="row between">
        <h3>Team {index + 1}</h3>
        {drop && <button onClick={drop}>Remove team</button>}
      </div>
      <div className="row">
        <div className="grow">
          <Field label="Team name" value={t.name} change={(name) => patch({ name })} max={26} />
        </div>
        <label>
          Colour
          <input type="color" value={t.color} onChange={(e) => patch({ color: e.target.value })} />
        </label>
        <div className="w-18">
          <Field
            label="Icon"
            placeholder="⭐"
            max={4}
            value={t.icon}
            change={(icon) => patch({ icon })}
          />
        </div>
      </div>
      {t.players.map((v, i) => (
        <div className="row" key={i}>
          <input
            aria-label={'Player ' + (i + 1)}
            value={v}
            maxLength={24}
            onChange={(e) => roster(t.players.map((n, j) => (i === j ? e.target.value : n)))}
          />
          <button
            title="Move up"
            disabled={!i}
            onClick={() => {
              const a = [...t.players]
              a.splice(i, 1)
              a.splice(i - 1, 0, v)
              roster(a)
            }}
          >
            <ChevronUp />
          </button>
          <button title="Remove player" onClick={() => roster(t.players.filter((_, j) => j !== i))}>
            <Trash2 />
          </button>
        </div>
      ))}
      <div className="row">
        <input
          aria-label="Player name"
          placeholder="Player name (optional)"
          value={name}
          maxLength={24}
          onKeyDown={(e) => {
            if (e.key === 'Enter') add()
          }}
          onChange={(e) => edit(e.target.value)}
        />
        <button onClick={add}>
          <Plus /> Add
        </button>
      </div>
      {!!t.players.length && (
        <label>
          Captain
          <select value={t.captain} onChange={(e) => patch({ captain: e.target.value })}>
            <option value="">No captain</option>
            {t.players.map((n, i) => (
              <option key={i}>{n}</option>
            ))}
          </select>
        </label>
      )}
    </section>
  )
}
export function Setup() {
  const [step, go] = useState(0),
    [cfg, set] = useState(config),
    [online, mode] = useState(false),
    [password, pw] = useState('')
  const [pool, refreshBank] = useState(bank),
    [seen] = useState(used),
    [cat, category] = useState(''),
    [repeat, allow] = useState(false)
  const [auto, random] = useState(true),
    [bonus, extra] = useState(false),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  const [names, list] = useState('')
  useEffect(() => {
    function reload(event: StorageEvent) {
      if (event.key !== 'cs:bank') return
      refreshBank(bank())
      set((prev) => ({ ...prev, deck: [], bonus: [] }))
      go((n) => Math.min(n, 2))
      warn('The bank changed in another window. Review your selections.')
    }
    window.addEventListener('storage', reload)
    return () => window.removeEventListener('storage', reload)
  }, [])
  const patch = (v: Partial<Config>) => set({ ...cfg, ...v })
  const eligible = pool.filter((q) => q.active && (repeat || !seen.includes(q.prompt)))
  const unique = eligible.filter((q, i) => eligible.findIndex((x) => x.prompt === q.prompt) === i)
  const available = unique.filter((q) => !cfg.bonus.includes(q) && (!cat || cat === q.category))
  const need = cfg.matches.length * (cfg.multipliers.length + Number(cfg.tiebreak))
  const bonusCount = 5 * cfg.matches.length
  const valid =
    (!bonus || cfg.bonus.length === bonusCount) &&
    (auto
      ? available.length >= need
      : cfg.deck.length === need && cfg.deck.every((q) => available.includes(q)))
  const [planned, plan] = useState<Question[]>([])
  function select(q: Question, key: 'deck' | 'bonus') {
    const chosen = cfg[key]
    patch({ [key]: chosen.includes(q) ? chosen.filter((t) => t !== q) : [...chosen, q] })
  }
  function next() {
    warn('')
    if (!step && !cfg.title.trim()) return warn('Enter a title.')
    if (step === 1 && cfg.teams.some((t) => !t.name.trim() || t.players.some((n) => !n.trim())))
      return warn('Fill in the team and player names.')
    if (
      step === 1 &&
      new Set(cfg.teams.map((t) => t.name.trim().toLowerCase())).size !== cfg.teams.length
    )
      return warn('Give each team a different name.')
    if (step === 1 && cfg.matches.some((m) => m[0] === m[1]))
      return warn('Choose two different teams for each match.')
    if (step === 2) {
      if (!valid) return warn('Check the available survey count and your selections.')
      plan(auto ? shuffle(available).slice(0, need) : cfg.deck)
    }
    if (step < 3) {
      go(step + 1)
      window.scrollTo(0, 0)
      return
    }
    wait(true)
    start({ ...cfg, deck: planned }, online, password).catch((err) => {
      warn(message(err))
      wait(false)
    })
  }
  return (
    <div className="page narrow">
      <Header title="New game" />
      <div className="steps">
        {steps.map((name, i) => (
          <span className={i <= step ? 'active' : ''} key={name}>
            {i + 1} · {name}
          </span>
        ))}
      </div>
      <div className="panel stack">
        <h1>{steps[step]}</h1>
        {step === 0 && (
          <>
            <div className="cols">
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  disabled={v && !enabled}
                  className={'mode ' + (online === v ? 'selected' : '')}
                  onClick={() => mode(v)}
                >
                  {v ? <Globe2 /> : <Monitor />}
                  <strong>{v ? 'Online Mode' : 'Local Mode'}</strong>
                  <small>
                    {v
                      ? enabled
                        ? 'Room code & phone buzzers'
                        : 'Requires Firebase setup'
                      : 'One laptop & a TV · Offline ready'}
                  </small>
                </button>
              ))}
            </div>
            <div className="cols">
              <Field label="Game title" value={cfg.title} change={(title) => patch({ title })} />
              <Field label="Event name" value={cfg.event} change={(event) => patch({ event })} />
              <Field label="Host name" value={cfg.host} change={(host) => patch({ host })} />
              <Field
                label="Grand prize (optional)"
                value={cfg.prize}
                change={(prize) => patch({ prize })}
              />
              <Num
                label="Matches"
                min={1}
                max={12}
                value={cfg.matches.length}
                change={(n) =>
                  patch({
                    bonus: [],
                    deck: [],
                    matches: Array.from({ length: n }, (_, i) => cfg.matches[i] ?? [0, 1]),
                  })
                }
              />
              {online && (
                <Field label="Room password (optional)" value={password} type="password" change={pw} />
              )}
            </div>
          </>
        )}
        {step === 1 && (
          <>
            <p>
              Players are optional. You can call on people in person
              {online ? ' or let them join by phone' : ''}.
            </p>
            <div className="cols">
              {cfg.teams.map((t, i) => (
                <TeamCard
                  key={i}
                  t={t}
                  index={i}
                  set={(v) => patch({ teams: cfg.teams.map((x, j) => (j === i ? v : x)) })}
                  drop={
                    cfg.teams.length > 2
                      ? () =>
                          patch({
                            teams: cfg.teams.filter((_, j) => j !== i),
                            matches: cfg.matches.map(() => [0, 1]),
                          })
                      : undefined
                  }
                />
              ))}
            </div>
            <div>
              <button onClick={() => patch({ teams: [...cfg.teams, team(cfg.teams.length)] })}>
                <Plus /> Add team
              </button>
            </div>
            <details>
              <summary>Random team generator</summary>
              <textarea
                value={names}
                onChange={(e) => list(e.target.value)}
                placeholder="Enter names separated by commas or new lines"
              />
              <button
                disabled={!names.trim()}
                onClick={() => {
                  const players = shuffle(
                    names
                      .split(/[,\n]/)
                      .map((s) => s.trim().slice(0, 24))
                      .filter(Boolean),
                  )
                  if (
                    cfg.teams.some((t) => t.players.length) &&
                    !confirm('Replace the existing rosters?')
                  )
                    return
                  patch({
                    teams: cfg.teams.map((t, i) => ({
                      ...t,
                      players: players.filter((_, j) => j % cfg.teams.length === i),
                      captain: '',
                    })),
                  })
                }}
              >
                <Shuffle /> Distribute names
              </button>
            </details>
            {cfg.matches.map((m, i) => (
              <div key={i} className="row">
                Match {i + 1}
                {sides.map((k) => (
                  <select
                    key={k}
                    aria-label={'Match ' + (i + 1) + ' side ' + (k + 1)}
                    value={m[k]}
                    onChange={(e) => {
                      const matches = structuredClone(cfg.matches)
                      matches[i][k] = +e.target.value
                      patch({ matches })
                    }}
                  >
                    {cfg.teams.map((t, j) => (
                      <option key={j} value={j}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
            ))}
          </>
        )}
        {step === 2 && (
          <>
            <div className="cols">
              <Num
                label="Rounds per match"
                value={cfg.multipliers.length}
                min={1}
                max={20}
                change={(n) =>
                  patch({ multipliers: Array.from({ length: n }, (_, i) => cfg.multipliers[i] ?? 3) })
                }
              />
              <Num
                label="Strike limit"
                value={cfg.strikes}
                min={1}
                max={6}
                change={(strikes) => patch({ strikes })}
              />
              <Num
                label="Score limit · 0 for highest score"
                value={cfg.limit}
                change={(limit) => patch({ limit })}
              />
              <label>
                Category
                <select
                  value={cat}
                  onChange={(e) => {
                    category(e.target.value)
                    patch({ deck: [] })
                  }}
                >
                  <option value="">All categories</option>
                  {[...new Set(pool.map((q) => q.category))].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="row wrap">
              {cfg.multipliers.map((m, i) => (
                <div className="w-22" key={i}>
                  <Num
                    label={'R' + (i + 1) + ' ×'}
                    value={m}
                    min={1}
                    max={10}
                    change={(n) =>
                      patch({ multipliers: cfg.multipliers.map((x, j) => (i === j ? n : x)) })
                    }
                  />
                </div>
              ))}
            </div>
            <Check
              label="Include the steal answer’s points"
              value={cfg.stealPoints}
              change={(stealPoints) => patch({ stealPoints })}
            />
            <Check
              label="Reserve one sudden-death tiebreaker per match"
              value={cfg.tiebreak}
              change={(tiebreak) => patch({ tiebreak })}
            />
            <Check
              label="Allow previously played questions"
              value={repeat}
              change={(v) => {
                allow(v)
                patch({ deck: [], bonus: [] })
              }}
            />
            <Check
              label="Randomly select questions"
              value={auto}
              change={(v) => {
                random(v)
                patch({ deck: [] })
              }}
            />
            <p className={available.length < need ? 'error' : ''}>
              {available.length} available · {need} needed across all matches.{' '}
              <a href="/bank" target="_blank">
                Manage bank
              </a>
            </p>
            {!auto && (
              <QuestionList
                list={available}
                max={need}
                chosen={cfg.deck}
                select={(q) => select(q, 'deck')}
              />
            )}
            <Check
              label="Two-player speed round"
              value={bonus}
              change={(v) => {
                extra(v)
                patch({ bonus: [] })
              }}
            />
            {bonus && (
              <>
                <p>Select five separate bonus surveys per match, in play order.</p>
                <QuestionList
                  list={unique.filter((q) => !cfg.deck.includes(q))}
                  max={bonusCount}
                  chosen={cfg.bonus}
                  select={(q) => select(q, 'bonus')}
                />
                <div className="cols">
                  <Num
                    label="Target"
                    min={1}
                    value={cfg.target}
                    change={(target) => patch({ target })}
                  />
                  {sides.map((i) => (
                    <Num
                      key={i}
                      label={'Player ' + (i + 1) + ' seconds'}
                      value={cfg.timers[i]}
                      min={5}
                      max={300}
                      change={(n) => patch({ timers: cfg.timers.map((x, j) => (i === j ? n : x)) })}
                    />
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {step === 3 && (
          <>
            <p>
              Connect the TV and choose <b>Extend display</b> so your answers stay private. In the
              studio, launch the TV window, move it to the second screen, enable sound and test
              fullscreen before the first round.
            </p>
            <CheckList />
            <details>
              <summary>Preview TV lobby</summary>
              <BoardView b={project(newGame({ ...cfg, deck: planned }))} />
            </details>
            {cfg.matches.map((m, i) => (
              <h3 key={i}>
                {i + 1} · {cfg.teams[m[0]].name} vs {cfg.teams[m[1]].name}
              </h3>
            ))}
            <details>
              <summary>Review {planned.length} selected questions</summary>
              {planned.map((q, i) => (
                <p key={i}>
                  {i + 1}. {q.prompt}
                </p>
              ))}
            </details>
            <p>The studio opens in the lobby. Start when everyone is ready.</p>
          </>
        )}
        {error && <p className="error">{error}</p>}
        <div className="row between">
          <button
            disabled={busy}
            onClick={() => {
              if (!step) location.assign('/')
              else {
                warn('')
                go(step - 1)
              }
            }}
          >
            Back
          </button>
          <button className="primary" disabled={busy || (step === 2 && !valid)} onClick={next}>
            {busy ? 'Creating…' : step === 3 ? 'Open host studio' : 'Continue'}
            <ArrowRight />
          </button>
        </div>
      </div>
    </div>
  )
}
function CheckList() {
  return (
    <div>
      {['TV connected in extended mode', 'Team names confirmed', 'Questions checked'].map((t) => (
        <label key={t} className="row check">
          <input type="checkbox" />
          {t}
        </label>
      ))}
    </div>
  )
}
function QuestionList({
  list,
  max,
  chosen,
  select,
}: {
  list: Question[]
  max: number
  chosen: Question[]
  select: (q: Question) => void
}) {
  return (
    <div>
      <b>
        {chosen.length} / {max} · Select in order
      </b>
      <div className="scroll">
        {list.map((q) => (
          <label key={q.id} className="row check">
            <input
              type="checkbox"
              checked={chosen.includes(q)}
              disabled={!chosen.includes(q) && chosen.length >= max}
              onChange={() => select(q)}
            />
            {chosen.includes(q) ? chosen.indexOf(q) + 1 + '. ' : ''}
            {q.prompt}
          </label>
        ))}
      </div>
    </div>
  )
}
