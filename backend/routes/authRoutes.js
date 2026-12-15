import express from 'express'
import { body } from 'express-validator'
import {
  checkCustomerAvailability,
  getMe,
  login,
  logout,
  registerCustomer,
} from '../controllers/authController.js'
import { authenticateUser, validateRequest } from '../middleware/auth.js'
import { authRateLimiter } from '../middleware/rateLimiter.js'

const router = express.Router()

router.post(
  '/register',
  authRateLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Please enter your full name.'),
    body('email').trim().isEmail().normalizeEmail().withMessage('Enter a valid email address.'),
    body('phone')
      .customSanitizer((v) => String(v || '').replace(/\D/g, '').slice(-10))
      .matches(/^[6-9]\d{9}$/)
      .withMessage('Enter a valid 10-digit mobile number.'),
    body('password')
      .isLength({ min: 6 })
      .withMessage('Password must be at least 6 characters.'),
    validateRequest,
  ],
  registerCustomer
)

router.post('/check-customer', checkCustomerAvailability)

router.post(
  '/login',
  authRateLimiter,
  [
    body('role')
      .optional()
      .isIn(['customer', 'owner', 'admin'])
      .withMessage('Invalid role.'),
    body('identifier').trim().notEmpty().withMessage('Identifier is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
    validateRequest,
  ],
  login
)

router.post('/logout', logout)

router.get('/me', authenticateUser, getMe)

export default router
