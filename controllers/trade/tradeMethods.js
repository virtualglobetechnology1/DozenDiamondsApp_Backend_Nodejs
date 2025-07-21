const { Sequelize } = require("sequelize");
const { dd_orders } = require("../../models/order/orderModel");
const {
  dd_orders_trades,
} = require("../../models/ordersTrades/ordersTradesModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  errorResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const BrokerageCalculator = require("../../broker/brokerageCalculation");

const getUnrealizedProfitRequiredParameterList = async (userId) => {
  try {
    const AllRequiredTradeValueParameterList = await dd_trades.findAll({
      attributes: [
        "trade_id",
        "trade_execution_price",
        "trade_unsettled_trade_units",
        "trade_ticker",
        "trade_ticker_id",
        "trade_user_id",
      ],
      where: {
        trade_user_id: userId,
        trade_status: "OPEN",
        isDeleteTrade: false,
      },
      raw: true,
    });
    return AllRequiredTradeValueParameterList;
  } catch (error) {
    console.log("error", error);
    return { status: false, error: error };
  }
};
const findPreviousTradeId = async (ladderId, userId, res) => {
  try {
    // Finding the most recent trade for the user within the same ladder
    const previousTrade = await dd_trades.findOne({
      where: {
        trade_user_id: userId,
        trade_ladder_id: ladderId,
        trade_status: "UNSETTLED",
        trade_type: "BUY",
      },
      raw: true,
      order: [["trade_id", "DESC"]], // Order by trade_id in descending order to get the latest one
    });
    console.log("previousTrade-----", previousTrade);
    return previousTrade ? previousTrade.trade_id : null;
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while finding previous trade id."
      ),
      req.url
    );
  }
};
const updateCurrentTradeIdInPrevTrade = async (
  prevTradeId,
  currentTradeId,
  res
) => {
  try {
    // update next trade id in dd_trades tabel
    const isNextTradeIdUpdated = await dd_trades.update(
      { next_trade_id: currentTradeId },
      { where: { trade_id: prevTradeId } }
    );
    // console.log("isNextTradeIdUpdated", isNextTradeIdUpdated)
  } catch (error) {
    console.log("next_trade_id", error);
    throw error;
    // return errorResponse(res, 500);
  }
};
const createTrade = async (
  orderId,
  tradeCashGain,
  tradeReaLizedProfit,
  tradeExtraCashGenerated,
  res
) => {
  try {
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    console.log("orderDetails trade==============", orderDetails);

    const previousTradeId = await findPreviousTradeId(
      orderDetails.order_ladder_id,
      orderDetails.order_user_id,
      res
    );

    console.log("previousTradeId====", previousTradeId);
    const recentRun = await dd_recent_run.findOne({
      where: {
        user_id: orderDetails.order_user_id,
        trading_mode: orderDetails.order_trading_mode,
      },
    });

    const brokerageCalculator = new BrokerageCalculator("Angel one");
    await brokerageCalculator.loadBrokerDetails();
    const units = Math.abs(convertToUnits(orderDetails.order_units));
    const price = convertToCurrency(orderDetails.order_execution_price);

    const brokerage = brokerageCalculator.calculationBrokerage(units, price);
    const tax_details = brokerageCalculator.taxCalculation(
      units,
      price,
      brokerage,
      true
    );

    const tradeObject = {
      trade_order_ticket_number: orderId,
      trade_type: orderDetails.order_type,
      trade_status: "UNSETTLED",
      trade_ladder_name: orderDetails.order_ladder_name,
      trade_position_id: null,
      trade_user_id: orderDetails.order_user_id,
      trade_ladder_id: orderDetails.order_ladder_id,
      trade_total_units: orderDetails.order_units,
      trade_execution_price: orderDetails.order_execution_price,
      trade_automated: 1,
      trade_trading_mode: orderDetails.order_trading_mode,
      trade_settled_trade_units: 0,
      trade_cash_gain: tradeCashGain,
      trade_realized_profit: tradeReaLizedProfit,
      trade_exchange: orderDetails.order_exchange,
      trade_ticker_id: orderDetails.order_ticker_id,
      trade_ticker: orderDetails.order_stock_name,
      trade_unsettled_trade_units: orderDetails.order_units,
      trade_extra_cash_generated: tradeExtraCashGenerated,
      trade_previous_trade_id: previousTradeId,
      recent_run: recentRun?.dataValues?.recent_run_id,
      actual_brokerage_cost: brokerage.toFixed(2),
      total_tax_cost: tax_details.total.toFixed(2),
    };

    const tradeDetails = await dd_trades.create(tradeObject);

    // console.log(tradeDetails.dataValues, "tradeDetails");

    //if prev trade id is not null
    if (previousTradeId != null) {
      const currentTradeId = tradeDetails.dataValues.trade_id;
      await updateCurrentTradeIdInPrevTrade(
        previousTradeId,
        currentTradeId,
        res
      );
    }
    return { status: true, data: tradeDetails.dataValues };
  } catch (error) {
    console.log(error);
    throw error;
    // return errorResponse(res, 500, error);
  }
};

