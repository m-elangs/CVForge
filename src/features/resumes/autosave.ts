import type { ResumeContent, ResumeSettings, ResumeStatus } from '@/types/resume'
import { stableStringify } from '@/lib/utilities/resume'

export interface SavePayload {
  title: string
  targetPosition: string
  targetCompany: string
  templateId: string | null
  language: 'en' | 'id'
  content: ResumeContent
  settings: ResumeSettings
  status: ResumeStatus
}

export type SaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error' | 'conflict'

export interface SaveOptions { snapshot: boolean; description: string }
export type Saver = (payload: SavePayload, expectedRevision: number, options: SaveOptions) => Promise<{ revision: number }>

export interface DraftStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export interface AutosaveConfig {
  save: Saver
  initialRevision: number
  initialPayload: SavePayload
  debounceMs?: number
  /** Minimum time between automatic version snapshots. */
  snapshotIntervalMs?: number
  retryDelaysMs?: number[]
  storage?: DraftStorage | null
  draftKey?: string
  onStatus?: (status: SaveStatus, info: { error?: string; savedAt?: number }) => void
  isConflict?: (err: unknown) => boolean
  isRecoverable?: (err: unknown) => boolean
  now?: () => number
}

export interface StoredDraft { payload: SavePayload; baseRevision: number; savedAt: number }

const errText = (e: unknown): string => (e instanceof Error ? e.message : String(e))

export const defaultIsConflict = (e: unknown): boolean =>
  /revision_conflict/.test(errText(e)) || (typeof e === 'object' && e !== null && (e as { code?: string }).code === '40001')

export const defaultIsRecoverable = (e: unknown): boolean => {
  if (defaultIsConflict(e)) return false
  const code = typeof e === 'object' && e !== null ? (e as { code?: string; status?: number }).code : undefined
  const status = typeof e === 'object' && e !== null ? (e as { status?: number }).status : undefined
  if (code === 'P0002' || code === '42501' || code === '23514' || code === '54000') return false
  if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) return false
  return true // network failures, timeouts, 5xx
}

/**
 * Serialised, debounced, retrying saver with optimistic concurrency.
 *
 * Guarantees:
 *  - at most one request in flight, so older payloads can never land after newer ones;
 *  - identical payloads are never sent;
 *  - every request carries the latest known revision, so a stale tab is rejected by the DB;
 *  - versions snapshots are taken only on explicit checkpoints or after the snapshot interval.
 */
export class AutosaveController {
  private cfg: Required<Pick<AutosaveConfig, 'debounceMs' | 'snapshotIntervalMs' | 'retryDelaysMs'>> & AutosaveConfig
  private revision: number
  private latest: SavePayload
  private lastSavedKey: string
  private timer: ReturnType<typeof setTimeout> | null = null
  private inFlight: Promise<void> | null = null
  private lastSnapshotAt: number
  private forceSnapshot: string | null = null
  private disposed = false
  status: SaveStatus = 'idle'
  lastError: string | undefined
  savedAt: number | undefined

  constructor(config: AutosaveConfig) {
    this.cfg = { debounceMs: 1200, snapshotIntervalMs: 5 * 60_000, retryDelaysMs: [1000, 3000, 8000], ...config }
    this.revision = config.initialRevision
    this.latest = config.initialPayload
    this.lastSavedKey = stableStringify(config.initialPayload)
    this.lastSnapshotAt = this.now()
  }

  private now(): number { return (this.cfg.now ?? Date.now)() }

  get currentRevision(): number { return this.revision }
  get hasUnsavedChanges(): boolean { return stableStringify(this.latest) !== this.lastSavedKey }

  private setStatus(s: SaveStatus, error?: string) {
    this.status = s
    this.lastError = error
    this.cfg.onStatus?.(s, { error, savedAt: this.savedAt })
  }

