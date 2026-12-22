import { pack, restore } from './save'
import { initializeApp } from 'firebase/app'
import { getAuth, signInAnonymously, connectAuthEmulator } from 'firebase/auth'
import {
  type DataSnapshot,
  getDatabase,
  connectDatabaseEmulator,
  ref,
  query,
  orderByValue,
  endAt,
  limitToFirst,
  get,
  onValue,
  onDisconnect,
  set,
  update,
  remove,
  runTransaction,
} from 'firebase/database'
import { project, type Board, type Save, type Settings } from '../game'
import { firebaseConfig, emulator, enabled, code, type Link } from './types'

async function boot() {
  if (!enabled) throw Error('Online Mode needs Firebase configuration.')
  const projectId = 'demo-showdown'
  // The SDK requires a nonempty apiKey even when connected only to local emulators.
  const app = initializeApp(
    emulator
      ? {
          projectId,
          apiKey: projectId,
          databaseURL: 'https://' + projectId + '-default-rtdb.firebaseio.com',
        }
      : firebaseConfig,
  )
  const auth = getAuth(app),
    db = getDatabase(app)
  if (emulator) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectDatabaseEmulator(db, '127.0.0.1', 9000)
  }
  await auth.authStateReady()
  const uid = auth.currentUser?.uid ?? (await signInAnonymously(auth)).user.uid
  let offset = 0
  onValue(ref(db, '.info/serverTimeOffset'), (s) => {
    offset = Number(s.val() || 0)
  })
  const now = () => Date.now() + offset
  // The index contains only random keys and deadlines. Only expired keys resolve to codes. Rules independently check expiry at deletion.
  void get(query(ref(db, 'expiry'), orderByValue(), endAt(now() - 60000), limitToFirst(25)))
    .then((snap) => {
      snap.forEach((s) => {
        void get(ref(db, 'lookup/' + s.key))
          .then((entry) =>
            entry.exists()
              ? update(ref(db), {
                  ['rooms/' + entry.val()]: null,
                  ['lookup/' + s.key]: null,
                  ['expiry/' + s.key]: null,
                })
              : undefined,
          )
          .catch(() => {})
      })
    })
    .catch(() => {})
  return { uid, db, now }
}
let ready: ReturnType<typeof boot> | undefined
function service() {
  return (ready ??= boot().catch((err) => {
    ready = undefined
    throw err
  }))
}

async function proof(id: string, password: string) {
  if (!password) return '-'
  const bytes = new TextEncoder().encode(id + '|' + password)
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
}
function state(b: Board) {
  return {
    public: JSON.stringify(b),
    open: b.buzzOpen,
    locked: b.locked,
    epoch: b.epoch,
    lobby: b.phase === 'intro',
    left: b.teams[0].id,
    right: b.teams[1].id,
  }
}
export async function createOnline(save: Save, settings: Settings, password: string) {
  const { uid, db, now } = await service()
  for (let attempt = 0; attempt < 4; attempt++) {
    const id = code(),
      expires = now() + 12 * 3600000
    const cleanup = crypto.randomUUID()
    const data = {
      cleanup,
      owner: uid,
      expires,
      secret: await proof(id, password),
      private: JSON.stringify(pack(save)),
      ...state(project(save.game, settings)),
    }
    try {
      // Create-only rule arbitrates collisions without giving creators read access to other rooms.
      await update(ref(db), {
        ['rooms/' + id]: data,
        ['expiry/' + cleanup]: expires,
        ['lookup/' + cleanup]: id,
      })
      return id
    } catch (err) {
      if (attempt === 3) throw err
    }
  }
  throw Error('Unable to allocate a room.')
}
export async function online(id: string, password = '', tv = false): Promise<Link> {
  if (!/^[A-Z2-9]{6}$/.test(id)) throw Error('Enter a six-character room code.')
  const { uid, db, now } = await service()
  const base = 'rooms/' + id
  const at = (path = '') => ref(db, base + (path ? '/' + path : ''))
  try {
    if (!(await get(at('public'))).exists()) throw Error()
  } catch {
    try {
      await set(at('tickets/' + uid), await proof(id, password))
    } catch {
      throw Error('Check the code and password. The room may be locked, closed or expired.')
    }
  }
  const expires = (await get(at('expires'))).val()
  if (!expires || expires <= now()) throw Error('Room expired.')
  if (tv && !(await get(at('members/' + uid))).exists()) {
    // The host's second screen shares the host's identity and needs no guest seat.
    try {
      await get(at('cleanup'))
    } catch {
      await set(at('members/' + uid), { name: 'TV display', role: 'tv', team: -1 })
    }
  }
  let previous: Board = JSON.parse((await get(at('public'))).val())
  let reconnect = () => {}
  return {
    uid,
    refresh: () => reconnect(),
    async load() {
      return restore(JSON.parse((await get(at('private'))).val()))
    },
    async publish(save, settings) {
      const b = project(save.game, settings)
      const changes: Record<string, unknown> = { ...state(b), private: JSON.stringify(pack(save)) }
      if (previous.epoch !== b.epoch || !b.buzzOpen) changes.winner = null
      previous = b
      await update(at(), changes)
    },
    async remove(target) {
      await update(at(), {
        ['blocked/' + target]: true,
        ['displays/' + target]: null,
        ['members/' + target]: null,
        ['tickets/' + target]: null,
      })
    },
    async join(member) {
      await set(at('members/' + uid), member)
    },
    async buzz(epoch) {
      const result = await runTransaction(
        at('winner'),
        (current) => (current == null ? { uid, epoch } : undefined),
        { applyLocally: false },
      )
      return result.committed
    },
    async close() {
      const k = (await get(at('cleanup'))).val()
      await update(ref(db), { [base]: null, ['expiry/' + k]: null, ['lookup/' + k]: null })
    },
    monitor(e, role) {
      const fail = () =>
        e.error('Room access ended. The room may have closed, expired or removed your device.')
      const tv = at('displays/' + uid + '/' + crypto.randomUUID())
      const presence = () =>
        onDisconnect(tv)
          .remove()
          .then(() => set(tv, true))
          .catch(fail)
      reconnect = () => {
        if (role === 'tv') void presence()
        else void get(at('displays')).then(countDisplays).catch(fail)
      }
      const unsub = [
        onValue(at('public'), (s) => (s.exists() ? e.board(JSON.parse(s.val())) : fail()), fail),
        onValue(at('members'), (s) => e.members(s.val() ?? {}), fail),
        onValue(at('winner'), (s) => e.winner(s.val()), fail),
        onValue(ref(db, '.info/connected'), (s) => {
          e.connected(!!s.val())
          if (s.val() && role === 'tv') void presence()
        }),
      ]
      function countDisplays(s: DataSnapshot) {
        let count = 0
        s.forEach((v) => {
          count += v.size
        })
        e.displays(count)
      }
      if (role === 'host') unsub.push(onValue(at('displays'), countDisplays, fail))
      const timer = setTimeout(fail, Math.max(0, expires - now()))
      return () => {
        unsub.forEach((fn) => fn())
        clearTimeout(timer)
        if (role === 'tv') void remove(tv).catch(() => {})
      }
    },
  }
}
