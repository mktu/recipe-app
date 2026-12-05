import { createServerClient } from '@/lib/db/client'
import { getUserIdByLineUserId } from '@/lib/db/queries/users'
import { isNoteNotFoundError } from '@/lib/db/queries/recipe-notes'
import { removeNoteImageFiles } from '@/lib/db/queries/note-image-files'
import { NOTE_IMAGE_MAX_ATTEMPTS, NOTE_IMAGE_MONTHLY_LIMIT } from '@/lib/note-image/constants'
import { noteImagePathFromUrl } from '@/lib/note-image/storage-url'

/** requested: 受け付けた / busy: 生成中 / limit: 今月の上限 / not_found: ノートが無い・他人のノート */
export type RegenerationResult = 'requested' | 'busy' | 'limit' | 'not_found'

/** AI 画像の作り直しを受け付ける（pending にする）。生成を頼むのは呼び出し側 */
export async function requestNoteImageRegeneration(lineUserId: string, noteId: string): Promise<RegenerationResult> {
  const client = createServerClient()
  const userId = await getUserIdByLineUserId(client, lineUserId)
  if (!userId) return 'not_found'

  const { data, error } = await client.rpc('request_note_image_regeneration', {
    p_note_id: noteId,
    p_user_id: userId,
    p_monthly_limit: NOTE_IMAGE_MONTHLY_LIMIT,
    // 試す回数ではなく生成側（claim）の上限。RPC はこれから 1 引いて残りを 1 回にするので、claim に渡す値と揃える
    p_max_attempts: NOTE_IMAGE_MAX_ATTEMPTS,
  })
  if (isNoteNotFoundError(error)) return 'not_found'
  if (error) throw error
  return data as RegenerationResult
}

/** AI 画像を外して表紙に戻す。ノートが無ければ false */
export async function removeNoteGeneratedImage(lineUserId: string, noteId: string): Promise<boolean> {
  const client = createServerClient()
  const userId = await getUserIdByLineUserId(client, lineUserId)
  if (!userId) return false

  const { data, error } = await client.rpc('remove_note_generated_image', { p_note_id: noteId, p_user_id: userId })
  if (isNoteNotFoundError(error)) return false
  if (error) throw error

  const path = noteImagePathFromUrl(data)
  if (path) await removeNoteImageFiles(client, [path])
  return true
}
