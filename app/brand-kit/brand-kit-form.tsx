'use client'

import { useRef, useState, useTransition } from 'react'

type Status = 'idle' | 'ready' | 'working' | 'done' | 'error'

export function BrandKitForm() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const [meta, setMeta] = useState<{ pages?: string; files?: string } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [isPending, startTransition] = useTransition()

  function acceptFile(next: File | null | undefined) {
    setMessage(null)
    setMeta(null)
    if (!next) {
      setFile(null)
      setStatus('idle')
      return
    }
    if (next.type && next.type !== 'application/pdf' && !next.name.toLowerCase().endsWith('.pdf')) {
      setFile(null)
      setStatus('error')
      setMessage('Please drop a PDF file.')
      return
    }
    setFile(next)
    setStatus('ready')
  }

  function onGenerate() {
    if (!file) return
    startTransition(async () => {
      setStatus('working')
      setMessage(null)
      try {
        const body = new FormData()
        body.set('file', file)
        const res = await fetch('/api/brand-kit', { method: 'POST', body })
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null
          throw new Error(data?.error || `Request failed (${res.status})`)
        }

        const blob = await res.blob()
        const disposition = res.headers.get('Content-Disposition') || ''
        const match = /filename="([^"]+)"/.exec(disposition)
        const downloadName = match?.[1] || 'brand-kit.zip'
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = downloadName
        document.body.appendChild(a)
        a.click()
        a.remove()
        URL.revokeObjectURL(url)

        setMeta({
          pages: res.headers.get('X-Brand-Kit-Pages') || undefined,
          files: res.headers.get('X-Brand-Kit-Files') || undefined,
        })
        setStatus('done')
        setMessage(`Saved ${downloadName} to Downloads`)
      } catch (error) {
        setStatus('error')
        setMessage(error instanceof Error ? error.message : 'Something went wrong.')
      }
    })
  }

  const busy = status === 'working' || isPending

  return (
    <div className="brand-kit-panel">
      <button
        type="button"
        className={`brand-kit-drop ${dragOver ? 'is-over' : ''} ${file ? 'has-file' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragEnter={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={(e) => {
          e.preventDefault()
          setDragOver(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          acceptFile(e.dataTransfer.files?.[0])
        }}
        aria-label="Upload brand strategy PDF"
      >
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          onChange={(e) => acceptFile(e.target.files?.[0])}
        />
        <span className="brand-kit-drop-label">
          {file ? file.name : 'Drop a brand strategy PDF'}
        </span>
        <span className="brand-kit-drop-hint">
          {file
            ? `${(file.size / 1024).toFixed(0)} KB — click to replace`
            : 'or click to browse · text PDFs up to 12 MB'}
        </span>
      </button>

      <div className="brand-kit-actions">
        <button
          type="button"
          className="brand-kit-cta"
          disabled={!file || busy}
          onClick={onGenerate}
        >
          {busy ? 'Building kit…' : 'Generate brand kit'}
        </button>
        {file ? (
          <button
            type="button"
            className="brand-kit-ghost"
            disabled={busy}
            onClick={() => {
              acceptFile(null)
              if (inputRef.current) inputRef.current.value = ''
            }}
          >
            Clear
          </button>
        ) : null}
      </div>

      {message ? (
        <p className={`brand-kit-status ${status === 'error' ? 'is-error' : 'is-ok'}`} role="status">
          {message}
          {meta?.pages ? ` · ${meta.pages} page${meta.pages === '1' ? '' : 's'}` : ''}
          {meta?.files ? ` · ${meta.files} files` : ''}
        </p>
      ) : (
        <p className="brand-kit-status muted">
          Output: README, overview, voice, messaging, visual identity, guidelines, plus source extract — zipped.
        </p>
      )}
    </div>
  )
}
