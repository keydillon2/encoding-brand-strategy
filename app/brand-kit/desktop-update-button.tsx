'use client'

import { useEffect, useRef, useState } from 'react'

type BrandKitDesktop = {
  checkForUpdates: () => Promise<unknown>
}

function desktopApi(): BrandKitDesktop | null {
  if (typeof window === 'undefined') return null
  const api = (window as Window & { brandKitDesktop?: BrandKitDesktop }).brandKitDesktop
  return api?.checkForUpdates ? api : null
}

export function DesktopUpdateButton() {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const button = buttonRef.current
    if (button && desktopApi()) button.hidden = false
  }, [])

  return (
    <button
      ref={buttonRef}
      type="button"
      className="brand-kit-update"
      hidden
      disabled={busy}
      onClick={() => {
        const api = desktopApi()
        if (!api) return
        setBusy(true)
        void api.checkForUpdates().finally(() => setBusy(false))
      }}
    >
      {busy ? 'Checking…' : 'Check for updates'}
    </button>
  )
}
