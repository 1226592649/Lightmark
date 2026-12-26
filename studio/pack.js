// Small offline ZIP writer. Store already compressed media verbatim.
const encode = (value) => new TextEncoder().encode(value)
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0)
  return i
})
async function zipFiles(files) {
  const data = [],
    central = []
  let offset = 0,
    dirSize = 0
  for (const [name, blob] of files) {
    const filename = encode(name)
    if (
      offset + blob.size + filename.length + 30 > 0xffffffff ||
      filename.length > 65535 ||
      files.size >= 65535
    )
      throw Error('网站超过标准 ZIP 容量，请减少视频。')
    let crc = -1
    for (let start = 0; start < blob.size; start += 1048576) {
      const bytes = new Uint8Array(await blob.slice(start, start + 1048576).arrayBuffer())
      for (const n of bytes) crc = crcTable[(crc ^ n) & 255] ^ (crc >>> 8)
    }
    const header = new DataView(new ArrayBuffer(30)),
      dir = new DataView(new ArrayBuffer(46))
    header.setUint32(0, 0x04034b50, true)
    header.setUint16(4, 20, true)
    header.setUint16(6, 2048, true)
    header.setUint16(12, 33, true)
    header.setUint32(14, ~crc, true)
    for (const k of [18, 22]) header.setUint32(k, blob.size, true)
    header.setUint16(26, filename.length, true)
    dir.setUint32(0, 0x02014b50, true)
    dir.setUint16(4, 20, true)
    new Uint8Array(dir.buffer).set(new Uint8Array(header.buffer, 4), 6)
    dir.setUint32(42, offset, true)
    data.push(header.buffer, filename, blob)
    central.push(dir.buffer, filename)
    dirSize += 46 + filename.length
    offset += 30 + filename.length + blob.size
  }
  if (offset + dirSize > 0xffffffff) throw Error('请缩小网站后重试。')
  const end = new DataView(new ArrayBuffer(22))
  end.setUint32(0, 0x06054b50, true)
  end.setUint16(8, files.size, true)
  end.setUint16(10, files.size, true)
  end.setUint32(12, dirSize, true)
  end.setUint32(16, offset, true)
  return new Blob([...data, ...central, end.buffer], { type: 'application/zip' })
}
const escapeText = (v) =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
function monogram(name, accent) {
  const parts = name.trim().split(/\s+/)
  const chars = (
    parts.length === 1
      ? Array.from(name).slice(0, 2).join('')
      : parts
          .map((s) => Array.from(s)[0])
          .slice(0, 2)
          .join('')
  ).toUpperCase()
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect x="1" y="1" width="78" height="78" rx="19" fill="' +
    accent +
    '"/><text x="40" y="54" text-anchor="middle" font-size="' +
    (/[^\x00-\x7f]/.test(chars) ? 31 : 42) +
    '" font-weight="800" letter-spacing="-1" font-family="Helvetica,Arial,sans-serif" fill="#101412">' +
    escapeText(chars) +
    '</text></svg>'
  )
}
function packageSite(state, preview = false) {
  const files = new Map(),
    urls = []
  const add = (name, content, type = 'text/plain') => {
    const blob = content instanceof Blob ? content : new Blob([content], { type })
    if (!preview) {
      files.set(name, blob)
      return name
    }
    const url = URL.createObjectURL(blob)
    urls.push(url)
    return url
  }
  const { brand, author, headline, introText, accent, protect, focus, rights } = state
  const project = {
    brand,
    author,
    headline,
    introText,
    accent,
    protect,
    focus,
    opening: [],
    picks: [],
    series: [],
    dimensions: {},
    filmSize: {},
    assets: {},
    records: {},
    films: {},
    loops: {},
  }
  const groups = new Map()
  for (const [i, item] of state.items.entries()) {
    const id = item.id
    const {
      width,
      height,
      year,
      area,
      title,
      featured,
      pano,
      orbit,
      walk,
      group,
      small,
      large,
      movie,
      thumbWidth,
    } = item
    const name = title.trim() || '作品 ' + (i + 1)
    const section = group.trim() || '作品'
    if (!groups.has(section)) groups.set(section, { zh: section, en: '', id: 's' + groups.size, works: [] })
    groups.get(section).works.push([id, name, item.alt || name])
    project.opening.push(id)
    if (featured) project.picks.push(id)
    const info = (project.assets[id] = {
      title: name,
      framing: item.framing,
      thumbWidth,
      orbit,
      walk,
      pano,
      small: add('thumb/' + id + '.jpg', small),
      large: add('media/' + id + '.jpg', large),
    })
    if (movie) {
      info.movie = add('media/' + id + '.mp4', movie)
      project.filmSize[id] = [width, height]
      project[item.loop ? 'loops' : 'films'][id] = item.duration
      if (item === state.items[state.wide]) project.wide = id
      if (item === state.items[state.portrait]) project.portrait = id
    } else if (i === state.cover || !project.cover) project.cover = id
    project.dimensions[id] = [width, height]
    project.records[id] = { area, year }
  }
  if (!project.cover) throw Error('至少需要一张封面照片。')
  if (!project.picks.length) project.picks = project.opening.slice(0, 12)
  project.series = Array.from(groups.values())
  const lead = project.assets[project.cover]
  const values = {
    TITLE: brand + ' · ' + author,
    AUTHOR: author,
    BRAND: brand,
    INTRO: introText,
    COPYRIGHT: rights,
    POSTER: lead.small,
    COVER: lead.large,
    ALT: lead.title,
    NAME: lead.title,
    LOGO: add('monogram.svg', monogram(author, accent), 'image/svg+xml'),
    STYLE: add('gallery.css', LIGHTMARK.style, 'text/css'),
    CONFIG: add(
      'collection.js',
      'const project=' + JSON.stringify(project).replaceAll('<', '\\u003c') + ';',
      'text/javascript',
    ),
    PLAYER: add('gallery.js', LIGHTMARK.player, 'text/javascript'),
  }
  if (!preview) add('LICENSE.txt', LIGHTMARK.license)

  const html = LIGHTMARK.page.replace(/%%([A-Z]+)%%/g, (_, key) => {
    if (key === 'HEADLINE') return '<span class="signature">' + escapeText(headline) + '</span>'
    if (!Object.hasOwn(values, key)) throw Error(key)
    return escapeText(values[key])
  })
  return { index: preview ? html : add('index.html', html, 'text/html;charset=utf-8'), files, urls }
}
function saveProject(state) {
  const chunks = []
  const items = state.items.map((item) => {
    const row = { ...item }
    for (const kind of ['small', 'large', 'movie']) {
      const blob = item[kind]
      row[kind] = blob?.size || 0
      if (blob) chunks.push(blob)
    }
    return row
  })
  const bytes = encode(JSON.stringify({ ...state, items }))
  const size = new DataView(new ArrayBuffer(4))
  size.setUint32(0, bytes.length, true)
  return new Blob(['LM01', size.buffer, bytes, ...chunks], { type: 'application/octet-stream' })
}
async function readProject(file) {
  const fail = () => {
    throw Error('工程不完整或版本不兼容。当前页面已保留。')
  }
  if ((await file.slice(0, 4).text()) !== 'LM01' || file.size < 8) return fail()
  const length = new DataView(await file.slice(4, 8).arrayBuffer()).getUint32(0, true)
  if (length > 8 * 1024 * 1024) fail()
  let offset = 8 + length
  const raw = JSON.parse(await file.slice(8, offset).text())
  if (!Array.isArray(raw.items) || !raw.items.length || raw.items.length > 1500) fail()
  const val = (s, max = 90) => (typeof s === 'string' ? s.slice(0, max) : '')
  const project = {
    brand: val(raw.brand, 16),
    headline: val(raw.headline, 28),
    author: val(raw.author, 26),
    introText: val(raw.introText, 420),
    rights: val(raw.rights, 110),
    focus: Math.max(0, Math.min(100, Number(raw.focus) || 0)),
    protect: !!raw.protect,
    accent: typeof raw.accent === 'string' && /^#[a-f0-9]{6}$/i.test(raw.accent) ? raw.accent : '#dfff80',
  }
  for (const k of ['cover', 'wide', 'portrait']) project[k] = Number.isInteger(raw[k]) ? raw[k] : -1
  project.items = []
  for (const item of raw.items) {
    const row = { id: item.id }
    if (item.framing)
      row.framing = {
        desktop: framingFor(item, 'desktop', project.focus),
        mobile: framingFor(item, 'mobile', project.focus),
      }
    if (
      typeof row.id !== 'string' ||
      !/^m[a-f0-9]{16}$/.test(row.id) ||
      project.items.some((x) => x.id === row.id)
    )
      fail()
    for (const k of ['title', 'group', 'area', 'year', 'alt']) row[k] = val(item[k], k === 'alt' ? 240 : 90)
    for (const k of ['width', 'height', 'thumbWidth']) {
      if (!Number.isInteger(item[k]) || item[k] < 1 || item[k] > 65536) fail()
      row[k] = item[k]
    }
    for (const k of ['featured', 'orbit', 'walk', 'pano', 'loop']) row[k] = !!item[k]
    for (const k of ['small', 'large', 'movie']) {
      const size = item[k]
      if (!Number.isSafeInteger(size) || size < 0 || offset + size > file.size || (!size && k !== 'movie'))
        fail()
      if (!size) continue
      const blob = file.slice(offset, offset + size, k === 'movie' ? 'video/mp4' : 'image/jpeg')
      if (k !== 'movie') {
        const head = new Uint8Array(await blob.slice(0, 3).arrayBuffer())
        if (head[0] !== 255 || head[1] !== 216 || head[2] !== 255) fail()
      } else {
        if ((await blob.slice(4, 8).text()) !== 'ftyp') fail()
        if (!Number.isFinite(item.duration) || item.duration <= 0) fail()
        row.duration = item.duration
      }
      offset += size
      row[k] = blob
    }
    project.items.push(row)
  }
  if (offset !== file.size || !project.items.some((x) => !x.movie)) fail()
  return project
}
