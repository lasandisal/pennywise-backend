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

export async function connectToDatabase(): Promise<void> {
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
    maxPoolSize: 10,
  })

  await ensureActivityEventIndexes()
  console.log('Connected to MongoDB successfully.')
}