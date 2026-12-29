import { AIChat, HandwrittenMemo, NoteSavedChat } from './note-pictures'
import { Phrases } from './phrases'

const STEPS = [
  {
    title: '残したいレシピを用意する',
    description: '料理メモは写真に撮っておきます。AI に提案してもらったレシピなら、そのまま次へ進めます。',
    Picture: HandwrittenMemo,
  },
  {
    title: 'AI に書式を整えてもらう',
    description:
      'LINE で「書式を見る」と送ると、AI に渡す文面が届きます。メモの写真やレシピと一緒に ChatGPT などへ送ってください。',
    Picture: AIChat,
  },
  {
    title: 'LINE に貼って送る',
    description: 'AI の返事をコピーしてトークに貼れば、マイレシピに保存されます。',
    Picture: NoteSavedChat,
  },
]

export function NoteSection() {
  return (
    <section className="bg-lp-cream px-5 py-14 md:py-24">
      <div className="mx-auto max-w-[1080px]">
        <h2 className="text-[clamp(28px,3.6vw,42px)] leading-[1.3] font-extrabold">
          <Phrases parts={['サイトに無いレシピも、', 'LINE に残せる']} />
        </h2>
        <p className="mt-4 max-w-[40em]">
          手書きの料理メモや AI に提案してもらったレシピは「マイレシピ」として保存できます。サイトのレシピと同じように、料理名や食材で探せます。
        </p>
        <ol className="mt-8 grid gap-y-[52px] md:mt-11 md:grid-cols-3 md:grid-rows-[auto_auto] md:gap-x-12 md:gap-y-5">
          {STEPS.map(({ title, description, Picture }, index) => (
            <li key={title} className="relative grid gap-y-4 md:row-span-2 md:grid-rows-subgrid md:gap-y-5">
              {index > 0 && <DownArrow />}
              <div>
                <h3 className="text-xl leading-[1.35] font-extrabold">{title}</h3>
                <p className="mt-2">{description}</p>
              </div>
              <div className="relative min-w-0">
                {index > 0 && <RightArrow />}
                <Picture />
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-8">AI を使わずに、アプリの画面で材料と手順を書くこともできます。</p>
      </div>
    </section>
  )
}

function DownArrow() {
  return (
    <span
      aria-hidden
      className="absolute -top-[38px] left-1/2 size-3.5 -translate-x-1/2 rotate-45 border-r-4 border-b-4 border-lp-brown md:hidden"
    />
  )
}

function RightArrow() {
  return (
    <span
      aria-hidden
      className="absolute top-1/2 -left-9 hidden size-3.5 -translate-y-1/2 rotate-45 border-t-4 border-r-4 border-lp-brown md:block"
    />
  )
}
