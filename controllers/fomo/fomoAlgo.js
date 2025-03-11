const { Sequelize } = require("sequelize");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_selected_stocks } = require("../../util/associations");
const { sequelizeInstance } = require("../../util/database");
const ladder = require("../../validation/ladder");
const {
  createOrder,
  fetchAllOpenOrder,
  fetchAllOpenOrderOfLadder,
  executeOrderForSimulation,
} = require("../order/orderMethods");
const { convertToCurrency } = require("../reuse/conversion");

const fomoInitialBuyCash = async (order, isTradingActivated, res) => {
  const transaction = await sequelizeInstance.transaction();

  try {
    let currentPrice;
    if (order.order_trading_mode == "SIMULATION-PAPER") {
      currentPrice = await dd_user_stock.findOne({
        attributes: ["us_simulated_price"],
        where: {
          us_ticker_id: order.order_ticker_id,
          user_id: order.order_user_id,
          isDeleteUserStock: false,
        },
        raw: true,
      });
    } else {
      currentPrice = await dd_stock.findOne({
        attributes: ["ticker_price"],
        where: {
          ticker_exchange: order.order_exchange,
          ticker_id: order.order_ticker_id,
        },
        raw: true,
      });
    }

    if (!currentPrice) {
      throw new Error(
        "❌ Current price not found for the given ticker and exchange."
      );
    }

    const price =
      order.order_trading_mode === "SIMULATION-PAPER"
        ? currentPrice.us_simulated_price
        : currentPrice.ticker_price;

    const differenceBetweenOrderPriceAndCurrentPrice =
      convertToCurrency(price) - convertToCurrency(order.order_open_price);

    if (differenceBetweenOrderPriceAndCurrentPrice > 0) {
      const ladderParameters = await dd_ladders_implementation.findOne({
        attributes: [
          "lad_initial_buy_price",
          "lad_step_size",
          "lad_target_price",
          "lad_cash_allocated",
          "lad_num_of_steps_below",
          "lad_default_buy_sell_quantity",
        ],
        where: { lad_id: order.order_ladder_id },
        raw: true,
      });
      console.log("here is the ladderParameters", ladderParameters);
      if (!ladderParameters) {
        throw new Error(
          "❌ Ladder parameters not found for the given ladder ID."
        );
      }

      const {
        lad_step_size,
        lad_target_price,
        lad_cash_allocated,
        lad_num_of_steps_below,
        lad_default_buy_sell_quantity,
      } = ladderParameters;

      const stepMultipler = Math.ceil(
        differenceBetweenOrderPriceAndCurrentPrice / lad_step_size
      );
      if (stepMultipler > 0) {
        const newInitialBuyPrice =
          convertToCurrency(order.order_open_price) +
          lad_step_size * stepMultipler;

        const result = await fomoInitialBuyCashAlgo(
          newInitialBuyPrice,
          lad_step_size,
          lad_default_buy_sell_quantity,
          lad_cash_allocated,
          lad_num_of_steps_below,
          stepMultipler
        );
        console.log("here is the result", result);
        await dd_ladders_implementation.update(
          {
            lad_cash_needed: result.cashNeededAtThesePrice,
            lad_target_price: result.targetPrice,
            lad_initial_buy_price: result.newInitialBuyPrice,
            lad_initial_buy_quantity: result.initialBuyQuantity,
            lad_extra_cash_generated: Sequelize.literal(
              `lad_extra_cash_generated + ${result.extraCashGeneratedFromRemainingCash}`
            ),
          },
          { where: { lad_id: order.order_ladder_id }, raw: true, transaction }
        );

        await dd_orders.update(
          {
            order_status: "CANCELED",
          },
          { where: { order_id: order.order_id }, raw: true, transaction }
        );

        let buyOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: order.order_ladder_name,
          order_user_id: order.order_user_id,
          order_position_id: order.order_position_id,
          order_ladder_id: order.order_ladder_id,
          order_automated: 1,
          order_open_price: result.newInitialBuyPrice,
          order_trading_mode: order.order_trading_mode,
          order_units: result.initialBuyQuantity,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: order.order_exchange,
          order_ticker_id: order.order_ticker_id,
          order_stock_name: order.order_stock_name,
          previous_ladder_order_id: order.order_id,
        };

        await createOrder(buyOrderObject, order.order_trading_mode, true);

        await transaction.commit();

        const openOrderList = !isTradingActivated
          ? await fetchAllOpenOrder(
              order.order_user_id,
              order.order_trading_mode
            )
          : await fetchAllOpenOrderOfLadder(
              order.order_user_id,
              order.order_trading_mode,
              order.order_ladder_id,
              order.order_ticker_id,
              res
            );
        const initialBuy = true;
        await executeOrderForSimulation(
          openOrderList.orderList,
          initialBuy,
          res,
          order.order_user_id,
          order.order_trading_mode
        );
      }
    }
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const fomoInitialBuyCashAlgo = async (
  newInitialBuyPrice,
  stepSize,
  orderSize,
  cashAllocated,
  numberOfStepsBelow,
  stepMultipler
) => {
  // extra cash Started in the initial buy itself
  //
  try {
    const noOfStepsBelowAtThesePrice = numberOfStepsBelow + stepMultipler;
    const cashNeededAtThesePrice =
      (newInitialBuyPrice / 2) * orderSize * noOfStepsBelowAtThesePrice;

    const initialBuyCash = cashAllocated - cashNeededAtThesePrice;
    const initialBuyQuantity = Math.floor(initialBuyCash / newInitialBuyPrice);
    const actualBuyCash = initialBuyQuantity * newInitialBuyPrice;
    const extraCashGeneratedFromRemainingCash = initialBuyCash - actualBuyCash;
    console.log(
      "here is the orderSize and stepSize and newInitialBuy",
      orderSize,
      stepSize,
      newInitialBuyPrice
    );
    const targetPrice =
      (initialBuyQuantity / orderSize) * stepSize + newInitialBuyPrice;
    return {
      targetPrice,
      initialBuyCash,
      initialBuyQuantity,
      actualBuyCash,
      newInitialBuyPrice,
      cashNeededAtThesePrice,
      extraCashGeneratedFromRemainingCash,
    };
  } catch (error) {
    console.error("Error in fomoInitialBuyCashAlgo:", error.message);
    throw error;
  }
};
// (async () => {
//   try {
//     const orderDetail = await dd_orders.findOne({
//       where: { order_id: 82437 },
//       raw: true,
//     });

//     if (orderDetail) {
//       await fomoInitialBuyCash(orderDetail, true);
//     } else {
//       console.log("Order not found.");
//     }
//   } catch (error) {
//     console.error("Error fetching order details:", error);
//   }
// })();

module.exports = { fomoInitialBuyCash };
