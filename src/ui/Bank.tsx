import { useState } from 'react'
import { Copy, Trash2, Plus, ArrowUp, Download, Upload } from 'lucide-react'
import { emptyQuestion, emptyAnswer, used, bank, validate, bulk, csv, fromCsv, checkPack } from '../bank'
import original from '../questions.json'
import { write } from '../sync/types'
import { newGame, project, type Question, type Answer } from '../game'
import { config } from '../bank'
import { BoardView } from './TV'
import { Header, Field, Check, Num, Modal, message } from './shared'
function download(data: string, extension: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'text/plain' }))
  a.download = 'showdown.' + extension
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export function Bank() {
  const [qs, set] = useState(bank),
    [played, track] = useState(used),
    [search, find] = useState(''),
    [cat, filter] = useState('')
  const [draft, edit] = useState<Question | null>(null),
    [show, open] = useState(false),
    [text, change] = useState('')
  const [error, warn] = useState(''),
    [replace, toggle] = useState(false)
  function save(next: Question[]) {
    write('bank', next)
    set(next)
  }
  function load(data: unknown) {
    try {
      const additions = checkPack(data)
      if (replace && !confirm('Replace the entire question bank with this import?')) return
      save(replace ? additions : [...qs, ...additions])
      toggle(false)
      warn('')
      open(false)
      change('')
      find('')
      filter('')
    } catch (e) {
      warn(message(e))
    }
  }
  const list = qs.filter(
    (q) =>
      (!cat || cat === q.category) &&
      [q.prompt, q.category, ...q.answers.map((a) => a.text)]
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase()),
  )
  return (
    <div className="page narrow">
      <Header title="Question bank" />
      <div className="panel stack">
        <div className="row between wrap">
          <h1>{qs.length} surveys</h1>
          <div className="row wrap">
            <button
              onClick={() => {
                open(true)
                warn('')
              }}
            >
              <Upload /> Import
            </button>
            <button onClick={() => edit(emptyQuestion())} className="primary">
              <Plus /> Add question
            </button>
          </div>
        </div>
        <p>
          Saved on this browser. The original 16 surveys use simulated results and are publicly bundled.
          Custom surveys stay here until selected for a game.
        </p>
        <div className="cols">
          <input
            placeholder="Search surveys"
            aria-label="Search"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <select aria-label="Category" value={cat} onChange={(e) => filter(e.target.value)}>
            <option value="">All categories</option>
            {[...new Set(qs.map((q) => q.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="row wrap">
          <button onClick={() => download(JSON.stringify(qs, null, 2), 'json')}>
            <Download /> JSON
          </button>
          <button onClick={() => download(csv(qs), 'csv')}>
            <Download /> CSV
          </button>
          <button
            onClick={() => {
              if (confirm('Clear history of previously played surveys?')) {
                track([])
                write('used', [])
              }
            }}
          >
            Clear history
          </button>
          <button
            onClick={() => {
              if (confirm('Replace your whole bank with the 16 originals? Export a backup first.')) {
                save(original)
                filter('')
                find('')
              }
            }}
          >
            Restore originals
          </button>
        </div>
        {list.map((q) => (
          <div className="bank-row row" key={q.id}>
            <button className="plain grow" onClick={() => edit(q)}>
              <small>
                {q.category} · {q.answers.length} answers {played.includes(q.prompt) ? ' · Played' : ''}{' '}
                {!q.active ? ' · Inactive' : ''}
              </small>
              {q.prompt}
            </button>
            <button
              title="Duplicate"
              onClick={() => edit({ ...q, id: crypto.randomUUID(), prompt: q.prompt + ' (copy)' })}
            >
              <Copy />
            </button>
            <button
              title="Delete"
              onClick={() => {
                if (confirm('Delete this survey?')) save(qs.filter((x) => x !== q))
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {!list.length && <p>No matching questions.</p>}
      </div>
      {draft && (
        <Editor
          q={draft}
          set={edit}
          close={() => edit(null)}
          save={() => {
            save(
              qs.some((q) => q.id === draft.id)
                ? qs.map((q) => (q.id === draft.id ? draft : q))
                : [...qs, draft],
            )
            edit(null)
          }}
        />
      )}
      {show && (
        <Modal title="Import surveys" close={() => open(false)}>
          <p>
            Import from a JSON or CSV export, or paste a question followed by answer and point pairs.
            Leave a blank line between questions.
          </p>
          <Check label="Replace the bank instead of appending" value={replace} change={toggle} />
          <input
            type="file"
            accept=".csv,.json"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              try {
                const raw = await f.text()
                load(f.name.toLowerCase().endsWith('.csv') ? fromCsv(raw) : JSON.parse(raw))
              } catch (err) {
                warn(message(err))
              }
            }}
          />
          <textarea
            rows={9}
            value={text}
            onChange={(e) => change(e.target.value)}
            placeholder={'Name a hot drink.\nTea 55\nCoffee 45'}
          />
          {error && <p className="error">{error}</p>}
          <button
            className="primary"
            onClick={() => {
              try {
                load(bulk(text))
              } catch (err) {
                warn(message(err))
              }
            }}
          >
            Add pasted questions
          </button>
        </Modal>
      )}
    </div>
  )
}
function Editor({
  q,
  set,
  save,
  close,
}: {
  q: Question
  set: (q: Question) => void
  save: () => void
  close: () => void
}) {
  const patch = (v: Partial<Question>) => set({ ...q, ...v })
  const answer = (i: number, v: Partial<Answer>) =>
    patch({ answers: q.answers.map((a, j) => (i === j ? { ...a, ...v } : a)) })
  const total = q.answers.reduce((sum, a) => sum + a.points, 0)
  const game = newGame({ ...config(), deck: [q] })
  game.phase = 'reveal'
  game.shown = q.answers.map((_, i) => i)
  return (
    <Modal title="Edit survey" close={close}>
      <Field label="Question" value={q.prompt} change={(prompt) => patch({ prompt })} max={180} />
      <Field label="Category" value={q.category} change={(category) => patch({ category })} max={40} />
      <Check label="Active" value={q.active} change={(active) => patch({ active })} />
      {q.answers.map((a, i) => (
        <div key={i} className="answer-edit">
          <Field
            label={'Answer ' + (i + 1)}
            max={70}
            value={a.text}
            change={(text) => answer(i, { text })}
          />
          <Num label="Points" value={a.points} change={(points) => answer(i, { points })} />
          <button
            title="Move up"
            disabled={!i}
            onClick={() => {
              const v = [...q.answers]
              v.splice(i, 1)
              v.splice(i - 1, 0, a)
              patch({ answers: v })
            }}
          >
            <ArrowUp />
          </button>
          <button
            title="Delete answer"
            disabled={q.answers.length <= 2}
            onClick={() => patch({ answers: q.answers.filter((x) => x !== a) })}
          >
            <Trash2 />
          </button>
          <input
            className="col-span-full"
            aria-label="Accepted alternatives"
            placeholder="Accepted alternatives"
            maxLength={180}
            value={a.aliases}
            onChange={(e) => answer(i, { aliases: e.target.value })}
          />
        </div>
      ))}
      <button
        disabled={q.answers.length >= 8}
        onClick={() => patch({ answers: [...q.answers, emptyAnswer()] })}
      >
        Add answer
      </button>
      <p className={total !== 100 ? 'error' : ''}>
        {total} / 100 points {total !== 100 ? '· You can keep this custom total.' : ''}
      </p>
      <details>
        <summary>Preview board</summary>
        <BoardView b={project(game)} />
      </details>
      {validate(q) && <p>{validate(q)}</p>}
      <button disabled={!!validate(q)} className="primary" onClick={save}>
        Save survey
      </button>
    </Modal>
  )
}
