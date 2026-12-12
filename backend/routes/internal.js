import { Router } from 'express'
import { requireApiKey } from '../middleware/apiKey.js'

const router = Router()

router.get('/status', requireApiKey, (_request, response) => {
  response.json({ status: 'ok', database: 'connected' })
})

export default router
