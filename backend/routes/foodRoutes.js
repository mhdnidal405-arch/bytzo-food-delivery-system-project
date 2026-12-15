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
    body('price').isFloat({ min: 0 }).withMessage('Enter a valid price'),
    validateRequest,
  ],
  createFood
)

router.put('/:id', requireAdmin, updateFood)
router.patch('/:id/availability', requireAdmin, toggleFoodAvailability)
router.delete('/:id', requireAdmin, deleteFood)

export default router
