import { Component, type ReactNode, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import {
  Monitor,
  Globe2,
  Users,
  Play,
  BookOpen,
  Mic2,
  History,
  ChevronRight,
  Trash2,
  Lock,
} from 'lucide-react'
import '@fontsource-variable/outfit'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/bowlby-one-sc/latin-400.css'
import './style.css'
import { enabled, saves, forget, url, key, type Room } from './sync/types'
import { local } from './sync/local'
import { practice } from './bank'
import { enableAudio, play } from './audio'
import { Stage, Logo } from './ui/Stage'
import { Modal, Tools, usePrefs, message } from './ui/shared'
import { Host } from './ui/Host'
import { Setup } from './ui/Setup'
import { Bank } from './ui/Bank'
import { Join, Audience } from './ui/Player'
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <div className="page panel stack">
        <h2>Something went wrong</h2>
        <p>Reload to reconnect or return to saved games. Check your browser’s storage permissions.</p>
        <button onClick={() => location.reload()}>Reload</button>
        <a href="/">Main menu</a>
      </div>
    ) : (
      this.props.children
    )
  }
}
function Menu({ begin }: { begin: () => void }) {
  const [list, set] = useState(saves),
    [modal, open] = useState(''),
    [note, warn] = useState('')
  const { prefs } = usePrefs()
  async function drop(r: Room) {
    if (!confirm('Delete this game permanently' + (r.online ? ' for everyone in the room' : '') + '?'))
      return
    try {
      const link = r.online ? await (await import('./sync/firebase')).online(r.code) : local(r.code)
      await link.close()
    } catch (e) {
      if (!confirm(message(e) + ' Remove just the saved shortcut?')) return
    }
    forget(r)
    set(saves())
  }
  return (
    <main className="menu">
      <Stage />
      <div className="menu-top row between">
        <button className="badge" onClick={() => open('Game modes')}>
          {enabled ? <Globe2 /> : <Monitor />}
          {enabled ? 'Online ready' : 'Local mode'}
        </button>
        <Tools />
      </div>
      <div className="menu-body">
        <Logo />
        <div className="hero-actions">
          <a
            href="/setup"
            className="hero start"
            onClick={(e) => {
              if (e.ctrlKey || e.metaKey || e.shiftKey) return
              e.preventDefault()
              begin()
              enableAudio()
              play('theme', prefs)
            }}
          >
            <Play fill="currentColor" />
            Start New Game
            <ChevronRight />
          </a>
          <button
            className="hero join"
            onClick={() => (enabled ? location.assign('/join') : open('Game modes'))}
          >
            <Users />
            Join Room{enabled ? <ChevronRight /> : <Lock />}
          </button>
        </div>
        <nav>
          <button onClick={() => open('Saved games')}>
            <History />
            Saved Games
          </button>
          <a href="/bank">
            <BookOpen />
            Question Bank
          </a>
          <button onClick={() => practice().catch((e) => warn(message(e)))}>
            <Mic2 />
            Practice Hosting
          </button>
        </nav>
        {note && <p className="error">{note}</p>}
      </div>
      {modal && (
        <Modal title={modal} close={() => open('')}>
          {modal === 'Game modes' ? (
            <>
              <h3>Local Mode</h3>
              <p>
                Host on this laptop and launch a separate TV window. Local games work offline after the
                site is cached.
              </p>
              <h3>Online Mode</h3>
              <p>
                {enabled
                  ? 'Start an online game or join with a six-character room code.'
                  : 'Joining from another device is disabled until the site owner connects Firebase. You can play with everyone in the same room using Local Mode.'}
              </p>
              <a className="btn primary" href="/setup">
                Start New Game
              </a>
            </>
          ) : (
            <>
              {!list.length && <p>Start a game to save it here automatically.</p>}
              {list.map((item) => (
                <div className="row between" key={key(item)}>
                  <a className="grow" href={url('host', item)}>
                    {item.title}
                    <small>
                      {item.online ? 'Online · ' + item.code : 'Local'} ·{' '}
                      {new Date(item.when).toLocaleString()}
                    </small>
                  </a>
                  <button title="Delete saved game" onClick={() => drop(item)}>
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
        </Modal>
      )}
    </main>
  )
}
function Router() {
  const { prefs } = usePrefs()
  const query = new URLSearchParams(location.search),
    online = query.has('room'),
    code = query.get(online ? 'room' : 'local') || ''
  const room = { online, code }
  const [path, setPath] = useState(() => location.pathname.replace(/\/$/, ''))
  useEffect(() => {
    const restore = () => setPath(location.pathname.replace(/\/$/, ''))
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])
  function route() {
    if (path === '/setup') return <Setup />
    if (path === '/bank') return <Bank />
    if (path === '/host') return code ? <Host room={room} /> : <Setup />
    if (path === '/display' || path === '/join') {
      if (!code) {
        const last = saves().find((x) => !x.online)
        if (last && path === '/display') return <Audience room={last} tv />
        return <Join tv={path === '/display'} />
      }
      return <Audience room={room} tv={path === '/display'} />
    }
    return (
      <Menu
        begin={() => {
          history.pushState({}, '', '/setup')
          setPath('/setup')
        }}
      />
    )
  }
  return (
    <MotionConfig reducedMotion={prefs.reduced ? 'always' : 'user'}>
      <div className={prefs.reduced ? 'reduce' : ''}>{route()}</div>
    </MotionConfig>
  )
}
createRoot(document.getElementById('root')!).render(
  <Boundary>
    <Router />
  </Boundary>,
)
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js')
