'use strict'
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>'
const pad = (n) => String(n).padStart(2, '0')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const fine = matchMedia('(hover: hover) and (pointer:fine)')
const {
  series,
  opening,
  films,
  loops,
  dimensions,
  records,
  assets,
  cover,
  headline,
  brand,
  introText,
  author,
} = project
const thumb = (id) => assets[id].small
const large = (id) => assets[id].large
const clip = (id) => assets[id].movie
const pano = (id) => assets[id]?.pano
const hero = document.querySelector('#intro')
const dawn = document.querySelector('#dawn')
document.documentElement.style.setProperty('--lime', project.accent)
const smallScreen = matchMedia(
  '(max-width: 767px), (max-width: 1024px) and (orientation: portrait), (pointer: coarse) and (max-height: 550px) and (max-width: 1100px)',
)
function placeOpening() {
  const device = smallScreen.matches ? 'mobile' : 'desktop'
  const place = (id, el) => {
    const { x, y, zoom } = framingFor(assets[id], device, project.focus)
    el.style.objectPosition = x + '% ' + y + '%'
    el.style.transformOrigin = el.style.objectPosition
    el.style.scale = String(zoom)
  }
  for (const img of hero.querySelectorAll('.skyline')) place(cover, img)
  place(project[smallScreen.matches ? 'portrait' : 'wide'], dawn)
}
smallScreen.addEventListener('change', placeOpening)
placeOpening()
if (location.protocol === 'about:') {
  // Only the embedded, local editing surface receives interactive crop updates.
  addEventListener('lightmark-framing', ({ detail: { id, device, position } }) => {
    if (!Object.hasOwn(assets, id) || !['desktop', 'mobile'].includes(device)) return
    assets[id].framing ??= {}
    assets[id].framing[device] = position
    placeOpening()
  })
}

for (const id of opening.slice(0, 3)) {
  const im = new Image()
  im.alt = ''
  im.src = thumb(id)
  $('.prints').append(im)
}
for (const [screen, key] of [
  ['desktop', 'wide'],
  ['phone', 'portrait'],
]) {
  const id = project[key]
  if (!id || !clip(id)) continue
  dawn.dataset[screen + 'Src'] = clip(id)
  dawn.dataset[screen + 'Poster'] = large(id)
  dawn.dataset[screen + 'Title'] = assets[id].title
  if (key === 'wide') $('.intro-tools strong').textContent = assets[id].title
}
if (!project.wide && !project.portrait) {
  $('#to-dawn').hidden = true
  $('.intro-tools').hidden = true
}
function fitTitle() {
  const title = $('.monument')
  title.style.fontSize = '100px'
  const ratio = title.clientWidth / Math.max(title.firstElementChild.scrollWidth, 1)
  title.style.fontSize = Math.min(innerHeight * 0.205, ratio * 98) + 'px'
}
fitTitle()
addEventListener('resize', fitTitle)
const items = series.flatMap((s) =>
  s.works.map(([id, name, alt, other]) => ({
    id,
    name,
    alt,
    other,
    s,
    ratio: dimensions[id][0] / dimensions[id][1],
    type: loops[id] ? 'loop' : films[id] ? 'film' : 'photo',
  })),
)
const byId = new Map(items.map((it) => [it.id, it]))
const all = [...opening.map((id) => byId.get(id)), ...items.filter((it) => !opening.includes(it.id))]
const filmSize = project.filmSize
const definition = (id) => (Math.max(...filmSize[id]) >= 3840 ? '4K' : Math.min(...filmSize[id]) + 'p')
const motionOrder = opening.filter((id) => clip(id))
for (const el of $$('[data-genre],[data-mode],#kind option')) {
  const k = el.dataset.mode || el.dataset.genre || el.value
  if (k && k !== 'all' && !items.some((it) => it.type === k)) el.remove()
}
if (!motionOrder.length) {
  $('#motion').hidden = true
  $('#nav a[href="#motion"]').remove()
}
if (!Object.values(records).some((v) => v.year)) $('#year').hidden = true
const motion = [
  ...motionOrder.map((id) => byId.get(id)),
  ...items.filter((it) => it.type !== 'photo' && !motionOrder.includes(it.id)),
]
const mast = $('#mast'),
  home = $('#home'),
  lib = $('#library'),
  gallery = $('#gallery')
const info = $('#info'),
  viewer = $('#viewer'),
  stage = $('.stage')
function label(btn, name, glyph) {
  btn.setAttribute('aria-label', name)
  btn.title = name
  btn.innerHTML = icon(glyph)
}
function swipe(surface, onstep) {
  let origin = null
  surface.addEventListener(
    'touchstart',
    (e) => {
      origin = e.touches.length === 1 ? [e.touches[0].clientX, e.touches[0].clientY] : null
    },
    { passive: true },
  )
  surface.addEventListener(
    'touchend',
    (e) => {
      if (!origin || e.touches.length || window.visualViewport?.scale > 1.1) return
      const finger = e.changedTouches[0],
        dx = finger.clientX - origin[0],
        dy = finger.clientY - origin[1]
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) onstep(dx < 0 ? 1 : -1)
      origin = null
    },
    { passive: true },
  )
}
const screenButton = $('#screen')
function syncScreen() {
  const active = document.fullscreenElement || document.webkitFullscreenElement
  label(screenButton, active ? '退出全屏' : '全屏浏览', active ? 'shrink' : 'expand')
}
screenButton.onclick = async () => {
  menu(false)
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document)
    else {
      const root = document.documentElement
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root)
    }
  } catch {
    if (activeArea === 'intro') $('.cover-focus').click()
    else if (onDeck) openActive()
    else if (inTheater) $('.playing button').click()
    else if (activeOrbit && photos.length)
      photos
        .reduce((a, b) => (Number(a.tile.style.zIndex) > Number(b.tile.style.zIndex) ? a : b))
        .tile.click()
    else if (shown.length) openWork(shown, shown[0])
  }
}
document.addEventListener('fullscreenchange', syncScreen)
document.addEventListener('webkitfullscreenchange', syncScreen)
if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled) {
  screenButton.hidden = true
  $('.top-tools').classList.add('no-screen')
}
function menu(open) {
  mast.classList.toggle('open', open)
  $('#menu-toggle').setAttribute('aria-expanded', open)
  label($('#menu-toggle'), open ? '收起菜单' : '展开菜单', open ? 'close' : 'menu')
}
$('#menu-toggle').onclick = () => menu(!mast.classList.contains('open'))
document.addEventListener(
  'click',
  (e) => {
    if (mast.classList.contains('open') && !mast.contains(e.target)) {
      menu(false)
      e.preventDefault()
      e.stopPropagation()
    }
  },
  true,
)
$('[data-info]').onclick = () => {
  menu(false)
  info.showModal()
  syncMedia()
}
$('#info .icon').onclick = () => info.close()
info.addEventListener('click', (e) => {
  if (e.target !== info) return
  const r = info.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) info.close()
})
info.onclose = syncMedia
function duration(seconds) {
  const n = Math.round(seconds)
  return pad(Math.floor(n / 60)) + ':' + pad(n % 60)
}
let previewVideo
function stopPreview() {
  const v = previewVideo
  if (!v) return
  previewVideo = null
  v.pause()
  v.removeAttribute('src')
  v.load()
  v.remove()
}
function preview(it, art) {
  if (
    navigator.connection?.saveData ||
    reduced.matches ||
    !fine.matches ||
    viewer.open ||
    info.open ||
    !art.isConnected
  )
    return
  stopPreview()
  const v = (previewVideo = document.createElement('video'))
  v.muted = true
  v.playsInline = true
  v.loop = true
  v.src = clip(it.id)
  v.setAttribute('aria-hidden', 'true')
  v.onplaying = () => v.classList.add('playing')
  art.append(v)
  v.play().catch(() => {
    if (v === previewVideo) stopPreview()
  })
}
function tile(it, wide = false) {
  const b = document.createElement('button')
  b.className = 'tile' + (it.ratio < 1 ? ' tall' : '')
  b.style.setProperty('--ratio', it.ratio)
  b.setAttribute(
    'aria-label',
    (it.type === 'loop' ? '播放动态照片 ' : it.type === 'film' ? '播放短片 ' : '查看照片 ') + it.name,
  )
  const badge = pano(it.id)
    ? '<span class="badge">360°</span>'
    : it.type === 'photo'
      ? ''
      : '<span class="badge">' +
        (it.type === 'loop' ? icon('live') + '动态' : icon('play') + duration(films[it.id])) +
        '</span>'
  b.innerHTML =
    '<span class="art"><img loading="lazy" decoding="async">' +
    badge +
    '</span><span class="caption"><span></span><small></small></span>'
  const img = b.querySelector('img')
  img.src = thumb(it.id)
  img.alt = it.alt
  if (!compact && it.type === 'photo' && !pano(it.id) && !navigator.connection?.saveData) {
    if (dimensions[it.id][0] > 900)
      img.srcset =
        thumb(it.id) +
        ' ' +
        assets[it.id].thumbWidth +
        'w, ' +
        large(it.id) +
        ' ' +
        dimensions[it.id][0] +
        'w'
    img.sizes = '(max-width:740px) 90vw, ' + (wide ? '78vw' : it.ratio < 1 ? '28vw' : '44vw')
  }
  b.querySelector('.caption span').textContent = it.name
  b.querySelector('small').textContent = it.s.zh
  b.onclick = () => openWork(shown, it)
  if (it.type !== 'photo') {
    let t
    b.onpointerenter = () => {
      if (fine.matches) t = setTimeout(() => preview(it, b.querySelector('.art')), 250)
    }
    b.onpointerleave = () => {
      clearTimeout(t)
      if (b.contains(previewVideo)) stopPreview()
    }
  }
  return b
}

