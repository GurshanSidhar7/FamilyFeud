import { useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  Tv,
  Pause,
  Play,
  Undo2,
  Users,
  SlidersHorizontal,
  Radio,
  Lock,
  Unlock,
  X,
  Pencil,
  ChevronRight,
  Copy,
} from 'lucide-react'
import {
  bonusDeck,
  type Action,
  type Game,
  type Side,
  type Save,
  type Answer,
  canAnswer,
  question,
  teams,
  project,
  reduce,
  leader,
  finished,
  tie,
  factor,
  sides,
  speedTotal,
} from '../game'
import { useRoom } from '../sync/hooks'
import { type Room, type People, type Link, type Winner, url, remember, forget } from '../sync/types'
import { BoardView, Scores } from './TV'
import { markPlayed } from '../bank'
import { sounds } from '../audio'
import { Header, Modal, Status, Num, Field, usePrefs, message, useClock } from './shared'
type Send = (a: Action) => void
function roster(g: Game, people: People, i: Side) {
  const t = teams(g)[i]
  return [
    ...t.players,
    ...Object.values(people)
      .filter((m) => m.role === 'player' && m.team === g.cfg.matches[g.match][i])
      .map((m) => m.name),
  ]
}
function prompt(g: Game, name: string) {
  const t = teams(g)[g.side].name
  switch (g.phase) {
    case 'intro':
      return [
        'Welcome, ' + g.cfg.host,
        'Launch the TV, test sound and fullscreen, then introduce the teams.',
        'Start match',
      ]
    case 'round':
    case 'tie':
      return [
        tie(g) ? 'Sudden death' : 'Bring one player from each team forward',
        'Read the question aloud. Open the buzzers when both players are ready.',
        'Start face-off',
      ]
    case 'face':
      return ['Who buzzed first?', 'Call on the first buzzer. Choose a team below to judge manually.']
    case 'respond':
      return [
        name + ' · ' + t,
        g.first
          ? 'Can you beat that answer? Select their answer, or mark a miss.'
          : 'What’s your answer? Pick the closest match below. Number one wins immediately.',
      ]
    case 'choice':
      return [t + ' wins the face-off', 'Would you like to play this board or pass to the other team?']
    case 'guess':
      return [name + ' · ' + t, 'Ask for another answer. Reveal the closest match or give a strike.']
    case 'strike':
      return [
        'Strike ' + g.strikes + ' of ' + g.cfg.strikes,
        g.strikes >= g.cfg.strikes
          ? 'Give the other team one chance to steal.'
          : 'Call on the next player.',
        g.strikes >= g.cfg.strikes ? 'Offer steal' : 'Continue',
      ]
    case 'steal':
      return [
        t + ' can steal',
        'Talk it over. What’s your final answer? A miss gives the bank back to the other team.',
      ]
    case 'award':
      return [
        t + ' wins ' + g.bank * factor(g) + ' points',
        'Celebrate, then reveal the rest of the board. The scores are locked.',
        'Review board',
      ]
    case 'reveal':
      return [
        'Reveal the rest',
        'Turn over any remaining answers. They add no points.',
        g.shown.length === question(g).answers.length ? 'Complete round' : '',
      ]
    case 'next':
      return [
        'Round complete',
        'Read out the scores and bring up the next players.',
        !finished(g)
          ? 'Next round'
          : leader(g) === null && g.cfg.tiebreak && !tie(g)
            ? 'Tiebreaker'
            : leader(g) !== null && g.cfg.bonus.length
              ? 'Start speed round'
              : 'Show results',
      ]
    case 'bonus':
      return [
        'Speed round · ' + t,
        'Ask five questions. Pick the matching answer, or pass. The second player must give different answers.',
      ]
    case 'over':
      return [
        leader(g) === null ? 'It’s a tie!' : teams(g)[leader(g)!].name + ' wins!',
        'Congratulations! ' + g.cfg.prize,
      ]
  }
}
function launch(r: Room) {
  window.open(url('display', r), '_blank', 'popup,width=1280,height=720,noopener')
}
export function Host({ room }: { room: Room }) {
  const { link, error, connected, displays, people, winner } = useRoom(room, 'host')
  const { prefs, adjust } = usePrefs()
  const [save, set] = useState<Save>(),
    [problem, fail] = useState(''),
    [modal, open] = useState('')
  const [editing, edit] = useState(-1),
    [pending, setPending] = useState(false)
  const current = useRef<Save | undefined>(undefined)
  const g = save?.game
  useEffect(() => {
    if (!link) return
    link
      .load()
      .then((s) => {
        if (!s) throw Error('No saved game here. Return to the menu and choose a saved room.')
        current.current = s
        set(s)
      })
      .catch((e) => fail(message(e)))
  }, [link])
  useEffect(() => {
    if (!save || !link) return
    let stale = false
    setPending(true)
    link
      .publish(save, prefs)
      .then(() => {
        if (stale) return
        setPending(false)
        remember(room, save.game)
        if (!save.game.cfg.practice) {
          if (!['intro', 'round', 'tie', 'over', 'bonus'].includes(save.game.phase))
            markPlayed(question(save.game))
          if (save.game.phase === 'bonus' && save.game.speed.until)
            markPlayed(bonusDeck(save.game)[save.game.speed.index])
        }
      })
      .catch((e) => {
        if (!stale) fail('Save failed. ' + message(e))
      })
    return () => {
      stale = true
    }
  }, [save, prefs, link])
  function send(a: Action) {
    if (!current.current || !connected || problem) return
    const next = reduce(current.current, a)
    current.current = next
    set(next)
  }
  const active = g ? roster(g, people, g.side) : []
  const person = g ? active[g.turns[g.side] % active.length] || 'Next player' : ''
  const [heading, hint, next] = g ? prompt(g, person) : []
  useEffect(() => {
    if (!g) return
    function hotkey(e: KeyboardEvent) {
      if (
        !g ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        document.querySelector('dialog[open]') ||
        (e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')
      )
        return
      const k = e.key.toLowerCase()
      if (/^[1-8]$/.test(k)) send({ type: 'answer', index: +k - 1 })
      else if (k === 'x') send({ type: 'miss' })
      else if (k === 'u') send({ type: 'undo' })
      else if (k === 'm') adjust({ muted: !prefs.muted })
      else if (k === 'n' && next) send({ type: 'next' })
      else if (k === ' ') {
        e.preventDefault()
        send({ type: 'pause' })
      }
    }
    window.addEventListener('keydown', hotkey)
    return () => window.removeEventListener('keydown', hotkey)
  })
  if (error || problem || !g || !link)
    return (
      <div className="page narrow">
        <Header title="Host studio" />
        <div className="panel stack">
          <p>{error || problem || 'Opening studio…'}</p>
          {(error || problem) && <button onClick={() => location.reload()}>Retry</button>}
        </div>
      </div>
    )
  const q = question(g),
    p = g.phase,
    b = project(g, prefs),
    ts = teams(g),
    allow = canAnswer(g)
  const confirmAction = (action: Action, label: string) => {
    if (confirm(label + '?')) {
      open('')
      send(action)
    }
  }
  return (
    <div className="page studio">
      <Header title={g.cfg.practice ? 'Practice studio' : 'Host studio'}>
        {room.online && (
          <button onClick={() => open('Room')}>
            <Users />
            {room.code} · {Object.keys(people).length}
          </button>
        )}
        <button className="primary" onClick={() => launch(room)}>
          <Tv /> Launch TV Display
        </button>
      </Header>
      <div className="row wrap bar">
        <Status on={connected}>
          {!connected ? 'Reconnecting…' : pending ? 'Saving…' : room.online ? 'Online' : 'Local'}
        </Status>
        <Status on={!!displays}>{displays ? displays + ' TV connected' : 'TV offline'}</Status>
        <span className="grow" />
        <button disabled={!save.history.length || g.paused} onClick={() => send({ type: 'undo' })}>
          <Undo2 /> Undo
        </button>
        <button onClick={() => send({ type: 'pause' })}>
          {g.paused ? (
            <>
              <Play /> Resume
            </>
          ) : (
            <>
              <Pause /> Pause
            </>
          )}
        </button>
        <button onClick={() => open('Game controls')}>
          <SlidersHorizontal /> Controls
        </button>
      </div>
      <div className="studio-grid">
        <div className="stack">
          <section className="panel stack guide">
            <small>
              Match {g.match + 1} / {g.cfg.matches.length}　·　
              {tie(g) ? 'Tiebreak' : 'Round ' + (g.round + 1) + ' / ' + g.cfg.multipliers.length}　·　
              {p === 'respond' ? 'Face-off' : p}
            </small>
            <h2>{g.paused ? 'Game paused' : heading}</h2>
            {p === 'intro' && (
              <div className="row wrap">
                {ts.map((t, i) => (
                  <span key={i}>
                    {t.icon} {t.name}
                    {t.captain ? ' · Captain ' + t.captain : ''}
                  </span>
                ))}
              </div>
            )}
            <p>{g.paused ? 'Press Space or Resume to continue.' : hint}</p>
            {g.cfg.practice && p !== 'over' && (
              <p className="tip">
                Practice tip ·{' '}
                {(
                  {
                    face: 'Choose the Blue Comets.',
                    respond: 'Try revealing #1.',
                    choice: 'Choose Play.',
                    guess:
                      g.shown.length === 1
                        ? 'Reveal #2 next.'
                        : 'Give three strikes, continuing between each one.',
                    steal: 'Reveal #3 to award a successful steal.',
                  } as Record<string, string>
                )[p] || 'Follow the highlighted control to continue.'}
              </p>
            )}
            {!g.paused && (
              <div className="row wrap">
                {next && (
                  <button className="primary" onClick={() => send({ type: 'next' })}>
                    {next}
                    <ChevronRight />
                  </button>
                )}
                {p === 'choice' && (
                  <>
                    <button className="primary" onClick={() => send({ type: 'play' })}>
                      Play
                    </button>
                    <button onClick={() => send({ type: 'pass' })}>Pass</button>
                  </>
                )}
                {['award', 'reveal'].includes(p) && q.answers.length !== g.shown.length && (
                  <button onClick={() => send({ type: 'all' })}>Reveal remaining answers</button>
                )}
                {allow && (
                  <button className="danger" onClick={() => send({ type: 'miss' })}>
                    <X />
                    {p === 'guess' ? 'Add strike' : 'Incorrect answer'}
                  </button>
                )}
                {['guess', 'respond', 'choice'].includes(p) && (
                  <button onClick={() => send({ type: 'switch' })}>Switch team</button>
                )}
                {active.length > 0 && allow && (
                  <select
                    className="fit"
                    aria-label="Current contestant"
                    value={g.turns[g.side] % active.length}
                    onChange={(e) => send({ type: 'turn', side: g.side, value: +e.target.value })}
                  >
                    {active.map((n, i) => (
                      <option key={i} value={i}>
                        {n}
                      </option>
                    ))}
                  </select>
                )}
                {p === 'face' && <Buzzer g={g} send={send} people={people} winner={winner} />}
                {p === 'over' && (
                  <>
                    {g.match + 1 < g.cfg.matches.length && (
                      <button className="primary" onClick={() => send({ type: 'rematch' })}>
                        Next match
                      </button>
                    )}
                    <a className="btn" href="/setup">
                      Play again
                    </a>
                    <a href="/">Main menu</a>
                  </>
                )}
              </div>
            )}
          </section>
          {p === 'bonus' ? (
            <Speed g={g} send={send} />
          ) : p === 'over' ? (
            <section className="panel stack">
              <h2>Round results</h2>
              {g.results.map((r) => (
                <div key={r.round}>
                  <strong>
                    Round {r.round + 1} · {ts[r.side].name} +{r.amount}
                  </strong>
                  <p>{r.prompt}</p>
                </div>
              ))}
              {b.speed.enabled && (
                <h3>
                  Bonus · {speedTotal(g)} / {g.cfg.target}{' '}
                  {speedTotal(g) >= g.cfg.target ? '· Target reached!' : ''}
                </h3>
              )}
            </section>
          ) : (
            <section className="panel stack">
              <div className="row between">
                <small>Private answer key</small>
                <b>
                  ×{b.multiplier}　·　Bank {b.bank}　·　{g.cfg.strikes - b.strikes} strikes left
                </b>
              </div>
              <h2>{q.prompt}</h2>
              {q.answers.map((a, i) => (
                <div className={'answer row ' + (g.shown.includes(i) ? 'shown' : '')} key={i}>
                  <b className="rank">{i + 1}</b>
                  <div className="grow">
                    <strong>{a.text}</strong>
                    {a.aliases && <p>{a.aliases}</p>}
                  </div>
                  <b>{a.points}</b>
                  {!g.shown.includes(i) && (
                    <button
                      disabled={g.paused}
                      className="pencil"
                      title={'Edit answer ' + (i + 1)}
                      onClick={() => {
                        edit(i)
                        open('Edit answer')
                      }}
                    >
                      <Pencil />
                    </button>
                  )}
                  <button
                    disabled={g.paused || (!allow && p !== 'reveal') || g.shown.includes(i)}
                    onClick={() => send({ type: 'answer', index: i })}
                  >
                    {g.shown.includes(i) ? 'Revealed' : 'Reveal'}
                  </button>
                </div>
              ))}
            </section>
          )}
        </div>
        <aside className="stack">
          <Scores b={b} />
          <section className="panel stack">
            <div className="row between">
              <small>TV preview</small>
              <button
                onClick={() => {
                  link.refresh()
                  if (!displays) launch(room)
                }}
              >
                Reconnect
              </button>
            </div>
            <BoardView b={b} code={room.online ? room.code : undefined} />
            <div className="row wrap">
              <button onClick={() => send({ type: 'hide' })}>
                {g.hidden ? 'Show' : 'Hide'} question
              </button>
              <button onClick={() => send({ type: 'blank' })}>
                {g.blank ? 'Restore TV' : 'Blank screen'}
              </button>
              <button onClick={() => send({ type: 'test' })}>Test animation</button>
              <button onClick={() => send({ type: 'sound', sound: 'correct' })}>Test sound</button>
            </div>
            <p>Enable sound on one TV. Use extended display and select Fullscreen on the TV.</p>
          </section>
          <section className="panel stack">
            <h3>
              <Radio /> Soundboard
            </h3>
            <div className="row wrap">
              {sounds.map((sound) => (
                <button
                  className="capitalize"
                  key={sound}
                  onClick={() => send({ type: 'sound', sound })}
                >
                  {sound === 'stop' ? 'Stop all' : sound}
                </button>
              ))}
            </div>
          </section>
          <details className="panel">
            <summary>Upcoming questions</summary>
            {g.cfg.deck.slice(g.cfg.deck.indexOf(q) + 1).map((x, i) => (
              <p key={i}>{x.prompt}</p>
            ))}
          </details>
          <p>1–8 Reveal · X Miss · U Undo · Space Pause · N Next · M Mute</p>
        </aside>
      </div>
      {modal && (
        <Modal title={modal} close={() => open('')}>
          {modal === 'Room' ? (
            <RoomPanel {...{ room, g, people, link, send }} />
          ) : modal === 'Edit answer' ? (
            <EditAnswer
              answer={q.answers[editing]}
              submit={(answer) => {
                send({ type: 'edit', answer, index: editing })
                open('')
              }}
            />
          ) : (
            <>
              <div className="cols">
                {sides.map((side) => (
                  <Score
                    key={side}
                    g={g}
                    side={side}
                    submit={(value) =>
                      confirmAction({ type: 'score', side, value }, 'Set score to ' + value)
                    }
                  />
                ))}
              </div>
              <div className="row wrap">
                {sides.map((side) => (
                  <button
                    key={side}
                    disabled={g.paused || !['choice', 'guess', 'strike', 'steal', 'respond'].includes(p)}
                    onClick={() =>
                      confirmAction({ type: 'award', side }, 'Award bank to ' + ts[side].name)
                    }
                  >
                    Award to {ts[side].name}
                  </button>
                ))}
                <button
                  disabled={
                    g.paused || ['intro', 'over', 'bonus', 'award', 'reveal', 'next'].includes(p)
                  }
                  onClick={() => confirmAction({ type: 'restart' }, 'Restart this round')}
                >
                  Restart round
                </button>
                <button
                  disabled={
                    g.paused ||
                    g.round + 1 >= g.cfg.multipliers.length ||
                    ['intro', 'over', 'bonus', 'award', 'reveal', 'next'].includes(p)
                  }
                  onClick={() =>
                    confirmAction({ type: 'skip' }, 'Skip this question and discard the bank')
                  }
                >
                  Skip question
                </button>
                <button
                  className="danger"
                  disabled={g.paused || p === 'over'}
                  onClick={() => confirmAction({ type: 'end' }, 'End the match now')}
                >
                  End game
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
function Score({ g, side, submit }: { g: Game; side: Side; submit: (v: number) => void }) {
  const [n, set] = useState(g.scores[side])
  return (
    <div className="stack">
      <Num label={teams(g)[side].name} value={n} change={set} max={999999} />
      <button disabled={g.paused} onClick={() => submit(n)}>
        Correct score
      </button>
    </div>
  )
}
function EditAnswer({ answer, submit }: { answer: Answer; submit: (a: Answer) => void }) {
  const [a, set] = useState(answer)
  return (
    <>
      <Field label="Answer" value={a.text} max={70} change={(text) => set({ ...a, text })} />
      <Num label="Points" value={a.points} change={(points) => set({ ...a, points })} />
      <Field
        label="Alternatives"
        max={180}
        value={a.aliases}
        change={(aliases) => set({ ...a, aliases })}
      />
      <button disabled={!a.text.trim()} onClick={() => submit(a)}>
        Save changes
      </button>
    </>
  )
}
function Buzzer({
  g,
  send,
  winner,
  people,
}: {
  g: Game
  send: Send
  winner: Winner | null
  people: People
}) {
  const m = winner && winner.epoch === g.epoch ? people[winner.uid] : null
  return (
    <div className="stack">
      <strong>{m ? m.name + ' buzzed first!' : g.buzzOpen ? 'Buzzers open' : 'Buzzers locked'}</strong>
      <div className="row wrap">
        {sides.map((i) => {
          const t = teams(g)[i],
            names = roster(g, people, i),
            first = m?.team === g.cfg.matches[g.match][i]
          return (
            <button
              key={i}
              className={first ? 'primary' : ''}
              onClick={() =>
                send({ type: 'buzz', side: i, turn: first ? names.indexOf(m.name) : undefined })
              }
            >
              {m ? (first ? 'Accept · ' : 'Override · ') : ''}
              {t.name}
              {names.length ? ' · ' + (first ? m.name : names[g.turns[i] % names.length]) : ''}
            </button>
          )
        })}
      </div>
      <div className="row wrap">
        <button disabled={!g.buzzOpen} onClick={() => send({ type: 'buzzer', open: false })}>
          <Lock /> Lock
        </button>
        <button onClick={() => send({ type: 'buzzer', open: true })}>
          <Unlock /> {g.buzzOpen ? 'Reset' : 'Unlock'}
        </button>
      </div>
    </div>
  )
}
function RoomPanel({
  room,
  g,
  people,
  link,
  send,
}: {
  room: Room
  g: Game
  people: People
  link: Link
  send: Send
}) {
  const join = location.origin + url('join', room)
  const [note, set] = useState('')
  return (
    <>
      <div className="row wrap">
        <div className="bg-white p-3 rounded-xl">
          <QRCodeSVG value={join} size={142} />
        </div>
        <div className="stack">
          <h1>{room.code}</h1>
          <button
            onClick={() =>
              navigator.clipboard
                .writeText(join)
                .then(() => set('Copied link'))
                .catch(() => set(join))
            }
          >
            <Copy /> Copy invite
          </button>
        </div>
      </div>
      <p>{note || 'Share the password separately. Rooms expire after 12 hours.'}</p>
      <button onClick={() => send({ type: 'lock' })}>{g.locked ? 'Unlock room' : 'Lock room'}</button>
      {Object.entries(people).map(([id, m]) => (
        <div className="row between" key={id}>
          {m.name} · {g.cfg.teams[m.team]?.name || m.role}
          <button
            onClick={() => {
              if (confirm('Remove ' + m.name + ' from this room?'))
                link.remove(id).catch((e) => set(message(e)))
            }}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        className="danger"
        onClick={() => {
          if (confirm('Permanently delete the room and its saved game?'))
            link
              .close()
              .then(() => {
                forget(room)
                location.assign('/')
              })
              .catch((e) => set(message(e)))
        }}
      >
        Delete room
      </button>
    </>
  )
}
function Speed({ g, send }: { g: Game; send: Send }) {
  const b = g.speed,
    seconds = useClock(b.until),
    q = bonusDeck(g)[b.index]
  useEffect(() => {
    if (b.until && Date.now() >= b.until) send({ type: 'timeout' })
  }, [seconds, b.until, send])
  return (
    <section className="panel stack">
      {b.index === 5 ? (
        <>
          <h2>{b.person ? 'Combined score · ' + speedTotal(g) : 'First player complete'}</h2>
          <button className="primary" onClick={() => send({ type: 'next' })}>
            {b.person ? 'Finish game' : 'Bring in player two'}
          </button>
        </>
      ) : !b.until ? (
        <>
          <Field
            label={'Player ' + (b.person + 1)}
            value={b.names[b.person]}
            change={(value) => send({ type: 'name', value })}
          />
          <button disabled={g.paused} className="primary" onClick={() => send({ type: 'timer' })}>
            Start {g.cfg.timers[b.person]}s timer
          </button>
        </>
      ) : (
        <>
          <h2>
            {seconds}s · {q.prompt}
          </h2>
          {q.answers.map((a, i) => (
            <button
              key={i}
              onClick={() => {
                if (b.person === 1 && b.picks[0][b.index] === i)
                  alert('Duplicate answer. Ask for another.')
                else send({ type: 'speed', index: i })
              }}
            >
              {a.text} · {a.points}
            </button>
          ))}
          <button onClick={() => send({ type: 'speed', index: -1 })}>Pass</button>
        </>
      )}
    </section>
  )
}
