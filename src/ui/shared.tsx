import { useEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { ArrowLeft, Settings2, X, Volume2, VolumeX } from 'lucide-react'
import { defaults, type Settings } from '../game'
import { read, write } from '../sync/types'
import { enableAudio, play } from '../audio'
export const usePrefs = create<{ prefs: Settings; adjust: (v: Partial<Settings>) => void }>(
  (set, get) => ({
    prefs: read('settings', defaults),
    adjust: (v) => {
      const prefs = { ...get().prefs, ...v }
      write('settings', prefs)
      set({ prefs })
      if (prefs.muted) play('stop', prefs)
    },
  }),
)
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="stack">
        <div className="row between">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Preferences() {
  const { prefs, adjust } = usePrefs()
  return (
    <>
      {(['master', 'music', 'effects'] as const).map((k) => (
        <label key={k} className="capitalize">
          {k} volume · {prefs[k]}%
          <input
            type="range"
            min="0"
            max="100"
            value={prefs[k]}
            onChange={(e) => adjust({ [k]: +e.target.value })}
          />
        </label>
      ))}
      <Check label="Mute audio" value={prefs.muted} change={(muted) => adjust({ muted })} />
      <Check label="Reduce motion" value={prefs.reduced} change={(reduced) => adjust({ reduced })} />
      <div className="row">
        <button
          disabled={prefs.muted}
          onClick={() => {
            enableAudio()
            play('theme', prefs)
          }}
        >
          Preview theme
        </button>
        <button onClick={() => play('stop', prefs)}>Stop audio</button>
      </div>
    </>
  )
}
export function Tools() {
  const { prefs, adjust } = usePrefs()
  const [show, setShow] = useState(false)
  return (
    <div className="row">
      <button
        title={prefs.muted ? 'Unmute' : 'Mute'}
        className="icon"
        onClick={() => {
          adjust({ muted: !prefs.muted })
          if (prefs.muted) {
            enableAudio()
            play('theme', { ...prefs, muted: false })
          }
        }}
      >
        {prefs.muted ? <VolumeX /> : <Volume2 />}
      </button>
      <button className="icon" title="Settings" onClick={() => setShow(true)}>
        <Settings2 />
      </button>
      {show && (
        <Modal title="Settings" close={() => setShow(false)}>
          <Preferences />
        </Modal>
      )}
    </div>
  )
}
export function Header({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="row between">
      <div className="row">
        <a className="icon" title="Main menu" href="/">
          <ArrowLeft />
        </a>
        <h2>{title}</h2>
      </div>
      <div className="row wrap">
        {children}
        <Tools />
      </div>
    </header>
  )
}
export function Field({
  label,
  value,
  change,
  max = 44,
  type = 'text',
  placeholder = '',
}: {
  label: string
  value: string
  change: (s: string) => void
  max?: number
  type?: string
  placeholder?: string
}) {
  return (
    <label>
      {label}
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        maxLength={max}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  )
}
export function Num({
  label,
  value,
  change,
  min = 0,
  max = 9999,
}: {
  label: string
  value: number
  change: (v: number) => void
  min?: number
  max?: number
}) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        value={draft}
        onChange={(e) => {
          const n = e.target.value
          setDraft(n)
          if (n !== '' && Number.isInteger(+n) && +n >= min && +n <= max) change(+n)
        }}
        onBlur={() => setDraft(String(value))}
      />
    </label>
  )
}
export function Check({
  label,
  value,
  change,
}: {
  label: string
  value: boolean
  change: (v: boolean) => void
}) {
  return (
    <label className="row check">
      <input type="checkbox" checked={value} onChange={(e) => change(e.target.checked)} />
      {label}
    </label>
  )
}
export function useClock(until: number) {
  const [now, set] = useState(Date.now)
  useEffect(() => {
    if (until) {
      set(Date.now())
      const id = setInterval(() => set(Date.now()), 150)
      return () => clearInterval(id)
    }
  }, [until])
  return Math.max(0, Math.ceil((until - now) / 1000))
}
export function Status({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <span className={'status ' + (on ? 'on' : '')}>
      <i />
      {children}
    </span>
  )
}
export const message = (err: unknown) =>
  err instanceof Error ? err.message : 'Could not complete that action.'
