/**
 * Gemini からマイレシピに登録できるかを試す MCP サーバー（HTTP・認証なし・ローカル DB 専用。#309）
 * 使い方は scripts/README.md
 */

import { randomBytes } from 'crypto'
import { createServer, type IncomingMessage } from 'http'
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server'
import { loadEnv, requireEnv } from './load-env'

const PORT = 3940
const MAX_BODY_BYTES = 1024 * 1024

loadEnv()
const dbHost = new URL(requireEnv('NEXT_PUBLIC_SUPABASE_URL')).hostname
if (dbHost !== '127.0.0.1' && dbHost !== 'localhost') {
  console.error(`エラー: 認証が無いため、ローカル DB 以外では起動しません（接続先: ${dbHost}）`)
  process.exit(1)
}
const lineUserId = process.env.MCP_LINE_USER_ID || 'dev-user-001'
const mcpPath = process.env.MCP_TRIAL_PATH || `/mcp-${randomBytes(8).toString('hex')}`

const log = (...args: unknown[]) => console.error(new Date().toISOString(), ...args)

async function readBody(req: IncomingMessage): Promise<string | null> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf-8')
}

async function main() {
  // 環境変数を読み込んだ後に import する
  const { saveNoteForAi, saveNoteInput, SAVE_NOTE_DESCRIPTION } = await import('../src/lib/mcp/save-note')

  const handler = createMcpHandler(
    () => {
      const server = new McpServer({ name: 'recipehub', title: 'RecipeHub（お試し）', version: '0.1.0' })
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
          log('登録しました', saved)
          return { content: [{ type: 'text', text: JSON.stringify({ message: 'マイレシピに登録しました', ...saved }) }] }
        }
      )
      return server
    },
    { onerror: (e) => log('MCP エラー', e.message) }
  )

  createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', `http://localhost:${PORT}`)
      const body = req.method === 'POST' ? await readBody(req) : undefined
      log(req.method, url.pathname === mcpPath ? '(MCP)' : url.pathname, req.headers['user-agent'] ?? '', body ?? '')
      if (url.pathname !== mcpPath) return void res.writeHead(404).end()
      if (body === null) return void res.writeHead(413).end()

      const headers = new Headers()
      for (const [key, value] of Object.entries(req.headers)) if (value) headers.set(key, String(value))
      const response = await handler.fetch(new Request(url, { method: req.method, headers, body }))
      log('→', response.status)
      res.writeHead(response.status, Object.fromEntries(response.headers))
      res.end(Buffer.from(await response.arrayBuffer()))
    } catch (e) {
      log('エラー', e)
      if (!res.headersSent) res.writeHead(500)
      res.end()
    }
  }).listen(PORT, '127.0.0.1', () => log(`起動しました: http://localhost:${PORT}${mcpPath}（登録先: ${dbHost} の ${lineUserId}）`))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
