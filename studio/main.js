const $ = (id) => document.getElementById(id)
let state = {
  brand: '山海之间',
  headline: 'FIELD NOTES',
  author: '示例作者',
  introText: '山脊在黄昏里一层层变蓝，远处最后一点光落在水面上。',
  items: [],
  rights: '未经许可，请勿转载或使用。',
  focus: 50,
  accent: '#defb88',
  protect: true,
  cover: 0,
  wide: -1,
  portrait: -1,
}
let demo = true,
  busy = false,
  dirty = false,
  device = 'desktop',
  active = 0,
  preview,
  timer,
  notice,
  cardLinks = []
const frame = document.querySelector('iframe')
const fields = ['brand', 'author', 'headline', 'introText', 'focus', 'accent', 'rights', 'protect']
function toast(message, ms = 3400) {
  clearTimeout(notice)
  $('toast').textContent = message
  $('toast').hidden = false
  if (ms) notice = setTimeout(() => ($('toast').hidden = true), ms)
}
function ask(title, body, label = '继续') {
  $('topic').textContent = title
  $('detail').textContent = body
  $('yes').textContent = label
  const dialog = $('confirm')
  dialog.returnValue = ''
  return new Promise((done) => {
    dialog.onclose = () => done(dialog.returnValue === 'ok')
    dialog.showModal()
  })
}
function download(file, name) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(file)
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 90000)
}
function sizeFrame() {
  const root = $('stage'),
    a = root.clientWidth,
    b = root.clientHeight
  const width = device === 'mobile' ? 390 : Math.round(Math.max(1180, Math.min(1600, a)))
  const height = device === 'mobile' ? 844 : Math.round(Math.max(720, Math.min(920, (b * width) / a)))
  frame.width = width
  frame.height = height
  frame.style.transform = 'translate(-50%,-50%) scale(' + Math.min(a / width, b / height) + ')'
}
new ResizeObserver(sizeFrame).observe($('stage'))
function redraw() {
  clearTimeout(timer)
  const next = packageSite(state, true),
    old = preview
  preview = next
  frame.srcdoc = next.index
  if (old) setTimeout(() => old.urls.forEach((u) => URL.revokeObjectURL(u)), 1400)
  $('total').textContent = state.items.length
  $('sample').hidden = !demo
  $('stats').textContent =
    state.items.length + ' 件作品  ·  ' + new Set(state.items.map((i) => i.group)).size + ' 个系列'
  $('mode').textContent = demo ? '示例预览' : '实时预览'
  $('level').textContent = state.focus + '%'
}
function populate() {
  for (const id of fields) $(id)[id === 'protect' ? 'checked' : 'value'] = state[id]
  redraw()
  cards()
}
for (const id of fields)
  $(id).oninput = () => {
    const v = $(id)
    state[id] = id === 'protect' ? v.checked : id === 'focus' ? Number(v.value) : v.value
    $('level').textContent = state.focus + '%'
    dirty = true
    clearTimeout(timer)
    if (id === 'focus') {
      frame.contentDocument?.querySelector('#intro')?.style.setProperty('--focus', v.value + '%')
      if (frame.contentDocument?.querySelector('#dawn'))
        frame.contentDocument.querySelector('#dawn').style.objectPosition = v.value + '% 50%'
    }
    timer = setTimeout(redraw, 440)
  }
for (const id of ['desktop', 'mobile'])
  $(id).onclick = () => {
    device = id
    for (const d of ['desktop', 'mobile']) $(d).setAttribute('aria-pressed', d === device)
    sizeFrame()
  }
