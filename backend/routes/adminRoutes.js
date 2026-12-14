import express from 'express'
import { body } from 'express-validator'
import {
  assignRiderToOrder,
  completeRiderDelivery,
  createRider,
  deleteRider,
  getAdminDashboard,
  issueRefund,
  listAdminOrders,
  listAdminPayouts,
  listCustomers,
  listRiders,
  listStockRequests,
  markPayoutPaid,
  resolveStockRequest,
  simulateAdminTestOrder,
  togglePaymentMethod,
  toggleRiderOnline,
  updatePlatformSettings,
} from '../controllers/adminController.js'
import { requireAdmin, validateRequest } from '../middleware/auth.js'

const router = express.Router()

router.use(requireAdmin)

router.get('/dashboard', getAdminDashboard)

router.get('/orders', listAdminOrders)
router.post('/orders/simulate', simulateAdminTestOrder)
router.patch(
  '/orders/:id/assign-rider',
  [body('riderId').trim().notEmpty().withMessage('Rider ID is required'), validateRequest],
  assignRiderToOrder
)

router.get('/customers', listCustomers)

router.get('/riders', listRiders)
router.post(
  '/riders',
  [body('name').trim().notEmpty().withMessage("Enter the partner's name"), validateRequest],
  createRider
)
router.patch('/riders/:id/online', toggleRiderOnline)
router.patch('/riders/:id/complete', completeRiderDelivery)
router.delete('/riders/:id', deleteRider)

router.patch('/payments/methods/:id/toggle', togglePaymentMethod)
router.put('/settings', updatePlatformSettings)

router.post(
  '/orders/:id/refund',
  [body('reason').trim().notEmpty().withMessage('Please choose a refund reason.'), validateRequest],
  issueRefund
)

router.get('/requests', listStockRequests)
router.patch(
  '/requests/:id',
  [body('decision').isIn(['ok', 'no']).withMessage('Decision must be ok or no'), validateRequest],
  resolveStockRequest
)

router.get('/payouts', listAdminPayouts)
router.patch('/payouts/:id', markPayoutPaid)

export default router
