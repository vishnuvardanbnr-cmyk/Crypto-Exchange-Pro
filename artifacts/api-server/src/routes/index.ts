import { Router, type IRouter } from "express";
import healthRouter from "./health";
import pricesRouter from "./prices";
import earnRouter from "./earn";
import orderbookRouter from "./orderbook";

const router: IRouter = Router();

router.use(healthRouter);
router.use(pricesRouter);
router.use(earnRouter);
router.use(orderbookRouter);

export default router;
