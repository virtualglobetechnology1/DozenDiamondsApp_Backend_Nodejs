const { dd_orders } = require("../../models/order/orderModel.js");
const {
  dd_orders_trades,
} = require("../../models/ordersTrades/ordersTradesModel.js");
const { dd_trades } = require("../../models/trade/tradeModels.js");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel.js");
const { create_user_activity } = require("../activity/activityMethods.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");
const {
  errorResponse,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler.js");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion.js");
const { createOrUpdatePosition } = require("../position/positionMethods.js");
const {
  updateCountFieldsInAccountTbl,
} = require("../account/accountMethods.js");
const {
  createOrderExecuteActivity,
} = require("../activity/activityMethods.js");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods.js");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateCashNeededForPreviousOrder,
  calculateCashNeededForCurrentOrder,
  calculateLadderNumberOfStepsBelow,
  calculateNewExtraCashGenerated,
} = require("../calculations/calculations.js");
const { checkWithPricesDummy } = require("../dummy/checkWithPricesDummy.js");

const {
  updateLadderStatusParameters,
  updateLadderRelationParameters,
  updateLadderPerformanceParameters,
  updateLadderCalculatedParameters,
} = require("../ladder/ladderUpdateMethods.js");
// const { fetchLadderDetailsByLadderId } = require("../ladder/ladderMethods.js");

const {
  updateAccountStatusParameters,
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters,
} = require("../account/accountUpdateMethods.js");
const {
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters,
  createOrderTrades,
} = require("../orderTrade/orderTradeMethods.js");
const {
  updateOrdersTradeStatusParameters,
  updateOrderTradesParameters,
} = require("../orderTrade/orderUpdateMethods.js");
const {
  fetchLadderQuantity,
  getSimulatedCurrentPriceWithTickerAndTickerId,
} = require("../reuse/reusableMethods.js");
const {
  createTrade,
  updateTradeRelationParameters,
  updateTradesToSettled,
  updateTradesUnits,
  findPreviousTradeId,
} = require("../trade/tradeMethods.js");
const { checkWithPrice } = require("./orderGenerationMethods.js");
const { handleLimitOrdersValidations } = require("./orderValidationMethods.js");
const { dd_selected_stocks } = require("../../util/associations.js");
const {
  addLadderCashNeededInAccountUnallocatedCash,
} = require("../account/accountUpdateMethods.js");
const { dd_positions } = require("../../models/position/positionModels.js");
const { Op } = require("sequelize");
// examplefunction
const { examplefunction } = require("../ladder/ladderHighLevelFunctions.js");
const {
  fetchDefaultBuySellQtyOfLadder,
  fetchLadderStepSize,
} = require("../reuse/reuseable2Methods.js");
const { dd_stock } = require("../../models/stock/stockModel.js");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel.js");
const { updateNumberOfTradesCountOfLadder } = require("../order/orderMethods.js");

const createOrder = async (orderObject, tradingMode) => {
  try {
    console.log("orderObject from createOrder", orderObject);
    let duplicateOrderList = [];
    let createOrderList = [];
    // Define the fields to check for duplication explicitly
    let isDuplicateOrder = await dd_orders.findOne({
      where: orderObject,
      raw: true,
    });

    // console.log("isDuplicateOrder", isDuplicateOrder);

    if (isDuplicateOrder != null) {
      duplicateOrderList.push(orderObject);
    } else {
      //not using bulk create bcz insertion of records are not in exact order
      const orderDetails = await dd_orders.create(orderObject);

      const recentRun = await dd_recent_run.findOne({ where: { user_id: orderObject?.order_user_id, trading_mode: tradingMode } })
      await dd_orders.update({ recent_run: recentRun?.dataValues?.recent_run_id }, { where: { order_id: orderDetails?.dataValues?.order_id, order_user_id: orderObject?.order_user_id, order_trading_mode: tradingMode } })
      // await dd_trades.update({recent_run:recentRun?.dataValues?.recent_run_id},{ where: { trade_user_id: orderObject?.order_user_id , trade_trading_mode:tradingMode}} )
      // console.log("orderDetails from createOrder function", orderDetails);
      createOrderList.push(orderDetails.dataValues);

      // console.log("duplicateOrderList", duplicateOrderList);
      // console.log("createOrderList", createOrderList);
      return {
        status: true,
        duplicateOrderList: duplicateOrderList,
        createOrderList: createOrderList,
      };

      //update active inactive ladder count pluse unsettled trade count pluse open order count
      await updateCountFieldsInAccountTbl(userId, tradingMode);
    }

    // console.log("duplicateOrderList", duplicateOrderList);
    // //make bulk order
    // // await dd_orders.bulkCreate(createOrderList);
    // // await dd_orders_trades.bulkCreate(createOrderTradeList)
    // console.log("createOrderList", createOrderList);
    // console.log("createOrderTradeList", createOrderTradeList);
  } catch (error) {
    console.log(error);
    return { status: false, message: "Error", error: error };
  }
};

const handleLimitOrders = async (
  orderId,
  userId,
  tradeId,
  limitOrderBuyPrice,
  limitOrderBuyQty,
  limitOrderSellPrice,
  limitOrderSellQty,
  ListOftradesToSettle,
  res
) => {
  try {
    // console.log("handleLimitOrders", limitOrderSellQty);
    // console.log("limitOrderSellQty", limitOrderSellQty);
    const tradeDetails = await dd_trades.findByPk(tradeId, { raw: true });
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });

    let sellOrderObject = {
      order_type: "SELL",
      order_status: "OPEN",
      order_ladder_name: orderDetails.order_ladder_name,
      order_user_id: userId,
      order_position_id: orderDetails.order_position_id,
      order_ladder_id: orderDetails.order_ladder_id,
      order_automated: 1,
      order_open_price: limitOrderSellPrice,
      order_trading_mode: orderDetails.order_trading_mode,
      order_units: -limitOrderSellQty,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: orderDetails.order_exchange,
      order_ticker_id: orderDetails.order_ticker_id,
      order_stock_name: orderDetails.order_stock_name,
    };

    // console.log("sellOrderObject", sellOrderObject);
    //create order
    const sellOrderDetails = await createOrder(
      sellOrderObject,
      orderDetails.order_trading_mode,
      res
    );

    console.log("sellOrderDetails--------------------------", sellOrderDetails);

    let sellOrderTradeObject = {
      ot_order_type: "SELL",
      ot_order_status: "OPEN",
      ot_user_id: userId,
      ot_position_id: orderDetails.order_position_id,
      ot_ladder_id: orderDetails.order_ladder_id,
      ot_automated: 1,
      ot_trade_execution_price: null,
      ot_trading_mode: orderDetails.order_trading_mode,
      ot_order_units: -limitOrderSellQty,
      ot_trade_order_units: -limitOrderSellQty,
      ot_trade_units: tradeDetails.trade_unsettled_trade_units,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: orderDetails.order_exchange,
      ot_trade_buy_price: tradeDetails.trade_execution_price,
    };

    if (sellOrderDetails.createOrderList.length != 0) {
      //insert order_id in orderTradeObject
      sellOrderTradeObject.ot_order_id =
        sellOrderDetails.createOrderList[0].order_id;

      for (const trade of ListOftradesToSettle) {
        (sellOrderTradeObject.ot_trade_id = trade.tradeId),
          (sellOrderTradeObject.ot_trade_order_units = trade.qtySettled),
          //create entry in orders-trades tabel
          await createOrderTrades(
            sellOrderTradeObject,
            orderDetails.order_trading_mode,
            res
          );
      }
    }

    let buyOrderObject = {
      order_type: "BUY",
      order_status: "OPEN",
      order_ladder_name: orderDetails.order_ladder_name,
      order_user_id: userId,
      order_position_id: orderDetails.order_position_id,
      order_ladder_id: orderDetails.order_ladder_id,
      order_automated: 1,
      order_open_price: limitOrderBuyPrice,
      order_trading_mode: orderDetails.order_trading_mode,
      order_units: limitOrderBuyQty,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: orderDetails.order_exchange,
      order_ticker_id: orderDetails.order_ticker_id,
      order_stock_name: orderDetails.order_stock_name,
    };
    //create order
    const buyorderDetails = await createOrder(
      buyOrderObject,
      orderDetails.order_trading_mode,
      res
    );

    console.log("buyorderDetails--------------------------", buyorderDetails);

    let buyOrderTradeObject = {
      ot_order_type: "BUY",
      ot_order_status: "OPEN",
      ot_user_id: userId,
      ot_position_id: orderDetails.order_position_id,
      ot_ladder_id: orderDetails.order_ladder_id,
      ot_trade_id: tradeId,
      ot_automated: 1,
      ot_trade_execution_price: null,
      ot_trading_mode: orderDetails.order_trading_mode,
      ot_order_units: limitOrderBuyQty,
      ot_trade_units: tradeDetails.trade_unsettled_trade_units,
      ot_trade_order_units: limitOrderBuyQty,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: orderDetails.order_exchange,
      ot_trade_buy_price: tradeDetails.trade_execution_price,
    };

    if (buyorderDetails.createOrderList != 0) {
      //insert order_id in orderTradeObject
      buyOrderTradeObject.ot_order_id =
        buyorderDetails.createOrderList[0].order_id;
      //create entry in orders-trades tabel
      await createOrderTrades(
        buyOrderTradeObject,
        orderDetails.order_trading_mode,
        res
      );
    }
    if (
      sellOrderDetails.createOrderList != 0 &&
      buyorderDetails.createOrderList != 0
    ) {
      //create activity for limit open orders
      let type = `Open Order`;
      let jsonData = {};
      const currentPrice = await getSimulatedCurrentPriceWithTickerAndTickerId(
        orderDetails.order_ticker_id,
        userId,
        orderDetails.order_trading_mode
      );
      jsonData.currentPrice = convertToCurrency(
        currentPrice[0].ss_simulated_price
      );
      jsonData.sell_entry = convertToCurrency(limitOrderSellPrice);
      jsonData.sellQuantity = -convertToUnits(limitOrderSellQty);
      jsonData.buy_entry = convertToCurrency(limitOrderBuyPrice);
      jsonData.buyQuantity = convertToUnits(limitOrderBuyQty);
      // console.log(
      //   "result from handleLimitOrdersPrice",
      //   jsonData.sell_entry,
      //   jsonData.buy_entry
      // );
      await create_user_activity(
        `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) one buy / one sell orders created.`,
        userId,
        orderDetails.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );
    }
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while handle Limit Orders."
      ),
      req.url
    );
  }
};
const handleInitialOrder = async (userId, tradingMode, ladderObject) => {
  try {
    // console.log(ladderObject, "ladderObject");
    const orderObject = {
      order_type: "BUY",
      order_status: "OPEN",
      order_user_id: userId,
      order_position_id: null,
      order_ladder_id: ladderObject.lad_id,
      order_automated: 1,
      order_open_price: ladderObject.lad_initial_buy_price,
      order_trading_mode: "SIMULATION-PAPER",
      order_units: ladderObject.lad_initial_buy_quantity,
      order_closed_units: 0,
      order_cash_gain: 0,
      order_realized_profit: 0,
      order_exchange: ladderObject.lad_exchange,
      order_ticker_id: ladderObject.lad_ticker_id,
      order_stock_name: ladderObject.lad_ticker,
    };
    return orderObject;
  } catch (error) {
    return { status: false, error: error };
  }
};

