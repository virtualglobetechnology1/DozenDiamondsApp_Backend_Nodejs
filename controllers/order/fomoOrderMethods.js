const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const { dd_orders } = require("../../models/order/orderModel.js");
const {
  executeOrderForSimulation,
  createOrder,
  updateOrderStatusParameters,
  updateOrderPerformanceParameters,
  updateLadderRecentOrderAndPrevNextParameters,
  fetchAllOpenOrderOfByLadId,
  handleLimitOrders,
  cancelRealOrder,
  cancelGTTRealOrder,
  cancelSimulatedOrder,
  updateNumberOfTradesCountOfLadder,
  createSellOrderTradeRelation,
  createBuyOrderTradeRelation,
  modifyRealCashHoldingOrder,
  updateCumulativeExtraCashGenerated,
  createRealCashHoldingOrder,
  executeOrderForFomoBuySellOrder,
  updateBrokerageAndTaxesInOrder,
  handleExecutionOfModifyTargetOrder,
} = require("./orderMethods.js");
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
  calculateWithdrawCashFromLadderValues,
  calculateModifyTargetLadderValues,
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
const { setAddCashValue, getAddCashValue, deleteAddCashValue, getWithdrawCashValue, deleteWithdrawCashValue, setWithdrawCashValue } = require("../../checkQueue.js");
const { Stm } = require("../../util/strategies/Stm.js");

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
  lad_id,
  lad_user_id,
  currentPrice,
  new_initial_buy_quantity,
  stocks_to_be_sold,
  new_cash_needed,
  new_step_size,
  new_order_size,
  time,
  res
) => {
  try {
    const user_id = lad_user_id;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_user_id: user_id,
        lad_id: lad_id,
      },
    });

    const p = convertToCurrency(currentPrice);
    const stm = new Stm();
    const calculatedWithdrawCashValues = stm.calculateWithdrawCashFromLadderValues(convertToCurrency(cashWithdrawn), p, ladderDetails);
    console.log("calculatedWithdrawCashValues", calculatedWithdrawCashValues);

    if (ladderDetails.lad_initial_buy_executed != 1) {
      throw new BadRequestError("Ladder initial buy order not executed.")
    } else {
      const q = convertToUnits(ladderDetails.lad_current_quantity);
      const ladderValue = -p * q;
      console.log("ladderValue,cashWithdrawn", ladderValue, cashWithdrawn);

      if (cashWithdrawn < ladderValue) {
        throw new BadRequestError("Cash withdrawn should be smaller than ladder value");
      }

      const previousOrder = await dd_orders.findAll({
        where: {
          order_user_id: user_id,
          order_status: "OPEN",
          order_ladder_id: lad_id,
          order_trading_mode: ladderDetails.lad_trading_mode,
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
          order_follow_up: "WITHDRAW_CASH",
          order_status: "OPEN",
          isDeletedOrders: false,
        },
        raw: true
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
          "lad_cash_allocated": convertToCurrency(ladderDetails.lad_cash_allocated),
          "lad_cash_gain": ladderDetails.lad_cash_gain,
          "lad_cash_assigned": ladderDetails.lad_cash_assigned,
          "lad_cash_left": ladderDetails.lad_cash_left,
          "lad_last_trade_price": ladderDetails.lad_last_trade_price,
          "lad_last_trade_order_price": ladderDetails.lad_last_trade_order_price,
          "lad_minimum_price": ladderDetails.lad_minimum_price,
          "lad_extra_cash_generated": ladderDetails.lad_extra_cash_generated,
          "lad_realized_profit": ladderDetails.lad_realized_profit,
          "lad_initial_buy_quantity": convertToUnits(ladderDetails.lad_initial_buy_quantity),
          "lad_default_buy_sell_quantity": convertToUnits(ladderDetails.lad_default_buy_sell_quantity),
          "lad_target_price": convertToCurrency(ladderDetails.lad_target_price),
          "lad_minimum_price": 0,
          "lad_num_of_steps_above": ladderDetails.lad_num_of_steps_above,
          "lad_num_of_steps_below": ladderDetails.lad_num_of_steps_below,
          "lad_step_size": convertToCurrency(ladderDetails.lad_step_size),
          "lad_cash_needed": convertToCurrency(ladderDetails.lad_cash_needed),
          "lad_initial_buy_price": convertToCurrency(ladderDetails.lad_initial_buy_price),
          "target_price_multiplier": ladderDetails.target_price_multiplier,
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
          "estimated_brokerage_cost": ladderDetails.estimated_brokerage_cost || 0.0,
          "actual_brokerage_cost": ladderDetails.actual_brokerage_cost || 0.0,
          "estimated_extra_cash_per_month": ladderDetails.estimated_extra_cash_per_month || 0.0,
          "future_stock_to_buy": convertToCurrency(ladderDetails.future_stock_to_buy),
          "lad_activate_time": currentTime
        }

        const newLadderDetails = await dd_ladders_implementation.create(createLadderObject);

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

        const sellOrderObject = {
          order_type: "SELL",
          order_status: "OPEN",
          order_user_id: user_id,
          order_position_id: newLadderDetails.lad_position_id,
          order_automated: true,
          order_open_price: convertToCurrency(currentPrice),
          order_trading_mode: newLadderDetails.lad_trading_mode,
          order_units: convertToUnits(calculatedWithdrawCashValues.newX),
          order_closed_units: 0,
          order_cash_gain: 0,
          order_realized_profit: 0,
          order_exchange: newLadderDetails.lad_exchange,
          order_ticker_id: newLadderDetails.lad_ticker_id,
          order_stock_name: newLadderDetails.lad_ticker,
          order_ladder_id: newLadderDetails.lad_id,
          order_follow_up: "WITHDRAW_CASH",
          previous_ladder_order_id: newLadderDetails.lad_recent_order_id,
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
        };

        let sellOrderDetails;
        const withdrawCashKey = `withdrawCash-${newLadderDetails.lad_id}`;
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
            cumulative_executed_orders: 0,
            order_lad_unsold_stocks_cash_gain: 0.0,
            order_settled_trade_units: 0,
            order_unsettled_trade_units: 0,
          };

          await createRealCashHoldingOrder(buyHoldingOrderObject);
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
          await setWithdrawCashValue(withdrawCashKey, cashWithdrawn, convertToCurrency(calculatedWithdrawCashValues.cashToBeReturned));
        } else {
          //create order
          sellOrderDetails = await createOrder(
            sellOrderObject,
            newLadderDetails.lad_trading_mode,
            newLadderDetails.lad_trading_mode == "SIMULATION-PAPER" ? false : true
          );
          await createSellOrderTradeRelation(
            sellOrderDetails,
            newLadderDetails,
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
          await setWithdrawCashValue(withdrawCashKey, cashWithdrawn, convertToCurrency(calculatedWithdrawCashValues.cashToBeReturned));

          const orderObject = await dd_orders.findOne({
            where: {
              order_user_id: user_id,
              order_status: "OPEN",
              order_ladder_id: newLadderDetails.lad_id,
              order_trading_mode: newLadderDetails.lad_trading_mode,
              order_follow_up: "WITHDRAW_CASH",
              isDeletedOrders: false,
            },
            raw: true,
          });
          const initialBuy = false;
          if (newLadderDetails.lad_trading_mode == "SIMULATION-PAPER") {
            await executeOrderForFomoBuySellOrder(
              orderObject,
              newLadderDetails.lad_id,
              res,
              user_id,
              ladderDetails.lad_trading_mode,
              initialBuy
            );
          }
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

    await create_user_activity(
      `${ladderDetails.lad_ticker} (${ladderDetails.lad_exchange}) ${ladderDetails.lad_name} Updated`,
      user_id,
      lad_id,
      jsonData,
      type,
      5,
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
  try {
    const user_id = lad_user_id;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_user_id: user_id,
        lad_id: lad_id,
      },
    });

    const p = currentPrice;
    const stm = new Stm();
    const calculatedAddCashValues = stm.calculateAddCashToLadderValues(cashAdded, p, ladderDetails);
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
          "lad_cash_allocated": ladderDetails.lad_cash_allocated,
          "lad_cash_gain": ladderDetails.lad_cash_gain,
          "lad_cash_assigned": ladderDetails.lad_cash_assigned,
          "lad_cash_left": ladderDetails.lad_cash_left,
          "lad_last_trade_price": ladderDetails.lad_last_trade_price,
          "lad_last_trade_order_price": ladderDetails.lad_last_trade_order_price,
          "lad_minimum_price": ladderDetails.lad_minimum_price,
          "lad_extra_cash_generated": ladderDetails.lad_extra_cash_generated,
          "lad_realized_profit": ladderDetails.lad_realized_profit,
          "lad_initial_buy_quantity": convertToUnits(ladderDetails.lad_initial_buy_quantity),
          "lad_default_buy_sell_quantity": convertToUnits(ladderDetails.lad_default_buy_sell_quantity),
          "lad_target_price": convertToCurrency(ladderDetails.lad_target_price),
          "lad_minimum_price": 0,
          "lad_num_of_steps_above": ladderDetails.lad_num_of_steps_above,
          "lad_num_of_steps_below": ladderDetails.lad_num_of_steps_below,
          "lad_step_size": convertToCurrency(ladderDetails.lad_step_size),
          "lad_cash_needed": convertToCurrency(ladderDetails.lad_cash_needed),
          "lad_initial_buy_price": convertToCurrency(ladderDetails.lad_initial_buy_price),
          "target_price_multiplier": ladderDetails.target_price_multiplier,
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
          "estimated_brokerage_cost": ladderDetails.estimated_brokerage_cost || 0.0,
          "actual_brokerage_cost": ladderDetails.actual_brokerage_cost || 0.0,
          "estimated_extra_cash_per_month": ladderDetails.estimated_extra_cash_per_month || 0.0,
          "future_stock_to_buy": convertToCurrency(ladderDetails.future_stock_to_buy),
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
          buyOrderDetails = await createOrder(
            buyOrderObject,
            newLadderDetails.lad_trading_mode,
            newLadderDetails.lad_trading_mode == "SIMULATION-PAPER" ? false : true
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
          const orderObject = await dd_orders.findOne({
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
            await executeOrderForFomoBuySellOrder(
              orderObject,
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
      5,
      null,
      res
    );
  } catch (err) {
    throw err;
  }
};

const updateLadderParametersForFomoModifyTarget = async (
  lad_id,
  lad_target_price,
  currentPrice,
) => {
  const res = "";
  const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, { raw: true });
  try {
    const id = ladderDetails.lad_user_id;
    const tradingMode = ladderDetails.lad_trading_mode;
    currentPrice = convertToCurrency(currentPrice);
    const calculatedModifiedTargetValues = calculateModifyTargetLadderValues(lad_target_price, currentPrice, ladderDetails);

    const newLadderDetails = ladderDetails;

    const previousOrders = await dd_orders.findAll({
      where: {
        order_ladder_id: lad_id,
        order_status: "OPEN",
        isDeletedOrders: false,
      },
      raw: true,
    });

    await create_user_activity(
      `Going to cancel all OPEN order after updating target price of ladder: ${ladderDetails.lad_id}.`,
      id,
      ladderDetails.lad_id,
      {},
      "Calculate Details",
      3,
      null,
      "res"
    );

    if (tradingMode == "REAL") {
      await Promise.all(
        previousOrders.map(async (orderToCancel) => {
          if (orderToCancel.broker_gtt_id) {
            await cancelGTTRealOrder(orderToCancel);
          } else {
            await cancelRealOrder(orderToCancel);
          }
        })
      );
    } else {
      for (let order of previousOrders) {
        await cancelSimulatedOrder(order.order_id, "res");
      }
    }

    if (convertToUnits(calculatedModifiedTargetValues.newX) > 0) {
      const lastExecutedOrder = await dd_orders.findOne({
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
        order_user_id: id,
        order_position_id: newLadderDetails.lad_position_id,
        order_automated: true,
        order_open_price: currentPrice,
        order_trading_mode: newLadderDetails.lad_trading_mode,
        order_units: convertToUnits(calculatedModifiedTargetValues.newX),
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: newLadderDetails.lad_exchange,
        order_ticker_id: newLadderDetails.lad_ticker_id,
        order_stock_name: newLadderDetails.lad_ticker,
        order_ladder_id: newLadderDetails.lad_id,
        order_follow_up: "MODIFY_TARGET",
        previous_ladder_order_id: lastExecutedOrder?.previous_ladder_order_id || null,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };
      const previousTradeId = await findPreviousTradeId(
        newLadderDetails.lad_id,
        id,
        "res"
      );

      let buyOrderDetails;
      if (tradingMode === "REAL") {
        const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
          cashHoldingOrder(
            convertToCurrency(newLadderDetails.lad_cash_needed),
            convertToCurrency(newLadderDetails.lad_initial_buy_price)
          );
        const buyHoldingOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: newLadderDetails.lad_name,
          order_user_id: id,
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

        buyOrderDetails = await createRealTradingOrder(buyOrderObject);
        await createBuyOrderTradeRelation(
          buyOrderDetails,
          newLadderDetails,
          previousTradeId,
          "res"
        );


        let jsonData = {};
        let type = `Open Order`;
        jsonData.sell_entry = convertToCurrency(
          buyOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(buyOrderObject.order_units);
        await create_user_activity(
          `${buyOrderObject.order_stock_name} Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
          buyOrderObject.order_user_id,
          buyOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
      }
      else {
        buyOrderDetails = await createOrder(
          buyOrderObject,
          tradingMode,
          newLadderDetails.lad_trading_mode == "SIMULATION-PAPER" ? false : true
        );
        await createBuyOrderTradeRelation(
          buyOrderDetails,
          newLadderDetails,
          previousTradeId,
          res
        );

        let jsonData = {};
        let type = `Open Order`;
        jsonData.sell_entry = convertToCurrency(
          buyOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(buyOrderObject.order_units);
        await create_user_activity(
          `${buyOrderObject.order_stock_name} Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
          buyOrderObject.order_user_id,
          buyOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          res
        );
      }

      const order = {
        id: buyOrderDetails.createOrderList[0].order_id,
        units: buyOrderObject.order_units,
        price: buyOrderDetails.createOrderList[0].order_open_price,
        productType: "LIMIT",
        orderType: buyOrderObject.order_type,
        tickerId: buyOrderObject.order_ticker_id,
        userId: buyOrderObject.order_user_id,
        tradingMode: newLadderDetails.lad_trading_mode,
      };

      const brokerOrderDetails = await simulatedBroker(order);

      if (
        brokerOrderDetails.status == "Executed" && newLadderDetails.lad_trading_mode == "SIMULATION-PAPER"
      ) {
        await handleExecutionOfModifyTargetOrder(buyOrderDetails.createOrderList[0], newLadderDetails, brokerOrderDetails, order, res)
      }

    } else if (convertToUnits(calculatedModifiedTargetValues.newX) < 0) {
      const lastExecutedOrder = await dd_orders.findOne({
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
        order_user_id: id,
        order_position_id: newLadderDetails.lad_position_id,
        order_automated: true,
        order_open_price: currentPrice,
        order_trading_mode: newLadderDetails.lad_trading_mode,
        order_units: convertToUnits(calculatedModifiedTargetValues.newX),
        order_closed_units: 0,
        order_cash_gain: 0,
        order_realized_profit: 0,
        order_exchange: newLadderDetails.lad_exchange,
        order_ticker_id: newLadderDetails.lad_ticker_id,
        order_stock_name: newLadderDetails.lad_ticker,
        order_ladder_id: newLadderDetails.lad_id,
        order_follow_up: "MODIFY_TARGET",
        previous_ladder_order_id: lastExecutedOrder?.previous_ladder_order_id || null,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };

      const previousTradeId = await findPreviousTradeId(
        newLadderDetails.lad_id,
        id,
        "res"
      );

      let sellOrderDetails;
      if (newLadderDetails.lad_trading_mode === "REAL") {
        const { actualLowerBuyOrderPrice, unitsToBuyAtLowerPrice } =
          cashHoldingOrder(
            convertToCurrency(newLadderDetails.lad_cash_needed),
            convertToCurrency(newLadderDetails.lad_initial_buy_price)
          );
        const buyHoldingOrderObject = {
          order_type: "BUY",
          order_status: "OPEN",
          order_ladder_name: newLadderDetails.lad_name,
          order_user_id: id,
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
          cumulative_executed_orders: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
        };

        await createRealCashHoldingOrder(buyHoldingOrderObject);
        sellOrderDetails = await createRealTradingOrder(
          sellOrderObject
        );
        await createSellOrderTradeRelation(
          sellOrderDetails,
          newLadderDetails,
          previousTradeId,
          "res"
        );

        let jsonData = {};
        let type = `Open Order`;
        jsonData.sell_entry = convertToCurrency(
          sellOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);
        await create_user_activity(
          `${sellOrderObject.order_stock_name} Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
          sellOrderObject.order_user_id,
          sellOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          "res"
        );
      } else {
        sellOrderDetails = await createOrder(
          sellOrderObject,
          newLadderDetails.lad_trading_mode,
          newLadderDetails.lad_trading_mode == "SIMULATION-PAPER" ? false : true
        );
        await createSellOrderTradeRelation(
          sellOrderDetails,
          newLadderDetails,
          previousTradeId,
          "res"
        );

        let type = `Open Order`;
        let jsonData = {};
        jsonData.sell_entry = convertToCurrency(
          sellOrderDetails.createOrderList[0].order_open_price
        );
        jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);
        await create_user_activity(
          `${sellOrderObject.order_stock_name} (${sellOrderObject.order_exchange}) Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
          sellOrderObject.order_user_id,
          sellOrderObject.order_ladder_id,
          jsonData,
          type,
          1,
          null,
          "res"
        );
      }

      const order = {
        id: sellOrderDetails.createOrderList[0].order_id,
        units: sellOrderObject.order_units,
        price: sellOrderDetails.createOrderList[0].order_open_price,
        productType: "LIMIT",
        orderType: sellOrderObject.order_type,
        tickerId: sellOrderObject.order_ticker_id,
        userId: sellOrderObject.order_user_id,
        tradingMode: newLadderDetails.lad_trading_mode,
      };

      const brokerOrderDetails = await simulatedBroker(order);

      if (
        brokerOrderDetails.status == "Executed" && newLadderDetails.lad_trading_mode == "SIMULATION-PAPER"
      ) {
        await handleExecutionOfModifyTargetOrder(sellOrderDetails.createOrderList[0], newLadderDetails, brokerOrderDetails, order, "res")
      }
    }

    let type = "Ladder Update";
    let jsonData = {};
    jsonData.new_target_price = convertToCurrency(lad_target_price);
    await create_user_activity(
      `${ladderDetails.lad_ticker} ${ladderDetails.lad_name} Target Price Updated`,
      id,
      lad_id,
      jsonData,
      type,
      5,
      null,
      "res"
    );
  } catch (error) {
    console.log(error);
    const userId = ladderDetails.lad_user_id;
    await create_user_activity(
      "Error from updateLadderTargetPrice function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      "res"
    );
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
    const stm = new Stm();
    if (
      isInitialBuy == false &&
      brokerOrderDetails.status == "Executed" &&
      brokerOrderDetails.orderType == "BUY"
    ) {
      const oldLadderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true });
      const addCashKey = `addCash-${orderObject.order_ladder_id}`;
      const value = await getAddCashValue(addCashKey);
      await deleteAddCashValue(addCashKey);
      const calculatedAddCashValues = stm.calculateAddCashToLadderValues(convertToCurrency(value.cashAdded), orderObject.order_open_price, oldLadderDetails, convertToCurrency(brokerOrderDetails.executedPrice));

      const actualCashAdded = convertToCurrency(value.cashAdded) - convertToCurrency(calculatedAddCashValues.cashToBeReturned);

      calculatedAddCashValues.newCashAllocated = actualCashAdded + convertToCurrency(oldLadderDetails.lad_cash_allocated)
      calculatedAddCashValues.k = convertToCurrency(calculatedAddCashValues.newTargetPrice) / convertToCurrency(calculatedAddCashValues.newInitialBuyPrice);
      calculatedAddCashValues.na = convertToCurrency(calculatedAddCashValues.newNumberOfStepsAbove);
      calculatedAddCashValues.nb = convertToCurrency(calculatedAddCashValues.newNumberOfStepsBelow);

      const ladderDetails = await updateLadderDetailsForAddCashOrWithdrawCash(calculatedAddCashValues, oldLadderDetails);

      await create_user_activity(
        `Calculate cash added for ladder: actualCashAdded: ${actualCashAdded} & cash assigned: ${value.cashAdded}.`,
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

      const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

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

      const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
        order.price,
        ladderDetails.lad_default_buy_sell_quantity,
        ladderDetails.lad_step_size,
        order.units,
        ladderDetails.future_stock_to_buy,
        true
      );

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

      const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
        ladderDetails,
        brokerOrderDetails.executedUnits,
        currentFutureStockToBuy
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
        res,
        false,
        cashNeededForCurrentOrder
      );

      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);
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
          res,
          brokerOrderDetails,
          currentFutureStockToBuy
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
        res,
        brokerOrderDetails
      );

      await updateAccountPerformanceParameters(
        orderObject,
        0,
        extraCashGenerated
      );
      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }
      await updateAccountCalculatedValuesParameters(
        orderObject,
        cashGain,
        differenceInPrevAndCurrentcashNeededOfALadder,
        accountUpdateObj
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

      const result = stm.checkWithPrice(
        convertToCurrency(brokerOrderDetails.executedPrice),
        ladderQuantity,
        null,
        convertToCurrency(orderObject.order_open_price),
        null,
        convertToUnits(orderObject.order_units),
        convertToCurrency(ladderStepSize),
        convertToUnits(ladderDefaultBuySellQty)
      );

      const limitOrderBuyPrice = result[2];
      const limitOrderBuyQty = result[3];
      const limitOrderSellPrice = result[0];
      const limitOrderSellQty = result[1];

      await create_user_activity(
        `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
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
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        res
      );

      const createOrderList = await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        createdTradeDetails.data.trade_id,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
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
      const oldLadderDetails = await dd_ladders_implementation.findByPk(orderObject.order_ladder_id, { raw: true });
      const withdrawCashKey = `withdrawCash-${orderObject.order_ladder_id}`;
      const value = await getWithdrawCashValue(withdrawCashKey);
      await deleteWithdrawCashValue(withdrawCashKey);
      const calculatedWithdrawCashValues = stm.calculateWithdrawCashFromLadderValues(convertToCurrency(value.cashWithdraw), orderObject.order_open_price, oldLadderDetails, brokerOrderDetails.executedPrice);

      const actualCashWithDrawn = convertToCurrency(value.cashWithdraw) - convertToCurrency(calculatedWithdrawCashValues.cashToBeReturned);

      calculatedWithdrawCashValues.newCashAllocated = actualCashWithDrawn + convertToCurrency(oldLadderDetails.lad_cash_allocated)
      calculatedWithdrawCashValues.k = convertToCurrency(calculatedWithdrawCashValues.newTargetPrice) / convertToCurrency(calculatedWithdrawCashValues.newInitialBuyPrice);
      calculatedWithdrawCashValues.na = convertToCurrency(calculatedWithdrawCashValues.newNumberOfStepsAbove);
      calculatedWithdrawCashValues.nb = convertToCurrency(calculatedWithdrawCashValues.newNumberOfStepsBelow);

      const ladderDetails = await updateLadderDetailsForAddCashOrWithdrawCash(calculatedWithdrawCashValues, oldLadderDetails);

      await create_user_activity(
        `Calculate cash withdrawn for ladder: ${orderObject.order_ladder_id}: actualCashWithDrawn :${actualCashWithDrawn}`,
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
          account_unallocated_cash: actualCashWithDrawn,
          account_cash_for_new_ladders: actualCashWithDrawn,
        },
        {
          where: {
            account_user_id: orderObject.order_user_id,
            isAccountDetailsDeleted: false,
            account_trading_mode: ladderDetails.lad_trading_mode,
          },
        }
      );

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

      const cashGain = convertToCurrency(brokerOrderDetails.cashGain);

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

      const currentFutureStockToBuy = stm.calculateFutureStockToBuy(
        order.price,
        ladderDetails.lad_default_buy_sell_quantity,
        ladderDetails.lad_step_size,
        order.units,
        ladderDetails.future_stock_to_buy,
        true
      );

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

      const cashNeededForCurrentOrder = stm.calculateCashNeededForCurrentOrder(
        ladderDetails,
        brokerOrderDetails.executedUnits,
        currentFutureStockToBuy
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
        res,
        false,
        cashNeededForCurrentOrder
      );
      await updateBrokerageAndTaxesInOrder(brokerOrderDetails, orderObject.order_id, orderObject);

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

      const cashNeededForPreviousOrder = convertToCurrency(ladderDetails.lad_cash_needed);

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
        res,
        brokerOrderDetails,
        currentFutureStockToBuy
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
        res,
        brokerOrderDetails
      );

      await updateAccountPerformanceParameters(
        orderObject,
        totalRealizedProfit,
        extraCashGenerated
      );
      const accountUpdateObj = {
        oldLadderCashLeft: ladderDetails.lad_cash_left,
        cashGain: cashGain,
        ladderAllocatedCash: ladderDetails.lad_cash_allocated,
        ladderOldCashGain: ladderDetails.lad_cash_gain,
      }
      await updateAccountCalculatedValuesParameters(
        orderObject,
        totalUnsoldStockCashGain,
        differenceInPrevAndCurrentcashNeededOfALadder,
        accountUpdateObj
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

      const ladderQuantity = await fetchLadderQuantity(
        orderObject.order_ladder_id
      );

      const result = stm.checkWithPrice(
        convertToCurrency(brokerOrderDetails.executedPrice),
        ladderQuantity,
        convertToCurrency(orderObject.order_open_price),
        null,
        Math.abs(convertToUnits(orderObject.order_units)),
        null,
        convertToCurrency(ladderStepSize),
        convertToUnits(ladderDefaultBuySellQty)
      );

      const limitOrderBuyPrice = result[2];
      const limitOrderBuyQty = result[3];
      const limitOrderSellPrice = result[0];
      const limitOrderSellQty = result[1];

      await create_user_activity(
        `Validating new limit orders: \nBuy Price: ${result[2]} and Buy Quantity: ${result[3]}, \nSell Price: ${result[0]} and Sell Quantity: ${result[1]}`,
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
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
        res
      );

      const createOrderList = await handleLimitOrders(
        orderObject.order_id,
        orderObject.order_user_id,
        previousTradeId,
        limitOrderBuyPrice,
        limitOrderBuyQty,
        limitOrderSellPrice,
        limitOrderSellQty,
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

const updateLadderDetailsForAddCashOrWithdrawCash = async (calculatedAddCashValues, ladderDetails) => {
  const updateObj = {
    lad_cash_allocated: convertToCurrency(calculatedAddCashValues.newCashAllocated),
    lad_initial_buy_quantity: convertToUnits(calculatedAddCashValues.newInitialBuyQuantity),
    lad_default_buy_sell_quantity: convertToUnits(calculatedAddCashValues.newOrderSize),
    lad_target_price: convertToCurrency(calculatedAddCashValues.newTargetPrice),
    lad_num_of_steps_above: calculatedAddCashValues.na,
    lad_num_of_steps_below: calculatedAddCashValues.nb,
    lad_cash_needed: convertToCurrency(calculatedAddCashValues.newCashNeeded),
    lad_initial_buy_price: convertToCurrency(calculatedAddCashValues.newInitialBuyPrice),
    target_price_multiplier: calculatedAddCashValues.k,
  }
  await dd_ladders_implementation.update(updateObj, { where: { lad_id: ladderDetails.lad_id } });
  const newLadderDetails = await dd_ladders_implementation.findByPk(ladderDetails.lad_id, { raw: true });
  return newLadderDetails;
}
module.exports = {
  executePartialBuyOrder,
  executePartialSellOrder,
  executeOrderForFomoBuySellOrderRealTrading,
  updateLadderParametersForFomoModifyTarget
};