  /** Report the newest editor state. Cheap to call on every change. */
  update(payload: SavePayload): void {
    if (this.disposed || this.status === 'conflict') return
    this.latest = payload
    if (!this.hasUnsavedChanges) {
      if (this.timer) { clearTimeout(this.timer); this.timer = null }
      if (this.status === 'unsaved') this.setStatus(this.savedAt ? 'saved' : 'idle')
      return
    }
    this.persistDraft()
    if (this.status !== 'saving') this.setStatus('unsaved')
    this.schedule(this.cfg.debounceMs)
  }

  private schedule(ms: number) {
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => { this.timer = null; void this.run() }, ms)
  }

  private persistDraft() {
    const { storage, draftKey } = this.cfg
    if (!storage || !draftKey) return
    try {
      const draft: StoredDraft = { payload: this.latest, baseRevision: this.revision, savedAt: this.now() }
      storage.setItem(draftKey, JSON.stringify(draft))
    } catch { /* storage full or unavailable: autosave still works online */ }
  }

  private clearDraft() {
    try { if (this.cfg.storage && this.cfg.draftKey) this.cfg.storage.removeItem(this.cfg.draftKey) } catch { /* ignore */ }
  }

  /** Save now (used before export/navigation). Resolves once everything pending is persisted or failed. */
  async flush(): Promise<boolean> {
    if (this.timer) { clearTimeout(this.timer); this.timer = null }
    await this.run()
    return !this.hasUnsavedChanges && this.status !== 'error' && this.status !== 'conflict'
  }

  /** Explicit checkpoint: save and always create a version snapshot (if content changed since the last one). */
  async checkpoint(description: string): Promise<boolean> {
    this.forceSnapshot = description || 'Checkpoint'
    if (!this.hasUnsavedChanges) {
      // Content already saved; still request a snapshot of the current state.
      this.lastSavedKey = ''
    }
    return this.flush()
  }

  /** Manual retry after a failure. */
  retry(): Promise<boolean> { return this.flush() }

  private run(): Promise<void> {
    if (this.inFlight) return this.inFlight
    this.inFlight = this.loop().finally(() => { this.inFlight = null })
    return this.inFlight
  }

  private async loop(): Promise<void> {
    let attempt = 0
    while (!this.disposed && stableStringify(this.latest) !== this.lastSavedKey) {
      const payload = this.latest
      const key = stableStringify(payload)
      const wantSnapshot =
        this.forceSnapshot !== null || this.now() - this.lastSnapshotAt >= this.cfg.snapshotIntervalMs
      const description = this.forceSnapshot ?? 'Autosaved checkpoint'
      this.setStatus('saving')
      try {
        const res = await this.cfg.save(payload, this.revision, { snapshot: wantSnapshot, description })
        this.revision = res.revision
        this.lastSavedKey = key
        if (wantSnapshot) { this.lastSnapshotAt = this.now(); this.forceSnapshot = null }
        this.savedAt = this.now()
        attempt = 0
        if (stableStringify(this.latest) === key) {
          this.clearDraft()
          this.setStatus('saved')
        } else {
          this.setStatus('unsaved') // newer edits arrived while saving; loop sends the latest
        }
      } catch (err) {
        if ((this.cfg.isConflict ?? defaultIsConflict)(err)) {
          this.setStatus('conflict', 'This resume was changed elsewhere. Reload to get the latest version.')
          return
        }
        const recoverable = (this.cfg.isRecoverable ?? defaultIsRecoverable)(err)
        const delay = this.cfg.retryDelaysMs[attempt]
        if (recoverable && delay !== undefined) {
          attempt += 1
          this.persistDraft()
          this.setStatus('saving')
          await new Promise((r) => setTimeout(r, delay))
          continue
        }
        this.persistDraft()
        this.setStatus('error', recoverable ? 'Could not reach the server.' : 'The server rejected this change.')
        return
      }
    }
  }

  dispose(): void {
    this.disposed = true
    if (this.timer) clearTimeout(this.timer)
  }
}

export function readDraft(storage: DraftStorage | null | undefined, key: string): StoredDraft | null {
  if (!storage) return null
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredDraft
    return parsed && parsed.payload && typeof parsed.baseRevision === 'number' ? parsed : null
  } catch {
    return null
  }
}

export const draftKeyFor = (resumeId: string): string => `cvforge:draft:${resumeId}`
