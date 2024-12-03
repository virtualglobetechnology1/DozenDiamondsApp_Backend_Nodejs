const {
  dd_orders_trades,
} = require("../../models/ordersTrades/ordersTradesModel");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const { dd_trades } = require("../../models/trade/tradeModels");
const { errorResponse } = require("../errorhandler/responseHandler");

const calculateCashGain = async (units, executionPrice) => {
  return -(units * executionPrice);
};
const calculateCashNeededForCurrentOrder = async (
  orderDetails,
  ladderDetails
) => {
  let cashNeededForCurrentOrder =
    (Math.pow(convertToCurrency(orderDetails.order_open_price), 2) *
      convertToUnits(ladderDetails.lad_default_buy_sell_quantity)) /
    convertToCurrency(ladderDetails.lad_step_size) /
    2;
  console.log("cash needed for current order", cashNeededForCurrentOrder);

  return cashNeededForCurrentOrder;
};
const calculateCashNeededForPreviousOrder = async (ladderDetails) => {
  let cashNeededOfPreviousOrder =
    (Math.pow(convertToCurrency(ladderDetails.lad_last_trade_order_price), 2) *
      convertToUnits(ladderDetails.lad_default_buy_sell_quantity)) /
    convertToCurrency(ladderDetails.lad_step_size) /
    2;
  console.log("cash needed for previous order", cashNeededOfPreviousOrder);
  return cashNeededOfPreviousOrder;
};
const calculateExtraCashGenerated = async (
  cashGainForCurrentOrder,
  orderId,
  ladderId
) => {
  // console.log(cashGainForCurrentOrder ,orderId, ladderId)
  const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
    attributes: [
      "lad_last_trade_order_price",
      "lad_step_size",
      "lad_default_buy_sell_quantity",
    ],
    raw: true,
  });
  const orderDetails = await dd_orders.findByPk(orderId, {
    attributes: ["order_open_price"],
    raw: true,
  });
  let cashNeededOfPreviousOrder =
    (Math.pow(ladderDetails.lad_last_trade_order_price, 2) *
      ladderDetails.lad_default_buy_sell_quantity) /
    ladderDetails.lad_step_size /
    2;
  let cashNeededForCurrentOrder =
    (Math.pow(orderDetails.order_open_price, 2) *
      ladderDetails.lad_default_buy_sell_quantity) /
    ladderDetails.lad_step_size /
    2;
  console.log(
    "cashNeededOfPreviousOrder cashNeededForCurrentOrder cashGainForCurrentOrder",
    cashNeededOfPreviousOrder,
    cashNeededForCurrentOrder,
    cashGainForCurrentOrder
  );

  let extraCashGeneratedForCurrentOrder =
    cashNeededOfPreviousOrder -
    cashNeededForCurrentOrder +
    cashGainForCurrentOrder;
  console.log(
    "paneers cash generated",
    ladderDetails.lad_last_trade_order_price,
    extraCashGeneratedForCurrentOrder
  );
  return extraCashGeneratedForCurrentOrder;
};

//for buy only
const calculateRealizedProfitAndUnsoldStocksCashGain = async (
  soldUnits,
  orderExecutionPrice,
  ladderId,
  totalExtraCashGenerated,
  res
) => {
  // console.log("paneer", soldUnits, orderExecutionPrice, ladderId, totalExtraCashGenerated);
  let unitsSoldInThisOrder = -soldUnits;
  const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
    attributes: ["lad_current_quantity", "lad_recent_trade_id"],
    raw: true,
  });
  if (ladderDetails.lad_current_quantity >= unitsSoldInThisOrder) {
    // Initialize variables for trade settlement
    let remainingQtyToSettle = unitsSoldInThisOrder; //15,5

    // Start with the most recent trade (lad_recent_trade_id)
    let currentTradeId = ladderDetails.lad_recent_trade_id; //2,1
    let totalRealizedProfit = 0;
    let totalUnsoldStockCashGain = 0;
    while (remainingQtyToSettle > 0 && currentTradeId) {
      // Fetch trade details
      const tradeDetails = await dd_trades.findByPk(currentTradeId, {
        raw: true,
        order: [["createdAt", "DESC"]],
      });

      // Check if the current trade can settle the remaining quantity
      let availableQtyInTrade = tradeDetails.trade_unsettled_trade_units; //10,10

      if (availableQtyInTrade > 0) {
        //   let tradeStatus = "SETTLED";
        // Calculate how much of the remainingQtyToSettle can be settled with this trade
        let qtyToSettle = Math.min(availableQtyInTrade, remainingQtyToSettle);

        let currentRealizedProfitOfTrade = convertToCurrency(
          tradeDetails.trade_realized_profit
        );
        let realizedProfitForThisTrade =
          (orderExecutionPrice -
            convertToCurrency(tradeDetails.trade_execution_price)) *
          qtyToSettle;
        let newRealizedProfitForATrade =
          currentRealizedProfitOfTrade + realizedProfitForThisTrade;

        totalRealizedProfit += realizedProfitForThisTrade;
        //   let newSettledTradeUnits = tradeDetails.trade_settled_trade_units + qtyToSettle;
        //   let newUnSettledTradeUnits = tradeDetails.trade_unsettled_trade_units - qtyToSettle;
        let extraCashGeneratedForThisTrade =
          totalExtraCashGenerated * (qtyToSettle / unitsSoldInThisOrder); // Proportion of whole sold order
        let newExtraCashGeneratedForTheTrade =
          convertToCurrency(tradeDetails.trade_extra_cash_generated) +
          extraCashGeneratedForThisTrade;
        // Add this trade to the list of trades to settle
        //   if(qtyToSettle === tradeDetails.trade_unsettled_trade_units){
        //     tradeStatus = "UNSETTLED";
        //   }

        let test = await dd_trades.update(
          {
            trade_realized_profit: newRealizedProfitForATrade,
            trade_extra_cash_generated: newExtraCashGeneratedForTheTrade,
          },
          { where: { trade_id: currentTradeId } }
        );

        totalUnsoldStockCashGain +=
          convertToCurrency(tradeDetails.trade_execution_price) * qtyToSettle;

        // console.log("gajar", convertToCurrency(tradeDetails.trade_realized_profit), tradeDetails);
        // Update remaining quantity to settle
        remainingQtyToSettle -= qtyToSettle; //5
      }

      // Move to the previous trade (if any) to continue settling
      currentTradeId = tradeDetails.trade_previous_trade_id;
    }
    return { totalRealizedProfit, totalUnsoldStockCashGain };
  } else {
    return errorResponse(res, 400, "Not have enough units to sell");
  }
};
const calculateLadderNumberOfStepsBelow = async (lastTradePrice, stepSize) => {
  return lastTradePrice / stepSize;
};

module.exports = {
  calculateCashGain,
  calculateLadderNumberOfStepsBelow,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateExtraCashGenerated,
  calculateCashNeededForPreviousOrder,
  calculateCashNeededForCurrentOrder,
};
