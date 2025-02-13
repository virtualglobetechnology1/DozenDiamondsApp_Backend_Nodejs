const { dd_orders } = require("../../models/order/orderModel");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const { dd_registrations } = require("../../util/associations");
const {
  errorResponse,
  successResponse,
  NotFoundError,
} = require("../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const { getCurrentPrice } = require("../reuse/reusableMethods");
const nodemailer = require("../nodemailer");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { create_user_activity } = require("../activity/activityMethods");
const { cancelRealOrder } = require("../brokerApis/angelOneApis/angelOneMethods");
const { createRealTradingOrder } = require("../websocket/brokerWebSocketController");
const { createOrder } = require("./orderMethods");

const fetchAllOpenOrder = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_trading_mode: tradingMode,
        isDeletedOrders: false
      },
      raw: true,
    });
    // const orderFollowUp = await dd_orders.findAll({ where: { order_user_id: userId, order_status: "OPEN", order_trading_mode: tradingMode, order_type: "SELL", order_follow_up: "" }})

    for (let order of orderList) {
      //find current price and store in order object

      order.current_price = await getCurrentPrice(
        order.order_ticker_id,
        userId,
        tradingMode
      );
    }
    console.log();
    successResponse(res, 200, "Success", orderList);
  } catch (error) {
    console.log("fetchAllOrder", error);
    errorResponse(res, 500);
  }
};

const fetchAllClosedOrder = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "CLOSED",
        order_trading_mode: tradingMode,
        isDeletedOrders: false
      },
      raw: true,
    });

    for (let order of orderList) {
      //find current price and store in order object
      order.current_price = await getCurrentPrice(
        tickerId,
        userId,
        tradingMode
      );
    }

    successResponse(res, 200, "Success", orderList);
  } catch (error) {
    errorResponse(res, 500);
  }
};

