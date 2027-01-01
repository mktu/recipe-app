import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { InvalidNoteError, saveNoteForAi } from './save-note'
import { mcpHandler } from './server'

vi.mock('@/lib/db/queries/recent-note', () => ({ findRecentSameNote: vi.fn() }))
vi.mock('@/lib/recipe/save-recipe-note', () => ({ saveRecipeNote: vi.fn() }))
vi.mock('./save-note', async (original) => ({ ...(await original<object>()), saveNoteForAi: vi.fn() }))

async function callSaveNote(): Promise<string> {
  const request = new Request('https://example.com/api/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'mcp-protocol-version': '2025-11-25',
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: {
        name: 'save_note',
        arguments: { title: '蒸し鶏', ingredients: [{ name: '鶏むね肉', amount: '300g' }], steps: ['蒸す'] },
      },
    }),
  })
  const authInfo = { token: 't', clientId: 'c', scopes: [], extra: { lineUserId: 'U1' } }
  return (await mcpHandler.fetch(request, { authInfo })).text()
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => {}))
afterEach(() => vi.restoreAllMocks())

describe('save_note の失敗', () => {
  it('DB のエラーは記録し、中身を AI に渡さない', async () => {
    const dbError = { code: '42501', message: 'permission denied for table recipe_notes' }
    vi.mocked(saveNoteForAi).mockRejectedValue(dbError)
    const body = await callSaveNote()
    expect(body).toContain('登録に失敗しました')
    expect(body).not.toContain('permission denied')
    expect(console.error).toHaveBeenCalledWith(expect.any(String), dbError)
  })

  it('内容の誤りは、AI が直せるよう理由を返す', async () => {
    vi.mocked(saveNoteForAi).mockRejectedValue(new InvalidNoteError('材料がありません'))
    expect(await callSaveNote()).toContain('材料がありません')
  })
})
