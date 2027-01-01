import { createServerClient } from '@/lib/db/client'

const now = () => new Date().toISOString()

export interface AccessTokenOwner {
  clientId: string
  lineUserId: string
  expiresAt: string
}

export async function insertConnection(connection: {
  user_id: string
  client_id: string
  refresh_token_hash: string
  expires_at: string
}): Promise<string> {
  const { data, error } = await createServerClient().from('mcp_connections').insert(connection).select('id').single()
  if (error) throw error
  return data.id
}

/** リフレッシュトークンの期限を延ばし、連携の ID を返す。無効・期限切れなら null */
export async function extendConnection(
  refreshTokenHash: string,
  clientId: string,
  expiresAt: string
): Promise<string | null> {
  const { data, error } = await createServerClient()
    .from('mcp_connections')
    .update({ expires_at: expiresAt })
    .eq('refresh_token_hash', refreshTokenHash)
    .eq('client_id', clientId)
    .gt('expires_at', now())
    .select('id')
    .maybeSingle()
  if (error) throw error
  return data?.id ?? null
}

/** 期限切れのアクセストークンもここで掃除する */
export async function insertAccessToken(connectionId: string, tokenHash: string, expiresAt: string): Promise<void> {
  const client = createServerClient()
  const cleanup = await client.from('mcp_access_tokens').delete().lt('expires_at', now())
  if (cleanup.error) throw cleanup.error
  const { error } = await client
    .from('mcp_access_tokens')
    .insert({ connection_id: connectionId, token_hash: tokenHash, expires_at: expiresAt })
  if (error) throw error
}

export async function findAccessTokenOwner(tokenHash: string): Promise<AccessTokenOwner | null> {
  const { data, error } = await createServerClient()
    .from('mcp_access_tokens')
    .select('expires_at, mcp_connections!inner(client_id, users!inner(line_user_id))')
    .eq('token_hash', tokenHash)
    .gt('expires_at', now())
    .maybeSingle()
  if (error) throw error
  if (!data) return null
  const connection = data.mcp_connections
  return { clientId: connection.client_id, lineUserId: connection.users.line_user_id, expiresAt: data.expires_at }
}

/** 渡されたトークン（リフレッシュ・アクセスのどちらでも）の連携ごと消す */
export async function deleteConnectionByToken(tokenHash: string, clientId: string): Promise<void> {
  const client = createServerClient()
  const access = await client
    .from('mcp_access_tokens')
    .select('connection_id')
    .eq('token_hash', tokenHash)
    .maybeSingle()
  if (access.error) throw access.error
  const query = client.from('mcp_connections').delete().eq('client_id', clientId)
  const { error } = await (access.data
    ? query.eq('id', access.data.connection_id)
    : query.eq('refresh_token_hash', tokenHash))
  if (error) throw error
}
