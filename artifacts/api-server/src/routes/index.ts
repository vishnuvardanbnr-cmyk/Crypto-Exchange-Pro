import { Router, type IRouter } from "express";
import healthRouter from "./health";
import pricesRouter from "./prices";
import earnRouter from "./earn";
import orderbookRouter from "./orderbook";
import supportRouter from "./support";
import klinesRouter from "./klines";
import binanceRouter from "./binance";
import krakenRouter from "./kraken";
import walletRouter from "./wallet";
import adminWalletRouter from "./adminWallet";

const router: IRouter = Router();

router.use(healthRouter);
router.use(pricesRouter);
router.use(earnRouter);
router.use(orderbookRouter);
router.use(supportRouter);
router.use(klinesRouter);
router.use(binanceRouter);
router.use(krakenRouter);
router.use(walletRouter);
router.use(adminWalletRouter);

export default router;
