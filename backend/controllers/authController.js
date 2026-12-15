import bcrypt from 'bcryptjs'
import Restaurant from '../models/Restaurant.js'
import User from '../models/User.js'

const COOKIE_NAME = 'bytzo.sid'

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err)
      resolve()
    })
  })
}

function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((err) => {
      if (err) return reject(err)
      resolve()
    })
  })
}

export async function registerCustomer(req, res, next) {
  try {
    const name = String(req.body.name || '').trim().replace(/\s+/g, ' ')
    const email = String(req.body.email || '').trim().toLowerCase()
    const phone = String(req.body.phone || '').replace(/\D/g, '').slice(-10)
    const password = String(req.body.password || '')

    const existingEmail = await User.findOne({ email }).lean()
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Try signing in.',
      })
    }

    const existingPhone = await User.findOne({ phone }).lean()
    if (existingPhone) {
      return res.status(409).json({
        success: false,
        message: 'An account with this number already exists. Try signing in.',
      })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const user = await User.create({
      name,
      email,
      phone,
      passwordHash,
      role: 'customer',
      status: 'active',
    })

    await regenerateSession(req)
    req.session.userId = String(user._id)
    req.session.role = user.role
    await saveSession(req)

    res.status(201).json({
      success: true,
      user: user.toSafeJSON(),
    })
  } catch (err) {
    next(err)
  }
}

export async function checkCustomerAvailability(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase()
    const phone = String(req.body.phone || '').replace(/\D/g, '').slice(-10)

    if (email) {
      const byEmail = await User.findOne({ email }).lean()
      if (byEmail) {
        return res.json({
          success: true,
          available: false,
          message: 'An account with this email already exists. Try signing in.',
        })
      }
    }
    if (phone) {
      const byPhone = await User.findOne({ phone }).lean()
      if (byPhone) {
        return res.json({
          success: true,
          available: false,
          message: 'An account with this number already exists. Try signing in.',
        })
      }
    }

    res.json({ success: true, available: true, message: null })
  } catch (err) {
    next(err)
  }
}

export async function login(req, res, next) {
  try {
    const role = String(req.body.role || 'customer').trim().toLowerCase()
    const identifier = String(req.body.identifier || '').trim()
    const password = String(req.body.password || '')

    if (!['customer', 'owner', 'admin'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Invalid role selected.' })
    }

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message:
          role === 'customer'
            ? 'Enter your email or phone and your password.'
            : 'Enter your username and password.',
      })
    }

    const idLower = identifier.toLowerCase()
    const digits = idLower.replace(/\D/g, '').slice(-10)

    let query
    if (role === 'customer') {
      query = idLower.includes('@')
        ? { role: 'customer', email: idLower }
        : { role: 'customer', $or: [{ phone: digits }, { email: idLower }] }
    } else {
      query = {
        role,
        $or: [{ username: idLower }, { email: idLower }],
      }
    }

    const user = await User.findOne(query).select('+passwordHash')
    if (!user) {
      return res.status(401).json({
        success: false,
        message:
          role === 'customer'
            ? 'We couldn’t find an account with those details.'
            : 'Incorrect username or password.',
      })
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'This account is suspended.',
      })
    }

    const match = await bcrypt.compare(password, user.passwordHash)
    if (!match) {
      return res.status(401).json({
        success: false,
        message:
          role === 'customer'
            ? 'We couldn’t find an account with those details.'
            : 'Incorrect username or password.',
      })
    }

    // Ensure owner restaurant reference is populated if restaurantName is set
    if (user.role === 'owner' && !user.restaurant && user.restaurantName) {
      const restDoc = await Restaurant.findOne({ name: user.restaurantName }).lean()
      if (restDoc) {
        user.restaurant = restDoc._id
        user.shopId = restDoc.shopId
        await user.save()
      }
    }

    await regenerateSession(req)
    req.session.userId = String(user._id)
    req.session.role = user.role
    await saveSession(req)

    res.json({
      success: true,
      user: user.toSafeJSON(),
    })
  } catch (err) {
    next(err)
  }
}

export function logout(req, res, next) {
  if (!req.session) {
    res.clearCookie(COOKIE_NAME)
    return res.json({ success: true, message: 'Logged out' })
  }
  req.session.destroy((err) => {
    if (err) return next(err)
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      secure: process.env.NODE_ENV === 'production',
    })
    res.json({ success: true, message: 'Logged out' })
  })
}

export async function getMe(req, res) {
  res.json({
    success: true,
    authenticated: true,
    user: req.user.toSafeJSON(),
  })
}
