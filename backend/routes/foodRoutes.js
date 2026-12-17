import express from 'express'
import { body } from 'express-validator'
import {
  createFood,
  deleteFood,
  getFoodById,
  listFoods,
  toggleFoodAvailability,
  updateFood,
} from '../controllers/foodController.js'
import { requireAdmin, validateRequest } from '../middleware/auth.js'

const router = express.Router()

router.get('/', listFoods)
router.get('/:id', getFoodById)

router.post(
  '/',
  requireAdmin,
  [
    body('name').trim().notEmpty().withMessage('Enter a food name'),
    body('price').isFloat({ min: 0 }).withMessage('Enter a valid price (0 or greater)'),
    body('qty').optional().isInt({ min: 0 }).withMessage('Stock quantity must be 0 or greater'),
    body('diet').optional().isIn(['veg', 'nonveg', 'unknown']).withMessage('Invalid diet selection'),
    validateRequest,
  ],
  createFood
)

router.put(
  '/:id',
  requireAdmin,
  [
    body('name').optional().trim().notEmpty().withMessage('Food name cannot be empty'),
    body('price').optional().isFloat({ min: 0 }).withMessage('Enter a valid price (0 or greater)'),
    body('qty').optional().isInt({ min: 0 }).withMessage('Stock quantity must be 0 or greater'),
    body('diet').optional().isIn(['veg', 'nonveg', 'unknown']).withMessage('Invalid diet selection'),
    validateRequest,
  ],
  updateFood
)
router.patch('/:id/availability', requireAdmin, toggleFoodAvailability)
router.delete('/:id', requireAdmin, deleteFood)

export default router
