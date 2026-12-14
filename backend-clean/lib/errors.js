export class HttpError extends Error {
  constructor(status, message, details) {
    super(message)
    this.status = status
    this.details = details
  }
}

export class ConflictError extends HttpError {
  constructor(message = 'The item changed. Refresh and retry.', details) {
    super(409, message, details)
  }
}

export function asyncRoute(handler) {
  return (request, response, next) => Promise.resolve(handler(request, response, next)).catch(next)
}
