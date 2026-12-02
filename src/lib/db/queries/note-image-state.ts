import type { SupabaseClient } from '@supabase/supabase-js'
import { NOTE_IMAGE_MONTHLY_LIMIT } from '@/lib/note-image/constants'
import type { Database } from '@/types/database'
import type { NoteImageStatus } from '@/types/recipe'

const NOTE_IMAGE_STATUSES: readonly NoteImageStatus[] = ['none', 'pending', 'generating', 'ready', 'failed']

export function toNoteImageStatus(value: string): NoteImageStatus {
  return (NOTE_IMAGE_STATUSES as readonly string[]).includes(value) ? (value as NoteImageStatus) : 'none'
}

/** 今月あと何枚作れるか。ボタンの表示用で、上限の最終的な判定は生成の確保（claim）が行う */
export async function fetchMonthlyNoteImageRemaining(client: SupabaseClient<Database>, userId: string): Promise<number> {
  const { data, error } = await client.rpc('count_monthly_note_image_generations', { p_user_id: userId })
  if (error) throw error
  return Math.max(0, NOTE_IMAGE_MONTHLY_LIMIT - (data ?? 0))
}
