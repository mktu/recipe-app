import { describe, expect, it } from 'vitest'
import { NOTE_IMAGE_POLL_MAX_ERRORS, NOTE_IMAGE_POLL_TIMEOUT_MS, nextNoteImagePollStep } from './note-image-poll'

const base = { consecutiveErrors: 0, elapsedMs: 0 }

describe('nextNoteImagePollStep', () => {
  it('生成待ち・生成中なら続ける', () => {
    expect(nextNoteImagePollStep({ ...base, status: 'pending' })).toBe('continue')
    expect(nextNoteImagePollStep({ ...base, status: 'generating' })).toBe('continue')
  })

  it('ready なら差し替わった', () => {
    expect(nextNoteImagePollStep({ ...base, status: 'ready' })).toBe('ready')
  })

  it('failed・none なら作れなかった', () => {
    expect(nextNoteImagePollStep({ ...base, status: 'failed' })).toBe('failed')
    expect(nextNoteImagePollStep({ ...base, status: 'none' })).toBe('failed')
  })

  it('pending のまま時間が過ぎたら打ち切る', () => {
    expect(nextNoteImagePollStep({ ...base, status: 'pending', elapsedMs: NOTE_IMAGE_POLL_TIMEOUT_MS })).toBe('timeout')
  })

  it('取り直しの失敗が続いたら打ち切る', () => {
    expect(nextNoteImagePollStep({ status: null, consecutiveErrors: NOTE_IMAGE_POLL_MAX_ERRORS - 1, elapsedMs: 0 })).toBe('continue')
    expect(nextNoteImagePollStep({ status: null, consecutiveErrors: NOTE_IMAGE_POLL_MAX_ERRORS, elapsedMs: 0 })).toBe('error')
  })

  it('取り直せなくても時間が過ぎたら打ち切る', () => {
    expect(nextNoteImagePollStep({ status: null, consecutiveErrors: 1, elapsedMs: NOTE_IMAGE_POLL_TIMEOUT_MS })).toBe('timeout')
  })
})
