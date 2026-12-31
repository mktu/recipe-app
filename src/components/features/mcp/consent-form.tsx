import { Button } from '@/components/ui/button'

/** JavaScript を使わない素のフォーム。送り先は最後に AI 側の画面へリダイレクトする */
export function ConsentForm({ clientName }: { clientName: string }) {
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
      </div>
      <form method="post" action="/api/mcp/oauth/consent" className="flex flex-col gap-3">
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
