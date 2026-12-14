import mongoose from 'mongoose'

const orderLineItemSchema = new mongoose.Schema(
  {
    foodItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoodItem',
      default: null,
    },
    itemId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 },
    note: { type: String, default: '' },
    icon: { type: String, default: '🍽️' },
    shopId: { type: Number, default: null },
    rest: { type: String, default: '' },
  },
  { _id: false }
)

const orderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    cust: {
      type: String,
      required: true,
      trim: true,
    },
    custEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    custPhone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    deliveryInstructions: {
      type: String,
      trim: true,
      default: '',
    },
    deliverySpeed: {
      type: String,
      enum: ['standard', 'priority'],
      default: 'standard',
    },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      default: null,
      index: true,
    },
    rest: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    items: {
      type: Number,
      required: true,
      min: 1,
    },
    lines: {
      type: String,
      default: '',
    },
    lineItems: {
      type: [orderLineItemSchema],
      default: [],
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    deliveryFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    gst: {
      type: Number,
      default: 0,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    promoCode: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    tip: {
      type: Number,
      default: 0,
      min: 0,
    },
    total: {
      type: Number,
      required: true,
      min: 0,
    },
    pay: {
      type: String,
      required: true,
      trim: true,
    },
    methodLabel: {
      type: String,
      trim: true,
      default: '',
    },
    paymentStatus: {
      type: String,
      enum: ['paid', 'pending', 'cod', 'refunded'],
      default: 'paid',
    },
    paymentBadge: {
      type: String,
      default: 'PAID (TEST MODE)',
    },
    txnId: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['new', 'prep', 'way', 'done', 'cancel'],
      default: 'new',
      index: true,
    },
    stageIndex: {
      type: Number,
      default: 1,
    },
    rider: {
      type: String,
      default: null,
    },
    riderRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Rider',
      default: null,
    },
    payout: {
      type: String,
      default: null,
    },
    placedAt: {
      type: String,
      default: '',
    },
    orderAt: {
      type: Number,
      default: () => Date.now(),
    },
    recvAt: {
      type: String,
      default: null,
    },
    doneAt: {
      type: String,
      default: null,
    },
    cancelAt: {
      type: String,
      default: null,
    },
    cancelReason: {
      type: String,
      default: '',
    },
    cancelNote: {
      type: String,
      default: '',
    },
    refund: {
      type: String,
      default: '',
    },
    refunded: {
      type: Boolean,
      default: false,
    },
    isTestOrder: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
)

export default mongoose.model('Order', orderSchema)
