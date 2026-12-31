import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { SAVE_NOTE_DESCRIPTION, saveNoteForAi, saveNoteInput } from './save-note'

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
      const saved = await saveNoteForAi(lineUserId, input)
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