const updateOrderStatusParameters = async (
  orderId,
  orderStatus,
  orderClosedUnits,
  orderCashGain,
  orderExecutionPrice,
  res
) => {
  try {
    console.log(
      orderId,
      orderStatus,
      orderClosedUnits,
      orderCashGain,
      orderExecutionPrice
    );
    const updateData = {};

    if (orderStatus !== null && orderStatus !== undefined) {
      updateData.order_status = orderStatus;
    }
    if (orderClosedUnits !== null && orderClosedUnits !== undefined) {
      updateData.order_closed_units = orderClosedUnits;
    }
    if (orderCashGain !== null && orderCashGain !== undefined) {
      updateData.order_cash_gain = orderCashGain;
    }
    if (orderExecutionPrice !== null && orderExecutionPrice !== undefined) {
      updateData.order_execution_price = orderExecutionPrice;
    }
    //find order cash gain
    // const orderDetails = await dd_orders.findOne({ where: { order_id: orderId }, raw: true })
    // const newOrderCashGain = orderDetails.order_cash_gain + orderCashGain
    //update
    const isOrderStatusParameters = await dd_orders.update(updateData, {
      where: { order_id: orderId },
    });

    // console.log("isOrderStatusParameters", isOrderStatusParameters);
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500);
  }
};
const updateOrderPerformanceParameters = async (
  orderId,
  orderRealizedProfit,
  orderExtraCashGenerated,
  res
) => {
  try {
    // console.log(orderId, orderRealizedProfit, orderExtraCashGenerated);
    const updateData = {};

    if (orderRealizedProfit !== null && orderRealizedProfit !== undefined) {
      updateData.order_realized_profit = orderRealizedProfit;
    }
    if (
      orderExtraCashGenerated !== null &&
      orderExtraCashGenerated !== undefined
    ) {
      updateData.order_extra_cash_generated = orderExtraCashGenerated;
    }
    //find order cash gain
    // const orderDetails = await dd_orders.findOne({ where: { order_id: orderId }, raw: true })
    // const newOrderRealizeProfit = orderDetails.order_realized_profit + orderRealizedProfit
    // const newOrderExtraCashGenerated = orderDetails.order_extra_cash_generated + orderExtraCashGenerated
    //update
    const isOrderPerformanceParameters = await dd_orders.update(updateData, {
      where: { order_id: orderId },
    });
    // console.log("isOrderPerformanceParameters", isOrderPerformanceParameters);
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500);
  }
};

const checkSellOrderForLadder = async (userId, res) => {
  // console.log("IN checkSellOrderForLadder--------------------");
  let checkSellOrderForLadderExecuted = false;
  try {
    // access ladders using userId
    const ladders = await dd_ladders_implementation.findAll({
      where: { lad_user_id: userId },
      raw: true,
    });
    for (const ladder of ladders) {
      let isSellOrderForLadderExecuted = false;
      const tradingMode = ladder.lad_trading_mode;
      const ladderId = ladder.lad_id;
      const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
        raw: true,
      });

      // Access NO_FOLLOW_UP sell orders using ladder
      const sellOrder = await dd_orders.findOne({
        where: {
          order_user_id: userId,
          order_ladder_id: ladderId,
          order_follow_up: "NO_FOLLOW_UP",
        },
        raw: true,
      });

      //sell stocks at market price , after sell add stockQty*marketPrice in account_unallocated_cash
      //fetch market price
      const simulatedPriceData = await dd_selected_stocks.findOne({
        attributes: ["ss_simulated_price"],
        where: { ss_ticker_id: ladderDetails.lad_ticker_id, ss_reg_id: userId },
        raw: true,
      });

      console.log("simulatedPriceData", simulatedPriceData);

      const simulatedPrice = simulatedPriceData
        ? convertToCurrency(simulatedPriceData.ss_simulated_price)
        : null;
      // console.log("simulatedPrice", simulatedPrice);

      if (sellOrder) {
        if (simulatedPrice < convertToCurrency(sellOrder.order_open_price)) {
          isSellOrderForLadderExecuted = false;
        } else {
          checkSellOrderForLadderExecuted = true;
          isSellOrderForLadderExecuted = true;
        }
      } else {
        isSellOrderForLadderExecuted = false;
      }

      if (!isSellOrderForLadderExecuted) {
        continue;
      }

      //first soft delete orders of that ladder
      await cancelSimulatedOrderOfLadder(ladderId, tradingMode, res);
      //add cash needed of that ladder in account_unallocated_cash
      await addLadderCashNeededInAccountUnallocatedCash(
        ladderDetails.lad_cash_needed,
        userId,
        tradingMode,
        res
      );

      // order object
      let sellOrderDetails = {
        order_id: sellOrder.order_id,
        order_type: "SELL",
        order_status: "OPEN",
        order_ladder_name: sellOrder.order_ladder_name,
        order_user_id: userId,
        order_position_id: sellOrder.order_position_id,
        order_ladder_id: sellOrder.order_ladder_id,
        order_automated: 1,
        order_open_price: simulatedPrice,
        order_trading_mode: sellOrder.order_trading_mode,
        order_units: -ladderDetails.lad_current_quantity,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: sellOrder.order_exchange,
        order_ticker_id: sellOrder.order_ticker_id,
        order_stock_name: sellOrder.order_stock_name,
      };

      // console.log("sellOrderObject", sellOrderObject);
      //create sell order
      // const details = await createOrder(
      //   sellOrderDetails,
      //   ladderDetails.lad_trading_mode
      // );
      // console.log("Details----------------------", details);
      const order = {
        units: sellOrder.order_units,
        price: null,
        productType: "MARKET",
        orderType: "SELL",
        tickerId: ladderDetails.lad_ticker_id,
        userId: userId,
      };

      // execute sell order
      const brokerOrderDetails = await simulatedBroker(order);
      // console.log("brokerOrderDetails", brokerOrderDetails);
      if (
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "SELL"
      ) {
        let type = `SELL Trade Execute`;
        let jsonData = {};
        const findUnsettledTrades = await dd_trades.findAll({
          where: {
            trade_ladder_id: ladderId,
            trade_status: "UNSETTLED",
          },
          raw: true,
        });

        let profit = 0;
        findUnsettledTrades.forEach(trade => {
          profit += trade.trade_total_units * (convertToCurrency(brokerOrderDetails.executedPrice) - convertToCurrency(trade.trade_execution_price));
        })

        jsonData.trade_exe_price = convertToCurrency(
          brokerOrderDetails.executedPrice
        );
        jsonData.ticketNumber = ladderDetails.lad_ticker_id;
        jsonData.sellQuantity = order.units;
        jsonData.profit = profit;
        // console.log("result from activity", jsonData);
        // const orderDetails = await dd_orders.findByPk(sellOrderDetails.createOrderList[0].order_id, {
        //     raw: true,
        // });
        // console.log("order details ", orderDetails);
        await create_user_activity(
          `${sellOrderDetails.order_stock_name}(${sellOrderDetails.order_exchange}) Sell Order Executed.`,
          order.userId,
          sellOrderDetails.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
        // type = `buyOrderClosed`;
        //add in unallocated cash
        //calculate cash gain
        const cashGain = await calculateCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );
        const extraCashGenerated = await calculateNewExtraCashGenerated(
          cashGain,
          sellOrderDetails.order_id,
          sellOrderDetails.order_ladder_id,
          res
        );
        // console.log("extraCashGenerated", extraCashGenerated);
        const { totalRealizedProfit, totalUnsoldStockCashGain } =
          await calculateRealizedProfitAndUnsoldStocksCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice,
            sellOrderDetails.order_ladder_id,
            extraCashGenerated,
            res
          );
        //update in order table
        await updateOrderStatusParameters(
          sellOrderDetails.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          brokerOrderDetails.executedPrice,
          res
        );
        await updateNumberOfTradesCountOfLadder(sellOrderDetails.order_ladder_id);
        // update ladder recent orderId in ladder && prev_orderId and next_orderId in order table
        await updateLadderRecentOrderAndPrevNextParameters(
          sellOrderDetails.order_ladder_id,
          sellOrderDetails.order_id
        );

        //add cash needed of that ladder in account_unallocated_cash
        await addLadderCashNeededInAccountUnallocatedCash(
          cashGain,
          userId,
          tradingMode,
          res
        );
        //find out all unsettled trades
        const unsettledTrades = await dd_trades.findAll({
          where: {
            trade_ladder_id: ladderId, // replace `ladderId` with the actual ladder ID
            trade_status: "UNSETTLED",
          },
          raw: true,
        });

        console.log("unsettledTrades=========", unsettledTrades);
        console.log("unsettledTrades length=========", unsettledTrades.length);
        if (unsettledTrades.length > 0) {
          let totalUnsettledUnits = 0;
          await Promise.all(
            unsettledTrades.map(async (trade) => {
              // Add the trade's unsettled units to the total
              totalUnsettledUnits += trade.trade_unsettled_trade_units;
              // Update the trade's status to 'SETTLED' and unsettle the units
              trade.trade_status = "SETTLED";
              trade.trade_unsettled_trade_units = 0;
              // Save the updated trade record
              await dd_trades.update(
                { trade_status: "SETTLED", trade_unsettled_trade_units: 0 },
                {
                  where: {
                    trade_ladder_id: ladderId, // replace `ladderId` with the actual ladder ID
                    trade_status: "UNSETTLED",
                  },
                  raw: true,
                }
              );
            })
          );
          // Find the position for the ladder
          const position = await dd_positions.findOne({
            where: {
              postn_user_id: userId, // Assuming you have userId from context
              postn_ticker_id: unsettledTrades[0].trade_ticker_id, // Assuming all trades are for the same ticker
              postn_position_status: "OPEN",
            },
          });
          // Update position's total quantity
          if (position) {
            position.postn_total_quantity -= totalUnsettledUnits;
            position.postn_realized_profit += totalRealizedProfit;
            // If total quantity becomes zero, close the position
            if (position.postn_total_quantity <= 0) {
              position.postn_position_status = "CLOSED";
              position.postn_total_quantity = 0;
            }
            await position.save();
          }
        }
        //update ladder status
        await dd_ladders_implementation.update(
          { lad_status: "INACTIVE", lad_deleted: 1 },
          { where: { lad_id: ladderId } }
        );
        //
      }

      // return successResponse(res, 200, "ladder deleted successfully.");
      //after all selling reconsulate position values like qty and realized profit.
      // await dd_ladders_implementation.update({ lad_status: "INACTIVE", lad_deleted: 1 }, { where: { lad_id: ladderId, lad_user_id: userId } })
    }
  } catch (error) {
    console.log("error", error);
    errorResponse(res, 500);
  }
  return checkSellOrderForLadderExecuted;
};