const deck = $('#deck'),
  strip = $('#strip'),
  monitor = $('#monitor video'),
  sphere = $('#sphere'),
  cosmos = $('#cosmos')
const featured = project.picks.map((id) => byId.get(id))
let shown = all,
  compact = false,
  slate = featured,
  genre = 'all',
  slot = 0,
  aim = 0,
  slideRAF = 0,
  sliding = false,
  cycle = false,
  timeout
const wrap = (x, n) => ((x % n) + n) % n
const clamp = (x, low, high) => Math.min(high, Math.max(low, x))
const diff = (i, x, n) => wrap(i - x + n / 2, n) - n / 2
const titleKind = { photo: '摄影', loop: '动态', film: '短片' }
const cards = [],
  scrubs = []
let width = 0,
  height = 0,
  front = -1
function setGenre(g) {
  deckReady = true
  clearTimeout(timeout)
  stopPreview()
  cycle = false
  genre = g
  slate = g === 'all' ? featured : all.filter((it) => it.type === g)
  if (!slate.length) slate = featured
  $('.transport').hidden = slate.length === 1
  $$('.genres button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.genre === g))
  slot = aim = 0
  front = -1
  cards.length = scrubs.length = 0
  deck.replaceChildren()
  strip.replaceChildren()
  slate.forEach((it, i) => {
    const button = document.createElement('button'),
      img = new Image()
    button.className = 'frame'
    img.draggable = false
    img.alt = it.alt
    img.loading = 'lazy'
    img.decoding = 'async'
    button.setAttribute('aria-label', it.name + ' · ' + titleKind[it.type])
    const reflection = document.createElement('span')
    button.append(img, reflection)
    cards.push(button)
    deck.append(button)
    button.onclick = () => {
      if (i === front) openActive()
      else jump(i)
    }
    const b = document.createElement('button')
    b.setAttribute('aria-label', '切换到' + it.name)
    const small = new Image()
    small.loading = 'lazy'
    small.fetchPriority = 'low'
    small.src = thumb(it.id)
    small.alt = ''
    b.append(small)
    b.onclick = () => jump(i)
    strip.append(b)
    scrubs.push(b)
  })
  layoutDeck()
  label($('#auto'), '自动播放', 'play')
  syncMedia()
}
function layoutDeck() {
  if (!cards.length) return
  width = deck.offsetWidth
  height = deck.offsetHeight
  const mobile = width <= 780
  const limit = Math.min(width * (mobile ? 0.883 : width < height * 1.85 ? 0.7 : 0.565), height * 1.95)
  cards.forEach((c, i) => {
    const it = slate[i]
    const w = Math.min(limit, height * it.ratio)
    c.style.width = w + 'px'
    c.style.height = w / it.ratio + 'px'
  })
  paint()
}
function paint() {
  const n = slate.length,
    i = wrap(Math.round(slot), n),
    mobile = width <= 780
  const sceneWidth = mobile ? width : Math.min(width, height * 4.1)
  const x1 = mobile ? 0.55 : width < height * 1.85 ? 0.47 : 0.39,
    x2 = mobile ? 0.9 : width < height * 1.85 ? 0.84 : 0.65
  cards.forEach((c, k) => {
    const delta = diff(k, slot, n),
      d = Math.abs(delta),
      sgn = Math.sign(delta)
    if (d < 2.62 && !c.firstElementChild.hasAttribute('src')) {
      const url = thumb(slate[k].id)
      c.firstElementChild.src = url
      c.children[1].style.backgroundImage = 'url(' + url + ')'
    }
    const z = clamp(1 - d, 0, 1),
      f = clamp(d - 1, 0, 1)
    const x = (x1 * (1 - z) + (x2 - x1) * f + 0.1 * Math.max(0, d - 2)) * sceneWidth * sgn
    const scale = 1 - 0.22 * (1 - z) - 0.19 * f - 0.07 * Math.max(0, d - 2)
    const tilt = -(11 * (1 - z) + 7 * f) * sgn
    c.style.transform =
      'translate(-50%,-50%) translateX(' +
      x +
      'px) perspective(' +
      Math.max(600, sceneWidth * 0.87) +
      'px) rotateY(' +
      tilt +
      'deg) scale(' +
      scale +
      ')'
    c.style.zIndex = String(100 - Math.round(d * 20))
    c.style.opacity = clamp(1 - 0.6 * Math.min(d, 1) - 0.35 * Math.max(0, d - 1), 0, 1)
    c.style.visibility = d >= 2.57 ? 'hidden' : 'visible'
    c.tabIndex = i === k ? 0 : -1
  })
  if (front !== i) {
    front = i
    const it = slate[i]
    stopPreview()
    cards.forEach((c, k) => {
      c.setAttribute('aria-current', i === k)
      scrubs[k].setAttribute('aria-pressed', i === k)
    })
    $('#order').textContent = pad(i + 1) + ' / ' + pad(n)
    $('.details small').textContent = it.s.zh + ' · ' + (pano(it.id) ? '360°' : titleKind[it.type])
    $('.details b').textContent = it.name
    requestAnimationFrame(() => {
      const active = scrubs[front]
      if (active)
        strip.scrollTo({
          left: active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2,
          behavior: reduced.matches ? 'instant' : 'smooth',
        })
    })
    if (it.type === 'photo' && !pano(it.id) && innerWidth >= 980 && !navigator.connection?.saveData)
      setTimeout(() => {
        if (onDeck && slate[front] === it) cards[front].firstElementChild.src = large(it.id)
      }, 520)
    if (it.type === 'photo') cards[i].firstElementChild.sizes = cards[i].style.width
    const lights = $('.light'),
      old = lights.querySelector('img'),
      glow = new Image()
    glow.alt = ''
    glow.src = thumb(it.id)
    glow.style.opacity = 0
    lights.append(glow)
    if (old) old.remove()
    requestAnimationFrame(() => (glow.style.opacity = '.34'))
    $('#current').setAttribute('aria-label', '查看' + it.name)
  }
}
function frame() {
  slideRAF = 0
  if (sliding) return
  slot += (aim - slot) * 0.165
  if (Math.abs(aim - slot) < 0.001 || reduced.matches) slot = aim
  paint()
  if (slot !== aim) slideRAF = requestAnimationFrame(frame)
  else syncMedia()
}
function slide(x, manual = true) {
  ensureDeck()
  if (manual) cycle = false
  aim = Math.round(x)
  if (!slideRAF) slideRAF = requestAnimationFrame(frame)
  syncMedia()
}
function jump(i) {
  slide(aim + diff(i, aim, slate.length))
}
function openActive() {
  ensureDeck()
  openWork(slate, slate[front])
}
$('#current').onclick = openActive
$('#prev').onclick = () => slide(aim - 1)
$('#next').onclick = () => slide(aim + 1)
$('#auto').onclick = () => {
  cycle = !cycle
  syncMedia()
}
$$('.genres button').forEach((b) => (b.onclick = () => setGenre(b.dataset.genre)))

function dragArea(el, begin, move, end) {
  let p = null,
    stop = false
  el.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return
    p = { x: e.clientX, y: e.clientY, last: e.clientX, t: performance.now(), speed: 0, drag: false }
    stop = false
  })
  el.addEventListener('pointermove', (e) => {
    if (!p || !e.isPrimary) return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    if (!p.drag && (Math.abs(dx) > 6 || Math.abs(dy) > 7)) {
      if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx)) {
        p = null
        return
      }
      el.setPointerCapture(e.pointerId)
      p.drag = true
      el.classList.add('grab')
      begin()
    }
    if (p.drag) {
      const now = performance.now()
      p.speed = 0.6 * p.speed + (0.4 * (e.clientX - p.last)) / Math.max(now - p.t, 8)
      p.last = e.clientX
      p.t = now
      move(dx, dy)
    }
  })
  function finish(e) {
    if (!p) return
    if (p.drag) {
      stop = true
      el.classList.remove('grab')
      end(performance.now() - p.t > 100 ? 0 : p.speed, e.clientX - p.x)
    }
    p = null
  }
  el.addEventListener('pointerup', finish)
  el.addEventListener('pointercancel', finish)
  el.addEventListener(
    'click',
    (e) => {
      if (stop && e.detail) {
        stop = false
        e.preventDefault()
        e.stopPropagation()
      }
    },
    true,
  )
  el.ondragstart = (e) => e.preventDefault()
}
let startSlot, dragUnit
dragArea(
  deck,
  () => {
    sliding = true
    startSlot = slot
    cycle = false
    stopPreview()
    dragUnit = width * (width < 780 ? 0.59 : 0.245)
  },
  (dx) => {
    slot = startSlot - dx / dragUnit
    paint()
  },
  (v, dx) => {
    sliding = false
    const offset = -(dx + v * 85) / dragUnit
    const change = Math.abs(offset) > 0.18 ? Math.sign(offset) * Math.max(1, Math.round(Math.abs(offset))) : 0
    slide(Math.round(startSlot) + change)
  },
)
let wheelAt = 0
deck.addEventListener(
  'wheel',
  (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 3) {
      e.preventDefault()
      if (performance.now() - wheelAt > 420) {
        slide(aim + Math.sign(e.deltaX))
        wheelAt = performance.now()
      }
    }
  },
  { passive: false },
)

