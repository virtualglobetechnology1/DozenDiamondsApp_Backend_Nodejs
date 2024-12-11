const { dd_orders } = require("../../models/order/orderModel");
const { Op } = require("sequelize");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const { dd_selected_stocks, dd_registrations } = require("../../util/associations");
const { testProfitVsPriceOrders } = require("./testAnalytics");
const moment = require("moment");
const { errorResponse } = require("../errorhandler/responseHandler");
const nodemailer = require("../nodemailer.js");
const { customCsvFunction, getPreviousOrderByStartDate, getFilteredOrderFromStartDateToEndDate } = require("./analyticsMethods.js");

const getProfitVsPriceOrders = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id)

    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );
    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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
    res.status(500).send({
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
const getExtraCashVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id);

    const cumulativeExtraCashGenerated = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_extra_cash_generated || 0), 0);

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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

    let incrementalExtraCash = convertToCurrency(filteredOrders[0].order_extra_cash_generated) + convertToCurrency(cumulativeExtraCashGenerated)
    const responseData = filteredOrders.map((order, index) => {
      const updatedExtraCashGenerated = {
        trade_number: index,
        stock_name: order.order_stock_name,
        "extra cash": convertToCurrency(incrementalExtraCash),
        price: convertToCurrency(order.order_execution_price),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      }
      incrementalExtraCash = convertToCurrency(incrementalExtraCash) + convertToCurrency(order.order_extra_cash_generated)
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
    res.status(500).send({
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
const getAverageCostVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id)

    const cumulativeClosedUnits = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_closed_units || 0), 0);

    const cumulativeCashGain = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_cash_gain || 0), 0);

    const averageCost = (cumulativeCashGain === 0 || cumulativeClosedUnits === 0) ? 0 : convertToCurrency(cumulativeCashGain / cumulativeClosedUnits);
    const previousOrderLastExecutionPrice = previousOrders.length > 0 ? previousOrders[previousOrders.length - 1].order_execution_price : 0;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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

    let incrementalAverageCost = convertToCurrency(averageCost) + (convertToCurrency(filteredOrders[0].order_cash_gain) / convertToCurrency(filteredOrders[0].order_closed_units));
    const responseData = filteredOrders.map((order, index) => {
      const averageCostVsPrice = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "average cost": convertToCurrency(incrementalAverageCost),
        price: convertToCurrency(order.order_execution_price),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      }
      incrementalAverageCost = convertToCurrency(incrementalAverageCost) + (convertToCurrency(order.order_cash_gain) / convertToCurrency(order.order_closed_units))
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
    return errorResponse(res, 500, error.message, error)
  }
};
const getAverageCostVsNumberOfStocks = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id);

    const cumulativeClosedUnits = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_closed_units || 0), 0);

    const cumulativeCashGain = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_cash_gain || 0), 0);

    const averageCost = (cumulativeCashGain === 0 || cumulativeClosedUnits === 0) ? 0 : convertToCurrency(cumulativeCashGain / cumulativeClosedUnits);

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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

    let incrementalAverageCost = convertToCurrency(averageCost) + (convertToCurrency(filteredOrders[0].order_cash_gain) / convertToCurrency(filteredOrders[0].order_closed_units));
    const responseData = filteredOrders.map((order, index) => {
      const averageCostVsPrice = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "average cost": convertToCurrency(incrementalAverageCost),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      }
      incrementalAverageCost = convertToCurrency(incrementalAverageCost) + (convertToCurrency(order.order_cash_gain) / convertToCurrency(order.order_closed_units))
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
      message: "Average cost vs Price graph data retrieved successfully",
      success: {
        description: "Graph data fetched successfully",
        suggestion: "No further action required",
      },
      data: responseData,
    });

  } catch (error) {
    return errorResponse(res, 500, error.message, error)
  }
};

const getPriceVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

      const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id);

    const cumulativeClosedUnits = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_closed_units || 0), 0);

    const previousOrderLastExecutionPrice = previousOrders.length > 0 ? previousOrders[previousOrders.length - 1].order_execution_price : 0;
    const positionValue = cumulativeClosedUnits * previousOrderLastExecutionPrice;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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

    const responseData = filteredOrders.map((order, index) => {
      const currPositionValue = convertToCurrency(order.order_closed_units) * convertToCurrency(order.order_execution_price);
      const priceVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "price": convertToCurrency(order.order_execution_price),
        value: convertToCurrency(currPositionValue),
      }
      return priceVsValue;
    });

    if (cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        "price": convertToCurrency(previousOrderLastExecutionPrice),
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
    return errorResponse(res, 500, error.message, error)
  }
};

