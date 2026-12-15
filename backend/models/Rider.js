import mongoose from 'mongoose'

const riderSchema = new mongoose.Schema(
  {
    riderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Rider name is required'],
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '—',
    },
    status: {
      type: String,
      enum: ['available', 'delivering', 'offline'],
      default: 'available',
      index: true,
    },
    order: {
      type: String,
      default: null,
    },
    orderRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    assignedOrders: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Order',
      },
    ],
    seen: {
      type: String,
      default: 'just now',
    },
    prog: {
      type: Number,
      default: null,
    },
  },
  { timestamps: true }
)

export default mongoose.model('Rider', riderSchema)
