import type { Metadata } from 'next'
import Link from 'next/link'
import { PageLayout } from '@/components/PageLayout'

export const metadata: Metadata = {
  title: 'Página não encontrada | Portugal Run Calendar',
  robots: { index: false, follow: true },
}

export default function NotFound() {
  return (
    <PageLayout>
      <div className="mx-auto max-w-[640px] px-4 sm:px-6 py-20 flex flex-col items-start gap-4">
        <p className="m-0 text-[13px] font-semibold tracking-[0.08em] uppercase text-brand-fg">404</p>
        <h1 className="m-0 font-display text-[40px] leading-[1.1] font-bold">Página não encontrada</h1>
        <p className="m-0 text-muted-foreground text-base">Esta página não existe ou foi removida.</p>
        <Link href="/" className="min-h-11 px-4 rounded-[10px] bg-inverse text-inverse-foreground text-sm font-semibold flex items-center no-underline">
          Ver todas as provas
        </Link>
      </div>
    </PageLayout>
  )
}
