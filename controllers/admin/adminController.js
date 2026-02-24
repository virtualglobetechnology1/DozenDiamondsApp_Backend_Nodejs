const {
  errorResponse,
  successResponse,
  BadRequestError,
  InternalServerError,
} = require("../errorhandler/responseHandler.js");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion.js");
const { dd_registrations } = require("../../util/associations.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel.js");
const { dd_trades } = require("../../models/trade/tradeModels.js");
const { dd_positions } = require("../../models/position/positionModels.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");
const {
  customCsvFunctionForBackupUsersTbl,
  extraCashGenerator,
} = require("./adminMethods.js");
const { Op } = require("sequelize");
const {
  fetchDefaultBuySellQtyOfLadder,
  fetchLadderStepSize,
} = require("../reuse/reuseable2Methods.js");
const {
  fetchLadderQuantity,
  getSimulatedCurrentPriceWithTickerAndTickerId,
} = require("../reuse/reusableMethods.js");
const {
  fetchAllOpenOrderOfByLadId,
  handleLimitOrders,
  cancelGTTRealOrder,
  cancelRealOrder,
  updateOrderPerformanceParameters,
  updateCumulativeExtraCashGenerated,
} = require("../order/orderMethods.js");
const { checkWithPrice } = require("../order/orderGenerationMethods.js");
const {
  handleLimitOrdersValidations,
} = require("../order/orderValidationMethods.js");
const { createLadderName } = require("../ladder/ladderMethods.js");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel.js");
const { dd_user_activity } = require("../../models/Activity/activityModel.js");

const { create_user_activity } = require("../activity/activityMethods.js");
const { reduceOrderExtremeOrderNotExecuted } = require("../websocket/angelOneWebSocket/brokerWebSocketService.js");
const { findPreviousTradeId } = require("../trade/tradeMethods.js");

const { system_constants } = require("../../models/system/systemConstants.js");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel.js");
const { isOrderAlreadyExistInRedis } = require("../order/orderBookRedis.js");
const { redisOptions } = require("../../util/redisConfig.js");
const { Redis } = require("ioredis");
const redis = new Redis(redisOptions);


const backupTableById = async (req, res) => {
  try {
    const userId = req?.body?.userId;

    if (!userId) {
      throw new BadRequestError("userId is required...");
    }

    const backupLadder = await dd_ladders_implementation.findAll({
      where: { lad_user_id: userId, isDeleteLadImp: false },
      raw: true,
    });
    const backupAccount = await dd_user_account_details.findAll({
      where: { account_user_id: userId, isAccountDetailsDeleted: false },
      raw: true,
    });
    const backupOrders = await dd_orders.findAll({
      where: { order_user_id: userId, isDeletedOrders: false },
      raw: true,
    });
    const backupTrades = await dd_trades.findAll({
      where: { trade_user_id: userId, isDeleteTrade: false },
      raw: true,
    });
    const backupPosition = await dd_positions.findAll({
      where: { postn_user_id: userId, isDeletedPosition: false },
      raw: true,
    });
    const backupUserStock = await dd_user_stock.findAll({
      where: { user_id: userId, isDeleteUserStock: false },
      raw: true,
    });
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: userId },
      raw: true,
      attributes: ["reg_username"],
    });

    // backup ladder order account trades position
    const accountData = backupAccount.map((account, index) => {
      account.sr_no = index + 1;
      return account;
    });

    const ladderData = backupLadder.map((ladder, index) => {
      ladder.sr_no = index + 1;
      return ladder;
    });
    const ordersData = backupOrders.map((order, index) => {
      order.sr_no = index + 1;
      return order;
    });
    const tradesData = backupTrades.map((trade, index) => {
      trade.sr_no = index + 1;
      return trade;
    });
    const positionData = backupPosition.map((postn, index) => {
      postn.sr_no = index + 1;
      return postn;
    });

    const userStockData = backupUserStock.map((user_stock, index) => {
      user_stock.sr_no = index + 1;
      return user_stock;
    });
    // const finalResult = [ accountData, ladderData, ordersData, tradesData, positionData, userStockData]
    const finalResult = [
      { title: "User Account", data: accountData },
      { title: "Ladder data", data: ladderData },
      { title: "Order data", data: ordersData },
      { title: "Trade data", data: tradesData },
      { title: "Position data", data: positionData },
      { title: "User stocks data", data: userStockData },
    ];

    const csv_name = `Backing up ${userDetails.reg_username
      } table data at ${new Date().toLocaleString()}`;

    await customCsvFunctionForBackupUsersTbl(
      finalResult,
      userId,
      csv_name,
      res
    );
    return successResponse(
      res,
      200,
      `${userDetails.reg_username} data backup successfully`
    );
  } catch (error) {
    // console.log(err);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while backupTableById."
      ),
      req.url
    );
  }
};

const modifyTableByLadderId = async (req, res) => {
  try {
    const lad_id = req?.body?.lad_id;

    if (!lad_id) {
      throw new BadRequestError("lad_id is required...");
    }
    // const ladderIds =  [
    //   4975, 4976,
    //   4978, 4980,
    //   4981, 4982,
    //   5099
    // ];
    // 21.66
    const ladder = await dd_ladders_implementation.findOne({
      where: { lad_id: lad_id },
      raw: true,
      attributes: ["lad_id", "lad_step_size"],
    });
    // const ladder = await dd_ladders_implementation.findAll({ where: { isDeleteLadImp: false, lad_id: { [Op.in]: ladderIds }, }, raw: true, attributes: ["lad_id", "lad_step_size"] });
    await extraCashGenerator(ladder.lad_id);
    return successResponse(res, 200, `extra cash updated successfully`);
    return;

    const all_orders = await dd_orders.findAll({
      where: {
        order_ladder_id: ladder.lad_id,
        isDeletedOrders: false,
        order_status: "CLOSED",
      },
      raw: true,
      attributes: [
        "order_execution_price",
        "order_id",
        "order_status",
        "order_open_price",
        "order_units",
        "order_cash_gain",
      ],
    });
    if (all_orders.length > 0) {
      const initialOrder = all_orders[0];
      const executedPrice = initialOrder.order_execution_price;
      if (
        convertToUnits(executedPrice) == 0 &&
        initialOrder.order_status == "CLOSED"
      ) {
        const calculateCashGain = -(
          convertToUnits(initialOrder.order_units) *
          convertToCurrency(initialOrder.order_open_price)
        );
        await dd_orders.update(
          {
            order_execution_price: initialOrder.order_open_price,
            order_cash_gain: calculateCashGain,
          },
          { where: { order_id: initialOrder.order_id } }
        );
        // const updatedOrder = await dd_orders.findOne({ where: { order_id: initialOrder.order_id }, raw: true });
        await extraCashGenerator(ladder.lad_id);
        return successResponse(
          res,
          200,
          "Ladder extra cash successfully updated."
        );
      }
    }

    // await extraCashGenerator(ladder.lad_id);

    // console.log("ladderIds", ladderIds);
    // console.log("countInitialExtraCashOrderIs0", countInitialExtraCashOrderIs0);
  } catch (err) {
    // console.log(err);
    return errorResponse(
      res,
      new InternalServerError(
        err.message,
        500,
        "An unexpected error occurred while backupTableById."
      ),
      req.url
    );
  }
};

