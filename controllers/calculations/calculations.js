const {
  dd_orders_trades,
} = require("../../models/ordersTrades/ordersTradesModel");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  errorResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { create_user_activity } = require("../activity/activityMethods.js");
const BrokerageCalculator = require("../../broker/brokerageCalculation.js");
const { dd_positions } = require("../../models/position/positionModels.js");
const { Sequelize } = require("sequelize");

const calculateCashGain = async (units, executionPrice) => {
  return -(units * executionPrice);
};
const oldCalculateCashNeededForCurrentOrder = async (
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
const calculateCashNeededForCurrentOrder = async (
  orderDetails,
  ladderDetails
) => {
  let numberOfStepsBelow = Math.floor(
    convertToCurrency(orderDetails.order_open_price) /
      convertToCurrency(ladderDetails.lad_step_size)
  );
  let cashNeededForCurrentOrder =
    (convertToCurrency(orderDetails.order_open_price) / 2) *
    numberOfStepsBelow *
    convertToUnits(ladderDetails.lad_default_buy_sell_quantity);
  return cashNeededForCurrentOrder;
};
const calculateNewCashNeededForCurrentOrder = async (
  orderDetails,
  stockToBuyInFuture,
  isInitialBuy = false,
  executedUnits,
  lad_id
) => {
  const ladderDetails = await dd_ladders_implementation.findByPk(orderDetails.order_ladder_id, { attributes: ["lad_step_size", "lad_default_buy_sell_quantity","lad_initial_buy_price", "lad_initial_buy_quantity","lad_current_quantity"], raw: true });
  const s = convertToCurrency(ladderDetails.lad_step_size);
  const d = convertToUnits(ladderDetails.lad_default_buy_sell_quantity);
  const p01 = convertToCurrency(ladderDetails.lad_initial_buy_price);
  const i = convertToCurrency(ladderDetails.lad_initial_buy_quantity);
  const stockOwn = convertToUnits(executedUnits) + convertToUnits(ladderDetails.lad_current_quantity);

  const app = convertToCurrency(((p01 - (stockOwn - i) * s / d) / 2).toFixed(6));
  const cashNeededForCurrentOrder = convertToCurrency((app * convertToCurrency(stockToBuyInFuture)).toFixed(4));

  await dd_orders.update(
    { order_lad_cash_needed: cashNeededForCurrentOrder },
    {
      where: {
        order_id: orderDetails.order_id
      }
    }
  )

  return cashNeededForCurrentOrder;
};
const oldCalculateCashNeededForPreviousOrder = async (ladderDetails) => {
  let cashNeededOfPreviousOrder =
    (Math.pow(convertToCurrency(ladderDetails.lad_last_trade_order_price), 2) *
      convertToUnits(ladderDetails.lad_default_buy_sell_quantity)) /
    convertToCurrency(ladderDetails.lad_step_size) /
    2;
  console.log("cash needed for previous order", cashNeededOfPreviousOrder);
  return cashNeededOfPreviousOrder;
};

const calculateCashNeededForPreviousOrder = async (ladderDetails) => {
  let numberOfStepsBelow = (
    convertToCurrency(ladderDetails.lad_last_trade_order_price) /
      convertToCurrency(ladderDetails.lad_step_size)
  );
  let cashNeededOfPreviousOrder =
    (convertToCurrency(ladderDetails.lad_last_trade_order_price) / 2) *
    numberOfStepsBelow *
    convertToUnits(ladderDetails.lad_default_buy_sell_quantity);
  return cashNeededOfPreviousOrder;
};

const calculateExtraCashGenerated = async (
  cashGainForCurrentOrder,
  orderId,
  ladderId,
  res
) => {
  const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
    attributes: [
      "lad_last_trade_order_price",
      "lad_step_size",
      "lad_default_buy_sell_quantity",
    ],
    raw: true,
  });
  const orderDetails = await dd_orders.findByPk(orderId, {
    attributes: ["order_open_price", "order_user_id"],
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

  await create_user_activity(
    `Extra cash generated: ${extraCashGeneratedForCurrentOrder} for current order ${orderId}.`,
    orderDetails.order_user_id,
    ladderId,
    {},
    "Create Ladder",
    2,
    null,
    res
  );
  console.log(
    "paneers cash generated",
    ladderDetails.lad_last_trade_order_price,
    extraCashGeneratedForCurrentOrder
  );
  return extraCashGeneratedForCurrentOrder;
};

const calculateNewExtraCashGenerated = async (
  cashGainForCurrentOrder,
  orderId,
  ladderId,
  res,
  cashNeededForCurrentOrder
) => {
  const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
    attributes: [
      "lad_last_trade_order_price",
      "lad_step_size",
      "lad_default_buy_sell_quantity",
      "lad_cash_needed",
    ],
    raw: true,
  });
  const orderDetails = await dd_orders.findByPk(orderId, {
    attributes: [
      "order_open_price",
      "order_user_id",
      "order_type",
      "previous_ladder_order_id",
      "order_units",
    ],
    raw: true,
  });

  const newOrderSize = ladderDetails.lad_default_buy_sell_quantity;
  const newStepSize = ladderDetails.lad_step_size;

  let extraCashGeneratedForCurrentOrder = 0;

  // if (orderDetails.previous_ladder_order_id == null) {
  //   const last_price =
  //     convertToCurrency(orderDetails.order_open_price) -
  //     convertToCurrency(ladderDetails.lad_step_size);
  //   extraCashGeneratedForCurrentOrder =
  //     (Math.pow(last_price, 2) - Math.pow(orderDetails.order_open_price, 2)) *
  //     (newOrderSize / (2 * newStepSize)) +
  //     cashGainForCurrentOrder;
  // } else {
  //   extraCashGeneratedForCurrentOrder =
  //     (Math.pow(ladderDetails.lad_last_trade_order_price, 2) -
  //       Math.pow(orderDetails.order_open_price, 2)) *
  //     (newOrderSize / (2 * newStepSize)) +
  //     cashGainForCurrentOrder;
  // }

  const calculator = new BrokerageCalculator("Angel one");
  await calculator.loadBrokerDetails();
  // const units = 100;
  // const price = 150;
  const isBuy = orderDetails.order_type == "BUY" ? true : false;

  const units = orderDetails.order_units;
  const price = orderDetails.order_open_price;
  const brokerage = calculator.calculationBrokerage(units, price);
  const taxes = calculator.taxCalculation(units, price, brokerage, isBuy);

  extraCashGeneratedForCurrentOrder =
    convertToCurrency(ladderDetails.lad_cash_needed) -
    convertToCurrency(cashNeededForCurrentOrder) +
    convertToCurrency(cashGainForCurrentOrder);
  console.log(
    "extraCashGeneratedForCurrentOrder ",
    extraCashGeneratedForCurrentOrder
  );
  console.log(
    "here is the extra cash when the brokerage and other taxes are substracted: ",
    extraCashGeneratedForCurrentOrder - (brokerage + taxes)
  );

  await create_user_activity(
    `Extra cash generated: ${extraCashGeneratedForCurrentOrder} for current order ${orderId}.`,
    orderDetails.order_user_id,
    ladderId,
    {},
    "Create Ladder",
    2,
    null,
    res
  );
  console.log(
    "paneers cash generated",
    ladderDetails.lad_last_trade_order_price,
    extraCashGeneratedForCurrentOrder
  );
  return extraCashGeneratedForCurrentOrder;
};
const calculateFutureStockToBuyAndUpdate = async (
  price,
  order_size,
  step_size,
  order_units,
  ladderId,
  isInitialBuy = false
) => {
  if (isInitialBuy == false) {
    const ladder = await dd_ladders_implementation.findByPk(ladderId, {
      attributes: ["future_stock_to_buy"],
      raw: true,
    });
    const previousFutureStockToBuy = convertToCurrency(ladder.future_stock_to_buy);
    const currentFutureStockToBuy = convertToCurrency((previousFutureStockToBuy - convertToUnits(order_units)).toFixed(6));
    await dd_ladders_implementation.update(
      { future_stock_to_buy: currentFutureStockToBuy },
      { where: { lad_id: ladderId } }
    );
    return currentFutureStockToBuy;
  } else {
    const nb = convertToCurrency(price) / convertToCurrency(step_size)
    const currentFutureStockToBuy = convertToCurrency((nb * convertToUnits(order_size)).toFixed(6))

    await dd_ladders_implementation.update(
      { future_stock_to_buy: currentFutureStockToBuy },
      { where: { lad_id: ladderId } }
    );
    return currentFutureStockToBuy;
  }
};

