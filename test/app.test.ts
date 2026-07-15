import { describe, expect, it } from 'bun:test'
import { SubstackApiError } from 'unofficial-substack-sdk'
import { createApp } from '../src/app.js'
import type { SubstackApi } from '../src/client.js'
import type { AppConfig } from '../src/config.js'

type Call = { method: string; args: unknown[] }

const apiToken = 'test-token-that-is-long-enough-to-be-secure'

function createClient(): { client: SubstackApi; calls: Call[] } {
  const calls: Call[] = []
  const record = (method: string) => async (...args: unknown[]) => {
    calls.push({ method, args })
    return { method, args }
  }

  return {
    calls,
    client: {
      getAuthenticatedProfile: record('getAuthenticatedProfile'),
      getPublicProfile: record('getPublicProfile'),
      getProfileById: record('getProfileById'),
      getPost: record('getPost'),
      getProfilePosts: record('getProfilePosts'),
      getNotes: record('getNotes'),
      getProfileNotes: record('getProfileNotes'),
      getNote: record('getNote'),
      getComment: record('getComment'),
      getPostComments: record('getPostComments'),
      getEmailStats: record('getEmailStats'),
      getAllEmailStats: record('getAllEmailStats'),
      getSubscriberStats: record('getSubscriberStats'),
      createAttachment: record('createAttachment'),
      publishNote: record('publishNote'),
      getActivity: record('getActivity'),
      getUnreadActivity: record('getUnreadActivity'),
      getFollowing: record('getFollowing'),
      testConnectivity: async () => {
        calls.push({ method: 'testConnectivity', args: [] })
        return true
      }
    }
  }
}

function createTestApp(config: Partial<AppConfig> = {}) {
  const fake = createClient()
  return {
    ...fake,
    app: createApp({
      client: fake.client,
      config: { apiToken, enableWriteEndpoints: false, ...config }
    })
  }
}

function authorizedHeaders(headers: HeadersInit = {}): Headers {
  const result = new Headers(headers)
  result.set('authorization', `Bearer ${apiToken}`)
  return result
}

async function request(app: ReturnType<typeof createApp>, path: string, init: RequestInit = {}) {
  return app.request(path, { ...init, headers: authorizedHeaders(init.headers) })
}

describe('server application', () => {
  it('provides a public health check and requires a bearer token for the API', async () => {
    const { app } = createTestApp()

    const health = await app.request('/healthz')
    expect(health.status).toBe(200)
    expect(await health.json()).toEqual({ status: 'ok' })

    const protectedRoute = await app.request('/v1/profile')
    expect(protectedRoute.status).toBe(401)
  })

  it('maps every read-only SDK operation to an authenticated route', async () => {
    const { app, calls } = createTestApp()
    const endpoints: Array<[string, string]> = [
      ['/v1/profile', 'getAuthenticatedProfile'],
      ['/v1/profiles/alice', 'getPublicProfile'],
      ['/v1/profiles/by-id/1', 'getProfileById'],
      ['/v1/profiles/by-id/1/posts?offset=0&limit=10', 'getProfilePosts'],
      ['/v1/profiles/by-id/1/notes?cursor=next-page', 'getProfileNotes'],
      ['/v1/posts/1', 'getPost'],
      ['/v1/posts/1/comments', 'getPostComments'],
      ['/v1/notes?cursor=next-page', 'getNotes'],
      ['/v1/notes/1', 'getNote'],
      ['/v1/comments/1', 'getComment'],
      ['/v1/email-stats?offset=0&limit=10&orderBy=post_date&orderDirection=asc', 'getEmailStats'],
      ['/v1/email-stats/all?limit=10', 'getAllEmailStats'],
      ['/v1/subscribers', 'getSubscriberStats'],
      ['/v1/activity?filter=restacks', 'getActivity'],
      ['/v1/activity/unread', 'getUnreadActivity']
    ]

    for (const [path] of endpoints) {
      const result = await request(app, path)
      expect(result.status).toBe(200)
      expect(result.headers.get('cache-control')).toBe('no-store')
    }

    expect(calls.map((call) => call.method)).toEqual(endpoints.map(([, method]) => method))
    expect(calls.find((call) => call.method === 'getActivity')?.args).toEqual(['restacks'])
  })

  it('keeps every side-effecting SDK operation disabled by default', async () => {
    const { app, calls } = createTestApp()
    const attempts = [
      request(app, '/v1/following'),
      request(app, '/v1/connectivity/test', { method: 'POST' }),
      request(app, '/v1/attachments', { method: 'POST' }),
      request(app, '/v1/notes', { method: 'POST' })
    ]

    for (const attempt of attempts) {
      const result = await attempt
      expect(result.status).toBe(403)
      expect((await result.json()).error.code).toBe('write_endpoints_disabled')
    }

    expect(calls).toEqual([])
  })

  it('executes guarded write operations only when they are explicitly enabled', async () => {
    const { app, calls } = createTestApp({ enableWriteEndpoints: true })

    expect((await request(app, '/v1/following')).status).toBe(200)
    expect((await request(app, '/v1/connectivity/test', { method: 'POST' })).status).toBe(200)
    expect((await request(app, '/v1/attachments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/article', type: 'link' })
    })).status).toBe(201)
    expect((await request(app, '/v1/notes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        bodyJson: { type: 'doc', content: [] },
        tabId: 'for-you',
        surface: 'feed',
        replyMinimumRole: 'everyone',
        attachmentIds: ['attachment-1']
      })
    })).status).toBe(201)

    expect(calls.map((call) => call.method)).toEqual([
      'getFollowing',
      'testConnectivity',
      'createAttachment',
      'publishNote'
    ])
  })

  it('rejects malformed input before calling the SDK', async () => {
    const { app, calls } = createTestApp({ enableWriteEndpoints: true })

    const invalidId = await request(app, '/v1/posts/not-a-number')
    expect(invalidId.status).toBe(400)
    expect((await invalidId.json()).error.code).toBe('invalid_request')

    const invalidFilter = await request(app, '/v1/activity?filter=everything')
    expect(invalidFilter.status).toBe(400)

    const invalidBody = await request(app, '/v1/attachments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'not-a-url', type: 'link' })
    })
    expect(invalidBody.status).toBe(400)
    expect(calls).toEqual([])
  })

  it('does not expose upstream error details', async () => {
    const { app, client } = createTestApp()
    client.getPost = async () => {
      throw new SubstackApiError('Substack request failed with 401.', 401, 'https://substack.com/api/v1/posts/by-id/1', 'sensitive upstream body')
    }

    const result = await request(app, '/v1/posts/1')
    const body = await result.json()
    expect(result.status).toBe(502)
    expect(body.error).toEqual({
      code: 'upstream_request_failed',
      message: 'Substack rejected the server request.'
    })
    expect(JSON.stringify(body)).not.toContain('sensitive upstream body')
  })
})
