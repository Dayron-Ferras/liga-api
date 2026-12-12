import cors from 'cors'
import { env } from '../config/env.js'

export const corsMiddleware = ({ acceptedOrigins = env.CORS_ORIGINS } = {}) => cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true) // herramientas como api.http o curl
    if (acceptedOrigins.includes(origin)) return callback(null, true)
    return callback(new Error('Not allowed by CORS'))
  }
})