const calculateRealizedProfitAndUnsoldStocksCashGain = async (
  soldUnits,
  orderExecutionPrice,
  ladderId,
  totalExtraCashGenerated,
  res,
  manual_order_trade_id
) => {
  try {
    let unitsSoldInThisOrder = -soldUnits;
    const ladderDetails = await dd_ladders_implementation.findByPk(ladderId, {
      attributes: ["lad_current_quantity", "lad_recent_trade_id"],
      raw: true,
    });
    if (ladderDetails.lad_current_quantity >= unitsSoldInThisOrder) {
      let remainingQtyToSettle = unitsSoldInThisOrder;
      let currentTradeId = ladderDetails.lad_recent_trade_id;
      if (manual_order_trade_id) {
        currentTradeId = manual_order_trade_id;
      }
      let totalRealizedProfit = 0;
      let totalUnsoldStockCashGain = 0;
      while (remainingQtyToSettle > 0 && currentTradeId) {
        const tradeDetails = await dd_trades.findByPk(currentTradeId, {
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        let availableQtyInTrade = tradeDetails.trade_unsettled_trade_units;

        if (availableQtyInTrade > 0) {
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

          let extraCashGeneratedForThisTrade =
            totalExtraCashGenerated * (qtyToSettle / unitsSoldInThisOrder);
          let newExtraCashGeneratedForTheTrade =
            convertToCurrency(tradeDetails.trade_extra_cash_generated) +
            extraCashGeneratedForThisTrade;

          const units = Math.abs(convertToUnits(qtyToSettle));
          const price = convertToCurrency(orderExecutionPrice);

          const brokerageCalculator = new BrokerageCalculator("Angel one");
          await brokerageCalculator.loadBrokerDetails();
          const brokerage = brokerageCalculator.calculationBrokerage(
            units,
            price
          );
          const tax_details = brokerageCalculator.taxCalculation(
            units,
            price,
            brokerage,
            false
          );
          const total_brokerage =
            convertToCurrency(brokerage) +
            convertToCurrency(tradeDetails.actual_brokerage_cost || 0);
          const total_tax_details =
            convertToCurrency(tax_details.total) +
            convertToCurrency(tradeDetails.total_tax_cost || 0);

          console.log("total_brokerage___", total_brokerage);
          console.log("total_tax_details__", total_tax_details);

          let test = await dd_trades.update(
            {
              trade_realized_profit: newRealizedProfitForATrade,
              trade_extra_cash_generated: newExtraCashGeneratedForTheTrade,
              actual_brokerage_cost: total_brokerage.toFixed(2),
              total_tax_cost: total_tax_details.toFixed(2),
            },
            { where: { trade_id: currentTradeId } }
          );

          const newTradeExecutionPrice = (-convertToCurrency(tradeDetails.trade_cash_gain) / convertToUnits(tradeDetails.trade_total_units));
          totalUnsoldStockCashGain +=
            convertToCurrency(newTradeExecutionPrice) * qtyToSettle;

          remainingQtyToSettle -= qtyToSettle;
        }

        currentTradeId = tradeDetails.trade_previous_trade_id;
      }
      return { totalRealizedProfit, totalUnsoldStockCashGain };
    } else {
      console.log(
        "here is the else block in the calculateRealizedProfitAndUnsoldStocksCashGain"
      );
    }
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while saving Ladder Definition."
      ),
      req.url
    );
  }
};

