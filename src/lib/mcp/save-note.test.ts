import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveNoteForAi, saveNoteInput } from './save-note'
import { findRecentSameNote } from '@/lib/db/queries/recent-note'
import { saveRecipeNote } from '@/lib/recipe/save-recipe-note'

vi.mock('@/lib/db/queries/recent-note', () => ({ findRecentSameNote: vi.fn() }))
vi.mock('@/lib/recipe/save-recipe-note', () => ({ saveRecipeNote: vi.fn() }))

const input = {
  title: ' 鶏むね肉のレモン蒸し ',
  ingredients: [{ name: '鶏むね肉', amount: '300g' }],
  steps: ['切る', '蒸す'],
}

beforeEach(() => {
  vi.mocked(saveRecipeNote).mockReset()
  vi.mocked(findRecentSameNote).mockReset().mockResolvedValue(null)
})

describe('saveNoteForAi', () => {
  it('省いた項目を null に揃えて登録する', async () => {
    vi.mocked(saveRecipeNote).mockResolvedValue({ data: { noteId: 'n1', recipeId: 'r1' }, error: null })
    const saved = await saveNoteForAi('U1', input)
    expect(saveRecipeNote).toHaveBeenCalledWith('U1', {
      title: '鶏むね肉のレモン蒸し',
      ingredients: input.ingredients,
      steps: input.steps,
      servings: null,
      memo: null,
      cookingTimeMinutes: null,
    })
    expect(saved).toEqual({ noteId: 'n1', title: '鶏むね肉のレモン蒸し', ingredientCount: 1, stepCount: 2, alreadySaved: false })
  })

  it('直前に同じ内容が登録済みなら、新しく作らずそれを返す', async () => {
    vi.mocked(findRecentSameNote).mockResolvedValue('n0')
    expect(await saveNoteForAi('U1', input)).toMatchObject({ noteId: 'n0', alreadySaved: true })
    expect(saveRecipeNote).not.toHaveBeenCalled()
  })

  it('材料のまとまりは、LINE からの登録と同じく分量の側に残す', async () => {
    vi.mocked(saveRecipeNote).mockResolvedValue({ data: { noteId: 'n1', recipeId: 'r1' }, error: null })
    await saveNoteForAi('U1', {
      ...input,
      ingredients: [
        { name: '醤油', amount: '小さじ1' },
        { name: '醤油', amount: '大さじ1', group: 'たれ' },
      ],
    })
    expect(vi.mocked(saveRecipeNote).mock.calls[0][1].ingredients).toEqual([
      { name: '醤油', amount: '小さじ1' },
      { name: '醤油', amount: '大さじ1（たれ）' },
    ])
  })

  it('保存に失敗したら、成功と伝わらないようエラーにする', async () => {
    vi.mocked(saveRecipeNote).mockResolvedValue({ data: null, error: { message: 'DB error' } })
    await expect(saveNoteForAi('U1', input)).rejects.toThrow('DB error')
  })
})

describe('saveNoteInput', () => {
  it.each([
    ['材料が無い', { ...input, ingredients: [] }],
    ['手順が無い', { ...input, steps: [] }],
    ['材料名が空白だけの', { ...input, ingredients: [{ name: ' ', amount: '' }] }],
    ['手順が空白だけの', { ...input, steps: ['　'] }],
    ['調理時間が文字', { ...input, cookingTimeMinutes: '20分' }],
  ])('%s ものは受け付けない', (_, value) => {
    expect(saveNoteInput.safeParse(value).success).toBe(false)
  })
})