const deleteLadderByLadId = async (req, res) => {
  try {
    const lad_id = req?.body?.lad_id;

    if (!lad_id) {
      throw new BadRequestError("lad_id is required...");
    }

    const ladder = await dd_ladders_implementation.findByPk(lad_id);

    // delete ladder
    await dd_ladders_implementation.update(
      { lad_deleted: 1, lad_status: "INACTIVE", isDeleteLadImp: 1 },
      { where: { lad_id: lad_id } }
    );

    // delete orders
    await dd_orders.update(
      { isDeletedOrders: 1 },
      { where: { order_ladder_id: lad_id } }
    );

    // delete trade
    await dd_trades.update(
      { isDeleteTrade: 1 },
      { where: { trade_ladder_id: lad_id } }
    );

    // delete position
    await dd_positions.update(
      { postn_position_status: "CLOSED", isDeletedPosition: 1 },
      { where: { postn_id: ladder.lad_position_id } }
    );

    return successResponse(res, 200, "ladder deleted successfully...");
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred in deleteLadderByLadId."
      ),
      req.url
    );
  }
};

const softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated = async (
  req,
  res
) => {
  try {
    const lad_id = req?.body?.lad_id;

    if (!lad_id) {
      throw new BadRequestError("lad_id is required...");
    }
    const ladder = await dd_orders.findByPk(lad_id, { raw: true });

    const orders = await dd_orders.findAll({
      where: { order_ladder_id: lad_id, isDeletedOrders: false },
      raw: true,
    });
    // fetch initial order & check it's executed price is 0 ?
    if (orders.length > 0) {
      const initialOrder = orders[0];

      if (
        convertToCurrency(initialOrder.order_extra_cash_generated) < 0 &&
        initialOrder.order_status == "CLOSED"
      ) {
        const createOrderToDeleteList = [];
        createOrderToDeleteList.push(initialOrder);

        let orderIdToFindNextOrder = initialOrder.order_id;
        let findNextOrder = await dd_orders.findAll({
          where: { previous_ladder_order_id: orderIdToFindNextOrder },
          raw: true,
        });
        let isExecutedOrder = true;

        while (isExecutedOrder) {
          isExecutedOrder = false;
          if (findNextOrder.length > 0) {
            for (const order of findNextOrder) {
              createOrderToDeleteList.push(order);
              if (order.order_status == "CLOSED") {
                isExecutedOrder = true;
                orderIdToFindNextOrder = order.order_id;
                findNextOrder = await dd_orders.findAll({
                  where: { previous_ladder_order_id: orderIdToFindNextOrder },
                  raw: true,
                });
              }
            }
          } else {
            isExecutedOrder = false;
          }
        }

        // delete all the orders in createOrderToDeleteList
        await Promise.all(
          createOrderToDeleteList.map(async (orderToDelete) => {
            await dd_orders.update(
              { isDeletedOrders: true },
              { where: { order_id: orderToDelete.order_id } }
            );
          })
        );

        const ordersList = await dd_orders.findAll({
          where: { order_ladder_id: lad_id, isDeletedOrders: false },
          raw: true,
        });

        const orderListToNotDelete = new Set();
        let lastExecutedOrder = {};
        for (const order of ordersList) {
          if (order.order_status == "CLOSED") {
            const orderToNotDelete = await dd_orders.findAll({
              attributes: ["order_id"],
              where: {
                previous_ladder_order_id: order.order_id,
                isDeletedOrders: false,
              },
              raw: true,
            });
            orderListToNotDelete.add(order.order_id);
            lastExecutedOrder = order;
            if (orderToNotDelete.length >= 2) {
              orderListToNotDelete.add(
                ...orderToNotDelete.map((order) => order.order_id)
              );
            }
          }
        }

        // soft delete order
        if (lastExecutedOrder) {
          const findNextOpenOrder = await dd_orders.findAll({
            attributes: ["order_id"],
            where: {
              previous_ladder_order_id: lastExecutedOrder.order_id,
              order_status: "OPEN",
            },
            raw: true,
          });

          if (findNextOpenOrder.length < 2) {
            await dd_orders.update(
              { isDeletedOrders: true },
              {
                where: {
                  order_id: {
                    [Op.notIn]: [...orderListToNotDelete],
                    order_ladder_id: lad_id,
                  },
                },
              }
            );
            if (lastExecutedOrder.order_type == "BUY") {
              const tradeDetails = await dd_trades.findOne({
                where: {
                  trade_status: "UNSETTLED",
                  trade_type: "BUY",
                },
                order: [["trade_id", "DESC"]],
              });

              const createdTradeDetails = { status: true, data: tradeDetails };

              const ladderDefaultBuySellQty =
                await fetchDefaultBuySellQtyOfLadder(
                  lastExecutedOrder.order_ladder_id
                );

              const ladderStepSize = await fetchLadderStepSize(
                lastExecutedOrder.order_ladder_id
              );

              const ladderQuantity = await fetchLadderQuantity(
                lastExecutedOrder.order_ladder_id
              );

              const tickerActualPrice =
                await getSimulatedCurrentPriceWithTickerAndTickerId(
                  lastExecutedOrder.order_ticker_id,
                  lastExecutedOrder.order_user_id,
                  lastExecutedOrder.order_trading_mode
                );
              const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
                lastExecutedOrder.order_ladder_id,
                lastExecutedOrder.order_id,
                "BUY",
                res
              );

              let price = null;
              if (ladder.lad_trading_mode == "SIMULATION-PAPER") {
                price = tickerActualPrice[0].us_simulated_price;
              } else if (ladder.lad_trading_mode == "REALTIME-PAPER") {
                price = tickerActualPrice[0].us_ltp_provided_by_broker;
              } else if (ladder.lad_trading_mode == "REAL") {
                price = tickerActualPrice[0].us_ltp_provided_by_broker;
              }

              const result = await checkWithPrice(
                convertToCurrency(price),
                ladderQuantity,
                ladderOpenOrderDetails.sellPrice,
                ladderOpenOrderDetails.buyPrice,
                Math.abs(ladderOpenOrderDetails.sellQty),
                ladderOpenOrderDetails.buyQty,
                ladderStepSize,
                ladderDefaultBuySellQty
              );

              if (createdTradeDetails.status == true) {
                if (result[4] == true) {
                  const limitOrderBuyPrice = result[2];
                  const limitOrderBuyQty = result[3];
                  const limitOrderSellPrice = result[0];
                  const limitOrderSellQty = result[1];

                  const orderValidationDetails =
                    await handleLimitOrdersValidations(
                      lastExecutedOrder.order_id,
                      lastExecutedOrder.order_user_id,
                      limitOrderBuyPrice,
                      limitOrderBuyQty,
                      limitOrderSellPrice,
                      limitOrderSellQty,
                      res
                    );

                  await handleLimitOrders(
                    lastExecutedOrder.order_id,
                    lastExecutedOrder.order_user_id,
                    createdTradeDetails.data.trade_id,
                    limitOrderBuyPrice,
                    limitOrderBuyQty,
                    limitOrderSellPrice,
                    limitOrderSellQty,
                    orderValidationDetails.tradesToSettle,
                    res
                  );
                }
              }
            } else if (lastExecutedOrder.order_type == "SELL") {
              const previousTradeId = await dd_trades.findOne({
                where: {
                  trade_status: "UNSETTLED",
                  trade_type: "BUY",
                },
                order: [["trade_id", "DESC"]],
              });

              let ladderDefaultBuySellQty =
                await fetchDefaultBuySellQtyOfLadder(
                  lastExecutedOrder.order_ladder_id
                );

              const ladderStepSize = await fetchLadderStepSize(
                lastExecutedOrder.order_ladder_id
              );

              const ladderQuantity = await fetchLadderQuantity(
                lastExecutedOrder.order_ladder_id
              );

              const tickerActualPrice =
                await getSimulatedCurrentPriceWithTickerAndTickerId(
                  lastExecutedOrder.order_ticker_id,
                  lastExecutedOrder.order_user_id,
                  lastExecutedOrder.order_trading_mode
                );

              let price = null;
              if (tradingMode == "SIMULATION-PAPER") {
                price = tickerActualPrice[0].us_simulated_price;
              } else if (tradingMode == "REALTIME-PAPER") {
                price = tickerActualPrice[0].us_ltp_provided_by_broker;
              } else if (tradingMode == "REAL") {
                price = tickerActualPrice[0].us_ltp_provided_by_broker;
              }
              const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
                lastExecutedOrder.order_ladder_id,
                lastExecutedOrder.order_id,
                "SELL",
                res
              );

              const result = await checkWithPrice(
                convertToCurrency(price),
                ladderQuantity,
                ladderOpenOrderDetails.sellPrice,
                ladderOpenOrderDetails.buyPrice,
                Math.abs(ladderOpenOrderDetails.sellQty),
                ladderOpenOrderDetails.buyQty,
                ladderStepSize,
                ladderDefaultBuySellQty
              );

              if (result[4] == true) {
                const limitOrderBuyPrice = result[2];
                let limitOrderBuyQty = result[3];
                const limitOrderSellPrice = result[0];
                let limitOrderSellQty = result[1];

                const orderValidationDetails =
                  await handleLimitOrdersValidations(
                    lastExecutedOrder.order_id,
                    lastExecutedOrder.order_user_id,
                    limitOrderBuyPrice,
                    limitOrderBuyQty,
                    limitOrderSellPrice,
                    limitOrderSellQty,
                    res
                  );

                await handleLimitOrders(
                  lastExecutedOrder.order_id,
                  lastExecutedOrder.order_user_id,
                  previousTradeId,
                  limitOrderBuyPrice,
                  limitOrderBuyQty,
                  limitOrderSellPrice,
                  limitOrderSellQty,
                  orderValidationDetails.tradesToSettle,
                  res
                );
              }
            }

            await extraCashGenerator(ladder.lad_id);
          }
        }
      }
    }
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while soft Delete Wrong Orders When More Than One Initial Order Created."
      ),
      req.url
    );
  }
};