const calculateRealizedProfitAndUnsoldStocksCashGainForClosePosition = async (
  soldUnits,
  orderExecutionPrice,
  positionId,
  res
) => {
  try {
    let unitsSoldInThisOrder = -soldUnits;
    const positionDetails = await dd_positions.findByPk(positionId, {
      attributes: ["postn_id", "postn_total_quantity"],
      raw: true,
    });
    if (positionDetails.postn_total_quantity >= unitsSoldInThisOrder) {
      let remainingQtyToSettle = unitsSoldInThisOrder;
      let totalRealizedProfit = 0;
      let totalUnsoldStockCashGain = 0;
      while (remainingQtyToSettle > 0) {
        const tradeList = await dd_trades.findAll({
          where: {
            trade_position_id: positionDetails.postn_id,
            trade_status: "UNSETTLED",
            isDeleteTrade: false,
          },
          raw: true,
          order: [["createdAt", "DESC"]],
        });

        for (const tradeDetails of tradeList) {
          let availableQtyInTrade = convertToUnits(
            tradeDetails.trade_unsettled_trade_units
          );
          if (availableQtyInTrade > 0) {
            let qtyToSettle = Math.min(
              availableQtyInTrade,
              remainingQtyToSettle
            );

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

            const units = Math.abs(convertToUnits(qtyToSettle));
            const price = convertToCurrency(orderExecutionPrice);

            const brokerageCalculator = new BrokerageCalculator("Angel one");
            await brokerageCalculator.loadBrokerDetails();
            const brokerage = brokerageCalculator.calculationBrokerage(
              units,
              price
            );
            const tax_details = brokerageCalculator.taxCalculation(
              units,
              price,
              brokerage,
              false
            );
            const total_brokerage =
              convertToCurrency(brokerage) +
              convertToCurrency(tradeDetails.actual_brokerage_cost || 0);
            const total_tax_details =
              convertToCurrency(tax_details.total) +
              convertToCurrency(tradeDetails.total_tax_cost || 0);

            let test = await dd_trades.update(
              {
                trade_realized_profit: newRealizedProfitForATrade,
                actual_brokerage_cost: total_brokerage.toFixed(2),
                total_tax_cost: total_tax_details.toFixed(2),
              },
              { where: { trade_id: tradeDetails.trade_id } }
            );
            const newTradeExecutionPrice = (-convertToCurrency(tradeDetails.trade_cash_gain) / convertToUnits(tradeDetails.trade_total_units));
            totalUnsoldStockCashGain +=
              convertToCurrency(newTradeExecutionPrice) *
              qtyToSettle;
            await dd_ladders_implementation.update(
              {
                lad_unsold_stock_cash_gain: Sequelize.literal(
                  `lad_unsold_stock_cash_gain + ${
                    convertToCurrency(tradeDetails.trade_execution_price) *
                    qtyToSettle
                  }`
                ),
                lad_realized_profit: Sequelize.literal(
                  `lad_realized_profit + ${realizedProfitForThisTrade}`
                ),
                lad_last_trade_price: convertToCurrency(orderExecutionPrice),
              },
              { where: { lad_id: tradeDetails.trade_ladder_id } }
            );

            remainingQtyToSettle -= qtyToSettle;
          }
        }
      }
      return { totalRealizedProfit, totalUnsoldStockCashGain };
    }
  } catch (error) {
    throw error;
  }
};

