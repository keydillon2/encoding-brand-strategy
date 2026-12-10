import type { Metadata } from 'next'
import Link from 'next/link'
import { BrandKitForm } from './brand-kit-form'
import { DesktopUpdateButton } from './desktop-update-button'

export const metadata: Metadata = {
  title: 'Brand Kit · Encoding Brand Strategy',
  description: 'Drop a brand strategy PDF and download a structured Markdown brand kit.',
}

export default function BrandKitPage() {
  return (
    <main className="brand-kit-page">
      <div className="brand-kit-atmosphere" aria-hidden />
      <div className="brand-kit-shell">
        <nav className="brand-kit-nav">
          <Link href="/">Catalog</Link>
          <Link href="/studio">Studio</Link>
          <DesktopUpdateButton />
        </nav>

        <header className="brand-kit-hero">
          <p className="brand-kit-brand">Encoding Brand Strategy</p>
          <h1>Brand Kit</h1>
          <p className="brand-kit-lede">
            Upload a strategy PDF. We extract the text, shape it into Markdown sections, and pack a
            downloadable kit.
          </p>
        </header>

        <BrandKitForm />
      </div>
    </main>
  )
}
