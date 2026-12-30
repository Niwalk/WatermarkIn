export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024
export const MAX_SOURCE_PIXELS = 50_000_000
export const MAX_OUTPUT_PIXELS = 24_000_000
export const MAX_OUTPUT_DIMENSION = 7_000

export type WatermarkOptions = {
  recipient: string
  purpose: string
  date: string
  note: string
  opacity: number
  fontSize: number
  color: string
}

export type ImageValidation = { ok: true } | { ok: false; message: string }

export function validateImageFile(file: File): ImageValidation {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']

  if (!allowedTypes.includes(file.type)) {
    return { ok: false, message: 'Format file belum didukung. Gunakan JPG, PNG, atau WebP.' }
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { ok: false, message: 'Ukuran file terlalu besar. Batas MVP adalah 25 MB per gambar.' }
  }

  if (file.size === 0) {
    return { ok: false, message: 'File kosong atau tidak dapat dibaca.' }
  }

  return { ok: true }
}

export function buildWatermarkText(options: WatermarkOptions): string {
  const purpose = cleanText(options.purpose) || 'PENGGUNAAN TERBATAS'
  const recipient = cleanText(options.recipient)
  const date = formatDate(options.date)
  const note = cleanText(options.note)

  return [
    `SALINAN — ${purpose}`,
    recipient ? `UNTUK ${recipient}` : '',
    date,
    note,
  ].filter(Boolean).join('  •  ').toLocaleUpperCase('id-ID').slice(0, 220)
}

function cleanText(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim()
}

function formatDate(value: string): string {
  if (!value) return ''
  // Use midday to avoid date shifts caused by timezone offsets.
  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit', month: 'long', year: 'numeric',
  }).format(date)
}

export function renderWatermarkedImage(
  canvas: HTMLCanvasElement,
  bitmap: ImageBitmap,
  options: WatermarkOptions,
): { width: number; height: number } {
  const sourcePixels = bitmap.width * bitmap.height
  if (sourcePixels > MAX_SOURCE_PIXELS) {
    throw new Error('Resolusi gambar terlalu besar untuk MVP ini. Gunakan gambar dengan total maksimal 50 megapiksel.')
  }

  // Keep peak Canvas memory lower on phone-sized viewports. A 12 MP output is
  // typically sufficient for an identity-document copy and reduces mobile RAM use.
  const isPhoneViewport = typeof window !== 'undefined'
    && window.matchMedia('(max-width: 720px)').matches
  const outputPixelLimit = isPhoneViewport ? 12_000_000 : MAX_OUTPUT_PIXELS
  const scaleByPixels = Math.sqrt(outputPixelLimit / sourcePixels)
  const scaleByDimension = MAX_OUTPUT_DIMENSION / Math.max(bitmap.width, bitmap.height)
  const scale = Math.min(1, scaleByPixels, scaleByDimension)
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  canvas.width = width
  canvas.height = height

  const context = canvas.getContext('2d', { alpha: false })
  if (!context) throw new Error('Canvas tidak tersedia pada browser ini.')

  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.drawImage(bitmap, 0, 0, width, height)

  const text = buildWatermarkText(options)
  const fontSize = Math.max(12, Math.round(options.fontSize * scale))
  const diagonal = Math.ceil(Math.hypot(width, height))
  const lineHeight = fontSize * 4.0

  context.save()
  context.translate(width / 2, height / 2)
  context.rotate(-Math.PI / 4)
  context.font = `700 ${fontSize}px Arial, Helvetica, sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineJoin = 'round'
  context.lineWidth = Math.max(1, fontSize * 0.13)
  context.globalAlpha = Math.min(0.55, Math.max(0.08, options.opacity))

  const textWidth = context.measureText(text).width
  const horizontalGap = Math.max(fontSize * 2.2, fontSize * 0.8 + textWidth * 0.22)
  const stepX = textWidth + horizontalGap
  const stepY = lineHeight
  const color = normalizeHexColor(options.color)
  const outline = isLightColor(color) ? 'rgba(8, 18, 32, 0.72)' : 'rgba(255, 255, 255, 0.86)'

  let row = 0
  for (let y = -diagonal; y <= diagonal; y += stepY) {
    const offset = row % 2 === 0 ? 0 : stepX / 2
    for (let x = -diagonal - stepX + offset; x <= diagonal + stepX; x += stepX) {
      context.strokeStyle = outline
      context.strokeText(text, x, y)
      context.fillStyle = color
      context.fillText(text, x, y)
    }
    row += 1
  }

  context.restore()
  return { width, height }
}


function normalizeHexColor(value: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : '#FFFFFF'
}

function isLightColor(hex: string): boolean {
  const red = Number.parseInt(hex.slice(1, 3), 16) / 255
  const green = Number.parseInt(hex.slice(3, 5), 16) / 255
  const blue = Number.parseInt(hex.slice(5, 7), 16) / 255
  const linearize = (channel: number) => channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4
  const luminance = 0.2126 * linearize(red) + 0.7152 * linearize(green) + 0.0722 * linearize(blue)
  return luminance > 0.52
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: 'png' | 'jpg',
): Promise<Blob> {
  const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png'
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Browser gagal mengekspor gambar. Coba gunakan ukuran gambar yang lebih kecil.'))
    }, mimeType, format === 'jpg' ? 0.94 : undefined)
  })
}

export function safeFilename(value: string): string {
  const withoutExtension = value.replace(/\.[^.]+$/, '')
  const safe = withoutExtension
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return safe || 'ktp-watermarked'
}
