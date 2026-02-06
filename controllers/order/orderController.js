const { dd_orders } = require("../../models/order/orderModel");
const { dd_registrations } = require("../../util/associations");
const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
  NotFoundError,
} = require("../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const nodemailer = require("../nodemailer");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { create_user_activity } = require("../activity/activityMethods");
const {
  createRealTradingOrder,
} = require("../websocket/angelOneWebSocket/brokerWebSocketService");
const {
  createOrder,
  fetchAllOpenOrder,
  cancelRealOrder,
  cancelGTTRealOrder,
  fetchOnlyCashHoldingOrder,
  cancelSimulatedOrder,
  createSellOrderTradeRelation,
  createBuyOrderTradeRelation,
  cancelPartialOrder,
} = require("./orderMethods");
const { customCsvFunction } = require("../analytics/analyticsMethods");
const { findPreviousTradeId } = require("../trade/tradeMethods");
const { getCurrentPriceBasedOnTradingMode } = require("../stock/stockMethods");
const { Op } = require("sequelize");

const getAllOpenOrderForFrontendPostMethod = async (req, res) => {
  try {
    const tickerName = req.body.ticker_name;
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
    const orderList = await fetchAllOpenOrder(userId, tradingMode, tickerName);
    for (let order of orderList.orderList) {
      //find current price and store in order object

      const tickerData = { tickerId: order.order_ticker_id }
      const currentPrice = await getCurrentPriceBasedOnTradingMode(tradingMode, tickerData, userId);
      order.current_price = convertToCurrency(currentPrice);
    }
    successResponse(res, 200, "Success", orderList.orderList);
  } catch (error) {
    console.log("fetchAllOrder", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching open orders."
      ),
      req.url
    );
  }
};
const getAllOpenOrderForFrontend = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
    const orderList = await fetchAllOpenOrder(userId, tradingMode);
    const orders = orderList.orderList;
    const TotalCountOpenOrder = orders.length;
    // console.log("TotalCountOpenOrder", orders);

    for (let order of orderList.orderList) {
      //find current price and store in order object

      const tickerData = { tickerId: order.order_ticker_id }
      const currentPrice = await getCurrentPriceBasedOnTradingMode(tradingMode, tickerData, userId);
      order.current_price = currentPrice;
    }

    // successResponse(res, 200, "Success", {TotalCountOpenOrder , orders });
    successResponse(res, 200, "Success", orders);
  } catch (error) {
    console.log("fetchAllOrder", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching open orders."
      ),
      req.url
    );
  }
};

const getAllCashHoldingOpenOrderForFrontend = async (req, res) => {
  try {
    const isValid = req.query.isSuper;

    if (isValid === "false" || isValid == undefined) {
      errorResponse(
        res,
        new BadRequestError(
          "Invalid Super Account",
          400,
          "You do not have super account access."
        ),
        req.url
      );
      return;
    }

    const userId = convertToUnits(req.userId);

    const tradingMode = req.current_trading_mode;

    const orderList = await fetchOnlyCashHoldingOrder(userId, tradingMode);

    for (let order of orderList.orderList) {
      const tickerData = { tickerId: order.order_ticker_id }
      const currentPrice = await getCurrentPriceBasedOnTradingMode(tradingMode, tickerData, userId);
      order.current_price = convertToCurrency(currentPrice);
    }

    successResponse(res, 200, "Success", orderList.orderList);
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while getAll Cash Holding Open Order For Frontend."
      ),
      req.url
    );
  }
};
const fetchAllClosedOrder = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "CLOSED",
        order_trading_mode: tradingMode,
        isDeletedOrders: false,
      },
      raw: true,
    });

    for (let order of orderList) {
      //find current price and store in order object
      const tickerData = { tickerId: order.order_ticker_id }
      const currentPrice = await getCurrentPriceBasedOnTradingMode(tradingMode, tickerData, userId);
      order.current_price = convertToCurrency(currentPrice);
    }

    successResponse(res, 200, "Success", orderList);
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching All Closed Order."
      ),
      req.url
    );
  }
};

