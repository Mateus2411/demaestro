import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'), '..')
const targets = [
  path.join(root, 'node_modules', 'node-pty', 'binding.gyp'),
  path.join(root, 'node_modules', 'node-pty', 'deps', 'winpty', 'src', 'winpty.gyp')
]

let patched = 0
for (const file of targets) {
  if (!fs.existsSync(file)) continue
  const before = fs.readFileSync(file, 'utf8')
  const after = before.replace(/('SpectreMitigation'\s*:\s*)'Spectre'/g, "$1'false'")
  if (after === before) continue
  fs.writeFileSync(file, after, 'utf8')
  patched++
}
console.log(patched ? `node-pty: patched SpectreMitigation in ${patched} file(s)` : 'node-pty: no Spectre patch needed')
