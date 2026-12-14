import mongoose from 'mongoose'

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    username: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      unique: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      sparse: true,
      unique: true,
    },
    phone: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['customer', 'owner', 'admin'],
      default: 'customer',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
    },
    restaurant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant',
      default: null,
    },
    restaurantName: {
      type: String,
      trim: true,
      default: '',
    },
    shopId: {
      type: Number,
      default: null,
    },
    savedAddresses: {
      home: { type: String, default: '42 Lavender Park, Apt 4B, Greenview' },
      office: { type: String, default: '880 Tech Hub Plaza, Floor 5, Suite 510' },
    },
  },
  { timestamps: true }
)

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: String(this._id),
    name: this.name,
    username: this.username || undefined,
    email: this.email || '',
    phone: this.phone || '',
    role: this.role,
    status: this.status,
    restaurantId: this.restaurant ? String(this.restaurant) : null,
    rest: this.restaurantName || undefined,
    shopId: this.shopId ?? undefined,
    savedAddresses: this.savedAddresses,
    createdAt: this.createdAt,
  }
}

export default mongoose.model('User', userSchema)