const fetchAllCanceledOrder = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "CANCELED",
        order_trading_mode: tradingMode,
        isDeletedOrders: false
      },
      raw: true,
    });
    successResponse(res, 200, "Success", orderList);
  } catch (error) {
    errorResponse(res, 500);
  }
};
const downloadOrdersCsv = async (req, res) => {
  try {
    let result = [];
    let openOrders = await dd_orders.findAll({
      where: { order_user_id: req.params.id, order_status: "OPEN" },
      raw: true,
    });

    openOrders.map((order) => {
      order.time =
        order.createdAt.getUTCHours() * 3600 +
        order.createdAt.getUTCMinutes() * 60 +
        order.createdAt.getUTCSeconds();
      result.push(order);
    });

    result.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (result.length === 0) {
      return res.status(400).send({
        status: false,
        message: "Bad Request",
        error: {
          description: "No open orders found.",
          suggestion:
            "Please ensure that you have open orders before making this request.",
        },
      });
    }

    let filterOpenOrders = [];
    for (let order of result) {
      let tempObj = {};

      // Find current price based on ticker ID

      let currentPriceData = await dd_user_stock.findOne({
        where: {
          us_ticker_id: order.order_ticker_id,
          user_id: parseInt(order.order_user_id),
          isDeleteUserStock: false
        },
        raw: true,
      });

      tempObj.ticket_number = order.order_id;
      tempObj.stock_name = order.order_stock_name;
      tempObj.ladder_name = order.order_ladder_name;
      tempObj.order_type = order.order_type;
      tempObj.order_Execution_price = order.order_open_price;
      tempObj.current_price = currentPriceData
        ? currentPriceData.us_simulated_price
        : "N/A";
      tempObj.order_cost_return =
        order.order_type === "BUY"
          ? `-${order.order_cash_gain}`
          : order.order_cash_gain;
      tempObj.cash_after_order =
        order.order_type === "BUY"
          ? order.order_units
          : order.order_closed_units;

      filterOpenOrders.push(tempObj);
    }

    console.log(filterOpenOrders);

    const userDetails = await dd_registrations.findOne({
      where: { reg_id: parseInt(req.params.id) },
      raw: true,
    });

    let userData = {
      email: userDetails.reg_email,
      name: userDetails.reg_username,
      message: `A CSV document is attached containing user open order records.
                Thank you for choosing our services. If you have any questions or require further assistance, please do
                not hesitate to contact us.`,
    };

    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123",
      },
    ];

    let emailSubject = "User-Open-Order-CSV";
    let fileName = `${userDetails.reg_username}-Open-Order`;
    let selectedTemplate = "analytics";

    if (filterOpenOrders.length == 0) {
      return errorResponse(res, 400, "No order data found", {
        code: "NO_DATA_FOUND",
        description: "We could not find any order data matching your request.",
        suggestion: "Please contact support for further assistance.",
      });
    }
    nodemailer.nodemailer(
      filterOpenOrders,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );

    return res.status(200).send({
      message:
        "The open-order CSV file has been generated and sent to your email.",
      success: {
        description:
          "The CSV file containing your requested open-order data has been successfully created and emailed to you.",
        suggestion:
          "Please check your email to download and review the CSV file.",
      },
      status: true,
    });
  } catch (err) {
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

const createPartialOrder = async function (req, res) {
  try {
    const { order_id, lad_id, order_type, partial_order } = req.body;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        isDeleteLadImp: false
      },
      attributes: [
        "lad_user_id",
        "lad_ticker",
        "lad_position_id",
        "lad_id",
        "lad_initial_buy_price",
        "lad_trading_mode",
        "lad_cash_gain",
        "lad_name",
        "lad_exchange",
        "lad_ticker_id",
      ],
    });

    if (!ladderDetails) {
      return res
        .status(400)
        .send({ status: false, message: "ladderDetails not found" });
    }

    const stockData = await dd_user_stock.findOne({
      attributes: ["us_simulated_price"],
      where: {
        user_id: ladderDetails?.dataValues?.lad_user_id,
        us_ticker_id: ladderDetails?.dataValues?.lad_ticker_id,
        isDeleteUserStock: false
      },
      raw: true,
    });

    const ltpStockPrice = await dd_stock.findOne({
      where: {
        ticker_id: orderObject.order_ticker_id,
      },
      attributes: ["ticker_price"],
      raw: true,
    });

    let selectedStocksPrice;
    if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
      selectedStocksPrice = ltpStockPrice.ticker_price; 
    } else if (tradingMode === "SIMULATION-PAPER") {
      selectedStocksPrice = stockData.us_simulated_price; 
    }

    if (!selectedStocksPrice) {
      throw new NotFoundError("selectedStocksPrice not found");
    }

    const orderToCancel = await dd_orders.findOne({
      where: {
        order_id: order_id,
      },
      raw: true,
    });

    if (ladderDetails.lad_trading_mode == "REAL") {
      if (orderToCancel) {
        await create_user_activity(
          `Order to cancel is ${orderToCancel.order_id}.`,
          orderToCancel.order_user_id,
          ladderDetails.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        await cancelRealOrder(orderToCancel.order_user_id, orderToCancel);
        type = `sellOrderClosed`;
        await create_user_activity(
          `${orderToCancel.order_stock_name} ${order_type} Order Closed. ${orderToCancel.order_id}`,
          orderToCancel.order_user_id,
          orderToCancel.order_ladder_id,
          {},
          type,
          1,
          null,
          res
        );
      }
    } else {
      if (orderToCancel) {
        await create_user_activity(
          `Order to cancel is ${orderToCancel.order_id}.`,
          orderToCancel.order_user_id,
          ladderDetails.lad_id,
          {},
          "Calculate Details",
          2,
          null,
          res
        );

        await dd_orders.update({ order_status: "CANCELED" }, { where: { order_id: order_id } });
        type = `sellOrderClosed`;
        await create_user_activity(
          `${orderToCancel.order_stock_name} ${order_type} Order Closed. ${orderToCancel.order_id}`,
          orderToCancel.order_user_id,
          orderToCancel.order_ladder_id,
          {},
          type,
          1,
          null,
          res
        );
      }

    }

    let isNoFollowUpOrder = true;
    for (const order of partial_order) {
      const { units, price } = order;
      const recentRun = await dd_recent_run.findOne({
        where: { user_id: ladderDetails?.dataValues?.lad_user_id, trading_mode: ladderDetails?.dataValues?.lad_trading_mode },
        raw: true,
      });

      const orderObject = {
        order_type: order_type,
        recent_run: recentRun?.dataValues?.recent_run_id,
        order_status: "OPEN",
        order_user_id: ladderDetails?.dataValues?.lad_user_id,
        order_position_id: ladderDetails?.dataValues?.lad_position_id,
        order_ladder_id: ladderDetails?.dataValues?.lad_id,
        order_automated: 0,
        order_trading_mode: ladderDetails?.dataValues?.lad_trading_mode || "",
        order_units: order_type == "SELL" ? -units : units,
        order_cash_gain: ladderDetails?.dataValues?.lad_cash_gain || 0,
        order_ladder_name: ladderDetails?.dataValues?.lad_name,
        order_open_price: isNoFollowUpOrder ? price : orderToCancel.order_open_price,
        order_closed_units: 0,
        order_realized_profit: 0,
        order_exchange: ladderDetails?.dataValues?.lad_exchange || "",
        order_ticker_id: ladderDetails?.dataValues?.lad_ticker_id,
        order_stock_name: ladderDetails?.dataValues?.lad_ticker,
        order_follow_up: isNoFollowUpOrder ? "PARTIAL_NO_FOLLOW_UP" : "Buy&Sell",
      }

      let orderDetails = null;
      if (ladderDetails.lad_trading_mode == "REAL") {
        orderDetails = await createRealTradingOrder(orderObject);
      } else {
        orderDetails = await createOrder(
          orderObject,
          ladderDetails.lad_trading_mode,
          res
        );
      }

      const type = `Open Order`;
      const jsonData = {};

      if (order_type == "SELL") {
        jsonData.sell_entry = convertToCurrency(orderObject.order_open_price);
        jsonData.sellQuantity = convertToUnits(orderObject.order_units);
      } else {
        jsonData.buy_entry = convertToCurrency(orderObject.order_open_price);
        jsonData.buyQuantity = convertToUnits(orderObject.order_units);
      }

      await create_user_activity(
        `${orderObject.order_stock_name} ${order_type == "SELL" ? "Sell" : "Buy"} Order Created. ${orderDetails.createOrderList[0].order_id}`,
        orderObject.order_user_id,
        orderObject.order_ladder_id,
        jsonData,
        type,
        1,
        null,
        res
      );
      isNoFollowUpOrder = false;

    }
    successResponse(res, 200, "Successfully created partial order");
  } catch (e) {
    errorResponse(res, 500, e.message, e);
  }
};
module.exports = {
  fetchAllClosedOrder,
  fetchAllOpenOrder,
  fetchAllCanceledOrder,
  downloadOrdersCsv,
  createPartialOrder,
};
