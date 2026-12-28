import Image from 'next/image'
import { BotMessage, BotRecipeList, ElapsedDays, LineChat, UserMessage } from './line-chat'
import { LineFriendButton } from './line-friend-button'
import { LineRecipeRow } from './line-recipe-row'
import { Phrases } from './phrases'

interface HeroSectionProps {
  lineFriendUrl: string
}

export function HeroSection({ lineFriendUrl }: HeroSectionProps) {
  return (
    <section className="bg-lp-yellow px-5 pt-4 pb-12 md:pb-20">
      <div className="mx-auto max-w-[1080px]">
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-white py-1 pr-5 pl-2">
          <Image
            src="/logo.png"
            alt="RecipeHub"
            width={300}
            height={158}
            className="h-[52px] w-[150px] object-cover"
          />
          <a href="#faq" className="text-sm font-bold underline">
            よくある質問
          </a>
        </div>
        <div className="grid items-center gap-8 pt-6 md:grid-cols-[1.05fr_1fr] md:gap-14 md:pt-7">
          <div>
            <h1 className="text-[clamp(34px,5vw,56px)] leading-[1.3] font-extrabold">
              <Phrases parts={['あのレシピ、', 'どこに保存', 'したっけ。']} />
            </h1>
            <p className="mt-3.5 mb-5 max-w-[26em] md:mt-5 md:mb-7 md:text-lg md:leading-[1.75]">
              見つけたレシピの URL を LINE に送って保存。次からはレシピ名や食材を送るだけで、保存した中から候補が返ってきます。
            </p>
            <LineFriendButton href={lineFriendUrl} />
            <p className="mt-3.5 text-sm">無料で使えます。広告は出ません。</p>
          </div>
          <HeroChat />
        </div>
      </div>
    </section>
  )
}

function HeroChat() {
  return (
    <LineChat
      label="LINE のやりとりの例。レシピの URL を送ると保存され、10日後に「合いびき肉 玉ねぎ」と送ると、保存したレシピが 2 件返ってくる"
      className="px-4 pt-[22px] pb-6"
    >
      <UserMessage>https://example.com/recipes/meat-sauce</UserMessage>
      <BotMessage>{'✅ レシピを保存しました！\n\n📖 ミートソースパスタ'}</BotMessage>
      <ElapsedDays>10日後</ElapsedDays>
      <UserMessage>合いびき肉 玉ねぎ</UserMessage>
      <BotRecipeList count={2}>
        <LineRecipeRow title="ミートソースパスタ" minutes={30} ingredientCount={8} imageSrc="/lp/meat-sauce.webp" />
        <LineRecipeRow title="キーマカレー" minutes={25} ingredientCount={9} imageSrc="/lp/keema-curry.webp" />
      </BotRecipeList>
    </LineChat>
  )
}
