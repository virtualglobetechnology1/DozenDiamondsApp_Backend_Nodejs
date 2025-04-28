const { dd_orders } = require("../../models/order/orderModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const {
  successResponse,
  errorResponse,
  InternalServerError,
  NotFoundError,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");
const { getCurrentPrice } = require("../reuse/reusableMethods");
const {
  fetchAllOpenOrder,
  executeOrderForSimulation,
} = require("../order/orderMethods");
const { processOrderTrade } = require("./tradeMethods");
const { simulatedBroker } = require("../broker/simulatedBrokerMethods");
const {
  createOrder,
  updateOrderStatusParameters,
} = require("../order/orderMethods");
const { convertToCurrency } = require("../reuse/conversion");
const { create_user_activity } = require("../activity/activityMethods");
const nodemailer = require("../nodemailer");
const {
  calculateCashGain,
  calculateExtraCashGenerated,
} = require("../calculations/calculations");
const { dd_registrations } = require("../../util/associations");

const fetchAllUnsettledTradesPostMethod = async (req, res) => {
  try {
    const tickerName = req.body.ticker_name;
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    let tradeDetails = {};
    if (tickerName == null) {
      tradeDetails = await dd_trades.findAll({
        where: {
          trade_user_id: userId,
          trade_status: "UNSETTLED",
          trade_trading_mode: tradingMode,
          isDeleteTrade: false,
        },
        raw: true,
      });
    } else {
      tradeDetails = await dd_trades.findAll({
        where: {
          trade_user_id: userId,
          trade_status: "UNSETTLED",
          trade_trading_mode: tradingMode,
          isDeleteTrade: false,
        },
        raw: true,
      });
    }

    for (let trade of tradeDetails) {
      let orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_ladder_id: trade.trade_ladder_id,
          isDeletedOrders: false,
        },
      });
      //find current price and store in order object
      if (orderList.length === 0) {
        orderList = await dd_orders.findAll({
          where: {
            order_user_id: userId,
            order_status: "OPEN",
            order_trading_mode: tradingMode,
            order_position_id: trade.trade_position_id,
            isDeletedOrders: false,
          },
        });
      }
      console.log("orderList -- ", orderList);
      for (let order of orderList) {
        trade.order_follow_up = order.order_follow_up;
      }
      trade.current_price = await getCurrentPrice(
        trade.trade_ticker_id,
        userId,
        tradingMode
      );
    }
    return successResponse(res, 200, "Success", tradeDetails);
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching All Unsettled Trades."
      ),
      req.url
    );
  }
};

const fetchAllUnsettledTrades = async (req, res) => {
  try {
    const userId = convertToUnits(req.params.id);
    const tradingMode = req.current_trading_mode;
    const tradeDetails = await dd_trades.findAll({
      where: {
        trade_user_id: userId,
        trade_status: "UNSETTLED",
        trade_trading_mode: tradingMode,
        isDeleteTrade: false,
      },
      raw: true,
    });

    for (let trade of tradeDetails) {
      let orderList = await dd_orders.findAll({
        where: {
          order_user_id: userId,
          order_status: "OPEN",
          order_trading_mode: tradingMode,
          order_ladder_id: trade.trade_ladder_id,
          isDeletedOrders: false,
        },
      });
      //find current price and store in order object
      if (orderList.length === 0) {
        orderList = await dd_orders.findAll({
          where: {
            order_user_id: userId,
            order_status: "OPEN",
            order_trading_mode: tradingMode,
            order_position_id: trade.trade_position_id,
            isDeletedOrders: false,
          },
        });
      }
      console.log("orderList -- ", orderList);
      for (let order of orderList) {
        trade.order_follow_up = order.order_follow_up;
      }
      trade.current_price = await getCurrentPrice(
        trade.trade_ticker_id,
        userId,
        tradingMode
      );
    }
    return successResponse(res, 200, "Success", tradeDetails);
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while fetching All Unsettled Trades."
      ),
      req.url
    );
  }
};

