'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Camera, Check, X } from 'lucide-react'
import type { QrScanResult } from '@/lib/user-qr'

type QrScannerProps = {
  title: string
  description: string
  onScan: (value: string) => Promise<QrScanResult>
  onClose: () => void
}

function cameraError(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return 'Camera access was denied. Allow camera access in your browser settings, then try again.'
    if (error.name === 'NotFoundError') return 'No camera was found. Try another device or enter the pass code below.'
    if (error.name === 'NotReadableError') return 'Your camera is busy. Close other apps using it, then try again.'
  }
  return 'The camera could not start. Try again or enter the pass code below.'
}

export function QrScanner({ title, description, onScan, onClose }: QrScannerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const acceptCodeRef = useRef<(value: string) => void>(() => {})
  const [scanning, setScanning] = useState(true)
  const [cameraReady, setCameraReady] = useState(false)
  const [message, setMessage] = useState('Starting your camera…')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [resultTitle, setResultTitle] = useState('Pass scanned.')
  const [tone, setTone] = useState<'success' | 'repeat' | undefined>(undefined)
  const [manualCode, setManualCode] = useState('')
  const completedRef = useRef(false)
  const submittingRef = useRef(false)
  const lastAttemptRef = useRef<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function acceptCode(value: string) {
    if (completedRef.current || submittingRef.current) return
    submittingRef.current = true
    lastAttemptRef.current = value
    setSubmitting(true)
    let result: QrScanResult
    try { result = await onScan(value) }
    catch { result = { error: 'The scan could not be processed. Try again.' } }
    submittingRef.current = false
    setSubmitting(false)
    if (result.error) {
      setError(result.error)
      return
    }
    completedRef.current = true
    streamRef.current?.getTracks().forEach((track) => track.stop())
    setSuccess(true)
    setScanning(false)
    setError(null)
    setMessage(result.message ?? 'Pass scanned.')
    setResultTitle(result.title ?? 'Pass scanned.')
    setTone(result.tone)
  }

  useEffect(() => { acceptCodeRef.current = acceptCode })

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
      dialog?.close()
    }
  }, [])

  useEffect(() => {
    if (!scanning) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let stream: MediaStream | undefined
    const video = videoRef.current

    function stopCamera() {
      cancelled = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
      if (streamRef.current === stream) streamRef.current = null
      if (video) video.srcObject = null
    }

    async function startCamera() {
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera scanning needs HTTPS or localhost. Use a secure connection or enter the pass code below.')
        }
        // Load QR decoding only when the scanner is opened.
        const { default: jsQR } = await import('jsqr')
        if (cancelled) return
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        })
        // A permission prompt can resolve after the dialog has been closed.
        if (cancelled || !video) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        video.srcObject = stream
        await video.play()
        if (cancelled) return
        setCameraReady(true)
        setMessage('Point your camera at the attendee’s QR pass.')

        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) throw new Error('Camera scanning is unavailable in this browser.')
        let lastCode: string | null = null

        function scan() {
          if (cancelled || completedRef.current) return
          if (submittingRef.current) { timer = setTimeout(scan, 180); return }
          try {
            if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
              const scale = Math.min(1, 960 / video.videoWidth)
              canvas.width = Math.round(video.videoWidth * scale)
              canvas.height = Math.round(video.videoHeight * scale)
              context!.drawImage(video, 0, 0, canvas.width, canvas.height)
              const frame = context!.getImageData(0, 0, canvas.width, canvas.height)
              const code = jsQR(frame.data, frame.width, frame.height, { inversionAttempts: 'attemptBoth' })
              if (code && code.data !== lastCode) {
                lastCode = code.data
                acceptCodeRef.current(code.data)
              }
            }
            if (!cancelled && !completedRef.current) timer = setTimeout(scan, 180)
          } catch {
            stopCamera()
            setCameraReady(false)
            setScanning(false)
            setError('The camera stopped scanning.')
          }
        }
        scan()
      } catch (cause) {
        if (cancelled) return
        stopCamera()
        setCameraReady(false)
        setScanning(false)
        setError(cause instanceof Error && cause.name === 'Error' ? cause.message : cameraError(cause))
      }
    }

    function onVisibilityChange() {
      if (document.hidden) {
        stopCamera()
        setCameraReady(false)
        setScanning(false)
        setMessage('Camera paused. Start it again when you’re ready.')
      }
    }

    void startCamera()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      stopCamera()
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [scanning])

  function submitCode(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    acceptCode(manualCode)
  }

  return (
    <dialog ref={dialogRef} aria-labelledby="qr-scanner-title" aria-describedby="qr-scanner-description" onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }} className="fixed inset-0 m-auto max-h-[90svh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-0 text-foreground shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm">
      <div className="p-6 md:p-8" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.2em] text-primary">Scan QR pass</p>
            <h2 id="qr-scanner-title" className="text-2xl font-medium tracking-tight">{title}</h2>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close scanner" className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"><X className="size-5" aria-hidden="true" /></button>
        </div>
        <p id="qr-scanner-description" className="mb-5 text-sm leading-relaxed text-muted-foreground">{description}</p>

        {success ? (
          <div role={tone === 'repeat' ? 'alert' : 'status'} className={`rounded-xl border py-10 text-center ${tone === 'repeat' ? 'border-destructive/40 bg-destructive/10' : tone === 'success' ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-primary/20 bg-primary/5'}`}>
            {tone === 'repeat'
              ? <X className="mx-auto mb-4 size-10 text-destructive" aria-hidden="true" />
              : <Check className={`mx-auto mb-4 size-10 ${tone === 'success' ? 'text-emerald-400' : 'text-primary'}`} aria-hidden="true" />}
            <p className={`break-words px-4 font-serif text-3xl italic ${tone === 'repeat' ? 'text-destructive' : tone === 'success' ? 'text-emerald-400' : 'text-primary'}`}>{resultTitle}</p>
            <p className="mt-3 px-4 text-sm text-muted-foreground">{message}</p>
          </div>
        ) : (
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-background">
            <video ref={videoRef} muted playsInline aria-label="QR scanning camera preview" className={`h-full w-full object-cover ${cameraReady ? '' : 'invisible'}`} />
            {!cameraReady && <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground"><Camera className="size-8" aria-hidden="true" />{scanning ? 'Opening camera…' : 'Camera is off'}</div>}
            {cameraReady && <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true"><div className="aspect-square w-1/2 rounded-xl border-2 border-primary/80 shadow-[0_0_0_100vmax_rgb(0_0_0_/_0.2)]" /></div>}
          </div>
        )}

        <p role="status" className="mt-4 text-sm leading-relaxed text-muted-foreground">{error || success ? '' : submitting ? 'Processing pass...' : message}</p>
        {error && <div role="alert" className="mt-3 text-sm leading-relaxed text-destructive">{error}{lastAttemptRef.current && <button type="button" disabled={submitting} onClick={() => { if (lastAttemptRef.current) void acceptCode(lastAttemptRef.current) }} className="ml-2 underline disabled:opacity-50">Retry this pass</button>}</div>}

        {success ? (
          <button type="button" onClick={() => { completedRef.current = false; setSuccess(false); setManualCode(''); setCameraReady(false); setMessage('Starting your camera...'); setScanning(true) }} className="mt-5 w-full rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">Scan next pass</button>
        ) : (
          <>
            <button type="button" onClick={() => { setError(null); setCameraReady(false); setMessage(scanning ? 'Camera stopped. Start it again when you’re ready.' : 'Starting your camera…'); setScanning(!scanning) }} className="mt-5 w-full rounded-full border border-border px-5 py-3 text-sm transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">{scanning ? 'Stop camera' : 'Start camera'}</button>
            <form onSubmit={submitCode} className="mt-5 space-y-3">
              <label className="block text-sm" htmlFor="qr-pass-code">Or enter the pass code</label>
              <input id="qr-pass-code" value={manualCode} onChange={(event) => setManualCode(event.target.value)} required maxLength={512} autoComplete="off" className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
              <button disabled={submitting} className="w-full rounded-full bg-foreground px-5 py-3 text-sm text-background disabled:opacity-50">{submitting ? 'Processing pass…' : 'Scan pass'}</button>
            </form>
          </>
        )}
      </div>
    </dialog>
  )
}
