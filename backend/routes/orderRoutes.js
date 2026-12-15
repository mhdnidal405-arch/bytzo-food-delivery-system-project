import express from 'express'
import { body } from 'express-validator'
import {
  cancelOrder,
  getMyOrders,
  getOrderById,
  getTrackedOrders,
  placeOrder,
  updateOrderStatus,
} from '../controllers/orderController.js'
import {
  attachUserIfPresent,
  authenticateUser,
  requireAdminOrOwner,
  validateRequest,
} from '../middleware/auth.js'

const router = express.Router()

router.post(
  '/',
  attachUserIfPresent,
  [
    body('cust').trim().notEmpty().withMessage('Customer name is required.'),
    body('custPhone').trim().notEmpty().withMessage('Customer phone is required.'),
    body('address').trim().notEmpty().withMessage('Delivery street address is required.'),
    body('lineItems').isArray({ min: 1 }).withMessage('Your cart is empty.'),
    validateRequest,
  ],
  placeOrder
)

router.get('/my', authenticateUser, getMyOrders)
router.get('/tracked', attachUserIfPresent, getTrackedOrders)
router.get('/:id', attachUserIfPresent, getOrderById)

router.patch(
  '/:id/status',
  requireAdminOrOwner,
  [
    body('status').isIn(['prep', 'way', 'done']).withMessage('Invalid status.'),
    validateRequest,
  ],
  updateOrderStatus
)

router.patch('/:id/cancel', authenticateUser, cancelOrder)

export default router
