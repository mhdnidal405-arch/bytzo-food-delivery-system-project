import 'dotenv/config'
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

    const shutdown = async (signal) => {
      console.log(`\n[Bytzo API] ${signal} received, shutting down gracefully...`)
      server.close(() => {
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
