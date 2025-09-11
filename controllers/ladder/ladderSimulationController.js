const moment = require("moment");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel.js");
const { convertToCurrency } = require("../../controllers/reuse/conversion.js");
const {
  errorResponse,
  BadRequestError,
  InternalServerError,
  successResponse,
} = require("../errorhandler/responseHandler.js");
const {
  fetchAllOpenOrder,

  fetchAllOpenOrderOfLadder,
  cancelSimulatedOrder,
} = require("../order/orderMethods.js");
const { Op } = require("sequelize");
const {
  fetchAllActiveLaddersWhoseInitialBuyisExecyted,
  fetchOnlyAllActiveLadder,
} = require("./ladderMethods.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");

// const { messaging } = require("firebase-admin");
const simualteTickerPrice = async (req, res) => {
  const {executeOrderForSimulation} = require("../order/orderMethods.js")
  const request_time = moment().format("HH:mm:ss");
  try {
    const userId = req.userId;
    const tickerId = req.body.tickerId;
    const simulatePriceByStepSizeMultiple =
      req.body.simulatePriceByStepSizeMultiple;
    const tradingMode = req.current_trading_mode;

    const tickerDetails = await dd_ticker_list.findOne({
      where: { ticker_id: tickerId },
      raw: true,
    });
    // console.log("tickerDetails", tickerDetails);

    const selectedTickerDetails = await dd_user_stock.findOne({
      where: {
        us_ticker_id: tickerId,
        user_id: userId,
        isDeleteUserStock: false,
      },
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
        isDeleteLadImp: false,
      },
      raw: true,
    });
    // console.log("allActiveLadderList", allActiveLadderList);

    if (allActiveLadderList.length == 0) {
      return errorResponse(
        res,
        new BadRequestError(
          "Invalid newPrice",
          400,
          "At least one ladder should be active to perform the simulation.",
          "Please ensure that there is at least one active ladder available before attempting to run a simulation. Check your user settings and try again."
        ),
        req.url
      );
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
    if (newPrice <= 0) {
      // Includes both zero and negative checks
      newPrice = currentPrice; // Fallback to the current price
      return errorResponse(
        res,
        new BadRequestError(
          "Stock new price cannot be negative or zero",
          400,
          "Stock price cannot be zero or negative. At least one ladder should be active to perform the simulation.",
          "Ensure that the new price is a positive value and there is at least one active ladder available. Check your settings and try again."
        ),
        req.url
      );
    }

    // newPrice=newPrice+stepSize
    // }
    //update simulated price of ticker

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
    const initialBuyLadderList = await fetchOnlyAllActiveLadder(
      userId,
      tradingMode
    );
    // const initialBuyLadderList =
    //   await fetchAllActiveLaddersWhoseInitialBuyisExecyted(userId, tradingMode);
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
      const initialBuy = ladder.lad_initial_buy_executed == false ? true : false;
      const orderRejectedList = await executeOrderForSimulation(
        openOrderList.orderList,
        initialBuy,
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
    }

    return successResponse(res, 200, "Success", {
      description: "The request has been processed successfully.",
      suggestion: "No further action is required.",
    });
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while simulating Ticker Price."
      ),
      req.url
    );
  }
};

module.exports = { simualteTickerPrice };