const checkSellOrderForPositionReachedToSimulatedPrice = async (
  orderObject,
  userId,
  res
) => {

  let isSellOrderExecuted = false;

  try {
    if (orderObject.order_follow_up == "NO_FOLLOW_UP" && orderObject.order_ladder_id == null) {
      const { order_position_id: postnId, order_open_price: limitPrice } =
        orderObject;
      const productType = "LIMIT";

      let dataForAccountCalculation = {};
      let tickerName = null;
      let tickerId = null;
      // access order using positionId && close all the order based of postnId
      // const orders = await dd_orders.findAll({ where: { order_position_id: postnId }, raw: true })

      // Access laders using postn_Id of unsold stocks
      const laders = await dd_ladders_implementation.findAll({
        where: {
          lad_position_id: postnId,
          lad_deleted: 0,
          lad_current_quantity: { [Op.gt]: 0 },
          isDeleteLadImp: false
        },
        order: [["createdAt", "ASC"]],
        raw: true,
      });

      // calculate total unsold stocks
      let ladderInfoAccordingToExchange = {};
      let openPrice = null;
      let exchanges = [];
      let stockName = null;
      let ladDefaultBuySellQuantity = null;

      const getMarketOrSimulatedPrice = async (trading_mode) => {
        const currentPrice = await dd_selected_stocks.findOne({
          where: {
            ss_reg_id: userId,
            ss_ticker_id: tickerId,
          },
          raw: true,
        });

        const latestPrice = await dd_stock.findOne({
          where: { ticker_id: tickerId },
          raw: true,
        });

        return trading_mode == "SIMULATION-PAPER"
          ? currentPrice.ss_simulated_price
          : latestPrice?.ticker_price;
      };

      let simulatedOrMarketPrice = null;

      if (laders) {
        tickerName = laders[0].lad_ticker;
        tickerId = laders[0].lad_ticker_id;
        simulatedOrMarketPrice = await getMarketOrSimulatedPrice(
          laders[0].lad_trading_mode
        );
        openPrice =
          productType === "LIMIT" ? limitPrice : simulatedOrMarketPrice;
        ladDefaultBuySellQuantity = laders[0].lad_default_buy_sell_quantity;

        // maintaing total-unsold stock price according to exchange
        laders.map((lader) => {
          if (ladderInfoAccordingToExchange[lader.lad_exchange]) {
            ladderInfoAccordingToExchange[
              lader.lad_exchange
            ].unsoldStockPrice += lader.lad_current_quantity;
          } else {
            exchanges = [...exchanges, lader.lad_exchange];
            ladderInfoAccordingToExchange[lader.lad_exchange] = {
              unsoldStockPrice: lader.lad_current_quantity,
            };
          }
        });
      }

      if (simulatedOrMarketPrice >= openPrice) {
        // console.log(
        //   "simulatedOrMarketPrice openPrice--------- ",
        //   simulatedOrMarketPrice,
        //   openPrice
        // );

        const createOrderForUnsoldStocks = async (
          exchange,
          unexecutedUnits = null
        ) => {
          // create order to sell unsold stocks in the ladder
          const units = unexecutedUnits
            ? unexecutedUnits
            : ladderInfoAccordingToExchange[exchange].unsoldStockPrice;
          const orderData = {
            order_type: "SELL",
            order_status: "OPEN",
            order_user_id: userId,
            order_position_id: postnId,
            order_automated: true,
            order_open_price: openPrice,
            order_trading_mode: laders[0].lad_trading_mode,
            order_units: -units,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: exchange,
            order_ticker_id: tickerId,
            order_stock_name: tickerName,
            order_ladder_id: laders[0].lad_id,
          };

          // Closed all the order
          const orderClosed = await dd_orders.update(
            { order_status: "CLOSED" },
            {
              where: {
                order_position_id: postnId,
              },
            }
          );

          // const createdOrder = await dd_orders.create(orderData);
          const executeOrderData = {
            units: orderObject.order_units,
            price: orderObject.order_open_price,
            productType: productType,
            orderType: orderObject.order_type,
            tickerId: orderObject.order_ticker_id,
            userId: orderObject.order_user_id,
          };

          // execute sell order
          const { executedUnits, executedPrice, orderType, status } =
            await simulatedBroker(executeOrderData);

          // console.log("executedUnits units----------", executedUnits, units);

          // if price != simulated price then just create sell order & return response
          if (executedUnits == 0) {
            return successResponse(
              res,
              200,
              "Success",
              "Sell order successfully created"
            );
          }

          // update ladder recent orderId in ladder && prev_orderId and next_orderId in order table
          await updateLadderRecentOrderAndPrevNextParameters(
            orderObject.order_ladder_id,
            orderObject.order_id
          );

          if (dataForAccountCalculation.stockSellingPrice) {
            dataForAccountCalculation.stockSellingPrice +=
              dataForAccountCalculation.stockSellingPrice;
          } else {
            dataForAccountCalculation.stockSellingPrice = executedPrice;
          }

          if (dataForAccountCalculation.executedUnits) {
            dataForAccountCalculation.executedUnits +=
              dataForAccountCalculation.executedUnits;
          } else {
            dataForAccountCalculation.executedUnits = executedUnits;
          }

          // executedUnits < -units
          if (executedUnits < -units) {
            unexecutedUnits = units - executedUnits;
            await createOrderForUnsoldStocks(exchange, unexecutedUnits);
          } // executedUnits == units
          else if (executedUnits == -units) {
            isExecuted = true;
          }
        };

        let isExecuted = false;
        await Promise.all(
          exchanges.map(async (exchange) => {
            await createOrderForUnsoldStocks(exchange);
          })
        );
        if (isExecuted) {
          // Access buying price of stock from trades on the basis of position
          const trades = await dd_trades.findAll({
            where: { trade_position_id: postnId },
            order: [["createdAt", "ASC"]],
            raw: true,
          });

          const buyingPrice = trades.reduce((total, trade) => {
            return total + convertToCurrency(trade.trade_execution_price);
          }, 0);

          //closed All the orders by position id
          const orderClosed = await dd_orders.update(
            { order_status: "CLOSED" },
            {
              where: {
                order_position_id: postnId,
              },
            }
          );

          if (orderClosed) {
            // Access account by userId
            const accountDetails = await dd_user_account_details.findOne({
              attributes: { exclude: ["createdAt", "updatedAt"] },
              where: { account_user_id: userId, isAccountDetailsDeleted: false },
              raw: true,
            });
            if (accountDetails) {
              accountDetails.position_value_required_parameters =
                await getPositionValueRequiredParameterList(userId);
              accountDetails.unrealized_profit_required_parameters =
                await getUnrealizedProfitRequiredParameterList(userId);

              const totalStockHold =
                accountDetails.position_value_required_parameters.reduce(
                  (total, postn) => {
                    return (
                      total + convertToCurrency(postn.postn_total_quantity)
                    );
                  },
                  0
                );

              const { executedUnits, stockSellingPrice } =
                dataForAccountCalculation;

              // // Calculation for Account
              const currStockHold = stockSellingPrice + totalStockHold;
              const postnValue = stockSellingPrice * currStockHold; // update it to account

              accountDetails.position_value_required_parameters.map(
                (position_value) => {
                  if (position_value.postn_id == postnId) {
                    position_value.postn_total_quantity = postnValue;
                  }
                }
              );

              const cashGain = -(stockSellingPrice * executedUnits);
              const unsoldStocksCashGain =
                Number(accountDetails.account_unsold_stocks_cash_gain) *
                cashGain *
                1; // update it to account => account_unsold_stocks_cash_gain
              const avgPrice = stockSellingPrice / 2;
              const stockToBeBought =
                stockSellingPrice * ladDefaultBuySellQuantity;
              const cashNeeded = avgPrice * stockToBeBought;
              const cashLeft =
                Number(accountDetails.account_cash_left) + cashGain;
              const extraCash = cashLeft - cashNeeded;
              const unallocatedCash = cashNeeded + cashGain; // update it to account => account_unallocated_cash
              const NAV =
                cashNeeded + postnValue + extraCash + unallocatedCash; // update it to account
              const cashForNewLadder =
                Number(accountDetails.account_cash_for_new_ladders) +
                unallocatedCash; // update it to account => account_cash_for_new_ladders
              const fundsInPlay = cashForNewLadder; // update it to account => account_funds_in_play
              const realizedProfit =
                -executedUnits * (stockSellingPrice - buyingPrice); // update it to account => account_realized_profit

              // Closed ( settled ) the trades on the basis of position
              const tradeClosed = await dd_trades.update(
                { trade_status: "SETTELED" },
                {
                  where: {
                    trade_position_id: postnId,
                  },
                }
              );

              // Closed the ladder on the basis of position
              await dd_ladders_implementation.update(
                { lad_status: "INACTIVE", lad_deleted: 1 },
                {
                  where: { lad_position_id: postnId },
                }
              );

              const updatedAcc = await dd_user_account_details.update(
                {
                  account_unsold_stocks_cash_gain: unsoldStocksCashGain,
                  account_unallocated_cash: unallocatedCash,
                  account_cash_for_new_ladders: cashForNewLadder,
                  account_funds_in_play: fundsInPlay,
                  account_realized_profit: realizedProfit,
                  position_value_required_parameters:
                    accountDetails.position_value_required_parameters,
                },
                { where: { account_user_id: userId }, raw: true }
              );

              console.log("updatedAcc============>", updatedAcc);

              // close position
              await dd_positions.update(
                { postn_position_status: "CLOSED" },
                { where: { postn_id: postnId } }
              );

              isSellOrderExecuted = true;
              return isSellOrderExecuted;
            }
          }
        }
      }
    } else {
      // continue;
      return isSellOrderExecuted;
    }
  } catch (error) {
    console.log(error);
    return errorResponse(res, 500);
  }

  return isSellOrderExecuted;
};