const fetchAllCanceledOrder = async (req, res) => {
  try {
    const userId = convertToUnits(req.userId);
    const tradingMode = req.current_trading_mode;
    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "CANCELED",
        order_trading_mode: tradingMode,
        isDeletedOrders: false,
      },
      raw: true,
    });
    successResponse(res, 200, "Success", orderList);
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching All Cancelled Order."
      ),
      req.url
    );
  }
};
const downloadOrdersCsv = async (req, res) => {
  try {
    const userId = req.userId;
    let result = [];
    let openOrders = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        isDeletedOrders: false,
        order_trading_mode: req.current_trading_mode,
      },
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
      return errorResponse(
        res,
        new BadRequestError(
          "Bad Request",
          400,
          "No open orders found.",
          "Please ensure that you have open orders before making this request."
        ),
        req.url
      );
    }

    let filterOpenOrders = [];
    for (let order of result) {
      let tempObj = {};

      // Find current price based on ticker ID

      let currentPriceData = await dd_user_stock.findOne({
        where: {
          us_ticker_id: order.order_ticker_id,
          user_id: parseInt(order.order_user_id),
          isDeleteUserStock: false,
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

    // console.log(filterOpenOrders);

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
      return errorResponse(
        res,
        new BadRequestError(
          "Bad Request",
          400,
          "No order data found.",
          "Please contact support for further assistance."
        ),
        req.url
      );
    }
    nodemailer.nodemailer(
      filterOpenOrders,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );

    return successResponse(
      res,
      200,
      "The open-order CSV file has been generated and sent to your email.",
      {
        description:
          "The CSV file containing your requested open-order data has been successfully created and emailed to you.",
        suggestion:
          "Please check your email to download and review the CSV file.",
      }
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching Download Order CSV."
      ),
      req.url
    );
  }
};

