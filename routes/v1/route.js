// /src/routes/v1/index.js
const express = require("express");
const positionRoutes = require("./positionRoutes");
const selectedStockRouter = require("./selectedStocksRouter");

const ladderRouter = require("./ladderRoutes");
const temporaryRouter = require("./temporaryRoutes");
const orderRouter = require("./orderRoutes");
const orderTradeRouter = require("./orderTradeRoutes");
const smartApiRouters = require("./smartApiRoutes.js");
const accountRouter = require("./accountRoutes");
const searchRouter = require("./searchRoutes");
const userSettingRouter = require("./userSettingsRoutes.js");
const tradeRouter = require("./tradeRoutes.js");
const healthRouter = require("./healthRouter.js");
const positionRouter = require("./positionRoutes.js");
const simulationRouter = require("./simulationRoutes.js");
const activityRouter = require("./activityRoutes.js");
const whatsAppRouter = require("./whatsAppRoutes.js");
const upstocksRouter = require("./upstocksRoutes.js");
const iiflRouter = require("./iiflRoutes.js");
const kotakNeoRouter = require("./kotakNeoRoutes.js");
const dhanHqRouter = require("./dhanHqRoutes.js");
const iciciBreezeRouter = require("./iciciRoutes.js");
const historicalDataRoutes = require("./historicalDataRoutes.js");
const sharkhanRouter = require("./sharkhanRoutes.js");
const shoonyaRouter = require("./shoonyaRoutes.js")
const profitMartRouter=require("./profitmartRoutes.js")
const analyticsRoutes = require("./analyticsRoutes.js");
const websocketRouter = require("./websocketRoutes.js");
const smcRouter = require("./smcRoutes.js");
const fivePaisaRouter = require("./5paisaRoutes.js");
const applicationTestViaCronRouter = require("./applicationTestViaCronRoutes.js");
const angelOneRouter = require("./angelOneRoutes.js");
const subBrokerRouter = require("./subBrokerRoutes.js");
const { watch } = require("fs");
const watchListRouter = require("./watchListRoutes.js");
const userStockInUsedRouter = require("./userStockInUsedRoutes.js");
const latestPriceRouter = require("./latestPriceRoutes.js");
const cron = require("../cron/cronRoutes.js");
const appConfigRouter = require("./appConfigRoutes.js");
const { brokerAgentRouter } = require("../brokerAgent/brokerAgentRoutes.js");
const {
  brokerCustomerAgentRouter,
} = require("../brokerCustomerAgent/brokerCustomerAgentRoutes.js");
const { recentRunRouter } = require("./recentRunRoutes.js");
const stockParameterRecommendationRouter = require("./stockParameterRecommendationRoutes.js");

const adminRouter = require("./adminRoutes.js");
const { withdrawFundsRoute } = require("./withdrawFundsRoutes.js");
const profileRouter = require("./profileRoutes.js");
const { isAuthenticated } = require("../../controllers/authentication.js");
const { verifyUserToken } = require("../../middleware/authLoginMiddleware.js");
const contactSupportRouter = require("./contactSupportRoutes.js");
const { getRazorpayPlans, initiateRazorpayOrder, verifyRazorpayPayment } = require("../../controllers/subscription/subscription.js");
const subscriptionRoutes = require("./subscriptionRoutes.js");
const { reminderRouter } = require("./reminderRoutes.js");
const zerodhaRouter = require("./zerodhaRoutes.js");

const router = express.Router();
router.use("/", historicalDataRoutes);
router.use("/", smartApiRouters);
router.use("/", healthRouter);
//midleware

//

//broker apis
// <<<<<<< chaitanya
router.use("/", angelOneRouter);
router.use("/", shoonyaRouter);
router.use("/", zerodhaRouter);
router.use("/", profitMartRouter);
router.use("/", upstocksRouter);
router.use("/", iiflRouter);
router.use("/", kotakNeoRouter);
router.use("/", dhanHqRouter);
router.use("/", iciciBreezeRouter);
router.use("/", sharkhanRouter);
router.use("/", smcRouter);
router.use("/", fivePaisaRouter);
router.use("/", cron);
router.use("/", subBrokerRouter);
// =======
// router.use("/", upstocksRouter);
// router.use("/", iiflRouter);
// router.use("/", kotakNeoRouter);
// router.use("/", iciciBreezeRouter);
// >>>>>>> master

// static health point

//payment gateway for subscription
router.use("/", appConfigRouter);

// router.use('/users', userRoutes);
// router.use('/positions', positionRoutes);

//analytics routers
router.use("/", analyticsRoutes); //here is the code

//websocket routers
router.use("/", websocketRouter);

//application test crons
router.use("/cron", applicationTestViaCronRouter);

//agent apis
router.use("/", brokerAgentRouter);
router.use("/", brokerCustomerAgentRouter);

//recent run
router.use("/", recentRunRouter);

//parameters recommendation

router.use("/", temporaryRouter);

router.use("/", profileRouter);
router.use("/", searchRouter);
router.use("/", adminRouter);
// contains verification token
router.use("/user", verifyUserToken, isAuthenticated);
router.use("/", reminderRouter)
router.use("/", contactSupportRouter);
router.use("/", userSettingRouter);
router.use("/", accountRouter);
router.use("/", stockParameterRecommendationRouter);
router.use("/", ladderRouter);

router.use("/", selectedStockRouter);
router.use("/", userStockInUsedRouter);
router.use("/", watchListRouter);
router.use("/", subscriptionRoutes);
router.get("/user/subscription/plans", getRazorpayPlans);
router.post("/user/subscription/create-order", initiateRazorpayOrder);
router.post("/user/subscription/verify-payment", verifyRazorpayPayment);


// https://dqwh49qv-3000.inc1.devtunnels.ms/api/v1/user/subscription/plans
router.use("/", latestPriceRouter);

router.use("/", orderRouter);
router.use("/", orderTradeRouter);
router.use("/", tradeRouter);
router.use("/", positionRouter);
router.use("/", simulationRouter);
router.use("/", activityRouter);
router.use("/", whatsAppRouter);
router.use("/", watchListRouter);

router.use("/", withdrawFundsRoute);

module.exports = { router };
