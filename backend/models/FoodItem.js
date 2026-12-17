import mongoose from 'mongoose'

const foodItemSchema = new mongoose.Schema(
  {
    itemId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Food name is required'],
      trim: true,
    },
    desc: {
      type: String,
      trim: true,
      default: '',
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    priceMin: {
      type: Number,
      required: true,
      min: 0,
    },
    priceMax: {
      type: Number,
      min: 0,
    },
    isEstimate: {
      type: Boolean,
      default: false,
    },
    image: {
      type: String,
      default: '',
    },
    imagePublicId: {
      type: String,
      default: '',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    categoryName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true,
    },
    shopId: {
      type: Number,
      required: true,
      index: true,
    },
    restName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    diet: {
      type: String,
      enum: ['veg', 'nonveg', 'unknown'],
      default: 'unknown',
    },
    available: {
      type: Boolean,
      default: true,
      index: true,
    },
    qty: {
      type: Number,
      default: 20,
      min: 0,
    },
    out: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
)

foodItemSchema.index({ restName: 1, name: 1 })

export default mongoose.model('FoodItem', foodItemSchema)
