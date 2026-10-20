import mongoose from 'mongoose'

import { Investment } from '../models/investment.model.js'
import { Transaction } from '../models/transaction.model.js'

export interface Sticker {
  id: string
  title: string
  hint: string
  earned: boolean
}

const CATALOG: Omit<Sticker, 'earned'>[] = [
  {
    id: 'first_pin',
    title: 'First pin',
    hint: 'Press the first entry into the ledger',
  },
  {
    id: 'ten_entries',
    title: 'Ten pressed',
    hint: 'Ten entries on the page',
  },
  {
    id: 'seven_day_streak',
    title: 'Week of ink',
    hint: 'Log something seven days running',
  },
  {
    id: 'thirty_day_streak',
    title: '30-day streak stamp',
    hint: 'Log something thirty days running',
  },
  {
    id: 'first_holding',
    title: 'Vault opened',
    hint: 'Pin the first holding in the vault',
  },
  {
    id: 'savings_pot',
    title: 'Emergency fund secured',
    hint: 'Keep a savings pot in the vault',
  },
]

function dayKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function shiftDay(key: string, by: number): string {
  const [year, month, day] = key.split('-').map(Number)
  const shifted = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + by))

  return shifted.toISOString().slice(0, 10)
}

function longestStreakEndingNearToday(days: Set<string>, today: string): number {
  const yesterday = shiftDay(today, -1)
  const start = days.has(today) ? today : days.has(yesterday) ? yesterday : null

  if (!start) return 0

  let length = 0
  let cursor = start

  while (days.has(cursor)) {
    length += 1
    cursor = shiftDay(cursor, -1)
  }

  return length
}

export async function listStickers(
  userId: string,
  timeZone: string,
): Promise<Sticker[]> {
  if (!mongoose.isValidObjectId(userId)) {
    return CATALOG.map((item) => ({ ...item, earned: false }))
  }

  const owner = new mongoose.Types.ObjectId(userId)

  const [dates, holdings] = await Promise.all([
    Transaction.find({ userId: owner, archivedAt: null }).select('date').lean().exec(),
    Investment.find({ userId: owner, archivedAt: null }).select('kind name').lean().exec(),
  ])

  const uniqueDays = new Set(
    dates.map((row) => dayKey(new Date(row.date), timeZone)),
  )
  const today = dayKey(new Date(), timeZone)
  const streak = longestStreakEndingNearToday(uniqueDays, today)

  const hasSavings = holdings.some(
    (holding) =>
      holding.kind === 'savings' || /emergency/i.test(holding.name ?? ''),
  )

  const earned: Record<string, boolean> = {
    first_pin: dates.length >= 1,
    ten_entries: dates.length >= 10,
    seven_day_streak: streak >= 7,
    thirty_day_streak: streak >= 30,
    first_holding: holdings.length >= 1,
    savings_pot: hasSavings,
  }

  return CATALOG.map((item) => ({
    ...item,
    earned: Boolean(earned[item.id]),
  }))
}
