// the actual CRUD logic against MongoDB

import mongoose from 'mongoose';
import {
  Transaction,
  type ITransaction,
  type TransactionType,
} from '../models/transaction.model.js'

interface TransactionFilters {
  type?: TransactionType
  category?: string
  from?: string
  to?: string
  page: number
  limit: number
}

interface CreateTransactionData {
  type: TransactionType
  amountMinor: number
  currency: string
  category: string
  description?: string
  date: Date
}

type UpdateTransactionData = Partial<CreateTransactionData>

export async function createTransaction(
  data: CreateTransactionData,
): Promise<ITransaction> {
  return Transaction.create(data)
}

export async function listTransactions(filters: TransactionFilters) {
  const query: FilterQuery<ITransaction> = {}

  if (filters.type) {
    query.type = filters.type
  }

  if (filters.category) {
    query.category = filters.category
  }

  if (filters.from || filters.to) {
    query.date = {}

    if (filters.from) {
      query.date.$gte = new Date(filters.from)
    }

    if (filters.to) {
      query.date.$lte = new Date(filters.to)
    }
  }

  const skip = (filters.page - 1) * filters.limit

  const [items, total] = await Promise.all([
    Transaction.find(query)
      .sort({ date: -1, _id: -1 })
      .skip(skip)
      .limit(filters.limit)
      .exec(),

    Transaction.countDocuments(query),
  ])

  return {
    items,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  }
}

export async function getTransactionById(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    return null
  }

  return Transaction.findById(id).exec()
}

export async function updateTransaction(
  id: string,
  data: UpdateTransactionData,
) {
  if (!mongoose.isValidObjectId(id)) {
    return null
  }

  return Transaction.findByIdAndUpdate(
    id,
    { $set: data },
    {
      new: true,
      runValidators: true,
    },
  ).exec()
}

export async function deleteTransaction(id: string) {
  if (!mongoose.isValidObjectId(id)) {
    return null
  }

  return Transaction.findByIdAndDelete(id).exec()
}