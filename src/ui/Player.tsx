import { useEffect, useState } from 'react'
import { Zap, Tv, Eye, Gamepad2 } from 'lucide-react'
import { type Room, enabled, type Member, url } from '../sync/types'
import { useRoom } from '../sync/hooks'
import { Header, Field, Status, message } from './shared'
import { Scores, Television, BoardView } from './TV'
export function Join({ room, tv = false, error = '' }: { room?: Room; tv?: boolean; error?: string }) {
  const [code, edit] = useState(room?.code ?? ''),
    [pw, set] = useState('')
  return (
    <div className="page phone">
      <Header title="Join a room" />
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault()
          sessionStorage.setItem('cs-join-' + code, pw)
          location.assign(url(tv ? 'display' : 'join', { online: true, code }))
        }}
      >
        {error && <p className="error">{error}</p>}
        {!enabled ? (
          <p>
            Online Mode needs Firebase setup. You can still host a local game and open the TV on this
            laptop.
          </p>
        ) : (
          <>
            <Field
              label="Room code"
              max={6}
              placeholder="6 characters"
              value={code}
              change={(v) => edit(v.toUpperCase().replace(/[^A-Z2-9]/g, ''))}
            />
            <Field label="Room password (if required)" type="password" value={pw} change={set} />
            <button className="primary" disabled={code.length !== 6}>
              Join room
            </button>
          </>
        )}
      </form>
    </div>
  )
}
export function Audience({ room, tv }: { room: Room; tv: boolean }) {
  const [pw] = useState(() => sessionStorage.getItem('cs-join-' + room.code) ?? '')
  const { link, board: b, connected, people, winner, error } = useRoom(room, tv ? 'tv' : 'guest', pw)
  const [name, setName] = useState(''),
    [role, setRole] = useState<Member['role']>('player'),
    [team, pick] = useState(-1)
  const [note, set] = useState(''),
    [pending, wait] = useState(false),
    [edit, change] = useState(false)
  useEffect(() => {
    sessionStorage.removeItem('cs-join-' + room.code)
  }, [room.code])
  useEffect(() => set(''), [b?.epoch])
  if (error) return room.online ? <Join room={room} tv={tv} error={error} /> : <p>{error}</p>
  if (!b || !link)
    return (
      <div className="page phone">
        <Header title="Connecting…" />
        <p>Waiting for the host.</p>
      </div>
    )
  if (tv) return <Television b={b} code={room.online ? room.code : undefined} connected={connected} />
  const me = people[link.uid],
    first = b.epoch === winner?.epoch ? winner : null
  const side = b.teams.find((t) => t.id === me?.team)
  const can = connected && !!side && b.buzzOpen && !first && !pending
  const chosen = team < 0 ? b.teams[0].id : team
  async function join() {
    if (!link) return
    wait(true)
    try {
      await link.join({
        name: role === 'tv' ? 'TV display' : name.trim(),
        team: role === 'player' ? chosen : -1,
        role,
      })
      if (role === 'tv') location.assign(url('display', room))
      set('')
      change(false)
    } catch (e) {
      set(message(e) + ' · Check the room lock with your host.')
    } finally {
      wait(false)
    }
  }
  async function buzz() {
    if (!link || !b || !can) return
    wait(true)
    try {
      if (!(await link.buzz(b.epoch))) set('Another player buzzed first.')
    } catch {
      set('Buzz closed. Wait for the next face-off.')
    } finally {
      wait(false)
    }
  }
  return (
    <div className="page phone">
      <Header title={room.code} />
      <div className="row between mb-5">
        <Status on={connected}>{connected ? 'Connected' : 'Reconnecting'}</Status>
        <b>{b.phase === 'intro' ? 'Lobby · ' + Object.keys(people).length : 'Round ' + b.round}</b>
      </div>
      {!me || edit ? (
        <div className="panel stack">
          <h2>{b.title}</h2>
          <div className="row wrap">
            {(
              [
                ['player', Gamepad2, 'Play'],
                ['viewer', Eye, 'Watch'],
                ['tv', Tv, 'TV'],
              ] as const
            ).map(([v, I, label]) => (
              <button className={role === v ? 'selected' : ''} key={v} onClick={() => setRole(v)}>
                <I />
                {label}
              </button>
            ))}
          </div>
          {role !== 'tv' && <Field label="Your name" max={24} value={name} change={setName} />}
          {role === 'player' && (
            <>
              <b>Select team</b>
              {b.teams.map((t) => (
                <button
                  key={t.id}
                  style={{ borderColor: t.color }}
                  className={chosen === t.id ? 'selected' : ''}
                  onClick={() => pick(t.id)}
                >
                  {t.name}
                </button>
              ))}
            </>
          )}
          <button
            disabled={!connected || pending || b.locked || (role !== 'tv' && !name.trim())}
            className="primary"
            onClick={join}
          >
            {b.locked ? 'Room locked' : role === 'tv' ? 'Open display' : 'Enter game'}
          </button>
          {edit && <button onClick={() => change(false)}>Cancel</button>}
        </div>
      ) : (
        <div className="stack text-center">
          <Scores b={b} />
          <b>
            {me.name} · {side?.name || 'Spectating'}
          </b>
          {me.role === 'player' ? (
            <>
              <h2>
                {b.paused ? 'Paused' : b.blank ? 'Stand by' : b.question || 'Waiting for the host'}
              </h2>
              <button className="buzzer" onClick={buzz} disabled={!can}>
                <Zap fill="currentColor" />
                {first?.uid === link.uid ? 'FIRST!' : can ? 'BUZZ' : pending ? '…' : 'LOCKED'}
              </button>
              <strong aria-live="polite">
                {first
                  ? first.uid === link.uid
                    ? 'You buzzed first!'
                    : (people[first.uid]?.name || 'A player') + ' buzzed first'
                  : can
                    ? 'Tap to buzz'
                    : 'Listen for the next face-off'}
              </strong>
            </>
          ) : (
            <BoardView b={b} />
          )}
          {b.phase === 'intro' && !b.locked && (
            <button
              onClick={() => {
                setName(me.name)
                setRole(me.role)
                pick(me.team)
                change(true)
              }}
            >
              Change seat
            </button>
          )}
        </div>
      )}
      {note && <p role="alert">{note}</p>}
    </div>
  )
}
