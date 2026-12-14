import mongoose from 'mongoose'

/**
 * Connect to MongoDB using Mongoose and surface clear connection diagnostics.
 */
export async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri || uri === 'YOUR_MONGODB_CONNECTION_STRING') {
    throw new Error(
      'MONGODB_URI is not configured. Add your MongoDB connection string to backend/.env before starting the server.'
    )
  }

  mongoose.set('strictQuery', true)

  mongoose.connection.on('connected', () => {
    console.log(`[MongoDB] Connected to ${mongoose.connection.host}/${mongoose.connection.name}`)
  })

  mongoose.connection.on('error', (err) => {
    console.error('[MongoDB] Connection error:', err.message)
  })

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Disconnected')
  })

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  })
  return conn
}
