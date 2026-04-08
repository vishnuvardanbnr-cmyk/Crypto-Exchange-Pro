import { Router, type IRouter } from "express";
import healthRouter from "./health";
import pricesRouter from "./prices";
import earnRouter from "./earn";
import orderbookRouter from "./orderbook";
import supportRouter from "./support";

const router: IRouter = Router();

router.use(healthRouter);
router.use(pricesRouter);
router.use(earnRouter);
router.use(orderbookRouter);
router.use(supportRouter);

export default router;
