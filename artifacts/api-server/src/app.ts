import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { initTradableCoins, initP2P, initNotifications, initAdminUsers } from "./lib/db";

initTradableCoins().catch((e) => logger.error(e, "initTradableCoins failed"));
initP2P().catch((e) => logger.error(e, "initP2P failed"));
initNotifications().catch((e) => logger.error(e, "initNotifications failed"));
initAdminUsers().catch((e) => logger.error(e, "initAdminUsers failed"));

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
