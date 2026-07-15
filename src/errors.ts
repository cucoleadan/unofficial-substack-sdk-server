import { SubstackApiError, SubstackConfigurationError } from 'unofficial-substack-sdk'

export class RequestValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RequestValidationError'
  }
}

export type PublicError = {
  status: number
  code: string
  message: string
}

export function publicError(error: unknown): PublicError {
  if (error instanceof RequestValidationError) {
    return { status: 400, code: 'invalid_request', message: error.message }
  }

  if (error instanceof SubstackConfigurationError) {
    return { status: 400, code: 'invalid_sdk_request', message: error.message }
  }

  if (error instanceof SubstackApiError) {
    if (error.status === 404) {
      return { status: 404, code: 'upstream_not_found', message: 'The requested Substack resource was not found.' }
    }

    if (error.status >= 400 && error.status < 500) {
      return { status: 502, code: 'upstream_request_failed', message: 'Substack rejected the server request.' }
    }

    return { status: 502, code: 'upstream_unavailable', message: 'Substack could not complete the request.' }
  }

  return { status: 500, code: 'internal_error', message: 'The server could not complete the request.' }
}
