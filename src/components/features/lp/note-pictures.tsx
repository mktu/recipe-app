import { Yomogi } from 'next/font/google'
import { RECIPE_INPUT_PREFIX } from '@/lib/recipe/note-markdown/prefix'
import { cn } from '@/lib/utils'
import { BotMessage, LineChat, UserMessage } from './line-chat'

const handwritingFont = Yomogi({
  weight: '400',
  // 先読みすると、分割された日本語フォントをすべて取りに行く
  preload: false,
})

// 書式の見本（RECIPE_PROMPT_EXAMPLE）と同じ料理にしない。真似して送ると、見本の送り返しとみなされて登録が止まる
const FORMATTED_NOTE = `${RECIPE_INPUT_PREFIX}
# うちの肉じゃが
調理時間: 40分

## 材料（4人分）
- 牛こま切れ肉 200g`

const PAPER = cn(handwritingFont.className, 'bg-[#fffdf6] whitespace-pre-line text-[#33415c] [word-break:normal]')

export function HandwrittenMemo() {
  return (
    <div
      role="img"
      aria-label="手書きの料理メモの例。うちの肉じゃがの材料と作り方が書いてある"
      className="grid h-full place-items-center rounded-3xl bg-[#e3c48e] p-5 md:p-3 lg:p-5"
    >
      <div
        className={cn(
          PAPER,
          '-rotate-2 bg-[repeating-linear-gradient(transparent_0_27px,#c9d6e8_27px_28px)] bg-[position:0_20px] px-[22px] py-5 text-[17px] leading-7 shadow-[0_6px_16px_#0003] md:px-3 md:text-sm md:leading-7 lg:px-[22px] lg:text-[17px] lg:leading-7'
        )}
      >
        <b className="text-xl leading-7 md:text-[17px] lg:text-xl lg:leading-7">うちの肉じゃが</b>
        {'\n4人分 40分\n牛こま 200g\nじゃがいも 4こ\n玉ねぎ 1こ\nしょうゆ 大さじ3\nさとう 大さじ2\n\nいためてから\nだしで30分煮る\n'}
        <span className="text-[#b3402a]">次の日がおいしい！</span>
      </div>
    </div>
  )
}

export function AIChat() {
  return (
    <div
      role="img"
      aria-label="AI とのやりとりの例。メモの写真と、LINE に届いた文面を送ると、書式どおりのレシピが返ってくる"
      className="grid h-full content-center gap-2.5 rounded-3xl border-2 border-lp-brown/15 bg-white p-[18px] text-sm [word-break:normal]"
    >
      <div className="max-w-[92%] justify-self-end rounded-2xl bg-[#ece9e4] px-3.5 py-3">
        <div className={cn(PAPER, 'mb-2 w-[108px] rounded-md px-2.5 py-2 text-[11px] leading-normal shadow-[0_1px_4px_#0003]')}>
          <b>うちの肉じゃが</b>
          {'\n牛こま 200g\nじゃがいも 4こ\n玉ねぎ 1こ'}
        </div>
        <p className="[word-break:auto-phrase]">レシピを次の書式で書いてください。…</p>
      </div>
      <p className="text-xs font-bold text-[#6b6258]">AI の返事</p>
      <div className="rounded-xl bg-lp-brown px-4 py-3.5 text-[13px] leading-relaxed whitespace-pre-line text-white">
        {`${FORMATTED_NOTE}\n- じゃがいも 4個\n…`}
      </div>
    </div>
  )
}

export function NoteSavedChat() {
  return (
    <LineChat
      label="LINE のやりとりの例。書式に沿ったレシピを貼って送ると、マイレシピに保存される"
      className="h-full content-center text-sm"
    >
      <UserMessage>{`${FORMATTED_NOTE}\n…`}</UserMessage>
      <BotMessage>{'✅ マイレシピに保存しました！\n\n📖 うちの肉じゃが'}</BotMessage>
    </LineChat>
  )
}
