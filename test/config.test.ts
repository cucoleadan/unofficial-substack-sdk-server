import { describe, expect, it } from 'bun:test'
import { loadRuntimeConfig } from '../src/config.js'

const minimumEnvironment = {
  SUBSTACK_SESSION_TOKEN: 'session-value',
  API_TOKEN: 'this-token-is-long-enough-for-the-server-to-accept'
}

describe('runtime configuration', () => {
  it('loads safe defaults and optional publication configuration', () => {
    expect(loadRuntimeConfig(minimumEnvironment)).toEqual({
      apiToken: minimumEnvironment.API_TOKEN,
      host: '127.0.0.1',
      port: 3030,
      enableWriteEndpoints: false,
      sessionToken: minimumEnvironment.SUBSTACK_SESSION_TOKEN,
      publicationUrl: undefined
    })
  })

  it('rejects missing secrets, short API tokens, and unsafe ports', () => {
    expect(() => loadRuntimeConfig({ API_TOKEN: minimumEnvironment.API_TOKEN })).toThrow('SUBSTACK_SESSION_TOKEN must be set.')
    expect(() => loadRuntimeConfig({ ...minimumEnvironment, API_TOKEN: 'short' })).toThrow('API_TOKEN must be at least 32 characters long.')
    expect(() => loadRuntimeConfig({ ...minimumEnvironment, PORT: '70000' })).toThrow('PORT must be an integer between 1 and 65535.')
  })
})
