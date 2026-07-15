import { Hono, type Context } from 'hono'
import { bearerAuth } from 'hono/bearer-auth'
import { HTTPException } from 'hono/http-exception'
import { ACTIVITY_FILTERS, type ActivityFilter } from 'unofficial-substack-sdk'
import type { AppConfig } from './config.js'
import type { SubstackApi } from './client.js'
import { publicError, RequestValidationError } from './errors.js'
import {
  attachmentRequest,
  emailStatsOptions,
  optionalCursor,
  positiveId,
  profilePostsOptions,
  publishNoteRequest
} from './validation.js'

type AppEnvironment = {
  Variables: {
    requestId: string
  }
}

export type AppDependencies = {
  client: SubstackApi
  config: AppConfig
}

function response(c: Context<AppEnvironment>, data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data ?? null), {
    status,
    headers: {
      'cache-control': 'no-store',
      'content-type': 'application/json; charset=UTF-8',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'x-request-id': c.get('requestId')
    }
  })
}

async function requestJson(c: Context<AppEnvironment>): Promise<unknown> {
  const contentType = c.req.header('content-type')
  if (!contentType?.toLowerCase().includes('application/json')) {
    throw new RequestValidationError('content-type must be application/json.')
  }

  try {
    return await c.req.json()
  } catch {
    throw new RequestValidationError('Request body must contain valid JSON.')
  }
}

function requireWriteEndpoints(c: Context<AppEnvironment>, config: AppConfig): Response | undefined {
  if (config.enableWriteEndpoints) return undefined
  return response(c, {
    error: {
      code: 'write_endpoints_disabled',
      message: 'This operation is disabled. Set ENABLE_WRITE_ENDPOINTS=true to allow it.'
    },
    requestId: c.get('requestId')
  }, 403)
}

function activityFilter(value: string | undefined): ActivityFilter {
  const filter = value ?? 'all'
  if (!(ACTIVITY_FILTERS as readonly string[]).includes(filter)) {
    throw new RequestValidationError(`filter must be one of: ${ACTIVITY_FILTERS.join(', ')}.`)
  }
  return filter as ActivityFilter
}

export function createApp({ client, config }: AppDependencies) {
  const app = new Hono<AppEnvironment>()

  app.use('*', async (c, next) => {
    const suppliedRequestId = c.req.header('x-request-id')
    const requestId = suppliedRequestId && /^[A-Za-z0-9._-]{1,128}$/.test(suppliedRequestId)
      ? suppliedRequestId
      : crypto.randomUUID()
    c.set('requestId', requestId)
    c.header('cache-control', 'no-store')
    c.header('referrer-policy', 'no-referrer')
    c.header('x-content-type-options', 'nosniff')
    c.header('x-request-id', requestId)
    await next()
  })

  app.onError((error, c) => {
    if (error instanceof HTTPException) {
      const status = error.status
      const authError = response(c, {
        error: {
          code: status === 401 ? 'unauthorized' : 'forbidden',
          message: status === 401 ? 'A valid bearer token is required.' : 'The bearer token is not allowed to access this route.'
        },
        requestId: c.get('requestId')
      }, status)
      if (status === 401) authError.headers.set('www-authenticate', 'Bearer')
      return authError
    }

    const result = publicError(error)
    const requestId = c.get('requestId')
    console.error(JSON.stringify({ level: 'error', requestId, error: error instanceof Error ? error.name : 'UnknownError' }))
    return response(c, { error: { code: result.code, message: result.message }, requestId }, result.status)
  })

  app.notFound((c) => response(c, {
    error: { code: 'not_found', message: 'Route not found.' },
    requestId: c.get('requestId')
  }, 404))

  app.get('/healthz', (c) => response(c, { status: 'ok' }))

  app.use('/v1/*', bearerAuth({ token: config.apiToken }))

  app.get('/v1/profile', async (c) => response(c, await client.getAuthenticatedProfile()))
  app.get('/v1/profiles/by-id/:id', async (c) => response(c, await client.getProfileById(positiveId(c.req.param('id'), 'Profile ID'))))
  app.get('/v1/profiles/by-id/:id/posts', async (c) => response(c, await client.getProfilePosts(
    positiveId(c.req.param('id'), 'Profile ID'),
    profilePostsOptions(c.req.query())
  )))
  app.get('/v1/profiles/by-id/:id/notes', async (c) => response(c, await client.getProfileNotes(
    positiveId(c.req.param('id'), 'Profile ID'),
    { cursor: optionalCursor(c.req.query('cursor')) }
  )))
  app.get('/v1/profiles/:handle', async (c) => {
    const handle = c.req.param('handle').trim()
    if (!handle) throw new RequestValidationError('Profile handle is required.')
    return response(c, await client.getPublicProfile(handle))
  })

  app.get('/v1/posts/:id/comments', async (c) => response(c, await client.getPostComments(positiveId(c.req.param('id'), 'Post ID'))))
  app.get('/v1/posts/:id', async (c) => response(c, await client.getPost(positiveId(c.req.param('id'), 'Post ID'))))
  app.get('/v1/notes', async (c) => response(c, await client.getNotes({ cursor: optionalCursor(c.req.query('cursor')) })))
  app.get('/v1/notes/:id', async (c) => response(c, await client.getNote(positiveId(c.req.param('id'), 'Note ID'))))
  app.get('/v1/comments/:id', async (c) => response(c, await client.getComment(positiveId(c.req.param('id'), 'Comment ID'))))

  app.get('/v1/email-stats', async (c) => response(c, await client.getEmailStats(emailStatsOptions(c.req.query()))))
  app.get('/v1/email-stats/all', async (c) => response(c, await client.getAllEmailStats(emailStatsOptions(c.req.query()))))
  app.get('/v1/subscribers', async (c) => response(c, await client.getSubscriberStats()))

  app.get('/v1/activity/unread', async (c) => response(c, await client.getUnreadActivity()))
  app.get('/v1/activity', async (c) => response(c, await client.getActivity(activityFilter(c.req.query('filter')))))

  app.get('/v1/following', async (c) => {
    const blocked = requireWriteEndpoints(c, config)
    return blocked ?? response(c, await client.getFollowing())
  })
  app.post('/v1/connectivity/test', async (c) => {
    const blocked = requireWriteEndpoints(c, config)
    return blocked ?? response(c, { connected: await client.testConnectivity() })
  })
  app.post('/v1/attachments', async (c) => {
    const blocked = requireWriteEndpoints(c, config)
    return blocked ?? response(c, await client.createAttachment(attachmentRequest(await requestJson(c))), 201)
  })
  app.post('/v1/notes', async (c) => {
    const blocked = requireWriteEndpoints(c, config)
    return blocked ?? response(c, await client.publishNote(publishNoteRequest(await requestJson(c))), 201)
  })

  return app
}
