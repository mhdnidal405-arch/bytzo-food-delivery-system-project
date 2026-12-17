import MongoStore from 'connect-mongo'
import cors from 'cors'
import express from 'express'
import session from 'express-session'
import helmet from 'helmet'
import mongoose from 'mongoose'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'
import { apiRateLimiter } from './middleware/rateLimiter.js'
import adminRoutes from './routes/adminRoutes.js'
import authRoutes from './routes/authRoutes.js'
import categoryRoutes from './routes/categoryRoutes.js'
import foodRoutes from './routes/foodRoutes.js'
import orderRoutes from './routes/orderRoutes.js'
import ownerRoutes from './routes/ownerRoutes.js'
import paymentRoutes from './routes/paymentRoutes.js'
import restaurantRoutes from './routes/restaurantRoutes.js'
import uploadRoutes from './routes/uploadRoutes.js'

/**
 * Create and configure the Express application.
 * Accepts optional sessionStore/mongoClient for test isolation.
 */
export function createApp({ sessionStore, sessionSecret } = {}) {
  const app = express()
  const isProd = process.env.NODE_ENV === 'production'

  if (isProd) {
    app.set('trust proxy', 1)
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  )

  const rawOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || rawOrigins.includes(origin)) {
          return callback(null, true)
        }
        return callback(new Error(`CORS blocked origin: ${origin}`))
      },
      credentials: true,
    })
  )

  app.use(express.json({ limit: '5mb' }))
  app.use(express.urlencoded({ extended: true, limit: '5mb' }))

  const secret = sessionSecret || process.env.SESSION_SECRET
  if (!secret || secret === 'YOUR_LONG_RANDOM_SESSION_SECRET') {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error(
        'SESSION_SECRET is not configured. Set a long random SESSION_SECRET in backend/.env.'
      )
    }
  }

  const store =
    sessionStore ||
    MongoStore.create({
      client: mongoose.connection.getClient(),
      collectionName: 'sessions',
      ttl: 7 * 24 * 60 * 60,
      autoRemove: 'native',
    })

  app.use(
    session({
      name: 'bytzo.sid',
      secret: secret || 'test-only-ephemeral-secret',
      resave: false,
      saveUninitialized: false,
      rolling: true,
      store,
      cookie: {
        httpOnly: true,
        sameSite: isProd ? 'none' : 'lax',
        secure: isProd,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    })
  )

  app.use('/api', apiRateLimiter)

  app.get('/api/health', (req, res) => {
    res.json({
      success: true,
      status: 'ok',
      dbState: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    })
  })

  app.use('/api/auth', authRoutes)
  app.use('/api/restaurants', restaurantRoutes)
  app.use('/api/categories', categoryRoutes)
  app.use('/api/foods', foodRoutes)
  app.use('/api/orders', orderRoutes)
  app.use('/api/payments', paymentRoutes)
  app.use('/api/admin', adminRoutes)
  app.use('/api/owner', ownerRoutes)
  app.use('/api/upload', uploadRoutes)

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
