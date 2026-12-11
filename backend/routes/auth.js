import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import User from '../models/User.js'
import { HttpError, asyncRoute } from '../lib/errors.js'
import { setAuthCookie, signToken } from '../lib/auth.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

router.post('/signup', asyncRoute(async (request, response) => {
  const { email, name, password } = request.body
  if (!email || !name?.trim() || !password || password.length < 10) {
    throw new HttpError(400, 'Name, email, and a password of at least 10 characters are required.')
  }
  if (await User.exists({ email: email.toLowerCase().trim() })) {
    throw new HttpError(409, 'An account already exists for this email.')
  }
  const user = await User.create({
    email: email.toLowerCase().trim(),
    name: name.trim(),
    passwordHash: await User.hashPassword(password),
  })
  const token = signToken(user)
  setAuthCookie(response, token)
  response.status(201).json({ user: publicUser(user), token })
}))

router.post('/login', loginLimiter, asyncRoute(async (request, response) => {
  const { email, password } = request.body
  if (!email || !password) throw new HttpError(400, 'Email and password are required.')
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash')
  if (!user || user.disabledAt || !await user.verifyPassword(password)) {
    throw new HttpError(401, 'Invalid email or password.')
  }
  const token = signToken(user)
  setAuthCookie(response, token)
  response.json({ user: publicUser(user), token })
}))

router.post('/logout', requireAuth, (_request, response) => {
  response.clearCookie('access_token', { httpOnly: true, sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', secure: process.env.NODE_ENV === 'production' })
  response.status(204).end()
})

router.get('/me', requireAuth, (request, response) => response.json({ user: publicUser(request.user) }))

function publicUser(user) {
  return { id: String(user._id), email: user.email, name: user.name }
}

export default router
