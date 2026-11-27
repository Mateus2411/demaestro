import { createApp } from './app.mjs'

const port = Number(process.env.DEMAESTRO_PORT || 8787)
const dataDir = process.env.DEMAESTRO_DATA_DIR || './data'
const origin = process.env.DEMAESTRO_ORIGIN || '*'

const app = createApp({ dataDir, origin })

app.server.listen(port, () => {
  console.log(`Demaestro cloud server listening on ${port}`)
})

process.on('SIGTERM', () => {
  app.close().then(() => process.exit(0))
})
process.on('SIGINT', () => {
  app.close().then(() => process.exit(0))
})