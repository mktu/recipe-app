import { createServerClient } from '@/lib/db/client'
import type { IngredientRaw, RecipeNoteFields } from '@/types/recipe'

type Comparable = Omit<RecipeNoteFields, 'title'>

const comparable = ({ ingredients, steps, servings, memo, cookingTimeMinutes }: Comparable) =>
  JSON.stringify([ingredients.map(({ name, amount }) => [name, amount]), steps, servings, memo, cookingTimeMinutes])

/** 直前の `withinMinutes` 分に、同じ内容で作られたノートの ID を返す */
export async function findRecentSameNote(
  lineUserId: string,
  fields: RecipeNoteFields,
  withinMinutes: number
): Promise<string | null> {
  const { data, error } = await createServerClient()
    .from('recipe_notes')
    .select('id, ingredients, steps, servings, recipes!inner(memo, cooking_time_minutes), users!inner(line_user_id)')
    .eq('users.line_user_id', lineUserId)
    .eq('title', fields.title)
    .gte('created_at', new Date(Date.now() - withinMinutes * 60 * 1000).toISOString())
  if (error) throw error

  const target = comparable(fields)
  const same = data.find(
    ({ ingredients, steps, servings, recipes }) =>
      comparable({
        ingredients: ingredients as unknown as IngredientRaw[],
        steps: steps as unknown as string[],
        servings,
        memo: recipes.memo,
        cookingTimeMinutes: recipes.cooking_time_minutes,
      }) === target
  )
  return same?.id ?? null
}
