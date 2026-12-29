import Image from 'next/image'
import { coverColor } from '@/lib/recipe/cover-image'

interface LineRecipeRowProps {
  title: string
  minutes: number
  ingredientCount: number
  /** 省くと、画像の無いレシピと同じ「料理名の表紙」になる */
  imageSrc?: string
  /** 「材料」ボタンを丸で囲んで、押す場所を示す */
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
      <div className="relative">
        <span className="block rounded-full border border-[#d98a00] px-2.5 py-0.5 text-[13px] whitespace-nowrap text-[#9a5b00]">
          材料
        </span>
        {ingredientsTapped && <TapMark />}
      </div>
    </div>
  )
}

function TapMark() {
  return (
    <>
      <svg
        viewBox="0 0 72 44"
        fill="none"
        stroke="#d92d20"
        strokeWidth="3"
        strokeLinecap="round"
        className="absolute top-1/2 left-1/2 w-[72px] -translate-x-1/2 -translate-y-1/2"
      >
        <path d="M48 4C28 0 4 7 3 22s22 20 38 19 28-9 28-20S52 3 32 5" />
      </svg>
      <span className="absolute top-full left-1/2 mt-2 -translate-x-1/2 text-[11px] leading-none font-bold whitespace-nowrap text-[#d92d20]">
        タップ
      </span>
    </>
  )
}