const updateLadderRecentOrderAndPrevNextParameters = async (
  ladderId,
  orderId
) => {
  // find ladder by order_ladder_id
  const ladderDetails = await dd_ladders_implementation.findByPk(ladderId);

  if (ladderDetails != null) {
    // update previous and next orderId of executed order
    const updateOrderData = {};
    updateOrderData.previous_ladder_order_id =
      ladderDetails.lad_recent_order_id;
    updateOrderData.next_ladder_order_id = null;

    // update query for order
    await dd_orders.update(updateOrderData, {
      where: { order_id: orderId },
    });

    // update ladder_recent_order_id of ladder
    const updateData = {};
    updateData.lad_recent_order_id = orderId;

    // update ladder query
    await dd_ladders_implementation.update(updateData, {
      where: { lad_id: ladderId },
    });
  } else {
    // update previous and next orderId of executed order
    const updateOrderData = {};
    updateOrderData.previous_ladder_order_id = null;
    updateOrderData.next_ladder_order_id = null;

    // update query for order
    await dd_orders.update(updateOrderData, {
      where: { order_id: orderId },
    });

    // update ladder_recent_order_id of ladder
    const updateData = {};
    updateData.lad_recent_order_id = orderId;

    // update ladder query
    await dd_ladders_implementation.update(updateData, {
      where: { lad_id: ladderId },
    });
  }
};

