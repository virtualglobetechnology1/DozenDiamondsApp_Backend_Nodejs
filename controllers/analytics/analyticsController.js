const { dd_orders } = require("../../models/order/orderModel");
const { Op } = require("sequelize");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const {
  dd_selected_stocks,
  dd_registrations,
} = require("../../util/associations");
const { testProfitVsPriceOrders } = require("./testAnalytics");
const moment = require("moment");
const {
  errorResponse,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const nodemailer = require("../nodemailer.js");
const {
  customCsvFunction,
  getPreviousOrderByStartDate,
  getFilteredOrderFromStartDateToEndDate,
} = require("./analyticsMethods.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");

const getProfitVsPriceOrders = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      console.log("No orders found in the specified date range.");
    }

    const responseData = filteredOrders.map((order, index) => ({
      trade_number: index + 1,
      stock_name: order.order_stock_name,
      price: convertToCurrency(order.order_execution_price),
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

    res.status(200).json({
      status: true,
      message: "Profit vs Price graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};
const getExtraCashVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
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
        price: convertToCurrency(order.order_execution_price),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      };
      return updatedExtraCashGenerated;
    });

    res.status(200).json({
      status: true,
      message: "Extra cash vs Price graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};
const getAverageCostVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
        ? previousOrders[previousOrders.length - 1].order_execution_price
        : 0;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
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
        price: convertToCurrency(order.order_execution_price),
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
    return res.status(200).json({
      status: true,
      message: "Average cost vs Price graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};
const getAverageCostVsNumberOfStocks = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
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
    return res.status(200).json({
      status: true,
      message:
        "Average cost vs Number of stocks graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};

const getPriceVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_execution_price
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
    }

    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      const currPositionValue =
        stock_own * convertToCurrency(order.order_execution_price);
      const priceVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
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

    return res.status(200).json({
      status: true,
      message: "Price vs value graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};
const getPriceVsLaddersValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_execution_price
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
    }

    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      const currPositionValue =
        stock_own * convertToCurrency(order.order_execution_price);
      const priceVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
        value: convertToCurrency(currPositionValue),
      };
      return priceVsValue;
    });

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

    return res.status(200).json({
      status: true,
      message: "Price vs Ladders value graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};
const getPriceVsLaddersValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
        ? previousOrders[previousOrders.length - 1].order_execution_price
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
          (convertToCurrency(order.order_execution_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_execution_price) /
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
    }

    let stock_own = cumulativeClosedUnits;
    let incrementalExtraCash = convertToCurrency(cumulativeExtraCashGenerated);
    let responseData = [];
    await Promise.all(
      filteredOrders.map(async (order, index) => {
        stock_own = stock_own + order.order_closed_units;
        const currPositionValue =
          stock_own * convertToCurrency(order.order_execution_price);
        incrementalExtraCash =
          convertToCurrency(incrementalExtraCash) +
          convertToCurrency(order.order_extra_cash_generated);
        const ladder = await dd_ladders_implementation.findByPk(
          order.order_ladder_id
        );

        const cashNeeded =
          (convertToCurrency(order.order_execution_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_execution_price) /
              ladder.lad_step_size
          ) *
          ladder.lad_default_buy_sell_quantity;

        let laddersValue =
          cashNeeded +
          convertToCurrency(incrementalExtraCash) +
          currPositionValue;
        const priceVsValue = {
          trade_number: index + 1,
          stock_name: order.order_stock_name,
          price: convertToCurrency(order.order_execution_price),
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
        value: convertToCurrency(positionValue),
      });
    }

    return res.status(200).json({
      status: true,
      message: "Price vs Ladders value graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};
const getPriceVsLaddersValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
        ? previousOrders[previousOrders.length - 1].order_execution_price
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
          (convertToCurrency(order.order_execution_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_execution_price) /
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
    }

    let stock_own = cumulativeClosedUnits;
    let incrementalExtraCash = convertToCurrency(cumulativeExtraCashGenerated);
    let responseData = [];
    await Promise.all(
      filteredOrders.map(async (order, index) => {
        stock_own = stock_own + order.order_closed_units;
        const currPositionValue =
          stock_own * convertToCurrency(order.order_execution_price);
        incrementalExtraCash =
          convertToCurrency(incrementalExtraCash) +
          convertToCurrency(order.order_extra_cash_generated);
        const ladder = await dd_ladders_implementation.findByPk(
          order.order_ladder_id
        );

        const cashNeeded =
          (convertToCurrency(order.order_execution_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_execution_price) /
              ladder.lad_step_size
          ) *
          ladder.lad_default_buy_sell_quantity;

        let laddersValue =
          cashNeeded +
          convertToCurrency(incrementalExtraCash) +
          currPositionValue;
        const priceVsValue = {
          trade_number: index + 1,
          stock_name: order.order_stock_name,
          price: convertToCurrency(order.order_execution_price),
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

    return res.status(200).json({
      status: true,
      message: "Price vs Ladders value graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};

const fetchUserVisitedTicker = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const sSList = await dd_ladders_implementation.findAll({
      attributes: ["lad_ticker"],
      where: { lad_user_id: userId, lad_initial_buy_executed: 1 },
      raw: true,
    });

    const visitedTickers = [...new Set(sSList.map((ss) => ss.lad_ticker))];

    if (sSList.length <= 0) {
      res.status(200).json({
        status: true,
        message: "No Visited Stocks Found",
        data: visitedTickers,
      });
    }
    res.status(200).json({
      status: true,
      message: "Visited stocks retrieved successfully",
      success: {
        description: "Visited data fetched successfully",
        suggestion: "No further action required",
      },
      data: visitedTickers,
    });
  } catch (error) {
    return res.status(500).send({
      status: false,
      message: "Internal Server Error",
      error: {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      err: error.message,
    });
  }
};

const downloadProfitVsPriceCsv = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);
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
      user_id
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      console.log("No orders found in the specified date range.");
    }

    const responseData = filteredOrders.map((order, index) => ({
      trade_number: index + 1,
      stock_name: order.order_stock_name,
      price: convertToCurrency(order.order_execution_price),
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
    const finalResult = responseData;
    const csv_name = "Profit Vs Price";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return res.status(200).send({
      status: true,
      message:
        "The profit vs price CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    // console.log(err)
    return errorResponse(res, 500, err.message, err);
  }
};
const downloadExtraCashVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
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
        price: convertToCurrency(order.order_execution_price),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      };
      incrementalExtraCash =
        convertToCurrency(incrementalExtraCash) +
        convertToCurrency(order.order_extra_cash_generated);
      return updatedExtraCashGenerated;
    });
    const finalResult = responseData;
    const csv_name = "Extra Cash Vs Price";
    await customCsvFunction(finalResult, user_id, csv_name, res);

    return res.status(200).send({
      status: true,
      message:
        "The extra cash vs price CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    return errorResponse(res, 500, err.message, err);
  }
};

const downloadAverageCostVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
        ? previousOrders[previousOrders.length - 1].order_execution_price
        : 0;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(
      today,
      start,
      end,
      momentEndDate,
      currentDate,
      stock_name,
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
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
        price: convertToCurrency(order.order_execution_price),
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

    return res.status(200).send({
      status: true,
      message:
        "The average cost vs price CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    console.log(err);
    return errorResponse(res, 500, err.message, err);
  }
};
const downloadAverageCostVsNumberOfStocks = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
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

    return res.status(200).send({
      status: true,
      message:
        "The average cost vs number of stocks CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    return errorResponse(res, 500, err.message, err);
  }
};
const downloadPriceVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_execution_price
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
    }

    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      const currPositionValue =
        stock_own * convertToCurrency(order.order_execution_price);
      const priceVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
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

    return res.status(200).send({
      status: true,
      message:
        "The price vs value of stocks CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    return errorResponse(res, 500, err.message, err);
  }
};
const downloadNumberOfStocksVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_execution_price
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
    }

    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      const currPositionValue =
        stock_own * convertToCurrency(order.order_execution_price);
      const priceVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        price: convertToCurrency(order.order_execution_price),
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

    return res.status(200).send({
      status: true,
      message:
        "The price vs value of stocks CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    return errorResponse(res, 500, err.message, err);
  }
};
const downloadNumberOfStocksVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
    );

    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const previousOrderLastExecutionPrice =
      previousOrders.length > 0
        ? previousOrders[previousOrders.length - 1].order_execution_price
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
    }

    let stock_own = cumulativeClosedUnits;
    const responseData = filteredOrders.map((order, index) => {
      stock_own = stock_own + order.order_closed_units;
      const currPositionValue =
        stock_own * convertToCurrency(order.order_execution_price);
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

    return res.status(200).send({
      status: true,
      message:
        "The price vs value of stocks CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    return errorResponse(res, 500, err.message, err);
  }
};
const downloadPriceVsLaddersValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
      user_id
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
        ? previousOrders[previousOrders.length - 1].order_execution_price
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
          (convertToCurrency(order.order_execution_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_execution_price) /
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
      user_id
    );

    if (!filteredOrders || filteredOrders.length === 0) {
      return res.status(200).json({
        status: true,
        message: "No orders found in the specified date range.",
        success: {
          description: "Graph data fetched successfully",
          suggestion: "No further action required",
        },
      });
    }

    let stock_own = cumulativeClosedUnits;
    let incrementalExtraCash = convertToCurrency(cumulativeExtraCashGenerated);
    let responseData = [];
    await Promise.all(
      filteredOrders.map(async (order, index) => {
        stock_own = stock_own + order.order_closed_units;
        const currPositionValue =
          stock_own * convertToCurrency(order.order_execution_price);
        incrementalExtraCash =
          convertToCurrency(incrementalExtraCash) +
          convertToCurrency(order.order_extra_cash_generated);
        const ladder = await dd_ladders_implementation.findByPk(
          order.order_ladder_id
        );

        const cashNeeded =
          (convertToCurrency(order.order_execution_price) / 2) *
          Math.floor(
            convertToCurrency(order.order_execution_price) /
              ladder.lad_step_size
          ) *
          ladder.lad_default_buy_sell_quantity;

        let laddersValue =
          cashNeeded +
          convertToCurrency(incrementalExtraCash) +
          currPositionValue;
        const priceVsValue = {
          trade_number: index + 1,
          stock_name: order.order_stock_name,
          price: convertToCurrency(order.order_execution_price),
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

    return res.status(200).send({
      status: true,
      message:
        "The price vs ladders value of stocks CSV file has been generated and sent to your email.",
      success: {
        suggestion: "",
        description: "",
      },
    });
  } catch (err) {
    return errorResponse(res, 500, error.message, error);
  }
};

module.exports = {
  getProfitVsPriceOrders,
  fetchUserVisitedTicker,
  getExtraCashVsPrice,
  getAverageCostVsPrice,
  getAverageCostVsNumberOfStocks,
  getPriceVsValue,
  getPriceVsLaddersValue,
  downloadProfitVsPriceCsv,
  downloadExtraCashVsPrice,
  downloadAverageCostVsPrice,
  downloadAverageCostVsNumberOfStocks,
  downloadPriceVsValue,
  downloadPriceVsLaddersValue,
  downloadNumberOfStocksVsValue,
};
