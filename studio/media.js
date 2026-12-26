function jpeg(canvas, quality) {
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(Error('图片过大'))), 'image/jpeg', quality),
  )
}
async function makeItem(source, title, width, height) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  const sample = (limit, quality) => {
    const scale = Math.min(1, limit / Math.max(width, height))
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
    return jpeg(canvas, quality)
  }
  const large = await sample(4096, 0.95)
  const sizes = [canvas.width, canvas.height]
  const small = await sample(860, 0.88)
  const id =
    'm' +
    Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => x.toString(16).padStart(2, '0')).join('')
  return {
    id,
    width: sizes[0],
    height: sizes[1],
    small,
    large,
    thumbWidth: canvas.width,
    group: '作品',
    title,
    year: '',
    area: '',
    alt: '',
    featured: false,
    walk: true,
    orbit: true,
    pano: false,
    loop: false,
  }
}
async function loadItem(file, index) {
  const title = '未命名 ' + String(index + 1).padStart(2, '0')
  if (file.type === 'video/mp4' || /\.mp4$/i.test(file.name)) {
    const v = document.createElement('video')
    v.preload = 'auto'
    v.muted = true
    v.playsInline = true
    const url = URL.createObjectURL(file)
    try {
      await new Promise((ok, fail) => {
        const timer = setTimeout(() => fail(Error('读取视频超时')), 25000)
        v.onerror = () => {
          clearTimeout(timer)
          fail(Error('视频格式不兼容'))
        }
        v.onloadedmetadata = () => {
          v.currentTime = Math.min(v.duration * 0.1, 0.6)
        }
        v.onseeked = () => {
          clearTimeout(timer)
          ok()
        }
        v.src = url
      })
      if (!Number.isFinite(v.duration) || v.duration <= 0 || (await file.slice(4, 8).text()) !== 'ftyp')
        throw Error('无法识别视频')
      const row = await makeItem(v, title, v.videoWidth, v.videoHeight)
      return {
        ...row,
        width: v.videoWidth,
        height: v.videoHeight,
        duration: v.duration,
        movie: file,
        orbit: false,
        walk: false,
      }
    } finally {
      v.removeAttribute('src')
      v.load()
      URL.revokeObjectURL(url)
    }
  }
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type)) throw Error('请使用 JPG、PNG、WebP 或 AVIF')
  const bitmap = await createImageBitmap(file)
  try {
    return await makeItem(bitmap, title, bitmap.width, bitmap.height)
  } finally {
    bitmap.close()
  }
}
// Draw the built-in landscape studies locally. No network or sample photos.
async function examples() {
  const names = [
    '月升',
    '天光',
    '橘色海岸',
    '深蓝',
    '余晖',
    '山谷',
    '薄雾',
    '群岛',
    '林线',
    '一昼',
    '落霞',
    '北坡',
    '湖光',
    '天际',
    '浮岛',
    '南风',
    '晨曦',
    '霁色',
    '深林',
    '远方',
    '雪原',
    '归航',
    '晴空',
    '旷野',
  ]
  const palettes = [
    ['#28587c', '#ffc8a2', '#304e61', '#0b1c29'],
    ['#00607b', '#82d4cc', '#216670', '#092332'],
    ['#8f4143', '#ffb266', '#be5442', '#360f22'],
    ['#222447', '#ac9eab', '#435180', '#0a1327'],
    ['#bc5147', '#f3c08a', '#67304a', '#340e1c'],
    ['#41524d', '#e1d0ab', '#4a675e', '#0d2427'],
  ]
  let seed = 8247
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const rows = []
  for (const [i, title] of names.entries()) {
    const c = document.createElement('canvas'),
      ctx = c.getContext('2d')
    const w = (c.width = i === 0 ? 1950 : i % 4 === 1 ? 740 : 1180),
      h = (c.height = i === 0 ? 1150 : i % 4 === 1 ? 1030 : 790)
    const [blue, gold, fog, ink] = palettes[(i + Math.floor(i / 6)) % 6]
    const gradient = (a, b, x = 0, y = h) => {
      const g = ctx.createLinearGradient(0, x, 0, y)
      g.addColorStop(0, a)
      g.addColorStop(1, b)
      return g
    }
    ctx.fillStyle = gradient(blue, gold, 0, h * 0.62)
    ctx.fillRect(0, 0, w, h)
    ctx.beginPath()
    ctx.fillStyle = '#ffefd0'
    ctx.arc(
      w * (i ? random() * 0.64 + 0.18 : 0.692),
      h * (i ? random() * 0.32 + 0.1 : 0.231),
      h * (i ? random() * 0.125 + 0.02 : 0.058),
      0,
      Math.PI * 2,
    )
    ctx.fill()
    for (let k = 0; k < 7; k++) {
      const start = h * (0.485 + k * 0.071),
        a = random() * 9,
        b = random() * 17,
        amp = h * (0.028 + random() * 0.053)
      const g = gradient(fog, ink, h * 0.42, h)
      ctx.fillStyle = g
      ctx.globalAlpha = 0.21 + k * 0.127
      ctx.beginPath()
      let jitter = 0
      for (let x = 0; x <= w; x++) {
        const t = x / w
        jitter = jitter * 0.991 + (random() - 0.5) * h * 0.0035
        ctx.lineTo(
          x,
          start +
            amp * (Math.sin(5 * t + a) + 0.6 * Math.sin(10 * t + b) + 0.22 * Math.cos(21 * t + a)) +
            (i % 3 === 2 ? 0 : jitter),
        )
      }
      ctx.lineTo(w, h)
      ctx.lineTo(0, h)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    const frame = ctx.getImageData(0, 0, w, h),
      pixels = frame.data
    for (let j = 0; j < pixels.length; j += 4) {
      const v = (random() - 0.5) * 13
      for (let k = 0; k < 3; k++) pixels[j + k] += v
    }
    ctx.putImageData(frame, 0, 0)
    const item = await makeItem(c, title, w, h)
    item.group = ['暮色', '远山', '潮汐'][i % 3]
    item.featured = i < 10
    rows.push(item)
  }
  return rows
}