const updateTradeRelationParameters = async (tradeId, positionId, res) => {
  try {
    // console.log(tradeId, positionId)
    const updateData = {};

    if (positionId !== null && positionId !== undefined) {
      updateData.trade_position_id = positionId;
    }
    //update
    const isTradeRelationParameters = await dd_trades.update(updateData, {
      where: { trade_id: tradeId },
    });
    // console.log('isTradeRelationParameters', isTradeRelationParameters)
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating Trade Relation Parameters.  "
      ),
      req.url
    );
  }
};

const updateTradesUnits = async (
  orderId,
  ladderId,
  executedUnits,
  cashGain,
  realizedProfit,
  extraCashGenerated,
  res
) => {
  try {
    const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
      raw: true,
    });

    if (!ladderDetails) {
      return { success: false, message: "Ladder not found" };
    }

    let recentTradeId = ladderDetails.recent_trade_id;

    // Step 2: If recent_trade_id is null, find the most recent trade in dd_trades
    if (!recentTradeId) {
      const recentTrade = await dd_trades.findOne({
        where: { trade_ladder_id: ladderId },
        order: [["trade_id", "DESC"]], // Get the most recent trade
        raw: true,
      });

      if (!recentTrade) {
        return {
          success: false,
          message: "No recent trade found in dd_trades",
        };
      }

      recentTradeId = recentTrade.trade_id;

      // Update the recent_trade_id in dd_ladders_implementation if it was null
      await dd_ladders_implementation.update(
        { lad_recent_trade_id: recentTradeId },
        { where: { lad_id: ladderId } }
      );
    }

    //update units in trades tabel
    const updateData = {};

    if (
      executedUnits !== null &&
      executedUnits !== undefined &&
      executedUnits > 0
    ) {
      updateData.trade_unsettled_trade_units = executedUnits;
    }
    if (cashGain !== null && cashGain !== undefined) {
      updateData.trade_cash_gain = cashGain;
    }
    if (realizedProfit !== null && realizedProfit !== undefined) {
      updateData.trade_realized_profit = realizedProfit;
    }

    await dd_trades.update(
      { trade_unsettled_trade_units: executedUnits },
      { where: { trade_id: recentTradeId } }
    );

    //
    // Update trades where unsettled_trade_units = 0
    const tradesDetails = await dd_trades.findByPk(recentTradeId, {
      raw: true,
    });

    if (convertToUnits(tradesDetails.trade_unsettled_trade_units) == 0) {
      await dd_trades.update(
        { trade_status: "SETTLED" },
        { where: { trade_id: tradesDetails.trade_id } }
      );
      console.log(`${updatedRows} trades settled successfully.`);
    } else {
      console.log("No trades found to settle.");
    }

    // const tradesDetails = await dd_trades.findByPk(recentTradeId, { raw: true })

    return tradesDetails;
  } catch (error) {
    console.log("inside updateTradesToSettled", error);
    return errorResponse(res, 500, error);
  }
};

const updateTradesParameters = async (orderId, qtyToSettle, res) => {
  try {
    // console.log("updateTradesParameters", updateTradesParameters)
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });

    let ladderDetails = await dd_ladders_implementation.findByPk(
      orderDetails.order_ladder_id
    );

    console.log("orderDetails.manual_order_trade_id----", orderDetails);
    console.log(
      "orderDetails.manual_order_trade_id----",
      orderDetails.manual_order_trade_id
    );

    ladderDetails.lad_recent_trade_id =
      orderDetails.order_follow_up == "replicate_trade_no_follow_up"
        ? orderDetails.manual_order_trade_id
        : ladderDetails.lad_recent_trade_id;

    //update in trades tabel
    const fetchUnsettledTradeUnits = await dd_trades.findByPk(
      ladderDetails.lad_recent_trade_id,
      { raw: true }
    );

    //doing adding bcz in sell units are store in orders tabel in negative
    const newUnsettledTradeUnits =
      convertToCurrency(fetchUnsettledTradeUnits.trade_unsettled_trade_units) +
      convertToCurrency(qtyToSettle);
    // console.log("newUnsettledTradeUnits", newUnsettledTradeUnits)
    await dd_trades.update(
      { trade_unsettled_trade_units: newUnsettledTradeUnits },
      { where: { trade_id: ladderDetails.lad_recent_trade_id } }
    );

    //find if trade_unsettled_trade_units == zero update it to settled
    const tradeDetails = await dd_trades.findByPk(
      ladderDetails.lad_recent_trade_id,
      { raw: true }
    );
    if (tradeDetails.trade_unsettled_trade_units == 0) {
      await dd_trades.update(
        { trade_status: "SETTLED" },
        { where: { trade_id: ladderDetails.lad_recent_trade_id } }
      );
    }
  } catch (error) {
    console.log("error in updateTradesParameters", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating trades."
      ),
      req.url
    );
  }
};