const replicateTradeController = async function (req, res) {
  try {
    const { id } = req.params;
    const trade_user_id = id;
    const { trade_id, unit, follow_up_price } = req.body;

    const trade = await dd_trades.findOne({
      where: {
        trade_id: trade_id,
        trade_user_id: trade_user_id,
      },
      attributes: [
        "trade_ladder_id",
        "trade_status",
        "trade_execution_price",
        "trade_realized_profit",
        "trade_ticker",
      ],
    });

    if (!trade) {
      return errorResponse(
        res,
        new NotFoundError(
          "Trade not found",
          404,
          "The requested trade does not exist."
        ),
        req.url
      );
    }

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: trade.trade_ladder_id,
      },
      attributes: [
        "lad_position_id",
        "lad_id",
        "lad_initial_buy_price",
        "lad_trading_mode",
        "lad_cash_gain",
        "lad_name",
        "lad_ticker",
        "lad_exchange",
        "lad_ticker_id",
      ],
    });

    const buyOrderObject = {
      order_type: "BUY",
      order_status: "OPEN",
      order_user_id: trade_user_id,
      order_position_id: ladderDetails.lad_position_id,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: unit,
      order_cash_gain: ladderDetails.lad_cash_gain,
      order_ladder_name: ladderDetails.lad_name,
      order_open_price: trade.trade_execution_price,
      order_closed_units: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: trade.trade_ticker,
      order_follow_up: "replicate_trade_no_follow_up",
      manual_order_trade_id: trade_id,
      follow_up_price: follow_up_price,
      previous_ladder_order_id: null,
    };
    const buyOrderDetails = await createOrder(
      buyOrderObject,
      ladderDetails.lad_trading_mode,
      res
    );

    type = `Open Order`;
    jsonData = {};
    jsonData.buy_entry = convertToCurrency(buyOrderObject.order_open_price);
    jsonData.buyQuantity = convertToUnits(buyOrderObject.order_units);

    await create_user_activity(
      `${buyOrderObject.order_stock_name} Replicate Buy Order Created. ${buyOrderDetails.createOrderList[0].order_id}`,
      buyOrderObject.order_user_id,
      buyOrderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );

    const openOrderList = await dd_orders.findAll({
      where: {
        order_user_id: trade_user_id,
        order_status: "OPEN",
        order_trading_mode: ladderDetails.lad_trading_mode,
        order_follow_up: "replicate_trade_no_follow_up",
        isDeletedOrders: false,
      },
      raw: true,
    });

    const initialBuy = false;
    await executeOrderForSimulation(
      openOrderList,
      initialBuy,
      res,
      trade_user_id,
      ladderDetails.lad_trading_mode
    );

    return successResponse(res, 200, "Success", {
      success: {
        description: "Replica Trade Successfully Done.",
        suggestion: "No further action is required.",
      },
    });
  } catch (error) {
    console.log("tradeResponse", error);
    return errorResponse(
      res,
      new InternalServerError(
        "Server error",
        500,
        "Failed to create audit log."
      ),
      req.url
    );
  }
};

const reduceTradeController = async function (req, res) {
  try {
    const { id } = req.params;
    const trade_user_id = id;
    const { trade_id, unit, price } = req.body;

    const trade = await dd_trades.findOne({
      where: {
        trade_id: trade_id,
        trade_user_id: trade_user_id,
      },
      attributes: [
        "trade_ladder_id",
        "trade_status",
        "trade_execution_price",
        "trade_realized_profit",
        "trade_ticker",
      ],
    });

    if (!trade) {
      return errorResponse(
        res,
        new BadRequestError(
          "Trade not found",
          400,
          "The requested trade does not exist."
        ),
        req.url
      );
    }

    const ladderDetails = await dd_ladders_implementation.findOne({
      where: {
        lad_id: trade.trade_ladder_id,
      },
      attributes: [
        "lad_position_id",
        "lad_id",
        "lad_initial_buy_price",
        "lad_trading_mode",
        "lad_cash_gain",
        "lad_name",
        "lad_ticker",
        "lad_exchange",
        "lad_ticker_id",
      ],
    });

    console.log("trade_id, unit, price", trade_id, unit, price);

    const sellOrderObject = {
      order_type: "SELL",
      order_status: "OPEN",
      order_ladder_name: ladderDetails.lad_name,
      order_user_id: trade_user_id,
      order_position_id: ladderDetails.lad_position_id,
      order_ladder_id: ladderDetails.lad_id,
      order_automated: 1,
      order_trading_mode: ladderDetails.lad_trading_mode,
      order_units: -unit,
      order_cash_gain: 0,
      order_open_price: price,
      order_closed_units: 0,
      order_realized_profit: 0,
      order_exchange: ladderDetails.lad_exchange,
      order_ticker_id: ladderDetails.lad_ticker_id,
      order_stock_name: trade.trade_ticker,
      order_follow_up: "reduce_trade_no_follow_up",
      manual_order_trade_id: trade_id,
      previous_ladder_order_id: null,
    };

    // create sell order
    const sellOrderDetails = await createOrder(
      sellOrderObject,
      ladderDetails.lad_trading_mode,
      res
    );

    type = `Open Order`;
    jsonData = {};
    jsonData.sell_entry = convertToCurrency(sellOrderObject.order_open_price);
    jsonData.sellQuantity = convertToUnits(sellOrderObject.order_units);

    await create_user_activity(
      `${sellOrderObject.order_stock_name} Reduce Sell Order Created. ${sellOrderDetails.createOrderList[0].order_id}`,
      sellOrderObject.order_user_id,
      sellOrderObject.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );

    const openOrderList = await fetchAllOpenOrder(
      trade_user_id,
      ladderDetails.lad_trading_mode
    );

    const initialBuy = false;
    await executeOrderForSimulation(
      openOrderList.orderList,
      initialBuy,
      res,
      trade_user_id,
      ladderDetails.lad_trading_mode
    );

    res.status(200).send({
      status: true,
      message: "Success",
      success: {
        description: "Reduce Trade Successfully Done.",
        suggestion: "No further action is required.",
      },
    });
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError("Server error", 500, "Failed to reduce Trade."),
      req.url
    );
  }
};