const executeOrderForSimulation = async (
  orderList,
  isInitialBuy,
  res,
  userId,
  tradingMode,
  recursion = false
) => {
  const checkSellOrderForLadderExecuted = await checkSellOrderForLadder(
    userId,
    res
  );

  const checkPartialOrderExecuted =
    await checkPartialOrderReachedToTheirExecutedPrice(userId, res);

  if (
    isSellOrderForPositionExecuted ||
    checkSellOrderForLadderExecuted ||
    checkPartialOrderExecuted
  ) {
    return { rejectedOrdersList: [] };
  }

  let rejectedOrders = [];
  for (const orderObject of orderList) {
    console.log("orderlist  is here", recursion, orderObject.order_id);
    const order = {
      units: orderObject.order_units,
      price: orderObject.order_open_price,
      productType: "LIMIT",
      orderType: orderObject.order_type,
      tickerId: orderObject.order_ticker_id,
      userId: orderObject.order_user_id,
      tradingMode: tradingMode,
    };

    // Access price
    const stockData = await dd_selected_stocks.findOne({
      where: {
        ss_reg_id: orderObject.order_user_id,
        ss_ticker_id: orderObject.order_ticker_id,
      },
      raw: true,
    });

    const latestprice = await dd_stock.findOne({
      where: { ticker_id: orderObject.order_ticker_id },
      attributes: ["ticker_price"],
      raw: true,
    });

    let price;

    // Determine which price to use based on the trading mode
    if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
      price = latestprice.ticker_price; // Use the broker-provided price
    } else if (tradingMode === "SIMULATION-PAPER") {
      price = stockData.ss_simulated_price; // Use the simulated price
    }

    console.log("Selected Price:", price, orderObject);

    const ladderDetails = await dd_ladders_implementation.findByPk(
      orderObject.order_ladder_id,
      {
        raw: true,
      }
    );

    if (parseInt(price) < parseInt(ladderDetails.lad_target_price)) {
      if (orderObject.order_type == "SELL") {
        const { recentTradeUnitWithSellOrderUnits, rejectedOrdersData } =
          await checkRecentTradeUnitWithSellOrderUnits(
            orderObject,
            ladderDetails,
            res
          );

        if (recentTradeUnitWithSellOrderUnits) {
          if (rejectedOrdersData.length > 0) {
            for (let obj of rejectedOrdersData) {
              rejectedOrders.push(obj);
            }
          }
          continue;
        }
      }

      const brokerOrderDetails = await simulatedBroker(order);

      if (brokerOrderDetails.status == "Rejected") {
        if (ladderDetails.lad_current_quantity != 0) {
          rejectedOrders.push({
            order_id: orderObject.order_id,
            order_type: orderObject.order_type,
          });
        }
      }

      if (orderObject.order_follow_up == "NO_FOLLOW_UP" && orderObject.order_ladder_id == null) {
        const isSellOrderForPositionExecuted =
          await checkSellOrderForPositionReachedToSimulatedPrice(
            orderObject,
            userId,
            res
          );
        continue;
      }
      else if (
        orderObject.order_follow_up == "replicate_trade_no_follow_up" &&
        brokerOrderDetails.status == "Executed"
      ) {
        const initialBuy = false;
        await handleExecutionOfReplicateTradeOrder(
          orderObject,
          ladderDetails,
          brokerOrderDetails,
          initialBuy,
          order,
          userId,
          res
        );
        continue;
      } else if (
        orderObject.order_follow_up == "reduce_trade_no_follow_up" &&
        brokerOrderDetails.status == "Executed"
      ) {
        const initialBuy = false;
        await handleExecutionOfReduceTradeOrder(
          orderObject,
          ladderDetails,
          brokerOrderDetails,
          initialBuy,
          order,
          userId,
          res
        );
        continue;
      }

      if (
        isInitialBuy == true &&
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "BUY"
      ) {
        let type = `BUY Trade Execute`;
        let jsonData = {};

        jsonData.trade_exe_price = convertToCurrency(
          brokerOrderDetails.executedPrice
        );
        jsonData.ticketNumber = order.tickerId;
        jsonData.buyQuantity = order.units;

        const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
          raw: true,
        });

        await create_user_activity(
          `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) BUY Order Executed.`,
          order.userId,
          brokerOrderDetails.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const cashGain = await calculateCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );

        const extraCashGenerated = 0;

        await updateOrdersTradeStatusParameters(
          orderObject.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          "BUY",
          brokerOrderDetails.executedPrice,
          res
        );

        await updateOrdersTradePerformanceParameters(
          orderObject.order_id,
          null,
          res
        );
        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          null,
          orderObject.order_ladder_id,
          null,
          res
        );

        await updateOrderStatusParameters(
          orderObject.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          brokerOrderDetails.executedPrice,
          res
        );

        await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);

        await updateOrderPerformanceParameters(
          orderObject.order_id,
          null,
          extraCashGenerated,
          res
        );

        const createdTradeDetails = await createTrade(
          orderObject.order_id,
          cashGain,
          0,
          extraCashGenerated,
          res
        );

        const cashNeededForCurrentOrder =
          await calculateCashNeededForCurrentOrder(orderObject, ladderDetails);
        const cashNeededForPreviousOrder = ladderDetails.lad_cash_needed;
        const differenceInPrevAndCurrentcashNeededOfALadder =
          cashNeededForCurrentOrder - cashNeededForPreviousOrder;
        if (createdTradeDetails.status == true) {
          await updateLadderStatusParameters(
            createdTradeDetails.data.trade_ladder_id,
            cashGain,
            createdTradeDetails.data.trade_execution_price,
            createdTradeDetails.data.trade_total_units,
            true,
            orderObject.order_open_price,
            cashNeededForCurrentOrder,
            res
          );
          await updateLadderRelationParameters(
            createdTradeDetails.data.trade_ladder_id,
            createdTradeDetails.data.trade_id,
            null,
            res
          );
          await updateLadderPerformanceParameters(
            orderObject.order_ladder_id,
            extraCashGenerated,
            null,
            res
          );

          await updateLadderCalculatedParameters(
            orderObject.order_ladder_id,
            cashGain,
            res
          );

          await updateOrdersTradeRelationParameters(
            orderObject.order_id,
            createdTradeDetails.data.trade_id,
            null,
            null,
            res
          );
        }

        await updateLadderRecentOrderAndPrevNextParameters(
          orderObject.order_ladder_id,
          orderObject.order_id
        );

        const positionDetails = await createOrUpdatePosition(
          cashGain,
          brokerOrderDetails.executedUnits,
          0,
          extraCashGenerated,
          orderObject,
          cashGain,
          res
        );

        await updateAccountPerformanceParameters(
          orderObject,
          0,
          extraCashGenerated
        );

        await updateAccountCalculatedValuesParameters(
          orderObject,
          cashGain,
          differenceInPrevAndCurrentcashNeededOfALadder
        );

        if (createdTradeDetails.status == true) {
          await updateTradeRelationParameters(
            createdTradeDetails.data.trade_id,
            positionDetails.postn_id,
            res
          );
        }

        const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
          orderObject.order_ladder_id
        );
        const ladderStepSize = await fetchLadderStepSize(
          orderObject.order_ladder_id
        );

        const dummyPricesAndQtyObject = await checkWithPricesDummy(
          orderObject.order_open_price,
          ladderStepSize,
          ladderDefaultBuySellQty,
          res
        );

        const limitOrderBuyPrice = dummyPricesAndQtyObject.buyPrice;
        const limitOrderBuyQty = dummyPricesAndQtyObject.buyQty;
        const limitOrderSellPrice = dummyPricesAndQtyObject.sellPrice;
        const limitOrderSellQty = dummyPricesAndQtyObject.sellQty;

        if (createdTradeDetails.status == true) {
          const orderValidationDetails = await handleLimitOrdersValidations(
            orderObject.order_id,
            orderObject.order_user_id,
            limitOrderBuyPrice,
            limitOrderBuyQty,
            limitOrderSellPrice,
            limitOrderSellQty,
            res
          );

          await handleLimitOrders(
            orderObject.order_id,
            orderObject.order_user_id,
            createdTradeDetails.data.trade_id,
            limitOrderBuyPrice,
            limitOrderBuyQty,
            limitOrderSellPrice,
            limitOrderSellQty,
            orderValidationDetails.tradesToSettle,
            res
          );

          await scheduleCronJob(userId, orderObject.order_ladder_id, res);
        }
      } else if (
        isInitialBuy == false &&
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "BUY"
      ) {
        let type = `BUY Trade Execute`;
        let jsonData = {};

        jsonData.trade_exe_price = convertToCurrency(
          brokerOrderDetails.executedPrice
        );
        jsonData.ticketNumber = order.tickerId;
        jsonData.buyQuantity = order.units;

        const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
          raw: true,
        });

        await create_user_activity(
          `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) BUY Order Executed.`,
          order.userId,
          brokerOrderDetails.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
        type = `sellOrderClosed`;

        await create_user_activity(
          `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Sell Order Closed.`,
          order.userId,
          brokerOrderDetails.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const cashGain = await calculateCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );

        const extraCashGenerated = await calculateNewExtraCashGenerated(
          cashGain,
          orderObject.order_id,
          orderObject.order_ladder_id,
          res
        );

        await updateOrdersTradeStatusParameters(
          orderObject.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          "BUY",
          brokerOrderDetails.executedPrice,
          res
        );
        await updateOrdersTradePerformanceParameters(
          orderObject.order_id,
          null,
          res
        );
        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          null,
          orderObject.order_ladder_id,
          null,
          res
        );

        await updateOrderStatusParameters(
          orderObject.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          brokerOrderDetails.executedPrice,
          res
        );

        await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);

        await updateOrderPerformanceParameters(
          orderObject.order_id,
          null,
          extraCashGenerated,
          res
        );

        const createdTradeDetails = await createTrade(
          orderObject.order_id,
          cashGain,
          0,
          extraCashGenerated,
          res
        );

        const cashNeededForCurrentOrder =
          await calculateCashNeededForCurrentOrder(orderObject, ladderDetails);
        const cashNeededForPreviousOrder =
          await calculateCashNeededForPreviousOrder(ladderDetails);
        const differenceInPrevAndCurrentcashNeededOfALadder =
          cashNeededForCurrentOrder - cashNeededForPreviousOrder;
        if (createdTradeDetails.status == true) {
          await updateLadderStatusParameters(
            createdTradeDetails.data.trade_ladder_id,
            cashGain,
            createdTradeDetails.data.trade_execution_price,
            createdTradeDetails.data.trade_total_units,
            true,
            orderObject.order_open_price,
            cashNeededForCurrentOrder,
            res
          );

          await updateLadderRelationParameters(
            createdTradeDetails.data.trade_ladder_id,
            createdTradeDetails.data.trade_id,
            null,
            res
          );

          await updateLadderPerformanceParameters(
            orderObject.order_ladder_id,
            extraCashGenerated,
            null,
            res
          );

          await updateLadderCalculatedParameters(
            orderObject.order_ladder_id,
            cashGain,
            res
          );

          await updateOrdersTradeRelationParameters(
            orderObject.order_id,
            createdTradeDetails.data.trade_id,
            null,
            null,
            res
          );
        }

        await updateLadderRecentOrderAndPrevNextParameters(
          orderObject.order_ladder_id,
          orderObject.order_id
        );

        const positionDetails = await createOrUpdatePosition(
          cashGain,
          brokerOrderDetails.executedUnits,
          0,
          extraCashGenerated,
          orderObject,
          cashGain,
          res
        );

        await updateAccountPerformanceParameters(
          orderObject,
          0,
          extraCashGenerated
        );

        await updateAccountCalculatedValuesParameters(
          orderObject,
          cashGain,
          differenceInPrevAndCurrentcashNeededOfALadder
        );
        if (createdTradeDetails.status == true) {
          await updateTradeRelationParameters(
            createdTradeDetails.data.trade_id,
            positionDetails.postn_id,
            res
          );
        }

        const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
          orderObject.order_ladder_id
        );
        const ladderStepSize = await fetchLadderStepSize(
          orderObject.order_ladder_id
        );
        const ladderQuantity = await fetchLadderQuantity(
          orderObject.order_ladder_id
        );
        const tickerActualPrice =
          await getSimulatedCurrentPriceWithTickerAndTickerId(
            orderObject.order_ticker_id,
            orderObject.order_user_id,
            tradingMode
          );
        const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
          orderObject.order_ladder_id,
          orderObject.order_id,
          "BUY",
          res
        );

        let price = null;
        if (tradingMode == "SIMULATION-PAPER") {
          price = tickerActualPrice[0].ss_simulated_price;
        } else if (tradingMode == "REALTIME-PAPER") {
          price = tickerActualPrice[0].ss_ltp_provided_by_broker;
        } else if (tradingMode == "REAL") {
          price = tickerActualPrice[0].ss_ltp_provided_by_broker;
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

        console.log("here is the result", result);
        if (createdTradeDetails.status == true) {
          if (result[4] == true) {
            const limitOrderBuyPrice = result[2];
            const limitOrderBuyQty = result[3];
            const limitOrderSellPrice = result[0];
            const limitOrderSellQty = result[1];

            const orderValidationDetails = await handleLimitOrdersValidations(
              orderObject.order_id,
              orderObject.order_user_id,
              limitOrderBuyPrice,
              limitOrderBuyQty,
              limitOrderSellPrice,
              limitOrderSellQty,
              res
            );

            const orderListCreated = await handleLimitOrders(
              orderObject.order_id,
              orderObject.order_user_id,
              createdTradeDetails.data.trade_id,
              limitOrderBuyPrice,
              limitOrderBuyQty,
              limitOrderSellPrice,
              limitOrderSellQty,
              orderValidationDetails.tradesToSettle,
              res
            );

            await scheduleCronJob(userId, orderObject.order_ladder_id);

            const orderRejectedList = await executeOrderForSimulation(
              orderListCreated,
              false,
              res,
              userId,
              tradingMode,
              true
            );

            if (
              !recursion &&
              orderRejectedList.rejectedOrdersList.length == 1
            ) {
              await cancelSimulatedOrder(
                orderRejectedList.rejectedOrdersList[0].order_id,
                res
              );
            }
          }
        }
      } else if (
        isInitialBuy == false &&
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "SELL"
      ) {
        let type = `SELL Trade Execute`;
        let jsonData = {};

        const trade = await dd_trades.findOne({
          where: {
            trade_ladder_id: orderObject.order_ladder_id,
            trade_status: "UNSETTLED"
          },
          order: [["createdAt", "DESC"]],
          raw: true,
        });

        const purchasePrice = trade.trade_execution_price;

        jsonData.trade_exe_price = convertToCurrency(
          brokerOrderDetails.executedPrice
        );
        jsonData.ticketNumber = order.tickerId;
        jsonData.sellQuantity = order.units;
        jsonData.profit = (- order.units * (convertToCurrency(brokerOrderDetails.executedPrice) - convertToCurrency(purchasePrice))).toFixed(2);

        const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
          raw: true,
        });

        await create_user_activity(
          `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Sell Order Executed.`,
          order.userId,
          brokerOrderDetails.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
        type = `buyOrderClosed`;

        await create_user_activity(
          `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Buy Order Closed.`,
          order.userId,
          brokerOrderDetails.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );

        const cashGain = await calculateCashGain(
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );

        const extraCashGenerated = await calculateNewExtraCashGenerated(
          cashGain,
          orderObject.order_id,
          orderObject.order_ladder_id,
          res
        );

        const { totalRealizedProfit, totalUnsoldStockCashGain } =
          await calculateRealizedProfitAndUnsoldStocksCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice,
            orderObject.order_ladder_id,
            extraCashGenerated,
            res
          );

        await updateOrderTradesParameters(
          orderObject.order_id,
          brokerOrderDetails.executedUnits,
          brokerOrderDetails.executedPrice
        );

        console.log("realizedProfit", totalRealizedProfit);

        await updateOrdersTradePerformanceParameters(
          orderObject.order_id,
          totalRealizedProfit,
          res
        );
        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          null,
          orderObject.order_ladder_id,
          null,
          res
        );

        await updateOrderStatusParameters(
          orderObject.order_id,
          "CLOSED",
          brokerOrderDetails.executedUnits,
          cashGain,
          brokerOrderDetails.executedPrice,
          res
        );
        await updateNumberOfTradesCountOfLadder(orderObject.order_ladder_id);
        await updateOrderPerformanceParameters(
          orderObject.order_id,
          totalRealizedProfit,
          extraCashGenerated,
          res
        );

        const previousTradeId = await findPreviousTradeId(
          orderObject.order_ladder_id,
          orderObject.order_user_id,
          res
        );

        const cashNeededForCurrentOrder =
          await calculateCashNeededForCurrentOrder(orderObject, ladderDetails);
        const cashNeededForPreviousOrder =
          await calculateCashNeededForPreviousOrder(ladderDetails);
        const differenceInPrevAndCurrentcashNeededOfALadder =
          cashNeededForCurrentOrder - cashNeededForPreviousOrder;

        await updateLadderStatusParameters(
          orderObject.order_ladder_id,
          cashGain,
          brokerOrderDetails.executedPrice,
          orderObject.order_units,
          true,
          orderObject.order_open_price,
          cashNeededForCurrentOrder,
          res
        );

        await updateLadderRelationParameters(
          orderObject.order_ladder_id,
          previousTradeId,
          null,
          res
        );

        await updateLadderPerformanceParameters(
          orderObject.order_ladder_id,
          extraCashGenerated,
          totalRealizedProfit,
          res
        );

        await updateLadderCalculatedParameters(
          orderObject.order_ladder_id,
          totalUnsoldStockCashGain,
          res
        );

        await updateOrdersTradeRelationParameters(
          orderObject.order_id,
          previousTradeId,
          null,
          null,
          res
        );

        await updateLadderRecentOrderAndPrevNextParameters(
          orderObject.order_ladder_id,
          orderObject.order_id
        );

        const positionDetails = await createOrUpdatePosition(
          cashGain,
          brokerOrderDetails.executedUnits,
          totalRealizedProfit,
          extraCashGenerated,
          orderObject,
          totalUnsoldStockCashGain,
          res
        );

        await updateAccountPerformanceParameters(
          orderObject,
          totalRealizedProfit,
          extraCashGenerated
        );

        await updateAccountCalculatedValuesParameters(
          orderObject,
          totalUnsoldStockCashGain,
          differenceInPrevAndCurrentcashNeededOfALadder
        );

        await updateTradeRelationParameters(
          previousTradeId,
          positionDetails.postn_id,
          res
        );

        let ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
          orderObject.order_ladder_id
        );
        const ladderStepSize = await fetchLadderStepSize(
          orderObject.order_ladder_id
        );
        const ladderQuantity = await fetchLadderQuantity(
          orderObject.order_ladder_id
        );
        const tickerActualPrice =
          await getSimulatedCurrentPriceWithTickerAndTickerId(
            orderObject.order_ticker_id,
            orderObject.order_user_id,
            tradingMode
          );
        const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
          orderObject.order_ladder_id,
          orderObject.order_id,
          "SELL",
          res
        );

        const result = await checkWithPrice(
          convertToCurrency(tickerActualPrice[0].ss_simulated_price),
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

          const orderListCreated = await handleLimitOrders(
            orderObject.order_id,
            orderObject.order_user_id,
            previousTradeId,
            limitOrderBuyPrice,
            limitOrderBuyQty,
            limitOrderSellPrice,
            limitOrderSellQty,
            orderValidationDetails.tradesToSettle,
            res
          );

          await scheduleCronJob(userId, orderObject.order_ladder_id);

          let orderRejectedList;
          if (orderListCreated.length > 0) {
            orderRejectedList = await executeOrderForSimulation(
              orderListCreated,
              false,
              res,
              userId,
              tradingMode,
              true
            );
          }

          if (!orderRejectedList || orderRejectedList.length === 0) {
          } else {
            if (
              !recursion &&
              orderRejectedList.rejectedOrdersList.length == 1
            ) {
              console.log("in if condition as ", orderRejectedList);
              await cancelSimulatedOrder(
                orderRejectedList.rejectedOrdersList[0].order_id,
                res
              );
            }
          }
        }
      }
    } else {
      const sellOrder = await dd_orders.findOne({
        where: {
          order_type: "SELL",
          order_ladder_id: ladderDetails.lad_id,
          order_status: "OPEN",
        },
        raw: true,
      });

      const buyOrder = await dd_orders.findOne({
        where: {
          order_type: "BUY",
          order_ladder_id: ladderDetails.lad_id,
          order_status: "OPEN",
        },
        raw: true,
      });

      if (sellOrder && buyOrder) {
        const executeSellOrder = {
          units: sellOrder.order_units,
          price: sellOrder.order_open_price,
          productType: "LIMIT",
          orderType: sellOrder.order_type,
          tickerId: sellOrder.order_ticker_id,
          userId: sellOrder.order_user_id,
          tradingMode: ladderDetails.lad_trading_mode,
        };

        const brokerOrderDetails = await simulatedBroker(executeSellOrder);
        if (
          isInitialBuy == false &&
          brokerOrderDetails.status == "Executed" &&
          brokerOrderDetails.orderType == "SELL"
        ) {
          const trade = await dd_trades.findOne({
            where: {
              trade_ladder_id: orderObject.order_ladder_id,
              trade_status: "UNSETTLED"
            },
            order: [["createdAt", "DESC"]],
            raw: true,
          });

          const purchasePrice = trade.trade_execution_price;

          let type = `SELL Trade Execute`;
          let jsonData = {};

          jsonData.trade_exe_price = convertToCurrency(
            brokerOrderDetails.executedPrice
          );
          jsonData.ticketNumber = order.tickerId;
          jsonData.sellQuantity = order.units;
          jsonData.profit = (- order.units * (convertToCurrency(brokerOrderDetails.executedPrice) - convertToCurrency(purchasePrice))).toFixed(2);

          const orderDetails = await dd_orders.findByPk(sellOrder.order_id, {
            raw: true,
          });

          await create_user_activity(
            `${orderDetails.order_stock_name} (${orderDetails.order_exchange})Sell Order Executed.`,
            order.userId,
            brokerOrderDetails.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );
          type = `buyOrderClosed`;

          await create_user_activity(
            `${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Buy Order Closed.`,
            order.userId,
            brokerOrderDetails.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          const cashGain = await calculateCashGain(
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          const extraCashGenerated = await calculateNewExtraCashGenerated(
            cashGain,
            sellOrder.order_id,
            sellOrder.order_ladder_id,
            res
          );

          const { totalRealizedProfit, totalUnsoldStockCashGain } =
            await calculateRealizedProfitAndUnsoldStocksCashGain(
              brokerOrderDetails.executedUnits,
              brokerOrderDetails.executedPrice,
              sellOrder.order_ladder_id,
              extraCashGenerated,
              res
            );

          await updateOrderTradesParameters(
            sellOrder.order_id,
            brokerOrderDetails.executedUnits,
            brokerOrderDetails.executedPrice
          );

          await updateOrdersTradePerformanceParameters(
            sellOrder.order_id,
            totalRealizedProfit,
            res
          );
          await updateOrdersTradeRelationParameters(
            sellOrder.order_id,
            null,
            sellOrder.order_ladder_id,
            null,
            res
          );

          await updateOrderStatusParameters(
            sellOrder.order_id,
            "CLOSED",
            brokerOrderDetails.executedUnits,
            cashGain,
            brokerOrderDetails.executedPrice,
            res
          );
          await updateNumberOfTradesCountOfLadder(sellOrder.order_ladder_id);
          await updateOrderPerformanceParameters(
            sellOrder.order_id,
            totalRealizedProfit,
            extraCashGenerated,
            res
          );

          const previousTradeId = await findPreviousTradeId(
            sellOrder.order_ladder_id,
            sellOrder.order_user_id,
            res
          );

          const cashNeededForCurrentOrder =
            await calculateCashNeededForCurrentOrder(sellOrder, ladderDetails);
          const cashNeededForPreviousOrder =
            await calculateCashNeededForPreviousOrder(ladderDetails);
          const differenceInPrevAndCurrentcashNeededOfALadder =
            cashNeededForCurrentOrder - cashNeededForPreviousOrder;
          await updateLadderStatusParameters(
            sellOrder.order_ladder_id,
            cashGain,
            sellOrder.order_execution_price,
            sellOrder.order_units,
            true,
            sellOrder.order_open_price,
            cashNeededForCurrentOrder,
            res
          );
          await updateLadderRelationParameters(
            sellOrder.order_ladder_id,
            previousTradeId,
            null,
            res
          );

          await updateLadderPerformanceParameters(
            sellOrder.order_ladder_id,
            extraCashGenerated,
            totalRealizedProfit,
            res
          );

          await updateLadderCalculatedParameters(
            sellOrder.order_ladder_id,
            totalUnsoldStockCashGain,
            res
          );

          await updateOrdersTradeRelationParameters(
            sellOrder.order_id,
            previousTradeId,
            null,
            null,
            res
          );

          await updateLadderRecentOrderAndPrevNextParameters(
            sellOrder.order_ladder_id,
            sellOrder.order_id
          );

          const positionDetails = await createOrUpdatePosition(
            cashGain,
            brokerOrderDetails.executedUnits,
            totalRealizedProfit,
            extraCashGenerated,
            sellOrder,
            totalUnsoldStockCashGain,
            res
          );

          await updateAccountPerformanceParameters(
            sellOrder,
            totalRealizedProfit,
            extraCashGenerated
          );

          await updateAccountCalculatedValuesParameters(
            sellOrder,
            totalUnsoldStockCashGain,
            differenceInPrevAndCurrentcashNeededOfALadder
          );

          await updateTradeRelationParameters(
            previousTradeId,
            positionDetails.postn_id,
            res
          );

          const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
            sellOrder.order_ladder_id
          );
          const ladderStepSize = await fetchLadderStepSize(
            sellOrder.order_ladder_id
          );
          const ladderQuantity = await fetchLadderQuantity(
            sellOrder.order_ladder_id
          );
          const tickerActualPrice =
            await getSimulatedCurrentPriceWithTickerAndTickerId(
              sellOrder.order_ticker_id,
              sellOrder.order_user_id,
              tradingMode
            );
          const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
            sellOrder.order_ladder_id,
            sellOrder.order_id,
            "SELL",
            res
          );

          const result = await checkWithPrice(
            convertToCurrency(tickerActualPrice[0].ss_simulated_price),
            ladderQuantity,
            ladderOpenOrderDetails.sellPrice,
            ladderOpenOrderDetails.buyPrice,
            Math.abs(ladderOpenOrderDetails.sellQty),
            ladderOpenOrderDetails.buyQty,
            ladderStepSize,
            ladderDefaultBuySellQty
          );
        }

        const closedBuyOrder = await dd_orders.update(
          { order_status: "CLOSED" },
          { where: { order_id: buyOrder.order_id } }
        );

        if (ladderDetails.continue_trading_after_hitting_target_price == 1) {
          const currentPrice =
            convertToCurrency(ladderDetails.lad_target_price) -
            convertToCurrency(ladderDetails.lad_step_size);
          console.log(
            "here is the currentPrice and ladTargetPrice",
            convertToCurrency(ladderDetails.lad_target_price) -
            convertToCurrency(ladderDetails.lad_step_size),
            convertToCurrency(ladderDetails.lad_target_price),
            convertToCurrency(ladderDetails.lad_step_size),
            currentPrice
          );
          console.log("here is the sellOrder", orderObject);
          let buyOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: orderObject.order_ladder_name,
            order_user_id: orderObject.order_user_id,
            order_position_id: orderObject.order_position_id,
            order_ladder_id: orderObject.order_ladder_id,
            order_automated: 1,
            order_open_price: currentPrice,
            order_trading_mode: orderObject.order_trading_mode,
            order_units: ladderDetails.lad_default_buy_sell_quantity,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: orderObject.order_exchange,
            order_ticker_id: orderObject.order_ticker_id,
            order_stock_name: orderObject.order_stock_name,
          };

          await createOrder(buyOrderObject, orderObject.order_trading_mode);

          return { rejectedOrdersList: rejectedOrders };
        } else {
          await dd_ladders_implementation.update(
            { lad_status: "INACTIVE" },
            { where: { lad_user_id: orderObject.order_user_id } }
          );
          return { rejectedOrdersList: rejectedOrders };
        }
      } else if (buyOrder) {
        return { rejectedOrdersList: rejectedOrders };
      }
    }
  }
  return { rejectedOrdersList: rejectedOrders };
};

