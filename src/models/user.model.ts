import mongoose, { Schema, type Document } from 'mongoose'

/**
 * One role per account. An array only earns its keep when a single user genuinely
 * needs several roles at once, which Pennywise does not require yet.
 */
export type UserRole = 'user' | 'admin'

/** A disabled account keeps its data but can no longer authenticate. */
export type UserStatus = 'active' | 'disabled'

export interface IUser extends Document {
  name: string
  email: string
  passwordHash: string
  role: UserRole
  status: UserStatus
  emailVerified: boolean
  createdAt: Date
  updatedAt: Date
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      // Both setters run before the document is written, so the unique index below is
      // built on the normalised value and "Ada@X.com" cannot slip past it as "ada@x.com".
      lowercase: true,
      trim: true,
      maxlength: 254,
      // The real guard against two accounts for one address. Application-level checks
      // can race; this cannot.
      unique: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      // Hidden from ordinary queries, so the hash cannot leak through an accidental
      // find() that later gets serialised into a response.
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
      required: true,
      lowercase: true,
    },
    status: {
      type: String,
      enum: ['active', 'disabled'],
      default: 'active',
      required: true,
      lowercase: true,
    },
    emailVerified: { type: Boolean, default: false, required: true, index: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

export const User = mongoose.model<IUser>('User', userSchema)