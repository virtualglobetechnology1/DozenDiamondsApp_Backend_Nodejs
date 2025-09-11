const { dd_orders } = require("../../models/order/orderModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const {
  successResponse,
  errorResponse,
  InternalServerError,
  NotFoundError,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");
const { getCurrentPrice } = require("../reuse/reusableMethods");
const {
  fetchAllOpenOrder,
} = require("../order/orderMethods");
const { findPreviousTradeId } = require("./tradeMethods");
const { convertToCurrency } = require("../reuse/conversion");
const { create_user_activity } = require("../activity/activityMethods");
const nodemailer = require("../nodemailer");

const {
  createRealTradingOrder,
} = require("../websocket/angelOneWebSocket/brokerWebSocketService");
const { dd_registrations } = require("../../util/associations");
const { createOrderTrades } = require("../orderTrade/orderTradeMethods");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { Sequelize, Op } = require("sequelize");
const TradingService = require("../../broker/tradingService");
const { getCurrentPriceBasedOnTradingMode } = require("../stock/stockMethods");

const { formatDate } = require("../../util/date.js");
const { BrokerInterface } = require("../../broker/broker.js");

/**
 * Fetch all unsettled trades for the logged-in user.
 * Ensures the response is a flat object and dates are pre-formatted.
 */
const fetchTradeRows = async (baseWhere, type) => {
  if (type === "RECENT") {
    // First, get the maximum trade_id for each ladder
    const maxTradesByLadder = await dd_trades.findAll({
      where: baseWhere,
      attributes: [
        'trade_ladder_id',
        [Sequelize.fn('MAX', Sequelize.col('trade_id')), 'max_trade_id']
      ],
      group: ['trade_ladder_id'],
      raw: true
    });

    const maxTradeIds = maxTradesByLadder.map(row => row.max_trade_id);

    // Handle case where no trades found
    if (maxTradeIds.length === 0) {
      return [];
    }

    // Then fetch complete records for those trade_ids
    return dd_trades.findAll({
      where: {
        ...baseWhere,
        trade_id: { [Op.in]: maxTradeIds }
      },
      order: [["trade_id", "DESC"]], // Order by trade_id to get highest first
      raw: true
    });
  }

  // For non-RECENT, fetch all
  return dd_trades.findAll({
    where: baseWhere,
    order: [["createdAt", "DESC"]],
    raw: true,
  });
};

const fetchAllUnsettledTradesPostMethod = async (req, res) => {
  try {
    const { ticker_name: tickerName, type } = req.body;
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;

    // ---------- 1. Build one reusable where-clause -------------------------
    const baseWhere = {
      trade_user_id: userId,
      trade_status: "UNSETTLED",
      trade_trading_mode: tradingMode,
      isDeleteTrade: false,
      ...(tickerName && { trade_ticker: tickerName }),
      // Removed the problematic order_id condition
    };

    // ---------- 2. Fetch trades (RECENT or ALL) ----------------------------
    const tradeRows = await fetchTradeRows(baseWhere, type);

    console.log("here is the tradeRows: ", tradeRows);

    // ---------- 3. Enrich each trade in parallel ---------------------------
    const enriched = await Promise.all(
      tradeRows.map(async row => {
        const orders = await getOpenOrders(row, userId, tradingMode);
        const price = await getCurrentPriceBasedOnTradingMode(
          tradingMode, { tickerId: row.trade_ticker_id }, userId);

        return {
          ...row,
          order_follow_up: orders[0]?.order_follow_up ?? null,
          active_orders_count: orders.length,
          current_price: `${price}`, // Fixed this line
          createdAt: formatDate(row.createdAt),
          updatedAt: formatDate(row.updatedAt),
        };
      })
    );

    return successResponse(res, 200, "Success", enriched);
  } catch (err) {
    console.error("fetchAllUnsettledTradesPostMethod:", err);
    return errorResponse(
      res,
      new InternalServerError(
        err.message,
        500,
        "An unexpected error occurred while fetching unsettled trades."
      ),
      req.url
    );
  }
};

/* ---------------- Helper functions -------------------------------------- */
const getOpenOrders = async (trade, userId, tradingMode) => {
  const base = {
    order_user_id: userId,
    order_status: "OPEN",
    order_trading_mode: tradingMode,
    isDeletedOrders: false,
  };

  // 1️⃣ try ladder-id, 2️⃣ fallback to position-id
  const byLadder = await dd_orders.findAll({ 
    where: { ...base, order_ladder_id: trade.trade_ladder_id }, 
    raw: true 
  });
  
  if (byLadder.length) return byLadder;
  
  if (trade.trade_position_id) {
    return dd_orders.findAll({ 
      where: { ...base, order_position_id: trade.trade_position_id }, 
      raw: true 
    });
  }
  
  return [];
};

const fetchAllUnsettledTrades = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
    const tradeDetails = await dd_trades.findAll({
      where: {
        trade_user_id: userId,
        trade_status: "UNSETTLED",
        trade_trading_mode: tradingMode,
        isDeleteTrade: false,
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
          isDeletedOrders: false,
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
            isDeletedOrders: false,
          },
        });
      }
      // console.log("orderList -- ", orderList);
      for (let order of orderList) {
        trade.order_follow_up = order.order_follow_up;
      }
      const tickerData = { tickerId: trade.trade_ticker_id }
      const currentPrice = await getCurrentPriceBasedOnTradingMode(tradingMode, tickerData, userId);
      trade.current_price = currentPrice;
    }
    console.log("here is the tradeDetails: ", tradeDetails);
    return successResponse(res, 200, "Success", tradeDetails);
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching All Unsettled Trades."
      ),
      req.url
    );
  }
};