let radius = 200,
  angle = 0.08,
  tilt = 0.07,
  velocity = 0,
  spin = !reduced.matches,
  orbitFrame = 0,
  lastTick = 0,
  turning = false
let startAngle,
  startTilt,
  hoverOrbit = false,
  activeOrbit = false,
  photos = []
const pi = Math.PI
function initSphere() {
  if (photos.length) return
  const atlas = all.filter((it) => it.type === 'photo' && assets[it.id].orbit)
  if (!atlas.length) atlas.push(byId.get(cover))
  let bands = [
    [0, 10],
    [-24, 9],
    [24, 9],
    [-48, 6],
    [48, 6],
    [-72, 2],
    [72, 1],
  ]
  if (atlas.length <= 10) bands = [[0, atlas.length]]
  if (atlas.length > 10) {
    const rows = Math.max(3, Math.round(Math.sqrt(atlas.length) * 1.08)) | 1,
      lists = Array.from({ length: rows }, (_, i) => ((i - (rows - 1) / 2) * 165) / (rows - 1))
    const totals = lists.map((lat) => Math.cos((lat * pi) / 180)),
      sum = totals.reduce((v, a) => v + a, 0)
    bands = lists
      .map((lat, i) => [lat, Math.max(2, Math.round((totals[i] * atlas.length) / sum))])
      .sort((x, y) => Math.abs(x[0]) - Math.abs(y[0]))
    let adjust = atlas.length - bands.reduce((v, b) => v + b[1], 0)
    for (let i = 0; adjust !== 0; i = (i + 1) % (rows - 2)) {
      bands[i][1] += Math.sign(adjust)
      adjust -= Math.sign(adjust)
    }
  }
  let idx = 0
  for (const [lat, count] of bands) {
    for (let j = 0; j < count; j++) {
      const it = atlas[idx++]
      if (!it) break
      const tile = document.createElement('button')
      tile.className = 'satellite'
      tile.setAttribute('aria-label', it.name)
      tile.tabIndex = -1
      const img = new Image()
      img.loading = 'lazy'
      img.decoding = 'async'
      img.fetchPriority = 'low'
      img.src = thumb(it.id)
      img.alt = it.alt
      tile.append(img)
      tile.onclick = () => openWork(atlas, it)
      sphere.append(tile)
      photos.push({
        it,
        tile,
        latitude: (lat * pi) / 180,
        longitude: ((j + (lat ? 0.48 : 0)) * 2 * pi) / count,
      })
    }
  }
  resizeSphere()
}
function resizeSphere() {
  if (!photos.length || !cosmos.clientWidth) return
  radius = Math.min(cosmos.clientWidth * (innerWidth <= 780 ? 0.375 : 0.301), cosmos.clientHeight * 0.412)
  cosmos.style.setProperty('--d', radius * 2 + 'px')
  for (const { tile, it, latitude } of photos) {
    const h =
      radius *
      Math.min(1, Math.sqrt(43 / photos.length)) *
      Math.min(0.357, 0.55 / it.ratio) *
      (Math.abs(latitude) > 1 ? 0.8 : 1)
    tile.style.width = h * it.ratio + 'px'
    tile.style.height = h + 'px'
  }
  paintSphere()
}
function paintSphere() {
  let closest = 0,
    best = -10
  const ct = Math.cos(tilt),
    st = Math.sin(tilt)
  photos.forEach(({ tile, latitude: a, longitude: b }, i) => {
    const lon = b + angle,
      z = ct * Math.cos(a) * Math.cos(lon) - st * Math.sin(a)
    if (z > best) {
      best = z
      closest = i
    }
    tile.style.transform =
      'translate(-50%,-50%) rotateX(' +
      tilt +
      'rad) rotateY(' +
      lon +
      'rad) rotateX(' +
      a +
      'rad) translateZ(' +
      radius +
      'px)'
    tile.style.opacity = z <= 0 ? 0.105 : clamp(0.105 + z * 1.65, 0.105, 1)
    tile.style.pointerEvents = z > 0.29 ? 'auto' : 'none'
    tile.style.zIndex = String(Math.round(110 + 100 * z))
  })
  const caption = $('#orbit-caption'),
    name = photos[closest]?.it.name || ''
  if (caption.textContent !== name) caption.textContent = name
}
function orbitTick(t) {
  orbitFrame = 0
  if (!activeOrbit || document.hidden || viewer.open || info.open || turning) return
  if (t - lastTick < 30 && Math.abs(velocity) <= 0.00002) {
    orbitFrame = requestAnimationFrame(orbitTick)
    return
  }
  const step = Math.min(t - lastTick, 44)
  lastTick = t
  if (Math.abs(velocity) > 0.00002) {
    angle += velocity * step
    velocity *= 0.944 ** (step / 16.67)
  } else if (spin && !hoverOrbit) angle += 0.000095 * step
  else return
  paintSphere()
  orbitFrame = requestAnimationFrame(orbitTick)
}
function orbitStart() {
  if (activeOrbit && !orbitFrame) orbitFrame = requestAnimationFrame(orbitTick)
  label($('#spin'), spin ? '暂停旋转' : '开始旋转', spin ? 'pause' : 'play')
}
$('#spin').onclick = () => {
  spin = !spin
  velocity = 0
  orbitStart()
}
dragArea(
  cosmos,
  () => {
    turning = true
    startAngle = angle
    startTilt = tilt
    velocity = 0
  },
  (x, y) => {
    angle = startAngle + (x / radius) * 0.84
    tilt = clamp(startTilt - (y / radius) * 0.66, -1.28, 1.28)
    paintSphere()
  },
  (v) => {
    velocity = reduced.matches ? 0 : clamp(v * 0.0028, -0.007, 0.007)
    turning = false
    orbitStart()
  },
)
sphere.addEventListener('pointerover', (e) => {
  if (fine.matches) hoverOrbit = true
})
sphere.addEventListener('pointerout', () => {
  hoverOrbit = false
  orbitStart()
})

let queue = [],
  cursor = 0,
  alternate = false
