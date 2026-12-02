import { NextRequest, NextResponse } from 'next/server'
import { removeNoteGeneratedImage, requestNoteImageRegeneration } from '@/lib/db/queries/note-image'
import { requestNoteImageGeneration } from '@/lib/recipe/request-note-image'
import { NOTE_IMAGE_MONTHLY_LIMIT } from '@/lib/note-image/constants'
import { apiServerError } from '@/lib/api/error-response'
import { requireLineUser } from '@/lib/api/auth-guard'

interface RouteContext {
  params: Promise<{ id: string }>
}

const NOT_FOUND = { error: 'マイレシピが見つかりません' }

/**
 * POST /api/notes/[id]/image
 * マイレシピの AI 画像を作り直す（#293）。受け付けたら 202 を返し、生成は応答のあとに頼む。
 * 差し替えは生成が成功したときだけ。結果はクライアントがノートを取り直して知る
 */
export async function POST(request: NextRequest, context: RouteContext) {
  const { id } = await context.params
  const auth = await requireLineUser(request)
  if (auth instanceof NextResponse) return auth

  try {
    const result = await requestNoteImageRegeneration(auth, id)
    switch (result) {
      case 'not_found':
        return NextResponse.json(NOT_FOUND, { status: 404 })
      case 'busy':
        return NextResponse.json({ error: '画像を作成中です' }, { status: 409 })
      case 'limit':
        return NextResponse.json({ error: `今月の上限（${NOTE_IMAGE_MONTHLY_LIMIT} 枚）に達しました` }, { status: 429 })
    }
    requestNoteImageGeneration(id)
    return NextResponse.json({ success: true }, { status: 202 })
  } catch (error) {
    return apiServerError(error, 'POST /api/notes/[id]/image')
  }
}

/**
 * DELETE /api/notes/[id]/image
 * AI 画像を外して表紙に戻す（#293）
 */
export async function DELETE(request: NextRequest, context: RouteContext) {
  const { id } = await context.params
  const auth = await requireLineUser(request)
  if (auth instanceof NextResponse) return auth

  try {
    const found = await removeNoteGeneratedImage(auth, id)
    if (!found) return NextResponse.json(NOT_FOUND, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    return apiServerError(error, 'DELETE /api/notes/[id]/image')
  }
}
