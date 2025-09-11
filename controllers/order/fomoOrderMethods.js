const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const { dd_orders } = require("../../models/order/orderModel.js");

const ladder = require("../../validation/ladder.js");
const { Op } = require("sequelize");
// const { modifyLadder } = require("../ladder/ladderMethods.js");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel.js");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion.js");
const { create_user_activity } = require("../activity/activityMethods.js");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
  calculateCashNeededForCurrentOrder,
  calculateCashNeededForPreviousOrder,
  calculateRealizedProfitAndUnsoldStocksCashGain,
  calculateFutureStockToBuyAndUpdate,
  calculateNewCashNeededForCurrentOrder,
  calculateNewExtraCashGenerated,
  calculateAddCashToLadderValues,
} = require("../calculations/calculations.js");
const {
  updateOrdersTradeStatusParameters,
  updateOrderTradesParameters,
} = require("../orderTrade/orderUpdateMethods");
const {
  updateOrdersTradePerformanceParameters,
  updateOrdersTradeRelationParameters,
  createOrderTrades,
} = require("../orderTrade/orderTradeMethods");
const {
  createTrade,
  updateTradeRelationParameters,
  findPreviousTradeId,
} = require("../trade/tradeMethods");
const {
  updateLadderStatusParameters,
  updateLadderPerformanceParameters,
  updateLadderCalculatedParameters,
  updateLadderRelationParameters,
} = require("../ladder/ladderUpdateMethods.js");
const { createOrUpdatePosition } = require("../position/positionMethods");
const {
  updateAccountPerformanceParameters,
  updateAccountCalculatedValuesParameters,
} = require("../account/accountUpdateMethods");
const {
  fetchLadderQuantity,
} = require("../reuse/reusableMethods");
const {
  handleLimitOrdersValidations,
} = require("../order/orderValidationMethods");
const {
  fetchDefaultBuySellQtyOfLadder,
  fetchLadderStepSize,
} = require("../reuse/reuseable2Methods.js");
const { dd_stock } = require("../../models/stock/stockModel.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");
const { dd_trades } = require("../../models/trade/tradeModels.js");
const {
  BadRequestError,
  NotFoundError,
} = require("../errorhandler/responseHandler.js");
const {
  createRealTradingOrder,
  reduceOrderExtremeOrderNotExecuted,
} = require("../websocket/angelOneWebSocket/brokerWebSocketService.js");
const { cashHoldingOrder } = require("./cashNeededholding.js");
const { setAddCashValue, getAddCashValue, deleteAddCashValue } = require("../../checkQueue.js");
const { BrokerInterface } = require("../../broker/broker.js");

const modifyLadder = async (ladderId, ladderUserId, ladderObject, res) => {
  try {
    if (ladderId) {
      if (!ladderUserId) {
        throw new BadRequestError("lad_user_id is required.");
      }
    } else {
      throw new BadRequestError("lad_id is required.");
    }

    // check whether the ladder is exist or not
    const ladder = await dd_ladders_implementation.findOne({
      where: { lad_id: ladderId, lad_user_id: ladderUserId },
    });

    // if ladder does not exist throw message : ladder not found or something else...
    if (!ladder) {
      throw new NotFoundError("Ladder not found or not modified successfully");
    }

    const ladderUpdateObject = {};
    Object.keys(ladderObject).map((key) => {
      if (ladderObject[key]) {
        ladderUpdateObject[key] = ladderObject[key];
      }
    });

    // update the ladder data that you want to update
    const ladderUpdate = await dd_ladders_implementation.update(
      ladderUpdateObject,
      { where: { lad_id: ladderId, lad_user_id: ladderUserId } }
    );

    // after successfull updation of ladder return from the function
    if (ladderUpdate) {
      return true;
      // return res.status(200).json({ message: "Ladder modified successfully" });
    }
  } catch (error) {
    console.error("Error modifying ladder", error);
    return res
      .status(400)
      .json({ message: "Failed to modify ladder", error: error.message });
  }
};

