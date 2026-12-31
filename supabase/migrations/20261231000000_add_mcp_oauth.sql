-- MCP（Gemini などの AI）からマイレシピに登録するための OAuth 認可サーバー（#322）
--
-- 鍵の類（クライアントシークレット・ブラウザの紐付け・認可コード・トークン）は SHA-256 のハッシュだけを持つ。
-- いずれも 256bit の乱数なので、パスワードと違いソルトや低速なハッシュは要らない

-- ===========================================
-- 1. 動的クライアント登録（RFC 7591）で登録されたクライアント
-- ===========================================
CREATE TABLE mcp_oauth_clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  secret_hash TEXT,
  redirect_uris TEXT[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON COLUMN mcp_oauth_clients.secret_hash IS 'NULL は公開クライアント（PKCE だけで確かめる）';

-- ===========================================
-- 2. 進行中の認可（LINE ログイン → 許可 → コードの引き換え）
-- ===========================================
CREATE TABLE mcp_oauth_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES mcp_oauth_clients(id) ON DELETE CASCADE,
  redirect_uri TEXT NOT NULL,
  client_state TEXT,
  code_challenge TEXT NOT NULL,
  session_hash TEXT NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_mcp_oauth_requests_expires ON mcp_oauth_requests(expires_at);

COMMENT ON COLUMN mcp_oauth_requests.session_hash IS '始めたブラウザの cookie のハッシュ。別のブラウザで続きを進められないようにする';
COMMENT ON COLUMN mcp_oauth_requests.user_id IS 'LINE ログインが済むまで NULL';
COMMENT ON COLUMN mcp_oauth_requests.code_hash IS '許可されるまで NULL。引き換えると行ごと消す（コードは 1 回限り）';

-- ===========================================
-- 3. 連携（リフレッシュトークン）
-- ===========================================
CREATE TABLE mcp_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES mcp_oauth_clients(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_mcp_connections_user ON mcp_connections(user_id);

COMMENT ON TABLE mcp_connections IS 'AI との連携。行を消すと、その連携のトークンはすべて使えなくなる';

-- ===========================================
-- 4. アクセストークン
-- ===========================================
-- 連携の行に 1 つだけ持つと、更新が重なったときに使用中のトークンが無効になるので分ける
CREATE TABLE mcp_access_tokens (
  token_hash TEXT PRIMARY KEY,
  connection_id UUID NOT NULL REFERENCES mcp_connections(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_mcp_access_tokens_connection ON mcp_access_tokens(connection_id);

-- ===========================================
-- 5. RLS（サーバーサイドのみアクセス）
-- ===========================================
ALTER TABLE mcp_oauth_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcp_oauth_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcp_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE mcp_access_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access to mcp_oauth_clients"
  ON mcp_oauth_clients FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access to mcp_oauth_requests"
  ON mcp_oauth_requests FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access to mcp_connections"
  ON mcp_connections FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access to mcp_access_tokens"
  ON mcp_access_tokens FOR ALL TO service_role USING (true) WITH CHECK (true);

-- 鍵を持つテーブルなので、RLS に加えてテーブル権限も外す（Supabase は既定で anon / authenticated に全権限を付ける）
REVOKE ALL ON mcp_oauth_clients, mcp_oauth_requests, mcp_connections, mcp_access_tokens FROM PUBLIC, anon, authenticated;
-- 既定の権限付与には頼らない（Supabase は新しいテーブルへの自動付与をやめる方向で、無いと 42501 になる）
GRANT SELECT, INSERT, UPDATE, DELETE ON mcp_oauth_clients, mcp_oauth_requests, mcp_connections, mcp_access_tokens TO service_role;
