const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const moment = require("moment");
const {
  errorResponse,
  BadRequestError,
  successResponse,
  NoContentError,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const {
  customCsvFunction,
  getPreviousOrderByStartDate,
  getFilteredOrderFromStartDateToEndDate,
  getClosestBuyOrder,
  getPreviousClosestSellOrder,
  getClosestSellOrderAccordingToTime,
  getRecentBuyOrder,
  getAlpha5AndAlpha10Value,
} = require("./analyticsMethods.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");

const getProfitVsPriceOrders = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    console.log("previousOrders", previousOrders);
    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );
    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );
    console.log("filteredOrders", filteredOrders);

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const responseData = filteredOrders.map((order, index) => ({
      trade_number: index + 1,
      stock_name: order.order_stock_name,
      price: convertToCurrency(order.order_open_price),
      Units: order.order_closed_units,
      type: order.order_type,
      "cash gain": convertToCurrency(order.order_cash_gain),
    }));

    if (cumulativeCashGain > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        Units: cumulativeClosedUnits,
        type: "Cumulative",
        "cash gain": cumulativeCashGain,
      });
    }

    return successResponse(
      res,
      200,
      "Profit vs Price graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Profit vs Price Data."
      ),
      req.url
    );
  }
};
const getExtraCashVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeExtraCashGenerated = previousOrders.reduce(
      (sum, order) =>
        sum + convertToCurrency(order.order_extra_cash_generated || 0),
      0
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let incrementalExtraCash = convertToCurrency(cumulativeExtraCashGenerated);
    const responseData = filteredOrders.map((order, index) => {
      incrementalExtraCash =
        convertToCurrency(incrementalExtraCash) +
        convertToCurrency(order.order_extra_cash_generated);
      const updatedExtraCashGenerated = {
        trade_number: index,
        stock_name: order.order_stock_name,
        "extra cash": convertToCurrency(incrementalExtraCash),
        price: convertToCurrency(order.order_open_price),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      };
      return updatedExtraCashGenerated;
    });

    if (cumulativeExtraCashGenerated > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        "extra cash": convertToCurrency(cumulativeExtraCashGenerated),
        price: convertToCurrency(order.order_open_price),
        number_of_stocks: convertToCurrency(cumulativeClosedUnits),
      });
    }

    return successResponse(
      res,
      200,
      "Extra cash vs Price graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Extraa Cash vs Price Data."
      ),
      req.url
    );
  }
};
const getAverageCostVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );

    const averageCost =
      cumulativeCashGain === 0 || cumulativeClosedUnits === 0
        ? 0
        : -convertToCurrency(cumulativeCashGain / cumulativeClosedUnits);
    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_open_price
        : 0;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let incrementalAverageCost = convertToCurrency(averageCost);
    let incrementalCahGain = convertToCurrency(cumulativeCashGain);
    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      incrementalCahGain =
        convertToCurrency(order.order_cash_gain) + incrementalCahGain;
      stock_own = stock_own + order.order_closed_units;
      incrementalAverageCost = -(incrementalCahGain / stock_own);
      const averageCostVsPrice = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "average cost": convertToCurrency(incrementalAverageCost),
        price: convertToCurrency(order.order_open_price),
        number_of_stocks: convertToCurrency(stock_own),
      };
      return averageCostVsPrice;
    });

    if (cumulativeCashGain > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        "average cost": convertToCurrency(averageCost),
        price: convertToCurrency(previousOrderLastExecutionPrice),
        number_of_stocks: convertToCurrency(cumulativeClosedUnits),
      });
    }
    return successResponse(
      res,
      200,
      "Average cost vs Price graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Average Cost vs Price Data."
      ),
      req.url
    );
  }
};
const getAverageCostVsNumberOfStocks = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );

    const averageCost =
      cumulativeCashGain === 0 || cumulativeClosedUnits === 0
        ? 0
        : convertToCurrency(cumulativeCashGain / cumulativeClosedUnits);

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let incrementalAverageCost = convertToCurrency(averageCost);
    let incrementalCahGain = convertToCurrency(cumulativeCashGain);
    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      incrementalCahGain =
        convertToCurrency(order.order_cash_gain) + incrementalCahGain;
      stock_own = stock_own + order.order_closed_units;
      incrementalAverageCost = -(incrementalCahGain / stock_own);
      const averageCostVsPrice = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "average cost": convertToCurrency(incrementalAverageCost),
        number_of_stocks: convertToCurrency(stock_own),
      };
      return averageCostVsPrice;
    });

    if (cumulativeCashGain > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        "average cost": convertToCurrency(averageCost),
        number_of_stocks: convertToCurrency(cumulativeClosedUnits),
      });
    }
    return successResponse(
      res,
      200,
      "Average cost vs Number Of Stocks graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Average Cost vs Number Of Stocks Data."
      ),
      req.url
    );
  }
};

const getPriceVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_open_price
        : 0;
    const positionValue =
      cumulativeClosedUnits * previousOrderLastExecutionPrice;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      const currPositionValue =
        stock_own * convertToCurrency(order.order_open_price);
      const priceVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_open_price),
        value: convertToCurrency(currPositionValue),
      };
      return priceVsValue;
    });

    if (cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        price: convertToCurrency(previousOrderLastExecutionPrice),
        value: convertToCurrency(positionValue),
      });
    }

    return successResponse(
      res,
      200,
      "Price vs value graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Price vs value of Data."
      ),
      req.url
    );
  }
};

const getPriceVsLaddersValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;
    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const cumulativeExtraCashGenerated = previousOrders.reduce(
      (sum, order) =>
        sum + convertToCurrency(order.order_extra_cash_generated || 0),
      0
    );

    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_open_price
        : 0;
    const positionValue =
      cumulativeClosedUnits * previousOrderLastExecutionPrice;

    let sumOfCashNeeded = 0;

    if (previousOrders.length > 0) {
      await Promise.all(
        previousOrders.map(async (order, index) => {
          const ladder = await dd_ladders_implementation.findByPk(
            order.order_ladder_id
          );
          const cashNeeded =
            (convertToCurrency(order.order_open_price) / 2) *
            Math.floor(
              convertToCurrency(order.order_open_price) /
                convertToCurrency(ladder.lad_step_size)
            ) *
            ladder.lad_default_buy_sell_quantity;
          sumOfCashNeeded += cashNeeded;
        })
      );
    }

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let stock_own = cumulativeClosedUnits;
    let incrementalExtraCash = convertToCurrency(cumulativeExtraCashGenerated);
    let responseData = [];
    await Promise.all(
      filteredOrders.map(async (order, index) => {
        stock_own = stock_own + order.order_closed_units;
        const currPositionValue =
          stock_own * convertToCurrency(order.order_open_price);
        incrementalExtraCash =
          convertToCurrency(incrementalExtraCash) +
          convertToCurrency(order.order_extra_cash_generated);
        const ladder = await dd_ladders_implementation.findByPk(
          order.order_ladder_id
        );

        const cashNeeded =
          (convertToCurrency(order.order_open_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_open_price) / ladder.lad_step_size
          ) *
          ladder.lad_default_buy_sell_quantity;

        let laddersValue =
          cashNeeded +
          convertToCurrency(incrementalExtraCash) +
          currPositionValue;
        const priceVsValue = {
          trade_number: index + 1,
          stock_name: order.order_stock_name,
          price: convertToCurrency(order.order_open_price),
          ladders_value: laddersValue,
        };
        responseData.push(priceVsValue);
      })
    );
    if (cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        price: convertToCurrency(previousOrderLastExecutionPrice),
        ladders_value:
          sumOfCashNeeded +
          convertToCurrency(cumulativeExtraCashGenerated) +
          convertToCurrency(positionValue),
      });
    }
    return successResponse(
      res,
      200,
      "Price vs Ladders value graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Price vs Ladders value graph data."
      ),
      req.url
    );
  }
};

const getDifferentialSellingPriceVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;
    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );
    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let cumulativeCashGain = 0;
    let stock_own = 0;
    const filteredOrderDetails = orderDetails.map((order, index) => {
      cumulativeCashGain =
        convertToCurrency(order.order_cash_gain) + cumulativeCashGain;
      stock_own = stock_own + order.order_closed_units;
      const filteredOrder = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        cumulative_cash_gain: convertToCurrency(cumulativeCashGain),
        price: convertToCurrency(order.order_open_price),
        stock_own: convertToCurrency(stock_own),
      };
      return filteredOrder;
    });

    filteredOrderDetails.sort((a, b) => {
      if (parseFloat(b.price) !== parseFloat(a.price)) {
        return parseFloat(b.price) - parseFloat(a.price);
      }
      return (
        parseFloat(a.cumulative_cash_gain) - parseFloat(b.cumulative_cash_gain)
      );
    });

    const responseData = filteredOrderDetails.filter((order, index) => {
      if (index == filteredOrderDetails.length - 1) return;
      if (
        order.cumulative_cash_gain >
        filteredOrderDetails[index + 1].cumulative_cash_gain
      )
        return order;
    });

    responseData.map((order, index) => {
      if (index == responseData.length - 1) return;
      const differential_stock_own =
        order.stock_own - responseData[index + 1].stock_own;
      const differential_cash_gain =
        order.cumulative_cash_gain -
        responseData[index + 1].cumulative_cash_gain;
      order.trade_number = index + 1;
      order.differential_selling_price =
        -differential_cash_gain / differential_stock_own;
    });

    responseData.pop();

    return successResponse(
      res,
      200,
      "Differential Selling Price vs Open Order Price graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Differential Selling Price vs Open Order Price value graph data."
      ),
      req.url
    );
  }
};

