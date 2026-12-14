import { validationResult } from 'express-validator'
import User from '../models/User.js'

/**
 * Validate express-validator chains and return a consistent 400 error payload.
 */
export function validateRequest(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    const first = errors.array()[0]
    return res.status(400).json({
      success: false,
      message: first.msg || 'Validation failed',
      errors: errors.array(),
    })
  }
  next()
}

/**
 * Attach req.user when a valid Express session exists, without failing for guests.
 */
export async function attachUserIfPresent(req, res, next) {
  try {
    if (!req.session?.userId) {
      req.user = null
      return next()
    }
    const user = await User.findById(req.session.userId)
    if (!user || user.status !== 'active') {
      req.session.userId = null
      req.user = null
      return next()
    }
    req.user = user
    next()
  } catch (err) {
    next(err)
  }
}

/**
 * Require a valid authenticated server session.
 * Never trusts client-supplied roles or user IDs.
 */
export async function authenticateUser(req, res, next) {
  try {
    if (!req.session?.userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.',
      })
    }
    const user = await User.findById(req.session.userId)
    if (!user) {
      req.session.destroy(() => {})
      return res.status(401).json({
        success: false,
        message: 'Session is invalid or user no longer exists.',
      })
    }
    if (user.status !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'This account has been suspended.',
      })
    }
    req.user = user
    next()
  } catch (err) {
    next(err)
  }
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      })
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to perform this action.',
      })
    }
    next()
  }
}

export const requireAdmin = [authenticateUser, requireRole('admin')]
export const requireOwner = [authenticateUser, requireRole('owner')]
export const requireCustomer = [authenticateUser, requireRole('customer')]
export const requireAdminOrOwner = [authenticateUser, requireRole('admin', 'owner')]
