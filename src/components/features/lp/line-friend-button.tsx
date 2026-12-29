import { cn } from '@/lib/utils'

interface LineFriendButtonProps {
  href: string
  className?: string
}

export function LineFriendButton({ href, className }: LineFriendButtonProps) {
  return (
    <a
      href={href}
      className={cn(
        'inline-flex min-h-14 w-full items-center justify-center gap-2.5 rounded-[14px] bg-[#06c755] px-7 text-lg font-bold text-white shadow-[0_3px_0_#04913e] active:translate-y-0.5 active:shadow-[0_1px_0_#04913e] md:w-auto',
        className
      )}
    >
      <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className="size-6">
        <path d="M12 3C6.5 3 2 6.6 2 11c0 4 3.6 7.3 8.4 7.9.6.1.7.4.6.9l-.2 1.4c0 .5.3.7.8.4 3-1.7 10.4-6 10.4-10.6C22 6.6 17.5 3 12 3z" />
      </svg>
      LINE で友だち追加
    </a>
  )
}
