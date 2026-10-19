/**
 * The categories Pennywise offers.
 *
 * Kept in one place because the receipt parser's PROMPT and its validation must agree
 * exactly — a model told to pick from a list that the server then rejects is a
 * frustrating loop, and a model free to invent "Groceries & Pantry" silently adds
 * categories the rest of the app (filters, charts) never knew about.
 */
export const EXPENSE_CATEGORIES = [
  'Food',
  'Rent',
  'Utilities',
  'Transport',
  'Entertainment',
  'Health',
  'Shopping',
  'Other',
] as const

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Gift', 'Other'] as const

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number]

/** What the model is allowed to answer, as one prompt-ready string. */
export const ALL_CATEGORIES = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]

const ALIASES: Record<string, string> = {
  // food
  groceries: 'Food',
  grocery: 'Food',
  supermarket: 'Food',
  restaurant: 'Food',
  cafe: 'Food',
  coffee: 'Food',
  takeaway: 'Food',
  bakery: 'Food',
  // rent
  mortgage: 'Rent',
  // utilities
  utility: 'Utilities',
  electricity: 'Utilities',
  water: 'Utilities',
  internet: 'Utilities',
  wifi: 'Utilities',
  // transport
  travel: 'Transport',
  fuel: 'Transport',
  petrol: 'Transport',
  taxi: 'Transport',
  uber: 'Transport',
  lyft: 'Transport',
  ola: 'Transport',
  grab: 'Transport',
  bolt: 'Transport',
  train: 'Transport',
  bus: 'Transport',
  parking: 'Transport',
  // entertainment
  fun: 'Entertainment',
  cinema: 'Entertainment',
  movies: 'Entertainment',
  games: 'Entertainment',
  concert: 'Entertainment',
  // health
  medical: 'Health',
  pharmacy: 'Health',
  chemist: 'Health',
  dentist: 'Health',
  doctor: 'Health',
  // shopping
  clothes: 'Shopping',
  clothing: 'Shopping',
  // income
  salary: 'Salary',
  wages: 'Salary',
  payroll: 'Salary',
  freelance: 'Freelance',
  consulting: 'Freelance',
  gift: 'Gift',
  other: 'Other',
}

/**
 * Aliases sorted longest-first.
 *
 * Without this, a phrase could be matched by a short alias hiding inside a longer, more
 * specific one — "food" inside "fast food", say — and the order would decide the
 * answer. Longest match wins, deterministically.
 */
const SORTED_ALIASES = Object.entries(ALIASES)
  .sort((a, b) => b[0].length - a[0].length)
  .map(([alias, category]) => ({
    // Word boundaries, not substring matching. Plain `includes` would read "Underwater
    // Basket Weaving" as Utilities because it contains "water", which is precisely the
    // kind of confident nonsense this mapping exists to prevent.
    pattern: new RegExp(`\\b${alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`),
    category,
  }))

/**
 * Resolves a free-text category from the model onto a real one.
 *
 * Matching is forgiving on purpose — models answer "groceries", "food & drink" and
 * "Uber" for the same idea — but anything genuinely unrecognised becomes "Other"
 * rather than quietly creating categories the rest of the app never knew about.
 */
export function normaliseCategory(raw: string): string {
  const cleaned = raw.trim()
  const key = cleaned.toLowerCase()

  const exact = ALL_CATEGORIES.find(
    (category) => category.toLowerCase() === key,
  )

  if (exact) return exact

  if (key in ALIASES) return ALIASES[key] as string

  // An alias appearing as a word in the phrase: "groceries & pantry" -> Food.
  const aliased = SORTED_ALIASES.find(({ pattern }) => pattern.test(key))

  if (aliased) return aliased.category

  // Failing that, a real category name mentioned anywhere in the phrase.
  const contained = ALL_CATEGORIES.find((category) =>
    new RegExp(`\\b${category.toLowerCase()}\\b`).test(key),
  )

  return contained ?? 'Other'
}