import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

const out = resolve(process.cwd(), 'dev-self-signed.pfx')
const password = process.env.CSC_KEY_PASSWORD || 'demaestro-dev'

if (existsSync(out)) {
  console.error('Certificado já existe:', out)
  process.exit(1)
}

const openssl = spawnSync('openssl', [
  'req', '-x509', '-newkey', 'rsa:2048', '-nodes',
  '-keyout', resolve(process.cwd(), 'dev-self-signed.key'),
  '-out', resolve(process.cwd(), 'dev-self-signed.crt'),
  '-days', '365', '-subj', '/CN=Demaestro Development'
], { stdio: 'inherit' })
if (openssl.status !== 0) process.exit(openssl.status ?? 1)

const pfx = spawnSync('openssl', [
  'pkcs12', '-export',
  '-inkey', resolve(process.cwd(), 'dev-self-signed.key'),
  '-in', resolve(process.cwd(), 'dev-self-signed.crt'),
  '-out', out, '-passout', `pass:${password}`
], { stdio: 'inherit' })
if (pfx.status !== 0) process.exit(pfx.status ?? 1)

console.log('Certificado de desenvolvimento criado:', out)
console.log('AVISO: autoassinado. O Windows NÃO confia neste certificado para distribuição.')
