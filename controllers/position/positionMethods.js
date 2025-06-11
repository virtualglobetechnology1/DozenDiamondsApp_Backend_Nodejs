const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_positions } = require("../../models/position/positionModels");
const { dd_trades } = require("../../models/trade/tradeModels");
const { errorResponse } = require("../errorhandler/responseHandler");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const {
  updateLadderRelationParameters,
} = require("../ladder/ladderUpdateMethods");
const {
  updateOrderRelationParameters,
} = require("../order/orderUpdateMethods");

const {
  updateOrdersTradeRelationParameters,
} = require("../orderTrade/orderTradeMethods");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_user_configurations } = require("../../util/associations");
const { create_user_activity } = require("../activity/activityMethods");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_stock } = require("../../models/stock/stockModel");
/*
Author: Saif Rahman
To Do 
1. Whenever a order is executed, and the position is updated. Before updating the position check with the previously executed order
its total cash gain matches with the cash gain of the order (sum the latest orders of the ladders of that stock). Then update it
2. Send Email if error.
3. Cumulative Cash Gain and cumulative unsold stocks cash gain take the difference of the both and check with the realized profit in the ladder and the position. For position take the sum of the orders.
*/

const { dd_registrations } = require("../../util/associations");

const getPositionValueRequiredParameterList = async (userId) => {
  try {
    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: { reg_id: userId },
      raw: true,
    });
    const AllRequiredPositionValueParameterList = await dd_positions.findAll({
      attributes: [
        "postn_id",
        "postn_total_quantity",
        "postn_ticker",
        "postn_ticker_id",
        "postn_user_id",
        "postn_cash_left",
      ],
      where: {
        postn_user_id: userId,
        postn_position_status: "OPEN",
        isDeletedPosition: false,
        postn_trading_mode: tradingMode.trading_mode,
      },
      raw: true,
    });

    return AllRequiredPositionValueParameterList;
  } catch (error) {
    console.log("error", error);
    return { status: false, error: error };
  }
};