const calculateLadderNumberOfStepsBelow = async (lastTradePrice, stepSize) => {
  return Math.floor(lastTradePrice / stepSize);
};

const calculateTimeToRecover = async (
  initialLadValue,
  currentLadValue,
  tradesPerMonth,
  extraCashPerTrade
) => {
  // number of trades per month
  const rateOfExtraCash =
    parseFloat(tradesPerMonth) * parseFloat(extraCashPerTrade);
  const timeToRecover = (initialLadValue - currentLadValue) / rateOfExtraCash;
  return { timeToRecover, rateOfExtraCash };
};

const calculateBreakEvenPrice = async () => {};

const calculateAmountAlreadyRecovered = (
  extraCashGenerated,
  ladAllocatedCash
) => {
  const amountAlreadyRecovered = (extraCashGenerated / ladAllocatedCash) * 100;
  return parseFloat(amountAlreadyRecovered.toFixed(2));
};

const calculateAddCashToLadderValues = (ca, p, ladder, executionPrice) => {
  p = convertToCurrency(p);
  executionPrice = executionPrice ? convertToCurrency(executionPrice) : p;
  const t = convertToCurrency(ladder.lad_target_price);
  const s = convertToCurrency(ladder.lad_step_size);
  const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
  const q = convertToUnits(ladder.lad_current_quantity);
  const i = convertToUnits(ladder.lad_initial_buy_quantity);
  const x = (ca / p) * (2 * t - 2 * p) / (2 * t - p);
  const newX = Math.floor(x);
  const r = d / s;
  const r1 = r + newX / (t - p);
  const D = Math.floor(s * r1);
  const newR1 = D / s;
  const cashToBeReturned = ca - x * executionPrice - (p * p * (newR1 - r) / 2);
  const extraCashGeneratedPerTrade = D * s / 2;
  const i1 = q + newX;
  const Q1 = q + newX;
  const t1 = t;
  const P01 = p;
  const fstb = D * p / s;
  const cn = fstb * p / 2;
  const na = (t1 - p) / s;
  const nb = p / s;

  return {
    newX: newX,
    newOrderSize: D,
    cashToBeReturned: cashToBeReturned,
    extraCashGeneratedPerTrade: extraCashGeneratedPerTrade,
    newCashNeeded: cn,
    newInitialBuyQuantity: i1,
    newCurrentQuantity: Q1,
    newTargetPrice: t1,
    newInitialBuyPrice: P01,
    newFutureStockToBuy: fstb,
    newNumberOfStepsBelow: nb,
    newNumberOfStepsAbove: na,
  }
}
const calculateWithdrawCashFromLadderValues = (ca, p, ladder, executionPrice) => {
  p = convertToCurrency(p);
  executionPrice = executionPrice ? convertToCurrency(executionPrice) : p;
  const t = convertToCurrency(ladder.lad_target_price);
  const s = convertToCurrency(ladder.lad_step_size);
  const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
  const q = convertToUnits(ladder.lad_current_quantity);
  const i = convertToUnits(ladder.lad_initial_buy_quantity);
  p = convertToCurrency(p);
  const x = (ca / p) * (2 * t - 2 * p) / (2 * t - p);
  const newX = Math.floor(x);
  const r = d / s;
  const r1 = r + newX / (t - p);
  const D = Math.floor(s * r1);
  const newR1 = D / s;
  const cashToBeReturned = ca - x * executionPrice - (p * p * (newR1 - r) / 2);
  const extraCashGeneratedPerTrade = D * s / 2;
  const i1 = q + newX;
  const Q1 = q + newX;
  const t1 = t;
  const P01 = p;
  const fstb = D * p / s;
  const cn = fstb * p / 2;
  const na = p / s;
  const nb = p / s;

  return {
    newX: newX,
    newOrderSize: D,
    cashToBeReturned: cashToBeReturned,
    extraCashGeneratedPerTrade: extraCashGeneratedPerTrade,
    newCashNeeded: cn,
    newInitialBuyQuantity: i1,
    newCurrentQuantity: Q1,
    newTargetPrice: t1,
    newInitialBuyPrice: P01,
    newFutureStockToBuy: fstb,
    newNumberOfStepsBelow: nb,
    newNumberOfStepsAbove: na,
  }
}

