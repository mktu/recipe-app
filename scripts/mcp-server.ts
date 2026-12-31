/**
 * 自分用のローカル MCP サーバー（stdio・読み取り専用）。使い方は scripts/README.md
 *
 * 標準出力は MCP の通信路なので、ログは console.error で出す。
 */

import { McpServer } from '@modelcontextprotocol/server'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { z } from 'zod'
import { loadEnv, requireEnv } from './load-env'

const env = loadEnv()
const lineUserId = env === 'local' ? process.env.MCP_LINE_USER_ID || 'dev-user-001' : requireEnv('MCP_LINE_USER_ID')

const json = (value: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(value) }] })

async function main() {
  // 環境変数を読み込んだ後に import する
  const { searchRecipesForAi, getRecipeForAi } = await import('../src/lib/mcp/recipe-tools')

  serveStdio(() => {
    const server = new McpServer({ name: 'recipehub', version: '0.1.0' })

    server.registerTool(
      'search_recipes',
      {
        title: 'レシピ図鑑を検索',
        description:
          'ユーザーが自分で集めたレシピ図鑑（RecipeHub）を検索する。料理の相談、献立決め、余った食材の使い道を聞かれたら、まずこれで図鑑にあるものを探す。' +
          '空白区切りの語はすべてを満たすもの（AND）だけに絞られるので、食材が複数あるときは、全部で探して少なければ 1 つずつに分けて探し直す。' +
          '「肉」「魚」「野菜」などの分類でも探せる。',
        inputSchema: z.object({
          query: z
            .string()
            .describe('食材名や料理名を空白区切りで。例: 「白菜 豚バラ」「カレー」。文章ではなく単語で渡す。空なら新しい順の一覧'),
          limit: z.number().int().min(1).max(50).default(20).describe('返す件数の上限'),
        }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ query, limit }) => json(await searchRecipesForAi(lineUserId, query, limit))
    )

    server.registerTool(
      'get_recipe',
      {
        title: 'レシピの詳細を取得',
        description:
          'レシピ 1 件の材料（分量つき）・手順・メモ・元 URL を返す。' +
          'steps が null のレシピは外部サイトのもので、手順は図鑑に保存されていない。作り方は推測せず、url を案内する。',
        inputSchema: z.object({ id: z.string().describe('search_recipes が返した id') }),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async ({ id }) => {
        const recipe = await getRecipeForAi(lineUserId, id)
        return recipe ? json(recipe) : { ...json({ error: 'レシピが見つかりません' }), isError: true }
      }
    )

    return server
  })
  console.error(`[recipehub-mcp] 起動しました（環境: ${env}）`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
