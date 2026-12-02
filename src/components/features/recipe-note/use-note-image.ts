'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useAuthedFetch } from '@/hooks/use-authed-fetch'
import type { RecipeNoteView } from '@/types/recipe'
import { NOTE_IMAGE_POLL_INTERVAL_MS, nextNoteImagePollStep, type NoteImagePollStep } from './note-image-poll'

const POLL_END_MESSAGES: Record<Exclude<NoteImagePollStep, 'continue'>, () => void> = {
  ready: () => toast.success('画像を作り直しました'),
  failed: () => toast.error('画像を作れませんでした。今の画像のままです'),
  timeout: () => toast('時間がかかっています。あとで開き直すと変わっているかもしれません'),
  error: () => toast.error('画像の状態を確かめられませんでした。あとで開き直してください'),
}

async function errorMessage(res: Response, fallback: string): Promise<string> {
  const body = await res.json().catch(() => null)
  return typeof body?.error === 'string' ? body.error : fallback
}

/** 作り直しの結果を待つ。時間・連続した失敗・画面を離れたときに打ち切る（`nextNoteImagePollStep`） */
function useNoteImagePoll(reloadNote: () => Promise<RecipeNoteView | null>) {
  const [isWaiting, setIsWaiting] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pollIdRef = useRef(0)

  const stopPolling = useCallback(() => {
    pollIdRef.current++
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
    setIsWaiting(false)
  }, [])

  // 画面を離れたら待つのをやめる（pollIdRef を進めると、取り直し中の分も次を予約しない）
  useEffect(() => () => {
    pollIdRef.current++
    if (timerRef.current) clearTimeout(timerRef.current)
  }, [])

  const startPolling = useCallback(() => {
    const pollId = ++pollIdRef.current
    const startedAt = Date.now()
    let consecutiveErrors = 0
    setIsWaiting(true)

    const tick = async () => {
      const note = await reloadNote()
      if (pollId !== pollIdRef.current) return
      consecutiveErrors = note ? 0 : consecutiveErrors + 1
      const step = nextNoteImagePollStep({ status: note?.imageStatus ?? null, consecutiveErrors, elapsedMs: Date.now() - startedAt })
      if (step === 'continue') {
        timerRef.current = setTimeout(tick, NOTE_IMAGE_POLL_INTERVAL_MS)
        return
      }
      setIsWaiting(false)
      POLL_END_MESSAGES[step]()
    }
    timerRef.current = setTimeout(tick, NOTE_IMAGE_POLL_INTERVAL_MS)
  }, [reloadNote])

  return { isWaiting, startPolling, stopPolling }
}

/**
 * マイレシピの AI 画像の作り直し・外す（#293）。
 * 作り直しは、この画面で押したときだけ結果を待つ（開き直したときは自動で待ち始めない）
 */
export function useNoteImage(noteId: string, reloadNote: () => Promise<RecipeNoteView | null>) {
  const authedFetch = useAuthedFetch()
  const [isRemoving, setIsRemoving] = useState(false)
  const { isWaiting, startPolling, stopPolling } = useNoteImagePoll(reloadNote)

  const regenerate = useCallback(async () => {
    try {
      const res = await authedFetch(`/api/notes/${noteId}/image`, { method: 'POST' })
      if (!res.ok) {
        toast.error(await errorMessage(res, '画像の作り直しを始められませんでした'))
        return
      }
      startPolling()
    } catch {
      toast.error('画像の作り直しを始められませんでした')
    }
  }, [noteId, authedFetch, startPolling])

  const remove = useCallback(async () => {
    stopPolling()
    setIsRemoving(true)
    try {
      const res = await authedFetch(`/api/notes/${noteId}/image`, { method: 'DELETE' })
      if (!res.ok) throw new Error(await errorMessage(res, '画像を外せませんでした'))
      await reloadNote()
      toast.success('画像を外しました')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '画像を外せませんでした')
    } finally {
      setIsRemoving(false)
    }
  }, [noteId, authedFetch, reloadNote, stopPolling])

  return { regenerate, remove, isWaiting, isRemoving }
}