const replicateTradeController = async function (req, res) {
  const {executeOrderForSimulation  } = require("../order/orderMethods.js")
  try {
    const { userId } = req;
    const trade_user_id = userId;
    const { trade_id, unit, follow_up_price } = req.body;
    const tradingMode = req.current_trading_mode;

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
        "trade_trading_mode",
      ],
    });

    const account_details = await dd_user_account_details.findOne({
      attributes: ["account_unallocated_cash"],
      where: {
        account_user_id: trade_user_id,
        account_trading_mode: trade.trade_trading_mode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });

    const cashForReplicate =
      convertToCurrency(trade.trade_execution_price) * convertToUnits(unit);

    if (tradingMode == "REAL") {
      const userId = convertToUnits(req.userId);
      const user = { broker: "AngelOne", userId: userId };
      const traTradingService = new TradingService(user);
      const fundsAndMarginData = await traTradingService.getFundsAndMargin();

      const ladderDetails = await dd_ladders_implementation.findAll({
        where: {
          lad_user_id: userId,
          lad_deleted: { [Op.eq]: 0 },
          lad_trading_mode: "REAL",
          isDeleteLadImp: false,
        },
        raw: true,
      });

      const replicateOrderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_type: "BUY",
          order_status: "OPEN",
          order_trading_mode: "REAL",
          isDeletedOrders: false,
          order_follow_up: "replicate_trade_no_follow_up",
        },
        raw: true,
      });

      let total_cash_allocated_in_ladder = 0;
      if (ladderDetails.length > 0) {
        total_cash_allocated_in_ladder = ladderDetails.reduce(
          (total, ladder) =>
            total + convertToCurrency(ladder.lad_cash_allocated || 0),
          0
        );
      }

      let total_cash_in_replicate_order = 0;
      if (replicateOrderList.length > 0) {
        total_cash_in_replicate_order = replicateOrderList.reduce(
          (total, order) => {
            return (
              total +
              convertToCurrency(order.order_open_price) *
              convertToUnits(order.order_units)
            );
          },
          0
        );
      }

      const allocatedCash =
        total_cash_allocated_in_ladder + total_cash_in_replicate_order;
      const availableCash =
        convertToCurrency(fundsAndMarginData.availablecash) -
        convertToCurrency(allocatedCash);
      if (
        convertToCurrency(availableCash) < convertToCurrency(cashForReplicate)
      ) {
        throw new BadRequestError(
          `Cash required for replication must be less than or equal to the ${availableCash}.`
        );
      }
    } else {
      if (
        cashForReplicate >
        convertToCurrency(account_details.account_unallocated_cash)
      ) {
        return errorResponse(
          res,
          new BadRequestError(
            "Cash required for replication must be less than or equal to the unallocated cash available in the account."
          ),
          req.url
        );
      }
    }

    if (!trade) {
      return errorResponse(
        res,
        new NotFoundError(
          "Trade not found",
          404,
          "The requested trade does not exist."
        ),
        req.url
      );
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

    const lastExecutedOrder = await dd_orders.findOne({
      attributes: ["order_id", "cumulative_executed_orders"],
      where: {
        order_ladder_id: ladderDetails.lad_id,
        order_status: "CLOSED",
        isDeletedOrders: false,
      },
      raw: true,
      order: [["createdAt", "DESC"]],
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
      previous_ladder_order_id: null,
      cumulative_executed_orders: lastExecutedOrder.cumulative_executed_orders,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0,
      order_lad_unsold_stocks_cash_gain: 0.0,
    };

    let buyOrderDetails = null;
    if (ladderDetails.lad_trading_mode == "REAL") {
      buyOrderDetails = await createRealTradingOrder(buyOrderObject);
    } else {
      const brokerInterface = new BrokerInterface();
      buyOrderDetails = await brokerInterface.createOrder(
        buyOrderObject,
        ladderDetails.lad_trading_mode,
        res
      );
    }

    await dd_user_account_details.update(
      {
        account_unallocated_cash: Sequelize.literal(
          `account_unallocated_cash - ${cashForReplicate}`
        ),
        account_cash_for_new_ladders: Sequelize.literal(
          `account_cash_for_new_ladders - ${cashForReplicate}`
        ),
      },
      {
        where: {
          account_user_id: trade_user_id,
          account_trading_mode: trade.trade_trading_mode,
          isAccountDetailsDeleted: false,
        },
      }
    );

    const previousTradeId = await findPreviousTradeId(
      ladderDetails.lad_id,
      trade_user_id,
      res
    );

    const previousTrade = await dd_trades.findOne({
      where: {
        trade_id: previousTradeId,
      },
      raw: true,
      order: [["trade_id", "DESC"]],
    });

    let orderTradeObject = {
      ot_order_type: "BUY",
      ot_order_status: "OPEN",
      ot_user_id: trade_user_id,
      ot_position_id: ladderDetails.lad_position_id,
      ot_ladder_id: ladderDetails.lad_id,
      ot_automated: 1,
      ot_trade_execution_price: null,
      ot_trading_mode: ladderDetails.lad_trading_mode,
      ot_trade_units: previousTrade.trade_unsettled_trade_units,
      ot_order_units: unit,
      ot_trade_order_units: unit,
      ot_trade_buy_price: trade.trade_execution_price,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: ladderDetails.lad_exchange,
    };

    if (buyOrderDetails && buyOrderDetails?.createOrderList.length > 0) {
      orderTradeObject.ot_order_id =
        buyOrderDetails.createOrderList[0].order_id;
      await createOrderTrades(
        orderTradeObject,
        ladderDetails.lad_trading_mode,
        res
      );
    }

    type = `Open Order`;
    jsonData = {};
    jsonData.buy_entry = convertToCurrency(buyOrderDetails.createOrderList[0].order_open_price);
    jsonData.buyQuantity = convertToUnits(buyOrderObject.order_units);

    await create_user_activity(
      `${buyOrderObject.order_stock_name} (${buyOrderObject.order_exchange}) Replicate Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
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
          isDeletedOrders: false,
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

    return successResponse(res, 200, "Success", {
      success: {
        description: "Replica Trade Successfully Done.",
        suggestion: "No further action is required.",
      },
    });
  } catch (error) {
    console.log("tradeResponse", error);
    return errorResponse(res, error, req.url);
  }
};

const reduceTradeController = async function (req, res) {
    const {executeOrderForSimulation  } = require("../order/orderMethods.js")
  try {
    const { userId } = req;
    const trade_user_id = userId;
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
        "trade_unsettled_trade_units",
        "trade_ladder_id",
      ],
    });

    if (!trade) {
      return errorResponse(
        res,
        new BadRequestError(
          "Trade not found",
          400,
          "The requested trade does not exist."
        ),
        req.url
      );
    }

    const openNormalSellOrder = await dd_orders.findOne({
      where: {
        order_type: "SELL",
        order_status: "OPEN",
        isDeletedOrders: false,
        order_ladder_id: trade.trade_ladder_id,
        order_follow_up: "Buy&Sell",
      },
      raw: true,
    });

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: trade.trade_ladder_id,
      },
    });

    if (
      convertToCurrency(openNormalSellOrder.order_open_price) <
      convertToCurrency(price) ||
      convertToCurrency(price) <
      convertToCurrency(ladderDetails.lad_last_trade_price)
    ) {
      return errorResponse(
        res,
        new BadRequestError(
          "Price must be greater than the last traded price and lower than the open sell order price"
        ),
        req.url
      );
    } else if (
      convertToUnits(unit) >= convertToUnits(trade.trade_unsettled_trade_units)
    ) {
      return errorResponse(
        res,
        new BadRequestError("Given units must be less than the trade units"),
        req.url
      );
    }

    // find reduce order first
    const sumOfReduceOrderUnits = await dd_orders.sum("order_units", {
      where: {
        order_status: "OPEN",
        manual_order_trade_id: trade_id,
        order_follow_up: "reduce_trade_no_follow_up",
        isDeletedOrders: false,
      },
    });

    const sumOfTradeUnsettledUnit = await dd_trades.sum(
      `trade_unsettled_trade_units`,
      {
        where: {
          trade_status: "UNSETTLED",
          trade_user_id: trade_user_id,
          trade_ladder_id: ladderDetails.lad_id,
          isDeleteTrade: false,
        },
      }
    );

    if (
      convertToUnits(unit) >
      convertToUnits(sumOfTradeUnsettledUnit) -
      convertToUnits(Math.abs(openNormalSellOrder.order_units))
    ) {
      console.log("Given units must be less than___");
      return errorResponse(
        res,
        new BadRequestError(
          `Given units must be less than or equal to ${convertToUnits(sumOfTradeUnsettledUnit) -
          convertToUnits(Math.abs(openNormalSellOrder.order_units))
          }`
        ),
        req.url
      );
    } else if (sumOfReduceOrderUnits != null) {
      if (
        convertToUnits(unit) >
        convertToUnits(trade.trade_unsettled_trade_units) -
        Math.abs(sumOfReduceOrderUnits)
      ) {
        return errorResponse(
          res,
          new BadRequestError(
            `Given units must be less than or equal ${convertToUnits(trade.trade_unsettled_trade_units) -
            Math.abs(sumOfReduceOrderUnits)
            }`
          ),
          req.url
        );
      } else if (
        convertToUnits(unit) >
        convertToUnits(sumOfTradeUnsettledUnit) -
        convertToUnits(Math.abs(openNormalSellOrder.order_units)) -
        Math.abs(sumOfReduceOrderUnits)
      ) {
        return errorResponse(
          res,
          new BadRequestError(
            `Given units must be less than or equal to ${convertToUnits(sumOfTradeUnsettledUnit) -
            convertToUnits(Math.abs(openNormalSellOrder.order_units)) -
            Math.abs(sumOfReduceOrderUnits)
            }`
          ),
          req.url
        );
      }
    } else if (
      convertToUnits(unit) >
      convertToUnits(sumOfTradeUnsettledUnit) -
      convertToUnits(Math.abs(openNormalSellOrder.order_units))
    ) {
      console.log("Given units must be less than___");
      return errorResponse(
        res,
        new BadRequestError(
          `Given units must be less than or equal to ${convertToUnits(sumOfTradeUnsettledUnit) -
          convertToUnits(Math.abs(openNormalSellOrder.order_units))
          }`
        ),
        req.url
      );
    }

    const lastExecutedOrder = await dd_orders.findOne({
      attributes: ["order_id", "cumulative_executed_orders"],
      where: {
        order_ladder_id: ladderDetails.lad_id,
        order_status: "CLOSED",
        isDeletedOrders: false,
      },
      raw: true,
      order: [["createdAt", "DESC"]],
    });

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
      previous_ladder_order_id: null,
      cumulative_executed_orders: lastExecutedOrder.cumulative_executed_orders,
      order_lad_unsold_stocks_cash_gain: 0.0,
      order_settled_trade_units: 0,
      order_unsettled_trade_units: 0,
    };

    // create sell order
    let sellOrderDetails = null;
    if (ladderDetails.lad_trading_mode == "REAL") {
      sellOrderDetails = await createRealTradingOrder(sellOrderObject);
    } else {
      const brokerInterface = new BrokerInterface();
      sellOrderDetails = await brokerInterface.createOrder(
        sellOrderObject,
        ladderDetails.lad_trading_mode,
        res
      );
    }

    if (!sellOrderDetails) {
      let isDuplicateOrder = await dd_orders.findOne({
        where: sellOrderObject,
        raw: true,
      });

      if (isDuplicateOrder) {
        return errorResponse(
          res,
          new BadRequestError("Duplicate order exist with same price and unit"),
          req.url
        );
      }
    }

    const previousTradeId = await findPreviousTradeId(
      ladderDetails.lad_id,
      trade_user_id,
      res
    );

    const previousTrade = await dd_trades.findOne({
      where: {
        trade_id: previousTradeId,
      },
      raw: true,
      order: [["trade_id", "DESC"]],
    });

    const sellOrderTradeObject = {
      ot_order_type: "SELL",
      ot_order_status: "OPEN",
      ot_user_id: trade_user_id,
      ot_position_id: ladderDetails.lad_position_id,
      ot_ladder_id: ladderDetails.lad_id,
      ot_automated: 1,
      ot_trade_execution_price: null,
      ot_trading_mode: ladderDetails.lad_trading_mode,
      ot_order_units: -unit,
      ot_trade_order_units: -unit,
      ot_trade_units: previousTrade.trade_unsettled_trade_units,
      ot_order_closed_units: 0,
      ot_cash_gain: 0,
      ot_realized_profit: 0,
      ot_exchange: ladderDetails.lad_exchange,
      ot_trade_buy_price: previousTrade.trade_execution_price,
    };

    let tradesToSettle = [];
    if (ladderDetails.lad_current_quantity >= unit) {
      let remainingQtyToSettle = unit;
      let currentTradeId = ladderDetails.lad_recent_trade_id; //2,1

      while (remainingQtyToSettle > 0 && currentTradeId) {
        // Fetch trade details
        const tradeDetails = await dd_trades.findByPk(currentTradeId, {
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        let availableQtyInTrade = tradeDetails.trade_unsettled_trade_units; //10,10

        if (availableQtyInTrade > 0) {
          let qtyToSettle = Math.min(availableQtyInTrade, remainingQtyToSettle); //10,5

          tradesToSettle.push({
            tradeId: currentTradeId,
            qtySettled: qtyToSettle,
          });

          remainingQtyToSettle -= qtyToSettle; //5
        }
        currentTradeId = tradeDetails.trade_previous_trade_id;
      }

      if (sellOrderDetails) {
        if (sellOrderDetails.createOrderList.length != 0) {
          sellOrderTradeObject.ot_order_id =
            sellOrderDetails.createOrderList[0].order_id;

          for (const trade of tradesToSettle) {
            (sellOrderTradeObject.ot_trade_id = trade.tradeId),
              (sellOrderTradeObject.ot_trade_order_units = trade.qtySettled),
              await createOrderTrades(
                sellOrderTradeObject,
                ladderDetails.lad_trading_mode,
                res
              );
          }
        }
      }
    }

    type = `Open Order`;
    jsonData = {};
    jsonData.sell_entry = convertToCurrency(sellOrderDetails.createOrderList[0].order_open_price);
    jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);

    await create_user_activity(
      `${sellOrderObject.order_stock_name} (${sellOrderObject.order_exchange}) Reduce Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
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
    return errorResponse(
      res,
      new InternalServerError(error.message, 500, "Failed to reduce Trade."),
      req.url
    );
  }
};

const downloadTradeCsv = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    let tradeData = await dd_trades.findAll({
      attributes: [
        "trade_status",
        "trade_type",
        "trade_position_id",
        "trade_ladder_id",
        "trade_total_units",
        "trade_execution_price",
        "trade_automated",
        "trade_cash_gain",
        "trade_realized_profit",
        "trade_previous_trade_id",
        "trade_ticker_id",
        "trade_ticker",
        "trade_unsettled_trade_units",
        "trade_extra_cash_generated",
      ],
      where: {
        trade_user_id: userId,
        trade_trading_mode: req.current_trading_mode,
        isDeleteTrade: false,
      },
      raw: true,
    });

    if (tradeData.length === 0) {
      return errorResponse(
        res,
        new NotFoundError(
          "No Trade data available to generate a CSV file.",
          404,
          "Please ensure that your search criteria are correct or that the trade data exists. If you need assistance with creating trade data or have any queries, please contact support."
        ),
        req.url
      );
    }

    console.log(tradeData, "tradeData");

    let filteredCsvTradeData = tradeData.map((trade, index) => ({
      No: index + 1,
      Trade_Ticker: trade.trade_ticker,
      Trade_Status: trade.trade_status,
      Trade_Type: trade.trade_type,
      Trade_Position_ID: trade.trade_position_id,
      Trade_Ladder_ID: trade.trade_ladder_id,
      Trade_Total_Units: trade.trade_total_units,
      Trade_Execution_Price: trade.trade_execution_price,
      Trade_Cash_Gain: trade.trade_cash_gain ? trade.trade_cash_gain : "0.00",
      Trade_Realized_Profit: trade.trade_realized_profit
        ? trade.trade_realized_profit
        : "0.00",
      Trade_Unsettled_Units: trade.trade_unsettled_trade_units,
      Trade_Extra_Cash_Generated: trade.trade_extra_cash_generated,
    }));
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: userId },
      raw: true,
    });

    if (!userDetails) {
      return errorResponse(
        res,
        new NotFoundError(
          "User not found",
          404,
          "Please ensure that the user ID is correct or that the user exists. If you need assistance with creating a user or have any queries, please contact support."
        ),
        req.url
      );
    }

    let emailSubject = "User-Open-Order-CSV";
    let fileName = `${userDetails.reg_username}-Open-Order`;
    let selectedTemplate = "analytics";
    let userData = {
      email: userDetails.reg_email,
      name: userDetails.reg_username,
      message: `A CSV document is attached containing user open order records.
                  Thank you for choosing our services. If you have any questions or require further assistance, please do
                  not hesitate to contact us.`,
    };
    if (filteredCsvTradeData.length == 0) {
      return errorResponse(
        res,
        new BadRequestError(
          "No order data found",
          400,
          "We could not find any order data matching your request."
        ),
        req.url
      );
    }
    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123",
      },
    ];
    nodemailer.nodemailer(
      filteredCsvTradeData,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );

    return successResponse(
      res,
      200,
      "The Trade CSV file has been generated and sent to your email.",
      {
        description:
          "The CSV file containing your requested Trade data has been successfully created and emailed to you.",
        suggestion:
          "Please check your email to download and review the CSV file.",
      }
    );
  } catch (err) {
    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred on the server.",
        500,
        "Failed to download CSV file."
      ),
      req.url
    );
  }
};

module.exports = {
  fetchAllUnsettledTrades,
  replicateTradeController,
  reduceTradeController,
  downloadTradeCsv,
  fetchAllUnsettledTradesPostMethod,
};
