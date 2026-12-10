import mongoose, { Schema, Document, Model } from 'mongoose'

export interface IUser extends Document {
  email: string
  name: string
  image?: string
  googleId?: string
  timezone: string
  /** Channel persona from the Settings page, used by the AI writing tools */
  persona?: { niche?: string; tone?: string; targetAudience?: string }
  emailVerified?: Date
  createdAt: Date
  updatedAt: Date
}

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    image: { type: String },
    googleId: { type: String, sparse: true, index: true },
    timezone: { type: String, default: 'UTC' },
    persona: { type: new Schema({ niche: String, tone: String, targetAudience: String }, { _id: false }) },
    emailVerified: { type: Date },
  },
  { timestamps: true }
)

const User: Model<IUser> =
  mongoose.models.User ?? mongoose.model<IUser>('User', UserSchema)

export default User
