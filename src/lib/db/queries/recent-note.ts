import { createServerClient } from '@/lib/db/client'
import type { IngredientRaw, RecipeNoteFields } from '@/types/recipe'

const comparable = (ingredients: IngredientRaw[], steps: string[], servings: string | null) =>
  JSON.stringify([ingredients.map(({ name, amount }) => [name, amount]), steps, servings])

/** 直前の `withinMinutes` 分に、同じ内容で作られたノートの ID を返す */
export async function findRecentSameNote(
  lineUserId: string,
  fields: RecipeNoteFields,
  withinMinutes: number
): Promise<string | null> {
  const { data, error } = await createServerClient()
    .from('recipe_notes')
    .select('id, ingredients, steps, servings, users!inner(line_user_id)')
    .eq('users.line_user_id', lineUserId)
    .eq('title', fields.title)
    .gte('created_at', new Date(Date.now() - withinMinutes * 60 * 1000).toISOString())
  if (error) throw error

  const target = comparable(fields.ingredients, fields.steps, fields.servings)
  const same = data.find(
    (n) => comparable(n.ingredients as unknown as IngredientRaw[], n.steps as unknown as string[], n.servings) === target
  )
  return same?.id ?? null
}
