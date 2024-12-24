const moment = require("moment");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");
const { dd_selected_stocks } = require("../../util/associations.js");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel.js");
const { convertToCurrency } = require("../../controllers/reuse/conversion.js");
const { errorResponse } = require("../errorhandler/responseHandler.js");
const {
  fetchAllOpenOrder,
  executeOrderForSimulation,
  fetchAllOpenOrderOfLadder,
  cancelSimulatedOrder,
} = require("../order/orderMethods.js");
const { Op } = require("sequelize");
const {
  fetchAllActiveLaddersWhoseInitialBuyisExecyted,
} = require("./ladderMethods.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");

// const { messaging } = require("firebase-admin");
const simualteTickerPrice = async (req, res) => {
  const request_time = moment().format("HH:mm:ss");
  try {
    const userId = req.params.id;
    const tickerId = req.body.tickerId;
    const simulatePriceByStepSizeMultiple =
      req.body.simulatePriceByStepSizeMultiple;
    const tradingMode = req.current_trading_mode;

    const tickerDetails = await dd_ticker_list.findOne({
      where: { ticker_id: tickerId },
      raw: true,
    });
    // console.log("tickerDetails", tickerDetails);
    // const selectedTickerDetails = await dd_selected_stocks.findOne({
    //   where: { ss_ticker_id: tickerId, ss_reg_id: userId },
    //   raw: true,
    // });

    const selectedTickerDetails = await dd_user_stock.findOne({
      where: { us_ticker_id: tickerId, user_id: userId },
      raw: true,
    });
    console.log("selectedTickerDetails", selectedTickerDetails);

    //find all active ladders bcz in simulation from smallest step size i have to simulate
    let allActiveLadderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_status: "ACTIVE",
        lad_ticker_id: tickerId,
        lad_deleted: false,
      },
      raw: true,
    });
    // console.log("allActiveLadderList", allActiveLadderList);

    if (allActiveLadderList.length == 0) {
      return errorResponse(res, 400, "Invalid newPrice", {
        description:
          "At least one ladder should be active to perform the simulation.",
        suggestion:
          "Please ensure that there is at least one active ladder available before attempting to run a simulation. Check your user settings and try again.",
      });
    }
    const currentPrice = convertToCurrency(
      selectedTickerDetails.us_simulated_price
    );

    const smallestStepSizeObject = allActiveLadderList.reduce(
      (minObj, currentObj) => {
        const currentStepSize = convertToCurrency(currentObj.lad_step_size);
        return currentStepSize < convertToCurrency(minObj.lad_step_size)
          ? currentObj
          : minObj;
      }
    );

    // console.log("smallestStepSizeObject", smallestStepSizeObject);
    // console.log("currentPrice", currentPrice);
    // console.log("simulatePriceByStepSizeMultiple", simulatePriceByStepSizeMultiple);

    const stepSize = convertToCurrency(smallestStepSizeObject.lad_step_size);
    // console.log("smallestStepSizeObject", smallestStepSizeObject);
    // console.log("currentPrice", currentPrice);
    // console.log("simulatePriceByStepSizeMultiple", simulatePriceByStepSizeMultiple);
    // console.log("stepSize", stepSize);
    let newPrice =
      convertToCurrency(currentPrice) +
      stepSize * simulatePriceByStepSizeMultiple;

    // let newPrice = flag
    //? convertToCurrency(currentPrice + stepSize)
    //     : convertToCurrency(currentPrice - stepSize)

    // console.log("newPrice-->", newPrice);
    // if price getting in -minus newPrice zero
    // if (newPrice === 0 || newPrice <= 0) {
    //     newPrice = currentPrice;
        if (newPrice <= 0) { // Includes both zero and negative checks
          newPrice = currentPrice; // Fallback to the current price
          return errorResponse(res, 400, "Stock new price cannot be negative or zero", {
              description:
                  "Stock price cannot be zero or negative. At least one ladder should be active to perform the simulation.",
              suggestion:
                  "Ensure that the new price is a positive value and there is at least one active ladder available. Check your settings and try again.",
          });
      }
      
        // newPrice=newPrice+stepSize
    // }
    //update simulated price of ticker
    const isPriceUpdatedInSS = await dd_selected_stocks.update(
      { ss_simulated_price: newPrice },
      {
        where: {
          [Op.and]: [
            { ss_reg_id: userId },
            { ss_ticker_id: selectedTickerDetails.us_ticker_id },
          ],
        },
      }
    );
    const isPriceUpdatedInUS = await dd_user_stock.update(
      { us_simulated_price: newPrice },
      {
        where: {
          [Op.and]: [
            { user_id: userId },
            { us_ticker_id: selectedTickerDetails.us_ticker_id },
          ],
        },
      }
    );

    // console.log("is-price updated in ss", isPriceUpdatedInSS)
    //find open order of ladder whose initial buy is executed and send it to handle executeOrderForSimulation
    const initialBuyLadderList =
      await fetchAllActiveLaddersWhoseInitialBuyisExecyted(userId, tradingMode);
    // console.log("initialBuyLadderList", initialBuyLadderList)
    for (const ladder of initialBuyLadderList) {
      const openOrderList = await fetchAllOpenOrderOfLadder(
        userId,
        tradingMode,
        ladder.lad_id,
        tickerId.res
      );
      console.log("openOrderList===", openOrderList.orderList);
      //send openOrder list to executeOrderForSimulation
      const orderRejectedList = await executeOrderForSimulation(
        openOrderList.orderList,
        false,
        res,
        userId,
        tradingMode
      );

      const openOrderListAfterSimulation = await fetchAllOpenOrderOfLadder(
        userId,
        tradingMode,
        ladder.lad_id,
        tickerId.res
      );

      console.log(
        "orderRejectedList.rejectedOrdersList==",
        orderRejectedList.rejectedOrdersList
      );
      // cancel rejected orders
      if (orderRejectedList.rejectedOrdersList.length == 1) {
        // cancel rejected orders
        await cancelSimulatedOrder(
          orderRejectedList.rejectedOrdersList[0].order_id,
          res
        );
      } else if (
        openOrderList.orderList.length == 3 &&
        orderRejectedList.rejectedOrdersList.length == 2
      ) {
        const checkAfterSimulationReduceOrderExist =
          openOrderListAfterSimulation.orderList.some(
            (order) =>
              order.order_follow_up == "reduce_trade_no_follow_up" ||
              order.order_follow_up == "replicate_trade_no_follow_up"
          );
        let rejectedOrderIdOfReduce = null;
        openOrderListAfterSimulation.orderList.map((order) => {
          if (
            order.order_follow_up == "reduce_trade_no_follow_up" ||
            order.order_follow_up == "replicate_trade_no_follow_up"
          ) {
            rejectedOrderIdOfReduce = order.order_id;
          }
        });
        if (checkAfterSimulationReduceOrderExist) {
          for (let order of orderRejectedList.rejectedOrdersList) {
            if (order.order_id != rejectedOrderIdOfReduce) {
              await cancelSimulatedOrder(order.order_id, res);
            }
          }
        }
      }
    }
    //Sell All Traddes if Target price Or Mininmum price Match

    // //for testing dont delete
    // allActiveLadderList.map(async (ladder, index) => {
    //     let result = {};
    //     result.ticker = `${tickerDetails.ticker}`;
    //     result.ticker_id = `${tickerDetails.ticker_id}`;
    //     result.security_code = `""${tickerDetails.ticker_security_code}""`;
    //     result.ss_simulated_price = newPrice;
    //     result.lad_id = ladder.lad_id;
    //     // console.log(result, userId)
    //     await checkLimitOrderWithPrice([result], userId);
    // });

    return res.status(200).send({
      status: true,
      message: "Success",
      success: {
        description: "The request has been processed successfully.",
        suggestion: "No further action is required.",
      },
    });
  } catch (err) {
    console.log(err);

    return res.status(500).send({
      status: false,
      message: "Internal Server Error",
      error: {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      err: err.message,
    });
  }
};

module.exports = { simualteTickerPrice };
