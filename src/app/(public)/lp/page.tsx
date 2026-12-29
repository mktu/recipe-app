import type { Metadata } from 'next'
import { M_PLUS_Rounded_1c } from 'next/font/google'
import { CTASection, FAQSection, HeroSection, LPFooter, NoteSection, ProblemSection, ScenesSection } from '@/components/features/lp'

const roundedFont = M_PLUS_Rounded_1c({
  weight: ['500', '700', '800'],
  // 先読みすると、分割された日本語フォント 240 ファイル（約3MB）をすべて取りに行く
  preload: false,
})

const TITLE = 'RecipeHub - 保存したレシピを LINE で探せる'
const DESCRIPTION =
  '見つけたレシピの URL を LINE に送って保存。次からはレシピ名や食材を送るだけで、保存した中から候補が返ってきます。'

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    type: 'website',
    images: ['/og-image.jpg'],
  },
}

const LINE_FRIEND_URL = process.env.NEXT_PUBLIC_LINE_FRIEND_URL || '#'

export default function LandingPage() {
  return (
    <div
      className={`${roundedFont.className} min-h-screen leading-[1.75] font-medium text-lp-brown [line-break:strict] [word-break:auto-phrase] [&_a:focus-visible]:outline-3 [&_a:focus-visible]:outline-offset-3 [&_a:focus-visible]:outline-lp-brown`}
    >
      <main>
        <HeroSection lineFriendUrl={LINE_FRIEND_URL} />
        <ProblemSection />
        <ScenesSection />
        <NoteSection />
        <FAQSection />
        <CTASection lineFriendUrl={LINE_FRIEND_URL} />
      </main>
      <LPFooter />
    </div>
  )
}
