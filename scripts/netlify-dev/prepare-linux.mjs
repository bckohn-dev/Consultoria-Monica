import {copyFileSync, mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'

const root = fileURLToPath(new URL('.', import.meta.url))
if (!process.env.npm_execpath) throw Error('Use npm run prepare:linux')
for (const arch of ['x64', 'arm64']) {
  const cwd = join(root, 'node_modules', '.mcn-linux-' + arch)
  mkdirSync(cwd, {recursive:true})
  for (const file of ['package.json', 'package-lock.json'])
    copyFileSync(join(root, file), join(cwd, file))
  execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--omit=dev',
    '--ignore-scripts', '--no-fund', '--no-audit', '--os=linux', '--libc=glibc', '--cpu='+arch],
    {cwd, stdio:'inherit'})
}
