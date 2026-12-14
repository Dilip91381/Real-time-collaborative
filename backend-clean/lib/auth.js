import jwt from 'jsonwebtoken'

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), email: user.email }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })
}

export function verifyToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET)
}

export function tokenFromRequest(request) {
  const authorization = request.get('authorization') || ''
  if (authorization.startsWith('Bearer ')) return authorization.slice(7)
  return request.cookies?.access_token
}

export function setAuthCookie(response, token) {
  response.cookie('access_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  })
}
