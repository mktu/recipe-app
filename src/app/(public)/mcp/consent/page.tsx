import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { ConnectErrorMessage, ConsentForm } from '@/components/features/mcp'
import { getMcpConfig } from '@/lib/mcp/config'
import { findAuthorization } from '@/lib/mcp/oauth/authorization'
import { describeRedirectUri } from '@/lib/mcp/oauth/redirect-uris'
import { SESSION_COOKIE } from '@/lib/mcp/oauth/session'

export const metadata: Metadata = {
  title: 'AI との連携 - RecipeHub',
  robots: { index: false },
}

export default async function McpConsentPage({ searchParams }: PageProps<'/mcp/consent'>) {
  // 設定の確認より先に読む。逆にすると、設定の無い build で 404 の静的ページに固定される
  const { error } = await searchParams
  if (!getMcpConfig()) notFound()
  const session = (await cookies()).get(SESSION_COOKIE)?.value ?? null
  const request = error ? null : await findAuthorization(session)

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-10">
      {request?.user_id ? (
        <ConsentForm clientName={describeRedirectUri(request.redirect_uri)} requestId={request.id} />
      ) : (
        <ConnectErrorMessage error={typeof error === 'string' ? error : 'expired'} />
      )}
    </main>
  )
}
