const { dd_orders } = require("../../models/order/orderModel");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const { dd_registrations } = require("../../util/associations");
const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
  NotFoundError,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");
const { getCurrentPrice } = require("../reuse/reusableMethods");
const nodemailer = require("../nodemailer");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const {
  fetchAllOpenOrder,
  fetchOnlyCashHoldingOrder,
  cancelSimulatedOrder,
  createOrder,
} = require("./orderMethods");
const { customCsvFunction } = require("../analytics/analyticsMethods");
const { dd_trades } = require("../../models/trade/tradeModels");
const { addOrderInRedisOrderBook } = require("./orderBookRedis");
const { Op } = require("sequelize");

const getAllOpenOrderForFrontendPostMethod = async (req, res) => {
  try {
    const tickerName = req.body.ticker_name;
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const orderList = await fetchAllOpenOrder(userId, tradingMode, tickerName);
    for (let order of orderList.orderList) {
      //find current price and store in order object

      order.current_price = await getCurrentPrice(
        order.order_ticker_id,
        userId,
        tradingMode
      );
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
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const orderList = await fetchAllOpenOrder(userId, tradingMode);
     const orders = orderList.orderList;
    const TotalCountOpenOrder = orders.length;
     console.log("TotalCountOpenOrder", orders);
    
    for (let order of orderList.orderList) {
      //find current price and store in order object

      order.current_price = await getCurrentPrice(
        order.order_ticker_id,
        userId,
        tradingMode
      );
    }

      // successResponse(res, 200, "Success", {TotalCountOpenOrder , orders });
    successResponse(res, 200, "Success",orders); 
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

    const userId = convertToUnits(req.params.id);

    const tradingMode = req.current_trading_mode;

    const orderList = await fetchOnlyCashHoldingOrder(userId, tradingMode);

    for (let order of orderList.orderList) {
      order.current_price = await getCurrentPrice(
        order.order_ticker_id,
        userId,
        tradingMode
      );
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
    const userId = convertToUnits(req.params.id);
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
      order.current_price = await getCurrentPrice(
        tickerId,
        userId,
        tradingMode
      );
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
    const userId = convertToUnits(req.params.id);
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
    let result = [];
    let openOrders = await dd_orders.findAll({
      where: {
        order_user_id: req.params.id,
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
      return errorResponse(
        res,
        new NotFoundError("LadderDetails not found", 404, "Ladder not found."),
        req.url
      );
    }

    // const selectedStocksPrice = await dd_user_stock.findOne({
    //   where: {
    //     user_id: ladderDetails?.dataValues?.lad_user_id,
    //     us_ticker_id: ladderDetails?.dataValues?.lad_ticker,
    //     isDeleteUserStock: false,
    //   },
    //   attributes: ["us_simulated_price"],
    // });

    const stockData = await dd_user_stock.findOne({
      attributes: ["us_simulated_price"],
      where: {
        user_id: orderObject.order_user_id,
        us_ticker_id: orderObject.order_ticker_id,
        isDeleteUserStock: false,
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

    const orderDetails = await dd_orders.findOne({
      where: {
        order_id: order_id,
      },
      raw: true
    });

    await cancelSimulatedOrder(order_id, res);
    
    let isNoFollowUpOrder = true;
    for (const order of partial_order) {
      const { units, price } = order;
      const recentRun = await dd_recent_run.findOne({
        where: {
          user_id: ladderDetails?.dataValues?.lad_user_id,
          trading_mode: ladderDetails?.dataValues?.lad_trading_mode,
        },
        raw: true,
      });

      const lastExecutedOrder = await dd_orders.findOne({
        attributes: ["order_id", "cumulative_executed_orders"],
        where: {
          order_ladder_id: ladderDetails.lad_id,
          order_status: "CLOSED",
          isDeletedOrders: false
        },
        raw: true,
        order: [["createdAt", "DESC"]],
      });

      if (order_type == "SELL") {
        const sellOrderObject = {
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
          order_open_price: isNoFollowUpOrder
            ? price
            : orderDetails.order_open_price,
          order_closed_units: 0,
          order_realized_profit: 0,
          order_exchange: ladderDetails?.dataValues?.lad_exchange || "",
          order_ticker_id: ladderDetails?.dataValues?.lad_ticker_id || 2,
          order_stock_name: ladderDetails?.dataValues?.lad_ticker,
          order_follow_up: isNoFollowUpOrder
            ? "PARTIAL_NO_FOLLOW_UP"
            : "Buy&Sell",
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
        }

        const sellOrderDetails = await createOrder(
          sellOrderObject,
          ladderDetails.lad_trading_mode,
          res
        );

        const previousTradeId = await findPreviousTradeId(
          ladderDetails.lad_id,
          ladderDetails?.dataValues?.lad_user_id,
          res
        );

        const previousTrade = await dd_trades.findOne({
          where: {
            trade_id: previousTradeId,
          },
          raw: true,
          order: [["trade_id", "DESC"]],
        });

        const sellOrderTradeObject = {
          ot_order_type: "SELL",
          ot_order_status: "OPEN",
          ot_user_id: ladderDetails?.dataValues?.lad_user_id,
          ot_position_id: ladderDetails.lad_position_id,
          ot_ladder_id: ladderDetails.lad_id,
          ot_automated: 1,
          ot_trade_execution_price: null,
          ot_trading_mode: ladderDetails.lad_trading_mode,
          ot_order_units: -units,
          ot_trade_order_units: -units,
          ot_trade_units: previousTrade.trade_unsettled_trade_units,
          ot_order_closed_units: 0,
          ot_cash_gain: 0,
          ot_realized_profit: 0,
          ot_exchange: ladderDetails.lad_exchange,
          ot_trade_buy_price: previousTrade.trade_execution_price,
        };

        let tradesToSettle = [];
        if (ladderDetails.lad_current_quantity >= units) {
          let remainingQtyToSettle = units;
          let currentTradeId = ladderDetails.lad_recent_trade_id; //2,1

          while (remainingQtyToSettle > 0 && currentTradeId) {
            // Fetch trade details
            const tradeDetails = await dd_trades.findByPk(currentTradeId, {
              raw: true,
              order: [["createdAt", "DESC"]],
            });

            let availableQtyInTrade = tradeDetails.trade_unsettled_trade_units; //10,10

            if (availableQtyInTrade > 0) {
              let qtyToSettle = Math.min(availableQtyInTrade, remainingQtyToSettle); //10,5

              tradesToSettle.push({
                tradeId: currentTradeId,
                qtySettled: qtyToSettle,
              });

              remainingQtyToSettle -= qtyToSettle; //5
            }
            currentTradeId = tradeDetails.trade_previous_trade_id;
          }

          if (sellOrderDetails) {
            if (sellOrderDetails.createOrderList.length != 0) {
              sellOrderTradeObject.ot_order_id =
                sellOrderDetails.createOrderList[0].order_id;

              for (const trade of tradesToSettle) {
                (sellOrderTradeObject.ot_trade_id = trade.tradeId),
                  (sellOrderTradeObject.ot_trade_order_units = trade.qtySettled),
                  await createOrderTrades(
                    sellOrderTradeObject,
                    ladderDetails.lad_trading_mode,
                    res
                  );
              }
            }
          }
        }

      } else {
        const buyOrderObject = {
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
          order_open_price: isNoFollowUpOrder
            ? price
            : orderDetails.order_open_price,
          order_closed_units: 0,
          order_realized_profit: 0,
          order_exchange: ladderDetails?.dataValues?.lad_exchange || "",
          order_ticker_id: ladderDetails?.dataValues?.lad_ticker_id || 2,
          order_stock_name: ladderDetails?.dataValues?.lad_ticker,
          order_follow_up: isNoFollowUpOrder
            ? "PARTIAL_NO_FOLLOW_UP"
            : "Buy&Sell",
          cumulative_executed_orders:
            lastExecutedOrder?.cumulative_executed_orders + 1 || 0,
          order_settled_trade_units: 0,
          order_unsettled_trade_units: 0,
          order_lad_unsold_stocks_cash_gain: 0.0,
        }

        const buyorderDetails = await createOrder(
          buyOrderObject,
          ladderDetails.lad_trading_mode,
          res
        );

        const previousTradeId = await findPreviousTradeId(
          ladderDetails.lad_id,
          ladderDetails?.dataValues?.lad_user_id,
          res
        );

        const previousTrade = await dd_trades.findOne({
          where: {
            trade_id: previousTradeId,
          },
          raw: true,
          order: [["trade_id", "DESC"]],
        });

        let orderTradeObject = {
          ot_order_type: "BUY",
          ot_order_status: "OPEN",
          ot_user_id: ladderDetails?.dataValues?.lad_user_id,
          ot_position_id: ladderDetails.lad_position_id,
          ot_ladder_id: ladderDetails.lad_id,
          ot_automated: 1,
          ot_trade_execution_price: null,
          ot_trading_mode: ladderDetails.lad_trading_mode,
          ot_trade_units: previousTrade.trade_unsettled_trade_units,
          ot_order_units: units,
          ot_trade_order_units: units,
          ot_trade_buy_price: buyOrderObject.order_open_price,
          ot_order_closed_units: 0,
          ot_cash_gain: 0,
          ot_realized_profit: 0,
          ot_exchange: ladderDetails.lad_exchange,
        };

        if (buyorderDetails && buyorderDetails?.createOrderList.length > 0) {
          orderTradeObject.ot_order_id = buyorderDetails.createOrderList[0].order_id;
          await createOrderTrades(orderTradeObject, ladderDetails.lad_trading_mode, res);
        }
      }

      isNoFollowUpOrder = false;
    }

    successResponse(res, 200, "Successfully created partial order");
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
const downloadExecutedOrderCSV = async (req, res) => {
  try {
    const user_id = convertToUnits(req.params.id);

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
    const user_id = convertToUnits(req.params.id);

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
    return errorResponse(res, 500, error.message, error);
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
};
