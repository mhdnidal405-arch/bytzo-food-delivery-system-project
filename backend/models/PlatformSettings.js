import mongoose from 'mongoose'

const platformSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'default',
    },
    delivery: {
      type: Number,
      default: 30,
      min: 0,
    },
    gst: {
      type: Number,
      default: 5,
      min: 0,
    },
    min: {
      type: Number,
      default: 149,
      min: 0,
    },
    cod: {
      type: Number,
      default: 2000,
      min: 0,
    },
    refundHours: {
      type: Number,
      default: 24,
      min: 1,
      max: 720,
    },
    refundLimit: {
      type: Number,
      default: 2,
      min: 1,
    },
  },
  { timestamps: true }
)

export default mongoose.model('PlatformSettings', platformSettingsSchema)
