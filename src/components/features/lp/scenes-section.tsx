import type { ReactNode } from 'react'
import { RECIPE_INPUT_PREFIX } from '@/lib/recipe/note-markdown/prefix'
import { cn } from '@/lib/utils'
import { BotMessage, BotRecipeList, LineChat, UserMessage } from './line-chat'
import { LineRecipeRow } from './line-recipe-row'
import { Phrases } from './phrases'

const INGREDIENTS_REPLY = `ミートソースパスタ の材料
・合いびき肉
・玉ねぎ
・にんじん
・にんにく
・トマト缶
・コンソメ
・オリーブオイル
・スパゲッティ`

// 書式の見本（RECIPE_PROMPT_EXAMPLE）と同じ料理にしない。真似して送ると、見本の送り返しとみなされて登録が止まる
const NOTE_INPUT = `${RECIPE_INPUT_PREFIX}
# うちの肉じゃが
調理時間: 40分

## 材料（4人分）
- 牛こま切れ肉 200g
- じゃがいも 4個
- 玉ねぎ 1個
…`

export function ScenesSection() {
  return (
    <section className="bg-white px-5 py-14 md:py-24">
      <div className="mx-auto grid max-w-[1080px] gap-16 md:gap-24">
        <SearchByIngredientScene />
        <CheckIngredientsScene />
        <NoteScene />
      </div>
    </section>
  )
}

interface SceneProps {
  title: string[]
  chat: ReactNode
  children: ReactNode
  /** PC で、やりとりを左に置く */
  chatFirst?: boolean
}

function Scene({ title, chat, children, chatFirst }: SceneProps) {
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-16">
      <div className={cn('space-y-4', chatFirst && 'md:order-2')}>
        <h2 className="text-[clamp(26px,3vw,36px)] leading-[1.3] font-extrabold">
          <Phrases parts={title} />
        </h2>
        {children}
      </div>
      {chat}
    </div>
  )
}

function SearchByIngredientScene() {
  return (
    <Scene
      title={['家にあるもので', '決めたいとき']}
      chat={
        <LineChat label="LINE のやりとりの例。「鶏肉 大根」と送ると、両方を使うレシピが 2 件返ってくる">
          <UserMessage>鶏肉 大根</UserMessage>
          <BotRecipeList count={2}>
            <LineRecipeRow title="鶏と大根の煮物" minutes={35} ingredientCount={7} />
            <LineRecipeRow title="大根の鶏そぼろ煮" minutes={20} ingredientCount={6} />
          </BotRecipeList>
        </LineChat>
      }
    >
      <p>使いたい食材を並べて送ってください。「鶏肉 大根」と送れば、保存した中から両方を使うレシピが返ってきます。</p>
    </Scene>
  )
}

function CheckIngredientsScene() {
  return (
    <Scene
      chatFirst
      title={['作りたい料理の', '材料を見たいとき']}
      chat={
        <LineChat label="LINE のやりとりの例。「ミートソース」と送り、返ってきたレシピの「材料」ボタンをタップすると、材料の一覧が届く">
          <UserMessage>ミートソース</UserMessage>
          <BotRecipeList count={1}>
            <LineRecipeRow
              title="ミートソースパスタ"
              minutes={30}
              ingredientCount={8}
              imageSrc="/lp/meat-sauce.webp"
              ingredientsTapped
            />
          </BotRecipeList>
          <UserMessage>ミートソースパスタの材料</UserMessage>
          <BotMessage>{INGREDIENTS_REPLY}</BotMessage>
        </LineChat>
      }
    >
      <p>料理名を送って、返ってきたレシピの「材料」ボタンをタップすると、トークに材料が届きます。買い物中もスマホですぐ確かめられます。</p>
    </Scene>
  )
}

function NoteScene() {
  return (
    <Scene
      title={['うちの定番も、', '一緒に残せる']}
      chat={
        <LineChat label="LINE のやりとりの例。書式に沿ったレシピを貼って送ると、マイレシピに保存される">
          <UserMessage>{NOTE_INPUT}</UserMessage>
          <BotMessage>{'✅ マイレシピに保存しました！\n\n📖 うちの肉じゃが'}</BotMessage>
        </LineChat>
      }
    >
      <p>いつもの料理は「マイレシピ」として書いておけます。サイトのレシピと同じように、食材の名前で探せます。</p>
      <p>手書きのメモを打ち直す必要はありません。写真を ChatGPT などに読ませて RecipeHub の書式に整えてもらえば、LINE に貼って保存できます。</p>
    </Scene>
  )
}
