'use client'

import { useRef, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'

/** fetch ではなくフォームで送るのは、送り先が最後に AI 側の画面へリダイレクトするため */
export function ConsentForm({ clientName, requestId }: { clientName: string; requestId: string }) {
  const sent = useRef(false)
  // 2 回目の送信は「処理済み」のエラー画面になり、AI 側に戻る 1 回目の遷移を打ち消す
  const sendOnce = (event: FormEvent) => {
    if (sent.current) event.preventDefault()
    sent.current = true
  }

  return (
    <>
      <div className="space-y-3">
        <h1 className="text-xl font-bold">{clientName} に、マイレシピへの登録を許可しますか？</h1>
        <p className="text-sm text-muted-foreground">
          許可すると、{clientName} があなたの RecipeHub に新しいマイレシピを登録できるようになります。
        </p>
        <p className="text-sm text-muted-foreground">
          保存済みのレシピを見たり、書き換えたり、消したりはできません。
        </p>
        <p className="text-sm font-medium">
          自分で {clientName} から接続を始めた覚えがなければ、許可しないでください。
        </p>
      </div>
      <form method="post" action="/api/mcp/oauth/consent" onSubmit={sendOnce} className="flex flex-col gap-3">
        <input type="hidden" name="request_id" value={requestId} />
        <Button type="submit" name="decision" value="approve" size="lg">
          許可する
        </Button>
        <Button type="submit" name="decision" value="deny" size="lg" variant="outline">
          キャンセル
        </Button>
      </form>
    </>
  )
}