const fetchUserVisitedTicker = async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const sSList = await dd_selected_stocks.findAll({
      attributes: ["ss_ticker"],
      where: { ss_reg_id: userId },
      raw: true,
    });

    const visitedTickers = [...new Set(sSList.map((ss) => ss.ss_ticker))];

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
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

      const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id);
    const cumulativeCashGain = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_cash_gain || 0),
      0
    );
    const cumulativeClosedUnits = previousOrders.reduce(
      (sum, order) => sum + convertToCurrency(order.order_closed_units || 0),
      0
    );

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);
    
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
    const csv_name = "Profit Vs Price"
    await customCsvFunction(finalResult, user_id, csv_name);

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
    console.log(err)
    res.status(500).send({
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
const downloadExtraCashVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id);

    const cumulativeExtraCashGenerated = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_extra_cash_generated || 0), 0);

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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

    let incrementalExtraCash = convertToCurrency(filteredOrders[0].order_extra_cash_generated) + convertToCurrency(cumulativeExtraCashGenerated)
    const responseData = filteredOrders.map((order, index) => {
      const updatedExtraCashGenerated = {
        trade_number: index,
        stock_name: order.order_stock_name,
        "extra cash": convertToCurrency(incrementalExtraCash),
        price: convertToCurrency(order.order_execution_price),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      }
      incrementalExtraCash = convertToCurrency(incrementalExtraCash) + convertToCurrency(order.order_extra_cash_generated)
      return updatedExtraCashGenerated;
    });
    const finalResult = responseData;
    const csv_name = "Extra Cash Vs Price"
    await customCsvFunction(finalResult, user_id, csv_name);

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
    console.log(err)
    res.status(500).send({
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

const downloadAverageCostVsPrice = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id)

    const cumulativeClosedUnits = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_closed_units || 0), 0);

    const cumulativeCashGain = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_cash_gain || 0), 0);

    const averageCost = (cumulativeCashGain === 0 || cumulativeClosedUnits === 0) ? 0 : convertToCurrency(cumulativeCashGain / cumulativeClosedUnits);
    const previousOrderLastExecutionPrice = previousOrders.length > 0 ? previousOrders[previousOrders.length - 1].order_execution_price : 0;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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

    let incrementalAverageCost = convertToCurrency(averageCost) + (convertToCurrency(filteredOrders[0].order_cash_gain) / convertToCurrency(filteredOrders[0].order_closed_units));
    const responseData = filteredOrders.map((order, index) => {
      const averageCostVsPrice = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "average cost": convertToCurrency(incrementalAverageCost),
        price: convertToCurrency(order.order_execution_price),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      }
      incrementalAverageCost = convertToCurrency(incrementalAverageCost) + (convertToCurrency(order.order_cash_gain) / convertToCurrency(order.order_closed_units))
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
    const csv_name = "Average Cost Vs Price"
    await customCsvFunction(finalResult, user_id, csv_name);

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
    console.log(err)
    res.status(500).send({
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
const downloadAverageCostVsNumberOfStocks = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

    const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id);

    const cumulativeClosedUnits = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_closed_units || 0), 0);

    const cumulativeCashGain = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_cash_gain || 0), 0);

    const averageCost = (cumulativeCashGain === 0 || cumulativeClosedUnits === 0) ? 0 : convertToCurrency(cumulativeCashGain / cumulativeClosedUnits);

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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

    let incrementalAverageCost = convertToCurrency(averageCost) + (convertToCurrency(filteredOrders[0].order_cash_gain) / convertToCurrency(filteredOrders[0].order_closed_units));
    const responseData = filteredOrders.map((order, index) => {
      const averageCostVsPrice = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "average cost": convertToCurrency(incrementalAverageCost),
        number_of_stocks: convertToCurrency(order.order_closed_units),
      }
      incrementalAverageCost = convertToCurrency(incrementalAverageCost) + (convertToCurrency(order.order_cash_gain) / convertToCurrency(order.order_closed_units))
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
    const csv_name = "Average Cost Vs Number of Stocks"
    await customCsvFunction(finalResult, user_id, csv_name);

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
    console.log(err)
    res.status(500).send({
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
const downloadPriceVsValue = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

    const { stock_name, startDate, endDate } = req.body;

    if (!user_id || !stock_name || !startDate || !endDate) {
      return res.status(400).json({
        status: false,
        message:
          "Missing required parameters: user_id, stock_name, startDate, or endDate",
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    const momentEndDate = moment(endDate, "YYYY-MM-DD").format("YYYY-MM-DD");
    const today = moment(new Date(), "YYYY-MM-DD").format("YYYY-MM-DD");
    const currentDate = moment(moment().format())
      .subtract(5, "hour")
      .subtract(30, "minute");

      const previousOrders = await getPreviousOrderByStartDate(start, stock_name, user_id);

    const cumulativeClosedUnits = previousOrders.reduce((sum, order) =>
      sum + convertToCurrency(order.order_closed_units || 0), 0);

    const previousOrderLastExecutionPrice = previousOrders.length > 0 ? previousOrders[previousOrders.length - 1].order_execution_price : 0;
    const positionValue = cumulativeClosedUnits * previousOrderLastExecutionPrice;

    const filteredOrders = await getFilteredOrderFromStartDateToEndDate(today, start, end, momentEndDate, currentDate, stock_name, user_id);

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

    const responseData = filteredOrders.map((order, index) => {
      const currPositionValue = convertToCurrency(order.order_closed_units) * convertToCurrency(order.order_execution_price);
      const priceVsValue = {
        trade_number: index + 1,
        stock_name: order.order_stock_name,
        "price": convertToCurrency(order.order_execution_price),
        value: convertToCurrency(currPositionValue),
      }
      return priceVsValue;
    });

    if (cumulativeClosedUnits > 0) {
      responseData.unshift({
        trade_number: 0,
        stock_name: stock_name,
        "price": convertToCurrency(previousOrderLastExecutionPrice),
        value: convertToCurrency(positionValue),
      });
    }
    const finalResult = responseData;
    const csv_name = "Price Vs Value"
    await customCsvFunction(finalResult, user_id, csv_name);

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
    console.log(err)
    res.status(500).send({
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

module.exports = { getProfitVsPriceOrders, fetchUserVisitedTicker, getExtraCashVsPrice, getAverageCostVsPrice, getAverageCostVsNumberOfStocks, getPriceVsValue, downloadProfitVsPriceCsv, downloadExtraCashVsPrice, downloadAverageCostVsPrice, downloadAverageCostVsNumberOfStocks, downloadPriceVsValue };
