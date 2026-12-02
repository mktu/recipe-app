import type { NoteImageStatus } from '@/types/recipe'

export const NOTE_IMAGE_POLL_INTERVAL_MS = 3_000
/**
 * 状態だけでは終わりを決めない。`after()` の失敗や cron が動いていない環境では pending のまま残り、
 * 失敗の作り直しも cron（5 分ごと）を待つため。打ち切っても裏の生成は cron が続ける
 */
export const NOTE_IMAGE_POLL_TIMEOUT_MS = 60_000
export const NOTE_IMAGE_POLL_MAX_ERRORS = 3

export type NoteImagePollStep = 'continue' | 'ready' | 'failed' | 'timeout' | 'error'

interface PollInput {
  /** 取り直せなかったら null */
  status: NoteImageStatus | null
  consecutiveErrors: number
  elapsedMs: number
}

/**
 * 作り直しを押したあとの 1 回の取り直しの結果から、次にどうするかを決める。
 * 押した時点で pending にしてあるので、ready は新しい画像ができたこと、none / failed は作れなかったことを表す
 * （none は月の上限に達したか、待つ間に外された）
 */
export function nextNoteImagePollStep({ status, consecutiveErrors, elapsedMs }: PollInput): NoteImagePollStep {
  if (status === 'ready') return 'ready'
  if (status === 'failed' || status === 'none') return 'failed'
  if (consecutiveErrors >= NOTE_IMAGE_POLL_MAX_ERRORS) return 'error'
  if (elapsedMs >= NOTE_IMAGE_POLL_TIMEOUT_MS) return 'timeout'
  return 'continue'
}
