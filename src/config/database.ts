// // <- connects to MongoDB (like a DataSource config)

// import mongoose from 'mongoose'
// import { ActivityEvent } from '../models/activity-event.model.js'

// async function ensureActivityEventIndexes(): Promise<void> {
//   const indexes = await ActivityEvent.collection.indexes()
//   const sourceKeyIndex = indexes.find(
//     (index) => index.name === 'userId_1_sourceKey_1',
//   )

//   if (
//     sourceKeyIndex?.unique &&
//     sourceKeyIndex.sparse &&
//     !sourceKeyIndex.partialFilterExpression
//   ) {
//     await ActivityEvent.collection.dropIndex('userId_1_sourceKey_1')
//   }

//   await ActivityEvent.createIndexes()
// }

// export async function connectToDatabase(): Promise<void> {
//   const uri = process.env.MONGODB_URI

//   if (!uri) {
//     throw new Error('MONGODB_URI is missing in the environment variables.')
//   }

//   await mongoose.connect(uri, {
//     // Keep the TCP socket alive so Atlas free-tier doesn't drop idle connections
//     // with an SSL "tlsv1 alert internal error" (alert 80) after ~30 s of inactivity.
//     socketTimeoutMS: 45_000,
//     serverSelectionTimeoutMS: 10_000,
//     // Mongoose reconnects automatically after a dropped connection.
//     heartbeatFrequencyMS: 10_000,
//     maxPoolSize: 10,
//   })

//   await ensureActivityEventIndexes()
//   console.log('Connected to MongoDB successfully.')
// }

// Mobile and Vercel Deploy Ready

// <- connects to MongoDB (like a DataSource config)

import mongoose from 'mongoose'
import { ActivityEvent } from '../models/activity-event.model.js'

async function ensureActivityEventIndexes(): Promise<void> {
  const indexes = await ActivityEvent.collection.indexes()
  const sourceKeyIndex = indexes.find(
    (index) => index.name === 'userId_1_sourceKey_1',
  )

  if (
    sourceKeyIndex?.unique &&
    sourceKeyIndex.sparse &&
    !sourceKeyIndex.partialFilterExpression
  ) {
    await ActivityEvent.collection.dropIndex('userId_1_sourceKey_1')
  }

  await ActivityEvent.createIndexes()
}

let connecting: Promise<void> | null = null

/**
 * Opens the MongoDB connection once per process and reuses it afterwards.
 *
 * A long-running host (local, Railway) calls this once from server.ts. A serverless
 * host (Vercel) calls it from a middleware on every request, so it must be idempotent:
 * a warm instance reuses the open connection instead of dialling Atlas again.
 */
export function connectToDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) return Promise.resolve()

  connecting ??= openConnection().catch((error: unknown) => {
    // Do not cache a failure, or one bad cold start would poison the instance.
    connecting = null
    throw error
  })

  return connecting
}

async function openConnection(): Promise<void> {
  const uri = process.env.MONGODB_URI

  if (!uri) {
    throw new Error('MONGODB_URI is missing in the environment variables.')
  }

  await mongoose.connect(uri, {
    // Keep the TCP socket alive so Atlas free-tier doesn't drop idle connections
    // with an SSL "tlsv1 alert internal error" (alert 80) after ~30 s of inactivity.
    socketTimeoutMS: 45_000,
    serverSelectionTimeoutMS: 10_000,
    // Mongoose reconnects automatically after a dropped connection.
    heartbeatFrequencyMS: 10_000,
    // Many serverless instances share Atlas's free-tier connection cap, so keep each small.
    maxPoolSize: process.env.VERCEL ? 5 : 10,
  })

  // Index maintenance is a deploy-time job; repeating it on every serverless cold start
  // only slows the first request.
  if (!process.env.VERCEL) {
    await ensureActivityEventIndexes()
  }

  console.log('Connected to MongoDB successfully.')
}
