import express from 'express'
import { getPaymentConfig } from '../controllers/orderController.js'

const router = express.Router()

router.get('/config', getPaymentConfig)

export default router
