import { useEffect, useRef, useState } from 'react'

export default function CameraScanner({ onScan, onClose }) {
  const video = useRef(null)
  const scan = useRef(onScan)
  const [error, setError] = useState('')
  scan.current = onScan

  useEffect(() => {
    let disposed = false
    let captured = false
    let scanner
    async function start() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError('Camera access needs HTTPS and a supported browser. You can enter the code manually.')
        return
      }
      try {
        const { default: QrScanner } = await import('qr-scanner')
        if (disposed) return
        scanner = new QrScanner(video.current, ({ data }) => {
          if (disposed || captured) return
          captured = true
          scanner.stop()
          scan.current(data)
        }, { preferredCamera: 'environment', highlightScanRegion: true, returnDetailedScanResult: true })
        await scanner.start()
      } catch {
        if (!disposed) setError('Camera unavailable. Check camera permission or enter the code manually.')
      }
    }
    start()
    return () => {
      disposed = true
      scanner?.destroy()
    }
  }, [])

  return (
    <section aria-label="Ticket QR scanner" style={{ display: 'grid', gap: 10, justifyItems: 'start', width: '100%' }}>
      {error ? <p role="alert" style={{ margin: 0 }}>{error}</p> : (
        <>
          <video ref={video} muted playsInline aria-label="Camera preview"
            style={{ display: 'block', width: 'min(100%, 420px)', minHeight: 150, background: '#171514', borderRadius: 12 }} />
          <span>Hold the ticket QR code inside the camera frame.</span>
        </>
      )}
      <button type="button" onClick={onClose}
        style={{ color: 'inherit', background: 'transparent', border: '1px solid currentColor', borderRadius: 8, padding: '8px 12px', font: 'inherit' }}>
        Close camera
      </button>
    </section>
  )
}
