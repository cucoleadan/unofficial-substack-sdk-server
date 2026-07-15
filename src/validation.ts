import type { CreateAttachmentRequest, EmailStatsOptions, ProfilePostsOptions, PublishNoteRequest } from 'unofficial-substack-sdk'
import { RequestValidationError } from './errors.js'

function asRecord(value: unknown, name = 'Request body'): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new RequestValidationError(`${name} must be a JSON object.`)
  }
  return value as Record<string, unknown>
}

function requiredString(value: unknown, name: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new RequestValidationError(`${name} is required.`)
  }
  return value.trim()
}

export function positiveId(value: string, name = 'ID'): string {
  if (!/^[1-9]\d*$/.test(value)) {
    throw new RequestValidationError(`${name} must be a positive integer.`)
  }
  return value
}

export function optionalCursor(value: string | undefined): string | undefined {
  if (value === undefined) return undefined
  if (!value.trim()) throw new RequestValidationError('cursor cannot be empty.')
  return value
}

function optionalNonNegativeInteger(value: string | undefined, name: string): number | undefined {
  if (value === undefined) return undefined
  if (!/^\d+$/.test(value)) {
    throw new RequestValidationError(`${name} must be a non-negative integer.`)
  }
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed)) {
    throw new RequestValidationError(`${name} is too large.`)
  }
  return parsed
}

function optionalPositiveInteger(value: string | undefined, name: string): number | undefined {
  const parsed = optionalNonNegativeInteger(value, name)
  if (parsed === 0) throw new RequestValidationError(`${name} must be greater than zero.`)
  return parsed
}

export function emailStatsOptions(query: Record<string, string | undefined>): EmailStatsOptions {
  const orderDirection = query.orderDirection
  if (orderDirection !== undefined && orderDirection !== 'asc' && orderDirection !== 'desc') {
    throw new RequestValidationError('orderDirection must be asc or desc.')
  }

  const orderBy = query.orderBy
  if (orderBy !== undefined && !orderBy.trim()) {
    throw new RequestValidationError('orderBy cannot be empty.')
  }

  const limit = optionalPositiveInteger(query.limit, 'limit')
  if (limit !== undefined && limit > 100) {
    throw new RequestValidationError('limit must not exceed 100.')
  }

  return {
    offset: optionalNonNegativeInteger(query.offset, 'offset'),
    limit,
    orderBy,
    orderDirection
  }
}

export function profilePostsOptions(query: Record<string, string | undefined>): ProfilePostsOptions {
  const limit = optionalPositiveInteger(query.limit, 'limit')
  if (limit !== undefined && limit > 100) {
    throw new RequestValidationError('limit must not exceed 100.')
  }

  return {
    offset: optionalNonNegativeInteger(query.offset, 'offset'),
    limit
  }
}

export function attachmentRequest(value: unknown): CreateAttachmentRequest {
  const body = asRecord(value)
  const url = requiredString(body.url, 'url')
  try {
    new URL(url)
  } catch {
    throw new RequestValidationError('url must be an absolute URL.')
  }
  if (body.type !== 'link') {
    throw new RequestValidationError('type must be link.')
  }
  return { url, type: 'link' }
}

export function publishNoteRequest(value: unknown): PublishNoteRequest {
  const body = asRecord(value)
  if (!('bodyJson' in body)) {
    throw new RequestValidationError('bodyJson is required.')
  }

  const attachmentIds = body.attachmentIds
  if (attachmentIds !== undefined && (!Array.isArray(attachmentIds) || attachmentIds.some((id) => typeof id !== 'string' || !id))) {
    throw new RequestValidationError('attachmentIds must be an array of non-empty strings.')
  }

  if (body.replyMinimumRole !== 'everyone') {
    throw new RequestValidationError('replyMinimumRole must be everyone.')
  }

  return {
    bodyJson: body.bodyJson,
    tabId: requiredString(body.tabId, 'tabId'),
    surface: requiredString(body.surface, 'surface'),
    replyMinimumRole: 'everyone',
    ...(attachmentIds === undefined ? {} : { attachmentIds: attachmentIds as string[] })
  }
}
