import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import {
  get,
  onValue,
  ref,
  set,
  update,
  runTransaction,
  query,
  orderByValue,
  endAt,
  limitToFirst,
} from 'firebase/database'
const env = await initializeTestEnvironment({
  projectId: 'demo-showdown',
  database: { host: '127.0.0.1', port: 9000, rules: readFileSync('database.rules.json', 'utf8') },
})
const db = (uid) => env.authenticatedContext(uid).database()
const host = db('host'),
  a = db('alice'),
  b = db('bob'),
  v = db('viewer')
const at = (who, path = '') => ref(who, 'rooms/ABC234/' + path)
const expires = Date.now() + 60000
const room = {
  cleanup: 'randomkey',
  owner: 'host',
  expires,
  private: 'secret answers',
  public: 'safe',
  secret: 'proof',
  left: 0,
  right: 1,
  locked: false,
  lobby: true,
  epoch: 1,
  open: false,
}
try {
  await assertSucceeds(
    update(ref(host), {
      'rooms/ABC234': room,
      'expiry/randomkey': expires,
      'lookup/randomkey': 'ABC234',
    }),
  )
  await assertSucceeds(
    update(ref(a), {
      'rooms/OTHER2': { ...room, owner: 'alice', cleanup: 'secondkey' },
      'expiry/secondkey': expires,
      'lookup/secondkey': 'OTHER2',
    }),
  )
  await assertFails(get(ref(host, 'rooms/OTHER2/public')))
  await assertFails(get(ref(host, 'rooms/OTHER2/private')))
  await assertFails(set(ref(host, 'rooms/OTHER2/private'), 'overwritten'))
  await assertFails(get(at(env.unauthenticatedContext().database(), 'public')))
  await assertFails(get(at(a, 'public')))
  await assertFails(set(at(a, 'tickets/alice'), 'wrong'))
  await assertFails(set(at(a), { ...room, owner: 'alice' }))
  for (const [client, uid, team] of [
    [a, 'alice', 0],
    [b, 'bob', 1],
    [v, 'viewer', -1],
  ]) {
    await assertSucceeds(set(at(client, 'tickets/' + uid), 'proof'))
    await assertSucceeds(get(at(client, 'public')))
    await assertFails(get(at(client, 'private')))
    await assertFails(get(at(client, 'secret')))
    await assertFails(get(at(client)))
    await assertSucceeds(
      set(at(client, 'members/' + uid), { name: uid, team, role: team === -1 ? 'viewer' : 'player' }),
    )
  }
  await assertFails(update(at(a, 'members/alice'), { team: 9 }))
  await assertFails(update(at(a, 'members/bob'), { name: 'forged' }))
  await assertFails(update(at(a, 'members/alice'), { role: 'host' }))
  await assertFails(update(at(a, 'members/alice'), { name: ' ' }))
  await assertFails(update(at(a, 'members/alice'), { points: 100 }))
  await assertFails(set(at(a, 'public'), 'forged'))
  await assertFails(set(at(a, 'open'), true))
  await assertFails(set(at(a, 'winner'), { uid: 'alice', epoch: 1 }))
  await assertSucceeds(update(at(host), { open: true, locked: true, lobby: false }))
  await assertFails(set(at(db('late'), 'tickets/late'), 'proof'))
  await assertFails(update(at(a, 'members/alice'), { team: 1 }))
  await assertFails(set(at(v, 'winner'), { uid: 'viewer', epoch: 1 }))
  await assertFails(set(at(a, 'winner'), { uid: 'bob', epoch: 1 }))
  await assertFails(set(at(a, 'winner'), { uid: 'alice', epoch: 0 }))
  await assertFails(set(at(a, 'winner'), { uid: 'alice', epoch: 1, extra: true }))
  const buzz = (client, uid) =>
    runTransaction(at(client, 'winner'), (w) => (w ? undefined : { uid, epoch: 1 }), {
      applyLocally: false,
    })
  const results = await Promise.allSettled([buzz(a, 'alice'), buzz(b, 'bob')])
  assert.equal(results.filter((r) => r.value?.committed).length, 1)
  await assertFails(set(at(b, 'winner'), null))
  await assertSucceeds(
    update(at(host), {
      'members/alice': null,
      'tickets/alice': null,
      'blocked/alice': true,
      locked: false,
      winner: null,
    }),
  )
  await assertFails(get(at(a, 'public')))
  await assertFails(set(at(a, 'tickets/alice'), 'proof'))
  await assertFails(get(ref(a, 'expiry')))
  await assertFails(get(ref(a, 'lookup/randomkey')))
  await assertSucceeds(
    new Promise((resolve, reject) =>
      onValue(
        query(ref(a, 'expiry'), orderByValue(), endAt(Date.now() - 60000), limitToFirst(25)),
        resolve,
        reject,
        { onlyOnce: true },
      ),
    ),
  )
  await assertFails(set(at(b), null))
  await assertSucceeds(
    update(ref(host), { 'rooms/ABC234': null, 'expiry/randomkey': null, 'lookup/randomkey': null }),
  )
  const old = Date.now() - 600000
  await env.withSecurityRulesDisabled(async (ctx) => {
    await update(ref(ctx.database()), {
      'rooms/STALE2': { ...room, expires: old, cleanup: 'oldkey' },
      'expiry/oldkey': old,
      'lookup/oldkey': 'STALE2',
    })
  })
  await assertFails(get(ref(host, 'rooms/STALE2/private')))
  await assertFails(set(ref(a, 'rooms/STALE2/tickets/alice'), 'proof'))
  const expired = await get(
    query(ref(b, 'expiry'), orderByValue(), endAt(Date.now() - 60000), limitToFirst(25)),
  )
  assert.deepEqual(expired.val(), { oldkey: old })
  assert.equal((await get(ref(b, 'lookup/oldkey'))).val(), 'STALE2')
  await assertSucceeds(
    update(ref(b), { 'rooms/STALE2': null, 'lookup/oldkey': null, 'expiry/oldkey': null }),
  )
  console.log('Room privacy, roles, lockout, moderation and cleanup passed.')
} finally {
  await env.cleanup()
}
