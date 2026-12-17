import express from 'express'
import { body } from 'express-validator'
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../controllers/categoryController.js'
import { requireAdmin, validateRequest } from '../middleware/auth.js'

const router = express.Router()

router.get('/', listCategories)

router.post(
  '/',
  requireAdmin,
  [
    body('name').trim().isLength({ min: 1, max: 80 }).withMessage('Enter a category name'),
    validateRequest,
  ],
  createCategory
)

router.put(
  '/:id',
  requireAdmin,
  [
    body('name').optional().trim().isLength({ min: 1, max: 80 }).withMessage('Category name cannot be empty'),
    validateRequest,
  ],
  updateCategory
)
router.delete('/:id', requireAdmin, deleteCategory)

export default router
