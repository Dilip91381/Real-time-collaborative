import { HttpError } from '../lib/errors.js'

export function requireApiKey(request, _response, next) {
  const apiKey = request.get('x-api-key')
  if (!process.env.API_KEY || apiKey !== process.env.API_KEY) {
    return next(new HttpError(401, 'A valid API key is required.'))
  }
  next()
}