const getUnsettledClosedBuys = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const cumulativeClosedUnits = orderDetails.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const ladder = await dd_ladders_implementation.findByPk(
      orderDetails[0].order_ladder_id
    );
    const order_size = ladder.lad_default_buy_sell_quantity;

    orderDetails.sort(
      (a, b) => b.order_execution_price - a.order_execution_price
    );

    if (cumulativeClosedUnits > 0) {
      let buyOrder = getClosestBuyOrder(orderDetails, order_size);
      let closestBuyOrderUnits = buyOrder.units;
      let closestBuyOrderIndex = buyOrder.index;

      while (buyOrder) {
        const sellOrder = getPreviousClosestSellOrder(
          orderDetails,
          closestBuyOrderIndex
        );
        let closestSellOrderUnits = sellOrder.units;
        let closestSellOrderIndex = sellOrder.index;
        if (sellOrder) {
          if (closestBuyOrderUnits >= closestSellOrderUnits) {
            if (closestBuyOrderUnits + closestSellOrderUnits == 0) {
              if (closestBuyOrderIndex > closestSellOrderIndex) {
                orderDetails.splice(closestBuyOrderIndex, 1);
                orderDetails.splice(closestSellOrderIndex, 1);
              } else {
                orderDetails.splice(closestSellOrderIndex, 1);
                orderDetails.splice(closestBuyOrderIndex, 1);
              }
              buyOrder = getClosestBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            } else {
              orderDetails[closestBuyOrderIndex].order_closed_units =
                closestBuyOrderUnits + closestSellOrderUnits;
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getClosestBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            }
          } else {
            orderDetails[closestSellOrderIndex].order_closed_units =
              closestSellOrderUnits + closestBuyOrderUnits;
            orderDetails.splice(closestBuyOrderIndex, 1);
            buyOrder = getClosestBuyOrder(orderDetails, order_size);
            closestBuyOrderUnits = buyOrder.units;
            closestBuyOrderIndex = buyOrder.index;
          }
        } else {
          buyOrder = false;
        }
      }
    }

    const responseData = orderDetails.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const net_cash_gain = responseData.reduce(
      (sum, order) => sum + convertToCurrency(order.cash_gain || 0),
      0
    );

    const net_stock_bought = responseData.reduce((sum, order) => {
      if (order.units > 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    const net_stock_sold = responseData.reduce((sum, order) => {
      if (order.units < 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    let total = {};
    total = {
      net_cash_gain: net_cash_gain ? net_cash_gain : 0,
      net_stock_bought: net_stock_bought ? net_stock_bought : 0,
      net_stock_sold: net_stock_sold ? net_stock_sold : 0,
    };
    return successResponse(
      res,
      200,
      "Unsettled (Table) Closest buys data retrieved successfully",
      responseData,
      { total }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Differential Selling Price vs Open Order Price value graph data."
      ),
      req.url
    );
  }
};

const getSettledClosedBuys = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
   const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const cumulativeClosedUnits = orderDetails.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const ladder = await dd_ladders_implementation.findByPk(
      orderDetails[0].order_ladder_id
    );
    const order_size = ladder.lad_default_buy_sell_quantity;

    orderDetails.sort(
      (a, b) => b.order_execution_price - a.order_execution_price
    );

    let settledClosedBuysData = [];

    if (cumulativeClosedUnits > 0) {
      let buyOrder = getClosestBuyOrder(orderDetails, order_size);
      let closestBuyOrderUnits = buyOrder.units;
      let closestBuyOrderIndex = buyOrder.index;

      while (buyOrder) {
        const sellOrder = getPreviousClosestSellOrder(
          orderDetails,
          closestBuyOrderIndex
        );
        let closestSellOrderUnits = sellOrder.units;
        let closestSellOrderIndex = sellOrder.index;
        if (sellOrder) {
          if (closestBuyOrderUnits >= closestSellOrderUnits) {
            if (closestBuyOrderUnits + closestSellOrderUnits == 0) {
              settledClosedBuysData.push(orderDetails[closestBuyOrderIndex]);
              settledClosedBuysData.push(orderDetails[closestSellOrderIndex]);
              if (closestBuyOrderIndex > closestSellOrderIndex) {
                orderDetails.splice(closestBuyOrderIndex, 1);
                orderDetails.splice(closestSellOrderIndex, 1);
              } else {
                orderDetails.splice(closestSellOrderIndex, 1);
                orderDetails.splice(closestBuyOrderIndex, 1);
              }
              buyOrder = getClosestBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            } else {
              orderDetails[closestBuyOrderIndex].order_closed_units =
                closestBuyOrderUnits + closestSellOrderUnits;
              settledClosedBuysData.push(orderDetails[closestSellOrderIndex]);
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getClosestBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            }
          } else {
            orderDetails[closestSellOrderIndex].order_closed_units =
              closestSellOrderUnits + closestBuyOrderUnits;
            settledClosedBuysData.push(orderDetails[closestBuyOrderIndex]);
            orderDetails.splice(closestBuyOrderIndex, 1);
            buyOrder = getClosestBuyOrder(orderDetails, order_size);
            closestBuyOrderUnits = buyOrder.units;
            closestBuyOrderIndex = buyOrder.index;
          }
        } else {
          buyOrder = false;
        }
      }
    }

    const responseData = settledClosedBuysData.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const net_cash_gain = responseData.reduce(
      (sum, order) => sum + convertToCurrency(order.cash_gain || 0),
      0
    );

    const net_stock_bought = responseData.reduce((sum, order) => {
      if (order.units > 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    const net_stock_sold = responseData.reduce((sum, order) => {
      if (order.units < 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    let total = {};
    total = {
      net_cash_gain: net_cash_gain ? net_cash_gain : 0,
      net_stock_bought: net_stock_bought ? net_stock_bought : 0,
      net_stock_sold: net_stock_sold ? net_stock_sold : 0,
    };

    return successResponse(
      res,
      200,
      "Settled (Table) Closest buys data retrieved successfully",
      responseData,
      { total }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while settled Closed Buys graph data."
      ),
      req.url
    );
  }
};

const getUnsettledRecentBuys = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const cumulativeClosedUnits = orderDetails.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const ladder = await dd_ladders_implementation.findByPk(
      orderDetails[0].order_ladder_id
    );

    const order_size = ladder.lad_default_buy_sell_quantity;

    orderDetails.sort((a, b) => {
      return b.order_execution_price - a.order_execution_price;
    });

    orderDetails.sort((a, b) => {
      return b.createdAt - a.createdAt;
    });

    if (cumulativeClosedUnits > 0) {
      let buyOrder = getRecentBuyOrder(orderDetails, order_size);
      let closestBuyOrderUnits = buyOrder.units;
      let closestBuyOrderIndex = buyOrder.index;

      while (buyOrder) {
        const sellOrder = getClosestSellOrderAccordingToTime(
          orderDetails,
          closestBuyOrderIndex
        );
        let closestSellOrderUnits = sellOrder?.units;
        let closestSellOrderIndex = sellOrder?.index;
        if (sellOrder) {
          if (closestBuyOrderUnits >= closestSellOrderUnits) {
            if (closestBuyOrderUnits + closestSellOrderUnits == 0) {
              if (closestBuyOrderIndex > closestSellOrderIndex) {
                orderDetails.splice(closestBuyOrderIndex, 1);
                orderDetails.splice(closestSellOrderIndex, 1);
              } else {
                orderDetails.splice(closestSellOrderIndex, 1);
                orderDetails.splice(closestBuyOrderIndex, 1);
              }
              buyOrder = getRecentBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            } else {
              orderDetails[closestBuyOrderIndex].order_closed_units =
                closestBuyOrderUnits + closestSellOrderUnits;
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getRecentBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            }
          } else {
            orderDetails[closestSellOrderIndex].order_closed_units =
              closestSellOrderUnits + closestBuyOrderUnits;
            orderDetails.splice(closestBuyOrderIndex, 1);
            buyOrder = getRecentBuyOrder(orderDetails, order_size);
            closestBuyOrderUnits = buyOrder.units;
            closestBuyOrderIndex = buyOrder.index;
          }
        } else {
          buyOrder = false;
        }
      }
    }

    const responseData = orderDetails.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const net_cash_gain = responseData.reduce(
      (sum, order) => sum + convertToCurrency(order.cash_gain || 0),
      0
    );

    const net_stock_bought = responseData.reduce((sum, order) => {
      if (order.units > 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    const net_stock_sold = responseData.reduce((sum, order) => {
      if (order.units < 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    let total = {};
    total = {
      net_cash_gain: net_cash_gain ? net_cash_gain : 0,
      net_stock_bought: net_stock_bought ? net_stock_bought : 0,
      net_stock_sold: net_stock_sold ? net_stock_sold : 0,
    };

    return successResponse(
      res,
      200,
      "Unsettled (Table) Recent buys data retrieved successfully",
      responseData,
      { total }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Unsettled Recent Buys data."
      ),
      req.url
    );
  }
};
const getSettledRecentBuys = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const cumulativeClosedUnits = orderDetails.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const ladder = await dd_ladders_implementation.findByPk(
      orderDetails[0].order_ladder_id
    );

    const order_size = ladder.lad_default_buy_sell_quantity;

    orderDetails.sort((a, b) => {
      return b.order_execution_price - a.order_execution_price;
    });

    orderDetails.sort((a, b) => {
      return b.createdAt - a.createdAt;
    });

    let settledClosedBuysData = [];

    if (cumulativeClosedUnits > 0) {
      let buyOrder = getRecentBuyOrder(orderDetails, order_size);
      let closestBuyOrderUnits = buyOrder.units;
      let closestBuyOrderIndex = buyOrder.index;

      while (buyOrder) {
        const sellOrder = getClosestSellOrderAccordingToTime(
          orderDetails,
          closestBuyOrderIndex
        );
        let closestSellOrderUnits = sellOrder?.units;
        let closestSellOrderIndex = sellOrder?.index;
        if (sellOrder) {
          if (closestBuyOrderUnits >= closestSellOrderUnits) {
            if (closestBuyOrderUnits + closestSellOrderUnits == 0) {
              settledClosedBuysData.push(orderDetails[closestBuyOrderIndex]);
              settledClosedBuysData.push(orderDetails[closestSellOrderIndex]);
              if (closestBuyOrderIndex > closestSellOrderIndex) {
                orderDetails.splice(closestBuyOrderIndex, 1);
                orderDetails.splice(closestSellOrderIndex, 1);
              } else {
                orderDetails.splice(closestSellOrderIndex, 1);
                orderDetails.splice(closestBuyOrderIndex, 1);
              }
              buyOrder = getRecentBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            } else {
              orderDetails[closestBuyOrderIndex].order_closed_units =
                closestBuyOrderUnits + closestSellOrderUnits;
              settledClosedBuysData.push(orderDetails[closestSellOrderIndex]);
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getRecentBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            }
          } else {
            orderDetails[closestSellOrderIndex].order_closed_units =
              closestSellOrderUnits + closestBuyOrderUnits;
            settledClosedBuysData.push(orderDetails[closestBuyOrderIndex]);
            orderDetails.splice(closestBuyOrderIndex, 1);
            buyOrder = getRecentBuyOrder(orderDetails, order_size);
            closestBuyOrderUnits = buyOrder.units;
            closestBuyOrderIndex = buyOrder.index;
          }
        } else {
          buyOrder = false;
        }
      }
    }

    const responseData = settledClosedBuysData.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const net_cash_gain = responseData.reduce(
      (sum, order) => sum + convertToCurrency(order.cash_gain || 0),
      0
    );

    const net_stock_bought = responseData.reduce((sum, order) => {
      if (order.units > 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    const net_stock_sold = responseData.reduce((sum, order) => {
      if (order.units < 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    let total = {};
    total = {
      net_cash_gain: net_cash_gain ? net_cash_gain : 0,
      net_stock_bought: net_stock_bought ? net_stock_bought : 0,
      net_stock_sold: net_stock_sold ? net_stock_sold : 0,
    };

    return successResponse(
      res,
      200,
      "Settled (Table) Recent buys data retrieved successfully",
      {
        description: "Data fetched successfully",
        suggestion: "No further action required",
      },
      { data: responseData, total: total }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while settled Recent Buys data."
      ),
      req.url
    );
  }
};
const getAllTrade = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    orderDetails.sort(
      (a, b) => b.order_execution_price - a.order_execution_price
    );
    orderDetails.sort((a, b) => b.createdAt - a.createdAt);

    const responseData = orderDetails.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const net_cash_gain = responseData.reduce(
      (sum, order) => sum + convertToCurrency(order.cash_gain || 0),
      0
    );

    const net_stock_bought = responseData.reduce((sum, order) => {
      if (order.units > 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    const net_stock_sold = responseData.reduce((sum, order) => {
      if (order.units < 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    let total = {};
    total = {
      net_cash_gain: net_cash_gain ? net_cash_gain : 0,
      net_stock_bought: net_stock_bought ? net_stock_bought : 0,
      net_stock_sold: net_stock_sold ? net_stock_sold : 0,
    };

    return successResponse(
      res,
      200,
      "All Trade (Table) data retrieved successfully",
      responseData,
      { total }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while all trade Recent Buys data."
      ),
      req.url
    );
  }
};

const getAlphaVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    let orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let stock_own = 0;
    let cumulative_cash_gain = 0;
    orderDetails = orderDetails.map((order, index) => {
      stock_own += order.order_closed_units;
      cumulative_cash_gain += convertToCurrency(order.order_cash_gain);
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_open_price),
        stock_own: stock_own,
        cumulative_cash_gain: cumulative_cash_gain,
        profit:
          convertToCurrency(order.order_open_price) * stock_own +
          cumulative_cash_gain,
      };
    });

    orderDetails.sort((a, b) => b.profit - a.profit);

    const filteredOrder = orderDetails.filter((order, index) => {
      if (index == orderDetails.length - 1) return true;
      return orderDetails[index + 1].price < order.price;
    });

    filteredOrder.sort((a, b) => b.profit - a.profit);

    let priceVsAlpha = {};
    let alpha5space = 0;
    let alpha10space = 0;
    if (filteredOrder.length >= 5) {
      priceVsAlpha = filteredOrder
        .map((order, index) => {
          return getAlpha5AndAlpha10Value(
            index >= 4 && alpha5space++,
            index >= 9 && alpha10space++,
            filteredOrder,
            order,
            index
          );
        })
        .filter((order, index) => {
          if (index >= 4) return true;
          else return false;
        });
    } else {
      return successResponse(res, 200, "Insufficient data to plot the graph.");
    }

    const responseData = priceVsAlpha.map((order, index) => {
      order.trade_number = index + 1;
      return order;
    });

    return successResponse(
      res,
      200,
      "Alpha vs Price graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Alpha vs Price graph data."
      ),
      req.url
    );
  }
};
const getAlphaGainVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
     const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    let orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let stock_own = 0;
    let cumulative_cash_gain = 0;
    orderDetails = orderDetails.map((order, index) => {
      stock_own += order.order_closed_units;
      cumulative_cash_gain += convertToCurrency(order.order_cash_gain);
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_open_price),
        stock_own: stock_own,
        cumulative_cash_gain: cumulative_cash_gain,
        profit:
          convertToCurrency(order.order_open_price) * stock_own +
          cumulative_cash_gain,
      };
    });

    orderDetails.sort((a, b) => b.profit - a.profit);

    const filteredOrder = orderDetails.filter((order, index) => {
      if (index == orderDetails.length - 1) return true;
      return orderDetails[index + 1].price < order.price;
    });

    filteredOrder.sort((a, b) => b.profit - a.profit);

    let alphaGainVsPrice = {};
    let alpha5space = 0;
    let alpha10space = 0;
    if (filteredOrder.length >= 5) {
      alphaGainVsPrice = filteredOrder
        .map((order, index) => {
          if (index >= 4) {
            const previousOrder = filteredOrder[alpha5space++];
            const alpha5Value =
              (order.profit - previousOrder.profit) /
              (order.price - previousOrder.price);
            const alpha5GainValue = alpha5Value - order.stock_own;

            const responseOrder = {
              price: order.price,
              stock_own: order.stock_own,
              alpha_5_gain: alpha5GainValue,
              alpha_10_gain: null,
            };

            if (index >= 9) {
              const previousOrder = filteredOrder[alpha10space++];
              const alpha10Value =
                (order.profit - previousOrder.profit) /
                (order.price - previousOrder.price);
              responseOrder.alpha_10_gain = alpha10Value - order.stock_own;
            }

            return responseOrder;
          } else {
            return null;
          }
        })
        .filter((order, index) => {
          if (index >= 4) return true;
          else return false;
        });
    } else {
      return successResponse(res, 200, "Insufficient Data to plot the graph");
    }

    const responseData = alphaGainVsPrice.map((order, index) => {
      order.trade_number = index + 1;
      return order;
    });

    return successResponse(
      res,
      200,
      "Alpha Gain vs Price graph data retrieved successfully",
      responseData
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Alpha Gain vs Price graph data."
      ),
      req.url
    );
  }
};

const fetchUserVisitedTicker = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const tradingMode = req.body.trading_mode;
    const activeStocksOnly = req.body.active_stocks_only;
    console.log("here is the tradingMode ", tradingMode, activeStocksOnly);
    let sSList;
    if (activeStocksOnly) {
      sSList = await dd_ladders_implementation.findAll({
        attributes: ["lad_ticker"],
        where: {
          lad_trading_mode: tradingMode,
          lad_user_id: userId,
          lad_initial_buy_executed: 1,
          isDeleteLadImp: false,
        },
        raw: true,
      });
    } else {
      sSList = await dd_ladders_implementation.findAll({
        attributes: ["lad_ticker"],
        where: {
          lad_trading_mode: tradingMode,
          lad_user_id: userId,
          lad_initial_buy_executed: 1,
        },
        raw: true,
      });
    }
    const visitedTickers = [...new Set(sSList.map((ss) => ss.lad_ticker))];
    console.log("visitedTickers", visitedTickers);
    if (sSList.length <= 0) {
      return successResponse(res, 200, "No Visited Stocks Found", {
        data: visitedTickers,
      });
    }
    return successResponse(
      res,
      200,
      "Visited stocks retrieved successfully",
      visitedTickers
    );
  } catch (error) {
    console.log("error_______", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching user visited data."
      ),
      req.url
    );
  }
};

const downloadProfitVsPriceCsv = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );
    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );
    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let cumulative_cash_gain = 0;
    let cumulative_units = 0;

    const responseData = filteredOrders.map((order, index) => {
      const orderCashGain = convertToCurrency(order.order_cash_gain);

      console.log("here is the order cash gain for download ", orderCashGain);
      const orderUnits = order.order_closed_units;
      console.log("here is the order units for download ", orderUnits);
      const price = convertToCurrency(order.order_open_price);
      console.log("here is the price for download ", price);

      cumulative_cash_gain += parseFloat(orderCashGain);
      cumulative_units += orderUnits;
      console.log(
        "here is the price for cumulative_cash_gain ",
        cumulative_cash_gain
      );
      console.log("here is the price for cumulative_units ", cumulative_units);
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: price,
        execution_price: convertToCurrency(order.order_execution_price),
        Units: orderUnits,
        type: order.order_type,
        "cash gain": orderCashGain,
        cumulative_cash_gain: cumulative_cash_gain,
        cumulative_units: cumulative_units,
        profit: cumulative_cash_gain + price * cumulative_units,
      };
    });

    if (cumulativeCashGain > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        Units: cumulativeClosedUnits,
        type: "Cumulative",
        "cash gain": cumulativeCashGain,
      });
    }
    const finalResult = responseData;
    const csv_name = "Profit Vs Price";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "The profit vs price CSV file has been generated and sent to your email.",
      {
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while profit vs price CSV file graph data."
      ),
      req.url
    );
  }
};


