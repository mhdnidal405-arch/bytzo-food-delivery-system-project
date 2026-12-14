import mongoose from 'mongoose'

const payoutSchema = new mongoose.Schema(
  {
    payoutId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true,
    },
    rest: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    orders: {
      type: [String],
      default: [],
    },
    orderRefs: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
      },
    ],
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    st: {
      type: String,
      enum: ['pending', 'paid'],
      default: 'pending',
      index: true,
    },
    at: {
      type: String,
      default: '',
    },
    paidAt: {
      type: String,
      default: null,
    },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
)

export default mongoose.model('Payout', payoutSchema)