const createOrUpdatePosition = async (
  cashGain,
  orderUnits,
  realizedProfit,
  extraCashGenerated,
  orderDetails,
  unsoldStockCashGain,
  res
) => {
  try {
    //find  closed order
    // const closedOrderDetails = await dd_orders.findOne({ where: { order_id: orderId, order_status: "CLOSED", order_trading_mode: tradingMode }, raw: true })
    //check is position exist for ticker
    const checkTickerPositionExist = await dd_positions.findOne({
      where: {
        postn_ticker_id: orderDetails.order_ticker_id,
        postn_user_id: orderDetails.order_user_id,
        postn_trading_mode: orderDetails.order_trading_mode,
        postn_position_status: "OPEN",
        isDeletedPosition: false,
      },
    });

    const ladderDetails = await dd_ladders_implementation.findByPk(
      orderDetails.order_ladder_id
    );

    if (checkTickerPositionExist == null) {
      //  sum of lad_cash_allocated
      const totalCashAllocated = convertToCurrency(
        ladderDetails.lad_cash_allocated || 0
      ); // Use parseFloat to handle numeric
      const totalCashNeeded = convertToCurrency(
        ladderDetails.lad_cash_needed || 0
      ); // Use parseFloat to handle numeric values
      const totalExtraCashGenerated = extraCashGenerated; // Use parseFloat to handle numeric ;

      const positionAvgPurchasePrice = -(cashGain / orderUnits);
      //create position in db
      console.log("here is the order_execution_price: ", orderDetails);

      const recentRun = await dd_recent_run.findOne({
        where: {
          user_id: orderDetails.order_user_id,
          trading_mode: orderDetails.order_trading_mode,
        },
      });

      const postionObject = {
        postn_total_quantity: orderUnits,
        postn_ticker: ladderDetails.lad_ticker,
        postn_user_id: orderDetails.order_user_id,
        postn_position_status: "OPEN",
        postn_exchange: orderDetails.order_exchange,
        postn_trading_mode: orderDetails.order_trading_mode,
        postn_cash_allocated: totalCashAllocated,
        postn_average_purchase_price: positionAvgPurchasePrice,
        postn_automated: 1,
        postn_cash_gain: cashGain,
        postn_realized_profit: realizedProfit,
        postn_ticker_id: orderDetails.order_ticker_id,
        postn_cash_left: 0,
        postn_number_of_ladders: 0,
        postn_cash_needed: totalCashNeeded,
        postn_extra_cash_generated: totalExtraCashGenerated,
        postn_unsold_stock_cash_gain: cashGain,
        recent_run: recentRun?.dataValues?.recent_run_id,
        postn_last_executed_price: 0,
      };
      const positionDetails = await dd_positions.create(postionObject);

      await create_user_activity(
        `Position created for ladder ${ladderDetails.lad_id}`,
        postionObject.postn_user_id,
        ladderDetails.lad_id,
        {},
        "Position created",
        1,
        null,
        res
      );

      await dd_orders.update(
        { cumulative_cash_gain: cashGain },
        { where: { order_id: orderDetails.order_id } }
      );

      console.log(
        "positionDetails in createOrUpdate",
        positionDetails.dataValues
      );

      //update position id in realation paramerts
      await updateLadderRelationParameters(
        orderDetails.order_ladder_id,
        null,
        positionDetails.postn_id,
        res
      );

      const total_tax_cost = await dd_ladders_implementation.sum(
        "total_tax_cost",
        {
          where: {
            lad_position_id: positionDetails.postn_id,
            isDeleteLadImp: false,
          },
        }
      );

      const actual_brokerage_cost = await dd_ladders_implementation.sum(
        "actual_brokerage_cost",
        {
          where: {
            lad_position_id: positionDetails.postn_id,
            isDeleteLadImp: false,
          },
        }
      );

      await dd_positions.update(
        {
          total_tax_cost: convertToCurrency(total_tax_cost).toFixed(2),
          actual_brokerage_cost: convertToCurrency(
            actual_brokerage_cost
          ).toFixed(2),
        },
        { where: { postn_id: positionDetails.postn_id } }
      );

      await updateOrdersTradeRelationParameters(
        orderDetails.order_id,
        null,
        null,
        positionDetails.postn_id,
        res
      );
      await updateOrderRelationParameters(
        orderDetails.order_id,
        positionDetails.postn_id,
        res
      );

      return positionDetails.dataValues;
      // await updateTradeRelationParmerters()
    } else {
      console.log("else postion");

      const positionDetails = await dd_positions.findOne({
        where: {
          postn_user_id: orderDetails.order_user_id,
          postn_position_status: "OPEN",
          postn_ticker_id: orderDetails.order_ticker_id,
          postn_trading_mode: orderDetails.order_trading_mode,
          isDeletedPosition: false,
        },
        raw: true,
      });
      //update the position quantity , cash-gain , realized profit , extraCashGenerated
      const newPositionQty =
        convertToUnits(checkTickerPositionExist.postn_total_quantity) +
        convertToUnits(orderUnits);
      const newCashGain =
        convertToCurrency(checkTickerPositionExist.postn_cash_gain) + cashGain;
      const newRealizedProfit =
        convertToCurrency(checkTickerPositionExist.postn_realized_profit) +
        realizedProfit;
      const newExtraCashGenerated =
        convertToCurrency(checkTickerPositionExist.postn_extra_cash_generated) +
        extraCashGenerated;
      const newUnsoldStocksCashGain =
        convertToCurrency(
          checkTickerPositionExist.postn_unsold_stock_cash_gain
        ) + unsoldStockCashGain;
      const newPositionAvgPurchasePrice = -(newCashGain / newPositionQty);

      const total_tax_cost = await dd_ladders_implementation.sum(
        "total_tax_cost",
        {
          where: {
            lad_position_id: positionDetails.postn_id,
            isDeleteLadImp: false,
          },
        }
      );

      const actual_brokerage_cost = await dd_ladders_implementation.sum(
        "actual_brokerage_cost",
        {
          where: {
            lad_position_id: positionDetails.postn_id,
            isDeleteLadImp: false,
          },
        }
      );

      await dd_positions.update(
        {
          postn_total_quantity: newPositionQty,
          postn_average_purchase_price: newPositionAvgPurchasePrice,
          postn_cash_gain: newCashGain,
          postn_realized_profit: newRealizedProfit,
          postn_extra_cash_generated: newExtraCashGenerated,
          postn_unsold_stock_cash_gain: newUnsoldStocksCashGain,
          total_tax_cost: convertToCurrency(total_tax_cost).toFixed(2),
          actual_brokerage_cost: convertToCurrency(
            actual_brokerage_cost
          ).toFixed(2),
        },
        {
          where: {
            postn_user_id: orderDetails.order_user_id,
            postn_position_status: "OPEN",
            postn_ticker_id: orderDetails.order_ticker_id,
            postn_trading_mode: orderDetails.order_trading_mode,
            isDeletedPosition: false,
          },
        }
      );
      const findLatestOrder = await dd_orders.findOne({
        where: {
          order_status: "CLOSED",
          order_ladder_id: orderDetails.order_ladder_id,
          isDeletedOrders: false,
        },
        order: [["createdAt", "DESC"]],
        offset: 1,
        raw: true,
      });
      console.log(
        "here is the latestOrder for the ladder id: ",
        findLatestOrder,
        orderDetails
      );
      if (findLatestOrder != null) {
        const newCumulative_cash_gain =
          findLatestOrder.cumulative_cash_gain + cashGain;
        await dd_orders.update(
          { cumulative_cash_gain: newCumulative_cash_gain },
          { where: { order_id: orderDetails.order_id } }
        );
      }

      await create_user_activity(
        `Position updated for ladder ${ladderDetails.lad_id}`,
        orderDetails.order_user_id,
        ladderDetails.lad_id,
        {},
        "Update Position",
        1,
        null,
        res
      );
      return positionDetails;
    }
  } catch (error) {
    console.log("error", error);
    throw error;
  }
};

