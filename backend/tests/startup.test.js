import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { connectDB } from '../config/db.js'
import { createApp } from '../app.js'

describe('Backend Startup & Configuration Safety', () => {
  it('rejects missing or placeholder MONGODB_URI with a clear message', async () => {
    await assert.rejects(
      () => connectDB('YOUR_MONGODB_CONNECTION_STRING'),
      /MONGODB_URI is not configured/
    )
    await assert.rejects(
      () => connectDB(''),
      /MONGODB_URI is not configured/
    )
  })

  it('rejects missing or placeholder SESSION_SECRET outside test mode', () => {
    const prevEnv = process.env.NODE_ENV
    const prevSecret = process.env.SESSION_SECRET
    try {
      process.env.NODE_ENV = 'development'
      process.env.SESSION_SECRET = 'YOUR_LONG_RANDOM_SESSION_SECRET'
      assert.throws(() => createApp(), /SESSION_SECRET is not configured/)
    } finally {
      process.env.NODE_ENV = prevEnv
      if (prevSecret === undefined) delete process.env.SESSION_SECRET
      else process.env.SESSION_SECRET = prevSecret
    }
  })
})
