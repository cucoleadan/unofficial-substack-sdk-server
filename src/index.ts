import { createApp } from './app.js'
import { createSubstackClient } from './client.js'
import { loadRuntimeConfig } from './config.js'

const config = loadRuntimeConfig(Bun.env)
const app = createApp({ client: createSubstackClient(config), config })

const server = Bun.serve({
  hostname: config.host,
  port: config.port,
  fetch: app.fetch
})

console.log(`Unofficial Substack server listening on http://${server.hostname}:${server.port}`)

function shutdown(signal: string) {
  console.log(`Received ${signal}; stopping server.`)
  server.stop(true)
}

process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))