const executePartialSellOrder = async (
  cashWithdrawn,
  currentPrice,
  stocks_to_be_sold,
  new_initial_buy_quantity,
  new_order_size,
  new_step_size,
  new_cash_needed,
  lad_id,
  lad_user_id,
  time,
  res
) => {

  const { cancelRealOrder ,cancelGTTRealOrder ,cancelSimulatedOrder ,createSellOrderTradeRelation ,modifyRealCashHoldingOrder} = require("../order/orderMethods.js")
  try {
    console.log(
      "executePartialBuyOrder",
      cashWithdrawn,
      lad_id,
      lad_user_id,
      stocks_to_be_sold,
      time
    );
    const user_id = lad_user_id;

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_user_id: user_id,
        lad_id: lad_id,
      },
    });

    if (ladderDetails.lad_initial_buy_executed != 1) {
      const currentFutureStockToBuy = Math.floor((convertToCurrency(currentPrice) / convertToCurrency(new_step_size)) * convertToUnits(new_order_size));
      const averagePurchasePrice = (convertToCurrency(currentPrice) / 2);
      const cashNeededForCurrentOrder = averagePurchasePrice * convertToUnits(currentFutureStockToBuy);
      const ladderObject = {
        lad_initial_buy_quantity: new_initial_buy_quantity,
        lad_step_size: new_step_size,
        future_stock_to_buy: currentFutureStockToBuy,
        lad_default_buy_sell_quantity: new_order_size,
        lad_cash_needed:
          cashNeededForCurrentOrder,
        lad_cash_allocated:
          cashNeededForCurrentOrder + currentPrice * new_initial_buy_quantity,
      };
      await modifyLadder(lad_id, user_id, ladderObject);
      await dd_user_account_details.increment(
        {
          account_unallocated_cash: -convertToCurrency(cashWithdrawn),
          account_cash_for_new_ladders: -convertToCurrency(cashWithdrawn),
        },
        {
          where: {
            account_user_id: user_id,
            isAccountDetailsDeleted: false,
            account_trading_mode: ladderDetails.lad_trading_mode,
          },
        }
      );
    } else {
      const orderDetails = await dd_orders.findOne({
        where: {
          order_user_id: user_id,
          order_ladder_id: lad_id,
          order_follow_up: "WITHDRAW_CASH",
          order_status: "OPEN",
          isDeletedOrders: false,
        },
        raw: true
      });

      if (!orderDetails) {
        const currentFutureStockToBuy = convertToUnits(ladderDetails.future_stock_to_buy);
        const ladderData = await dd_ladders_implementation.findByPk(lad_id, { attributes: ["lad_step_size", "lad_default_buy_sell_quantity", "lad_current_quantity", "lad_initial_buy_price", "lad_initial_buy_quantity"], raw: true });
        const currentStockOwn = convertToUnits(ladderData.lad_current_quantity);

        const averagePurchasePrice = (convertToCurrency(ladderData.lad_initial_buy_price) - (currentStockOwn - convertToUnits(ladderData.lad_initial_buy_quantity)) * convertToCurrency(new_step_size) / convertToUnits(new_order_size)) / 2;

        const cashNeededForCurrentOrder = averagePurchasePrice * convertToUnits(currentFutureStockToBuy);

        const ladderObject = {
          lad_initial_buy_quantity: new_initial_buy_quantity,
          lad_step_size: new_step_size,
          lad_default_buy_sell_quantity: new_order_size,
          lad_cash_needed:
            cashNeededForCurrentOrder,
          lad_cash_allocated:
            cashNeededForCurrentOrder + currentPrice * new_initial_buy_quantity,
        };
        await modifyLadder(lad_id, user_id, ladderObject);
        await dd_user_account_details.increment(
          {
            account_unallocated_cash: -convertToCurrency(cashWithdrawn),
            account_cash_for_new_ladders: -convertToCurrency(cashWithdrawn),
          },
          {
            where: {
              account_user_id: user_id,
              isAccountDetailsDeleted: false,
              account_trading_mode: ladderDetails.lad_trading_mode,
            },
          }
        );

        const previousOrder = await dd_orders.findAll({
          where: {
            order_user_id: user_id,
            order_status: "OPEN",
            order_ladder_id: lad_id,
            order_trading_mode: ladderDetails.lad_trading_mode,
            order_follow_up: "Buy&Sell",
            isDeletedOrders: false,
          },
          raw: true,
        });

        const previousTradeId = await findPreviousTradeId(
          ladderDetails.lad_id,
          user_id,
          res
        );

        if (ladderDetails.lad_trading_mode == "REAL") {
          for (const order of previousOrder) {
            if (order.broker_gtt_id) {
              await cancelGTTRealOrder(order);
            } else {
              await cancelRealOrder(order);
            }
          }
        } else {
          for (const order of previousOrder) {
            await cancelSimulatedOrder(order.order_id, res);
          }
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

        let sellOrderObject = {
          order_type: "SELL",
          order_status: "OPEN",
          order_user_id: user_id,
          order_position_id: ladderDetails.lad_position_id,
          order_automated: true,
          order_open_price: currentPrice,
          order_trading_mode: ladderDetails.lad_trading_mode,
          order_units: stocks_to_be_sold,
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: ladderDetails.lad_exchange,
          order_ticker_id: ladderDetails.lad_ticker_id,
          order_stock_name: ladderDetails.lad_ticker,
          order_ladder_id: ladderDetails.lad_id,
          order_follow_up: "WITHDRAW_CASH",
          previous_ladder_order_id: ladderDetails.lad_recent_order_id,
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
        };

        let sellOrderDetails;
        if (ladderDetails.lad_trading_mode == "REAL") {
          const ladder = await dd_ladders_implementation.findByPk(lad_id, {
            raw: true,
          });
          let { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
            cashHoldingOrder(
              convertToCurrency(ladder.lad_cash_needed),
              convertToCurrency(ladder.lad_initial_buy_price)
            );
          let buyHoldingOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: ladder.lad_name,
            order_user_id: user_id,
            order_position_id: sellOrderObject.order_position_id,
            order_ladder_id: sellOrderObject.order_ladder_id,
            order_automated: 1,
            order_open_price: actualLowerBuyOrderPrice,
            order_trading_mode: sellOrderObject.order_trading_mode,
            order_units: unitsToBuyAtLowerPrice,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: sellOrderObject.order_exchange,
            order_ticker_id: sellOrderObject.order_ticker_id,
            order_stock_name: sellOrderObject.order_stock_name,
            previous_ladder_order_id: null,
            order_follow_up: "Cash_holding_order",
            cumulative_executed_orders:
              lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
          };

          await modifyRealCashHoldingOrder(buyHoldingOrderObject);
          sellOrderDetails = await createRealTradingOrder(
            sellOrderObject
          );
          await createSellOrderTradeRelation(
            sellOrderDetails,
            ladderDetails,
            previousTradeId,
            res
          );
          let jsonData = {};
          let type = `Open Order`;
          jsonData.sell_entry = convertToCurrency(
            sellOrderDetails.createOrderList[0].order_open_price
          );
          jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);
          await create_user_activity(
            `${sellOrderObject.order_stock_name} (${sellOrderObject.order_exchange}) Partial Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
            sellOrderObject.order_user_id,
            sellOrderObject.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );
        } else {
          //create order
          const brokerInterface = new BrokerInterface()
          sellOrderDetails = await brokerInterface.createOrder(
            sellOrderObject,
            ladderDetails.lad_trading_mode,
          );
          await createSellOrderTradeRelation(
            sellOrderDetails,
            ladderDetails,
            previousTradeId,
            res
          );

          let type = `Open Order`;
          let jsonData = {};
          jsonData.sell_entry = convertToCurrency(
            sellOrderDetails.createOrderList[0].order_open_price
          );
          jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);
          await create_user_activity(
            `${sellOrderObject.order_stock_name} (${sellOrderObject.order_exchange}) Partial Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
            sellOrderObject.order_user_id,
            sellOrderObject.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          const orderList = await dd_orders.findAll({
            where: {
              order_user_id: user_id,
              order_status: "OPEN",
              order_ladder_id: lad_id,
              order_trading_mode: ladderDetails.lad_trading_mode,
              order_follow_up: "WITHDRAW_CASH",
            },
            raw: true,
          });
          console.log("orderList is here ", orderList);
          const initialBuy = false;
          await executeOrderForFomoBuySellOrder(
            orderList,
            lad_id,
            res,
            user_id,
            ladderDetails.lad_trading_mode,
            initialBuy
          );
        }
      }
    }

    let type = "Ladder Update";
    let jsonData = {};
    jsonData.new_cash_withdraw = convertToCurrency(cashWithdrawn);
    jsonData.new_initial_buy_quantity = convertToCurrency(
      new_initial_buy_quantity
    );
    jsonData.stocks_to_be_sold = convertToCurrency(stocks_to_be_sold);
    jsonData.new_cash_needed = convertToCurrency(new_cash_needed);
    jsonData.new_step_size = convertToCurrency(new_step_size);
    jsonData.new_order_size = convertToCurrency(new_order_size);

    await create_user_activity(
      `${ladderDetails.lad_ticker} (${ladderDetails.lad_exchange}) ${ladderDetails.lad_name} Updated`,
      user_id,
      lad_id,
      jsonData,
      type,
      1,
      null,
      res
    );
  } catch (err) {
    console.log("error in fomoOrderMethods", err);
    throw err;
  }
};

