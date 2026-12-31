import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getRecipeForAi, searchRecipesForAi } from './recipe-tools'
import { fetchRecipeById } from '@/lib/db/queries/recipe-detail'
import { fetchRecipeNoteById } from '@/lib/db/queries/recipe-notes'
import { findRecipes, findUserId } from '@/lib/line/search-recipes'

vi.mock('@/lib/db/client', () => ({ createServerClient: vi.fn() }))
vi.mock('@/lib/db/queries/recipe-detail', () => ({ fetchRecipeById: vi.fn() }))
vi.mock('@/lib/db/queries/recipe-notes', () => ({ fetchRecipeNoteById: vi.fn() }))
vi.mock('@/lib/line/parse-search-query', () => ({ parseSearchQuery: vi.fn() }))
vi.mock('@/lib/line/search-recipes', () => ({ findRecipes: vi.fn(), findUserId: vi.fn() }))

const USER = 'U-line-user'

const found = (id: string, url = `https://example.com/${id}`) => ({
  id,
  title: id,
  url,
  imageUrl: null,
  cookingTimeMinutes: null,
  ingredientCount: 1,
  ingredientsRaw: [{ name: '豚肉', amount: '200g' }],
  ingredientIds: [],
})

const detail = (noteId: string | null, url: string) =>
  ({ id: 'r1', title: '炒め物', url, noteId, ingredientsRaw: [], memo: null }) as unknown as NonNullable<
    Awaited<ReturnType<typeof fetchRecipeById>>['data']
  >

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(findUserId).mockResolvedValue('user-id')
})

describe('searchRecipesForAi', () => {
  it('件数の上限を超えたら hasMore を立てて切り詰める', async () => {
    vi.mocked(findRecipes).mockResolvedValue([found('a'), found('b'), found('c')])
    const result = await searchRecipesForAi(USER, '豚肉', 2)
    expect(result.recipes.map((r) => r.id)).toEqual(['a', 'b'])
    expect(result.recipes[0].ingredients).toEqual(['豚肉'])
    expect(result.hasMore).toBe(true)
  })

  it('マイレシピの相対 URL は返さない', async () => {
    vi.mocked(findRecipes).mockResolvedValue([found('a', '/notes/a')])
    const result = await searchRecipesForAi(USER, '', 2)
    expect(result).toMatchObject({ recipes: [{ url: null }], hasMore: false })
  })

  it('ユーザーがいなければ「0 件」にせずエラーにする', async () => {
    vi.mocked(findUserId).mockResolvedValue(null)
    await expect(searchRecipesForAi(USER, '豚肉', 2)).rejects.toThrow('ユーザー')
  })
})

describe('getRecipeForAi', () => {
  it('マイレシピは手順と分量の人数を返す', async () => {
    vi.mocked(fetchRecipeById).mockResolvedValue({ data: detail('n1', '/notes/n1'), error: null })
    vi.mocked(fetchRecipeNoteById).mockResolvedValue({
      data: { steps: ['切る', '炒める'], servings: '2人分' } as never,
      error: null,
    })
    expect(await getRecipeForAi(USER, 'r1')).toMatchObject({ steps: ['切る', '炒める'], servings: '2人分', url: null })
  })

  it('外部サイトのレシピは手順を null にして元 URL を返す', async () => {
    vi.mocked(fetchRecipeById).mockResolvedValue({ data: detail(null, 'https://example.com/1'), error: null })
    expect(await getRecipeForAi(USER, 'r1')).toMatchObject({ steps: null, url: 'https://example.com/1' })
    expect(fetchRecipeNoteById).not.toHaveBeenCalled()
  })

  it('見つからなければ null', async () => {
    vi.mocked(fetchRecipeById).mockResolvedValue({ data: null, error: null })
    expect(await getRecipeForAi(USER, 'none')).toBeNull()
  })
})
