'use client'

import { recipeImageOrCover } from '@/lib/recipe/cover-image'
import type { RecipeNoteView } from '@/types/recipe'
import { NoteImageMenu } from './note-image-menu'
import { useNoteImage } from './use-note-image'

interface NoteImageProps {
  note: RecipeNoteView
  reloadNote: () => Promise<RecipeNoteView | null>
}

/** ノートの画像と、AI 画像の作り直し・外すメニュー（#293） */
export function NoteImage({ note, reloadNote }: NoteImageProps) {
  const { regenerate, remove, isWaiting, isRemoving } = useNoteImage(note.id, reloadNote)
  const isGenerating = note.imageStatus === 'pending' || note.imageStatus === 'generating'

  return (
    <div className="space-y-1">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={recipeImageOrCover(note.imageUrl, note.title)} alt="" className="h-full w-full object-cover" />
        {/* 図鑑に出ていないノート（Epic #172）は画像を表示する先が無い */}
        {note.recipeId && (
          <NoteImageMenu
            hasImage={note.imageUrl !== null}
            monthlyRemaining={note.imageMonthlyRemaining}
            isBusy={isWaiting || isRemoving}
            onRegenerate={regenerate}
            onRemove={remove}
          />
        )}
      </div>
      <GeneratingNote isWaiting={isWaiting} isGenerating={isGenerating} />
    </div>
  )
}

function GeneratingNote({ isWaiting, isGenerating }: { isWaiting: boolean; isGenerating: boolean }) {
  if (isWaiting) return <p className="text-xs text-muted-foreground" role="status">画像を作成中…（十数秒かかります）</p>
  if (isGenerating) return <p className="text-xs text-muted-foreground">画像を作成中です。あとで開き直すと変わります</p>
  return null
}