const downloadNoOfStockVsPriceCsv = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );
    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );
    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let cumulative_cash_gain = 0;
    let cumulative_units = 0;

    const responseData = filteredOrders.map((order, index) => {
      const orderCashGain = convertToCurrency(order.order_cash_gain);

      console.log("here is the order cash gain for download ", orderCashGain);
      const orderUnits = order.order_closed_units;
      console.log("here is the order units for download ", orderUnits);
      const price = convertToCurrency(order.order_open_price);
      console.log("here is the price for download ", price);

      cumulative_cash_gain += parseFloat(orderCashGain);
      cumulative_units += orderUnits;
      console.log(
        "here is the price for cumulative_cash_gain ",
        cumulative_cash_gain
      );
      console.log("here is the price for cumulative_units ", cumulative_units);
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: price,
        execution_price: convertToCurrency(order.order_execution_price),
        Units: orderUnits,
        type: order.order_type,
        "cash gain": orderCashGain,
        cumulative_cash_gain: cumulative_cash_gain,
        cumulative_units: cumulative_units,
        profit: cumulative_cash_gain + price * cumulative_units,
      };
    });

    if (cumulativeCashGain > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        Units: cumulativeClosedUnits,
        type: "Cumulative",
        "cash gain": cumulativeCashGain,
      });
    }
    const finalResult = responseData;
    const csv_name = "No. of Stock Vs Price";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(res, 200, "The No. of stock vs price CSV file has been generated and sent to your email.", {
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
    });
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while profit vs price CSV file graph data."
      ),
      req.url
    );
  }
};

const downloadExtraCashVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
   const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeExtraCashGenerated = previousOrders.reduce(
      (sum, order) =>
        sum + convertToCurrency(order.order_extra_cash_generated || 0),
      0
    );

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let incrementalExtraCash = convertToCurrency(cumulativeExtraCashGenerated);
    const responseData = filteredOrders.map((order, index) => {
      incrementalExtraCash =
        convertToCurrency(incrementalExtraCash) +
        convertToCurrency(order.order_extra_cash_generated);
      const updatedExtraCashGenerated = {
        trade_number: index,
        stock_name: order.order_stock_name,
        "extra cash": convertToCurrency(incrementalExtraCash),
        price: convertToCurrency(order.order_open_price),
        execution_price: convertToCurrency(order.order_execution_price),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      };
      return updatedExtraCashGenerated;
    });
    const finalResult = responseData;
    const csv_name = "Extra Cash Vs Price";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "The extra cash vs price CSV file has been generated and sent to your email.",
      {
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Alpha vs Price graph data."
      ),
      req.url
    );
  }
};

const downloadAverageCostVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );

    const averageCost =
      cumulativeCashGain === 0 || cumulativeClosedUnits === 0
        ? 0
        : convertToCurrency(cumulativeCashGain / cumulativeClosedUnits);
    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_open_price
        : 0;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let incrementalAverageCost = convertToCurrency(averageCost);
    let incrementalCahGain = convertToCurrency(cumulativeCashGain);
    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      incrementalCahGain =
        convertToCurrency(order.order_cash_gain) + incrementalCahGain;
      stock_own = stock_own + order.order_closed_units;
      incrementalAverageCost = -(incrementalCahGain / stock_own);
      const averageCostVsPrice = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "average cost": convertToCurrency(incrementalAverageCost),
        price: convertToCurrency(order.order_open_price),
        number_of_stocks: convertToCurrency(stock_own),
      };
      return averageCostVsPrice;
    });

    if (cumulativeCashGain > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        "average cost": convertToCurrency(averageCost),
        price: convertToCurrency(previousOrderLastExecutionPrice),
        number_of_stocks: convertToCurrency(cumulativeClosedUnits),
      });
    }
    const finalResult = responseData;
    const csv_name = "Average Cost Vs Price";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "The average cost vs price CSV file has been generated and sent to your email.",
      {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      }
    );
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while average cost vs price CSV file data."
      ),
      req.url
    );
  }
};
const downloadAverageCostVsNumberOfStocks = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
   const tradingMode= req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );

    const averageCost =
      cumulativeCashGain === 0 || cumulativeClosedUnits === 0
        ? 0
        : convertToCurrency(cumulativeCashGain / cumulativeClosedUnits);

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let incrementalAverageCost = convertToCurrency(averageCost);
    let incrementalCahGain = convertToCurrency(cumulativeCashGain);
    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      incrementalCahGain =
        convertToCurrency(order.order_cash_gain) + incrementalCahGain;
      stock_own = stock_own + order.order_closed_units;
      incrementalAverageCost = -(incrementalCahGain / stock_own);
      const averageCostVsPrice = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "average cost": convertToCurrency(incrementalAverageCost),
        number_of_stocks: convertToCurrency(stock_own),
      };
      return averageCostVsPrice;
    });

    if (cumulativeCashGain > 0 || cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        "average cost": convertToCurrency(averageCost),
        number_of_stocks: convertToCurrency(cumulativeClosedUnits),
      });
    }
    const finalResult = responseData;
    const csv_name = "Average Cost Vs Number of Stocks";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "The average cost vs number of stocks CSV file has been generated and sent to your email.",
      {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred whileaverage cost vs number of stocks graph data."
      ),
      req.url
    );
  }
};
const downloadPriceVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;
     const tradingMode = req.current_trading_mode;
    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_open_price
        : 0;
    const positionValue =
      cumulativeClosedUnits * previousOrderLastExecutionPrice;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      const currPositionValue =
        stock_own * convertToCurrency(order.order_open_price);
      const priceVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_open_price),
        value: convertToCurrency(currPositionValue),
      };
      return priceVsValue;
    });

    if (cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        price: convertToCurrency(previousOrderLastExecutionPrice),
        value: convertToCurrency(positionValue),
      });
    }
    const finalResult = responseData;
    const csv_name = "Price Vs Value";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "The price vs value of stocks CSV file has been generated and sent to your email.",
      {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while price vs value of stocks graph data."
      ),
      req.url
    );
  }
};

const downloadNumberOfStocksVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const { stock_name, startDate, endDate } = req.body;
    const tradingMode = req.current_trading_mode;
    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }
    const start = new Date(startDate);
    const end = new Date(endDate);
    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");
    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );
    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );
    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_open_price
        : 0;
    const positionValue =
      cumulativeClosedUnits * previousOrderLastExecutionPrice;
    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );
    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }
    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      const currPositionValue =
        stock_own * convertToCurrency(order.order_open_price);
      const numberOfStocksVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        number_of_stocks: convertToCurrency(order.order_closed_units),
        value: convertToCurrency(currPositionValue),
      };
      return numberOfStocksVsValue;
    });
    if (cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        number_of_stocks: convertToCurrency(cumulativeClosedUnits),
        value: convertToCurrency(positionValue),
      });
    }
    const finalResult = responseData;
    const csv_name = "Price Vs Value";
    await customCsvFunction(finalResult, user_id, csv_name, res);
    return successResponse(
      res,
      200,
      "The Number of stocks vs stock value CSV file has been generated and sent to your email.",
      {
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Number of stocks vs stock value graph data."
      ),
      req.url
    );
  }
};

const downloadPriceVsLaddersValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const { stock_name, startDate, endDate } = req.body;
    const tradingMode = req.current_trading_mode;
    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }
    const start = new Date(startDate);
    const end = new Date(endDate);
    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");
    const previousOrders = await getPreviousOrderByStartDate(
      start,
      stock_name,
      user_id,
      tradingMode
    );
    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );
    const cumulativeExtraCashGenerated = previousOrders.reduce(
      (sum, order) =>
        sum + convertToCurrency(order.order_extra_cash_generated || 0),
      0
    );
    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_open_price
        : 0;
    const positionValue =
      cumulativeClosedUnits * previousOrderLastExecutionPrice;
    let sumOfCashNeeded = 0;
    await Promise.all(
      previousOrders.map(async (order, index) => {
        const ladder = await dd_ladders_implementation.findByPk(
          order.order_ladder_id
        );
        const cashNeeded =
          (convertToCurrency(order.order_open_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_open_price) /
              convertToCurrency(ladder.lad_step_size)
          ) *
          ladder.lad_default_buy_sell_quantity;
        sumOfCashNeeded += sumOfCashNeeded + cashNeeded;
      })
    );
    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );
    if (!filteredOrders || filteredOrders.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }
    let stock_own = cumulativeClosedUnits;
    let incrementalExtraCash = convertToCurrency(cumulativeExtraCashGenerated);
    let responseData = [];
    await Promise.all(
      filteredOrders.map(async (order, index) => {
        stock_own = stock_own + order.order_closed_units;
        const currPositionValue =
          stock_own * convertToCurrency(order.order_open_price);
        incrementalExtraCash =
          convertToCurrency(incrementalExtraCash) +
          convertToCurrency(order.order_extra_cash_generated);
        const ladder = await dd_ladders_implementation.findByPk(
          order.order_ladder_id
        );
        const cashNeeded =
          (convertToCurrency(order.order_open_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_open_price) / ladder.lad_step_size
          ) *
          ladder.lad_default_buy_sell_quantity;
        let laddersValue =
          cashNeeded +
          convertToCurrency(incrementalExtraCash) +
          currPositionValue;
        const priceVsValue = {
          trade_number: index + 1,
          stock_name: order.order_stock_name,
          price: convertToCurrency(order.order_open_price),
          ladders_value: laddersValue,
        };
        responseData.push(priceVsValue);
      })
    );
    if (cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        price: convertToCurrency(previousOrderLastExecutionPrice),
        ladders_value:
          sumOfCashNeeded +
          convertToCurrency(cumulativeExtraCashGenerated) +
          convertToCurrency(positionValue),
      });
    }
    const finalResult = responseData;
    const csv_name = "Price Vs LaddersValue";
    await customCsvFunction(finalResult, user_id, csv_name, res);
    return successResponse(
      res,
      200,
      "The price vs ladders value of stocks CSV file has been generated and sent to your email.",
      {
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while  price vs ladders value of stocks data."
      ),
      req.url
    );
  }
};

const downloadDifferentialSellingPriceVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;
    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );
    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let cumulativeCashGain = 0;
    let stock_own = 0;
    const filteredOrderDetails = orderDetails.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      cumulativeCashGain =
        convertToCurrency(order.order_cash_gain) + cumulativeCashGain;
      const filteredOrder = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        cumulative_cash_gain: convertToCurrency(cumulativeCashGain),
        price: convertToCurrency(order.order_open_price),
        stock_own: convertToCurrency(stock_own),
      };
      return filteredOrder;
    });

    filteredOrderDetails.sort((a, b) => {
      if (parseFloat(b.price) !== parseFloat(a.price)) {
        return parseFloat(b.price) - parseFloat(a.price);
      }
      return (
        parseFloat(a.cumulative_cash_gain) - parseFloat(b.cumulative_cash_gain)
      );
    });

    const responseData = filteredOrderDetails.filter((order, index) => {
      if (index == filteredOrderDetails.length - 1) return;
      if (
        order.cumulative_cash_gain >
        filteredOrderDetails[index + 1].cumulative_cash_gain
      )
        return order;
    });

    responseData.map((order, index) => {
      if (index == responseData.length - 1) return;
      const differential_stock_own =
        order.stock_own - responseData[index + 1].stock_own;
      const differential_cash_gain =
        order.cumulative_cash_gain -
        responseData[index + 1].cumulative_cash_gain;
      order.trade_number = index + 1;
      order.differential_selling_price =
        -differential_cash_gain / differential_stock_own;
    });

    responseData.pop();

    const finalResult = responseData;
    const csv_name = "DifferentialSellingPrice Vs OpenOrderPrice";
    await customCsvFunction(finalResult, user_id, csv_name, res);
    return successResponse(
      res,
      200,
      "The differential selling price vs open order price CSV file has been generated and sent to your email.",
      {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while  selling price vs open order price graph data."
      ),
      req.url
    );
  }
};
const downloadUnsettledClosedBuys = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const cumulativeClosedUnits = orderDetails.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const ladder = await dd_ladders_implementation.findByPk(
      orderDetails[0].order_ladder_id
    );
    const order_size = ladder.lad_default_buy_sell_quantity;

    orderDetails.sort((a, b) => {
      const priceA = a.order_execution_price;
      const priceB = b.order_execution_price;
      return priceB - priceA;
    });

    if (cumulativeClosedUnits > 0) {
      let buyOrder = getClosestBuyOrder(orderDetails, order_size);
      let closestBuyOrderUnits = buyOrder.units;
      let closestBuyOrderIndex = buyOrder.index;

      while (buyOrder) {
        const sellOrder = getPreviousClosestSellOrder(
          orderDetails,
          closestBuyOrderIndex
        );
        let closestSellOrderUnits = sellOrder.units;
        let closestSellOrderIndex = sellOrder.index;
        if (sellOrder) {
          if (closestBuyOrderUnits >= closestSellOrderUnits) {
            if (closestBuyOrderUnits + closestSellOrderUnits == 0) {
              orderDetails.splice(closestBuyOrderIndex, 1);
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getClosestBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            } else {
              orderDetails[closestBuyOrderIndex].order_closed_units =
                closestBuyOrderUnits + closestSellOrderUnits;
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getClosestBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            }
          } else {
            orderDetails[closestSellOrderIndex].order_closed_units =
              closestSellOrderUnits + closestBuyOrderUnits;
            orderDetails.splice(closestBuyOrderIndex, 1);
            buyOrder = getClosestBuyOrder(orderDetails, order_size);
            closestBuyOrderUnits = buyOrder.units;
            closestBuyOrderIndex = buyOrder.index;
          }
        } else {
          buyOrder = false;
        }
      }
    }

    const responseData = orderDetails.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const finalResult = responseData;
    const csv_name = "Unsettled (Table) Closest buys";
    await customCsvFunction(finalResult, user_id, csv_name, res);
    return successResponse(
      res,
      200,
      "Unsettled (Table) Closest buys data retrieved successfully",
      {
        success: {
          description: "Data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Unsettled (Table) Closest buys data."
      ),
      req.url
    );
  }
};

