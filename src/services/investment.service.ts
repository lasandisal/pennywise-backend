import mongoose, { type QueryFilter } from 'mongoose'
import {
  Investment,
  type IInvestment,
  type InvestmentKind,
} from '../models/investment.model.js'
import { Transaction } from '../models/transaction.model.js'
import { recordActivityEvent } from './activity-event.service.js'

interface CreateInvestmentData {
  userId: string
  name: string
  kind: InvestmentKind
  amountMinor: number
  currentMinor?: number
  currency: string
  openedAt: Date
  note?: string
}

type UpdateInvestmentData = Partial<Omit<CreateInvestmentData, 'userId'>>

function ownedQuery(
  id: string,
  userId: string,
): QueryFilter<IInvestment> | null {
  if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(userId)) {
    return null
  }

  return {
    _id: id,
    userId: new mongoose.Types.ObjectId(userId),
  }
}

export async function createInvestment(data: CreateInvestmentData) {
  if (!mongoose.isValidObjectId(data.userId)) {
    throw new Error('createInvestment requires a valid userId')
  }

  const investment = await Investment.create({
    ...data,
    currentMinor: data.currentMinor ?? data.amountMinor,
    userId: new mongoose.Types.ObjectId(data.userId),
  })

  await recordActivityEvent({
    userId: data.userId,
    type: 'holding_created',
    amountMinor: investment.amountMinor,
    currency: investment.currency,
    description: investment.note,
    occurredAt: investment.openedAt,
    investmentId: String(investment._id),
    metadata: { name: investment.name, kind: investment.kind },
  })

  return investment
}

export async function listInvestments(userId: string) {
  if (!mongoose.isValidObjectId(userId)) {
    return [] as IInvestment[]
  }

  return Investment.find({
    userId: new mongoose.Types.ObjectId(userId),
    archivedAt: null,
  })
    .sort({ openedAt: -1, _id: -1 })
    .limit(200)
    .exec()
}

export async function getInvestmentById(id: string, userId: string) {
  const query = ownedQuery(id, userId)
  if (!query) return null

  return Investment.findOne({ ...query, archivedAt: null }).exec()
}

export async function updateInvestment(
  id: string,
  userId: string,
  data: UpdateInvestmentData,
) {
  const query = ownedQuery(id, userId)
  if (!query) return null

  const investment = await Investment.findOneAndUpdate(
    { ...query, archivedAt: null },
    { $set: data },
    { new: true, runValidators: true },
  ).exec()

  if (investment) {
    await recordActivityEvent({
      userId,
      type: Object.prototype.hasOwnProperty.call(data, 'currentMinor')
        ? 'vault_value_update'
        : 'holding_edited',
      amountMinor: investment.currentMinor,
      currency: investment.currency,
      description: investment.note,
      occurredAt: new Date(),
      investmentId: String(investment._id),
      metadata: { name: investment.name, changedFields: Object.keys(data) },
    })
  }

  return investment
}

export async function deleteInvestment(id: string, userId: string) {
  const query = ownedQuery(id, userId)
  if (!query) return null

  const investment = await Investment.findOneAndUpdate(
    { ...query, archivedAt: null },
    {
      $set: {
        archivedAt: new Date(),
        archivedBy: new mongoose.Types.ObjectId(userId),
        archiveReason: 'User archived holding',
      },
    },
    { new: true },
  ).exec()

  if (investment) {
    await recordActivityEvent({
      userId,
      type: 'holding_deleted',
      amountMinor: investment.currentMinor,
      currency: investment.currency,
      description: investment.note,
      occurredAt: new Date(),
      investmentId: String(investment._id),
      metadata: { name: investment.name, kind: investment.kind },
    })
  }

  return investment
}

export async function withdrawInvestment(
  id: string,
  userId: string,
  data: {
    amountMinor: number
    category: string
    description?: string
    date: Date
  },
) {
  const query = ownedQuery(id, userId)
  if (!query) return null

  const session = await mongoose.startSession()

  try {
    let result: { investment: IInvestment; transaction: unknown } | null = null

    await session.withTransaction(async () => {
      const investment = await Investment.findOneAndUpdate(
        { ...query, archivedAt: null, currentMinor: { $gte: data.amountMinor } },
        { $inc: { currentMinor: -data.amountMinor } },
        { new: true, session },
      ).exec()

      if (!investment) return

      const [transaction] = await Transaction.create(
        [
          {
            userId: new mongoose.Types.ObjectId(userId),
            type: 'expense',
            amountMinor: data.amountMinor,
            currency: investment.currency,
            category: data.category,
            description: data.description,
            date: data.date,
          },
        ],
        { session },
      )
      if (!transaction) {
        throw new Error('Failed to create the withdrawal transaction')
      }

      await recordActivityEvent({
        userId,
        type: 'vault_withdrawal',
        amountMinor: data.amountMinor,
        currency: investment.currency,
        description: data.description,
        occurredAt: data.date,
        transactionId: String(transaction._id),
        investmentId: String(investment._id),
        metadata: { name: investment.name, category: data.category },
        session,
      })

      result = { investment, transaction }
    })

    return result
  } finally {
    await session.endSession()
  }
}