const calculateModifyTargetLadderValues = (mt, p, ladder) => {
  mt = convertToCurrency(mt);
  p = convertToCurrency(p);
  const q = convertToUnits(ladder.lad_current_quantity);
  const t = convertToCurrency(ladder.lad_target_price);
  const s = convertToCurrency(ladder.lad_step_size);
  const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
  const r1 = d / s;

  let D = 0;
  let x = 0;

  if (convertToCurrency(mt) > convertToCurrency(t)) {
    x = Math.floor(r1 * ((mt - p) * (t - p / 2) / (mt - p / 2) - (t - p)));
    D = Math.ceil((q + x) / (mt - p) * s);
  } else {
    x = Math.ceil(r1 * ((mt - p) * (t - p / 2) / (mt - p / 2) - (t - p)))
    D = Math.floor((q + x) / (mt - p) * s);
  }

  const na = (mt - p) / s;
  const newS = s;
  const newNb = p / newS;
  const qNew = q + x;
  const app = p / 2;
  const fstb = newNb * D;
  const cn = app * fstb;
  const i = q + x;
  const P01 = p;
  const k = mt / P01;

  return {
    newX: x,
    newOrderSize: D,
    newStepSize: newS,
    newCashNeeded: cn,
    newInitialBuyQuantity: i,
    newCurrentQuantity: qNew,
    newTargetPrice: mt,
    newInitialBuyPrice: P01,
    newFutureStockToBuy: fstb,
    newNumberOfStepsAbove: newNb,
    newNumberOfStepsBelow: na,
    k: k
  }
}