const executePartialBuyOrder = async (
  cashAdded,
  lad_id,
  lad_user_id,
  currentPrice,
  new_initial_buy_quantity,
  stocks_to_be_bought,
  new_cash_needed,
  new_step_size,
  new_order_size,
  time,
  res
) => {
  const { createRealCashHoldingOrder ,cancelRealOrder ,cancelGTTRealOrder,cancelSimulatedOrder ,createBuyOrderTradeRelation } = require("../order/orderMethods.js")
  try {
    const user_id = lad_user_id;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_user_id: user_id,
        lad_id: lad_id,
      },
    });

    const p = currentPrice;
    const calculatedAddCashValues = calculateAddCashToLadderValues(cashAdded, p, ladderDetails);
    console.log("calculatedAddCashValues", calculatedAddCashValues);

    if (ladderDetails.lad_initial_buy_executed != 1) {
      throw new BadRequestError("Ladder initial buy order not executed.")
    }
    else {
      const account_details = await dd_user_account_details.findOne({
        where: {
          account_user_id: user_id,
          isAccountDetailsDeleted: false,
          account_trading_mode: ladderDetails.lad_trading_mode
        },
      });
      console.log(
        "cashAdded____ account_details.account_unallocated_cash",
        cashAdded,
        account_details.account_unallocated_cash
      );
      if (cashAdded > account_details.account_unallocated_cash) {
        throw new BadRequestError("Cash Added should be smaller than Unallocated cash");
      }

      const previousOrder = await dd_orders.findAll({
        where: {
          order_user_id: user_id,
          order_status: "OPEN",
          order_ladder_id: lad_id,
          order_trading_mode: ladderDetails.lad_trading_mode,
          [Op.or]: [
            { order_follow_up: "PARTIAL_NO_FOLLOW_UP" },
            { order_follow_up: "Buy&Sell" },
            { order_follow_up: "ADD_CASH" },
            { order_follow_up: "Cash_holding_order" },
          ],
          isDeletedOrders: false,
        },
        raw: true,
      });

      const previousTradeId = await findPreviousTradeId(
        ladderDetails.lad_id,
        user_id,
        res
      );

      if (ladderDetails.lad_trading_mode == "REAL") {
        for (const order of previousOrder) {
          if (order.broker_gtt_id) {
            await cancelGTTRealOrder(order);
          } else {
            await cancelRealOrder(order);
          }
        }
      } else {
        for (const order of previousOrder) {
          await cancelSimulatedOrder(order.order_id, res);
        }
      }

      const orderDetails = await dd_orders.findOne({
        where: {
          order_user_id: user_id,
          order_ladder_id: lad_id,
          order_follow_up: "ADD_CASH",
          order_status: "OPEN",
          isDeletedOrders: false,
        },
      });

      if (!orderDetails) {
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

        const currentTime = new Date();
        const newCashAllocated = convertToCurrency(ladderDetails.lad_cash_allocated) + (convertToUnits(calculatedAddCashValues.newX) * convertToCurrency(currentPrice));
        const k = convertToCurrency(calculatedAddCashValues.newTargetPrice) / convertToCurrency(calculatedAddCashValues.newInitialBuyPrice);
        const na = convertToCurrency(calculatedAddCashValues.newNumberOfStepsAbove);
        const nb = convertToCurrency(currentPrice) / convertToCurrency(ladderDetails.lad_step_size);

        const createLadderObject = {
          "lad_ticker_id": ladderDetails.lad_ticker_id,
          "lad_user_id": ladderDetails.lad_user_id,
          "lad_definition_id": ladderDetails.lad_definition_id,
          "lad_position_id": ladderDetails.lad_position_id,
          "lad_ticker": ladderDetails.lad_ticker,
          "lad_name": ladderDetails.lad_name,
          "lad_status": ladderDetails.lad_status,
          "lad_ticker_id": ladderDetails.lad_ticker_id,
          "lad_exchange": ladderDetails.lad_exchange,
          "lad_trading_mode": ladderDetails.lad_trading_mode,
          "lad_cash_allocated": newCashAllocated,
          "lad_cash_gain": ladderDetails.lad_cash_gain,
          "lad_cash_assigned": ladderDetails.lad_cash_assigned,
          "lad_cash_left": ladderDetails.lad_cash_left,
          "lad_last_trade_price": ladderDetails.lad_last_trade_price,
          "lad_last_trade_order_price": ladderDetails.lad_last_trade_order_price,
          "lad_minimum_price": ladderDetails.lad_minimum_price,
          "lad_extra_cash_generated": ladderDetails.lad_extra_cash_generated,
          "lad_realized_profit": ladderDetails.lad_realized_profit,
          "lad_initial_buy_quantity": convertToUnits(calculatedAddCashValues.newInitialBuyQuantity),
          "lad_default_buy_sell_quantity": convertToUnits(calculatedAddCashValues.newOrderSize),
          "lad_target_price": convertToCurrency(calculatedAddCashValues.newTargetPrice),
          "lad_minimum_price": 0,
          "lad_num_of_steps_above": na,
          "lad_num_of_steps_below": nb,
          "lad_step_size": convertToCurrency(ladderDetails.lad_step_size),
          "lad_cash_needed": convertToCurrency(calculatedAddCashValues.newCashNeeded),
          "lad_initial_buy_price": convertToCurrency(currentPrice),
          "target_price_multiplier": k,
          "lad_unsold_stock_cash_gain": ladderDetails.lad_unsold_stock_cash_gain,
          "lad_current_quantity": convertToUnits(ladderDetails.lad_current_quantity),
          "lad_initial_buy_executed": ladderDetails.lad_initial_buy_executed,
          "time_to_recover_investment_in_years": ladderDetails.time_to_recover_investment_in_years,
          "time_to_recover_losses_in_days": ladderDetails.time_to_recover_losses_in_days,
          "no_of_trades_per_month": ladderDetails.no_of_trades_per_month,
          "amount_already_recovered": ladderDetails.amount_already_recovered,
          "lad_executed_orders": ladderDetails.lad_executed_orders,
          "lad_open_orders": ladderDetails.lad_open_orders,
          "lad_recent_trade_id": ladderDetails.lad_recent_trade_id,
          "lad_reinvest_extra_cash": ladderDetails.lad_reinvest_extra_cash,
          "continue_trading_after_hitting_target_price": ladderDetails.continue_trading_after_hitting_target_price,
          "lad_recent_order_id": ladderDetails.lad_recent_order_id,
          "no_of_orders": ladderDetails.no_of_orders,
          "recent_run": ladderDetails.recent_run,
          "lad_initial_order_executed_time": ladderDetails.lad_initial_order_executed_time,
          "total_tax_cost": ladderDetails.total_tax_cost,
          "estimated_brokerage_cost": ladderDetails.estimated_brokerage_cost,
          "actual_brokerage_cost": ladderDetails.actual_brokerage_cost,
          "estimated_extra_cash_per_month": ladderDetails.estimated_extra_cash_per_month,
          "future_stock_to_buy": convertToCurrency(calculatedAddCashValues.newFutureStockToBuy),
          "lad_activate_time": currentTime
        }

        const newLadderDetails = await dd_ladders_implementation.create(createLadderObject);

        // modify old lad_current_status modified and inactive that ladder 
        await dd_ladders_implementation.update(
          {
            lad_current_status: "MODIFIED",
            lad_status: "INACTIVE",
            lad_inactivate_time: currentTime,
            lad_deleted: true,
          },
          { where: { lad_id: ladderDetails.lad_id } }
        );

        await dd_trades.update(
          { trade_ladder_id: newLadderDetails.lad_id },
          {
            where: {
              trade_ladder_id: ladderDetails.lad_id,
              trade_status: "UNSETTLED",
            },
            raw: true,
          }
        );

        const buyOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_user_id: user_id,
          order_position_id: newLadderDetails.lad_position_id,
          order_automated: true,
          order_open_price: convertToCurrency(currentPrice),
          order_trading_mode: newLadderDetails.lad_trading_mode,
          order_units: convertToUnits(calculatedAddCashValues.newX),
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: newLadderDetails.lad_exchange,
          order_ticker_id: newLadderDetails.lad_ticker_id,
          order_stock_name: newLadderDetails.lad_ticker,
          order_ladder_id: newLadderDetails.lad_id,
          order_follow_up: "ADD_CASH",
          previous_ladder_order_id: newLadderDetails.lad_recent_order_id,
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
        };

        let buyOrderDetails;
        const addCashKey = `addCash-${newLadderDetails.lad_id}`;
        if (newLadderDetails.lad_trading_mode == "REAL") {
          const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
            cashHoldingOrder(
              convertToCurrency(newLadderDetails.lad_cash_needed),
              convertToCurrency(newLadderDetails.lad_initial_buy_price)
            );
          const buyHoldingOrderObject = {
            order_type: "BUY",
            order_status: "OPEN",
            order_ladder_name: newLadderDetails.lad_name,
            order_user_id: user_id,
            order_position_id: buyOrderObject.order_position_id,
            order_ladder_id: buyOrderObject.order_ladder_id,
            order_automated: 1,
            order_open_price: actualLowerBuyOrderPrice,
            order_trading_mode: buyOrderObject.order_trading_mode,
            order_units: unitsToBuyAtLowerPrice,
            order_closed_units: 0,
            order_cash_gain: 0,
            order_realized_profit: 0,
            order_exchange: buyOrderObject.order_exchange,
            order_ticker_id: buyOrderObject.order_ticker_id,
            order_stock_name: buyOrderObject.order_stock_name,
            previous_ladder_order_id: null,
            order_follow_up: "Cash_holding_order",
            cumulative_executed_orders: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
          };

          await createRealCashHoldingOrder(buyHoldingOrderObject);

          let type = `Open Order`;
          let jsonData = {};
          buyOrderDetails = await createRealTradingOrder(
            buyOrderObject
          );
          await createBuyOrderTradeRelation(
            buyOrderDetails,
            newLadderDetails,
            previousTradeId,
            res
          );
          await create_user_activity(
            `${buyOrderObject.order_stock_name} (${buyOrderObject.order_exchange}) Partial Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
            buyOrderObject.order_user_id,
            buyOrderObject.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );
          await setAddCashValue(addCashKey, cashAdded, convertToCurrency(calculatedAddCashValues.cashToBeReturned));
        } else {
          const brokerInterface = new BrokerInterface()
          buyOrderDetails = await brokerInterface.createOrder(
            buyOrderObject,
            newLadderDetails.lad_trading_mode,
          );
          await createBuyOrderTradeRelation(
            buyOrderDetails,
            newLadderDetails,
            previousTradeId,
            res
          );
          let type = `Open Order`;
          let jsonData = {};
          jsonData.buy_entry = convertToCurrency(
            buyOrderDetails.createOrderList[0].order_open_price
          );
          jsonData.buyQuantity = convertToUnits(buyOrderObject.order_units);
          await create_user_activity(
            `${buyOrderObject.order_stock_name} (${buyOrderObject.order_exchange}) Partial Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
            buyOrderObject.order_user_id,
            buyOrderObject.order_ladder_id,
            jsonData,
            type,
            1,
            null,
            res
          );

          await setAddCashValue(addCashKey, cashAdded, convertToCurrency(calculatedAddCashValues.cashToBeReturned));
          const orderList = await dd_orders.findAll({
            where: {
              order_user_id: user_id,
              order_status: "OPEN",
              order_ladder_id: newLadderDetails.lad_id,
              order_trading_mode: newLadderDetails.lad_trading_mode,
              order_follow_up: "ADD_CASH",
              isDeletedOrders: false,
            },
            raw: true,
          });

          const initialBuy = false;
          if (newLadderDetails.lad_trading_mode == "SIMULATION-PAPER") {
            const rejectedOrders = await executeOrderForFomoBuySellOrder(
              orderList,
              newLadderDetails.lad_id,
              res,
              user_id,
              newLadderDetails.lad_trading_mode,
              initialBuy
            );
          }
        }
      }
    }

    //create Activity
    let type = "Ladder Update";
    let jsonData = {};
    jsonData.new_cash_added = convertToCurrency(cashAdded);
    jsonData.stocks_to_be_bought = convertToUnits(calculatedAddCashValues.newX);

    await create_user_activity(
      `${ladderDetails.lad_ticker} ${ladderDetails.lad_exchange} ${ladderDetails.lad_name} Updated`,
      user_id,
      lad_id,
      jsonData,
      type,
      1,
      null,
      res
    );
  } catch (err) {
    throw err;
  }
};