function immersive(on) {
  viewer.classList.toggle('quiet', on)
  $('#quiet').setAttribute('aria-pressed', on)
  $('#return-ui').hidden = !on
  if (on) {
    toggleFacts(false)
    if (stage.classList.contains('zoomed')) zoom()
    $('#return-ui').focus({ preventScroll: true })
  }
}
$('#quiet').onclick = () => immersive(true)
$('#return-ui').onclick = () => immersive(false)
swipe($('#return-ui'), (d) => {
  if (queue.length > 1) step(d)
})
function openWork(list, it) {
  stopPreview()
  queue = list
  cursor = list.indexOf(it)
  viewer.showModal()
  syncMedia()
  present()
}
function step(d) {
  cursor = (cursor + d + queue.length) % queue.length
  present()
}
let closePano = null
function cleanStage() {
  if (closePano) {
    closePano()
    closePano = null
  }
  viewer.classList.remove('panoramic')
  const v = stage.querySelector('video')
  if (v) {
    v.pause()
    v.removeAttribute('src')
    v.load()
  }
  stage.replaceChildren()
  stage.classList.remove('zoomed')
  label($('#zoom-toggle'), '放大照片', 'zoom')
}
function zoom(e) {
  const img = stage.querySelector('img')
  if (!img) return
  const active = stage.classList.toggle('zoomed')
  label($('#zoom-toggle'), active ? '缩小照片' : '放大照片', active ? 'unzoom' : 'zoom')
  if (!active) return
  const sw = stage.clientWidth,
    sh = stage.clientHeight,
    ratio = queue[cursor].ratio
  const aspect = img.naturalWidth ? img.naturalWidth / img.naturalHeight : ratio
  const w = Math.min(sw, sh * aspect),
    h = w / aspect
  const r = stage.getBoundingClientRect(),
    x = e ? e.clientX - r.left : sw / 2,
    y = e ? e.clientY - r.top : sh / 2
  const factor = Math.max(2.25, sw / w, sh / h)
  stage.style.setProperty('--zoom-w', Math.ceil(w * factor) + 'px')
  stage.scrollLeft = (x - (sw - w) / 2) * factor - x
  stage.scrollTop = (y - (sh - h) / 2) * factor - y
}
function present(switched = false) {
  cleanStage()
  const it = queue[cursor],
    photo = it.type === 'photo'
  $('#quiet').hidden = !photo || pano(it.id)
  if ($('#quiet').hidden) immersive(false)
  if (!switched) alternate = it.other && it.other.portrait && innerWidth < innerHeight
  const id = alternate ? it.other : it.id
  $('.position').textContent = pad(cursor + 1) + '   /   ' + pad(queue.length)
  detailsFor(it, id)
  $('#zoom-toggle').hidden = !photo
  $('.back').hidden = $('.forward').hidden = queue.length < 2
  const credit = $('.credit')
  credit.replaceChildren()
  const title = document.createElement('span')
  title.textContent = it.name + (filmSize[it.id] ? '  ·  ' + definition(it.id) : '')
  const group = document.createElement('small')
  group.textContent = it.s.zh
  credit.append(group, title)
  if (pano(id)) {
    viewer.classList.add('panoramic')
    $('#zoom-toggle').hidden = true
    $('.position').textContent = it.s.zh + '  /  360°'
    closePano = mountain(stage, large(id), it.alt)
    return
  }
  if (photo) {
    const img = new Image()
    img.alt = it.alt
    img.fetchPriority = 'high'
    img.src = large(id)
    img.draggable = false
    img.style.backgroundImage = 'url("' + thumb(id) + '")'
    img.onload = () => {
      img.style.backgroundImage = 'none'
    }
    stage.append(img)
    img.onerror = () => {
      if (!img.isConnected) return
      img.onerror = null
      img.src = thumb(id)
      const retry = document.createElement('button')
      retry.textContent = '重新加载高清图'
      retry.onclick = () => present(true)
      credit.append(retry)
    }
    if (it.other) {
      const toggle = document.createElement('button')
      toggle.textContent = alternate ? '原构图' : it.other && it.other.portrait ? '看竖幅' : '看宽幅'
      toggle.onclick = () => {
        alternate = !alternate
        present(true)
      }
      credit.append(toggle)
    }
    let start
    img.onpointerdown = (e) => {
      start = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop }
      if (e.pointerType === 'mouse') img.setPointerCapture(e.pointerId)
    }
    img.onpointermove = (e) => {
      if (!start || !e.buttons || e.pointerType !== 'mouse' || !stage.classList.contains('zoomed')) return
      stage.scrollLeft = start.l + start.x - e.clientX
      stage.scrollTop = start.t + start.y - e.clientY
    }
    img.onclick = (e) => {
      if (!start || Math.hypot(start.x - e.clientX, start.y - e.clientY) < 8) zoom(e)
    }
  } else {
    const v = document.createElement('video')
    v.setAttribute('webkit-playsinline', '')
    v.controls = true
    v.loop = it.type === 'loop'
    v.muted = true
    v.playsInline = true
    v.setAttribute('aria-label', it.alt)
    v.poster = large(id)
    v.src = clip(id)
    stage.append(v)
    v.play().catch(() => {})
    if (v.loop) {
      const note = document.createElement('small')
      note.textContent = '循环播放'
      credit.append(note)
    }
  }
}
$('#zoom-toggle').onclick = () => zoom()
viewer.onclose = () => {
  immersive(false)
  cleanStage()
  syncMedia()
}
$('#close-view').onclick = () => viewer.close()
$('.back').onclick = () => step(-1)
$('.forward').onclick = () => step(1)
swipe(stage, (d) => {
  if (!closePano && !stage.classList.contains('zoomed') && !stage.querySelector('video')) step(d)
})

const intro = $('#intro'),
  keyPhoto = byId.get(cover)
$('#edition').textContent = series.length + ' 组 · ' + all.length + ' 件'
$('#open-mountain').onclick = () => openWork([keyPhoto], keyPhoto)
$('.cover-focus').onclick = () =>
  openWork(
    items.filter((it) => it.s === keyPhoto.s),
    keyPhoto,
  )
const facets = [$('#shape'), $('#kind'), $('#year')],
  phrase = $('#query')
const dateOf = (it) => records[it.id]?.year || '?'
for (const year of [...new Set(all.map(dateOf))]
  .sort()
  .reverse()
  .filter((y) => y !== '?')
  .concat('?')) {
  facets[2].add(new Option(year === '?' ? '年份未知' : year, year))
}
const clean = (value) => value.toLowerCase().replace(/[\s·]/g, '')
const keyword = (it) =>
  clean(
    [
      it.name,
      it.s.zh,
      it.s.en,
      it.alt,
      records[it.id]?.area || '',
      pano(it.id) ? '全景 360° 环景' : '',
      records[it.id]?.camera || '',
      dateOf(it),
      titleKind[it.type],
      it.type === 'photo' ? '照片' : '视频',
      it.ratio > 1 ? '横幅' : '竖幅',
    ].join(' '),
  )
function resetQuery() {
  for (const el of [...facets, phrase]) el.value = ''
}
function refreshGrid() {
  const [format, medium, year] = facets.map((el) => el.value),
    term = clean(phrase.value)
  const source = filter === 'all' ? all : items.filter((it) => it.s.id === filter)
  shown = source.filter(
    (it) =>
      (!format || (format === 'wide' ? it.ratio >= 1 : it.ratio < 1)) &&
      (!medium || (medium === 'new' ? /^[wrfbntu]/.test(it.id) : it.type === medium)) &&
      (!year || dateOf(it) === year) &&
      (!term || keyword(it).includes(term)),
  )
  facets.forEach((el) => el.classList.toggle('active', !!el.value))
  $('#total').textContent = shown.length + ' 件'
  $('#reset').hidden = !(term || format || medium || year)
  $('.no-results').hidden = !!shown.length
  arrange()
}
phrase.oninput = refreshGrid
facets.forEach((el) => (el.onchange = refreshGrid))
$('#reset').onclick = () => {
  resetQuery()
  refreshGrid()
}
function findWork() {
  menu(false)
  resetQuery()
  changeAddress('#works')
  if (layout !== 'works' || filter !== 'all') setLibrary('works')
  else refreshGrid()
  lib.scrollIntoView({ block: 'start', behavior: 'instant' })
  phrase.focus({ preventScroll: true })
  syncNav()
}
$('.no-results button').onclick = findWork
$('#search').onclick = findWork
const record = $('#record'),
  facts = $('#facts')
function toggleFacts(open) {
  record.hidden = !open
  facts.setAttribute('aria-expanded', open)
}
function detailsFor(it, id) {
  toggleFacts(false)
  record.replaceChildren()
  const title = document.createElement('h3'),
    copy = document.createElement('p'),
    table = document.createElement('dl')
  title.textContent = it.name
  copy.textContent = it.alt
  record.append(title, copy, table)
  const data = records[id] || records[it.id] || {}
  const dim = dimensions[id] || dimensions[it.id]
  const time = films[it.id] || loops[it.id]
  for (const [k, v] of [
    ['系列', it.s.zh],
    ['拍摄地', data.area],
    [
      '类型',
      pano(it.id)
        ? '360° 全景'
        : it.type === 'photo'
          ? dim[0] > dim[1]
            ? '横幅照片'
            : '竖幅照片'
          : titleKind[it.type],
    ],
    ['分辨率', (filmSize[it.id] || dim).join(' × ')],
    ['时长', time ? duration(time) : null],
    [data.filename ? '文件名年份' : '拍摄年份', data.year],
    ['相机', data.camera],
    ['焦距', data.focal],
    ['光圈', data.aperture],
    ['快门', data.shutter],
    ['感光度', data.iso],
  ]) {
    if (!v) continue
    const dt = document.createElement('dt'),
      dd = document.createElement('dd')
    dt.textContent = k
    dd.textContent = v
    table.append(dt, dd)
  }
}
facts.onclick = () => toggleFacts(record.hidden)
viewer.addEventListener('pointerdown', (e) => {
  if (!record.hidden && !record.contains(e.target) && !facts.contains(e.target)) toggleFacts(false)
})
viewer.addEventListener('cancel', (e) => {
  if (viewer.classList.contains('quiet')) {
    e.preventDefault()
    immersive(false)
    return
  }
  if (!record.hidden) {
    e.preventDefault()
    toggleFacts(false)
  }
})
let coverFrame = 0
// Keep the video, lettering and foreground on one stage as the ridge rises.
const passage = document.createElement('div'),
  travel = document.createElement('div')
