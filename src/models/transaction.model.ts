// the Mongo "table" definition

// schema does not yet include a required userId

import mongoose, {Schema, type Document} from "mongoose";

export type TransactionType = 'income' | 'expense';

export interface ITransaction extends Document {
  userId: mongoose.Types.ObjectId
  type: TransactionType;
  amountMinor: number;
  currency: string;
  category: string;
  description?: string;
  date: Date;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },

    amountMinor: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Amount must be a safe integer in minor currency units.',
      },
    },

    currency: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z]{3}$/, // ISO 4217 currency code format
    },

    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 50,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    date:{
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true, // Automatically adds createdAt and updatedAt fields
    versionKey: false, // Disable the __v field
  }
)

export const Transaction = mongoose.model<ITransaction>(
  'Transaction', transactionSchema
)