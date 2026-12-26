// The selection is the part of the original visible inside the live viewport.
const limit = (n, min, max) => Math.max(min, Math.min(max, n))
function viewBoxFor(item, device, width, height, fallback = 50) {
  const { x, y, zoom } = framingFor(item, device, fallback)
  const ratio = width / height / (item.width / item.height)
  const w = Math.min(1, ratio) / zoom,
    h = Math.min(1, 1 / ratio) / zoom
  return { w, h, left: ((1 - w) * x) / 100, top: ((1 - h) * y) / 100, x, y, zoom }
}
let cropVideo = false,
  cropGesture = null
const clipForDevice = () => state.items[state[device === 'mobile' ? 'portrait' : 'wide']]
const cropItem = () => (cropVideo && clipForDevice()) || state.items[state.cover]
function cropPreview() {
  const item = cropItem()
  if (!item || !cardLinks[state.items.indexOf(item)]) return
  const clip = clipForDevice()
  const src = cardLinks[state.items.indexOf(item)]
  const image = $('cropPhoto')
  if (image.getAttribute('src') !== src) image.src = src
  $('cropMode').hidden = !clip
  $('cropStill').setAttribute('aria-pressed', !item.movie)
  $('cropMotion').setAttribute('aria-pressed', !!item.movie)
  $('cropLabel').textContent =
    (device === 'mobile' ? '手机' : '电脑') + (item.movie ? '开场' : '封面') + '取景'
  const box = viewBoxFor(item, device, frame.width, frame.height, state.focus)
  const ratio = item.width / item.height
  $('cropSource').style.aspectRatio = String(ratio)
  $('cropSource').style.width = 'min(100%,' + Math.round(138 * ratio) + 'px)'
  Object.assign($('selection').style, {
    width: box.w * 100 + '%',
    height: box.h * 100 + '%',
    left: box.left * 100 + '%',
    top: box.top * 100 + '%',
  })
  $('cropZoom').value = Math.round(box.zoom * 100)
  $('level').textContent = box.zoom.toFixed(2) + '×'
  const both = box.w < 0.99 && box.h < 0.99
  $('cropHint').textContent = both
    ? '拖动亮框调整构图'
    : box.w < 0.99
      ? '左右拖动亮框'
      : box.h < 0.99
        ? '上下拖动亮框'
        : '放大后可移动亮框'
}
function syncCrop(reveal = false) {
  const win = frame.contentWindow,
    doc = frame.contentDocument
  if (!doc?.querySelector('#intro')) return
  for (const item of [state.items[state.cover], clipForDevice()]) {
    if (item)
      win.dispatchEvent(
        new win.CustomEvent('lightmark-framing', {
          detail: { id: item.id, device, position: framingFor(item, device, state.focus) },
        }),
      )
  }
  if (!reveal) return
  for (const d of doc.querySelectorAll('dialog[open]')) d.close()
  win.scrollTo({ top: 0, behavior: 'instant' })
  const movie = doc.getElementById('intro').classList.contains('cinema')
  if (movie !== !!cropItem().movie) doc.getElementById(movie ? 'change-scene' : 'to-dawn')?.click()
}
function applyCrop(changes) {
  const item = cropItem()
  if (!item) return
  item.framing ??= {}
  item.framing[device] = { ...framingFor(item, device, state.focus), ...changes }
  dirty = true
  cropPreview()
  syncCrop(true)
}
function setCropTarget(video) {
  cropVideo = video
  cropPreview()
  syncCrop(true)
}
$('cropStill').onclick = () => setCropTarget(false)
$('cropMotion').onclick = () => setCropTarget(true)
$('cropZoom').oninput = (e) => applyCrop({ zoom: Number(e.target.value) / 100 })
$('cropReset').onclick = () => applyCrop({ x: 50, y: 50, zoom: 1 })
const source = $('cropSource')
const pointAt = (e) => {
  const r = source.getBoundingClientRect()
  return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]
}
function dragFrame(e) {
  if (!cropGesture || e.pointerId !== cropGesture.id) return
  const [a, b] = pointAt(e),
    { box, dx, dy } = cropGesture
  const toPercent = (coord, offset, size, prev) =>
    size > 0.9999 ? prev : limit(Math.round(((coord - offset) / (1 - size)) * 100), 0, 100)
  applyCrop({ x: toPercent(a, dx, box.w, box.x), y: toPercent(b, dy, box.h, box.y) })
}
source.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0 || busy || !cropItem()) return
  e.preventDefault()
  const box = viewBoxFor(cropItem(), device, frame.width, frame.height, state.focus)
  const [x, y] = pointAt(e),
    within = x >= box.left && x <= box.left + box.w && y >= box.top && y <= box.top + box.h
  cropGesture = {
    id: e.pointerId,
    box,
    dx: within ? x - box.left : box.w / 2,
    dy: within ? y - box.top : box.h / 2,
  }
  source.setPointerCapture(e.pointerId)
  source.classList.add('moving')
  if (!within) dragFrame(e)
  else syncCrop(true)
}
source.onpointermove = dragFrame
source.onlostpointercapture = () => {
  source.classList.remove('moving')
  cropGesture = null
}
source.onkeydown = (e) => {
  if (!e.key.startsWith('Arrow') || !cropItem()) return
  e.preventDefault()
  const step = e.shiftKey ? 10 : 2
  const { x, y } = framingFor(cropItem(), device, state.focus)
  applyCrop({
    x: limit(x + step * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')), 0, 100),
    y: limit(y + step * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp')), 0, 100),
  })
}
frame.addEventListener('load', () => {
  cropPreview()
  syncCrop(!!clipForDevice() && !cropVideo)
})
