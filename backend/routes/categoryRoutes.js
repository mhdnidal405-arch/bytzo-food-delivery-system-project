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
    body('name').trim().notEmpty().withMessage('Enter a category name'),
    validateRequest,
  ],
  createCategory
)

router.put('/:id', requireAdmin, updateCategory)
router.delete('/:id', requireAdmin, deleteCategory)

export default router
