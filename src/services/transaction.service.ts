// the actual CRUD logic against MongoDB
//
// OWNERSHIP RULE: every read, update and delete is filtered by userId, so one user can
// never see or touch another user's entries. The userId always comes from the verified
// request -- never from the request body -- so a client cannot claim an entry it did
// not create.

import mongoose, { type QueryFilter } from 'mongoose'
import {
  Transaction,
  type ITransaction,
  type TransactionType,
} from '../models/transaction.model.js'

interface TransactionFilters {
  userId: string
  type?: TransactionType
  category?: string
  from?: string
  to?: string
  page: number
  limit: number
}

interface CreateTransactionData {
  userId: string
  type: TransactionType
  amountMinor: number
  currency: string
  category: string
  description?: string
  date: Date
}

// userId is deliberately excluded: on an update, ownership is decided by the token,
// never by the payload, so an entry can never be handed to a different user.
type UpdateTransactionData = Partial<Omit<CreateTransactionData, 'userId'>>

function ownedTransactionQuery(
  id: string,
  userId: string,
): QueryFilter<ITransaction> | null {
  if (
    !mongoose.isValidObjectId(id) ||
    !mongoose.isValidObjectId(userId)
  ) {
    return null
  }

  return {
    _id: id,
    userId: new mongoose.Types.ObjectId(userId),
  }
}

export async function createTransaction(data: CreateTransactionData) {
  if (!mongoose.isValidObjectId(data.userId)) {
    throw new Error('createTransaction requires a valid userId')
  }

  return Transaction.create({
    ...data,
    userId: new mongoose.Types.ObjectId(data.userId),
  })
}

export async function listTransactions(filters: TransactionFilters) {
  // An unusable owner matches nothing rather than throwing a BSONError into a 500.
  if (!mongoose.isValidObjectId(filters.userId)) {
    return {
      items: [] as ITransaction[],
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total: 0,
        totalPages: 0,
      },
    }
  }

  const query: QueryFilter<ITransaction> = {
    userId: new mongoose.Types.ObjectId(filters.userId),
  }

  if (filters.type) query.type = filters.type
  if (filters.category) query.category = filters.category

  if (filters.from || filters.to) {
    const dateCondition: { $gte?: Date; $lte?: Date } = {}

    if (filters.from) dateCondition.$gte = new Date(filters.from)
    if (filters.to) dateCondition.$lte = new Date(filters.to)

    query.date = dateCondition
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

export async function getTransactionById(id: string, userId: string) {
  const query = ownedTransactionQuery(id, userId)
  if (!query) return null

  return Transaction.findOne(query).exec()
}

export async function updateTransaction(
  id: string,
  userId: string,
  data: UpdateTransactionData,
) {
  const query = ownedTransactionQuery(id, userId)
  if (!query) return null

  return Transaction.findOneAndUpdate(
    query,
    { $set: data },
    { new: true, runValidators: true },
  ).exec()
}

export async function deleteTransaction(id: string, userId: string) {
  const query = ownedTransactionQuery(id, userId)
  if (!query) return null

  return Transaction.findOneAndDelete(query).exec()
}