const getMarketPrice = async (ladder) => {
  try {
    let price;
    if (
      ladder.lad_trading_mode === "REALTIME-PAPER" ||
      ladder.lad_trading_mode === "REAL"
    ) {
      const ltpStockPrice = await dd_stock.findOne({
        where: {
          ticker_id: ladder.lad_ticker_id,
        },
        attributes: ["ticker_price"],
        raw: true,
      });
      price = ltpStockPrice.ticker_price;
    } else if (ladder.lad_trading_mode === "SIMULATION-PAPER") {
      const stockData = await dd_user_stock.findOne({
        attributes: ["us_simulated_price"],
        where: {
          user_id: ladder.lad_user_id,
          us_ticker_id: ladder.lad_ticker_id,
          isDeleteUserStock: false,
        },
        raw: true,
      });
      price = stockData.us_simulated_price;
    }
    return price;
  } catch (error) {
    throw error;
  }
};

const updateUnsoldCashGainOfAllPosition = async () => {
  try {
    console.log("In updateAveragePurchasePriceOfAllPosition");

    const positionList = await dd_positions.findAll({
      attributes: [
        "postn_id",
        "postn_cash_gain",
        "postn_unsold_stock_cash_gain",
        "postn_user_id",
        "postn_ticker",
      ],
      where: { isDeletedPosition: false },
      // where: { isDeletedPosition: false, postn_id: 2640 },
      raw: true,
    });

    for (const positionDetails of positionList) {
      const total_cash_gain = await dd_ladders_implementation.sum(
        "lad_cash_gain",
        {
          where: {
            lad_position_id: positionDetails.postn_id,
            isDeleteLadImp: false,
          },
        }
      );

      if (positionDetails.postn_cash_gain == total_cash_gain) {
        // console.log("total_cash_gain", total_cash_gain);
        // const user = await dd_registrations.findOne({
        //     attributes: ["reg_username","reg_email","reg_mpin"],
        //     where:{ reg_id: positionDetails.postn_user_id },
        //     raw: true
        // })
        // console.log("positionDetails.postn_id",total_cash_gain, positionDetails.postn_cash_gain, positionDetails.postn_id, positionDetails.postn_ticker, positionDetails.postn_user_id, user.reg_username, user.reg_email, user.reg_mpin);
      } else {
        const user = await dd_registrations.findOne({
          attributes: ["reg_username", "reg_email", "reg_mpin"],
          where: { reg_id: positionDetails.postn_user_id },
          raw: true,
        });
        console.log(
          "positionDetails.postn_id",
          total_cash_gain,
          positionDetails.postn_cash_gain,
          positionDetails.postn_id,
          positionDetails.postn_ticker,
          positionDetails.postn_user_id,
          user.reg_username,
          user.reg_email,
          user.reg_mpin
        );
      }

      // await dd_positions.update(
      //     { postn_cash_gain: total_cash_gain },
      //     { where: { postn_id: positionDetails.postn_id } }
      // );
    }
    console.log("Position updated...");
  } catch (error) {
    console.log(error);
  }
};