passage.className = 'passage'
travel.className = 'travel'
travel.setAttribute('aria-hidden', 'true')
intro.before(passage)
passage.append(intro, travel)
const easeRange = (n, lo, hi) => {
  const k = Math.max(0, Math.min(1, (n - lo) / (hi - lo)))
  return k * k * (3 - 2 * k)
}
const peakPhoto = intro.querySelector('.skyline:not(.ridge)')
let skyReady = peakPhoto.complete && peakPhoto.naturalWidth > 0 ? 1 : 0
let decodedAt = 0
const clearCover = () => intro.classList.add('clear')
if (skyReady) clearCover()
else peakPhoto.addEventListener('load', clearCover, { once: true })
peakPhoto.addEventListener(
  'error',
  () => {
    const fallback = large(keyPhoto.id)
    if (peakPhoto.getAttribute('src') === fallback) return
    intro.querySelectorAll('picture source').forEach((s) => s.remove())
    intro.querySelectorAll('.skyline').forEach((i) => (i.src = fallback))
  },
  { once: true },
)
if (!skyReady) {
  const begin = () => {
    clearCover()
    decodedAt = performance.now()
    if (!coverFrame) coverFrame = requestAnimationFrame(recede)
  }
  if (peakPhoto.decode)
    peakPhoto.decode().then(begin, () => {
      if (peakPhoto.naturalWidth) begin()
    })
  else peakPhoto.addEventListener('load', begin, { once: true })
}
const cache = Object.create(null)
function recede() {
  coverFrame = 0
  const h = intro.offsetHeight,
    run = travel.offsetHeight,
    y = Math.max(0, scrollY)
  if (y > run + h * 1.25) return
  const t = reduced.matches ? 0 : y / h
  const film = intro.classList.contains('cinema')
  const put = (prop, n) => {
    if (cache[prop] !== n) {
      cache[prop] = n
      intro.style.setProperty('--' + prop, n)
    }
  }
  if (!film || !run) {
    put('float', Math.min(0.21, t * 0.38) * h + 'px')
    put('recede', Math.min(t * 0.66, 0.46) * h + 'px')
    put('lift', '0px')
    put('haze', '100%')
    put('swell', '1')
    put('shade', '0')
    put('scene', '0')
    put('edge', '0')
  } else {
    if (decodedAt && skyReady < 1) {
      skyReady = easeRange(performance.now() - decodedAt, 0, 520)
      if (skyReady < 1) coverFrame = requestAnimationFrame(recede)
    }
    const p = Math.min(1, y / run) * skyReady,
      exit = Math.min(0.72, Math.max(0, (y - run) / h))
    const slide = 1 - Math.pow(1 - Math.min(1, p / 0.8), 1.52)
    const lift = (1 - slide) * 0.683 * h
    const drift = easeRange(p, 0.47, 1) * 0.106
    const depth = exit * 0.23
    put('float', depth * h + 'px')
    put('recede', (drift + exit * 0.58) * h - lift + 'px')
    put('lift', lift + 'px')
    put('swell', (1 + 0.135 * easeRange(p, 0, 0.64)).toFixed(4))
    put('shade', (0.29 * easeRange(p, 0.05, 0.67)).toFixed(4))

    put('scene', easeRange(p, 0.33, 0.87).toFixed(4))
    put('edge', easeRange(p, 0.025, 0.16).toFixed(4))
  }
  const ui = 1 - easeRange(t, 0.018, film ? 0.103 : 0.21)
  put('ui', String(ui))
  intro.classList.toggle('past-fold', ui <= 0)
  intro.classList.toggle('revealed', film && run > 0 && y >= run && skyReady === 1)
}
reduced.addEventListener?.('change', () => requestAnimationFrame(recede))
recede()

function lazySphere() {
  if (!('IntersectionObserver' in window)) {
    initSphere()
    return
  }
  const watch = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting && layout === 'orbit') {
        initSphere()
        watch.disconnect()
        orbitStart()
      }
    },
    { rootMargin: '42% 0px' },
  )
  watch.observe(lib)
}

let layout = 'orbit',
  filter = 'all',
  columnCount = 0,
  activeArea = 'intro',
  onDeck = false,
  inTheater = false,
  playSet = [],
  filmNow = null
const kinds = { all: '全部', film: '短片', loop: '动态' }
// Columns with a shared baseline. A stack uses the sum of the two inverse aspect ratios.
const wall = $('#walk'),
  printsList = $('#exhibit'),
  morePrints = $('#more-prints')
const wallList = all.filter((it) => it.type === 'photo' && assets[it.id].walk)
const narrowWall = matchMedia('(max-width:740px)')
const printNodes = [],
  printPages = []
let hung = 0
function printFor(it) {
  const button = document.createElement('button'),
    im = new Image(),
    cap = document.createElement('span'),
    title = document.createElement('strong'),
    small = document.createElement('small')
  button.className = 'print'
  button.dataset.photo = it.id
  button.setAttribute('aria-label', '查看《' + it.name + '》')
  im.width = dimensions[it.id][0]
  im.height = dimensions[it.id][1]
  im.loading = 'lazy'
  im.decoding = 'async'
  im.fetchPriority = 'low'
  im.alt = it.alt
  im.onerror = () => {
    im.onerror = null
    im.removeAttribute('srcset')
    im.src = thumb(it.id)
  }
  im.src = thumb(it.id)
  cap.className = 'print-note'
  title.textContent = it.name
  small.textContent = records[it.id]?.area || it.s.zh
  cap.append(title, small)
  button.append(im, cap)
  button.onclick = () => openWork(wallList, it)
  return button
}
function groupPrints(from, end) {
  const page = document.createDocumentFragment(),
    small = narrowWall.matches
  const rhythm = small ? [3, 2, 3, 2, 3, 2, 3] : [5, 3, 4, 3, 3]
  const scale = (k) => wallList[k].ratio
  let turn = from ? from / 6 : 0
  for (let i = from; i < end; turn++) {
    const left = end - i
    let n = Math.min(left, rhythm[turn % rhythm.length])
    if (left - n === 1) n += (small && n > 2) || (!small && n >= 4) ? -1 : 1
    if (!small && left === 4) n = 4
    let group = wallList.slice(i, i + n),
      portrait = group.findIndex((x) => x.ratio < 0.96)
    const manyTall = group.filter((x) => x.ratio < 0.96).length > 1
    if (small && manyTall && n > 2 && left !== 3) n = 2
    if (!small && manyTall && left >= 5 && n < 4) n = 4
    if (n === 5 && portrait !== 2 && portrait >= 0) n = left === 5 ? 3 : 4
    group = wallList.slice(i, i + n)
    portrait = group.findIndex((x) => x.ratio < 0.96)
    let cols = Array(n).fill(1)
    if (n === 5) cols = [2, 1, 2]
    if (n === 4 && portrait < 0) cols = [1, 2, 1]
    if (n === 4 && portrait >= 0 && !manyTall) {
      if (portrait === 0) cols = [1, 2, 1]
      else if (portrait === 1) cols = [1, 1, 2]
      else cols = [2, 1, 1]
    }
    if (n === 3 && !manyTall) {
      if (portrait === 0) cols = [1, 2]
      else if (portrait === 2) cols = [2, 1]
      else if (portrait < 0 && (small || turn % 4 === 0)) {
        cols = turn % 4 === 0 ? [2, 1] : [1, 2]
        if (group.some((it) => it.ratio > 2.2)) cols = scale(i) > 2.2 ? [1, 2] : [2, 1]
      }
    }
    const row = document.createElement('div')
    row.className = 'print-row'
    let sum = 0
    for (const count of cols) {
      const cell = document.createElement('div')
      cell.className = 'print-cell'
      const weight = count === 2 ? 1 / (1 / scale(i) + 1 / scale(i + 1)) : scale(i)
      sum += weight
      cell.style.flex = weight + ' 1 ' + (count === 2 ? '0px' : 'calc(var(--seam) * ' + weight + ')')
      for (let j = 0; j < count; j++) cell.append(printNodes[i++])
      row.append(cell)
    }
    if (sum < 1.97) row.style.maxWidth = 'min(100%, ' + (sum * 58).toFixed(2) + 'svh)'
    page.append(row)
  }
  return page
}
function hang(count) {
  const start = hung,
    end = Math.min(hung + count, wallList.length)
  while (hung < end) printNodes.push(printFor(wallList[hung++]))
  printPages.push([start, end])
  printsList.append(groupPrints(start, end))
  $('#print-count').textContent = pad(hung) + ' / ' + pad(wallList.length)
  morePrints.hidden = hung === wallList.length
  morePrints.textContent = '再看 ' + Math.min(12, wallList.length - hung) + ' 张 ↓'
}
narrowWall.addEventListener?.('change', () => {
  const cursor = document.activeElement
  const frag = document.createDocumentFragment()
  for (const [start, end] of printPages) frag.append(groupPrints(start, end))
  printsList.replaceChildren(frag)
  if (printNodes.includes(cursor)) cursor.focus({ preventScroll: true })
})
function showWall() {
  wall.hidden = layout !== 'orbit' || !wallList.length
  if (!wall.hidden && !hung)
    near(wall, '380px 0px', () => {
      if (!wall.hidden && !hung) hang(18)
    })
}
morePrints.onclick = () => {
  const start = hung
  hang(12)
  const first = printNodes[start]
  first?.focus({ preventScroll: true })
  first?.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'start' })
}
showWall()