const executeOrderForFomoBuySellOrder = async (
  orderList,
  ladId,
  res,
  userId,
  tradingMode,
  isInitialBuy
) => {

  const { updateOrderStatusParameters,
    updateOrderPerformanceParameters,
    updateLadderRecentOrderAndPrevNextParameters,
    handleLimitOrders,
    updateNumberOfTradesCountOfLadder,
    updateCumulativeExtraCashGenerated,
  } = require("../order/orderMethods.js")
  try {
    let rejectedOrders = [];
    for (const orderObject of orderList) {
      console.log("In _orderObject", orderObject);
      const order = {
        id: orderObject.order_id,
        units: orderObject.order_units,
        price: orderObject.order_open_price,
        productType: "LIMIT",
        orderType: orderObject.order_type,
        tickerId: orderObject.order_ticker_id,
        userId: orderObject.order_user_id,
        tradingMode: tradingMode,
      };

      const brokerOrderDetails = await simulatedBroker(order);
      if (
        isInitialBuy == false &&
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "BUY",
        orderObject.order_follow_up == "ADD_CASH"
      ) {
        const ladderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true });
        const addCashKey = `addCash-${orderObject.order_ladder_id}`;
        const value = await getAddCashValue(addCashKey);
        await deleteAddCashValue(addCashKey);
        const actualCashAdded = convertToCurrency(value.cashAdded) - convertToCurrency(value.cashToBeReturned);

        await create_user_activity(
          `Calculate cash added for ladder: ${actualCashAdded}.`,
          order.userId,
          orderObject.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        await dd_user_account_details.decrement(
          {
            account_unallocated_cash: actualCashAdded,
            account_cash_for_new_ladders: actualCashAdded,
          },
          {
            where: {
              account_user_id: orderObject.order_user_id,
              isAccountDetailsDeleted: false,
              account_trading_mode: ladderDetails.lad_trading_mode,
            },
          }
        );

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
          `${orderDetails.order_stock_name} BUY Order Executed.`,
          order.userId,
          orderObject.order_ladder_id,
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

        await create_user_activity(
          `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
          order.userId,
          orderObject.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const currentFutureStockToBuy = await calculateFutureStockToBuyAndUpdate(order.price, ladderDetails.lad_default_buy_sell_quantity, ladderDetails.lad_step_size, order.units, orderDetails.order_ladder_id, true);

        await create_user_activity(
          `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
          order.userId,
          orderDetails.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const cashNeededForCurrentOrder = convertToCurrency(ladderDetails.lad_cash_needed);

        await create_user_activity(
          `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
          order.userId,
          orderDetails.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const extraCashGenerated = 0;

        await create_user_activity(
          `Extra cash generated for fomo buy order ${order.id
          } : ${convertToCurrency(extraCashGenerated).toFixed(2)}.`,
          order.userId,
          orderObject.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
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
        const orderTradeData = await updateOrdersTradeRelationParameters(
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
          orderObject.order_lad_current_quantity,
          orderTradeData.trade_total_units, //total trade units
          orderTradeData.ot_order_closed_units,
          orderTradeData.ot_trade_units,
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

        await create_user_activity(
          `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
          order.userId,
          orderObject.order_ladder_id,
          {},
          "Trade created",
          2,
          null,
          res
        );

        const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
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

        await updateCumulativeExtraCashGenerated(
          orderObject.order_ladder_id,
          orderObject.order_id,
          userId,
          res
        );

        const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
          orderObject.order_ladder_id
        );

        await create_user_activity(
          `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
          order.userId,
          ladderDetails.lad_id,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        const ladderStepSize = await fetchLadderStepSize(
          orderObject.order_ladder_id
        );

        await create_user_activity(
          `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
          order.userId,
          ladderDetails.lad_id,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        const ladderQuantity = await fetchLadderQuantity(
          orderObject.order_ladder_id
        );

        await create_user_activity(
          `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
          order.userId,
          ladderDetails.lad_id,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        const newOpenOrderDetails = {
          sellPrice:
            convertToCurrency(ladderStepSize) +
            convertToCurrency(orderObject.order_open_price),
          buyPrice:
            convertToCurrency(orderObject.order_open_price) -
            convertToCurrency(ladderStepSize),
          buyQty: convertToUnits(ladderDefaultBuySellQty),
          sellQty: convertToUnits(ladderDefaultBuySellQty),
        };

        await create_user_activity(
          `Validating new limit orders: \nBuy Price: ${newOpenOrderDetails.buyPrice} and Buy Quantity: ${newOpenOrderDetails.buyQty}, \nSell Price: ${newOpenOrderDetails.sellPrice} and Sell Quantity: ${newOpenOrderDetails.sellQty}`,
          order.userId,
          ladderDetails.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const orderValidationDetails = await handleLimitOrdersValidations(
          orderObject.order_id,
          orderObject.order_user_id,
          newOpenOrderDetails.buyPrice,
          newOpenOrderDetails.buyQty,
          newOpenOrderDetails.sellPrice,
          newOpenOrderDetails.sellQty,
          res
        );

        await handleLimitOrders(
          orderObject.order_id,
          orderObject.order_user_id,
          createdTradeDetails.data.trade_id,
          newOpenOrderDetails.buyPrice,
          newOpenOrderDetails.buyQty,
          newOpenOrderDetails.sellPrice,
          newOpenOrderDetails.sellQty,
          orderValidationDetails.tradesToSettle,
          res
        );
      } else if (
        isInitialBuy == false &&
        brokerOrderDetails.status == "Executed" &&
        brokerOrderDetails.orderType == "SELL",
        orderObject.order_follow_up == "WITHDRAW_CASH"
      ) {
        let type = `SELL Trade Execute`;
        let jsonData = {};

        const trade = await dd_trades.findOne({
          where: {
            trade_ladder_id: orderObject.order_ladder_id,
            trade_status: "UNSETTLED",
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
        jsonData.profit = (
          -order.units *
          (convertToCurrency(brokerOrderDetails.executedPrice) -
            convertToCurrency(purchasePrice))
        ).toFixed(2);
        const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
          raw: true,
        });
        await create_user_activity(
          `${orderDetails.order_stock_name} Sell Order Executed.`,
          order.userId,
          orderObject.order_ladder_id,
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

        await create_user_activity(
          `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
          order.userId,
          orderObject.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const currentFutureStockToBuy = await calculateFutureStockToBuyAndUpdate(order.price, ladderDetails.lad_default_buy_sell_quantity, ladderDetails.lad_step_size, order.units, orderDetails.order_ladder_id, true);

        await create_user_activity(
          `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
          order.userId,
          orderDetails.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const cashNeededForCurrentOrder =
          await calculateNewCashNeededForCurrentOrder(
            orderDetails,
            currentFutureStockToBuy,
            false,
            brokerOrderDetails.executedUnits
          );

        await create_user_activity(
          `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
          order.userId,
          orderDetails.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const extraCashGenerated = 0;

        await create_user_activity(
          `Extra cash generated for fomo sell order ${order.id} : ${extraCashGenerated}.`,
          order.userId,
          orderObject.order_ladder_id,
          {},
          "Calculate Details",
          2,
          null,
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

        await updateOrdersTradePerformanceParameters(
          orderObject.order_id,
          totalRealizedProfit,
          res
        );
        const orderTradeData = await updateOrdersTradeRelationParameters(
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
          orderObject.order_lad_current_quantity,
          orderTradeData.trade_total_units, //total trade units
          orderTradeData.ot_order_closed_units,
          orderTradeData.ot_trade_units,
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


        const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);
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

        const ladderDefaultBuySellQty = await fetchDefaultBuySellQtyOfLadder(
          orderObject.order_ladder_id
        );

        await create_user_activity(
          `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
          order.userId,
          ladderDetails.lad_id,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        const ladderStepSize = await fetchLadderStepSize(
          orderObject.order_ladder_id
        );

        await create_user_activity(
          `Fetching step size of ladder ${orderObject.order_ladder_id} : ${ladderStepSize}`,
          order.userId,
          orderObject.order_ladder_id,
          {},
          "Fetch Details",
          3,
          null,
          res
        );

        const newOpenOrderDetails = {
          sellPrice:
            convertToCurrency(ladderStepSize) +
            convertToCurrency(orderObject.order_open_price),
          buyPrice:
            convertToCurrency(orderObject.order_open_price) -
            convertToCurrency(ladderStepSize),
          buyQty: convertToUnits(ladderDefaultBuySellQty),
          sellQty: convertToUnits(ladderDefaultBuySellQty),
        };

        await create_user_activity(
          `Validating new limit orders: \nBuy Price: ${newOpenOrderDetails.buyPrice} and Buy Quantity: ${newOpenOrderDetails.buyQty}, \nSell Price: ${newOpenOrderDetails.sellPrice} and Sell Quantity: ${newOpenOrderDetails.sellQty}`,
          order.userId,
          ladderDetails.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        const orderValidationDetails = await handleLimitOrdersValidations(
          orderObject.order_id,
          orderObject.order_user_id,
          newOpenOrderDetails.buyPrice,
          newOpenOrderDetails.buyQty,
          newOpenOrderDetails.sellPrice,
          newOpenOrderDetails.sellQty,
          res
        );

        await handleLimitOrders(
          orderObject.order_id,
          orderObject.order_user_id,
          previousTradeId,
          newOpenOrderDetails.buyPrice,
          newOpenOrderDetails.buyQty,
          newOpenOrderDetails.sellPrice,
          newOpenOrderDetails.sellQty,
          orderValidationDetails.tradesToSettle,
          res
        );
      }

    }
    return { rejectedOrdersList: rejectedOrders };
  } catch (error) {
    console.log(error);
    // throw new Error("Fomo order Error: ", error);
  }
};
const executeOrderForFomoBuySellOrderRealTrading = async (
  orderObject,
  ladId,
  res,
  userId,
  tradingMode,
  isInitialBuy,
  brokerOrderDetails
) => {
  const { updateOrderStatusParameters,
    updateLadderRecentOrderAndPrevNextParameters,
    fetchAllOpenOrderOfByLadId,
    handleLimitOrders,
    updateNumberOfTradesCountOfLadder,
  } = require("../order/orderMethods.js")
  try {
    let rejectedOrders = [];

    console.log("In _orderObject", orderObject);
    const order = {
      id: orderObject.order_id,
      units: orderObject.order_units,
      price: orderObject.order_open_price,
      productType: "LIMIT",
      orderType: orderObject.order_type,
      tickerId: orderObject.order_ticker_id,
      userId: orderObject.order_user_id,
      tradingMode: tradingMode,
    };

    const ladderDetails = await dd_ladders_implementation.findByPk(
      orderObject.order_ladder_id,
      { raw: true }
    );

    if (
      isInitialBuy == false &&
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "BUY"
    ) {
      const addCashKey = `addCash-${orderObject.order_ladder_id}`;
      const value = await getAddCashValue(addCashKey);
      await deleteAddCashValue(addCashKey);
      const actualCashAdded = convertToCurrency(value.cashAdded) - convertToCurrency(value.cashToBeReturned);

      await create_user_activity(
        `Calculate cash added foe ladder: ${actualCashAdded}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await dd_user_account_details.decrement(
        {
          account_unallocated_cash: actualCashAdded,
          account_cash_for_new_ladders: actualCashAdded,
        },
        {
          where: {
            account_user_id: orderObject.order_user_id,
            isAccountDetailsDeleted: false,
            account_trading_mode: ladderDetails.lad_trading_mode,
          },
        }
      );

      const ladderObject = {
        lad_default_buy_sell_quantity: convertToUnits(calculatedAddCashValues.newOrderSize),
        lad_initial_buy_quantity: convertToUnits(calculatedAddCashValues.newInitialBuyQuantity),
        lad_target_price: convertToCurrency(calculatedAddCashValues.newTargetPrice),
        lad_initial_buy_price: convertToCurrency(calculatedAddCashValues.newInitialBuyPrice),
      };

      await modifyLadder(orderObject.order_ladder_id, orderObject.order_user_id, ladderObject);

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
        `${orderObject.order_id} ${orderDetails.order_stock_name} (${orderDetails.order_exchange}) BUY Order Executed.`,
        order.userId,
        orderObject.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );
      type = `sellOrderClosed`;

      const cashGain = await calculateCashGain(
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );

      await create_user_activity(
        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const currentFutureStockToBuy = await calculateFutureStockToBuyAndUpdate(order.price, ladderObject.lad_default_buy_sell_quantity, ladderDetails.lad_step_size, order.units, orderObject.order_ladder_id, true);

      await create_user_activity(
        `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const cashNeededForCurrentOrder =
        await calculateNewCashNeededForCurrentOrder(
          orderDetails,
          currentFutureStockToBuy,
          false,
          brokerOrderDetails.executedUnits
        );

      await create_user_activity(
        `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
        order.userId,
        orderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const extraCashGenerated = 0;

      await create_user_activity(
        `Extra cash generated for order ${order.id} : ${convertToCurrency(
          extraCashGenerated
        ).toFixed(2)}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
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
      const orderTradeData = await updateOrdersTradeRelationParameters(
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
        orderObject.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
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

      await create_user_activity(
        `Trade created having total trade units : ${createdTradeDetails.data.trade_total_units}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Trade created",
        2,
        null,
        res
      );

      const cashNeededForPreviousOrder =
        await calculateCashNeededForPreviousOrder(ladderDetails);

      await create_user_activity(
        `Calculate cash needed for previous order : ${cashNeededForPreviousOrder}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );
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

      await create_user_activity(
        `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderStepSize = await fetchLadderStepSize(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching step size of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderQuantity = await fetchLadderQuantity(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching ladder quantity of ladder ${ladderDetails.lad_id} : ${ladderQuantity}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderOpenOrderDetails = await fetchAllOpenOrderOfByLadId(
        orderObject.order_ladder_id,
        orderObject.order_id,
        "BUY",
        res
      );

      const newOpenOrderDetails = {
        sellPrice:
          convertToCurrency(ladderStepSize) +
          convertToCurrency(orderObject.order_open_price),
        buyPrice:
          convertToCurrency(orderObject.order_open_price) -
          convertToCurrency(ladderStepSize),
        buyQty: convertToUnits(ladderDefaultBuySellQty),
        sellQty: convertToUnits(ladderDefaultBuySellQty),
      };

      await create_user_activity(
        `Validating new limit orders: \nBuy Price: ${newOpenOrderDetails.buyPrice} and Buy Quantity: ${newOpenOrderDetails.buyQty}, \nSell Price: ${newOpenOrderDetails.sellPrice} and Sell Quantity: ${newOpenOrderDetails.sellQty}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const orderValidationDetails = await handleLimitOrdersValidations(
        orderObject.order_id,
        orderObject.order_user_id,
        newOpenOrderDetails.buyPrice,
        newOpenOrderDetails.buyQty,
        newOpenOrderDetails.sellPrice,
        newOpenOrderDetails.sellQty,
        res
      );

      const createOrderList = await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        createdTradeDetails.data.trade_id,
        newOpenOrderDetails.buyPrice,
        newOpenOrderDetails.buyQty,
        newOpenOrderDetails.sellPrice,
        newOpenOrderDetails.sellQty,
        orderValidationDetails.tradesToSettle,
        res
      );

      for (const order of createOrderList) {
        await reduceOrderExtremeOrderNotExecuted(order)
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
          trade_status: "UNSETTLED",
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
      jsonData.profit = (
        -order.units *
        (convertToCurrency(brokerOrderDetails.executedPrice) -
          convertToCurrency(purchasePrice))
      ).toFixed(2);
      const orderDetails = await dd_orders.findByPk(orderObject.order_id, {
        raw: true,
      });
      await create_user_activity(
        `${orderObject.order_id} ${orderDetails.order_stock_name} (${orderDetails.order_exchange}) Sell Order Executed.`,
        order.userId,
        orderObject.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );
      type = `buyOrderClosed`;

      const cashGain = await calculateCashGain(
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );

      await create_user_activity(
        `Calculate cash gain for current order ${order.id} : ${cashGain}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const currentFutureStockToBuy = await calculateFutureStockToBuyAndUpdate(order.price, ladderDetails.lad_default_buy_sell_quantity, ladderDetails.lad_step_size, order.units, orderDetails.order_ladder_id, true);

      await create_user_activity(
        `calculated futureStockToBuy: ${currentFutureStockToBuy} for order: ${order.id}`,
        order.userId,
        orderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const cashNeededForCurrentOrder =
        await calculateNewCashNeededForCurrentOrder(
          orderDetails,
          currentFutureStockToBuy,
          false,
          brokerOrderDetails.executedUnits
        );

      await create_user_activity(
        `Calculate cash needed for current order ${order.id} : ${cashNeededForCurrentOrder}.`,
        order.userId,
        orderDetails.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const extraCashGenerated = 0;

      await create_user_activity(
        `Extra cash generated for order ${order.id} : ${extraCashGenerated}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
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

      await create_user_activity(
        `Calculated totalRealizedProfit & totalUnsoldStockCashGain : ${totalRealizedProfit} & ${totalUnsoldStockCashGain}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      await updateOrderTradesParameters(
        orderObject.order_id,
        brokerOrderDetails.executedUnits,
        brokerOrderDetails.executedPrice
      );

      await updateOrdersTradePerformanceParameters(
        orderObject.order_id,
        totalRealizedProfit,
        res
      );
      const orderTradeData = await updateOrdersTradeRelationParameters(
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
        orderObject.order_lad_current_quantity,
        orderTradeData.trade_total_units, //total trade units
        orderTradeData.ot_order_closed_units,
        orderTradeData.ot_trade_units,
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

      await create_user_activity(
        `Fetch previousTradeId: ${previousTradeId}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Fetch & Update",
        2,
        null,
        res
      );

      const cashNeededForPreviousOrder =
        await calculateCashNeededForPreviousOrder(ladderDetails);

      await create_user_activity(
        `Calculate cash needed for previous order : ${cashNeededForPreviousOrder}.`,
        order.userId,
        orderObject.order_ladder_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );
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
        orderDetails.order_ladder_id,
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

      await create_user_activity(
        `Fetching defaultBuySellQuantity of ladder ${ladderDetails.lad_id} : ${ladderDefaultBuySellQty}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const ladderStepSize = await fetchLadderStepSize(
        orderObject.order_ladder_id
      );

      await create_user_activity(
        `Fetching ladderStepSize of ladder ${ladderDetails.lad_id} : ${ladderStepSize}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Fetch Details",
        3,
        null,
        res
      );

      const newOpenOrderDetails = {
        sellPrice:
          convertToCurrency(ladderStepSize) +
          convertToCurrency(orderObject.order_open_price),
        buyPrice:
          convertToCurrency(orderObject.order_open_price) -
          convertToCurrency(ladderStepSize),
        buyQty: convertToUnits(ladderDefaultBuySellQty),
        sellQty: convertToUnits(ladderDefaultBuySellQty),
      };

      await create_user_activity(
        `Validating new limit orders: \nBuy Price: ${newOpenOrderDetails.buyPrice} and Buy Quantity: ${newOpenOrderDetails.buyQty}, \nSell Price: ${newOpenOrderDetails.sellPrice} and Sell Quantity: ${newOpenOrderDetails.sellQty}`,
        order.userId,
        ladderDetails.lad_id,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      const orderValidationDetails = await handleLimitOrdersValidations(
        orderObject.order_id,
        orderObject.order_user_id,
        newOpenOrderDetails.buyPrice,
        newOpenOrderDetails.buyQty,
        newOpenOrderDetails.sellPrice,
        newOpenOrderDetails.sellQty,
        res
      );

      const createOrderList = await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        previousTradeId,
        newOpenOrderDetails.buyPrice,
        newOpenOrderDetails.buyQty,
        newOpenOrderDetails.sellPrice,
        newOpenOrderDetails.sellQty,
        orderValidationDetails.tradesToSettle,
        res
      );

      for (const order of createOrderList) {
        await reduceOrderExtremeOrderNotExecuted(order)
      }
    }

    return { rejectedOrdersList: rejectedOrders };
  } catch (error) {
    console.log(error);
    // throw new Error("Fomo order Error: ", error);
  }
};
module.exports = {
  executePartialBuyOrder,
  executePartialSellOrder,
  executeOrderForFomoBuySellOrderRealTrading,
};