const handleOrderExecution = async () => {
  try {
    //check condition if for buy  and sell is
  } catch (error) {
    return errorResponse(res, 500);
  }
};

const fetchAllOpenOrder = async (userId, tradingMode, tickerId) => {
  try {
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_trading_mode: tradingMode,
      },
      raw: true,
    });
    return { orderList: orderList };
  } catch (error) {
    errorResponse(res, 500);
  }
};
const fetchAllOpenOrderOfLadder = async (
  userId,
  tradingMode,
  ladderId,
  tickerId,
  res
) => {
  try {
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_ladder_id: ladderId,
        order_trading_mode: tradingMode,
        order_follow_up: "Buy&Sell",
      },
      raw: true,
    });
    return { orderList: orderList };
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500);
  }
};
const fetchAllOpenOrderOfByLadId = async (
  ladderId,
  orderId,
  orderType,
  res
) => {
  try {
    if (orderType == "BUY") {
      // const buyOrderDetails = await dd_orders.findOne({ attributes: ["order_open_price", "order_units"], where: { order_status: "CLOSE", order_ladder_id: ladderId, order_type: "BUY", }, raw: true })
      const buyOrderDetails = await dd_orders.findByPk(orderId, {
        attributes: ["order_open_price", "order_units"],
        raw: true,
      });
      // console.log("buyOrderDetails", buyOrderDetails);
      let sellOrderDetails = await dd_orders.findOne({
        attributes: ["order_open_price", "order_units"],
        where: {
          order_status: "OPEN",
          order_ladder_id: ladderId,
          order_type: "SELL",
        },
        raw: true,
      });

      const ladderDetails = await dd_ladders_implementation.findOne({
        where: {
          lad_id: ladderId,
        },
        raw: true,
      });

      console.log("ladderDetails -----", ladderDetails);
      // Creating condition because after triggered prize there will not be any sell order
      if (!sellOrderDetails) {
        sellOrderDetails = {
          order_open_price:
            convertToCurrency(buyOrderDetails.order_open_price) +
            convertToCurrency(ladderDetails.lad_step_size),
          order_units: -buyOrderDetails.order_units,
        };
      }

      return {
        buyPrice: convertToCurrency(buyOrderDetails.order_open_price),
        buyQty: convertToUnits(buyOrderDetails.order_units),
        sellPrice: convertToCurrency(sellOrderDetails.order_open_price),
        sellQty: convertToUnits(sellOrderDetails.order_units),
      };
    } else {
      const buyOrderDetails = await dd_orders.findOne({
        attributes: ["order_open_price", "order_units"],
        where: {
          order_status: "OPEN",
          order_ladder_id: ladderId,
          order_type: "BUY",
        },
        raw: true,
      });
      // console.log("buyOrderDetails", buyOrderDetails);
      const sellOrderDetails = await dd_orders.findByPk(orderId, {
        attributes: ["order_open_price", "order_units"],
        raw: true,
      });
      // console.log("sellOrderDetails", sellOrderDetails);
      return {
        buyPrice: convertToCurrency(buyOrderDetails.order_open_price),
        buyQty: convertToUnits(buyOrderDetails.order_units),
        sellPrice: convertToCurrency(sellOrderDetails.order_open_price),
        sellQty: convertToUnits(sellOrderDetails.order_units),
      };
    }
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500);
  }
};
const cancelSimulatedOrder = async (orderId, res) => {
  try {
    //cancel order in orders-trades tabel
    const isOrderTradeCanceled = await dd_orders_trades.update(
      { ot_order_status: "CANCELED" },
      { where: { ot_order_id: orderId } }
    );
    //cancel order in orders tabel
    const isOrderCanceled = await dd_orders.update(
      { order_status: "CANCELED" },
      { where: { order_id: orderId } }
    );
    // console.log("isOrderTradeCanceled", isOrderTradeCanceled);
    // console.log("isOrderCanceled", isOrderCanceled);
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500);
  }
};

