// Generate the deployable JSON so checks on every public leaf stay identical.
import { writeFileSync } from 'node:fs'
const room = "root.child('rooms').child($code)"
const field = (name) => room + ".child('" + name + "').val()"
const active = 'auth != null && ' + field('expires') + ' > now'
const host = active + ' && ' + field('owner') + ' === auth.uid'
const ticket =
  active +
  ' && !' +
  room +
  ".child('blocked').child(auth.uid).exists() && " +
  room +
  ".child('tickets').child(auth.uid).val() === " +
  field('secret')
const reader = '(' + host + ') || (' + ticket + ')'
const member = room + ".child('members').child(auth.uid)"
const sides = (value) =>
  '(' + value + ' === ' + field('left') + ' || ' + value + ' === ' + field('right') + ')'
const self = ticket + ' && $uid === auth.uid'
const db = {
  rules: {
    '.read': false,
    '.write': false,
    expiry: {
      '.indexOn': '.value',
      '.read':
        'auth != null && query.orderByValue && query.limitToFirst != null && query.limitToFirst <= 25',
      $key: {
        '.write':
          "auth != null && ((!newData.exists() && !newData.parent().parent().child('lookup').child($key).exists()) || (!data.exists() && newData.isNumber() && newData.parent().parent().child('lookup').child($key).isString() && newData.val() === newData.parent().parent().child('rooms').child(newData.parent().parent().child('lookup').child($key).val()).child('expires').val()))",
      },
    },
    lookup: {
      $key: {
        '.read':
          "auth != null && root.child('expiry').child($key).isNumber() && root.child('expiry').child($key).val() <= now",
        '.write':
          "auth != null && ((!data.exists() && newData.isString() && newData.parent().parent().child('rooms').child(newData.val()).child('cleanup').val() === $key) || (data.isString() && !newData.exists() && !newData.parent().parent().child('rooms').child(data.val()).exists() && !newData.parent().parent().child('expiry').child($key).exists()))",
      },
    },
    rooms: {
      $code: {
        '.write':
          "auth != null && (newData.exists() || (data.child('cleanup').isString() && !newData.parent().parent().child('lookup').child(data.child('cleanup').val()).exists())) && ((!data.exists() && $code.matches(/^[A-Z2-9]{6}$/) && newData.child('owner').val() === auth.uid && newData.child('expires').val() > now && newData.child('expires').val() <= now + 46800000) || (data.child('owner').val() === auth.uid && data.child('expires').val() > now) || (!newData.exists() && data.child('expires').val() <= now))",
        '.validate':
          "newData.hasChildren(['owner','expires','secret','private','public','locked','open','epoch','left','right','lobby']) && newData.child('expires').isNumber() && newData.child('secret').isString() && newData.child('cleanup').isString() && newData.parent().parent().child('lookup').child(newData.child('cleanup').val()).val() === $code && newData.child('expires').val() === newData.parent().parent().child('expiry').child(newData.child('cleanup').val()).val() && (!data.exists() || (newData.child('cleanup').val() === data.child('cleanup').val() && newData.child('owner').val() === data.child('owner').val() && newData.child('expires').val() === data.child('expires').val() && newData.child('secret').val() === data.child('secret').val()))",
        cleanup: { '.read': host },
        private: { '.read': host, '.validate': 'newData.isString() && newData.val().length <= 4000000' },
        public: { '.read': reader, '.validate': 'newData.isString() && newData.val().length <= 50000' },
        expires: { '.read': reader },
        tickets: {
          $uid: {
            '.write':
              active +
              ' && $uid === auth.uid && !' +
              room +
              ".child('blocked').child(auth.uid).exists() && " +
              field('locked') +
              ' === false && newData.isString() && newData.val() === ' +
              field('secret'),
          },
        },
        members: {
          '.read': reader,
          $uid: {
            '.write':
              self +
              ' && newData.exists() && ((!data.exists() && ' +
              field('locked') +
              ' === false) || (data.exists() && ' +
              field('lobby') +
              ' === true && ' +
              field('locked') +
              ' === false))',
            '.validate':
              "newData.hasChildren(['name','role','team']) && ((newData.child('role').val() === 'player' && " +
              sides("newData.child('team').val()") +
              ") || ((newData.child('role').val() === 'tv' || newData.child('role').val() === 'viewer') && newData.child('team').val() === -1))",
            name: {
              '.validate':
                'newData.isString() && newData.val().length > 0 && newData.val().length <= 24 && newData.val().matches(/.*[^ ].*/)',
            },
            role: { '.validate': 'newData.isString()' },
            team: { '.validate': 'newData.isNumber()' },
            $other: { '.validate': false },
          },
        },
        displays: {
          '.read': host,
          $uid: {
            $window: {
              '.write':
                self +
                ' && ' +
                member +
                ".child('role').val() === 'tv' && (!newData.exists() || newData.val() === true)",
            },
          },
        },
        winner: {
          '.read': reader,
          '.write':
            ticket +
            ' && ' +
            field('open') +
            " === true && !data.exists() && newData.child('uid').val() === auth.uid && newData.child('epoch').val() === " +
            field('epoch') +
            ' && ' +
            member +
            ".child('role').val() === 'player' && " +
            sides(member + ".child('team').val()"),
          '.validate': "newData.hasChildren(['uid','epoch'])",
          uid: { '.validate': 'newData.isString()' },
          epoch: { '.validate': 'newData.isNumber()' },
          $other: { '.validate': false },
        },
      },
    },
  },
}
writeFileSync('database.rules.json', JSON.stringify(db, null, 2) + '\n')