function book() {
  const one = innerWidth <= 740
  for (let i = 0; i < shown.length; ) {
    const row = document.createElement('div')
    row.className = 'spread'
    const it = shown[i]
    let count = one ? 1 : 2
    if (!one && it.ratio < 1 && shown[i + 1]?.ratio < 1 && shown[i + 2]) count = 3
    if (!one && it.ratio >= 2) count = 1
    const group = shown.slice(i, i + count)
    row.style.gridTemplateColumns = group.map((it) => 'minmax(0,' + it.ratio + 'fr)').join(' ')
    if (group.length === 1 && !one) row.classList.add(it.ratio < 1 ? 'vertical' : 'single')
    group.forEach((x) => row.append(tile(x, group.length === 1)))
    gallery.append(row)
    i += group.length
  }
}
function viewState() {
  $('#album').classList.toggle('selected', layout === 'works' && !compact)
  $('#mosaic').setAttribute('aria-pressed', layout === 'works' && compact)
  $('#mosaic').classList.toggle('selected', layout === 'works' && compact)
}
function chooseView(dense) {
  compact = dense
  if (layout !== 'works') {
    changeAddress('#works')
    setLibrary('works')
  } else arrange()
  lib.scrollIntoView({ block: 'start', behavior: 'instant' })
}
$('#mosaic').onclick = () => chooseView(true)
$('#album').onclick = (e) => {
  if (e.metaKey || e.ctrlKey) return
  e.stopPropagation()
  e.preventDefault()
  chooseView(false)
}
function arrange() {
  stopPreview()
  gallery.replaceChildren()
  columnCount = compact ? (innerWidth > 980 ? 3 : 2) : innerWidth > 740 ? 2 : 1
  gallery.classList.toggle('book', !compact)
  viewState()
  if (!compact) {
    book()
    return
  }
  const cols = Array.from({ length: columnCount }, () => {
    const c = document.createElement('div')
    c.className = 'col'
    gallery.append(c)
    return { c, h: 0 }
  })
  for (const it of shown) {
    const col = cols.reduce((a, b) => (a.h <= b.h ? a : b))
    col.c.append(tile(it))
    col.h += 1 / it.ratio + 0.17
  }
}
function setLibrary(kind, group = 'all') {
  layout = kind
  filter = group
  const flat = kind === 'works'
  $('#planet').hidden = flat
  showWall()
  $('#plane').hidden = !flat
  $('#lib-title').textContent = flat ? '作品集' : '影像星球'
  $$('.views a').forEach((a) => a.classList.toggle('selected', a.hash === '#' + kind))
  viewState()
  if (flat) {
    const tabs = $('.filters')
    tabs.replaceChildren()
    resetQuery()
    for (const [k, title, works] of [
      ['all', '全部', all],
      ...series.map((s) => [s.id, s.zh, items.filter((it) => it.s === s)]),
    ]) {
      const a = document.createElement('a')
      a.href = '#works' + (k === 'all' ? '' : '/' + k)
      const name = document.createElement('span')
      name.textContent = title
      const count = document.createElement('sup')
      count.textContent = works.length
      a.append(name, count)
      if (k === group) {
        a.className = 'selected'
        a.setAttribute('aria-current', 'true')
      }
      tabs.append(a)
    }
    const focus = tabs.querySelector('.selected')
    if (focus) tabs.scrollLeft = focus.offsetLeft - (tabs.clientWidth - focus.offsetWidth) / 2
    refreshGrid()
  } else {
    initSphere()
    resizeSphere()
  }
  syncNav()
  syncMedia()
}
function switchFilm(it, play) {
  const playing = filmNow !== it
  filmNow = it
  if (playing) {
    monitor.pause()
    monitor.poster = large(it.id)
    monitor.src = clip(it.id)
    monitor.loop = it.type === 'loop'
    monitor.setAttribute('aria-label', it.alt)
    $('.playing h3').textContent = it.name
    $('.playing span').textContent =
      it.s.zh + ' · ' + (monitor.loop ? '循环动态' : '短片') + ' · ' + definition(it.id)
    $$('#queue button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === it.id))
  }
  if (play) monitor.play().catch(() => {})
}
function filmsFor(kind) {
  theaterReady = true
  $$('.filmfilters button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === kind))
  playSet = motion.filter((it) => kind === 'all' || it.type === kind)
  const q = $('#queue')
  q.replaceChildren()
  q.scrollTop = 0
  playSet.forEach((it) => {
    const b = document.createElement('button')
    b.dataset.id = it.id
    const img = new Image()
    img.src = thumb(it.id)
    img.alt = ''
    img.loading = 'lazy'
    const time = document.createElement('small')
    time.textContent = it.type === 'loop' ? '动态' : duration(films[it.id])
    b.append(img, it.name, time)
    b.onclick = () => switchFilm(it, true)
    q.append(b)
  })
  if (!playSet.length) return
  switchFilm(playSet[0], inTheater && !navigator.connection?.saveData && !reduced.matches)
  $$('#queue button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === filmNow.id))
}
$$('.filmfilters button').forEach((b) => (b.onclick = () => filmsFor(b.dataset.mode)))
$('.playing button').onclick = () => {
  monitor.pause()
  openWork(playSet, filmNow)
}
monitor.onended = () => {
  const k = playSet.indexOf(filmNow) + 1
  if (k < playSet.length && inTheater && !viewer.open) {
    switchFilm(playSet[k], true)
    const q = $('#queue')
    q.scrollTop += q.children[k].getBoundingClientRect().top - q.getBoundingClientRect().top
  }
}
function syncMedia() {
  clearTimeout(timeout)
  intro.dispatchEvent(new Event('scenechange'))
  const allowed = !document.hidden && !viewer.open && !info.open
  if (!allowed || !inTheater) monitor.pause()
  if (!allowed || !onDeck) stopPreview()
  if (allowed && onDeck && !sliding && slot === aim && front >= 0) {
    if (cycle) timeout = setTimeout(() => slide(aim + 1, false), 8000)
    if (
      !navigator.connection?.saveData &&
      slate[front].type !== 'photo' &&
      !reduced.matches &&
      !cards[front].querySelector('video')
    ) {
      stopPreview()
      const v = (previewVideo = document.createElement('video'))
      v.muted = true
      v.loop = true
      v.playsInline = true
      v.src = clip(slate[front].id)
      v.onplaying = () => v.classList.add('playing')
      cards[front].append(v)
      v.play().catch(() => {})
    }
  }
  label($('#auto'), cycle ? '暂停轮播' : '自动播放', cycle ? 'pause' : 'play')
  orbitStart()
}
let drawNav = 0,
  prevArea = ''
function syncNav() {
  drawNav = 0
  const top = lib.getBoundingClientRect().top,
    film = motion.length ? $('#motion').getBoundingClientRect().top : Infinity
  const area =
    film < innerHeight * 0.48
      ? 'motion'
      : top < innerHeight * 0.48
        ? layout
        : home.getBoundingClientRect().top < innerHeight * 0.48
          ? 'home'
          : 'intro'
  const mastTop = scrollY <= travel.offsetHeight + intro.offsetHeight * 0.42
  const inSight = area === 'orbit' && $('#planet').getBoundingClientRect().bottom > 0
  if (!coverFrame) recede()
  mast.classList.toggle('top', mastTop)
  mast.classList.toggle('solid', !mastTop)
  if (prevArea !== area)
    $$('#nav a').forEach((a) => {
      a.classList.toggle('selected', a.hash === '#' + area)
      if (a.hash === '#' + area) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    })
  prevArea = area
  const inSky = inSight
  if (activeOrbit !== inSky) {
    activeOrbit = inSky
    orbitStart()
  }
  if (area !== activeArea) {
    activeArea = area
    onDeck = area === 'home'
    activeOrbit = inSky
    inTheater = area === 'motion'
    if (inTheater && motion.length) ensureTheater()
    if (onDeck) ensureDeck()
    if (
      inTheater &&
      !navigator.connection?.saveData &&
      !reduced.matches &&
      !viewer.open &&
      !info.open &&
      filmNow
    )
      monitor.play().catch(() => {})
    syncMedia()
  }
}
let previewHash = ''
function changeAddress(hash) {
  if (location.protocol === 'about:') {
    previewHash = hash
    return
  }
  if (location.hash !== hash) history.pushState(null, '', hash)
}
function route(smooth = false) {
  let [area, group = 'all'] = (previewHash || location.hash).slice(1).split('/')
  menu(false)
  if (info.open) info.close()
  if (viewer.open) viewer.close()
  if (area === 'works' || area === 'orbit') {
    if (!series.some((s) => s.id === group)) group = 'all'
    if (area !== layout || filter !== group) setLibrary(area, group)
    else if (area === 'works') {
      resetQuery()
      refreshGrid()
    } else {
      initSphere()
      resizeSphere()
    }
  }
  if (area === 'motion' && motion.length) ensureTheater()
  if (area === 'home') ensureDeck()
  let target =
    area === 'motion' && motion.length
      ? $('#motion')
      : area === 'works' || area === 'orbit'
        ? lib
        : area === 'home'
          ? home
          : passage
  target.scrollIntoView({
    block: 'start',
    behavior:
      smooth && !reduced.matches && Math.abs(target.getBoundingClientRect().top) < innerHeight * 2.35
        ? 'smooth'
        : 'instant',
  })
  syncNav()
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]')
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  changeAddress(a.hash)
  route(!a.closest('.filters') && !a.closest('.views'))
})
window.addEventListener(
  'scroll',
  () => {
    if (!drawNav) drawNav = requestAnimationFrame(syncNav)
  },
  { passive: true },
)
let lastW = innerWidth
window.addEventListener('resize', () => {
  if (innerWidth === lastW && !fine.matches) {
    if (!drawNav) drawNav = requestAnimationFrame(syncNav)
    return
  }
  lastW = innerWidth
  layoutDeck()
  resizeSphere()
  if (layout === 'works' && columnCount !== (compact ? (innerWidth > 980 ? 3 : 2) : innerWidth > 740 ? 2 : 1))
    arrange()
  if (innerWidth > 780) menu(false)
  syncNav()
})
document.addEventListener('visibilitychange', syncMedia)
document.addEventListener('keydown', (e) => {
  if (e.target.matches('input,select,textarea') || $('#sharePanel')?.open) return
  if (
    viewer.open &&
    !$('#quiet').hidden &&
    e.key.toLowerCase() === 'h' &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.altKey
  ) {
    e.preventDefault()
    immersive(!viewer.classList.contains('quiet'))
    return
  }
  if (!viewer.open && !info.open && e.key === '/' && !e.metaKey && !e.ctrlKey) {
    e.preventDefault()
    findWork()
    return
  }
  if (e.key === 'Escape' && mast.classList.contains('open')) {
    menu(false)
    $('#menu-toggle').focus()
    return
  }
  if (e.altKey || e.metaKey || e.ctrlKey || info.open || e.target.tagName === 'VIDEO') return
  const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
  if (!d) return
  if (viewer.open) {
    if (!closePano && queue.length > 1) step(d)
  } else if (onDeck) slide(aim + d)
  else if (activeOrbit) {
    angle -= (d * pi) / 5
    paintSphere()
  }
})
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
window.addEventListener('popstate', () => route(false))
function ensureDeck() {
  if (!deckReady) setGenre('all')
}
function ensureTheater() {
  if (!theaterReady) filmsFor('all')
}
function near(node, offset, load) {
  if (!('IntersectionObserver' in window)) {
    load()
    return
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect()
        load()
      }
    },
    { rootMargin: offset },
  )
  observer.observe(node)
}
let deckReady = false,
  theaterReady = false
