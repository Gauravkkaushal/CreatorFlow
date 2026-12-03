/**
 * An error whose message is written for the creator and is safe to send to the browser.
 *
 * Every other error is logged on the server and the client only sees a generic message
 * plus a request id, so stack details, database errors and third-party responses never leak.
 */
export class PublicError extends Error {
  readonly status: number
  readonly code: string

  constructor(message: string, status = 400, code = 'bad_request') {
    super(message)
    this.name = 'PublicError'
    this.status = status
    this.code = code
  }
}

export const isPublicError = (err: unknown): err is PublicError =>
  err instanceof Error && err.name === 'PublicError' && typeof (err as PublicError).status === 'number'
