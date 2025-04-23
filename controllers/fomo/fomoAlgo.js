const TradingService = require("../../broker/tradingService");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_selected_stocks } = require("../../util/associations");
const { sequelizeInstance } = require("../../util/database");
const {
  createOrder,
  fetchAllOpenOrder,
  fetchAllOpenOrderOfLadder,
  executeOrderForSimulation,
  cancelGTTRealOrder,
  cancelRealOrder,
  cancelSimulatedOrder,
} = require("../order/orderMethods");
const { convertToCurrency } = require("../reuse/conversion");
const { createRealTradingOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketService");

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
        attributes: ["lad_step_size", "lad_target_price", "lad_cash_allocated"],
        where: { lad_id: order.order_ladder_id },
        raw: true,
      });

      const isInitialBuyExecuted = ladderParameters?.lad_initial_buy_executed ? false : true;

      if (isInitialBuyExecuted) {
        await transaction.commit();
        return;
      }

      if (!ladderParameters) {
        throw new Error(
          "❌ Ladder parameters not found for the given ladder ID."
        );
      }

      const { lad_step_size, lad_target_price, lad_cash_allocated } =
        ladderParameters;

      const stepMultipler = Math.ceil(
        differenceBetweenOrderPriceAndCurrentPrice / lad_step_size
      );

      console.log("stepMultipler",stepMultipler);
      
      if (stepMultipler > 0) {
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
            lad_step_size: result.stepSize,
          },
          { where: { lad_id: order.order_ladder_id }, raw: true, transaction }
        );
        
        if (order.order_trading_mode == "REAL") {
          if (order.broker_gtt_id) {
            await cancelGTTRealOrder(order);
          } else {
            await cancelRealOrder(order);
          }
        } else {
          await cancelSimulatedOrder(order_id, res);
          // await dd_orders.update(
          //   { order_status: "CANCELED" },
          //   { where: { order_id: order.order_id }, raw: true, transaction }
          // );
        }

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

        if (order.order_trading_mode == "REAL") {
          const options = { isInitialBuy: true }
          await createRealTradingOrder(buyOrderObject, options);
        } else {
          await createOrder(buyOrderObject, order.order_trading_mode, true);
        }

        await transaction.commit();

        if (order.order_trading_mode !== "REAL") {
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
    }
  } catch (error) {
    await transaction.rollback();
    throw error;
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

    let orderSize = Math.floor(
      initialBuyQuantity / ((targetPrice - newInitialBuyPrice) / stepSize)
    );

    if(orderSize <= 0){
      orderSize = 1;
      stepSize = ((targetPrice - newInitialBuyPrice) * orderSize ) / initialBuyQuantity;
    }

    return {
      k,
      initialBuyCash,
      initialBuyQuantity,
      actualBuyCash,
      orderSize,
      newInitialBuyPrice,
      stepSize
    };
  } catch (error) {
    console.error("Error in fomoInitialBuyCashAlgo:", error.message);
    throw error;
  }
};

module.exports = { fomoInitialBuyCash };
