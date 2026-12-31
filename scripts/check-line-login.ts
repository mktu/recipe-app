/**
 * LINE Login のウェブログインで得た userId が、users.line_user_id と一致するかを確かめる（#309）。
 * 使い方は scripts/README.md
 */

import { randomBytes } from 'crypto'
import { createServer } from 'http'
import { createClient } from '@supabase/supabase-js'
import { loadEnv, requireEnv } from './load-env'

const PORT = 3939
const REDIRECT_URI = `http://localhost:${PORT}/callback`

const env = loadEnv()
const channelId = requireEnv('LINE_LOGIN_CHANNEL_ID')
const channelSecret = requireEnv('LINE_LOGIN_CHANNEL_SECRET')
const supabase = createClient(requireEnv('NEXT_PUBLIC_SUPABASE_URL'), requireEnv('SUPABASE_SECRET_KEY'))
const state = randomBytes(16).toString('hex')
const nonce = randomBytes(16).toString('hex')

async function postForm(url: string, body: Record<string, string>) {
  const res = await fetch(url, { method: 'POST', body: new URLSearchParams(body) })
  if (!res.ok) throw new Error(`${url} が ${res.status}: ${await res.text()}`)
  return res.json()
}

async function fetchLineUserId(code: string): Promise<string> {
  const token = await postForm('https://api.line.me/oauth2/v2.1/token', {
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
    client_id: channelId,
    client_secret: channelSecret,
  })
  const claims = await postForm('https://api.line.me/oauth2/v2.1/verify', {
    id_token: token.id_token,
    client_id: channelId,
    nonce,
  })
  return claims.sub
}

async function report(lineUserId: string): Promise<void> {
  const { data, error } = await supabase.from('users').select('id').eq('line_user_id', lineUserId).maybeSingle()
  if (error) throw error
  console.log(`\nウェブログインの userId: ${lineUserId}`)
  console.log(
    data
      ? `✅ ${env} の users に同じ line_user_id がある（LIFF と一致）`
      : `❌ ${env} の users に無い（LIFF と一致しないか、このアカウントで RecipeHub を使ったことがない）`
  )
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', REDIRECT_URI)
  if (url.pathname !== '/callback') return void res.writeHead(404).end()
  const code = url.searchParams.get('code')
  if (url.searchParams.get('state') !== state || !code) {
    console.error('ログインに失敗しました:', url.searchParams.get('error_description') ?? 'state か code が不正です')
    return void res.writeHead(400).end()
  }

  try {
    await report(await fetchLineUserId(code))
  } catch (e) {
    console.error(e)
    process.exitCode = 1
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.end('終わりました。結果はターミナルを見てください。', () => {
    server.close()
    server.closeAllConnections()
  })
})

server.listen(PORT, 'localhost', () => {
  const authorize = new URL('https://access.line.me/oauth2/v2.1/authorize')
  authorize.search = new URLSearchParams({
    response_type: 'code',
    client_id: channelId,
    redirect_uri: REDIRECT_URI,
    state,
    scope: 'openid',
    nonce,
  }).toString()
  console.log(`ブラウザで開いてログインしてください:\n\n${authorize}\n`)
})
