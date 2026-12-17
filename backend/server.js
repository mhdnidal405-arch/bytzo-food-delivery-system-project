import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { connectDB } from './config/db.js'
import { ensureCatalogSeeded } from './utils/seed.js'


const PORT = Number(process.env.PORT) || 5000

async function startServer() {
  try {
    await connectDB(process.env.MONGODB_URI)

    // Populate initial catalog collections idempotently if empty (never overwrites existing records)
    await ensureCatalogSeeded()

    const app = createApp()
    const server = app.listen(PORT, () => {
      console.log(`[Bytzo API] Server listening on http://localhost:${PORT}`)
      console.log(`[Bytzo API] Allowing CORS credentials for: ${process.env.CLIENT_URL || 'http://localhost:5173'}`)
    })

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`[Bytzo API] Port ${PORT} is already in use. Stop the other server process and retry.`)
      } else {
        console.error('[Bytzo API] Server error:', err.message)
      }
      process.exit(1)
    })

    let shuttingDown = false
    const shutdown = async (signal) => {
      if (shuttingDown) return
      shuttingDown = true
      console.log(`\n[Bytzo API] ${signal} received, shutting down gracefully...`)
      const forceTimer = setTimeout(() => process.exit(0), 2000)
      forceTimer.unref?.()
      server.closeAllConnections?.()
      server.close(async () => {
        await mongoose.connection.close().catch(() => { })
        process.exit(0)
      })
    }

    process.on('SIGINT', () => shutdown('SIGINT'))
    process.on('SIGTERM', () => shutdown('SIGTERM'))
  } catch (err) {
    console.error('[Bytzo API] Startup failed:', err.message)
    process.exit(1)
  }
}

startServer()
