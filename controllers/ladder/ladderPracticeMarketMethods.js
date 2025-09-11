const { Sequelize, Op } = require("sequelize");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { errorResponse } = require("../errorhandler/responseHandler");
const {
  fetchAllOpenOrderOfLadder,
} = require("../order/orderMethods");
const {
  fetchAllActiveLaddersWhoseInitialBuyisExecyted,
} = require("./ladderMethods");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
//To do: here the function is going to be designed as if all the orders of that ticker and not by the user.

const handleRealTimePaperWithOrder = async (tickerId, res) => {
  const {executeOrderForSimulation } = require("../order/orderMethods")
  try {
    const tradingMode = "REALTIME-PAPER";
    const allOpenRealTimeTradingOrders = await dd_orders.findAll({
      where: {
        order_ticker_id: tickerId,
        order_trading_mode: tradingMode,
        isDeletedOrders: false,
        order_status: "OPEN",
      },
      raw: true,
    });

    const groupedOrders = allOpenRealTimeTradingOrders.reduce((acc, order) => {
      const { order_ladder_id } = order;
      if (!acc.length == 0) {
        acc.push(order);
      }

      if (!acc[order_ladder_id]) {
        acc[order_ladder_id] = [];
      }
      acc[order_ladder_id].push(order);
      return acc;
    }, {});

    const orderLists = Object.values(groupedOrders);
    for (let orderList of orderLists) {
      console.log("here is a single orderList", orderList);
      console.log("---------------");
      const orderRejectedList = await executeOrderForSimulation(
        orderList,
        false,
        res,
        orderList[0].order_user_id,
        tradingMode
      );
      console.log("here is the rejectOrdersList", orderRejectedList);
    }
  } catch (err) {
    throw err;
  }
};

const handleRealTimePaper = async (securityCodes, res) => {
  const { executeOrderForSimulation ,cancelSimulatedOrder} = require("../order/orderMethods")
  // Author: Saif Rahman
  // Date: 01/03/2025
  try {
    console.log("inside handleSimulationPaper", securityCodes);
    const tradingMode = "REALTIME-PAPER";
    // Fetch all active user IDs
    for (let securityCode of securityCodes) {
      const tickerList = await dd_ticker_list.findOne({
        attributes: ["ticker_id"],
        where: { ticker_security_code: securityCode },
        raw: true,
      });
      const tickerId = tickerList.ticker_id;
      console.log("here is the tickerId", tickerId);
      if (tickerId == 9418) {
        console.log("hello world is the program");
      }
      const userId = await dd_ladders_implementation.findAll({
        attributes: ["lad_user_id"],
        where: {
          isDeleteLadImp: false,
          lad_status: "ACTIVE",
          lad_ticker_id: tickerId,
          lad_trading_mode: "REALTIME-PAPER",
        },
        raw: true,
      });
      console.log("here is the userId: ", userId);

      for (const { lad_user_id } of userId) {
        console.log(`Processing for user: ${lad_user_id}`);

        // Fetch active ladders where initial buy is executed
        const initialBuyLadderList =
          await fetchAllActiveLaddersWhoseInitialBuyisExecyted(
            lad_user_id,
            tradingMode
          );

        console.log("initialBuyLadderList:", initialBuyLadderList);

        for (const ladder of initialBuyLadderList) {
          // Fetch open orders for the ladder
          const openOrderList = await fetchAllOpenOrderOfLadder(
            lad_user_id,
            tradingMode,
            ladder.lad_id,
            tickerId,
            res
          );

          console.log("openOrderList:", openOrderList);

          if (
            !openOrderList ||
            !openOrderList.orderList ||
            openOrderList.orderList.length === 0
          ) {
            console.log("No open orders found for this ladder.");
            continue;
          }

          // Execute orders for simulation
          const orderRejectedList = await executeOrderForSimulation(
            openOrderList.orderList,
            false,
            res,
            lad_user_id,
            tradingMode
          );

          if (!orderRejectedList || !orderRejectedList.rejectedOrdersList) {
            console.log("Error executing orders or no rejected orders found.");
            continue;
          }

          console.log("Rejected Orders:", orderRejectedList.rejectedOrdersList);

          // Cancel all rejected orders
          if (orderRejectedList.rejectedOrdersList.length == 1) {
            // cancel rejected orders
            await cancelSimulatedOrder(
              orderRejectedList.rejectedOrdersList[0].order_id,
              res
            );
          }
        }
      }
    }
  } catch (error) {
    console.error("Error in handleRealTimePaper:", error);
    return {
      error: error.message || error,
      status: false,
    };
  }
};

const handleSimulationPaper = async (userId, tradingMode, tickerId, res) => {
  const {executeOrderForSimulation ,cancelSimulatedOrder} = require("../order/orderMethods")
  try {
    console.log("inside handleSimulationPaper");
    const initialBuyLadderList =
      await fetchAllActiveLaddersWhoseInitialBuyisExecyted(userId, tradingMode);
    console.log("initialBuyLadderList", initialBuyLadderList);
    for (const ladder of initialBuyLadderList) {
      const openOrderList = await fetchAllOpenOrderOfLadder(
        userId,
        tradingMode,
        ladder.lad_id,
        tickerId,
        res
      );
      console.log("openOrderList", openOrderList);
      //send openOrder list to executeOrderForSimulation
      const orderRejectedList = await executeOrderForSimulation(
        openOrderList.orderList,
        false,
        res,
        userId,
        tradingMode
      );

      // cancel rejected orders
      if (orderRejectedList.rejectedOrdersList.length == 1) {
        // cancel rejected orders
        await cancelSimulatedOrder(
          orderRejectedList.rejectedOrdersList[0].order_id,
          res
        );
      }
    }
  } catch (error) {
    console.log("error", error);
    return {
      error: error,
      status: false,
    };
  }
};

module.exports = {
  handleSimulationPaper,
  handleRealTimePaper,
  handleRealTimePaperWithOrder,
};