const createAnotherLadderForWronglyCreatedInitialOrder = async (req, res) => {
  try {
    const lad_id = req?.body?.lad_id;

    if (!lad_id) {
      throw new BadRequestError("lad_id is required...");
    }

    const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, {
      raw: true,
    });

    // find both initial order
    const findOrders = await dd_orders.findAll({
      where: { order_ladder_id: ladderDetails.lad_id, isDeletedOrders: false },
      raw: true,
    });

    if (findOrders.length < 2) {
      return successResponse(
        res,
        200,
        "No orders found to create new ladder..."
      );
    }

    const tp = ladderDetails.lad_target_price;

    const initialOrder1 = findOrders[0];
    await dd_orders.update(
      { order_extra_cash_generated: 0 },
      { where: { order_id: initialOrder1.order_id } }
    );
    const initialOrder2 = findOrders[1];

    const p1 = initialOrder1.order_open_price;
    const p2 = initialOrder2.order_open_price;

    const i1 = initialOrder1.order_units;
    const i2 = initialOrder2.order_units;

    const actualCashAlloc1 = convertToUnits(i1) * convertToCurrency(p1);
    const actualCashAlloc2 = convertToUnits(i2) * convertToCurrency(p2);

    const orderSize = ladderDetails.lad_default_buy_sell_quantity;
    const stepSize = ladderDetails.lad_step_size;
    const targetMultiplier = convertToCurrency(
      ladderDetails.target_price_multiplier
    );

    const numberOfStepsBelow1 = stepSize > 0 ? Math.floor(p1 / stepSize) : 0;
    const cashNeeded1 =
      (convertToCurrency(p1) / 2) *
      (convertToUnits(orderSize) * convertToUnits(numberOfStepsBelow1));
    const initialBuyCash1 = convertToUnits(i1) * convertToCurrency(p1);
    const actualBuyCash1 =
      convertToCurrency(initialBuyCash1) + convertToCurrency(cashNeeded1);
    const calculatedStepsAbove1 =
      convertToUnits(i1) / convertToUnits(orderSize);

    const ladderParametersLadder1 = {
      cashAssigned: Number(convertToCurrency(actualCashAlloc1).toFixed(2)),
      targetPriceMultiplier: Number(targetMultiplier.toFixed(2)),
      initialBuyPrice: Number(convertToCurrency(p1).toFixed(2)),
      targetPrice: Number(convertToCurrency(tp).toFixed(2)),
      initialBuyCash: Number(convertToCurrency(initialBuyCash1).toFixed(2)),
      initialBuyQuantity: convertToUnits(i1),
      actualBuyCash: Number(convertToCurrency(actualBuyCash1).toFixed(2)),
      orderSize: Number(convertToUnits(orderSize).toFixed(2)),
      calculatedStepsAbove: Number(
        convertToCurrency(calculatedStepsAbove1).toFixed(2)
      ),
      stepSize: Number(convertToCurrency(stepSize).toFixed(2)),
      numberOfStepsBelow: numberOfStepsBelow1,
      cashNeeded: Number(convertToCurrency(cashNeeded1).toFixed(2)),
      actualCashAllocated: Number(
        convertToCurrency(actualCashAlloc1).toFixed(2)
      ),
    };

    console.log("ladderParametersLadder1", ladderParametersLadder1);

    const numberOfStepsBelow2 = stepSize > 0 ? Math.floor(p2 / stepSize) : 0;
    const cashNeeded2 =
      (convertToCurrency(p2) / 2) *
      (convertToUnits(orderSize) * convertToUnits(numberOfStepsBelow2));
    const initialBuyCash2 = convertToUnits(i2) * convertToCurrency(p2);
    const actualBuyCash2 =
      convertToCurrency(initialBuyCash2) + convertToCurrency(cashNeeded2);
    const calculatedStepsAbove2 =
      convertToUnits(i2) / convertToUnits(orderSize);

    const ladderParametersLadder2 = {
      cashAssigned: Number(convertToCurrency(actualCashAlloc2).toFixed(2)),
      targetPriceMultiplier: Number(targetMultiplier.toFixed(2)),
      initialBuyPrice: Number(convertToCurrency(p2).toFixed(2)),
      targetPrice: Number(convertToCurrency(tp).toFixed(2)),
      initialBuyCash: Number(convertToCurrency(initialBuyCash2).toFixed(2)),
      initialBuyQuantity: convertToUnits(i2),
      actualBuyCash: Number(convertToCurrency(actualBuyCash2).toFixed(2)),
      orderSize: Number(convertToUnits(orderSize).toFixed(2)),
      calculatedStepsAbove: Number(calculatedStepsAbove2.toFixed(2)),
      stepSize: Number(convertToCurrency(stepSize).toFixed(2)),
      numberOfStepsBelow: numberOfStepsBelow2,
      cashNeeded: Number(convertToCurrency(cashNeeded2).toFixed(2)),
      actualCashAllocated: Number(
        convertToCurrency(actualCashAlloc2).toFixed(2)
      ),
    };

    console.log("ladderParametersLadder2", ladderParametersLadder2);

    // create ladder for ladderParametersLadder1
    const newLadderName = await createLadderName(
      ladderDetails.lad_user_id,
      ladderDetails.lad_ticker_id
    );
    const recentRun = await dd_recent_run.findOne({
      where: {
        user_id: ladderDetails.lad_user_id,
        trading_mode: ladderDetails.lad_trading_mode,
      },
    });
    const createdLadder1 = await dd_ladders_implementation.create({
      lad_user_id: ladderDetails.lad_user_id,
      lad_ticker: ladderDetails.lad_ticker,
      lad_name: newLadderName,
      lad_status: "ACTIVE",
      lad_cash_left: 0,
      lad_minimum_price: 0,
      lad_cash_gain: 0,
      lad_ticker_id: ladderDetails.lad_ticker_id,
      lad_exchange: ladderDetails.lad_exchange,
      lad_trading_mode: ladderDetails.lad_trading_mode,
      lad_cash_allocated: ladderParametersLadder1.actualCashAllocated,
      lad_initial_buy_quantity: ladderParametersLadder1.initialBuyQuantity,
      lad_default_buy_sell_quantity: ladderParametersLadder1.orderSize,
      lad_target_price: ladderParametersLadder1.targetPrice,
      lad_num_of_steps_above: ladderParametersLadder1.calculatedStepsAbove,
      lad_num_of_steps_below: ladderParametersLadder1.numberOfStepsBelow,
      lad_cash_needed: ladderParametersLadder1.cashNeeded,
      lad_initial_buy_price: ladderParametersLadder1.initialBuyPrice,
      lad_current_quantity: 0,
      lad_step_size: ladderParametersLadder1.stepSize,
      target_price_multiplier: ladderParametersLadder1.targetPriceMultiplier,
      continue_trading_after_hitting_target_price:
        ladderDetails.continue_trading_after_hitting_target_price,
      lad_cash_assigned: ladderParametersLadder1.cashAssigned,
      recent_run: recentRun?.dataValues?.recent_run_id,
    });
    // const createdLadder1 = await dd_ladders_implementation.findOne({
    //   where: { lad_id: 5302 },
    //   raw: true
    // });

    console.log("createdLadder1", createdLadder1);

    let ladderCurrQtyForLadder1 = 0;
    let ladderCurrQtyForLadder2 = 0;
    let no_of_orders_for_lad_1 = 0;
    let no_of_orders_for_lad_2 = 0;

    // update order position Id and trade for ladderParametersLadder1

    for (const order of findOrders) {
      try {
        if (order.order_status == "CLOSED") {
          ladderCurrQtyForLadder1 += order.order_units;
          no_of_orders_for_lad_1++;
        }
        if (!order.order_position_id || order.order_position_id == null) {
          if (order.order_status == "CLOSED") {
            ladderCurrQtyForLadder2 += order.order_units;
            no_of_orders_for_lad_2++;
          }
          await dd_orders.update(
            {
              order_position_id: ladderDetails.lad_position_id,
              order_ladder_id: createdLadder1.lad_id,
            },
            { where: { order_id: order.order_id } }
          );
          await dd_trades.update(
            { trade_ladder_id: createdLadder1.lad_id },
            { where: { trade_order_ticket_number: order.order_id } }
          );
        }
      } catch (error) {
        throw error;
      }
    }

    const find_order_for_lad_1 = await dd_orders.findOne({
      where: {
        order_ladder_id: createdLadder1.lad_id,
        order_status: "CLOSED",
        isDeletedOrders: false,
      },
      order: [["order_id", "DESC"]],
    });

    const last_trade_price_for_lad_1 =
      find_order_for_lad_1.order_execution_price;
    const recent_order_id_for_lad_1 = find_order_for_lad_1.order_id;

    const find_order_for_lad_2 = await dd_orders.findOne({
      where: {
        order_ladder_id: ladderDetails.lad_id,
        order_status: "CLOSED",
        isDeletedOrders: false,
      },
      order: [["order_id", "DESC"]],
    });

    const last_trade_price_for_lad_2 =
      find_order_for_lad_2.order_execution_price;
    const recent_order_id_for_lad_2 = find_order_for_lad_2.order_id;

    const find_recent_trade_id_for_lad_1 = await dd_trades.findOne({
      attributes: ["trade_id"],
      where: {
        trade_ladder_id: createdLadder1.lad_id,
        trade_status: "UNSETTLED",
      },
      order: [["trade_id", "DESC"]],
    });

    console.log(
      "find_recent_trade_id_for_lad_1",
      find_recent_trade_id_for_lad_1
    );

    const find_recent_trade_id_for_lad_2 = await dd_trades.findOne({
      attributes: ["trade_id"],
      where: {
        trade_ladder_id: ladderDetails.lad_id,
        trade_status: "UNSETTLED",
      },
      order: [["trade_id", "DESC"]],
    });

    const recent_trade_id_for_lad_1 = find_recent_trade_id_for_lad_1.trade_id;
    const recent_trade_id_for_lad_2 = find_recent_trade_id_for_lad_2.trade_id;

    await dd_ladders_implementation.update(
      {
        lad_position_id: ladderDetails.lad_position_id,
        lad_last_trade_price: last_trade_price_for_lad_1,
        lad_last_trade_order_price: last_trade_price_for_lad_1,
        lad_current_quantity: ladderCurrQtyForLadder1,
        lad_recent_trade_id: recent_trade_id_for_lad_1,
        lad_recent_order_id: recent_order_id_for_lad_1,
        no_of_orders: no_of_orders_for_lad_1,
        lad_initial_buy_executed: ladderDetails.lad_initial_buy_executed,
      },
      { where: { lad_id: createdLadder1.lad_id } }
    );
    await extraCashGenerator(createdLadder1.lad_id);

    // update ladder for ladderParametersLadder2
    const updatedLadder2 = await dd_ladders_implementation.update(
      {
        lad_last_trade_price: last_trade_price_for_lad_2,
        lad_last_trade_order_price: last_trade_price_for_lad_2,
        lad_current_quantity: ladderCurrQtyForLadder2,
        lad_recent_trade_id: recent_trade_id_for_lad_2,
        lad_recent_order_id: recent_order_id_for_lad_2,
        no_of_orders: no_of_orders_for_lad_2,
        lad_cash_allocated: ladderParametersLadder2.actualCashAllocated,
        lad_default_buy_sell_quantity: ladderParametersLadder2.orderSize,
        lad_target_price: ladderParametersLadder2.targetPrice,
        lad_num_of_steps_above: ladderParametersLadder2.calculatedStepsAbove,
        lad_num_of_steps_below: ladderParametersLadder2.numberOfStepsBelow,
        lad_step_size: ladderParametersLadder2.stepSize,
        target_price_multiplier: ladderParametersLadder2.targetPriceMultiplier,
        lad_cash_assigned: ladderParametersLadder2.cashAssigned,
      },
      { where: { lad_id: ladderDetails.lad_id } }
    );

    await extraCashGenerator(ladderDetails.lad_id);

    return successResponse(
      res,
      200,
      "__Another ladder successfully created and ladder parameters also updated"
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while create Another Ladder For Wrongly Created InitialOrder."
      ),
      req.url
    );
  }
};

