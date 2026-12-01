import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { existsSync } from "node:fs";
import { config } from "./config.js";
import { registerAuth } from "./plugins/auth.js";
import { registerRoutes } from "./routes.js";
import { runMigrations } from "./migrate.js";

async function bootstrap() {
  if (process.env.RUN_MIGRATIONS !== "false") {
    await runMigrations();
  }

  const app = Fastify({
    logger: true,
    trustProxy: true,
  });

  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  await app.register(multipart, {
    limits: { fileSize: 10 * 1024 * 1024 },
  });

  app.setErrorHandler((error, _req, reply) => {
    app.log.error(error);
    const message = error instanceof Error ? error.message : "Erro interno";
    reply.status(400).send({ message });
  });

  await registerAuth(app);
  await registerRoutes(app);

  if (existsSync(config.webDist)) {
    await app.register(fastifyStatic, {
      root: config.webDist,
      prefix: "/",
    });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api")) {
        reply.code(404).send({ error: "Not found" });
        return;
      }
      void reply.sendFile("index.html");
    });
  } else {
    app.log.warn({ path: config.webDist }, "Web dist não encontrado");
  }

  await app.listen({ port: config.port, host: config.host });
  app.log.info(`minhaCBS API em http://${config.host}:${config.port}`);
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});