const cancelSimulatedOrderOfLadder = async (ladderId, tradingMode, res) => {
  try {
    const isOrderTradeCanceled = await dd_orders_trades.update(
      { ot_order_status: "CANCELED" },
      { where: { ot_ladder_id: ladderId } }
    );
    //cancel order in orders tabel
    const isOrderCanceled = await dd_orders.update(
      { order_status: "CANCELED" },
      { where: { order_ladder_id: ladderId } }
    );
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500, error);
  }
};

const createRealTradingOrder = async (orderObject, options = {}) => {
    try {
        let isInitialBuy = false;
        if (options.isInitialBuy && options.isInitialBuy == true) {
            isInitialBuy = options.isInitialBuy;
        }

        console.log("IN createRealTradingOrder", orderObject)
        if (!orderObject.order_original_id) {
            const largestOriginalId = await dd_orders.max("order_original_id");
            orderObject.order_original_id = largestOriginalId + 1;
        }

        let duplicateOrderList = [];
        let createOrderList = [];

        let isDuplicateOrder = await dd_orders.findOne({
            where: orderObject,
            raw: true,
        });

        const user = { broker: "AngelOne", userId: orderObject.order_user_id }
        const traTradingService = new TradingService(user);
        if (isDuplicateOrder != null && options.GTT_ORDER) {
            duplicateOrderList.push(orderObject);
        } else {
            console.log("Going in angelOneWebsocketOrderStatus");
            const isGreaterThan250 = orderObject.order_open_price >= 250;
            if (isGreaterThan250) {
                const orderIsBuy = orderObject.order_type == "BUY";
                const difference = orderIsBuy
                    ? (convertToCurrency(orderObject.order_open_price) % 0.05).toFixed(2)
                    : (
                        0.05 -
                        (convertToCurrency(orderObject.order_open_price) % 0.05)
                    ).toFixed(2);

                if (convertToCurrency(difference) != 0.05) {
                    if (orderIsBuy) {
                        const newPrice = (
                            convertToCurrency(orderObject.order_open_price) -
                            convertToCurrency(difference)
                        ).toFixed(2);
                        orderObject.order_open_price = newPrice;
                    } else {
                        const newPrice = (
                            convertToCurrency(orderObject.order_open_price) +
                            convertToCurrency(difference)
                        ).toFixed(2);
                        orderObject.order_open_price = newPrice;
                    }
                }
            }

            await traTradingService.webSocketOrderStatus(orderObject.order_user_id);

            const message = await verifyOrderBookOfUser(orderObject.order_user_id);

            // before creating new order clear timeOut if there is any close socket connection exist
            if (userSockets[orderObject.order_user_id]?.closeSocketTimeout) {
                const previousCloseSocketTimeout = userSockets[orderObject.order_user_id].closeSocketTimeout;
                clearTimeout(previousCloseSocketTimeout);
            }

            // before placing any order check weather open order price is outside the circuit limit or not
            const ltp_data = await traTradingService.getMarketData(orderObject.order_ticker_id);

            let isGttOrder = false;
            let responseFromPlacedOrder = {}
            if (convertToCurrency(orderObject.order_open_price) >= convertToCurrency(ltp_data.lowerCircuit)
                && convertToCurrency(orderObject.order_open_price) <= convertToCurrency(ltp_data.upperCircuit)) {
                responseFromPlacedOrder = await traTradingService.placeOrder(orderObject, options);
            } else {
                isGttOrder = true
                responseFromPlacedOrder = await traTradingService.placeGttOrder(orderObject, options);
            }

            // const response = await angelOnePlaceOrder(createAngelOnePlaceOrderObject(orderObject, options), orderObject);
            if (responseFromPlacedOrder.status == true) {
                if (isGttOrder) {
                    orderObject.broker_gtt_id = responseFromPlacedOrder.data.id;
                    const placeOrderDetails = await traTradingService.getGttOrderDetails({ broker_gtt_id: responseFromPlacedOrder.data.id });

                    if (placeOrderDetails.status == "NEW") {
                        const orderDetails = await fetchOrderDetailsByBrokerGttOrderId(responseFromPlacedOrder.data.id);
                        createOrderList.push(orderDetails);
                    }

                } else {
                    orderObject.broker_order_id = responseFromPlacedOrder.data.orderid;
                    orderObject.broker_uid = responseFromPlacedOrder.data.uniqueorderid;

                    const placeOrderDetails = await traTradingService.getOrderDetails({ broker_uid: responseFromPlacedOrder.data.uniqueorderid });
                    // const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, responseFromPlacedOrder.data.uniqueorderid);
                    console.log("placeOrderDetails", placeOrderDetails);

                    if (placeOrderDetails.status == "open" || placeOrderDetails.status == "complete") {
                        const orderDetails = await fetchOrderDetailsByBrokerOrderId(responseFromPlacedOrder.data.orderid);
                        orderObject.order_id = orderDetails.order_id;
                        createOrderList.push(orderDetails);

                    } else if (placeOrderDetails.status == "rejected") {
                        const orderDetails = await fetchOrderDetailsByBrokerOrderId(responseFromPlacedOrder.data.orderid);
                        orderObject.order_id = orderDetails.order_id;
                        // If reason is ckt limit
                        if (placeOrderDetails.text.includes("circuit limit")) {
                            createOrderList.push(orderDetails);
                        } else {
                            await dd_orders.update({ order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderDetails.order_id } });
                            throw new InternalServerError("Order rejected by AngelOne", 422, placeOrderDetails.text);
                        }
                    }
                }


            } else {
                console.log("Error in createRealTradingOrder", responseFromPlacedOrder.errorcode);
                throw new InternalServerError(responseFromPlacedOrder.message, responseFromPlacedOrder.errorcode);
            }

            if (isInitialBuy == true) {
                console.log("Adding order to queue for processing...");
                // await orderQueue.add(orderObject, { delay: 120000 });
                // await orderQueue.add(orderObject, { delay: 1000 * 30 }); // 30 seconds delay
            }

            await updateCountFieldsInAccountTbl(
                orderObject.order_user_id,
                orderObject.order_trading_mode
            );

            return {
                status: true,
                duplicateOrderList: duplicateOrderList,
                createOrderList: createOrderList,
            };
        }
    } catch (error) {
        console.log("Error in createRealTradingOrder: ", error);
        throw error;
        // return { status: false, message: "Error", error: error };
    }
};