near(home, '0px 0px -1px 0px', ensureDeck)
if (motion.length) near($('#motion'), '200px 0px', ensureTheater)
route()
lazySphere()

function prepareIntro() {
  const v = $('#dawn')
  if (!v || (!project.wide && !project.portrait)) return
  const toggle = $('#watch'),
    hit = $('.cover-focus'),
    still = $('#change-scene'),
    back = $('#to-dawn'),
    bar = $('.time-line'),
    photo = hit.onclick
  const compact = smallScreen
  const vertical = matchMedia('(orientation: portrait)')
  const title = $('.intro-tools .readout strong'),
    desktopTitle = title.textContent
  let current = null,
    wanted = false,
    loading = 0,
    broken = false,
    session = 0
  const quality = document.createElement('button')
  quality.type = 'button'
  quality.id = 'definition'
  quality.hidden = true
  $('.intro-tools').append(quality)
  let manual = '',
    slow = !!(
      navigator.connection &&
      ((navigator.connection.downlink > 0 && navigator.connection.downlink < 6) ||
        /2g|3g/.test(navigator.connection.effectiveType))
    )
  let timer = 0,
    stallCount = 0
  const autoplay = () => !reduced.matches && !navigator.connection?.saveData
  const film = () => intro.classList.contains('cinema')
  const visible = () =>
    film() &&
    !intro.classList.contains('revealed') &&
    !document.hidden &&
    !info.open &&
    !viewer.open &&
    activeArea === 'intro'
  v.muted = true
  v.defaultMuted = true
  v.playsInline = true
  v.loop = true
  function display() {
    if (!film()) return
    const playing = !v.paused && !v.ended
    const action = playing ? '暂停开场' : v.ended ? '重播开场' : '播放开场'
    if (toggle.getAttribute('aria-label') !== action) label(toggle, action, playing ? 'pause' : 'play')
    const aria = intro.classList.contains('revealed') ? hit.dataset.photo : action
    if (hit.getAttribute('aria-label') !== aria) hit.setAttribute('aria-label', aria)
    bar.style.transform = 'scaleX(' + v.currentTime / (v.duration || 9) + ')'
  }
  async function reconcile() {
    if (!current || !visible() || !wanted) {
      if (!v.paused) v.pause()
      display()
      return
    }
    if (loading || !v.paused || broken) return
    const token = session
    loading = token
    if (!v.getAttribute('src')) v.src = current
    try {
      await v.play()
    } catch (e) {
      if (token === session && e.name !== 'AbortError') wanted = false
    } finally {
      if (token === session) {
        loading = 0
        display()
      }
    }
  }
  function mode(show, auto = show) {
    show = !!(show && current && !broken)
    intro.classList.toggle('cinema', show)
    intro.classList.toggle('phone-film', show && compact.matches)
    hit.setAttribute('aria-label', show ? '播放开场' : hit.dataset.photo)
    back.hidden = show || broken || !current
    $('#open-mountain').hidden = show
    $('.intro-tools').hidden = !show
    $('.reel').hidden = !show
    wanted = show && auto
    if (show && v.ended) v.currentTime = 0
    recede()
    reconcile()
  }
  function selectOpening() {
    const phone = compact.matches
    const desktop = !!v.dataset.desktopSrc && !phone
    const autoSrc = (slow && v.dataset.lite) || v.dataset.quick || v.dataset.desktopSrc
    const src = phone ? (vertical.matches ? v.dataset.phoneSrc : '') : manual || autoSrc
    quality.hidden = !desktop || !v.dataset.quick
    quality.textContent = manual ? '自动' : '4K'
    quality.setAttribute('aria-label', manual ? '恢复自动画质' : '切换至 4K 画质')
    quality.title = quality.getAttribute('aria-label')
    if ((src || '') === current) return
    intro.classList.remove('waiting')
    clearTimeout(timer)
    stallCount = 0
    v.classList.remove('visible')
    session++
    loading = 0
    broken = false
    current = src || ''
    v.pause()
    v.removeAttribute('poster')
    if (v.hasAttribute('src')) {
      v.removeAttribute('src')
      v.load()
    }
    if (current) {
      const poster = phone ? v.dataset.phonePoster : v.dataset.desktopPoster
      if (poster) {
        const img = new Image(),
          ticket = session
        img.fetchPriority = 'high'
        img.onload = () => {
          if (ticket === session && v.readyState < 2) {
            v.poster = poster
            v.classList.add('visible')
          }
        }
        img.src = poster
      }
      placeOpening()
      title.textContent = phone ? v.dataset.phoneTitle : desktopTitle
      v.setAttribute('aria-label', title.textContent + '，无声开场')
    }
    mode(!!current, autoplay())
  }
  toggle.onclick = () => {
    wanted = v.paused || v.ended
    if (v.ended) v.currentTime = 0
    reconcile()
  }
  hit.onclick = () => (film() && !intro.classList.contains('revealed') ? toggle.click() : photo())
  still.onclick = () => {
    mode(false)
    $('#open-mountain').focus({ preventScroll: true })
  }
  back.onclick = () => {
    mode(true)
    toggle.focus({ preventScroll: true })
  }
  v.onended = () => {
    if (wanted && visible()) {
      v.currentTime = 0
      reconcile()
    } else display()
  }
  v.onplay = v.onpause = display
  v.ontimeupdate = display
  const stepDown = () => {
    if (!compact.matches && !manual && v.dataset.lite && current !== v.dataset.lite && visible() && wanted) {
      slow = true
      selectOpening()
      return true
    }
    return false
  }
  quality.onclick = () => {
    manual = manual ? '' : v.dataset.desktopSrc
    selectOpening()
    wanted = true
    reconcile()
  }
  v.onwaiting = () => {
    clearTimeout(timer)
    if (manual || compact.matches || !current || current === v.dataset.lite) return
    if (v.currentTime > 0) stallCount++
    timer = setTimeout(
      () => {
        if (v.readyState < 3) stepDown()
      },
      stallCount ? 970 : 3000,
    )
  }
  v.onloadeddata = () => v.classList.add('visible')
  v.onplaying = () => {
    clearTimeout(timer)
    v.classList.add('visible')
  }
  v.onerror = () => {
    if (current && v.error) {
      if (manual) {
        manual = ''
        selectOpening()
        return
      }
      if (!stepDown()) {
        broken = true
        mode(false)
      }
    }
  }
  reduced.addEventListener?.('change', () => {
    if (reduced.matches) {
      wanted = false
      reconcile()
    }
  })
  intro.addEventListener('scenechange', reconcile)
  new MutationObserver(reconcile).observe(intro, { attributes: true, attributeFilter: ['class'] })
  for (const query of [compact, vertical]) query.addEventListener?.('change', selectOpening)
  window.addEventListener('pagehide', () => v.pause())
  window.addEventListener('pageshow', () => {
    selectOpening()
    reconcile()
  })
  selectOpening()
}
prepareIntro()
;(() => {
  const live = /^https?:$/.test(location.protocol)
  const href = live ? location.href.split('#')[0].split('?')[0] : ''
  const open = document.querySelector('#shareSite')
  open.hidden = !live
  const popup = document.createElement('dialog')
  popup.id = 'sharePanel'
  popup.setAttribute('aria-labelledby', 'shareHeading')
  popup.innerHTML =
    '<div class="qrBody"><button id="closeQR" class="icon" aria-label="关闭分享"><svg><use href="#close"/></svg></button><div class="credit">Lightmark</div><h2 id="shareHeading">作品集</h2><p>摄影作品集</p><img id="siteCode" alt="扫码打开《作品集》"><p class="scan">扫码查看作品集</p><div class="shareActions"><button id="sendSite" hidden>分享</button><button id="copySite">复制链接</button></div><div id="shareStatus" role="status"></div></div>'
  document.body.appendChild(popup)
  const qr = popup.querySelector('img')
  const copy = popup.querySelector('#copySite'),
    send = popup.querySelector('#sendSite'),
    status = popup.querySelector('#shareStatus')
  popup.querySelector('.credit').textContent = author
  popup.querySelector('h2').textContent = brand
  popup.querySelector('p').textContent = introText.slice(0, 44)
  if (live)
    try {
      const code = qrcode(0, 'M')
      code.addData(href)
      code.make()
      qr.src = code.createDataURL(9, 36)
    } catch {
      qr.hidden = true
      popup.querySelector('.scan').textContent = '使用下方按钮复制网址'
    }
  const share = { url: href, title: brand, text: author + ' / ' + brand }
  send.hidden = !navigator.share
  send.onclick = async () => {
    try {
      await navigator.share(share)
    } catch (e) {
      if (e.name !== 'AbortError') status.textContent = '请复制链接分享'
    }
  }
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(href)
      copy.textContent = '已复制'
      status.textContent = '链接已复制，可以发给朋友了'
    } catch {
      status.textContent = href
      const sel = window.getSelection()
      sel.removeAllRanges()
      sel.selectAllChildren(status)
    }
  }
  open.onclick = () => {
    menu(false)
    copy.textContent = '复制链接'
    status.textContent = ''
    popup.showModal()
    open.setAttribute('aria-expanded', 'true')
  }
  popup.querySelector('#closeQR').onclick = () => popup.close()
  popup.addEventListener('click', (e) => {
    if (e.target === popup) popup.close()
  })
  popup.onclose = () => {
    open.setAttribute('aria-expanded', 'false')
    open.focus({ preventScroll: true })
  }
  popup.addEventListener('keydown', (e) => e.stopPropagation())
  const selector = 'img:not(#siteCode),video,canvas'
  const secure = (node) => {
    if (!project.protect || !node.matches(selector)) return
    node.draggable = false
    if (node.tagName === 'VIDEO') node.setAttribute('controlslist', 'nodownload')
  }
  function protect(el) {
    if (el.nodeType !== 1) return
    secure(el)
    el.querySelectorAll(selector).forEach(secure)
  }
  if (!project.protect) return
  protect(document.body)
  new MutationObserver((list) => list.forEach((x) => x.addedNodes.forEach(protect))).observe(document.body, {
    childList: true,
    subtree: true,
  })
  for (const evt of ['contextmenu', 'dragstart'])
    document.addEventListener(
      evt,
      (e) => {
        if (
          e.target.closest(
            selector + ',.fullbleed,.scenery,.reel,.print-photo,#sphere,#deck,#stage,#monitor,.tile',
          )
        )
          e.preventDefault()
      },
      true,
    )
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 's' &&
        !e.target.closest('input,textarea,[contenteditable]')
      )
        e.preventDefault()
    },
    true,
  )
})()