function showFull(value) {
  document.body.classList.toggle('expanded', value)
  $('full').textContent = value ? '返回编辑 ↙' : '大屏预览 ↗'
  sizeFrame()
}
$('full').onclick = () => showFull(!document.body.classList.contains('expanded'))
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') showFull(false)
})
function tab(work) {
  $('work').setAttribute('aria-pressed', work)
  $('site').setAttribute('aria-pressed', !work)
  $('library').hidden = !work
  $('settings').hidden = work
  document.querySelector('aside').scrollTop = 0
}
$('site').onclick = () => tab(false)
$('work').onclick = () => tab(true)
const roles = ['cover', 'wide', 'portrait']
function changeList(fn) {
  const keep = roles.map((k) => state.items[state[k]])
  fn()
  roles.forEach((key, i) => (state[key] = state.items.indexOf(keep[i])))
  if (state.cover < 0) state.cover = state.items.findIndex((x) => !x.movie)
}
function move(i, j) {
  if (j < 0 || i === j || j >= state.items.length) return
  changeList(() => state.items.splice(j, 0, ...state.items.splice(i, 1)))
  dirty = true
  redraw()
  cards()
}
function cards() {
  cardLinks.forEach((u) => URL.revokeObjectURL(u))
  cardLinks = []
  $('list').replaceChildren()
  $('series').replaceChildren()
  for (const group of new Set(state.items.map((v) => v.group))) $('series').append(new Option(group, group))
  let start
  state.items.forEach((item, i) => {
    const btn = document.createElement('button'),
      img = new Image(),
      text = document.createElement('span'),
      kind = document.createElement('small'),
      star = document.createElement('i')
    img.src = URL.createObjectURL(item.small)
    cardLinks.push(img.src)
    img.alt = ''
    img.draggable = false
    img.loading = 'lazy'
    btn.className = 'card'
    btn.draggable = true
    text.textContent = item.title || '未命名'
    star.textContent = item.featured ? '★' : '›'
    kind.textContent =
      (state.cover === i
        ? '封面'
        : state.wide === i
          ? '电脑开场'
          : state.portrait === i
            ? '手机开场'
            : item.movie
              ? '视频'
              : '照片') +
      ' · ' +
      item.group
    text.append(kind)
    btn.append(img, text, star)
    btn.ondragstart = (e) => {
      start = i
      e.dataTransfer.setData('text/plain', i)
    }
    btn.ondragover = (e) => e.preventDefault()
    btn.ondrop = (e) => {
      if (e.dataTransfer.files.length) return
      e.preventDefault()
      if (Number.isInteger(start)) move(start, i)
    }
    btn.onclick = () => edit(i)
    $('list').append(btn)
  })
}
const names = ['title', 'group', 'area', 'year', 'alt']
const switches = ['featured', 'orbit', 'walk', 'pano', 'loop']
function edit(i) {
  const item = state.items[i]
  active = i
  $('inspect').src = cardLinks[i]
  for (const k of names) $(k).value = item[k]
  for (const k of switches) $(k).checked = item[k]
  for (const k of roles) $(k).checked = i === state[k]
  $('cover').disabled = state.cover === i
  $('pano').disabled = Math.abs(item.width / item.height - 2) > 0.04
  $('pano').parentElement.title = '仅适合 2∶1 等距柱状全景照片'
  $('portrait').disabled = item.width >= item.height
  $('portrait').parentElement.title = '请选竖屏视频'
  for (const el of document.querySelectorAll('[data-image]')) el.hidden = !!item.movie
  for (const el of document.querySelectorAll('[data-video]')) el.hidden = !item.movie
  $('edit').returnValue = 'cancel'
  $('edit').showModal()
}
$('edit').querySelector('form').onkeydown = (e) => {
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
    e.preventDefault()
    $('edit').close('apply')
  }
}
$('edit').onclose = async () => {
  const op = $('edit').returnValue,
    i = active,
    item = state.items[i]
  if (!op || op === 'cancel') return
  if (op === 'remove') {
    if (!item.movie && state.items.filter((x) => !x.movie).length === 1)
      return toast('请先加入另一张封面照片。')
    if (!(await ask('从网站移除这件作品？', '原片仍保留在你的设备上。', '移除'))) return
    changeList(() => state.items.splice(i, 1))
  } else {
    for (const k of names) item[k] = $(k).value.trim()
    for (const k of switches) item[k] = $(k).checked
    for (const k of roles) {
      if ($(k).checked) state[k] = i
      else if (state[k] === i) state[k] = -1
    }
    item.group ||= '作品'
    item.title ||= '未命名'
    if (op === 'back' || op === 'next') move(i, i + (op === 'next' ? 1 : -1))
  }
  dirty = true
  redraw()
  cards()
}
function lock(value) {
  busy = value
  for (const el of document.querySelectorAll('header,aside,.previewNav')) el.inert = value
}
async function importFiles(files) {
  if (!files.length || busy) return
  lock(true)
  try {
    const results = []
    let fail = 0
    for (const [i, file] of files.entries()) {
      toast('本机处理  ' + (i + 1) + ' / ' + files.length, 0)
      try {
        results.push(await loadItem(file, (demo ? 0 : state.items.length) + i))
      } catch {
        fail++
      }
    }
    if (!results.length || (demo && !results.some((x) => !x.movie)))
      return toast('请选择至少一张可读取的 JPG、PNG、WebP 或 AVIF 封面照片。')
    if ((demo ? 0 : state.items.length) + results.length > 1500)
      return toast('每个工程最多 1500 件，请分组建站。')
    if (demo) {
      state.items = []
      state.cover = state.wide = state.portrait = -1
      if (state.author === '示例作者') state.author = '摄影师'
      if (state.headline === 'FIELD NOTES') state.headline = 'MY PORTFOLIO'
      if (state.introText === '山脊在黄昏里一层层变蓝，远处最后一点光落在水面上。') state.introText = ''
      demo = false
    }
    state.items.push(...results)
    if (state.cover < 0) state.cover = state.items.findIndex((x) => !x.movie)
    dirty = true
    populate()
    tab(true)
    toast(
      '已加入 ' +
        results.length +
        ' 件' +
        (fail ? '，跳过 ' + fail + ' 个不支持的文件。' : '。点作品设置标题和栏目。'),
    )
  } catch (e) {
    toast('未完成导入，请尝试较小的批次。')
  } finally {
    lock(false)
  }
}
$('importMain').onclick = $('importMore').onclick = () => $('files').click()
$('files').onchange = (e) => {
  importFiles([...e.target.files])
  e.target.value = ''
}
document.ondragover = (e) => e.preventDefault()
document.ondrop = (e) => {
  e.preventDefault()
  if (!document.querySelector('dialog[open]')) importFiles([...e.dataTransfer.files])
}
$('openProject').onclick = () => $('project').click()
$('project').onchange = async (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file || busy) return
  if (dirty && !(await ask('换一个工程？', '当前未保存的修改会丢失。', '打开'))) return
  lock(true)
  try {
    const next = await readProject(file)
    state = next
    demo = false
    dirty = false
    populate()
    toast('已打开本机工程')
  } catch {
    toast('工程无法读取，请检查文件格式和完整性。')
  } finally {
    lock(false)
  }
}
$('save').onclick = () => {
  download(saveProject(state), 'Lightmark.lightmark')
  dirty = false
  toast('请保留下载的工程文件，用于下次编辑。')
}
$('export').onclick = async () => {
  if ([state.brand, state.headline, state.author].some((v) => !v.trim()))
    return toast('请填写站名、作者和首页大字。')
  const videos = state.items.filter((x) => x.movie).length
  const label = demo
    ? '你正在导出示例网站。'
    : '共 ' + state.items.length + ' 件，署名为「' + state.author + '」。'
  if (
    !(await ask(
      '导出静态网站',
      label +
        '\n照片会重新编码并移除 EXIF。' +
        (videos ? '视频将原样复制，可能包含声音、定位等信息。请先自行处理好视频。' : '') +
        '\n解压后双击 index.html 可本地浏览。上传网站内的全部文件后，分享码会按网址生成。',
      '下载 ZIP',
    ))
  )
    return
  lock(true)
  try {
    toast('正在本机打包…', 0)
    const pack = packageSite(state)
    download(await zipFiles(pack.files), 'Lightmark-site.zip')
    toast('网站已导出。请另存工程，便于继续编辑。')
  } catch (e) {
    toast('打包失败，请缩小素材后再试。')
  } finally {
    lock(false)
  }
}
window.addEventListener('beforeunload', (e) => {
  if (dirty || busy) {
    e.preventDefault()
    e.returnValue = ''
  }
})
;(async () => {
  lock(true)
  try {
    state.items = await examples()
    populate()
  } catch {
    toast('无法加载示例。请使用最新版电脑浏览器。')
  } finally {
    lock(false)
  }
})()
