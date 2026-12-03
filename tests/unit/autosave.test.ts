import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AutosaveController, draftKeyFor, readDraft, type DraftStorage, type SavePayload, type Saver,
} from '@/features/resumes/autosave'
import { DEFAULT_SETTINGS, emptyContent } from '@/lib/utilities/resume'

const payload = (title: string): SavePayload => ({
  title, targetPosition: '', targetCompany: '', templateId: null, language: 'en',
  content: emptyContent(), settings: DEFAULT_SETTINGS, status: 'draft',
})

const memoryStorage = (): DraftStorage & { data: Map<string, string> } => {
  const data = new Map<string, string>()
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }
}

describe('AutosaveController', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  const make = (save: Saver, extra = {}) => {
    const statuses: string[] = []
    const storage = memoryStorage()
    const c = new AutosaveController({
      save, initialRevision: 1, initialPayload: payload('start'), storage, draftKey: 'k',
      onStatus: (s) => statuses.push(s), debounceMs: 1000, retryDelaysMs: [100, 200], ...extra,
    })
    return { c, statuses, storage }
  }

  it('debounces rapid edits into a single request with the latest payload', async () => {
    const save = vi.fn<Saver>(async (_p, rev) => ({ revision: rev + 1 }))
    const { c, statuses } = make(save)
    c.update(payload('a')); c.update(payload('ab')); c.update(payload('abc'))
    expect(statuses.at(-1)).toBe('unsaved')
    expect(save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1100)
    expect(save).toHaveBeenCalledTimes(1)
    expect(save.mock.calls[0]![0].title).toBe('abc')
    expect(statuses.at(-1)).toBe('saved')
    expect(c.currentRevision).toBe(2)
  })

  it('does not send unchanged payloads', async () => {
    const save = vi.fn<Saver>(async (_p, rev) => ({ revision: rev + 1 }))
    const { c, statuses } = make(save)
    c.update(payload('x'))
    c.update(payload('start')) // back to saved state
    await vi.advanceTimersByTimeAsync(2000)
    expect(save).not.toHaveBeenCalled()
    expect(statuses.at(-1)).not.toBe('unsaved')
  })

  it('serialises requests and never lets an older write land after a newer one', async () => {
    const order: string[] = []
    let release!: () => void
    const save = vi.fn<Saver>(async (p, rev) => {
      order.push(`start:${p.title}@${rev}`)
      if (p.title === 'first') await new Promise<void>((r) => (release = r))
      order.push(`end:${p.title}`)
      return { revision: rev + 1 }
    })
    const { c } = make(save)
    c.update(payload('first'))
    await vi.advanceTimersByTimeAsync(1100) // first request now in flight
    c.update(payload('second'))
    await vi.advanceTimersByTimeAsync(1100) // debounce fires while first still pending
    expect(save).toHaveBeenCalledTimes(1)
    release()
    await vi.advanceTimersByTimeAsync(10)
    expect(order).toEqual(['start:first@1', 'end:first', 'start:second@2', 'end:second'])
    expect(c.status).toBe('saved')
    expect(c.currentRevision).toBe(3)
  })

  it('retries recoverable failures with backoff, then succeeds', async () => {
    let n = 0
    const save = vi.fn<Saver>(async (_p, rev) => {
      if (++n < 3) throw new Error('Failed to fetch')
      return { revision: rev + 1 }
    })
    const { c, statuses } = make(save)
    c.update(payload('x'))
    await vi.advanceTimersByTimeAsync(1000 + 100 + 200 + 50)
    expect(save).toHaveBeenCalledTimes(3)
    expect(statuses.at(-1)).toBe('saved')
  })

  it('reports error after retries are exhausted, keeps a local draft, and manual retry works', async () => {
    let fail = true
    const save = vi.fn<Saver>(async (_p, rev) => {
      if (fail) throw new Error('Failed to fetch')
      return { revision: rev + 1 }
    })
    const { c, storage } = make(save)
    c.update(payload('offline edit'))
    await vi.advanceTimersByTimeAsync(2000)
    expect(c.status).toBe('error')
    const draft = readDraft(storage, 'k')
    expect(draft?.payload.title).toBe('offline edit')
    fail = false
    await expect(c.retry()).resolves.toBe(true)
    expect(c.status).toBe('saved')
    expect(storage.data.has('k')).toBe(false) // draft cleared after success
  })

  it('stops on revision conflict instead of overwriting newer data', async () => {
    const save = vi.fn<Saver>(async () => { throw Object.assign(new Error('revision_conflict'), { code: '40001' }) })
    const { c } = make(save)
    c.update(payload('stale'))
    await vi.advanceTimersByTimeAsync(1100)
    expect(c.status).toBe('conflict')
    expect(save).toHaveBeenCalledTimes(1)
    c.update(payload('more')) // ignored in conflict state
    await vi.advanceTimersByTimeAsync(5000)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('does not retry non-recoverable errors', async () => {
    const save = vi.fn<Saver>(async () => { throw Object.assign(new Error('violates check'), { code: '23514' }) })
    const { c } = make(save)
    c.update(payload('bad'))
    await vi.advanceTimersByTimeAsync(5000)
    expect(save).toHaveBeenCalledTimes(1)
    expect(c.status).toBe('error')
  })

  it('creates snapshots only on checkpoints or after the interval, not on every save', async () => {
    let now = 0
    const save = vi.fn<Saver>(async (_p, rev) => ({ revision: rev + 1 }))
    const { c } = make(save, { now: () => now, snapshotIntervalMs: 60_000 })
    c.update(payload('a'))
    await vi.advanceTimersByTimeAsync(1100)
    c.update(payload('ab'))
    await vi.advanceTimersByTimeAsync(1100)
    expect(save.mock.calls.map((x) => x[2].snapshot)).toEqual([false, false])
    now = 61_000
    c.update(payload('abc'))
    await vi.advanceTimersByTimeAsync(1100)
    expect(save.mock.calls[2]![2].snapshot).toBe(true)
    c.update(payload('abcd'))
    const p = c.checkpoint('Manual checkpoint')
    await vi.advanceTimersByTimeAsync(10)
    await p
    expect(save.mock.calls[3]![2]).toEqual({ snapshot: true, description: 'Manual checkpoint' })
  })

  it('flush() saves immediately without waiting for the debounce', async () => {
    const save = vi.fn<Saver>(async (_p, rev) => ({ revision: rev + 1 }))
    const { c } = make(save)
    c.update(payload('leaving'))
    await expect(c.flush()).resolves.toBe(true)
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('exposes draft key helper', () => {
    expect(draftKeyFor('abc')).toBe('cvforge:draft:abc')
  })
})
