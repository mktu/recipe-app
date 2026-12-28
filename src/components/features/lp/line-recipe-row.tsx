import Image from 'next/image'
import { coverColor } from '@/lib/recipe/cover-image'
import { cn } from '@/lib/utils'

interface LineRecipeRowProps {
  title: string
  minutes: number
  ingredientCount: number
  /** 省くと、画像の無いレシピと同じ「料理名の表紙」になる */
  imageSrc?: string
  /** 「材料」ボタンを押したところを見せる */
  ingredientsTapped?: boolean
}

/** 検索結果の 1 行。見た目は `createVerticalListMessage` に合わせてある */
export function LineRecipeRow({ title, minutes, ingredientCount, imageSrc, ingredientsTapped }: LineRecipeRowProps) {
  return (
    <div className="grid grid-cols-[60px_minmax(0,1fr)_auto] items-center gap-3 px-3.5 py-3">
      {imageSrc ? (
        <Image src={imageSrc} alt="" width={120} height={120} className="size-[60px] rounded-[10px] object-cover" />
      ) : (
        <div
          className="grid size-[60px] place-items-center rounded-[10px] px-1 text-center text-[10px] leading-tight font-bold text-white"
          style={{ background: coverColor(title) }}
        >
          {title}
        </div>
      )}
      <div>
        <p className="leading-snug font-bold">{title}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] whitespace-nowrap text-[#6b6b6b]">
          <span>⏱ {minutes}分</span>
          <span>🍴 {ingredientCount}品</span>
        </p>
      </div>
      <span
        className={cn(
          'rounded-full border border-[#d98a00] px-2.5 py-0.5 text-[13px] whitespace-nowrap text-[#9a5b00]',
          ingredientsTapped && 'bg-[#a86200] font-bold text-white ring-4 ring-lp-yellow/40'
        )}
      >
        材料
      </span>
    </div>
  )
}
