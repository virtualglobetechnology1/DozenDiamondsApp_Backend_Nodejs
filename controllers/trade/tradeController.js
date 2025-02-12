const { dd_orders } = require("../../models/order/orderModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");
const { getCurrentPrice } = require("../reuse/reusableMethods");
const {
  fetchAllOpenOrder,
  executeOrderForSimulation,
} = require("../order/orderMethods");
const { processOrderTrade } = require("./tradeMethods");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const {
  createOrder,
  updateOrderStatusParameters,
} = require("../order/orderMethods");
const { convertToCurrency } = require("../reuse/conversion");
const { create_user_activity } = require("../activity/activityMethods");

const {
  calculateCashGain,
  calculateExtraCashGenerated,
} = require("../calculations/calculations");
const { createRealTradingOrder } = require("../websocket/brokerWebSocketController");

const fetchAllUnsettledTrades = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const tradeDetails = await dd_trades.findAll({
      where: {
        trade_user_id: userId,
        trade_status: "UNSETTLED",
        trade_trading_mode: tradingMode,
        isDeleteTrade: false
      },
      raw: true,
    });

    for (let trade of tradeDetails) {
      let orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_ladder_id: trade.trade_ladder_id,
          isDeletedOrders: false
        },
      });
      //find current price and store in order object
      if (orderList.length === 0) {
        orderList = await dd_orders.findAll({
          where: {
            order_user_id: userId,
            order_status: "OPEN",
            order_trading_mode: tradingMode,
            order_position_id: trade.trade_position_id,
            isDeletedOrders: false
          },
        });
      }
      console.log("orderList -- ", orderList);
      for (let order of orderList) {
        trade.order_follow_up = order.order_follow_up;
      }
      trade.current_price = await getCurrentPrice(
        trade.trade_ticker_id,
        userId,
        tradingMode
      );
    }
    return successResponse(res, 200, "Success", tradeDetails);
  } catch (error) {
    console.log("error", error);
    return errorResponse(res, 500);
  }
};

