import { once } from "node:events";

import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { ConfigError, loadEnv } from "./config/env.js";
import { MESSAGE } from "./constants/index.js";
import { initializeIndexes } from "./repositories/index.js";

async function startServer(): Promise<void> {
  const { port, mongodbUri, frontendOrigin, jwt } = loadEnv();

  await connectDatabase(mongodbUri);

  await initializeIndexes();
  const server = createApp(frontendOrigin, jwt).listen(port);
  await once(server, "listening");
  console.info(MESSAGE.SERVER_LISTENING, port);
}

startServer().catch((error: unknown) => {
  console.error(error instanceof ConfigError ? error.message : MESSAGE.STARTUP_FAILED);
  process.exit(1);
});
