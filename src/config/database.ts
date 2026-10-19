// <- connects to MongoDB (like a DataSource config)

import mongoose from "mongoose";

export async function connectToDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI;

  if(!uri) {
    throw new Error("MONGODB_URI is missing in the environment variables.");
  }

  await mongoose.connect(uri)

  console.log("Connected to MongoDB successfully.");
}