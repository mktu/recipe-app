import Image from 'next/image'
import Link from 'next/link'
import { LineFriendButton } from './line-friend-button'
import { Phrases } from './phrases'

interface CTASectionProps {
  lineFriendUrl: string
}

export function CTASection({ lineFriendUrl }: CTASectionProps) {
  return (
    <section className="bg-[#f9b418] px-5 py-14 md:py-24">
      <div className="mx-auto grid max-w-[1080px] items-center gap-8 md:grid-cols-2 md:gap-14">
        <Image
          src="/lp/meat-sauce.webp"
          alt="ミートソースパスタ"
          width={654}
          height={356}
          sizes="(min-width: 768px) 512px, 100vw"
          className="w-full rounded-3xl md:order-2"
        />
        <div>
          <h2 className="text-[clamp(28px,3.6vw,42px)] leading-[1.3] font-extrabold">
            <Phrases parts={['まずは今日見つけた', 'レシピをひとつ。']} />
          </h2>
          <p className="mt-4">友だちに追加して、レシピの URL を送れば始められます。</p>
          <LineFriendButton href={lineFriendUrl} className="mt-6" />
          <p className="mt-3.5 text-sm">
            友だち追加により、
            <Link href="/terms" className="underline">
              利用規約
            </Link>
            と
            <Link href="/privacy" className="underline">
              プライバシーポリシー
            </Link>
            に同意したものとみなします。
          </p>
        </div>
      </div>
    </section>
  )
}

export function LPFooter() {
  return (
    <footer className="flex flex-wrap justify-center gap-x-6 gap-y-2 bg-white px-5 py-7 text-sm">
      <Link href="/terms" className="hover:underline">
        利用規約
      </Link>
      <Link href="/privacy" className="hover:underline">
        プライバシーポリシー
      </Link>
      <span>&copy; {new Date().getFullYear()} RecipeHub</span>
    </footer>
  )
}
