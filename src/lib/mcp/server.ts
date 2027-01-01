import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { InvalidNoteError, SAVE_NOTE_DESCRIPTION, saveNoteForAi, saveNoteInput } from './save-note'

/** SDK はツールの例外をログに出さず、文言をそのまま AI に返す。ここで記録し、DB の文言は渡さない */
function toToolError(error: unknown): Error {
  if (error instanceof InvalidNoteError) return error
  console.error('[mcp] save_note に失敗しました', error)
  return new Error('登録に失敗しました')
}

function createServer(lineUserId: string): McpServer {
  const server = new McpServer({ name: 'recipehub', title: 'RecipeHub', version: '1.0.0' })
  server.registerTool(
    'save_note',
    {
      title: 'マイレシピに登録',
      description: SAVE_NOTE_DESCRIPTION,
      inputSchema: saveNoteInput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async (input) => {
      const saved = await saveNoteForAi(lineUserId, input).catch((error) => {
        throw toToolError(error)
      })
      const message = saved.alreadySaved ? '直前に同じ内容で登録済みです' : 'マイレシピに登録しました'
      return { content: [{ type: 'text', text: JSON.stringify({ message, ...saved }) }] }
    }
  )
  return server
}

/** トークンの検証は呼び出し側で済ませ、`authInfo.extra.lineUserId` に入れて渡す（SDK は検証しない） */
export const mcpHandler = createMcpHandler(
  ({ authInfo }) => {
    const lineUserId = authInfo?.extra?.lineUserId
    if (typeof lineUserId !== 'string') throw new Error('認証されていない呼び出しです')
    return createServer(lineUserId)
  },
  { onerror: (error) => console.error('[mcp]', error) }
)
