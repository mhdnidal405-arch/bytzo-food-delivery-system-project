import express from 'express'
import { body } from 'express-validator'
import {
  createRestaurant,
  deleteRestaurant,
  getRestaurantById,
  listRestaurants,
  toggleRestaurantOpen,
  updateRestaurant,
} from '../controllers/restaurantController.js'
import { requireAdmin, requireAdminOrOwner, validateRequest } from '../middleware/auth.js'

const router = express.Router()

router.get('/', listRestaurants)
router.get('/:id', getRestaurantById)

router.post(
  '/',
  requireAdmin,
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Enter a restaurant name (2-120 characters)'),
    body('open').optional().isBoolean().withMessage('Open status must be a boolean'),
    body('approved').optional().isBoolean().withMessage('Approved status must be a boolean'),
    validateRequest,
  ],
  createRestaurant
)

router.put(
  '/:id',
  requireAdmin,
  [
    body('name').optional().trim().isLength({ min: 2, max: 120 }).withMessage('Restaurant name must be 2-120 characters'),
    body('open').optional().isBoolean().withMessage('Open status must be a boolean'),
    body('approved').optional().isBoolean().withMessage('Approved status must be a boolean'),
    validateRequest,
  ],
  updateRestaurant
)
router.patch('/:id/toggle-open', requireAdminOrOwner, toggleRestaurantOpen)
router.delete('/:id', requireAdmin, deleteRestaurant)

export default router
