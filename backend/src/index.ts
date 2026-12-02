import { app } from './app';
import { pool, testDatabaseConnection } from './config/db';
import { env } from './config/env';

async function startServer(): Promise<void> {
  await testDatabaseConnection();
  const server = app.listen(env.PORT, () => {
    console.log(`Sweety backend listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (): Promise<void> => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}

startServer().catch((err: unknown) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