const generateThreadId = () => {
  const threadId = Date.now() + "-" + Math.floor(Math.random() * 1e6);
  return threadId;
}

const calculateParametersFromOrderTradeList = (orderTradeList, logic) => {
  let totalValue = 0;
  for (const orderTrade of orderTradeList) {
    totalValue += logic(orderTrade);
  }
  return totalValue;
}

const calculateCashGainUsingTrade = (orderTrade) => {
  const tradeExecutionPrice = convertToCurrency(convertToCurrency((orderTrade.fillprice)).toFixed(2));
  const tradeExecutedUnits = convertToUnits(orderTrade.fillsize);
  const sign = orderTrade.transactiontype === "BUY" ? -1 : 1;

  const tradeValue = sign * tradeExecutionPrice * tradeExecutedUnits;
  return convertToCurrency(tradeValue.toFixed(2)); // ✅ 6994.80

}

const calculateTotalExecutedUnitsUsingTrade = (orderTrade) => {
  const sign = orderTrade.transactiontype === "BUY" ? 1 : -1;
  return sign * convertToUnits(orderTrade.fillsize);
}

const calculateExecutionPrice = (cashGain, closedUnits, type) => {
  return convertToCurrency((- cashGain / closedUnits).toFixed(5));
}


module.exports = {
  calculateCashGain,
  calculateLadderNumberOfStepsBelow,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateExtraCashGenerated,
  calculateCashNeededForPreviousOrder,
  calculateCashNeededForCurrentOrder,
  calculateTimeToRecover,
  calculateAmountAlreadyRecovered,
  calculateNewExtraCashGenerated,
  calculateRealizedProfitAndUnsoldStocksCashGainForClosePosition,
  calculateFutureStockToBuyAndUpdate,
  calculateNewCashNeededForCurrentOrder,
  calculateAddCashToLadderValues,
  calculateModifyTargetLadderValues,
  calculateWithdrawCashFromLadderValues,
  generateThreadId,
  calculateParametersFromOrderTradeList,
  calculateCashGainUsingTrade,
  calculateTotalExecutedUnitsUsingTrade,
  calculateExecutionPrice
};
