import mongoose from 'mongoose'

const paymentMethodSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    meta: {
      type: String,
      trim: true,
      default: '',
    },
    on: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
)

export default mongoose.model('PaymentMethod', paymentMethodSchema)