const executeRealTradingOrderFromTheCodeStuck = async (req, res) => {
  try {
    const orderId = 197511;
    const orderObject = await dd_orders.findByPk(orderId, { raw: true });
    const order = {
      id: orderObject.order_id,
      units: orderObject.order_units,
      price: orderObject.order_open_price,
      productType: "LIMIT",
      orderType: orderObject.order_type,
      tickerId: orderObject.order_ticker_id,
      userId: orderObject.order_user_id,
      tradingMode: orderObject.order_trading_mode,
      broker_order_id: orderObject.broker_order_id,
      broker_uid: orderObject.broker_uid,
    };

    const userId = orderObject.order_user_id;
    const ladderDetails = await dd_ladders_implementation.findByPk(
      orderObject.order_ladder_id, { raw: true }
    );

    const brokerOrderDetails = {
      executedPrice: 321.65,
      executedUnits: -26
    }

    const previousTradeId = await findPreviousTradeId(
      orderObject.order_ladder_id,
      orderObject.order_user_id,
      res
    );

    const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
      orderObject.order_ladder_id
    );

    const ladderStepSize = await fetchLadderStepSize(
      orderObject.order_ladder_id
    );

    const ladderQuantity = await fetchLadderQuantity(
      orderObject.order_ladder_id
    );


    const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
      orderObject.order_ladder_id,
      orderObject.order_id,
      "SELL",
      res
    );

    const orderToCancel = await dd_orders.findOne({
      where: {
        order_ladder_id: ladderDetails.lad_id,
        previous_ladder_order_id: orderObject.previous_ladder_order_id,
        order_status: "OPEN",
        order_id: { [Op.ne]: orderObject.order_id }
      },
      raw: true,
    });

    if (orderToCancel) {
      await create_user_activity(
        `Order to cancel is ${orderToCancel.order_id}.`,
        userId,
        ladderDetails.lad_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );
      if (orderToCancel.broker_gtt_id) {
        await cancelGTTRealOrder(orderToCancel);
      } else {
        await cancelRealOrder(orderToCancel);
      }
      const jsonData = {};
      const type = `buyOrderClosed`;
      await create_user_activity(
        `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) Buy Order Closed. ${orderToCancel.order_id}`,
        order.userId,
        orderObject.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );
    }

    const result = await checkWithPrice(
      convertToCurrency(brokerOrderDetails.executedPrice),
      ladderQuantity,
      ladderOpenOrderDetails.sellPrice,
      ladderOpenOrderDetails.buyPrice,
      Math.abs(ladderOpenOrderDetails.sellQty),
      ladderOpenOrderDetails.buyQty,
      ladderStepSize,
      ladderDefaultBuySellQty
    );
    await create_user_activity(
      `Validating new limit order: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
      userId,
      ladderDetails.lad_id,
      {},
      "Calculate Details",
      2,
      null,
      res
    );
    await updateCumulativeExtraCashGenerated(
      orderObject.order_ladder_id,
      orderObject.order_id,
      userId,
      res
    );
    if (result[4] == true) {
      const limitOrderBuyPrice = result[2];
      let limitOrderBuyQty = result[3];
      const limitOrderSellPrice = result[0];
      let limitOrderSellQty = result[1];

      if (
        ladderQuantity <= ladderDefaultBuySellQty &&
        ladderQuantity != 0
      ) {
        limitOrderSellQty = ladderQuantity;
        limitOrderBuyQty = ladderDefaultBuySellQty;
      }
      const orderValidationDetails = await handleLimitOrdersValidations(
        orderObject.order_id,
        orderObject.order_user_id,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        res
      );

      const createOrderList = await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        previousTradeId,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        orderValidationDetails.tradesToSettle,
        res,
      );

      for (const order of createOrderList) {
        await reduceOrderExtremeOrderNotExecuted(order)
      }
    }


  } catch (error) {
    console.log(error);

  }
}

const getUserActivityByLadIdAndDate = async (req, res) => {
  try {
    const lad_id = req?.body?.lad_id;
    const givenDate = req?.body?.givenDate;
    const startDate = req?.body?.startDate;
    const endDate = req?.body?.endDate;

    const start = new Date(`${startDate ? startDate : givenDate}T00:00:00Z`);
    const end = new Date(`${endDate ? endDate : givenDate}T23:59:59Z`);

    const userActivity = await dd_user_activity.findAll({
      attributes: ["act_id", "act_message_title", "createdAt"],
      where: {
        act_lad_id: lad_id,
        ...(givenDate && {
          createdAt: {
            [Op.gte]: [start],
            [Op.lte]: [end],
          },
        }),
      },
      raw: true,
    });

    // const filteredActivity = userActivity.filter((activity => {
    //   return activity.act_message_title.includes("Order Executed")
    // }))

    // return successResponse(res, 200, "Activity data retrieved successfully.", filteredActivity);
    return successResponse(
      res,
      200,
      "Activity data retrieved successfully.",
      userActivity
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching user activity."
      ),
      req.url
    );
  }
};

const callToRemoveOrdersCreatedByExecutingSameOrderMultipleTimes = async () => {
  const ladderList = await dd_ladders_implementation.findAll({
    where: {
      lad_user_id: 3859,
      isDeleteLadImp: false,
    },
    raw: true,
  });

  for (const ladder of ladderList) {
    try {
      await removeOrdersCreatedByExecutingSameOrderMultipleTimes(ladder.lad_id);
    } catch (error) {
      console.log(
        "error in removeOrdersCreatedByExecutingSameOrderMultipleTimes",
        error
      );
    }
  }
};

const removeOrdersCreatedByExecutingSameOrderMultipleTimes = async (
  lad_id = 4389
) => {
  console.log("in removeOrdersCreatedByExecutingSameOrderMultipleTimes");

  const orderList = await dd_orders.findAll({
    where: {
      order_ladder_id: lad_id,
      isDeletedOrders: false,
      order_follow_up: "Buy&Sell",
    },
    raw: true,
  });
  const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, {
    attributes: ["lad_step_size", "lad_default_buy_sell_quantity"],
    raw: true,
  });

  const executedOrderMultipleTimes = [];
  let isOrderExecutedMultipleTimes = false;
  let ordersNotToDelete = new Set();
  let i = 0;

  for (const order of orderList) {
    let orderExecutedMultipleTimes = false;
    if (order.order_status == "CLOSED") {
      const findNextOrder = await dd_orders.findAll({
        attributes: ["order_id", "isDeletedOrders", "order_follow_up"],
        where: {
          // order_id: { [Op.ne]: order.order_id },
          previous_ladder_order_id: order.order_id,
          isDeletedOrders: false,
          order_follow_up: "Buy&Sell",
        },
        raw: true,
      });

      if (findNextOrder.length > 2) {
        orderExecutedMultipleTimes = true;
        isOrderExecutedMultipleTimes = true;
        executedOrderMultipleTimes.push(order);
      }

      if (isOrderExecutedMultipleTimes == false) {
        let next2Order = await findNext2Order(
          orderList,
          lad_id,
          order,
          ladderDetails.lad_step_size,
          ladderDetails.lad_default_buy_sell_quantity,
          false
        );
        // ordersNotToDelete.push(...next2Order);
        for (const order of next2Order) {
          ordersNotToDelete.add(order.order_id);
        }
      }
    }
    i++;
  }

  for (const order of executedOrderMultipleTimes) {
    const orderDetailsFromCurrOrder = await dd_orders.findAll({
      attributes: [
        "order_id",
        "order_type",
        "order_open_price",
        "order_units",
        "isDeletedOrders",
        "order_follow_up",
      ],
      where: {
        order_ladder_id: lad_id,
        order_id: {
          [Op.gte]: order.order_id,
        },
        isDeletedOrders: false,
        order_follow_up: "Buy&Sell",
      },
      raw: true,
    });
    // let idx = 0
    if (order.order_status == "CLOSED") {
      let next2Order = await findNext2Order(
        orderDetailsFromCurrOrder,
        lad_id,
        order,
        ladderDetails.lad_step_size,
        ladderDetails.lad_default_buy_sell_quantity,
        true
      );
      // ordersNotToDelete.push(...next2Order);
      // console.log("next2Order", next2Order);

      for (const order of next2Order) {
        ordersNotToDelete.add(order.order_id);
      }

      let isExecuted = false;
      while (next2Order.length > 0) {
        isExecuted = false;
        for (const order of next2Order) {
          if (order.order_status == "CLOSED") {
            isExecuted = true;
            next2Order = await findNext2Order(
              orderDetailsFromCurrOrder,
              lad_id,
              order,
              ladderDetails.lad_step_size,
              ladderDetails.lad_default_buy_sell_quantity,
              true
            );
            // ordersNotToDelete.push(...next2Order);
            // console.log("next2Order", next2Order);
            for (const order of next2Order) {
              ordersNotToDelete.add(order.order_id);
            }
          }
        }
        if (!isExecuted) {
          break;
        }
      }
    }
    break;
  }

  let orderToDelete = [];
  for (const order of executedOrderMultipleTimes) {
    orderToDelete = await dd_orders.findAll({
      attributes: ["order_id", "isDeletedOrders", "order_follow_up"],
      where: {
        order_ladder_id: lad_id,
        order_id: {
          [Op.and]: [
            { [Op.gt]: order.order_id },
            { [Op.notIn]: [...ordersNotToDelete] },
          ],
        },
        isDeletedOrders: false,
        order_follow_up: "Buy&Sell",
      },
      raw: true,
    });
    break;
  }

  console.log("orderToDelete, lad_id", lad_id);

  for (const order of orderToDelete) {
    console.log(order);
    // await dd_orders.update(
    //   { isDeletedOrders: true },
    //   { where: { order_id: order.order_id } }
    // )
  }
};

const cancelOpenOrderReal = async (orderId = 197914) => {
  try {
    const orderToCancel = await dd_orders.findByPk(orderId, { raw: true });
    if (orderToCancel.broker_gtt_id) {
      await cancelGTTRealOrder(orderToCancel);
    } else {
      await cancelRealOrder(orderToCancel);
    }

    console.log("ORDER cancelled");
  } catch (error) {
    console.log("error in cancel order", error);
  }
}

const findNext2Order = async (
  orderList,
  lad_id,
  order,
  step_size,
  order_size,
  flag
) => {
  // console.log(order.order_id);
  orderList = await dd_orders.findAll({
    where: {
      order_ladder_id: lad_id,
      order_id: {
        [Op.gt]: order.order_id,
      },
      // isDeletedOrders: false,
      order_follow_up: "Buy&Sell",
    },
    raw: true,
  });

  const buy_sell_order = [];
  let isBuyOrderEnter = false;
  let isSellOrderEnter = false;
  let isBuyOrderCancelled = false;
  let isSellOrderCancelled = false;
  for (const currOrder of orderList) {
    let price = null;
    if (currOrder.order_type == "SELL") {
      const multi_plyer =
        -convertToUnits(currOrder.order_units) / convertToUnits(order_size);
      price =
        convertToCurrency(order.order_open_price) +
        convertToCurrency(step_size) * multi_plyer;
    } else {
      const multi_plyer =
        convertToUnits(currOrder.order_units) / convertToUnits(order_size);
      price =
        convertToCurrency(order.order_open_price) -
        convertToCurrency(step_size) * multi_plyer;
    }

    const isGreaterthan250 = price >= 250;
    if (isGreaterthan250) {
      const orderIsBuy = currOrder.order_type == "BUY";
      let difference = orderIsBuy
        ? (convertToCurrency(price) % 0.05).toFixed(2)
        : (0.05 - (convertToCurrency(price) % 0.05)).toFixed(2);

      if (convertToCurrency(difference) != 0.05) {
        if (orderIsBuy) {
          let newPrice = (
            convertToCurrency(price) - convertToCurrency(difference)
          ).toFixed(2);
          price = newPrice;
        } else {
          let newPrice = (
            convertToCurrency(price) + convertToCurrency(difference)
          ).toFixed(2);
          price = newPrice;
        }
      }
    }

    if (
      (convertToCurrency(price) ==
        convertToCurrency(currOrder.order_open_price) ||
        currOrder.previous_ladder_order_id == order.order_id) &&
      currOrder.order_type == "SELL" &&
      currOrder.order_open_price !== order.order_open_price
    ) {
      let isAlreadyExist = false;
      let idx = 0;
      let existOrderIdx = 0;
      for (const order of buy_sell_order) {
        if (
          currOrder.order_type == order.order_type &&
          order.order_type == "SELL"
        ) {
          isAlreadyExist = true;
          existOrderIdx = idx;
        }
        idx++;
      }

      if (isAlreadyExist && flag) {
        if (
          convertToCurrency(price) ==
          convertToCurrency(currOrder.order_open_price) &&
          currOrder.previous_ladder_order_id == order.order_id &&
          !isSellOrderEnter &&
          currOrder.order_type == "SELL"
        ) {
          isSellOrderEnter = true;
          buy_sell_order[existOrderIdx] = currOrder;
        }
      }

      if (!isAlreadyExist) {
        if (
          convertToCurrency(price) ==
          convertToCurrency(currOrder.order_open_price) &&
          currOrder.previous_ladder_order_id == order.order_id &&
          currOrder.order_type == "SELL"
        ) {
          isSellOrderEnter = true;
        }
        buy_sell_order.push(currOrder);
      }
    } else if (
      (convertToCurrency(price) ==
        convertToCurrency(currOrder.order_open_price) ||
        currOrder.previous_ladder_order_id == order.order_id) &&
      currOrder.order_type == "BUY" &&
      currOrder.order_open_price !== order.order_open_price
    ) {
      let isAlreadyExist = false;
      let idx = 0;
      let existOrderIdx = 0;
      for (const order of buy_sell_order) {
        if (
          currOrder.order_type == order.order_type &&
          order.order_type == "BUY"
        ) {
          isAlreadyExist = true;
          existOrderIdx = idx;
        }
        idx++;
      }

      if (isAlreadyExist && flag) {
        if (
          convertToCurrency(price) ==
          convertToCurrency(currOrder.order_open_price) &&
          currOrder.previous_ladder_order_id == order.order_id &&
          !isBuyOrderEnter &&
          currOrder.order_type == "BUY"
        ) {
          isBuyOrderEnter = true;
          buy_sell_order[existOrderIdx] = currOrder;
        }
      }

      if (!isAlreadyExist) {
        if (
          convertToCurrency(price) ==
          convertToCurrency(currOrder.order_open_price) &&
          currOrder.previous_ladder_order_id == order.order_id &&
          currOrder.order_type == "BUY"
        ) {
          isBuyOrderEnter = true;
        }
        buy_sell_order.push(currOrder);
      }
    }

    // for (const order of buy_sell_order) {
    //   if (order.order_status == "CANCELED" && order.order_type == "BUY") {
    //     isBuyOrderCancelled = true
    //   }
    //   else if (order.order_status == "CANCELED" && order.order_type == "SELL") {
    //     isSellOrderCancelled = true
    //   }
    // }

    // if (isBuyOrderCancelled && isSellOrderCancelled) {
    //   buy_sell_order.length = 0;
    //   isBuyOrderEnter = false;
    //   isSellOrderEnter = false;
    // }
  }

  let isOrderExecuted = false;
  let executedIdx = 0;
  let idx = 0;
  for (const order of buy_sell_order) {
    if (order.order_status == "CLOSED") {
      isOrderExecuted = true;
      executedIdx = idx;
    }
    idx++;
  }

  if (isOrderExecuted) {
    if (idx == 0) {
      const updateToCancel = buy_sell_order[1];
      // update 2nd order to cancel
      // await dd_orders.update(
      //   { order_status: "CANCELED" },
      //   {where: {  order_id: updateToCancel.order_id }}
      // )
    } else if (idx == 1) {
      const updateToCancel = buy_sell_order[0];
      // update 2nd order to cancel
      // await dd_orders.update(
      //   { order_status: "CANCELED" },
      //   {where: {  order_id: updateToCancel.order_id }}
      // )
    }
  }

  return buy_sell_order;
};

const addDDPIReferenceStock = async (req, res) => {
  try {
    let { stock, exchange } = req.body;
     if (!stock || !exchange) {
      return errorResponse(res, new BadRequestError("Stock and Exchange are required fields.", 400, "The stock and exchange is not provided"), req.url)

    }
    stock = stock ? stock.toUpperCase() : null;
    exchange = exchange ? exchange.toUpperCase() : null;
    if (exchange != "BSE" && exchange != "NSE") {
      return errorResponse(res, new BadRequestError("Exchange is invalid", 400, "The Exchange you have added should be either BSE or NSE"), req.url)
    }
    
    const stockFound = await dd_ticker_list.findOne({ attributes: ["ticker_id"], where: { ticker: stock, ticker_exchange: exchange } });
    if (!stockFound) {
      return errorResponse(res, new BadRequestError("Stock name is invalid", 400, "The stock name you have added should be either of BSE or NSE"), req.url)
    }
    const addStock = await system_constants.create({
      key: "DDPI_reference_stock", value: { stock, exchange }
    });
    return successResponse(res, 200, "Successfully added the stock in the table", { stock, exchange });
  } catch (err) {
    return errorResponse(res, err, req.url);
  }
}
const updateDDPIReferenceStock = async (req, res) => {
  try {
    let { stock, exchange } = req.body;
    if (!stock || !exchange) {
      return errorResponse(res, new BadRequestError("Stock and Exchange are required fields.", 400, "The stock and exchange is not provided"), req.url)

    }
    stock = stock ? stock.toUpperCase() : null;
    exchange = exchange ? exchange.toUpperCase() : null;
    if (exchange != "BSE" && exchange != "NSE") {
      return errorResponse(res, new BadRequestError("Exchange is invalid", 400, "The Exchange you have added should be either BSE or NSE"), req.url)
    }
    const stockFound = await dd_ticker_list.findOne({ attributes: ["ticker_id"], where: { ticker: stock, ticker_exchange: exchange } });
    if (!stockFound) {
      return errorResponse(res, new BadRequestError("Stock name is invalid", 400, "The stock name you have added should be either of BSE or NSE"), req.url)
    }
    const ticker_id = stockFound.ticker_id;
    const updateStock = await system_constants.update(
      { value: { stock, exchange, ticker_id} },
      { where: { key: "DDPI_reference_stock" } }
    );
    return successResponse(res, 200, "Stock for sell order for DDPI authorization process in the backend changed.", {
      stock, exchange
    });
  } catch (err) {
    return errorResponse(res, err, req.url);
  }
}

const getDDPIReferenceStock = async (req, res) => {
  try {
    const referenceStocks = await system_constants.findOne({ where: { key: "DDPI_reference_stock" }, raw: true });
    const stock = referenceStocks.value.stock;
    const exchange = referenceStocks.value.exchange;
    const ticker_id = referenceStocks.value.ticker_id;
 
    return successResponse(res, 200, "Stock for sell order for DDPI authorization process in the backend changed.", {
      stock, exchange, ticker_id
    });
  } catch (err) {
    return errorResponse(res, err, req.url);
  }
}

const unverifyEmailAndMobileOfAUsers = async (req, res) => {
  try{
    const reg_email = req.body.reg_email;
    console.log("userId is here", reg_email);
    if (!reg_email) {
      return errorResponse(res, new BadRequestError("Reg email is required"), req.url);
    }

    const user = await dd_registrations.findOne({where: { reg_email }, raw: true });

    console.log("user is here", user);
    if (!user) {
      return errorResponse(res, new NotFoundError("User not found"), req.url);
    }

    user.reg_sms_verify = 0;
    user.reg_email_verify = 0;
    await user.save();

    return successResponse(res, 200, "User email and mobile verification removed", { userId });
  }catch(err){
    return errorResponse(res, err, req.url);
  }
}

const getUserOrdersWhoseOrderKeyIsNotPresentInRedis = async (req, res) => {
  try {
    const realTimeOpenOrderList = await dd_orders.findAll({
      where: {
        order_status: "OPEN",
        order_trading_mode: "REALTIME-PAPER",
        isDeletedOrders: false,
      },
      raw: true
    });

    const responseData = [];

    await Promise.all(
      realTimeOpenOrderList.map(async (order) => {
        const isExist = await isOrderAlreadyExistInRedis(
          order.order_type,
          order.order_stock_name,
          order.order_exchange,
          order.order_id
        );

        if (!isExist) {
          responseData.push({
            user_id: order.order_user_id,
            order_id: order.order_id,
            ladder_id: order.order_ladder_id
          });
        }
      })
    );

    return successResponse(res, 200, "Success", responseData);
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      error,
      req.url
    );
  }
}


const addOrderIdInRedisOrderApi = async (req, res) => {
  const orderBook = "orderbook";
  try {
    const { order_stock_name, order_exchange, order_open_price, order_id, orderType } = req.body;
    const upperCaseOrderType = orderType.toUpperCase();
   
    const orderKey = `${orderBook}:${order_stock_name}:${order_exchange}:${upperCaseOrderType}`;
    console.log(
      "adding the order in the redis orderbook with key as: ",
      orderKey
    );
    const redisOutput = await redis.zadd(orderKey, order_open_price, order_id);
     return successResponse(res, 200, "Order added to Redis OrderBook", {
      orderKey,
      order_id,
      order_open_price,
      added: redisOutput === 1
    });
  } catch (error) {
    console.error("here is the adding of th orders in redis error: ", error);
   return errorResponse(
      res,
      error,
      req.url
    );
  }
};
const getOrderPriceFromRedisOrderBook = async (req, res) => {
  const orderBook = "orderbook";

  try {
    const orderId = req.body.order_id;

    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    if (!orderDetails) {
      return successResponse(res, 404, "Order not found in DB", {
        orderId,
        found: false
      });
    }

    const upperCaseOrderType = orderDetails.order_type.toUpperCase();

    const orderKey = `${orderBook}:${orderDetails.order_stock_name}:${orderDetails.order_exchange}:${upperCaseOrderType}`;

    console.log("fetching order price from redis with key:", orderKey);

    // ZSCORE → fetch price using order_id
    const orderPrice = await redis.zscore(orderKey, orderId);

    if (orderPrice === null) {
      return successResponse(res, 200, "Order not found in Redis OrderBook", {
        orderKey,
        orderId,
        found: false
      });
    }

    return successResponse(res, 200, "Order price fetched successfully", {
      orderKey,
      orderId,
      order_price: convertToCurrency(orderPrice),
      found: true
    });

  } catch (error) {
    console.error("error while fetching order price from redis:", error);
    return errorResponse(res, error, req.url);
  }
};

const setRealtimePrice = async (req, res) => {
  // tickerKey, price
  try {
    const { symbol, exchange, price } = req.body;
    if (!symbol || !exchange || !price) {
      throw new BadRequestError("symbol, exchange or price field missing");
    }
    const tickerKey = `${symbol.toUpperCase()}-${exchange.toUpperCase()}`;
    await redis.hset('REALTIME_PRICE', tickerKey, price);
    return successResponse(res, 200, "Price updated successfully", {});
  } catch (error) {
    return errorResponse(res, error, req.url);
  }

};

module.exports = {
  addDDPIReferenceStock,
  getDDPIReferenceStock,
  updateDDPIReferenceStock,
  backupTableById,
  modifyTableByLadderId,
  softDeleteWrongOrdersWhenMoreThanOneInitialOrderCreated,
  createAnotherLadderForWronglyCreatedInitialOrder,
  deleteLadderByLadId,
  getUserActivityByLadIdAndDate,
  executeRealTradingOrderFromTheCodeStuck,
  unverifyEmailAndMobileOfAUsers,
  getUserOrdersWhoseOrderKeyIsNotPresentInRedis,
  addOrderIdInRedisOrderApi,
  getOrderPriceFromRedisOrderBook,
  setRealtimePrice
};
