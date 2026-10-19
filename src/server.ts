// entry point, like main() + @SpringBootApplication

import 'dotenv/config'
import app from './app.js'
import { connectToDatabase } from './config/database.js';

const PORT = Number(process.env.PORT) || 5000;

// Application starts only after the database connection succeeds

async function startServer(): Promise<void> {
  await connectToDatabase();

  app.listen(PORT, () => {
  console.log(`Pennywise API running on port ${PORT}`);
});
}

startServer().catch((error: unknown) => {
  console.error('Error starting the server:', error);
  process.exit(1); 
});

