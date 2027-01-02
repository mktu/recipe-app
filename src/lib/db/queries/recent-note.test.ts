import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createServerClient } from '@/lib/db/client'
import { findRecentSameNote } from './recent-note'

vi.mock('@/lib/db/client', () => ({ createServerClient: vi.fn() }))

const fields = {
  title: '蒸し鶏',
  ingredients: [{ name: '鶏むね肉', amount: '300g' }],
  steps: ['蒸す'],
  servings: '2人分',
  memo: null,
  cookingTimeMinutes: null,
}

beforeEach(() => {
  const { ingredients, steps, servings } = fields
  const rows = [{ id: 'n1', ingredients, steps, servings, recipes: { memo: null, cooking_time_minutes: null } }]
  const query = { select: () => query, eq: () => query, gte: async () => ({ data: rows, error: null }) }
  vi.mocked(createServerClient).mockReturnValue({ from: () => query } as never)
})

describe('findRecentSameNote', () => {
  it('すべて同じなら、その登録を返す', async () => {
    expect(await findRecentSameNote('U1', fields, 10)).toBe('n1')
  })

  it.each([{ memo: '余熱で火を通す' }, { cookingTimeMinutes: 20 }, { servings: '3人分' }])(
    '%j を足して登録し直したものは、別の登録とみなす',
    async (change) => {
      expect(await findRecentSameNote('U1', { ...fields, ...change }, 10)).toBeNull()
    }
  )
})
