const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_selected_stocks } = require("../../util/associations");
const { sequelizeInstance } = require("../../util/database");
const { createOrder } = require("../order/orderMethods");
const { convertToCurrency } = require("../reuse/conversion");

const fomoInitialBuyCash = async (order) => {
  const transaction = await sequelizeInstance.transaction();

  try {
    let currentPrice;
    if (order.order_trading_mode == "SIMULATION-PAPER") {
      currentPrice = await dd_selected_stocks.findOne({
        attributes: ["ss_simulated_price"],
        where: {
          ss_ticker_id: order.order_ticker_id,
          ss_reg_id: order.order_user_id,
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
        "Current price not found for the given ticker and exchange."
      );
    }
    const price =
      order.order_trading_mode === "SIMULATION-PAPER"
        ? currentPrice.ss_simulated_price
        : currentPrice.ticker_price;

    const differenceBetweenOrderPriceAndCurrentPrice =
      convertToCurrency(price) - convertToCurrency(order.order_open_price);

    if (
      differenceBetweenOrderPriceAndCurrentPrice > 0 &&
      order.order_user_id == 3201
    ) {
      const ladderParameters = await dd_ladders_implementation.findOne({
        attributes: ["lad_step_size", "lad_target_price", "lad_cash_allocated"],
        where: { lad_id: order.order_ladder_id },
        raw: true,
      });

      if (!ladderParameters) {
        throw new Error("Ladder parameters not found for the given ladder ID.");
      }

      const { lad_step_size, lad_target_price, lad_cash_allocated } =
        ladderParameters;

      const stepMultipler = Math.ceil(
        differenceBetweenOrderPriceAndCurrentPrice / lad_step_size
      );

      if (stepMultipler > 0) {
        console.log(
          "Here are the ladder parameters:",
          ladderParameters,
          differenceBetweenOrderPriceAndCurrentPrice
        );
        const newInitialBuyPrice =
          convertToCurrency(order.order_open_price) +
          lad_step_size * stepMultipler;

        const result = await fomoInitialBuyCashAlgo(
          order.order_id,
          newInitialBuyPrice,
          lad_target_price,
          lad_step_size,
          lad_cash_allocated
        );

        await dd_ladders_implementation.update(
          {
            lad_initial_buy_price: result.newInitialBuyPrice,
            lad_initial_buy_quantity: result.initialBuyQuantity,
            lad_default_buy_sell_quantity: result.orderSize,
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
        await createOrder(
          buyOrderObject,
          order.order_trading_mode,
          transaction
        );
        await transaction.commit();
      }
    }
  } catch (error) {
    await transaction.rollback();
    console.error("Error in fomoInitialBuyCash:", error.message);
  }
};

const fomoInitialBuyCashAlgo = async (
  orderId,
  newInitialBuyPrice,
  targetPrice,
  stepSize,
  cashAllocated
) => {
  try {
    const k = targetPrice / newInitialBuyPrice;

    const initialBuyCash = (cashAllocated * (2 * k - 2)) / (2 * k - 1);
    const initialBuyQuantity = Math.floor(initialBuyCash / newInitialBuyPrice);
    const actualBuyCash = initialBuyQuantity * newInitialBuyPrice;

    const orderSize = Math.floor(
      initialBuyQuantity / ((targetPrice - newInitialBuyPrice) / stepSize)
    );

    return {
      k,
      initialBuyCash,
      initialBuyQuantity,
      actualBuyCash,
      orderSize,
      newInitialBuyPrice,
    };
  } catch (error) {
    console.error("Error in fomoInitialBuyCashAlgo:", error.message);
    throw error;
  }
};

module.exports = { fomoInitialBuyCash };
