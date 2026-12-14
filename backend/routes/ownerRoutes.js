import express from 'express'
import { body } from 'express-validator'
import {
  getOwnerDashboard,
  getOwnerMenu,
  getOwnerOrders,
  getOwnerPayouts,
  getOwnerRequests,
  requestOwnerPayout,
  submitOwnerStockRequest,
} from '../controllers/ownerController.js'
import { requireOwner, validateRequest } from '../middleware/auth.js'

const router = express.Router()

router.use(requireOwner)

router.get('/dashboard', getOwnerDashboard)
router.get('/orders', getOwnerOrders)
router.get('/menu', getOwnerMenu)

router.get('/requests', getOwnerRequests)
router.post(
  '/requests',
  [
    body('type').isIn(['add', 'qty', 'out', 'in']).withMessage('Invalid request type'),
    body('name').trim().notEmpty().withMessage('Food name is required'),
    validateRequest,
  ],
  submitOwnerStockRequest
)

router.get('/payouts', getOwnerPayouts)
router.post('/payouts', requestOwnerPayout)

export default router
