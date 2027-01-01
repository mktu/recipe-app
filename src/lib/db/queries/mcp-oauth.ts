import { createServerClient } from '@/lib/db/client'
import type { Tables } from '@/types/database'

export type McpOAuthClient = Pick<Tables<'mcp_oauth_clients'>, 'id' | 'secret_hash' | 'redirect_uris'>
export type McpOAuthRequest = Tables<'mcp_oauth_requests'>

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

const now = () => new Date().toISOString()

export async function insertClient(redirectUris: string[], secretHash: string | null): Promise<string> {
  const { data, error } = await createServerClient()
    .from('mcp_oauth_clients')
    .insert({ redirect_uris: redirectUris, secret_hash: secretHash })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

export async function findClient(id: string): Promise<McpOAuthClient | null> {
  if (!UUID.test(id)) return null
  const { data, error } = await createServerClient()
    .from('mcp_oauth_clients')
    .select('id, secret_hash, redirect_uris')
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data
}

/** 期限切れの認可もここで掃除する（途中でやめた行が残り続けないように） */
export async function insertRequest(
  request: Pick<
    McpOAuthRequest,
    'client_id' | 'redirect_uri' | 'client_state' | 'code_challenge' | 'session_hash' | 'expires_at'
  >
): Promise<void> {
  const client = createServerClient()
  const cleanup = await client.from('mcp_oauth_requests').delete().lt('expires_at', now())
  if (cleanup.error) throw cleanup.error
  const { error } = await client.from('mcp_oauth_requests').insert(request)
  if (error) throw error
}

/** まだ許可も拒否もされていない認可 */
export async function findPendingRequest(sessionHash: string): Promise<McpOAuthRequest | null> {
  const { data, error } = await createServerClient()
    .from('mcp_oauth_requests')
    .select('*')
    .eq('session_hash', sessionHash)
    .is('code_hash', null)
    .gt('expires_at', now())
    .maybeSingle()
  if (error) throw error
  return data
}

/** 利用者が居なければ null。DB エラーは「居ない」と区別するため throw する（`getUserIdByLineUserId` は区別しない） */
export async function findUserId(lineUserId: string): Promise<string | null> {
  const { data, error } = await createServerClient()
    .from('users')
    .select('id')
    .eq('line_user_id', lineUserId)
    .maybeSingle()
  if (error) throw error
  return data?.id ?? null
}

export async function setRequestUser(id: string, userId: string): Promise<void> {
  const { error } = await createServerClient().from('mcp_oauth_requests').update({ user_id: userId }).eq('id', id)
  if (error) throw error
}

/** 許可してコードを結び付ける。二重に押されたときは、先に通った 1 回だけ true になる */
export async function approveRequest(id: string, codeHash: string, expiresAt: string): Promise<boolean> {
  const { data, error } = await createServerClient()
    .from('mcp_oauth_requests')
    .update({ code_hash: codeHash, expires_at: expiresAt })
    .eq('id', id)
    .is('code_hash', null)
    .not('user_id', 'is', null)
    .select('id')
  if (error) throw error
  return data.length === 1
}

export async function deleteRequest(id: string): Promise<void> {
  const { error } = await createServerClient().from('mcp_oauth_requests').delete().eq('id', id)
  if (error) throw error
}

/** コードを使い切る。検証より先に行ごと消すので、同じコードは成否によらず 2 度使えない */
export async function takeRequestByCode(codeHash: string): Promise<McpOAuthRequest | null> {
  const { data, error } = await createServerClient()
    .from('mcp_oauth_requests')
    .delete()
    .eq('code_hash', codeHash)
    .select('*')
    .maybeSingle()
  if (error) throw error
  return data
}