const createPartialOrder = async function (req, res) {
  try {
    const { order_id, lad_id, order_type, partial_order } = req.body;
    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: lad_id,
        isDeleteLadImp: false,
      },
    });

    if (!ladderDetails) {
      return errorResponse(
        res,
        new NotFoundError("LadderDetails not found", 404, "Ladder not found."),
        req.url
      );
    }

    const tradingMode = ladderDetails.lad_trading_mode;
    const tickerData = { tickerId: ladderDetails.lad_ticker_id }
    const selectedStocksPrice = await getCurrentPriceBasedOnTradingMode(tradingMode, tickerData, ladderDetails.lad_user_id);

    if (!selectedStocksPrice) {
      return errorResponse(
        res,
        new NotFoundError(
          "SelectedStocksPrice not found",
          404,
          "SelectedStocksPrice not found."
        ),
        req.url
      );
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

        if (orderToCancel.broker_gtt_id) {
          await cancelGTTRealOrder(orderToCancel);
        } else {
          await cancelRealOrder(orderToCancel);
        }
        type = `sellOrderClosed`;
        await create_user_activity(
          `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) ${order_type} Order Closed. ${orderToCancel.order_id}`,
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
        await cancelSimulatedOrder(order_id, res);
        type = `sellOrderClosed`;
        await create_user_activity(
          `${orderToCancel.order_stock_name} (${orderToCancel.order_exchange}) ${order_type} Order Closed. ${orderToCancel.order_id}`,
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
        where: {
          user_id: ladderDetails?.dataValues?.lad_user_id,
          trading_mode: ladderDetails?.dataValues?.lad_trading_mode,
        },
      });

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

      const orderObject = {
        order_type: order_type,
        // recent_run: recentRun?.dataValues?.recent_run_id,
        order_status: "OPEN",
        order_user_id: ladderDetails?.dataValues?.lad_user_id,
        order_position_id: ladderDetails?.dataValues?.lad_position_id,
        order_ladder_id: ladderDetails?.dataValues?.lad_id,
        order_automated: 1,
        order_trading_mode: ladderDetails?.dataValues?.lad_trading_mode || "",
        order_units: order_type == "SELL" ? -units : units,
        order_cash_gain: 0,
        order_ladder_name: ladderDetails?.dataValues?.lad_name,
        order_open_price: isNoFollowUpOrder
          ? price
          : orderToCancel.order_open_price,
        order_closed_units: 0,
        order_realized_profit: 0,
        order_exchange: ladderDetails?.dataValues?.lad_exchange || "",
        order_ticker_id: ladderDetails?.dataValues?.lad_ticker_id,
        order_stock_name: ladderDetails?.dataValues?.lad_ticker,
        order_follow_up: isNoFollowUpOrder
          ? "PARTIAL_NO_FOLLOW_UP"
          : "Buy&Sell",
        previous_ladder_order_id: orderToCancel.previous_ladder_order_id,
        cumulative_executed_orders:
          lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
        order_settled_trade_units: 0,
        order_unsettled_trade_units: 0,
        order_lad_unsold_stocks_cash_gain: 0.0,
      };

      const previousTradeId = await findPreviousTradeId(
        ladderDetails.lad_id,
        ladderDetails?.dataValues?.lad_user_id,
        res
      );

      let orderDetails = null;
      if (ladderDetails.lad_trading_mode == "REAL") {
        orderDetails = await createRealTradingOrder(orderObject);
        if (order_type == "SELL") {
          await createSellOrderTradeRelation(
            orderDetails,
            ladderDetails,
            previousTradeId,
            res
          );
        } else {
          await createBuyOrderTradeRelation(
            orderDetails,
            ladderDetails,
            previousTradeId,
            res
          );
        }
      } else {
        orderDetails = await createOrder(
          orderObject,
          ladderDetails.lad_trading_mode
        );
        if (order_type == "SELL") {
          await createSellOrderTradeRelation(
            orderDetails,
            ladderDetails,
            previousTradeId,
            res
          );
        } else {
          await createBuyOrderTradeRelation(
            orderDetails,
            ladderDetails,
            previousTradeId,
            res
          );
        }
      }

      const type = `Open Order`;
      const jsonData = {};

      if (order_type == "SELL") {
        jsonData.sell_entry = convertToCurrency(orderDetails.createOrderList[0].order_open_price);
        jsonData.sellQuantity = convertToUnits(orderObject.order_units);
      } else {
        jsonData.buy_entry = convertToCurrency(orderDetails.createOrderList[0].order_open_price);
        jsonData.buyQuantity = convertToUnits(orderObject.order_units);
      }

      await create_user_activity(
        `${orderObject.order_stock_name} ${order_type == "SELL" ? "Sell" : "Buy"
        } (${orderObject.order_exchange}) Order Created. ${orderDetails.createOrderList[0].order_id}`,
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
  } catch (error) {
    return errorResponse(res, error, req.url);
  }
};

