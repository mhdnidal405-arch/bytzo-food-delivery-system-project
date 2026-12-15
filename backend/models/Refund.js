import mongoose from 'mongoose'

const refundSchema = new mongoose.Schema(
  {
    refundId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    orderRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
    },
    order: {
      type: String,
      required: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    cust: {
      type: String,
      required: true,
      trim: true,
    },
    amt: {
      type: Number,
      required: true,
      min: 0,
    },
    orderAt: {
      type: Number,
      required: true,
    },
    at: {
      type: Number,
      default: () => Date.now(),
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    pay: {
      type: String,
      required: true,
      trim: true,
    },
    n: {
      type: Number,
      required: true,
      min: 1,
    },
    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
)

export default mongoose.model('Refund', refundSchema)