// Individual, direct links to a work. Copying a link never uploads a file.
;(() => {
  const entry = () => {
    const route = /^#view\/([A-Za-z0-9_-]+)$/.exec(location.hash)
    const item = route && byId.get(route[1])
    if (item && !viewer.open) openWork(all, item)
  }
  const copy = document.createElement('button')
  copy.type = 'button'
  copy.id = 'shareFrame'
  copy.className = 'icon'
  copy.title = '分享这件作品'
  copy.setAttribute('aria-label', copy.title)
  copy.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2"/></svg>'
  const hint = document.createElement('div')
  hint.className = 'copyNotice'
  hint.role = 'status'
  hint.hidden = true
  viewer.append(hint)
  if (/^https?:$/.test(location.protocol)) $('#close-view').before(copy)
  let timer
  copy.onclick = async () => {
    const item = queue[cursor]
    const url = location.origin + location.pathname + '#view/' + encodeURIComponent(item.id)
    if (navigator.share)
      try {
        await navigator.share({ title: item.name, url })
        return
      } catch (e) {
        if (e.name === 'AbortError') return
      }
    try {
      await navigator.clipboard.writeText(url)
      hint.textContent = '作品链接已复制'
    } catch {
      hint.textContent = url
    }
    hint.hidden = false
    clearTimeout(timer)
    timer = setTimeout(() => (hint.hidden = true), 3200)
  }
  viewer.addEventListener('close', () => {
    hint.hidden = true
    if (location.hash.startsWith('#view/'))
      history.replaceState(null, '', location.pathname + location.search)
  })
  addEventListener('hashchange', entry)
  const panel = $('#sharePanel')
  if (panel) {
    const stop = () => {
      if (panel.open) {
        $('#dawn')?.pause()
        monitor.pause()
        stopPreview()
      } else syncMedia()
    }
    new MutationObserver(stop).observe(panel, { attributes: true, attributeFilter: ['open'] })
  }
  if (!reduced.matches && !navigator.connection?.saveData) {
    let previous = null
    new MutationObserver(() => {
      const photo = stage.querySelector('img')
      if (!photo || photo === previous || !viewer.open) return
      previous = photo
      if (photo.animate)
        photo.animate(
          [
            { opacity: 0.45, transform: 'scale(.994)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          { duration: 235, easing: 'ease-out' },
        )
    }).observe(stage, { childList: true })
  }
  entry()
})()
