export interface AppConfig {
  apiToken: string
  enableWriteEndpoints: boolean
}

export interface RuntimeConfig extends AppConfig {
  host: string
  port: number
  sessionToken: string
  publicationUrl?: string
}

type Environment = Record<string, string | undefined>

function required(env: Environment, name: string): string {
  const value = env[name]?.trim()
  if (!value) {
    throw new Error(`${name} must be set.`)
  }
  return value
}

function port(value: string | undefined): number {
  const parsed = Number(value ?? '3030')
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.')
  }
  return parsed
}

export function loadRuntimeConfig(env: Environment): RuntimeConfig {
  const apiToken = required(env, 'API_TOKEN')
  if (apiToken.length < 32) {
    throw new Error('API_TOKEN must be at least 32 characters long.')
  }

  return {
    apiToken,
    enableWriteEndpoints: env.ENABLE_WRITE_ENDPOINTS === 'true',
    host: env.HOST?.trim() || '127.0.0.1',
    port: port(env.PORT),
    sessionToken: required(env, 'SUBSTACK_SESSION_TOKEN'),
    publicationUrl: env.SUBSTACK_PUBLICATION_URL?.trim() || undefined
  }
}
