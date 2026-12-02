import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { existsSync } from "node:fs";
import { config } from "./config.js";
import { HttpError } from "./http-errors.js";
import { registerAuth } from "./plugins/auth.js";
import { registerRoutes } from "./routes.js";
import { runMigrations } from "./migrate.js";
import { validateProductionSecurity } from "./security/validate-production.js";
import { SESSION_COOKIE } from "./plugins/auth.js";

async function bootstrap() {
  validateProductionSecurity();

  if (process.env.RUN_MIGRATIONS !== "false") {
    await runMigrations();
  }

  const app = Fastify({
    logger: {
      level: config.isProduction ? "info" : "debug",
      redact: [
        "req.headers.authorization",
        "req.headers.cookie",
        "req.body.password",
        "req.body.clientSecret",
        "req.body.senha",
      ],
    },
    trustProxy: config.trustProxy,
    bodyLimit: 256 * 1024,
  });

  await registerAuth(app);

  await app.register(helmet, {
    contentSecurityPolicy: config.isProduction
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
            fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
            imgSrc: ["'self'", "data:"],
            connectSrc: ["'self'"],
            frameAncestors: ["'none'"],
            baseUri: ["'self'"],
            formAction: ["'self'"],
          },
        }
      : false,
    crossOriginEmbedderPolicy: false,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  });

  await app.register(rateLimit, {
    global: true,
    max: config.isProduction ? 400 : 600,
    timeWindow: "1 minute",
    keyGenerator: (req) => {
      const raw = req.cookies[SESSION_COOKIE];
      if (raw) {
        try {
          const unsigned = req.unsignCookie(raw);
          if (unsigned.valid && unsigned.value) {
            const decoded = req.server.jwt.verify<{ sub: string }>(unsigned.value);
            return `user:${decoded.sub}`;
          }
        } catch {
          /* cookie inválido — cai no IP */
        }
      }
      return req.ip;
    },
    allowList: (req) => req.url === "/api/health",
  });

  await app.register(cors, {
    origin(origin, cb) {
      if (!origin) {
        cb(null, true);
        return;
      }
      if (config.corsOrigins.includes(origin)) {
        cb(null, true);
        return;
      }
      if (!config.isProduction) {
        cb(null, true);
        return;
      }
      cb(new Error("Origem CORS não permitida."), false);
    },
    credentials: true,
  });

  await app.register(multipart, {
    limits: { fileSize: 10 * 1024 * 1024 },
  });

  app.setErrorHandler((error, _req, reply) => {
    const status =
      error instanceof HttpError
        ? error.statusCode
        : typeof (error as { statusCode?: number })?.statusCode === "number"
          ? (error as { statusCode: number }).statusCode
          : 400;
    if (status >= 500) {
      app.log.error(error);
    }
    const message =
      status >= 500 && config.isProduction
        ? "Erro interno do servidor."
        : error instanceof Error
          ? error.message
          : "Erro interno";
    if (!reply.sent) reply.status(status).send({ message });
  });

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