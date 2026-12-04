'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/lib/auth'
import { useAuthedFetch } from '@/hooks/use-authed-fetch'
import type { RecipeNoteFields, RecipeNoteView } from '@/types/recipe'

/**
 * 保存後の取り直しに失敗したときの表示用。送った内容をそのまま当てる。
 * 空の材料・手順行はサーバー側で落ちるので、ここでも落として揃える（parseNoteFields）
 */
function applyFields(note: RecipeNoteView, fields: RecipeNoteFields): RecipeNoteView {
  return {
    ...note,
    ...fields,
    ingredients: fields.ingredients.filter((i) => i.name.trim()),
    steps: fields.steps.filter((s) => s.trim()),
  }
}

/** 読み込み中・エラーの表示に切り替えずに取り直す。失敗したら null */
function fetchNoteQuietly(authedFetch: ReturnType<typeof useAuthedFetch>, noteId: string): Promise<RecipeNoteView | null> {
  return authedFetch(`/api/notes/${noteId}`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
}

/** ノートの取得と保存。保存が成功したら取り直して、図鑑側に書き戻された値（画像 URL 等）を反映する */
export function useRecipeNote(noteId: string) {
  const { user, isLoading: authLoading, isAuthenticated } = useAuth()
  const authedFetch = useAuthedFetch()
  const [note, setNote] = useState<RecipeNoteView | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // noteId が変わったときの状態リセットはページ側の key で再マウントして行う
  const fetchNote = useCallback(async () => {
    if (!user) return
    try {
      const res = await authedFetch(`/api/notes/${noteId}`)
      if (!res.ok) {
        setError(res.status === 404 ? 'マイレシピが見つかりません' : 'マイレシピの取得に失敗しました')
        return
      }
      setNote(await res.json())
    } catch {
      setError('マイレシピの取得に失敗しました')
    } finally {
      setIsLoading(false)
    }
  }, [noteId, user, authedFetch])

  useEffect(() => {
    if (authLoading || !user) return
    // fetchNote の setState は await の後だけだが、ルールは非同期の境界を見ずに検出する
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchNote()
  }, [authLoading, user, fetchNote])

  // 保存の前に送った取り直し（画像の待ち）が保存の後に返ると、保存前の内容で上書きしてしまう
  const saveCountRef = useRef(0)

  const saveNote = useCallback(async (fields: RecipeNoteFields) => {
    saveCountRef.current++
    const res = await authedFetch(`/api/notes/${noteId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fields),
    })
    if (!res.ok) {
      const body = await res.json().catch(() => null)
      throw new Error(res.status === 400 && body?.error ? body.error : 'マイレシピの保存に失敗しました')
    }
    // 取得中の表示に切り替えると編集フォームが一瞬消えるので、読み込み状態は触らずに取り直す。
    // 保存は済んでいるので、取り直しに失敗しても失敗扱いにはせず、送った内容で表示を更新する
    // （失敗表示にすると二重保存を招き、何もしないと編集前の表示が残る）
    const refreshed = await fetchNoteQuietly(authedFetch, noteId)
    setNote((prev) => refreshed ?? (prev && applyFields(prev, fields)))
  }, [noteId, authedFetch])

  /** 画像の作り直しを待つ間の取り直し。失敗しても画面はそのまま（呼び出し側が回数を数える） */
  const reloadNote = useCallback(async (): Promise<RecipeNoteView | null> => {
    const saveCount = saveCountRef.current
    const refreshed = await fetchNoteQuietly(authedFetch, noteId)
    if (refreshed && saveCount === saveCountRef.current) setNote(refreshed)
    return refreshed
  }, [noteId, authedFetch])

  return { note, isLoading: authLoading || isLoading, isAuthenticated, error, saveNote, reloadNote }
}
