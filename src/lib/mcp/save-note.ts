import { z } from 'zod'
import { findRecentSameNote } from '@/lib/db/queries/recent-note'
import { parseNoteFields } from '@/lib/recipe/note-fields'
import { withGroup } from '@/lib/recipe/note-markdown/ingredient-line'
import { saveRecipeNote } from '@/lib/recipe/save-recipe-note'
import type { RecipeNoteFields } from '@/types/recipe'

export const SAVE_NOTE_DESCRIPTION =
  'レシピを 1 件、ユーザーのレシピ図鑑（RecipeHub）の「マイレシピ」に新しく登録する。' +
  'ユーザーが「登録して」「保存して」「図鑑に入れて」などと頼んだときだけ使う。' +
  '会話で決めた内容（材料の変更、分量の調整など）をすべて反映した完成形を渡す。' +
  '出典や引用の印（[cite: 1] など）は付けない。' +
  '同じレシピを二重に登録しないよう、成功したら呼び直さない。'

/** 項目の説明は AI がそのまま読む。書き方のルールは LINE 用のプロンプト（note-markdown/prompt.ts）と揃える */
export const saveNoteInput = z.object({
  title: z.string().trim().min(1).describe('料理名'),
  ingredients: z
    .array(
      z.object({
        name: z
          .string()
          .trim()
          .min(1)
          .describe('食材名だけ。補足や下ごしらえは付けない（「酢（リンゴ酢がおすすめ）」ではなく「酢」）'),
        amount: z.string().describe('分量。例: 「300g」「大さじ1」「少々」。決まっていなければ空文字'),
        group: z
          .string()
          .trim()
          .optional()
          .describe('合わせ調味料などのまとまりの名前。例: 「たれ」「衣」。まとまりに入らない材料では省く'),
      })
    )
    .min(1)
    .describe('材料。調味料やたれの材料も省かず、1 つずつ分けて入れる'),
  steps: z.array(z.string().trim().min(1)).min(1).describe('手順。1 要素に 1 工程。先頭に番号を付けない'),
  servings: z.string().optional().describe('何人分か。例: 「2人分」'),
  cookingTimeMinutes: z.number().int().positive().optional().describe('調理時間（分）。例: 20'),
  memo: z.string().optional().describe('コツ、保存方法、代用できる食材など。無ければ省く'),
})

export type SaveNoteInput = z.infer<typeof saveNoteInput>

export interface SavedNote {
  noteId: string
  title: string
  ingredientCount: number
  stepCount: number
  /** 直前に同じ内容が登録済みで、新しくは作らなかった */
  alreadySaved: boolean
}

/** 登録は済んだのに応答が AI に届かないと、AI は同じ内容で呼び直す。それを同じ登録とみなす時間 */
const RETRY_WINDOW_MINUTES = 10

/** 渡された内容の誤り。文言をそのまま AI に見せてよい */
export class InvalidNoteError extends Error {}

/** `lineUserId` の users 行があることを前提にする。作るのは呼び出し元の責務（LINE の Webhook の `ensureUser` と同じ） */
export async function saveNoteForAi(lineUserId: string, input: SaveNoteInput): Promise<SavedNote> {
  const ingredients = input.ingredients.map(({ name, amount, group }) => withGroup({ name, amount }, group || null))
  const parsed = parseNoteFields({ ...input, ingredients })
  if (!parsed.data) throw new InvalidNoteError(parsed.error)

  const existingId = await findRecentSameNote(lineUserId, parsed.data, RETRY_WINDOW_MINUTES)
  const noteId = existingId ?? (await createNote(lineUserId, parsed.data))

  return {
    noteId,
    title: parsed.data.title,
    ingredientCount: parsed.data.ingredients.length,
    stepCount: parsed.data.steps.length,
    alreadySaved: existingId !== null,
  }
}

async function createNote(lineUserId: string, fields: RecipeNoteFields): Promise<string> {
  const { data, error } = await saveRecipeNote(lineUserId, fields)
  if (error || !data) throw new Error(error?.message ?? 'マイレシピの作成に失敗しました')
  return data.noteId
}
