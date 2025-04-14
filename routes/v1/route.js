// /src/routes/v1/index.js
const express = require("express");
const positionRoutes = require("./positionRoutes");
const selectedStockRouter = require("./selectedStocksRouter");
const ladderRouter = require("./ladderRoutes");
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
const contanctSupportRouter = require("./contactSupportRoutes.js");
const upstocksRouter = require("./upstocksRoutes.js");
const iiflRouter = require("./iiflRoutes.js");
const kotakNeoRouter = require("./kotakNeoRoutes.js");
const dhanHqRouter = require("./dhanHqRoutes.js");
const iciciBreezeRouter = require("./iciciRoutes.js");
const subscriptionRouter = require("./subscriptionRoutes.js");
const historicalDataRoutes = require("./historicalDataRoutes.js");
const sharkhanRouter = require("./sharkhanRoutes.js");
const analyticsRoutes = require("./analyticsRoutes.js");
const websocketRouter = require("./websocketRoutes.js");
const smcRouter = require("./smcRoutes.js");
const fivePaisaRouter = require("./5paisaRoutes.js");
const applicationTestViaCronRouter = require("./applicationTestViaCronRoutes.js");
const angelOneRouter = require("./angelOneRoutes.js");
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
const {
  handleWebsocket,
} = require("../../controllers/websocket/websocketController.js");
const adminRouter = require("./adminRoutes.js");

const router = express.Router();

router.use("/", userSettingRouter);
router.use("/", adminRouter);
router.use("/", searchRouter);
router.use("/", selectedStockRouter);
router.use("/", userStockInUsedRouter);
router.use("/", watchListRouter);
router.use("/", accountRouter);
router.use("/", smartApiRouters);
router.use("/", latestPriceRouter);
router.use("/", healthRouter);
//midleware

router.use("/", ladderRouter);
router.use("/", orderRouter);
router.use("/", orderTradeRouter);
router.use("/", tradeRouter);
router.use("/", positionRouter);
router.use("/", simulationRouter);
router.use("/", activityRouter);
router.use("/", whatsAppRouter);
router.use("/", watchListRouter);

//
router.use("/", contanctSupportRouter);

//broker apis
// <<<<<<< chaitanya
router.use("/", angelOneRouter);
router.use("/", upstocksRouter);
router.use("/", iiflRouter);
router.use("/", kotakNeoRouter);
router.use("/", dhanHqRouter);
router.use("/", iciciBreezeRouter);
router.use("/", sharkhanRouter);
router.use("/", smcRouter);
router.use("/", fivePaisaRouter);
router.use("/", cron);
// =======
// router.use("/", upstocksRouter);
// router.use("/", iiflRouter);
// router.use("/", kotakNeoRouter);
// router.use("/", iciciBreezeRouter);
// >>>>>>> master

// static health point

//payment gateway for subscription
router.use("/", appConfigRouter);
router.use("/", subscriptionRouter);

router.use("/", historicalDataRoutes);
// router.use('/users', userRoutes);
// router.use('/positions', positionRoutes);

//analytics routers
router.use("/", analyticsRoutes);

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
router.use("/", stockParameterRecommendationRouter);

router.use("/start-market-function", async (req, res) => {
  try {
    console.log("here is the start market function");

    await handleWebsocket(908, true);
    res
      .status(200)
      .json({ message: "market for you function has been started" });
  } catch (error) {
    res.status(400).json({ error: error });
  }
});
router.use("/", (req, res) => {
  res.status(200).json({ message: "UAT Server is healthy..." });
});

module.exports = { router };
