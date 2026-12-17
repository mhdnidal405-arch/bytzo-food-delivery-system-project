import bcrypt from 'bcryptjs'
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import path from 'path'
import readline from 'node:readline/promises'
import { fileURLToPath } from 'url'
import { connectDB } from '../config/db.js'
import Category from '../models/Category.js'
import FoodItem from '../models/FoodItem.js'
import Order from '../models/Order.js'
import PaymentMethod from '../models/PaymentMethod.js'
import Payout from '../models/Payout.js'
import PlatformSettings from '../models/PlatformSettings.js'
import Refund from '../models/Refund.js'
import Restaurant from '../models/Restaurant.js'
import Rider from '../models/Rider.js'
import StockRequest from '../models/StockRequest.js'
import User from '../models/User.js'

const APPLICATION_MODELS = [
  { name: 'users', model: User },
  { name: 'restaurants', model: Restaurant },
  { name: 'fooditems', model: FoodItem },
  { name: 'categories', model: Category },
  { name: 'orders', model: Order },
  { name: 'riders', model: Rider },
  { name: 'paymentmethods', model: PaymentMethod },
  { name: 'platformsettings', model: PlatformSettings },
  { name: 'refunds', model: Refund },
  { name: 'payouts', model: Payout },
  { name: 'stockrequests', model: StockRequest },
]

/**
 * Idempotently ensure the single bootstrap administrator account exists.
 * Never stores plain-text passwords and prevents duplicate admin records.
 */
export async function ensureAdminAccount({
  username = 'admin',
  password = 'admin123',
  email = 'admin@bytzo.local',
  name = 'Admin',
} = {}) {
  const normalizedUsername = String(username).trim().toLowerCase()
  const normalizedEmail = String(email).trim().toLowerCase()

  const existing = await User.findOne({
    role: 'admin',
    $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
  })

  if (existing) {
    let changed = false
    if (existing.status !== 'active') {
      existing.status = 'active'
      changed = true
    }
    if (existing.username !== normalizedUsername) {
      existing.username = normalizedUsername
      changed = true
    }
    if (changed) await existing.save()
    return { created: false, user: existing }
  }

  const passwordHash = await bcrypt.hash(String(password), 10)
  const created = await User.create({
    name,
    username: normalizedUsername,
    email: normalizedEmail,
    passwordHash,
    role: 'admin',
    status: 'active',
  })

  return { created: true, user: created }
}

async function clearSessionsCollection() {
  const db = mongoose.connection.db
  if (!db) return 0
  const collections = await db.listCollections({ name: 'sessions' }).toArray()
  if (collections.length === 0) return 0
  const res = await db.collection('sessions').deleteMany({})
  return res.deletedCount || 0
}

async function countSessionsCollection() {
  const db = mongoose.connection.db
  if (!db) return 0
  const collections = await db.listCollections({ name: 'sessions' }).toArray()
  if (collections.length === 0) return 0
  return db.collection('sessions').countDocuments()
}

/**
 * Wipe all application collections and sessions while preserving database,
 * unrelated collections, schemas, and indexes, then seed only the single admin account.
 */
export async function resetDatabase({
  confirm = false,
  adminUsername = 'admin',
  adminPassword = 'admin123',
  adminEmail = 'admin@bytzo.local',
} = {}) {
  if (!confirm) {
    throw new Error(
      'Database reset aborted: explicit confirmation is required (CONFIRM_DB_RESET=YES or --confirm).'
    )
  }

  if (mongoose.connection.readyState !== 1) {
    throw new Error('MongoDB connection is not active.')
  }

  const deletedCounts = {}
  for (const entry of APPLICATION_MODELS) {
    const result = await entry.model.deleteMany({})
    deletedCounts[entry.name] = result.deletedCount || 0
  }
  deletedCounts.sessions = await clearSessionsCollection()

  await ensureAdminAccount({
    username: adminUsername,
    password: adminPassword,
    email: adminEmail,
    name: 'Admin',
  })

  // Post-reset verification
  const users = await User.find({}).select('+passwordHash')
  if (users.length !== 1) {
    throw new Error(`Verification failed: expected exactly 1 user after reset, found ${users.length}.`)
  }
  const adminUser = users[0]
  if (
    adminUser.username !== String(adminUsername).trim().toLowerCase() ||
    adminUser.role !== 'admin' ||
    adminUser.status !== 'active'
  ) {
    throw new Error('Verification failed: remaining user does not match expected admin configuration.')
  }
  const passwordOk = await bcrypt.compare(String(adminPassword), adminUser.passwordHash)
  if (!passwordOk) {
    throw new Error('Verification failed: admin password hash verification failed.')
  }

  const remainingCounts = {}
  for (const entry of APPLICATION_MODELS) {
    if (entry.name === 'users') continue
    const cnt = await entry.model.countDocuments()
    if (cnt !== 0) {
      throw new Error(`Verification failed: collection "${entry.name}" still has ${cnt} document(s).`)
    }
    remainingCounts[entry.name] = cnt
  }
  const remainingSessions = await countSessionsCollection()
  if (remainingSessions !== 0) {
    throw new Error(`Verification failed: sessions collection still has ${remainingSessions} document(s).`)
  }
  remainingCounts.sessions = remainingSessions
  remainingCounts.users = users.length

  return {
    deletedCounts,
    remainingCounts,
    admin: adminUser.toSafeJSON(),
  }
}

async function resolveCliConfirmation() {
  const envFlag = String(process.env.CONFIRM_DB_RESET || '').trim().toLowerCase()
  const hasFlag =
    process.argv.includes('--confirm') ||
    process.argv.includes('--yes') ||
    envFlag === 'yes' ||
    envFlag === 'true' ||
    envFlag === '1'

  if (hasFlag) return true

  if (!process.stdin.isTTY) {
    return false
  }

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  try {
    console.warn('\n[WARNING] This will permanently remove ALL Bytzo MongoDB application data and active sessions.')
    console.warn('[WARNING] Cloudinary assets, database schemas, and indexes will NOT be deleted.')
    const answer = await rl.question('Type RESET to continue: ')
    return answer.trim() === 'RESET'
  } finally {
    rl.close()
  }
}

const isCliRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCliRun) {
  dotenv.config()
  ;(async () => {
    try {
      const confirmed = await resolveCliConfirmation()
      if (!confirmed) {
        console.error(
          '\n[Reset DB] Confirmation required. Run with CONFIRM_DB_RESET=YES or pass --confirm:\n' +
            '  CONFIRM_DB_RESET=YES npm run reset-db\n' +
            '  npm run reset-db -- --confirm\n'
        )
        process.exit(1)
      }

      await connectDB(process.env.MONGODB_URI)
      const summary = await resetDatabase({
        confirm: true,
        adminUsername: 'admin',
        adminPassword: 'admin123',
        adminEmail: 'admin@bytzo.local',
      })

      console.log('\n[Reset DB] Deleted application documents:', summary.deletedCounts)
      console.log('[Reset DB] Verified post-reset counts:', summary.remainingCounts)
      console.log(
        `[Reset DB] Verified single admin account: username="${summary.admin.username}", role="${summary.admin.role}", status="${summary.admin.status}"`
      )
      await mongoose.connection.close()
      process.exit(0)
    } catch (err) {
      console.error('[Reset DB] Failed:', err.message)
      await mongoose.connection.close().catch(() => {})
      process.exit(1)
    }
  })()
}