const createTradeforReplicate = async function (
  orderId,
  tradeCashGain,
  tradeReaLizedProfit,
  tradeExtraCashGenerated,
  res
) {
  try {
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });

    const previousTradeId = orderDetails.manual_order_trade_id;
    const recentRun = await dd_recent_run.findOne({
      where: {
        user_id: orderDetails.order_user_id,
        trading_mode: orderDetails.order_trading_mode,
      },
    });

    const brokerageCalculator = new BrokerageCalculator("Angel one");
    await brokerageCalculator.loadBrokerDetails();
    const units = Math.abs(convertToUnits(orderDetails.order_units));
    const price = convertToCurrency(orderDetails.order_execution_price);

    const brokerage = brokerageCalculator.calculationBrokerage(units, price);
    const tax_details = brokerageCalculator.taxCalculation(
      units,
      price,
      brokerage,
      true
    );

    const tradeObject = {
      trade_type: "REPLICATE",
      trade_status: "UNSETTLED",
      trade_ladder_name: orderDetails.order_ladder_name,
      trade_position_id: null,
      trade_user_id: orderDetails.order_user_id,
      trade_ladder_id: orderDetails.order_ladder_id,
      trade_total_units: orderDetails.order_units,
      trade_execution_price: orderDetails.order_execution_price,
      trade_automated: 1,
      trade_trading_mode: orderDetails.order_trading_mode,
      trade_settled_trade_units: 0,
      trade_cash_gain: tradeCashGain,
      trade_realized_profit: tradeReaLizedProfit,
      trade_exchange: orderDetails.order_exchange,
      trade_ticker_id: orderDetails.order_ticker_id,
      trade_ticker: orderDetails.order_stock_name,
      trade_unsettled_trade_units: orderDetails.order_units,
      trade_extra_cash_generated: tradeExtraCashGenerated,
      trade_previous_trade_id: null,
      recent_run: recentRun?.dataValues?.recent_run_id,
      actual_brokerage_cost: brokerage.toFixed(2),
      total_tax_cost: tax_details.total.toFixed(2),
    };

    const tradeDetails = await dd_trades.create(tradeObject);

    // await dd_trades.update({recent_run:recentRun?.dataValues?.recent_run_id },{ where: { trade: tradeDetails?.dataValues?.trade_id , trade_user_id: orderDetails.order_user_id , trade_trading_mode:orderDetails.order_trading_mode}} )

    return { status: true, data: tradeDetails.dataValues };
  } catch (error) {
    console.log(error);
    return errorResponse(res, 500, error);
  }
};

const updateTradeforReduce = async function (
  unit,
  price,
  trade_id,
  trade_user_id
) {
  const brokerageCalculator = new BrokerageCalculator("Angel one");
  await brokerageCalculator.loadBrokerDetails();
  const units = Math.abs(convertToUnits(unit));
  const trade_exec_price = convertToCurrency(price);

  const brokerage = brokerageCalculator.calculationBrokerage(
    units,
    trade_exec_price
  );
  const tax_details = brokerageCalculator.taxCalculation(
    units,
    trade_exec_price,
    brokerage,
    false
  );

  const updatedTrades = await dd_trades.update(
    {
      trade_total_units: Sequelize.literal(`trade_total_units - ${unit}`),
      actual_brokerage_cost: Sequelize.literal(
        `actual_brokerage_cost + ${brokerage}`
      ),
      total_tax_cost: Sequelize.literal(
        `total_tax_cost + ${tax_details.total}`
      ),
      // trade_type: "SELL",
      trade_execution_price: price,
    },
    {
      where: {
        trade_id: trade_id,
        trade_user_id: trade_user_id,
      },
    }
  );
  return updatedTrades;
};

const processOrderTrade = async (
  trade_id,
  createOrder,
  trade_user_id,
  unit,
  ladderDetails,
  price,
  order_follow_up,
  cashGain,
  extraCashGenerated,
  res
) => {
  try {
    if (order_follow_up === "replicate_trade_no_follow_up") {
      const tradeResponse = await createTradeforReplicate(
        trade_id,
        createOrder,
        trade_user_id,
        unit,
        ladderDetails,
        cashGain,
        extraCashGenerated,
        res
      );
      if (tradeResponse) {
        return {
          message: "Replica Trade Successfully Done",
          data: tradeResponse,
        };
      }
    } else if (order_follow_up === "reduce_trade_no_follow_up") {
      const response = await updateTradeforReduce(
        unit,
        price,
        trade_id,
        trade_user_id
      );
      if (response) {
        return {
          message: "Reduce Trade Successfully Done",
          data: tradeResponse,
        };
      }
    }
  } catch (error) {
    console.error("Error processing trade:", error);
    return res.status(500).send({ status: false, message: error.message });
  }
};

module.exports = {
  createTrade,
  findPreviousTradeId,
  updateCurrentTradeIdInPrevTrade,
  updateTradeRelationParameters,
  getUnrealizedProfitRequiredParameterList,
  updateTradesUnits,
  updateTradesParameters,
  processOrderTrade,
  updateTradeforReduce,
  createTradeforReplicate,
};