module.exports = {
  executeOrderForSimulation,
  fetchAllOpenOrder,
  updateOrderStatusParameters,
  updateOrderPerformanceParameters,
  createOrder,
  handleInitialOrder,
  fetchAllOpenOrderOfLadder,
  cancelSimulatedOrder,
  fetchAllOpenOrderOfByLadId,
  cancelSimulatedOrderOfLadder,
  updateLadderRecentOrderAndPrevNextParameters,
};
async function delay() {
  await new Promise((resolve) => setTimeout(resolve, time / 3));
  if (orderDetails.order_units > 0) {
    if (orderDetails.order_units < stocks_to_be_bought) {
      currentPrice = await findTickerPriceByLadIdFromDB(user_id, lad_id);
      let ca = calculateCa(
        newCashAllocated,
        orderDetails.order_units,
        currentPrice
      );
      let x = calculateX(currentPrice, ca, ladderDetails.lad_target_price);
      buyOrderObject = {
        order_type: "Sell",
        order_status: "OPEN",
        order_user_id: user_id,
        order_position_id: ladderDetails.lad_position_id,
        order_automated: true,
        order_open_price: currentPrice,
        order_trading_mode: ladderDetails.lad_trading_mode,
        order_units: x,
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: ladderDetails.lad_exchange,
        order_ticker_id: ladderDetails.lad_ticker_id,
        order_stock_name: ladderDetails.lad_ticker,
        order_ladder_id: ladderDetails.lad_id,
        order_follow_up: "FomoSellOrder",
      };
    } else {
      let x = calculateX();
    }
  }
}
const calculateCa = async (old_ca, units, currentPrice) => {
  let ca = old_ca - units * currentPrice;
  return ca;
};
const calculateX = async (current_price, ca, target_price) => {
  try {
    let x =
      (ca / current_price) *
      ((2 * target_price - 2 * current_price) /
        (2 * target_price - current_price));
    x = Math.floor(x);
    return x;
  } catch (e) {
    throw e;
  }
};
