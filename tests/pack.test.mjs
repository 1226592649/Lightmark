import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFileSync } from 'node:fs'
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const { saveProject, readProject, zipFiles, packageSite } = vm.runInNewContext(
  read('studio/pack.js') + '\n;({saveProject,readProject,zipFiles,packageSite})',
  {
    Blob,
    TextEncoder,
    URL,
    LIGHTMARK: { page: read('src/page.html'), style: '', player: '', license: 'MIT' },
  },
)
const image = new Blob([new Uint8Array([255, 216, 255, 217])])
const photo = (id, title) => ({
  id,
  title,
  group: '旅途',
  width: 10,
  height: 8,
  thumbWidth: 10,
  small: image,
  large: image,
})
const draft = () => ({
  brand: '光影',
  author: '小明',
  headline: '<山 & 海>',
  introText: '',
  rights: '',
  accent: '#ab1234',
  cover: 0,
  wide: -1,
  portrait: -1,
  items: [photo('m1020304050607080', '山'), photo('m0000000000000001', '海')],
})
test('project preserves Chinese captions, asset bytes and stable work links', async () => {
  const s = draft()
  s.items.reverse()
  const restored = await readProject(saveProject(s))
  assert.equal(restored.items[0].title, '海')
  assert.equal(restored.items[0].id, s.items[0].id)
  assert.deepEqual(await restored.items[1].large.arrayBuffer(), await image.arrayBuffer())
})
test('invalid, duplicate and truncated inputs do not open', async () => {
  const s = draft(),
    full = saveProject(s)
  await assert.rejects(readProject(full.slice(0, -1)))
  for (const id of ['../bad', s.items[1].id, [s.items[0].id]]) {
    s.items[0].id = id
    await assert.rejects(readProject(saveProject(s)))
  }
})
test('single image export contains local files and escaped captions', async () => {
  const s = draft()
  s.items.pop()
  s.items[0].title = '</script><img>'
  const { files } = packageSite(s)
  const html = await files.get('index.html').text()
  assert.match(html, /&lt;山 &amp; 海&gt;/)
  assert.doesNotMatch(html, /%%[A-Z]+%%|<img>|blob:/)
  assert.doesNotMatch(await files.get('collection.js').text(), /<\/script>/)
  for (const [, src] of html.matchAll(/(?:href|src)="([^"#]+)"/g)) assert.ok(files.has(src), src)
  assert.ok(files.has('LICENSE.txt'))
  assert.throws(() => packageSite({ ...s, items: [] }))
})
test('ZIP header, standard CRC32 test vector, central directory and footer', async () => {
  const zip = await zipFiles(new Map([['图.txt', new Blob(['123456789'])]]))
  const d = new DataView(await zip.arrayBuffer())
  const u32 = (i) => d.getUint32(i, true)
  assert.equal(u32(0), 0x04034b50)
  assert.equal(u32(14), 0xcbf43926)
  assert.equal(u32(d.byteLength - 22), 0x06054b50)
  assert.equal(u32(u32(d.byteLength - 6)), 0x02014b50)
})