const downloadTradeCsv = async (req, res) => {
  try {
    let tradeData = await dd_trades.findAll({
      attributes: [
        "trade_status",
        "trade_type",
        "trade_position_id",
        "trade_ladder_id",
        "trade_total_units",
        "trade_execution_price",
        "trade_automated",
        "trade_cash_gain",
        "trade_realized_profit",
        "trade_previous_trade_id",
        "trade_ticker_id",
        "trade_ticker",
        "trade_unsettled_trade_units",
        "trade_extra_cash_generated",
      ],
      where: {
        trade_user_id: req.params.id,
        trade_trading_mode: req.current_trading_mode,
        isDeleteTrade: false,
      },
      raw: true,
    });

    if (tradeData.length === 0) {
      return errorResponse(
        res,
        new NotFoundError(
          "No Trade data available to generate a CSV file.",
          404,
          "Please ensure that your search criteria are correct or that the trade data exists. If you need assistance with creating trade data or have any queries, please contact support."
        ),
        req.url
      );
    }

    console.log(tradeData, "tradeData");

    let filteredCsvTradeData = tradeData.map((trade, index) => ({
      No: index + 1,
      Trade_Ticker: trade.trade_ticker,
      Trade_Status: trade.trade_status,
      Trade_Type: trade.trade_type,
      Trade_Position_ID: trade.trade_position_id,
      Trade_Ladder_ID: trade.trade_ladder_id,
      Trade_Total_Units: trade.trade_total_units,
      Trade_Execution_Price: trade.trade_execution_price,
      Trade_Cash_Gain: trade.trade_cash_gain ? trade.trade_cash_gain : "0.00",
      Trade_Realized_Profit: trade.trade_realized_profit
        ? trade.trade_realized_profit
        : "0.00",
      Trade_Unsettled_Units: trade.trade_unsettled_trade_units,
      Trade_Extra_Cash_Generated: trade.trade_extra_cash_generated,
    }));

    const userDetails = await dd_registrations.findOne({
      where: { reg_id: req.params.id },
      raw: true,
    });

    if (!userDetails) {
      return errorResponse(
        res,
        new NotFoundError(
          "User not found",
          404,
          "Please ensure that the user ID is correct or that the user exists. If you need assistance with creating a user or have any queries, please contact support."
        ),
        req.url
      );
    }

    let emailSubject = "User-Open-Order-CSV";
    let fileName = `${userDetails.reg_username}-Open-Order`;
    let selectedTemplate = "analytics";
    let userData = {
      email: userDetails.reg_email,
      name: userDetails.reg_username,
      message: `A CSV document is attached containing user open order records.
                  Thank you for choosing our services. If you have any questions or require further assistance, please do
                  not hesitate to contact us.`,
    };
    if (filteredCsvTradeData.length == 0) {
      return errorResponse(
        res,
        new BadRequestError(
          "No order data found",
          400,
          "We could not find any order data matching your request."
        ),
        req.url
      );
    }
    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123",
      },
    ];
    nodemailer.nodemailer(
      filteredCsvTradeData,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );

    return successResponse(
      res,
      200,
      "The Trade CSV file has been generated and sent to your email.",
      {
        description:
          "The CSV file containing your requested Trade data has been successfully created and emailed to you.",
        suggestion:
          "Please check your email to download and review the CSV file.",
      }
    );
  } catch (err) {
    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred on the server.",
        500,
        "Failed to download CSV file."
      ),
      req.url
    );
  }
};

module.exports = {
  fetchAllUnsettledTrades,
  replicateTradeController,
  reduceTradeController,
  downloadTradeCsv,
  fetchAllUnsettledTradesPostMethod,
};
