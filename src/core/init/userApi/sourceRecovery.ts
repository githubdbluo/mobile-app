export const SOURCE_RECOVERY_INTERVAL_MS = 30_000
const FAILED_PROBE_BACKOFF_MS = 5 * 60_000
const RECENT_PROBE_MS = 10_000

interface SourceHealthEntry {
  offReason?: string
  userEnabled?: boolean
  eligibilityUntilMs?: number | null
  sleeping?: boolean
  wakeEtaMs?: number
  lastProbe?: number
}

export type SourceRecoverySnapshot = Record<string, SourceHealthEntry | undefined>

export interface SourceRecoveryProbe {
  applied?: boolean
  outcome?: string
}

export const createSourceRecovery = ({
  getSnapshot,
  probe,
  isCurrent,
  now = Date.now,
}: {
  getSnapshot: () => Promise<SourceRecoverySnapshot>
  probe: (id: string) => Promise<SourceRecoveryProbe>
  isCurrent: () => boolean
  now?: () => number
}) => {
  const retryAfter = new Map<string, number>()
  const state = { running: false }

  return async() => {
    if (state.running || !isCurrent()) return false
    state.running = true
    try {
      const snapshot = await getSnapshot()
      if (!isCurrent() || !snapshot || typeof snapshot !== 'object') return false
      const time = now()
      const entries = Object.entries(snapshot)
      for (const id of retryAfter.keys()) {
        if (snapshot[id]?.offReason !== 'AUTO_OFF_PROBE') retryAfter.delete(id)
      }
      const next = entries.find(([id, entry]) =>
        entry?.offReason === 'AUTO_OFF_PROBE' &&
        entry.userEnabled === true &&
        typeof entry.eligibilityUntilMs === 'number' &&
        entry.eligibilityUntilMs > 0 &&
        entry.eligibilityUntilMs <= time &&
        (!entry.sleeping || entry.wakeEtaMs === 0) &&
        (entry.lastProbe ?? 0) + RECENT_PROBE_MS <= time &&
        (retryAfter.get(id) ?? 0) <= time,
      )
      if (!next) return false
      const [id] = next
      retryAfter.set(id, time + FAILED_PROBE_BACKOFF_MS)
      const result = await probe(id)
      if (result?.applied && result.outcome === 'PASS') retryAfter.set(id, now() + SOURCE_RECOVERY_INTERVAL_MS)
      return result?.applied === true && isCurrent()
    } finally {
      state.running = false
    }
  }
}
