import mongoose from 'mongoose'
import {
  ActivityEvent,
  type ActivityEventType,
  type IActivityEvent,
} from '../models/activity-event.model.js'
import { Transaction } from '../models/transaction.model.js'
import { Investment } from '../models/investment.model.js'

export interface CreateActivityEventData {
  userId: string
  type: ActivityEventType
  amountMinor?: number
  currency?: string
  description?: string
  occurredAt: Date
  transactionId?: string
  investmentId?: string
  metadata?: Record<string, unknown>
  session?: mongoose.ClientSession
  sourceKey?: string
}

function isDuplicateKey(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  )
}

const historicalBackfills = new Map<string, Promise<void>>()

async function addHistoricalActivityOnce(userId: string): Promise<void> {
  const existing = historicalBackfills.get(userId)
  if (existing) {
    await existing
    return
  }

  const backfill = addHistoricalActivity(userId).finally(() => {
    historicalBackfills.delete(userId)
  })
  historicalBackfills.set(userId, backfill)
  await backfill
}

async function addHistoricalActivity(userId: string) {
  const owner = new mongoose.Types.ObjectId(userId)
  const [transactions, investments] = await Promise.all([
    Transaction.find({ userId: owner }).lean().exec(),
    Investment.find({ userId: owner }).lean().exec(),
  ])

  const writes = [
    ...transactions.map((transaction) =>
      ActivityEvent.updateOne(
        { userId: owner, sourceKey: `transaction:${transaction._id}:created` },
        {
          $setOnInsert: {
            userId: owner,
            type: transaction.type,
            amountMinor: transaction.amountMinor,
            currency: transaction.currency,
            description: transaction.description || transaction.category,
            occurredAt: transaction.date,
            transactionId: transaction._id,
            sourceKey: `transaction:${transaction._id}:created`,
            metadata: { category: transaction.category, historical: true },
          },
        },
        { upsert: true },
      ).exec(),
    ),
    ...transactions
      .filter((transaction) => transaction.archivedAt)
      .map((transaction) =>
        ActivityEvent.updateOne(
          { userId: owner, sourceKey: `transaction:${transaction._id}:archived` },
          {
            $setOnInsert: {
              userId: owner,
              type: 'transaction_deleted',
              amountMinor: transaction.amountMinor,
              currency: transaction.currency,
              description: transaction.description || transaction.category,
              occurredAt: transaction.archivedAt,
              transactionId: transaction._id,
              sourceKey: `transaction:${transaction._id}:archived`,
              metadata: { historical: true },
            },
          },
          { upsert: true },
        ).exec(),
      ),
    ...investments.map((investment) =>
      ActivityEvent.updateOne(
        { userId: owner, sourceKey: `holding:${investment._id}:created` },
        {
          $setOnInsert: {
            userId: owner,
            type: 'holding_created',
            amountMinor: investment.amountMinor,
            currency: investment.currency,
            description: investment.note || investment.name,
            occurredAt: investment.openedAt,
            investmentId: investment._id,
            sourceKey: `holding:${investment._id}:created`,
            metadata: { name: investment.name, kind: investment.kind, historical: true },
          },
        },
        { upsert: true },
      ).exec(),
    ),
    ...investments
      .filter((investment) => investment.archivedAt)
      .map((investment) =>
        ActivityEvent.updateOne(
          { userId: owner, sourceKey: `holding:${investment._id}:archived` },
          {
            $setOnInsert: {
              userId: owner,
              type: 'holding_deleted',
              amountMinor: investment.currentMinor,
              currency: investment.currency,
              description: investment.note || investment.name,
              occurredAt: investment.archivedAt,
              investmentId: investment._id,
              sourceKey: `holding:${investment._id}:archived`,
              metadata: { name: investment.name, kind: investment.kind, historical: true },
            },
          },
          { upsert: true },
        ).exec(),
      ),
  ]

  await Promise.all(
    writes.map(async (write) => {
      try {
        await write
      } catch (error) {
        // Another request or server instance may have inserted this same
        // idempotent historical event first.
        if (!isDuplicateKey(error)) {
          throw error
        }
      }
    }),
  )
}

export async function recordActivityEvent(data: CreateActivityEventData) {
  const { session, ...event } = data
  const document = {
    ...event,
    userId: new mongoose.Types.ObjectId(event.userId),
    transactionId: event.transactionId
      ? new mongoose.Types.ObjectId(event.transactionId)
      : undefined,
    investmentId: event.investmentId
      ? new mongoose.Types.ObjectId(event.investmentId)
      : undefined,
  }

  if (event.sourceKey) {
    const filter = { userId: document.userId, sourceKey: event.sourceKey }
    try {
      const created = await ActivityEvent.findOneAndUpdate(
        filter,
        { $setOnInsert: document },
        { upsert: true, new: true, session },
      ).exec()
      if (created) return created
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
      const existing = await ActivityEvent.findOne(filter).session(session ?? null).exec()
      if (existing) return existing
      throw error
    }

    throw new Error('Activity event upsert returned no document')
  }

  const [created] = await ActivityEvent.create([document], { session })
  return created
}

export async function listActivityEvents(
  userId: string,
  page: number,
  limit: number,
) {
  if (!mongoose.isValidObjectId(userId)) {
    return { items: [] as IActivityEvent[], pagination: { page, limit, total: 0, totalPages: 0 } }
  }

  await addHistoricalActivityOnce(userId)

  const query = { userId: new mongoose.Types.ObjectId(userId) }
  const [items, total] = await Promise.all([
    ActivityEvent.find(query)
      .sort({ occurredAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .exec(),
    ActivityEvent.countDocuments(query),
  ])

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  }
}
