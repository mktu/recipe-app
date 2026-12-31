import type { ConnectError } from '@/lib/mcp/oauth/authorization'

const MESSAGES: Record<ConnectError, string> = {
  expired: 
    '時間が経ったか、途中で別のブラウザに切り替わりました。AI の画面から、もう一度つなぎ直してください。' +
    '何度も続くときは、パソコンのブラウザからお試しください。',
  not_allowed: 'この LINE アカウントでは、まだ AI との連携を使えません。',
  no_account: 'RecipeHub のアカウントが見つかりません。LINE で RecipeHub を友だちに追加してから、つなぎ直してください。',
  login_failed: 'LINE ログインに失敗しました。AI の画面から、もう一度つなぎ直してください。',
}

export function ConnectErrorMessage({ error }: { error: string }) {
  const message = Object.hasOwn(MESSAGES, error) ? MESSAGES[error as ConnectError] : MESSAGES.expired
  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">連携できませんでした</h1>
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  )
}
