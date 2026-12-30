import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import {
  MAX_FILE_SIZE_BYTES,
  MAX_SOURCE_PIXELS,
  canvasToBlob,
  renderWatermarkedImage,
  safeFilename,
  validateImageFile,
  type WatermarkOptions,
} from './lib/image'

type ExportFormat = 'png' | 'jpg'

function localDateValue(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function App() {
  const inputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bitmapRef = useRef<ImageBitmap | null>(null)
  const loadSequence = useRef(0)

  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null)
  const [fileName, setFileName] = useState('')
  const [fileSize, setFileSize] = useState(0)
  const [recipient, setRecipient] = useState('')
  const [purpose, setPurpose] = useState('Verifikasi identitas')
  const [date, setDate] = useState(localDateValue)
  const [note, setNote] = useState('')
  const [opacity, setOpacity] = useState(0.27)
  const [fontSize, setFontSize] = useState(22)
  const [color, setColor] = useState('#FFFFFF')
  const [format, setFormat] = useState<ExportFormat>('png')
  const [isDragging, setIsDragging] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [canvasReady, setCanvasReady] = useState(false)

  const options: WatermarkOptions = {
    recipient,
    purpose,
    date,
    note,
    opacity,
    fontSize,
    color,
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !bitmap) {
      setCanvasReady(false)
      if (canvas) {
        const context = canvas.getContext('2d')
        context?.clearRect(0, 0, canvas.width, canvas.height)
        canvas.width = 0
        canvas.height = 0
      }
      return
    }

    try {
      renderWatermarkedImage(canvas, bitmap, options)
      setCanvasReady(true)
      setError('')
    } catch (renderError) {
      setCanvasReady(false)
      setError(renderError instanceof Error ? renderError.message : 'Gagal membuat preview watermark.')
    }
    // Each field intentionally triggers a local canvas redraw.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bitmap, recipient, purpose, date, note, opacity, fontSize, color])

  useEffect(() => {
    return () => {
      loadSequence.current += 1
      bitmapRef.current?.close()
      bitmapRef.current = null
    }
  }, [])

  function replaceBitmap(nextBitmap: ImageBitmap | null) {
    if (bitmapRef.current && bitmapRef.current !== nextBitmap) {
      bitmapRef.current.close()
    }
    bitmapRef.current = nextBitmap
    setBitmap(nextBitmap)
  }

  async function loadFile(file?: File) {
    if (!file) return
    setError('')
    setNotice('')

    const validation = validateImageFile(file)
    if (!validation.ok) {
      setError(validation.message)
      return
    }

    const sequence = ++loadSequence.current
    setIsLoading(true)

    try {
      const nextBitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      if (sequence !== loadSequence.current) {
        nextBitmap.close()
        return
      }

      const pixels = nextBitmap.width * nextBitmap.height
      if (pixels > MAX_SOURCE_PIXELS) {
        nextBitmap.close()
        setError('Resolusi gambar terlalu besar. Gunakan gambar maksimal 50 megapiksel.')
        return
      }

      replaceBitmap(nextBitmap)
      setFileName(file.name)
      setFileSize(file.size)
      setNotice('Gambar berhasil dibuka di perangkat ini. File tidak diunggah ke server.')
    } catch {
      setError('Gambar tidak dapat dibaca. Coba simpan ulang sebagai JPG atau PNG lalu unggah kembali.')
    } finally {
      if (sequence === loadSequence.current) setIsLoading(false)
    }
  }

  function onFileInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    void loadFile(file)
    // Allow choosing the same file again after reset.
    event.target.value = ''
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    const file = event.dataTransfer.files?.[0]
    void loadFile(file)
  }

  function resetSession() {
    loadSequence.current += 1
    replaceBitmap(null)
    setFileName('')
    setFileSize(0)
    setRecipient('')
    setPurpose('Verifikasi identitas')
    setDate(localDateValue())
    setNote('')
    setOpacity(0.27)
    setFontSize(22)
    setColor('#FFFFFF')
    setFormat('png')
    setError('')
    setNotice('Sesi dibersihkan. Gambar sebelumnya telah dilepas dari aplikasi.')
    setIsLoading(false)
    setIsExporting(false)
    if (inputRef.current) inputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  async function exportImage() {
    const canvas = canvasRef.current
    if (!bitmap || !canvas || !canvasReady) {
      setError('Unggah gambar dan tunggu preview selesai sebelum mengekspor.')
      return
    }
    if (!purpose.trim()) {
      setError('Isi tujuan penggunaan sebelum mengekspor watermark.')
      return
    }

    setIsExporting(true)
    setError('')
    try {
      const blob = await canvasToBlob(canvas, format)
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      const extension = format === 'jpg' ? 'jpg' : 'png'
      anchor.href = objectUrl
      anchor.download = `${safeFilename(fileName)}-watermarked.${extension}`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
      setNotice('File watermark berhasil dibuat dan diunduh. Periksa kembali sebelum membagikannya.')
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'Gagal mengekspor gambar.')
    } finally {
      setIsExporting(false)
    }
  }

  const maxFileSizeLabel = formatBytes(MAX_FILE_SIZE_BYTES)

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="WatermarkIn beranda">
          <span className="brand-mark" aria-hidden="true"><ShieldIcon /></span>
          <span>
            <strong>WatermarkIn</strong>
            <small>Watermark Generator</small>
          </span>
        </a>
        <div className="local-badge"><span className="status-dot" /> Diproses di perangkat</div>
      </header>

      <section className="intro" id="top">
        <div className="eyebrow"><span className="eyebrow-line" /> DOCUMENT PRIVACY TOOL</div>
        <h1>Lindungi salinan identitas<br className="desktop-break" /> sebelum dibagikan.</h1>
        <p>Tambahkan watermark khusus penerima dan tujuan penggunaan pada salinan dokumen. Gambar tetap berada di perangkat Anda.</p>
      </section>

      <div className="privacy-banner" role="note">
        <span className="privacy-icon"><LockIcon /></span>
        <div>
          <strong>Pemrosesan lokal — tanpa upload</strong>
          <p>Foto dibaca dan diolah menggunakan Canvas di browser atau aplikasi desktop ini. Tidak ada backend, akun, atau penyimpanan gambar.</p>
        </div>
      </div>

      <section className="workspace" aria-label="Pembuat watermark">
        <div className="left-column">
          <section className="panel upload-panel">
            <div className="panel-heading">
              <div className="step-number">01</div>
              <div>
                <h2>Unggah dokumen</h2>
                <p>Pilih satu gambar sisi depan atau belakang KTP.</p>
              </div>
            </div>

            <div
              className={`dropzone ${isDragging ? 'is-dragging' : ''} ${bitmap ? 'has-file' : ''}`}
              onDragOver={(event) => { event.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={onDrop}
            >
              <input
                ref={inputRef}
                className="visually-hidden"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onFileInputChange}
                aria-label="Pilih gambar KTP dari galeri atau file"
              />
              <input
                ref={cameraInputRef}
                className="visually-hidden"
                type="file"
                accept="image/*"
                capture="environment"
                onChange={onFileInputChange}
                aria-label="Ambil foto menggunakan kamera belakang"
              />
              <div className="upload-icon"><UploadIcon /></div>
              <strong>{bitmap ? 'Ganti gambar dokumen' : 'Tarik gambar ke sini'}</strong>
              <span>atau pilih file dari perangkat</span>
              <div className="upload-actions">
                <button className="button button-secondary" type="button" onClick={() => inputRef.current?.click()} disabled={isLoading}>
                  {isLoading ? 'Membaca gambar…' : 'Pilih dari galeri'}
                </button>
                <button className="button button-camera" type="button" onClick={() => cameraInputRef.current?.click()} disabled={isLoading}>
                  <CameraIcon /> Ambil foto
                </button>
              </div>
              <small>JPG, PNG, WebP · Maksimal {maxFileSizeLabel}</small>
            </div>

            {fileName && (
              <div className="file-row">
                <span className="file-icon"><ImageIcon /></span>
                <span className="file-meta"><strong>{fileName}</strong><small>{formatBytes(fileSize)} · tersimpan sementara di memori</small></span>
                <button className="icon-button" type="button" onClick={resetSession} aria-label="Hapus gambar dan reset sesi"><TrashIcon /></button>
              </div>
            )}
          </section>

          <section className="panel settings-panel">
            <div className="panel-heading">
              <div className="step-number">02</div>
              <div>
                <h2>Informasi watermark</h2>
                <p>Gunakan informasi yang relevan dan seperlunya.</p>
              </div>
            </div>

            <div className="form-grid">
              <label className="field field-full">
                <span>Penerima dokumen <em>opsional</em></span>
                <input value={recipient} onChange={(event) => setRecipient(event.target.value)} maxLength={70} placeholder="Contoh: PT Contoh Indonesia" autoComplete="off" />
                <small>Nama perusahaan atau pihak yang menerima salinan.</small>
              </label>
              <label className="field field-full">
                <span>Tujuan penggunaan <b>*</b></span>
                <input value={purpose} onChange={(event) => setPurpose(event.target.value)} maxLength={90} placeholder="Contoh: Verifikasi lamaran kerja" required autoComplete="off" />
              </label>
              <label className="field">
                <span>Tanggal</span>
                <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              </label>
              <label className="field">
                <span>Catatan tambahan <em>opsional</em></span>
                <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={65} placeholder="Tidak untuk tujuan lain" autoComplete="off" />
              </label>
            </div>

            <div className="section-divider" />
            <div className="subheading-row">
              <div><h3>Gaya watermark</h3><p>Diagonal berulang di seluruh gambar.</p></div>
              <span className="style-chip"><PatternIcon /> DIAGONAL</span>
            </div>

            <div className="control-block">
              <div className="range-label"><label htmlFor="opacity">Transparansi</label><output htmlFor="opacity">{Math.round(opacity * 100)}%</output></div>
              <input id="opacity" className="range-input" type="range" min="0.10" max="0.48" step="0.01" value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} />
              <div className="range-scale"><span>Lebih halus</span><span>Lebih jelas</span></div>
            </div>

            <div className="control-row customization-row">
              <div className="control-block control-half font-control">
                <div className="range-label"><label htmlFor="fontSize">Ukuran font</label><output htmlFor="fontSize">{fontSize}px</output></div>
                <div className="font-size-controls">
                  <input id="fontSize" className="range-input" type="range" min="12" max="64" step="1" value={fontSize} onChange={(event) => setFontSize(Number(event.target.value))} />
                  <label className="font-size-number">
                    <span className="visually-hidden">Ukuran font dalam piksel</span>
                    <input type="number" min="12" max="64" step="1" value={fontSize} onChange={(event) => {
                      const nextValue = Number(event.target.value)
                      if (Number.isFinite(nextValue)) setFontSize(Math.min(64, Math.max(12, nextValue)))
                    }} />
                    <span>px</span>
                  </label>
                </div>
                <small className="control-hint">Atur langsung atau geser slider (12–64 px).</small>
              </div>
              <fieldset className="color-fieldset">
                <legend>Warna watermark</legend>
                <div className="color-picker-row">
                  <label className="color-picker-control" title="Pilih warna watermark">
                    <input type="color" value={color} onChange={(event) => setColor(event.target.value.toUpperCase())} aria-label="Pilih warna watermark" />
                    <span>Custom</span>
                  </label>
                  <code className="color-hex">{color.toUpperCase()}</code>
                </div>
                <div className="color-presets" aria-label="Pilihan warna cepat">
                  {[
                    { value: '#FFFFFF', label: 'Putih' },
                    { value: '#142B4A', label: 'Navy' },
                    { value: '#E7B84B', label: 'Emas' },
                    { value: '#D84B55', label: 'Merah' },
                  ].map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      className={`color-swatch ${color.toUpperCase() === preset.value ? 'selected' : ''}`}
                      style={{ backgroundColor: preset.value }}
                      onClick={() => setColor(preset.value)}
                      aria-label={`Gunakan warna ${preset.label}`}
                      aria-pressed={color.toUpperCase() === preset.value}
                      title={preset.label}
                    />
                  ))}
                </div>
                <small className="control-hint">Pilih warna sendiri atau gunakan preset.</small>
              </fieldset>
            </div>
          </section>
        </div>

        <div className="right-column">
          <section className="panel preview-panel">
            <div className="panel-heading preview-heading">
              <div className="step-number">03</div>
              <div><h2>Preview hasil</h2><p>Periksa keterbacaan sebelum mengunduh.</p></div>
            </div>

            <div className={`preview-stage ${bitmap ? 'has-preview' : ''}`}>
              {!bitmap && (
                <div className="empty-preview">
                  <div className="empty-preview-icon"><ImageIcon /></div>
                  <strong>Preview akan muncul di sini</strong>
                  <span>Unggah gambar untuk mulai menambahkan watermark.</span>
                </div>
              )}
              {bitmap && <canvas ref={canvasRef} className="preview-canvas" aria-label="Preview gambar dokumen dengan watermark" />}
              {bitmap && <div className="preview-caption"><span className="status-dot" /> WATERMARK PREVIEW</div>}
              {!bitmap && <canvas ref={canvasRef} className="canvas-hidden" aria-hidden="true" />}
            </div>

            <div className="preview-footnote"><InfoIcon /> Preview adalah salinan bertanda watermark. Simpan hanya jika teks dan informasi penting masih terbaca.</div>

            <div className="export-area">
              <div className="export-topline"><strong>Format hasil</strong><span>Gambar diratakan saat ekspor</span></div>
              <div className="format-switch" role="group" aria-label="Format ekspor">
                <button type="button" className={format === 'png' ? 'active' : ''} onClick={() => setFormat('png')} aria-pressed={format === 'png'}>PNG <small>Lossless</small></button>
                <button type="button" className={format === 'jpg' ? 'active' : ''} onClick={() => setFormat('jpg')} aria-pressed={format === 'jpg'}>JPG <small>Lebih kecil</small></button>
              </div>
              <button className="button button-primary export-button" type="button" onClick={() => void exportImage()} disabled={!bitmap || !canvasReady || isExporting || isLoading}>
                <DownloadIcon /> {isExporting ? 'Menyiapkan file…' : `Unduh watermark ${format.toUpperCase()}`}
              </button>
              <button className="reset-button" type="button" onClick={resetSession} disabled={!bitmap && !notice}>Reset sesi & bersihkan gambar</button>
            </div>
          </section>

          <section className="safety-card">
            <div className="safety-card-icon"><ShieldCheckIcon /></div>
            <div>
              <strong>Gunakan salinan, bukan dokumen asli</strong>
              <p>Jangan mengirim gambar tanpa watermark bila tidak diperlukan. Pastikan penerima memang berwenang meminta data tersebut.</p>
            </div>
          </section>
        </div>
      </section>

      {(error || notice) && (
        <div className={`message ${error ? 'message-error' : 'message-success'}`} role={error ? 'alert' : 'status'}>
          <span>{error ? <AlertIcon /> : <CheckIcon />}</span>
          <p>{error || notice}</p>
          <button type="button" onClick={() => { setError(''); setNotice('') }} aria-label="Tutup pesan">×</button>
        </div>
      )}

      <footer className="footer">
        <span>© {new Date().getFullYear()} WatermarkIn</span>
        <span><LockIcon /> Local processing · No image upload</span>
        <span>Watermark membantu memberi konteks penggunaan, bukan jaminan anti-pemalsuan.</span>
      </footer>
    </main>
  )
}

function ShieldIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.8-2.9 8.2-7 10-4.1-1.8-7-5.2-7-10V6l7-3Z"/><path d="m9 12 2 2 4-4"/></svg> }
function LockIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></svg> }
function CameraIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.2"/></svg> }
function UploadIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4"/><path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/></svg> }
function ImageIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m21 15-5-5L5 20"/></svg> }
function TrashIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg> }
function PatternIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 18 14-14M9 20 20 9M3 12 12 3"/></svg> }
function InfoIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg> }
function DownloadIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-4-4 4 4 4-4"/><path d="M5 16v4h14v-4"/></svg> }
function ShieldCheckIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19 6v5c0 4.8-2.9 8.2-7 10-4.1-1.8-7-5.2-7-10V6l7-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg> }
function AlertIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 20H2L12 3Z"/><path d="M12 9v5m0 3h.01"/></svg> }
function CheckIcon() { return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg> }
