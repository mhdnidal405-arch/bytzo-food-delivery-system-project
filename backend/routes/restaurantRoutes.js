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
    body('name').trim().notEmpty().withMessage('Enter a restaurant name'),
    validateRequest,
  ],
  createRestaurant
)

router.put('/:id', requireAdmin, updateRestaurant)
router.patch('/:id/toggle-open', requireAdminOrOwner, toggleRestaurantOpen)
router.delete('/:id', requireAdmin, deleteRestaurant)

export default router
