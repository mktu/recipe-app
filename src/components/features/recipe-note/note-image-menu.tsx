'use client'

import { useState } from 'react'
import { ImageOff, MoreHorizontal, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { NOTE_IMAGE_MONTHLY_LIMIT } from '@/lib/note-image/constants'

/** 残りがこの枚数以下になったら知らせる。登録時の生成も同じ上限を使うので、尽きる前に気付けるように */
const REMAINING_WARNING_THRESHOLD = 10

interface NoteImageMenuProps {
  hasImage: boolean
  monthlyRemaining: number
  isBusy: boolean
  onRegenerate: () => void
  onRemove: () => void
}

export function NoteImageMenu({ hasImage, monthlyRemaining, isBusy, onRegenerate, onRemove }: NoteImageMenuProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const choose = (action: () => void) => {
    setIsMenuOpen(false)
    action()
  }

  return (
    <>
      <Popover open={isMenuOpen} onOpenChange={setIsMenuOpen}>
        <PopoverTrigger asChild>
          <Button variant="secondary" size="icon" className="absolute right-2 bottom-2 h-8 w-8 rounded-full opacity-90" aria-label="画像のメニュー">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-1">
          <Button
            variant="ghost"
            className="h-auto w-full justify-start py-2 text-left"
            disabled={isBusy || monthlyRemaining === 0}
            onClick={() => choose(onRegenerate)}
          >
            <RefreshCw className="mr-2 h-4 w-4 shrink-0" />
            <span className="flex flex-col">
              <span>{hasImage ? '画像を作り直す' : '画像を作る'}</span>
              <RemainingNote monthlyRemaining={monthlyRemaining} />
            </span>
          </Button>
          {hasImage && (
            <Button variant="ghost" className="w-full justify-start" disabled={isBusy} onClick={() => choose(() => setIsConfirmOpen(true))}>
              <ImageOff className="mr-2 h-4 w-4" />
              画像を外す
            </Button>
          )}
        </PopoverContent>
      </Popover>
      <RemoveImageDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen} onRemove={onRemove} />
    </>
  )
}

function RemainingNote({ monthlyRemaining }: { monthlyRemaining: number }) {
  if (monthlyRemaining === 0) {
    return (
      <span className="text-xs font-normal whitespace-normal text-muted-foreground">
        今月の上限（{NOTE_IMAGE_MONTHLY_LIMIT} 枚）に達しました。新しく登録したマイレシピも表紙になります
      </span>
    )
  }
  if (monthlyRemaining > REMAINING_WARNING_THRESHOLD) return null
  return <span className="text-xs font-normal text-muted-foreground">今月あと {monthlyRemaining} 枚</span>
}

interface RemoveImageDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onRemove: () => void
}

function RemoveImageDialog({ open, onOpenChange, onRemove }: RemoveImageDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>画像を外しますか？</AlertDialogTitle>
          <AlertDialogDescription>外した画像は元に戻せません。料理名の表紙が出るようになります。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>キャンセル</AlertDialogCancel>
          <AlertDialogAction onClick={onRemove}>外す</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