const replicateTradeController = async function (req, res) {
  try {
    const { id } = req.params;
    const trade_user_id = id;
    const { trade_id, unit, follow_up_price } = req.body;

    const trade = await dd_trades.findOne({
      where: {
        trade_id: trade_id,
        trade_user_id: trade_user_id,
      },
      attributes: [
        "trade_ladder_id",
        "trade_status",
        "trade_execution_price",
        "trade_realized_profit",
        "trade_ticker",
      ],
    });

    if (!trade) {
      return res
        .status(404)
        .send({ status: false, message: "Trade not found" });
    }

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: trade.trade_ladder_id,
      },
      attributes: [
        "lad_position_id",
        "lad_id",
        "lad_initial_buy_price",
        "lad_trading_mode",
        "lad_cash_gain",
        "lad_name",
        "lad_ticker",
        "lad_exchange",
        "lad_ticker_id",
      ],
    });

    const buyOrderObject = {
      order_type: "BUY",
      order_status: "OPEN",
      order_user_id: trade_user_id,
      order_position_id: ladderDetails.lad_position_id,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: unit,
      order_cash_gain: ladderDetails.lad_cash_gain,
      order_ladder_name: ladderDetails.lad_name,
      order_open_price: trade.trade_execution_price,
      order_closed_units: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: trade.trade_ticker,
      order_follow_up: "replicate_trade_no_follow_up",
      manual_order_trade_id: trade_id,
      follow_up_price: follow_up_price,
      previous_ladder_order_id: null
    };

    const buyOrderDetails = null;
    if (ladderDetails.lad_trading_mode == "REAL") {
      buyOrderDetails = await createRealTradingOrder(buyOrderObject);
    } else {
      buyOrderDetails = await createOrder(
        buyOrderObject,
        ladderDetails.lad_trading_mode,
        res
      );
    }

    type = `Open Order`;
    jsonData = {};
    jsonData.buy_entry = convertToCurrency(buyOrderObject.order_open_price);
    jsonData.buyQuantity = convertToUnits(buyOrderObject.order_units);

    await create_user_activity(
      `${buyOrderObject.order_stock_name} Replicate Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
      buyOrderObject.order_user_id,
      buyOrderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );

    if (ladderDetails.lad_trading_mode !== "REAL") {
      const openOrderList = await dd_orders.findAll({
        where: {
          order_user_id: trade_user_id,
          order_status: "OPEN",
          order_trading_mode: ladderDetails.lad_trading_mode,
          order_follow_up: "replicate_trade_no_follow_up",
          isDeletedOrders: false
        },
        raw: true,
      });

      const initialBuy = false;
      await executeOrderForSimulation(
        openOrderList,
        initialBuy,
        res,
        trade_user_id,
        ladderDetails.lad_trading_mode
      );
    }

    res.status(200).send({
      status: true,
      message: "Success",
      success: {
        description: "Replica Trade Successfully Done.",
        suggestion: "No further action is required.",
      },
    });
  } catch (error) {
    console.log("tradeResponse", error);
    return res.status(500).send({ status: false, message: error.message });
  }
};

const reduceTradeController = async function (req, res) {
  try {
    const { id } = req.params;
    const trade_user_id = id;
    const { trade_id, unit, price } = req.body;

    const trade = await dd_trades.findOne({
      where: {
        trade_id: trade_id,
        trade_user_id: trade_user_id,
      },
      attributes: [
        "trade_ladder_id",
        "trade_status",
        "trade_execution_price",
        "trade_realized_profit",
        "trade_ticker",
      ],
    });

    if (!trade) {
      return res
        .status(400)
        .send({ status: false, message: "Trade not found" });
    }

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: trade.trade_ladder_id,
      },
      attributes: [
        "lad_position_id",
        "lad_id",
        "lad_initial_buy_price",
        "lad_trading_mode",
        "lad_cash_gain",
        "lad_name",
        "lad_ticker",
        "lad_exchange",
        "lad_ticker_id",
      ],
    });

    // console.log("trade_id, unit, price", trade_id, unit, price);

    const sellOrderObject = {
      order_type: "SELL",
      order_status: "OPEN",
      order_ladder_name: ladderDetails.lad_name,
      order_user_id: trade_user_id,
      order_position_id: ladderDetails.lad_position_id,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: -unit,
      order_cash_gain: 0,
      order_open_price: price,
      order_closed_units: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: trade.trade_ticker,
      order_follow_up: "reduce_trade_no_follow_up",
      manual_order_trade_id: trade_id,
      previous_ladder_order_id: null
    };

    // create sell order
    let sellOrderDetails = null;
    if (ladderDetails.lad_trading_mode == "REAL") {
      sellOrderDetails = await createRealTradingOrder(sellOrderObject);
    } else {
      sellOrderDetails = await createOrder(
        sellOrderObject,
        ladderDetails.lad_trading_mode,
        res
      );
    }

    type = `Open Order`;
    jsonData = {};
    jsonData.sell_entry = convertToCurrency(sellOrderObject.order_open_price);
    jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);

    await create_user_activity(
      `${sellOrderObject.order_stock_name} Reduce Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
      sellOrderObject.order_user_id,
      sellOrderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );

    if (ladderDetails.lad_trading_mode !== "REAL") {
      const openOrderList = await fetchAllOpenOrder(
        trade_user_id,
        ladderDetails.lad_trading_mode
      );

      const initialBuy = false;
      await executeOrderForSimulation(
        openOrderList.orderList,
        initialBuy,
        res,
        trade_user_id,
        ladderDetails.lad_trading_mode
      );
    }

    res.status(200).send({
      status: true,
      message: "Success",
      success: {
        description: "Reduce Trade Successfully Done.",
        suggestion: "No further action is required.",
      },
    });
  } catch (error) {
    return res.status(500).send({ status: false, message: error.message });
  }
};

module.exports = {
  fetchAllUnsettledTrades,
  replicateTradeController,
  reduceTradeController,
};
