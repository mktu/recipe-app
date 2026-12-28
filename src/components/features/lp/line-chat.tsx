import Image from 'next/image'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface LineChatProps {
  /** 読み上げ用の説明。中身は絵として扱い、1つずつは読ませない */
  label: string
  children: ReactNode
  className?: string
}

/**
 * LINE のやりとりの見本
 *
 * 返信の文言は `src/lib/line/` の実際の返信に合わせてある。返信を変えたら、ここを使う見本も直す
 */
export function LineChat({ label, children, className }: LineChatProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        'grid gap-2.5 rounded-3xl bg-[#8cabd8] px-3.5 pt-[18px] pb-5 text-[15px] leading-normal text-[#1d1d1d] [word-break:normal]',
        className
      )}
    >
      {children}
    </div>
  )
}

export function UserMessage({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-[84%] justify-self-end rounded-[18px] rounded-tr-[4px] bg-[#8de055] px-3.5 py-2 whitespace-pre-line [overflow-wrap:anywhere]">
      {children}
    </div>
  )
}

function BotRow({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[36px_minmax(0,1fr)] items-start gap-2">
      <Image src="/line-icon.png" alt="" width={36} height={36} className="size-9 rounded-full bg-white object-contain" />
      {children}
    </div>
  )
}

export function BotMessage({ children }: { children: ReactNode }) {
  return (
    <BotRow>
      <div className="justify-self-start rounded-[18px] rounded-tl-[4px] bg-white px-3.5 py-2 whitespace-pre-line">
        {children}
      </div>
    </BotRow>
  )
}

export function BotRecipeList({ count, children }: { count: number; children: ReactNode }) {
  return (
    <BotRow>
      <div className="divide-y divide-[#e8e8e8] overflow-hidden rounded-2xl bg-white">
        <p className="px-3.5 pt-3 pb-1.5 font-bold">🔍 {count}件見つかりました</p>
        {children}
      </div>
    </BotRow>
  )
}

export function ElapsedDays({ children }: { children: ReactNode }) {
  return (
    <div className="my-1 justify-self-center rounded-full bg-black/45 px-3.5 py-0.5 text-[13px] text-white">
      {children}
    </div>
  )
}