const downloadSettledClosedBuys = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id ,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const cumulativeClosedUnits = orderDetails.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const ladder = await dd_ladders_implementation.findByPk(
      orderDetails[0].order_ladder_id
    );
    const order_size = ladder.lad_default_buy_sell_quantity;

    orderDetails.sort((a, b) => {
      const priceA = a.order_execution_price;
      const priceB = b.order_execution_price;
      return priceB - priceA;
    });

    let settledClosedBuysData = [];

    if (cumulativeClosedUnits > 0) {
      let buyOrder = getClosestBuyOrder(orderDetails, order_size);
      let closestBuyOrderUnits = buyOrder.units;
      let closestBuyOrderIndex = buyOrder.index;

      while (buyOrder) {
        const sellOrder = getPreviousClosestSellOrder(
          orderDetails,
          closestBuyOrderIndex
        );
        let closestSellOrderUnits = sellOrder.units;
        let closestSellOrderIndex = sellOrder.index;
        if (sellOrder) {
          if (closestBuyOrderUnits >= closestSellOrderUnits) {
            if (closestBuyOrderUnits + closestSellOrderUnits == 0) {
              settledClosedBuysData.push(orderDetails[closestBuyOrderIndex]);
              settledClosedBuysData.push(orderDetails[closestSellOrderIndex]);
              orderDetails.splice(closestBuyOrderIndex, 1);
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getClosestBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            } else {
              orderDetails[closestBuyOrderIndex].order_closed_units =
                closestBuyOrderUnits + closestSellOrderUnits;
              settledClosedBuysData.push(orderDetails[closestSellOrderIndex]);
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getClosestBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            }
          } else {
            orderDetails[closestSellOrderIndex].order_closed_units =
              closestSellOrderUnits + closestBuyOrderUnits;
            settledClosedBuysData.push(orderDetails[closestBuyOrderIndex]);
            orderDetails.splice(closestBuyOrderIndex, 1);
            buyOrder = getClosestBuyOrder(orderDetails, order_size);
            closestBuyOrderUnits = buyOrder.units;
            closestBuyOrderIndex = buyOrder.index;
          }
        } else {
          buyOrder = false;
        }
      }
    }

    const responseData = settledClosedBuysData.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        timestamp: date,
      };
    });

    const finalResult = responseData;
    const csv_name = "Settled (Table) Closest buys";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "Settled (Table) Closest buys data retrieved successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Settled (Table) Closest buys data."
      ),
      req.url
    );
  }
};
const downloadUnsettledRecentBuys = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const cumulativeClosedUnits = orderDetails.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const ladder = await dd_ladders_implementation.findByPk(
      orderDetails[0].order_ladder_id
    );

    const order_size = ladder.lad_default_buy_sell_quantity;

    orderDetails.sort((a, b) => {
      const priceA = a.order_execution_price;
      const priceB = b.order_execution_price;
      return priceB - priceA;
    });

    if (cumulativeClosedUnits > 0) {
      let buyOrder = getRecentBuyOrder(orderDetails, order_size);
      let closestBuyOrderUnits = buyOrder.units;
      let closestBuyOrderIndex = buyOrder.index;

      while (buyOrder) {
        const sellOrder = getClosestSellOrderAccordingToTime(
          orderDetails,
          closestBuyOrderIndex
        );
        let closestSellOrderUnits = sellOrder.units;
        let closestSellOrderIndex = sellOrder.index;
        if (sellOrder) {
          if (closestBuyOrderUnits >= closestSellOrderUnits) {
            if (closestBuyOrderUnits + closestSellOrderUnits == 0) {
              orderDetails.splice(closestBuyOrderIndex, 1);
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getRecentBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            } else {
              orderDetails[closestBuyOrderIndex].order_closed_units =
                closestBuyOrderUnits + closestSellOrderUnits;
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getRecentBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            }
          } else {
            orderDetails[closestSellOrderIndex].order_closed_units =
              closestSellOrderUnits + closestBuyOrderUnits;
            orderDetails.splice(closestBuyOrderIndex, 1);
            buyOrder = getRecentBuyOrder(orderDetails, order_size);
            closestBuyOrderUnits = buyOrder.units;
            closestBuyOrderIndex = buyOrder.index;
          }
        } else {
          buyOrder = false;
        }
      }
    }

    const responseData = orderDetails.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const net_cash_gain = responseData.reduce(
      (sum, order) => sum + convertToCurrency(order.cash_gain || 0),
      0
    );

    const net_stock_bought = responseData.reduce((sum, order) => {
      if (order.units > 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    const net_stock_sold = responseData.reduce((sum, order) => {
      if (order.units < 0) return sum + convertToCurrency(order.units || 0);
      else return sum + 0;
    }, 0);

    if (net_stock_bought > 0) {
      responseData.push({
        net_cash_gain: net_cash_gain,
        net_stock_bought: net_stock_bought,
        net_stock_sold: net_stock_sold,
      });
    }

    const finalResult = responseData;
    const csv_name = "Unsettled (Table) Recent buys";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "Unsettled (Table) Recent buys data retrieved successfully",
      {
        success: {
          description: "Data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Unsettled (Table) Recent buys data."
      ),
      req.url
    );
  }
};
const downloadSettledRecentBuys = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
     const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    const cumulativeClosedUnits = orderDetails.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const ladder = await dd_ladders_implementation.findByPk(
      orderDetails[0].order_ladder_id
    );

    const order_size = ladder.lad_default_buy_sell_quantity;

    orderDetails.sort((a, b) => {
      const priceA = a.order_execution_price;
      const priceB = b.order_execution_price;
      return priceB - priceA;
    });

    let settledClosedBuysData = [];

    if (cumulativeClosedUnits > 0) {
      let buyOrder = getRecentBuyOrder(orderDetails, order_size);
      let closestBuyOrderUnits = buyOrder.units;
      let closestBuyOrderIndex = buyOrder.index;

      while (buyOrder) {
        const sellOrder = getClosestSellOrderAccordingToTime(
          orderDetails,
          closestBuyOrderIndex
        );
        let closestSellOrderUnits = sellOrder.units;
        let closestSellOrderIndex = sellOrder.index;
        if (sellOrder) {
          if (closestBuyOrderUnits >= closestSellOrderUnits) {
            if (closestBuyOrderUnits + closestSellOrderUnits == 0) {
              settledClosedBuysData.push(orderDetails[closestBuyOrderIndex]);
              settledClosedBuysData.push(orderDetails[closestSellOrderIndex]);
              orderDetails.splice(closestBuyOrderIndex, 1);
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getRecentBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            } else {
              orderDetails[closestBuyOrderIndex].order_closed_units =
                closestBuyOrderUnits + closestSellOrderUnits;
              settledClosedBuysData.push(orderDetails[closestSellOrderIndex]);
              orderDetails.splice(closestSellOrderIndex, 1);
              buyOrder = getRecentBuyOrder(orderDetails, order_size);
              closestBuyOrderUnits = buyOrder.units;
              closestBuyOrderIndex = buyOrder.index;
            }
          } else {
            orderDetails[closestSellOrderIndex].order_closed_units =
              closestSellOrderUnits + closestBuyOrderUnits;
            settledClosedBuysData.push(orderDetails[closestBuyOrderIndex]);
            orderDetails.splice(closestBuyOrderIndex, 1);
            buyOrder = getRecentBuyOrder(orderDetails, order_size);
            closestBuyOrderUnits = buyOrder.units;
            closestBuyOrderIndex = buyOrder.index;
          }
        } else {
          buyOrder = false;
        }
      }
    }

    const responseData = settledClosedBuysData.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const finalResult = responseData;
    const csv_name = "Settled (Table) Recent buys";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "Settled (Table) Recent buys data retrieved successfully",
      {
        success: {
          description: "Data fetched successfully",
          suggestion: "No further action required",
        },
        data: visitedTickers,
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Alpha vs Price graph data."
      ),
      req.url
    );
  }
};
const downloadAllTrade = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    orderDetails.sort((a, b) => {
      const priceA = a.order_execution_price;
      const priceB = b.order_execution_price;
      return b.order_execution_price - a.order_execution_price;
    });

    orderDetails.sort((a, b) => {
      return b.createdAt - a.createdAt;
    });

    const responseData = orderDetails.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        units: order.order_closed_units,
        cash_gain:
          -convertToCurrency(order.order_execution_price) *
          order.order_closed_units,
        timestamp: date,
      };
    });

    const finalResult = responseData;
    const csv_name = "All Trade (Table)";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "All Trade (Table) data retrieved successfully",
      {
        success: {
          description: "Data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while All Trade (Table) data."
      ),
      req.url
    );
  }
};
const downloadPriceVsAlpha = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
     const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    let orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let stock_own = 0;
    let cumulative_cash_gain = 0;
    orderDetails = orderDetails.map((order, index) => {
      stock_own += order.order_closed_units;
      cumulative_cash_gain += convertToCurrency(order.order_cash_gain);
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_open_price),
        stock_own: stock_own,
        cumulative_cash_gain: cumulative_cash_gain,
        profit:
          convertToCurrency(order.order_open_price) * stock_own +
          cumulative_cash_gain,
      };
    });

    orderDetails.sort((a, b) => b.profit - a.profit);

    const filteredOrder = orderDetails.filter((order, index) => {
      if (index == orderDetails.length - 1) return true;
      return orderDetails[index + 1].price < order.price;
    });

    filteredOrder.sort((a, b) => b.profit - a.profit);

    let priceVsAlpha = {};
    let alpha5space = 0;
    let alpha10space = 0;
    if (filteredOrder.length >= 5) {
      priceVsAlpha = filteredOrder
        .map((order, index) => {
          return getAlpha5AndAlpha10Value(
            index >= 4 && alpha5space++,
            index >= 9 && alpha10space++,
            filteredOrder,
            order,
            index
          );
        })
        .filter((order, index) => {
          if (index >= 4) return true;
          else return false;
        });
    } else {
      return successResponse(res, 200, "Insufficient data to plot the graph.");
    }

    const responseData = priceVsAlpha.map((order, index) => {
      order.trade_number = index + 1;
      return order;
    });

    const finalResult = responseData;
    const csv_name = "Alpha vs Price";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "Alpha vs Price graph data retrieved successfully",
      {
        success: {
          description: "Data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Alpha vs Price graph data."
      ),
      req.url
    );
  }
};
const downloadAlphaGainVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      throw new BadRequestError(
        "Missing required parameters: user_id, stock_name, startDate, or endDate"
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    let orderDetails = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id,
      tradingMode
    );

    if (!orderDetails || orderDetails.length === 0) {
      return successResponse(
        res,
        200,
        "No orders found in the specified date range."
      );
    }

    let stock_own = 0;
    let cumulative_cash_gain = 0;
    orderDetails = orderDetails.map((order, index) => {
      const date = moment(order.createdAt, "YYYY-MM-DD").format("DD-MM-YYYY");
      stock_own += order.order_closed_units;
      cumulative_cash_gain += convertToCurrency(order.order_cash_gain);
      return {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_open_price),
        stock_own: stock_own,
        cumulative_cash_gain: cumulative_cash_gain,
        profit:
          convertToCurrency(order.order_open_price) * stock_own +
          cumulative_cash_gain,
        timestamp: date,
      };
    });

    orderDetails.sort((a, b) => b.profit - a.profit);

    const filteredOrder = orderDetails.filter((order, index) => {
      if (index == orderDetails.length - 1) return true;
      return orderDetails[index + 1].price < order.price;
    });

    filteredOrder.sort((a, b) => b.profit - a.profit);

    let priceVsAlpha = {};
    let alpha5space = 0;
    let alpha10space = 0;
    if (filteredOrder.length >= 5) {
      priceVsAlpha = filteredOrder
        .map((order, index) => {
          if (index >= 4) {
            const previousOrder = filteredOrder[alpha5space++];
            const alpha5Value =
              (order.profit - previousOrder.profit) /
              (order.price - previousOrder.price);
            order.alpha5 = alpha5Value;
            const alpha5GainValue = alpha5Value - order.stock_own;

            const responseOrder = {
              price: order.price,
              stock_own: order.stock_own,
              alpha_5_gain: alpha5GainValue,
              alpha_10_gain: null,
            };

            if (index >= 9) {
              const previousOrder = filteredOrder[alpha10space++];
              const alpha10Value =
                (order.profit - previousOrder.profit) /
                (order.price - previousOrder.price);
              const alpha10GainValue = alpha10Value - order.stock_own;
              responseOrder.alpha_10_gain = alpha10GainValue;
            }
            return responseOrder;
          } else {
            const responseOrder = {
              price: order.price,
              stock_own: order.stock_own,
              alpha5: null,
              alpha10: null,
            };
            return responseOrder;
          }
        })
        .filter((order, index) => {
          if (index >= 4) return true;
          else return false;
        });
    } else
      return successResponse(res, 200, "Insufficient data to plot the graph.");

    const responseData = priceVsAlpha.map((order, index) => {
      order.trade_number = index + 1;
      return order;
    });

    const finalResult = responseData;
    const csv_name = "Alpha Gain vs Price";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return successResponse(
      res,
      200,
      "Alpha Gain vs Price graph data retrieved successfully",
      {
        success: {
          description: "Data fetched successfully",
          suggestion: "No further action required",
        },
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while Alpha Gain vs Price graph data."
      ),
      req.url
    );
  }
};

module.exports = {
  getProfitVsPriceOrders,
  fetchUserVisitedTicker,
  getExtraCashVsPrice,
  getAverageCostVsPrice,
  getAverageCostVsNumberOfStocks,
  getPriceVsValue,
  getUnsettledClosedBuys,
  downloadProfitVsPriceCsv,
  downloadExtraCashVsPrice,
  downloadAverageCostVsPrice,
  downloadAverageCostVsNumberOfStocks,
  downloadPriceVsValue,
  getPriceVsLaddersValue,
  getAlphaVsPrice,
  getAlphaGainVsPrice,
  getAllTrade,
  downloadPriceVsLaddersValue,
  downloadNumberOfStocksVsValue,
  getDifferentialSellingPriceVsPrice,
  downloadDifferentialSellingPriceVsPrice,
  downloadUnsettledClosedBuys,
  getSettledClosedBuys,
  downloadSettledClosedBuys,
  getUnsettledRecentBuys,
  getSettledRecentBuys,
  downloadUnsettledRecentBuys,
  downloadSettledRecentBuys,
  downloadAllTrade,
  downloadPriceVsAlpha,
  downloadAlphaGainVsPrice,
  downloadNoOfStockVsPriceCsv
};
