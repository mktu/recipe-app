import { createServerClient } from '@/lib/db/client'
import { fetchRecipeById } from '@/lib/db/queries/recipe-detail'
import { fetchRecipeNoteById } from '@/lib/db/queries/recipe-notes'
import { parseSearchQuery } from '@/lib/line/parse-search-query'
import { findRecipes, findUserId } from '@/lib/line/search-recipes'

export interface RecipeSummary {
  id: string
  title: string
  /** 材料名だけ。分量は getRecipeForAi で返す */
  ingredients: string[]
  cookingTimeMinutes: number | null
  memo: string | null
  sourceName: string | null
  url: string | null
}

export interface RecipeForAi {
  id: string
  title: string
  ingredients: { name: string; amount: string }[]
  /** マイレシピ以外は手順を保存していないので null */
  steps: string[] | null
  servings: string | null
  cookingTimeMinutes: number | null
  memo: string | null
  sourceName: string | null
  url: string | null
}

/** マイレシピの url は `/notes/<id>` の相対パスで、AI に渡しても開けない */
function toExternalUrl(url: string): string | null {
  return /^https?:\/\//.test(url) ? url : null
}

function toIngredientNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw.map((item) => (typeof item === 'string' ? item : item?.name)).filter((name) => !!name)
}

export async function searchRecipesForAi(
  lineUserId: string,
  input: string,
  limit: number
): Promise<{ recipes: RecipeSummary[]; hasMore: boolean }> {
  const client = createServerClient()
  const userId = await findUserId(client, lineUserId)
  if (!userId) throw new Error('ユーザーが見つかりません')

  const found = await findRecipes(client, userId, await parseSearchQuery(input), limit + 1)
  const recipes = found.slice(0, limit).map((r) => ({
    id: r.id,
    title: r.title,
    ingredients: toIngredientNames(r.ingredientsRaw),
    cookingTimeMinutes: r.cookingTimeMinutes,
    memo: r.memo ?? null,
    sourceName: r.sourceName ?? null,
    url: toExternalUrl(r.url),
  }))
  return { recipes, hasMore: found.length > limit }
}

/** 見つからなければ null */
export async function getRecipeForAi(lineUserId: string, recipeId: string): Promise<RecipeForAi | null> {
  const { data: recipe, error } = await fetchRecipeById(lineUserId, recipeId)
  if (error) throw error
  if (!recipe) return null

  const note = recipe.noteId ? (await fetchRecipeNoteById(lineUserId, recipe.noteId)).data : null
  return {
    id: recipe.id,
    title: recipe.title,
    ingredients: recipe.ingredientsRaw,
    steps: note?.steps ?? null,
    servings: note?.servings ?? null,
    cookingTimeMinutes: recipe.cooking_time_minutes,
    memo: recipe.memo,
    sourceName: recipe.source_name,
    url: toExternalUrl(recipe.url),
  }
}
