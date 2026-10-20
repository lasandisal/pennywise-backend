import mongoose, { type QueryFilter } from 'mongoose'
import {
  Investment,
  type IInvestment,
  type InvestmentKind,
} from '../models/investment.model.js'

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

  return Investment.create({
    ...data,
    currentMinor: data.currentMinor ?? data.amountMinor,
    userId: new mongoose.Types.ObjectId(data.userId),
  })
}

export async function listInvestments(userId: string) {
  if (!mongoose.isValidObjectId(userId)) {
    return [] as IInvestment[]
  }

  return Investment.find({
    userId: new mongoose.Types.ObjectId(userId),
  })
    .sort({ openedAt: -1, _id: -1 })
    .limit(200)
    .exec()
}

export async function getInvestmentById(id: string, userId: string) {
  const query = ownedQuery(id, userId)
  if (!query) return null

  return Investment.findOne(query).exec()
}

export async function updateInvestment(
  id: string,
  userId: string,
  data: UpdateInvestmentData,
) {
  const query = ownedQuery(id, userId)
  if (!query) return null

  return Investment.findOneAndUpdate(
    query,
    { $set: data },
    { new: true, runValidators: true },
  ).exec()
}

export async function deleteInvestment(id: string, userId: string) {
  const query = ownedQuery(id, userId)
  if (!query) return null

  return Investment.findOneAndDelete(query).exec()
}
