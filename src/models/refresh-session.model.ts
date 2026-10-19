import mongoose, { Schema, type Document } from 'mongoose'

/**
 * One row per issued refresh token.
 *
 * Keeping sessions in the database (rather than encoding them all in the token) is
 * what makes revocation possible: a token with no live row simply cannot be used.
 */
export interface IRefreshSession extends Document {
  userId: mongoose.Types.ObjectId
  /** SHA-256 of the token. The raw token is never stored. */
  tokenHash: string
  /** Drives the TTL index below, so expired rows are reaped by MongoDB itself. */
  expiresAt: Date
  /** Set the moment a token is rotated or explicitly logged out. */
  revokedAt?: Date
  /** Hash of the token that replaced this one, so a reuse can be traced. */
  replacedByHash?: string
  createdAt: Date
}

const refreshSessionSchema = new Schema<IRefreshSession>({
  userId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  tokenHash: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
  revokedAt: {
    type: Date,
  },
  replacedByHash: {
    type: String,
  },
})

// Mongo deletes each document the moment expiresAt passes, so the collection cannot
// grow without bound. No application job is needed.
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const RefreshSession =
  mongoose.model<IRefreshSession>('RefreshSession', refreshSessionSchema)