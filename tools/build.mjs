// A one-file, offline studio. Requires only Node's standard library.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
const root = fileURLToPath(new URL('..', import.meta.url))
const read = (f) => readFileSync(resolve(root, f), 'utf8')
const assets = {
  page: read('src/page.html'),
  style: read('src/style.css'),
  player: ['vendor/qrcode.js', 'src/framing.js', 'src/pano.js', 'src/app.js'].map(read).join('\n;\n'),
  license: read('LICENSE') + '\n' + read('vendor/LICENSE.txt'),
}
const bundle = [
  '"use strict"',
  'const LIGHTMARK=' + JSON.stringify(assets),
  read('src/framing.js'),
  ...['pack', 'media', 'main', 'crop'].map((name) => read('studio/' + name + '.js')),
].join('\n;\n')
const html = read('studio/index.html')
  .replace('/*STYLE*/', () => read('studio/ui.css'))
  .replace('/*BUNDLE*/', () => bundle.replace(/<\/script/gi, '<\\/script'))
mkdirSync(resolve(root, 'dist'), { recursive: true })
writeFileSync(resolve(root, 'dist/Lightmark.html'), html)
console.log('Built dist/Lightmark.html')
