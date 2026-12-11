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
import { recordActivityEvent } from './activity-event.service.js'

interface TransactionFilters {
  userId: string
  type?: TransactionType
  category?: string
  q?: string
  from?: string
  to?: string
  archived?: boolean
  page: number
  limit: number
}

interface CreateTransactionData {
  userId: string
  clientId?: string
  type: TransactionType
  amountMinor: number
  currency: string
  category: string
  description?: string
  date: Date
}

interface DuplicateTransactionData extends Omit<CreateTransactionData, 'date'> {
  dayStart: Date
  dayEnd: Date
}

// userId is deliberately excluded: on an update, ownership is decided by the token,
// never by the payload, so an entry can never be handed to a different user.
type UpdateTransactionData = Partial<Omit<CreateTransactionData, 'userId'>> & {
  expectedRevision?: number
}

function normalizeDescription(value?: string): string {
  return (value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
}

export async function hasMatchingTransaction(data: DuplicateTransactionData) {
  if (!mongoose.isValidObjectId(data.userId)) {
    throw new Error('hasMatchingTransaction requires a valid userId')
  }

  const candidates = await Transaction.find({
    userId: new mongoose.Types.ObjectId(data.userId),
    archivedAt: null,
    type: data.type,
    amountMinor: data.amountMinor,
    currency: data.currency,
    category: data.category,
    date: { $gte: data.dayStart, $lte: data.dayEnd },
  })
    .select('description')
    .lean()
    .exec()

  const description = normalizeDescription(data.description)
  return candidates.some(
    (candidate) => normalizeDescription(candidate.description) === description,
  )
}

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

  if (data.clientId) {
    const existing = await Transaction.findOne({
      userId: new mongoose.Types.ObjectId(data.userId),
      clientId: data.clientId,
    }).exec()
    if (existing) return existing
  }

  let transaction: ITransaction
  try {
    transaction = await Transaction.create({
      ...data,
      userId: new mongoose.Types.ObjectId(data.userId),
    })
  } catch (error) {
    if (data.clientId) {
      const existing = await Transaction.findOne({
        userId: new mongoose.Types.ObjectId(data.userId),
        clientId: data.clientId,
      }).exec()
      if (existing) return existing
    }
    throw error
  }

  await recordActivityEvent({
    userId: data.userId,
    type: data.type,
    amountMinor: transaction.amountMinor,
    currency: transaction.currency,
    description: transaction.description,
    occurredAt: transaction.date,
    transactionId: String(transaction._id),
    sourceKey: `transaction:${transaction._id}:created`,
  })

  return transaction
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
    archivedAt: filters.archived ? { $ne: null } : null,
  }

  if (filters.type) query.type = filters.type
  if (filters.category) query.category = filters.category
  if (filters.q) query.$text = { $search: filters.q }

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

  return Transaction.findOne({ ...query, archivedAt: null }).exec()
}

export async function updateTransaction(
  id: string,
  userId: string,
  data: UpdateTransactionData,
) {
  const query = ownedTransactionQuery(id, userId)
  if (!query) return { transaction: null, conflict: null }

  const { expectedRevision, ...fields } = data
  const transaction = await Transaction.findOneAndUpdate(
    {
      ...query,
      archivedAt: null,
      ...(expectedRevision !== undefined
        ? {
            $or: [
              { revision: expectedRevision },
              ...(expectedRevision === 0 ? [{ revision: { $exists: false } }] : []),
            ],
          }
        : {}),
    },
    { $set: fields, $inc: { revision: 1 } },
    { new: true, runValidators: true },
  ).exec()

  if (transaction) {
    await recordActivityEvent({
      userId,
      type: 'transaction_edited',
      amountMinor: transaction.amountMinor,
      currency: transaction.currency,
      description: transaction.description,
      occurredAt: new Date(),
      transactionId: String(transaction._id),
      metadata: { changedFields: Object.keys(fields) },
    })
  }

  if (transaction || expectedRevision === undefined) {
    return { transaction, conflict: null }
  }

  const current = await Transaction.findOne(query).exec()
  return current
    ? { transaction: null, conflict: current }
    : { transaction: null, conflict: null }
}

export async function deleteTransaction(id: string, userId: string) {
  const query = ownedTransactionQuery(id, userId)
  if (!query) return null

  const transaction = await Transaction.findOneAndUpdate(
    { ...query, archivedAt: null },
    {
      $set: {
        archivedAt: new Date(),
        archivedBy: new mongoose.Types.ObjectId(userId),
        archiveReason: 'User archived transaction',
      },
      $inc: { revision: 1 },
    },
    { new: true },
  ).exec()

  if (transaction) {
    await recordActivityEvent({
      userId,
      type: 'transaction_deleted',
      amountMinor: transaction.amountMinor,
      currency: transaction.currency,
      description: transaction.description,
      occurredAt: new Date(),
      transactionId: String(transaction._id),
    })
  }

  return transaction
}

export async function restoreTransaction(id: string, userId: string) {
  const query = ownedTransactionQuery(id, userId)
  if (!query) return null

  const restoredAt = new Date()
  const session = await mongoose.startSession()

  try {
    let restoredTransaction: ITransaction | null = null

    await session.withTransaction(async () => {
      const transaction = await Transaction.findOneAndUpdate(
        { ...query, archivedAt: { $ne: null } },
        {
          $set: {
            archivedAt: null,
            archivedBy: null,
            archiveReason: null,
          },
          $inc: { revision: 1 },
        },
        { new: true, runValidators: true, session },
      ).exec()

      if (!transaction) return

      await recordActivityEvent({
        userId,
        type: 'transaction_restored',
        amountMinor: transaction.amountMinor,
        currency: transaction.currency,
        description: transaction.description,
        occurredAt: restoredAt,
        transactionId: String(transaction._id),
        sourceKey: `transaction:${transaction._id}:restored:${restoredAt.toISOString()}`,
        metadata: { category: transaction.category },
        session,
      })
      restoredTransaction = transaction
    })

    return restoredTransaction
  } finally {
    await session.endSession()
  }
}