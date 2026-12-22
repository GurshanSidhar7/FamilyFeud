import { useEffect, useRef, useState } from 'react'
import { Maximize, Volume2, VolumeX } from 'lucide-react'
import { motion, animate } from 'motion/react'
import { type Board } from '../game'
import { enableAudio, play } from '../audio'
import { Stage, Logo, Confetti } from './Stage'
import { useClock } from './shared'
export function Count({ n, initial = n }: { n: number; initial?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const last = useRef(initial)
  useEffect(() => {
    const ctl = animate(last.current, n, {
      duration:
        ref.current?.closest('.reduce') || matchMedia('(prefers-reduced-motion:reduce)').matches
          ? 0
          : 0.5,
      onUpdate: (v) => {
        last.current = Math.round(v)
        if (ref.current) ref.current.textContent = String(last.current)
      },
    })
    return () => ctl.stop()
  }, [n])
  return <span ref={ref}>{last.current}</span>
}
export function Scores({ b }: { b: Board }) {
  return (
    <div className="scores">
      {b.teams.map((t, i) => (
        <div
          key={i}
          style={{
            borderColor: t.color,
            background: 'linear-gradient(145deg,' + t.color + '55,#070c39)',
          }}
        >
          <strong>
            {t.icon} {t.name}
          </strong>
          <b>
            <Count n={t.score} />
          </b>
        </div>
      ))}
    </div>
  )
}
export function BoardView({ b, code }: { b: Board; code?: string }) {
  const p = b.phase,
    side = b.teams[b.side],
    speed = b.speed,
    clock = useClock(speed.until)
  const [flash, set] = useState('')
  const prev = useRef(b)
  useEffect(() => {
    const last = prev.current
    prev.current = b
    if (last.cueId === b.cueId) return
    set(
      ['wrong', 'triple'].includes(b.cue)
        ? '✕'
        : last.animation !== b.animation
          ? '★'
          : b.cue === 'buzz'
            ? 'BUZZ!'
            : '',
    )
    const id = setTimeout(() => set(''), 1100)
    return () => clearTimeout(id)
  }, [b.cueId])
  const over = p === 'over',
    award = p === 'award'
  return (
    <div className={'board ' + (b.settings.reduced ? 'reduce' : '')}>
      {!b.blank && (
        <>
          <Stage />
          {b.paused ? (
            <div className="announce">Paused</div>
          ) : (
            <>
              <div className="tv-top">
                <Scores b={b} />
                <div className="jackpot">
                  <small>
                    {p === 'intro'
                      ? 'WELCOME'
                      : p === 'bonus'
                        ? 'SPEED ROUND'
                        : over
                          ? 'FINAL'
                          : b.tie
                            ? 'TIEBREAK'
                            : 'ROUND ' + b.round + ' · ×' + b.multiplier}
                  </small>
                  {!['intro', 'over', 'bonus'].includes(p) && (
                    <b>
                      <Count n={b.bank} />
                    </b>
                  )}
                </div>
              </div>
              {p === 'intro' ? (
                <div className="tv-intro">
                  {b.title === 'Cousin Showdown' ? <Logo /> : <h1>{b.title}</h1>}
                  <h2>{b.event}</h2>
                  {code && <strong>ROOM · {code}</strong>}
                </div>
              ) : over || award ? (
                <div className="announce">
                  <Confetti />
                  <small>
                    {over ? 'Final scores' : 'Round ' + b.round + ' · +' + b.bank + ' points'}
                  </small>
                  {award
                    ? side.name + ' wins!'
                    : b.leader === null
                      ? 'A tie!'
                      : b.teams[b.leader].name + ' wins!'}
                  {over && (
                    <>
                      <small>{b.prize}</small>
                      <div className="recap">
                        {b.results.map((r) => (
                          <span key={r.round}>
                            R{r.round + 1} · {b.teams[r.side].name} +{r.amount}
                          </span>
                        ))}
                      </div>
                      {speed.enabled && (
                        <small>
                          Bonus · {speed.total} / {speed.target}{' '}
                          {speed.total! >= speed.target ? '★' : ''}
                        </small>
                      )}
                    </>
                  )}
                </div>
              ) : p === 'round' || p === 'tie' ? (
                <div className="announce">
                  {p === 'tie' ? 'Sudden death' : 'Round ' + b.round}
                  <small>{b.multiplier}× points</small>
                </div>
              ) : p === 'bonus' ? (
                <div className="announce">
                  <small>{speed.name || 'Player ' + (speed.person + 1)} · Speed round</small>
                  {speed.until ? (
                    <>
                      <b>{clock}</b>
                      <h2>{b.question}</h2>
                    </>
                  ) : speed.total !== null ? (
                    <>
                      <Count n={speed.total} initial={0} />
                      <small>Target · {speed.target}</small>
                    </>
                  ) : speed.index === 5 ? (
                    'Time’s up'
                  ) : (
                    'Ready?'
                  )}
                </div>
              ) : (
                <div className="tv-body">
                  <motion.h1
                    style={{
                      fontSize:
                        b.question.length > 135
                          ? '2.02cqw'
                          : b.question.length > 98
                            ? '2.33cqw'
                            : undefined,
                    }}
                    key={b.question}
                    initial={b.settings.reduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    {b.question}
                  </motion.h1>
                  <div
                    className="tiles"
                    style={{ gridTemplateRows: 'repeat(' + Math.ceil(b.slots.length / 2) + ',1fr)' }}
                  >
                    {b.slots.map((a, i) => (
                      <div key={i} className="tile">
                        <div className={'flip ' + (a ? 'lit' : '')}>
                          <div>
                            <b>{i + 1}</b>
                          </div>
                          <div>
                            {a && (
                              <>
                                <strong
                                  style={{
                                    fontSize:
                                      (a.text.length > 48 ? 1.53 : a.text.length > 29 ? 1.98 : 2.65) +
                                      'cqw',
                                  }}
                                >
                                  {a.text}
                                </strong>
                                <em>{a.points}</em>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="tv-foot">
                    <span>
                      {p === 'face'
                        ? 'Face-off'
                        : p === 'steal'
                          ? 'STEAL · ' + side.name
                          : p === 'choice'
                            ? 'Play or pass?'
                            : p === 'next' || p === 'reveal'
                              ? 'Round complete'
                              : side.name}
                    </span>
                    <span className="cross">
                      {'✕'.repeat(b.strikes)}
                      <i>{'✕'.repeat(b.max - b.strikes)}</i>
                    </span>
                  </div>
                </div>
              )}
              {flash && <div className={'flash ' + (flash === '✕' ? 'red' : '')}>{flash}</div>}
            </>
          )}
        </>
      )}
    </div>
  )
}
export function Television({ b, code, connected }: { b: Board; code?: string; connected: boolean }) {
  const [audio, allow] = useState(false),
    [show, toggle] = useState(true)
  const prev = useRef(b.cueId)
  const seconds = useClock(b.speed.until)
  useEffect(() => {
    if (prev.current !== b.cueId && audio) play(b.cue, b.settings)
    if (b.settings.muted || !audio) play('stop', b.settings)
    prev.current = b.cueId
  }, [b.cueId, audio, b.settings.muted])
  useEffect(() => {
    if (audio && seconds > 0 && seconds <= 5) play('tick', b.settings)
  }, [seconds])
  useEffect(() => {
    let timer: number
    function reveal() {
      toggle(true)
      clearTimeout(timer)
      timer = window.setTimeout(() => toggle(false), 3600)
    }
    reveal()
    window.addEventListener('pointermove', reveal)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', reveal)
    }
  }, [])
  return (
    <div
      className="screen"
      style={{ cursor: show ? 'auto' : 'none' }}
      onPointerDown={() => toggle(true)}
    >
      <BoardView b={b} code={code} />
      <div className="tv-tools row" style={{ opacity: show ? 1 : 0 }}>
        {!connected && <span>Reconnecting</span>}
        <button
          onClick={() => {
            if (!audio) {
              enableAudio()
              play('theme', b.settings)
            }
            allow(!audio)
          }}
        >
          {audio ? (
            <>
              <VolumeX /> Silence TV
            </>
          ) : (
            <>
              <Volume2 /> Enable sound
            </>
          )}
        </button>
        <button
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen()
          }
        >
          <Maximize /> Fullscreen
        </button>
      </div>
    </div>
  )
}
