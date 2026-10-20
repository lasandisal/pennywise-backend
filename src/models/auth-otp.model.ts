import mongoose, { Schema, type Document } from 'mongoose'

export type AuthOtpPurpose = 'email_verification' | 'password_reset'

export interface IAuthOtp extends Document {
  userId: mongoose.Types.ObjectId
  purpose: AuthOtpPurpose
  codeHash: string
  expiresAt: Date
  attempts: number
  consumedAt?: Date
  createdAt: Date
}

const authOtpSchema = new Schema<IAuthOtp>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: {
      type: String,
      enum: ['email_verification', 'password_reset'],
      required: true,
      index: true,
    },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: true },
    attempts: { type: Number, default: 0, min: 0 },
    consumedAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false }, versionKey: false },
)

authOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const AuthOtp = mongoose.model<IAuthOtp>('AuthOtp', authOtpSchema)