const updatePositionLastExecutionPrice = async (
  orderId,
  orderExecutionPrice
) => {
  try {
    const tickerData = await dd_orders.findOne({
      attributes: ["order_stock_name", "order_user_id"],
      where: { order_id: orderId },
      raw: true,
    });
    if (tickerData != null) {
      const updated = await dd_positions.update(
        { postn_last_executed_price: orderExecutionPrice },
        {
          where: {
            postn_ticker: tickerData.order_stock_name,
            postn_user_id: tickerData.order_user_id,
            isDeletedPosition: false,
          },
        }
      );
    }
  } catch (err) {
    console.log("Error in the updatePositionLastExecutedPrice: ", err);
    throw err;
  }
};

const updatePositionParametersForClosePosition = async (
  postnId,
  executedUnits,
  totalRealizedProfit,
  totalUnsoldStockCashGain,
  cashGain
) => {
  const positionDetails = await dd_positions.findOne({
    where: {
      postn_id: postnId,
      isDeletedPosition: false,
    },
  });
  positionDetails.postn_total_quantity =
    convertToUnits(positionDetails.postn_total_quantity) +
    convertToUnits(executedUnits);

  console.log(
    "convertToCurrency(positionDetails.postn_cash_gain) + convertToCurrency(cashGain)",
    convertToCurrency(positionDetails.postn_cash_gain),
    convertToCurrency(cashGain)
  );

  positionDetails.postn_cash_gain =
    convertToCurrency(positionDetails.postn_cash_gain) +
    convertToCurrency(cashGain);
  positionDetails.postn_realized_profit =
    convertToCurrency(positionDetails.postn_realized_profit) +
    convertToCurrency(totalRealizedProfit);

  positionDetails.postn_unsold_stock_cash_gain =
    convertToCurrency(positionDetails.postn_unsold_stock_cash_gain) +
    convertToCurrency(totalUnsoldStockCashGain);

  positionDetails.postn_average_purchase_price = -(
    positionDetails.postn_cash_gain /
    convertToUnits(positionDetails.postn_total_quantity)
  );

  const total_tax_cost = await dd_ladders_implementation.sum("total_tax_cost", {
    where: { lad_position_id: positionDetails.postn_id, isDeleteLadImp: false },
  });
  const actual_brokerage_cost = await dd_ladders_implementation.sum(
    "actual_brokerage_cost",
    {
      where: {
        lad_position_id: positionDetails.postn_id,
        isDeleteLadImp: false,
      },
    }
  );

  positionDetails.total_tax_cost = convertToCurrency(total_tax_cost).toFixed(2);
  positionDetails.actual_brokerage_cost = convertToCurrency(
    actual_brokerage_cost
  ).toFixed(2);
  if (positionDetails.postn_total_quantity == 0) {
    positionDetails.postn_position_status = "CLOSED";
  }
  await positionDetails.save();
};

module.exports = {
  createOrUpdatePosition,
  getPositionValueRequiredParameterList,
  updatePositionLastExecutionPrice,
  getMarketPrice,
  updatePositionParametersForClosePosition,
};
