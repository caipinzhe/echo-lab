import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Script } from 'node:vm'
import { build } from 'vite'

await build({
  build: {
    assetsInlineLimit: file => file.endsWith('.mp3') ? true : undefined,
  },
})
const dist = resolve('dist')
const html = await readFile(resolve(dist, 'index.html'), 'utf8')
const scriptTag = html.match(/<script .*?src="\.\/(assets\/[^"]+\.js)"><\/script>/)
const styleTag = html.match(/<link .*?href="\.\/(assets\/[^"]+\.css)">/)
if (!scriptTag || !styleTag) throw new Error('无法找到构建生成的脚本或样式。')
const [script, style] = await Promise.all([
  readFile(resolve(dist, scriptTag[1]), 'utf8'),
  readFile(resolve(dist, styleTag[1]), 'utf8'),
])
// A classic script needs no module fetch when the page is opened through file://.
new Script(script)
const inline = script.replace(/<\/script/gi, '<\\/script')
const offline = html
  .replace(scriptTag[0], '')
  .replace(styleTag[0], () => '<style>' + style + '</style>')
  .replace('</body>', () => '<script>' + inline + '</script>\n  </body>')
await writeFile(resolve(dist, 'echo-lab.html'), offline)
console.log('离线 Demo 已生成：dist/echo-lab.html')