const cancelOrders = async (req, res) => {
  try {
    const { orderId } = req.body
    if (!orderId) {
      throw new BadRequestError("orderId is required to cancel order");
    }
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    if (!orderDetails) {
      throw new NotFoundError("Order not found");
    }
    await dd_orders.update({ order_status: "CANCELED" }, { where: { order_id: orderId } });
    await successResponse(res, 200, "Order canceled successfully");
  } catch (error) {
    console.log("error in cancelOrders", error);
    return errorResponse(res, error, req.url);
  }
};
const cancelOpenOrder = async (req, res) => {
  try {
    const { orderId } = req.body
    if (!orderId) {
      throw new BadRequestError("orderId is required to cancel order");
    }
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    if (orderDetails.order_follow_up == "PARTIAL_NO_FOLLOW_UP") {
      if (orderDetails.order_type == "BUY") {
        const anotherPartialBuyOrder = await dd_orders.findOne({
          where: {
            order_status: "OPEN",
            order_type: "BUY",
            previous_ladder_order_id: orderDetails.previous_ladder_order_id,
            isDeletedOrders: false,
            order_id: { [Op.ne]: orderDetails.order_id }
          }
        });

        if (anotherPartialBuyOrder) {
          await cancelPartialOrder(orderDetails, anotherPartialBuyOrder);
        }
      } else {
        const anotherPartialBuyOrder = await dd_orders.findOne({
          where: {
            order_status: "OPEN",
            order_type: "SELL",
            previous_ladder_order_id: orderDetails.previous_ladder_order_id,
            isDeletedOrders: false,
            order_id: { [Op.ne]: orderDetails.order_id }
          }
        });

        if (anotherPartialBuyOrder) {
          await cancelPartialOrder(orderDetails, anotherPartialBuyOrder);
        }
      }
    } else {
      throw new BadRequestError("Only partial order can be cancelled")
    }

    successResponse(res, 200, "Successfully cancelled open order.");
  } catch (error) {
    return errorResponse(res, error, req.url);
  }
}

const downloadExecutedOrderCSV = async (req, res) => {
  try {
    const user_id = convertToUnits(req.userId);

    const { lad_id, stock_name } = req.body;
    const admin_id = req?.body?.admin_id;

    if (!lad_id || !stock_name) {
      throw new BadRequestError("lad_id or stock_name required..");
    }

    const orderDetails = await dd_orders.findAll({
      where: {
        order_ladder_id: lad_id,
        isDeletedOrders: false,
        order_status: "CLOSED",
      },
      raw: true,
    });

    if (orderDetails.length == 0) {
      return successResponse(
        res,
        200,
        `No executed orders found for this ${stock_name}`
      );
    }

    const responseData = orderDetails.map((order, index) => {
      order.trade_number = index + 1;
      return order;
    });

    const finalResult = responseData;
    const csv_name = `${stock_name} CSV`;

    await customCsvFunction(
      finalResult,
      admin_id ? admin_id : user_id,
      csv_name,
      res
    );
    return successResponse(
      res,
      200,
      `${stock_name} csv data retrieved successfully`
    );
  } catch (error) {
    return errorResponse(res, 500, error.message, error);
  }
};
const downloadAllOrderCSV = async (req, res) => {
  try {
    const user_id = convertToUnits(req.userId);

    const { lad_id, stock_name } = req.body;
    const admin_id = req?.body?.admin_id;

    if (!lad_id || !stock_name) {
      throw new BadRequestError("lad_id or stock_name required..");
    }

    const orderDetails = await dd_orders.findAll({
      where: {
        order_ladder_id: lad_id,
        isDeletedOrders: false,
      },
      raw: true,
    });

    if (orderDetails.length == 0) {
      return successResponse(
        res,
        200,
        `No executed orders found for this ${stock_name}`
      );
    }

    const responseData = orderDetails.map((order, index) => {
      order.trade_number = index + 1;
      return order;
    });

    const finalResult = responseData;
    const csv_name = `${stock_name} CSV`;

    await customCsvFunction(
      finalResult,
      admin_id ? admin_id : user_id,
      csv_name,
      res
    );
    return successResponse(
      res,
      200,
      `${stock_name} csv data retrieved successfully`
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while creating Partial Order."
      ),
      req.url
    );
  }
};
module.exports = {
  fetchAllClosedOrder,
  getAllOpenOrderForFrontendPostMethod,
  getAllOpenOrderForFrontend,
  fetchAllCanceledOrder,
  downloadOrdersCsv,
  createPartialOrder,
  getAllCashHoldingOpenOrderForFrontend,
  downloadExecutedOrderCSV,
  downloadAllOrderCSV,
  cancelOpenOrder,
  cancelOrders
};
