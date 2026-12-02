import http from 'http';
import { assertProductionEnv, env, geminiEnabled, cloudinaryEnabled } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSockets } from './sockets/index.js';
import { logger } from './utils/logger.js';

async function main() {
  if (env.isProd) assertProductionEnv();
  await connectDB();
  logger.info('MongoDB connected');
  const app = createApp();
  const server = http.createServer(app);
  initSockets(server);
  server.listen(env.port, () => {
    logger.info(`Fluento API running on http://localhost:${env.port}`);
    logger.info(`AI: ${geminiEnabled() ? `Gemini (${env.gemini.model})` : env.gemini.demoMode ? 'DEMO MODE (labelled sample data)' : 'NOT CONFIGURED (set GEMINI_API_KEY)'}`);
    logger.info(`Storage: ${cloudinaryEnabled() ? 'Cloudinary' : 'local disk (uploads/)'} | Email: ${env.email.provider}`);
  });

  const shutdown = (sig) => {
    logger.info(`${sig} received, shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error(`Failed to start server: ${err.message}`);
  process.exit(1);
});
