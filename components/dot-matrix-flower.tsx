'use client'

import { useEffect, useRef } from 'react'

const SOURCE = { src: '/images/bevo.png', sx: 50, sy: 110, sw: 920, sh: 800 }
const CELL = 7
const REVEAL_MS = 1800

type Cell = {
  x: number
  y: number
  r: number
  g: number
  b: number
  lum: number
  delay: number
  phase: number
}

export function DotMatrixFlower({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const pointer = { x: -9999, y: -9999 }
    let cells: Cell[] = []
    let width = 0
    let height = 0
    let raf = 0
    let start = 0
    let lastFrame = 0
    let disposed = false

    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.src = SOURCE.src

    const build = () => {
      if (disposed) return
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      if (width < CELL || height < CELL) return
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const cols = Math.floor(width / CELL)
      const rows = Math.floor(height / CELL)
      if (cols < 1 || rows < 1) return
      const sample = document.createElement('canvas')
      sample.width = cols
      sample.height = rows
      const sctx = sample.getContext('2d', { willReadFrequently: true })
      if (!sctx) return
      sctx.drawImage(image, SOURCE.sx, SOURCE.sy, SOURCE.sw, SOURCE.sh, 0, 0, cols, rows)
      const data = sctx.getImageData(0, 0, cols, rows).data

      // The source art sits on white; flood-fill from the edges so only the silhouette survives.
      const isPaper = (idx: number) => {
        const r = data[idx * 4]
        const g = data[idx * 4 + 1]
        const b = data[idx * 4 + 2]
        return Math.min(r, g, b) > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 14
      }
      const background = new Uint8Array(cols * rows)
      const queue: number[] = []
      for (let col = 0; col < cols; col++) queue.push(col, (rows - 1) * cols + col)
      for (let row = 0; row < rows; row++) queue.push(row * cols, row * cols + cols - 1)
      while (queue.length) {
        const idx = queue.pop() as number
        if (background[idx] || !isPaper(idx)) continue
        background[idx] = 1
        const col = idx % cols
        if (col > 0) queue.push(idx - 1)
        if (col < cols - 1) queue.push(idx + 1)
        if (idx >= cols) queue.push(idx - cols)
        if (idx < cols * (rows - 1)) queue.push(idx + cols)
      }

      const offsetX = (width - cols * CELL) / 2
      const offsetY = (height - rows * CELL) / 2
      cells = []
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const idx = row * cols + col
          const isBackground = background[idx] === 1
          const stray = isBackground && Math.random() < 0.004
          if (isBackground && !stray) continue
          let r = data[idx * 4]
          let g = data[idx * 4 + 1]
          let b = data[idx * 4 + 2]
          const saturation = Math.max(r, g, b) - Math.min(r, g, b)
          if (saturation < 40) {
            // Cool the pale body toward the moonlit grey-blue of the reference.
            r *= 0.62
            g *= 0.7
            b *= 0.74
          }
          if (stray) {
            const ember = Math.random() < 0.35
            r = ember ? 191 : 188
            g = ember ? 87 : 215
            b = ember ? 0 : 234
          }
          const lum = stray ? 0.35 : (0.299 * r + 0.587 * g + 0.114 * b) / 255
          cells.push({
            x: offsetX + col * CELL + CELL / 2,
            y: offsetY + row * CELL + CELL / 2,
            r,
            g,
            b,
            lum,
            delay: (1 - row / rows) * 0.6 + Math.random() * 0.4,
            phase: Math.random() * Math.PI * 2,
          })
        }
      }
    }

    const drawPlus = (x: number, y: number, size: number) => {
      const arm = size / 2
      const t = Math.max(1, size / 4)
      ctx.fillRect(x - arm, y - t / 2, size, t)
      ctx.fillRect(x - t / 2, y - arm, t, size)
    }

    const draw = (now: number) => {
      if (disposed) return
      raf = requestAnimationFrame(draw)
      if (now - lastFrame < 1000 / 40) return
      lastFrame = now
      if (!start) start = now
      const progress = reduceMotion ? 1 : Math.min(1, (now - start) / REVEAL_MS)
      const time = now / 1000

      ctx.clearRect(0, 0, width, height)
      for (const cell of cells) {
        if (cell.delay > progress) continue
        const dx = cell.x - pointer.x
        const dy = cell.y - pointer.y
        const near = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 90)
        const twinkle = reduceMotion ? 0 : Math.max(0, Math.sin(time * 1.6 + cell.phase * 7) - 0.96) * 25
        const boost = Math.min(1, cell.lum * 1.5 + twinkle + near * 0.6)
        const lift = 1.15 + twinkle * 0.6 + near
        ctx.fillStyle = `rgba(${Math.min(255, cell.r * lift)}, ${Math.min(255, cell.g * lift)}, ${Math.min(255, cell.b * lift)}, ${boost})`
        const size = CELL - 2 + (twinkle > 0.2 ? 2 : 0) + near * 2
        drawPlus(cell.x, cell.y, size)
      }
    }

    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointer.x = event.clientX - rect.left
      pointer.y = event.clientY - rect.top
    }
    const onLeave = () => {
      pointer.x = -9999
      pointer.y = -9999
    }

    const observer = new ResizeObserver(() => {
      if (image.complete && image.naturalWidth) build()
    })

    image.onload = () => {
      if (disposed) return
      build()
      observer.observe(canvas)
      raf = requestAnimationFrame(draw)
    }

    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)

    return () => {
      disposed = true
      image.onload = null
      cancelAnimationFrame(raf)
      observer.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role="img"
      aria-label="Bevo the longhorn in a cowboy hat and bandana, rendered as a glowing dot matrix with burnt orange accents"
    />
  )
}