const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { Sequelize, Op } = require("sequelize");
const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const { findTickerPriceByLadIdFromDB } = require("../reuse/reusableMethods");
const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { create_user_activity } = require("../activity/activityMethods");
const {
  executePartialBuyOrder,
  executePartialSellOrder,
} = require("../order/fomoOrderMethods");
const { sequelizeInstance } = require("../../util/database");
const {
  checkAngelOneCashDetails,
} = require("../brokerApis/angelOneApis/angelOneMethods");
const {
  createRealTradingOrder,
} = require("../websocket/angelOneWebSocket/brokerWebSocketController");
const TradingService = require("../../broker/tradingService");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { getUserSimulatedPrice, getLatestStockPrice } = require("../stock/stockMethods");
const { dd_stock } = require("../../models/stock/stockModel");

const addFomoCash = async function (req, res) {
  try {
    const lad_user_id = req.userId;
    const {
      new_cash_added,
      stocks_to_be_bought,
      new_initial_buy_quantity,
      new_order_size,
      new_step_size,
      new_cash_needed,
      lad_id,
      time,
    } = req.body;

    const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, {
      raw: true,
      attributes: ["lad_ticker_id", "lad_trading_mode", "lad_current_status"],
    });

    if (ladderDetails.lad_current_status == "MODIFIED") {
      throw new BadRequestError("Can not place order of modified ladder, your order is already placed")
    }
    const account_details = await dd_user_account_details.findOne({
      where: {
        account_user_id: lad_user_id,
        account_trading_mode: ladderDetails.lad_trading_mode,
        isAccountDetailsDeleted: false,
      },
    });

    const orderDetails = await dd_orders.findOne({
      where: {
        order_user_id: lad_user_id,
        order_ladder_id: lad_id,
        order_follow_up: "ADD_CASH",
        order_status: "OPEN",
        isDeletedOrders: false,
      },
    });

    if (orderDetails) {
      throw new BadRequestError("Buy order already placed for add-cash to ladder")
    }

    console.log("account_details", account_details);

    let currentPrice = null;
    if (ladderDetails.lad_trading_mode == "REAL") {
      const user = { broker: "AngelOne", userId: lad_user_id };
      const traTradingService = await TradingService.create(user);
      const ltp_data = await traTradingService.getLatestPrice(
        ladderDetails.lad_ticker_id
      );
      currentPrice = convertToCurrency(ltp_data.ltp);
      if (new_cash_added > account_details.account_unallocated_cash) {
        throw new BadRequestError(
          "Cash Added should be smaller than Unallocated cash"
        );
      }
    }
    else if (ladderDetails.lad_trading_mode == "SIMULATION-PAPER") {
      currentPrice = await getUserSimulatedPrice(ladderDetails.lad_ticker_id, lad_user_id);
      if (new_cash_added > account_details.account_unallocated_cash) {
        throw new BadRequestError(
          "Cash Added should be smaller than Unallocated cash"
        );
      }
    }
    else if (ladderDetails.lad_trading_mode == "REALTIME-PAPER") {
      const stockDetails = await dd_stock.findOne({ attributes: ["ticker_id", "ticker_name", "ticker_exchange"], where: { ticker_id: ladderDetails.lad_ticker_id }, raw: true });
      const tickerDetails = { tickerId: ladderDetails.lad_ticker_id, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
      currentPrice = await getLatestStockPrice(tickerDetails);
      if (new_cash_added > account_details.account_unallocated_cash) {
        throw new BadRequestError(
          "Cash Added should be smaller than Unallocated cash"
        );
      }
    }

    await executePartialBuyOrder(
      new_cash_added,
      lad_id,
      lad_user_id,
      currentPrice,
      new_initial_buy_quantity,
      stocks_to_be_bought,
      new_cash_needed,
      new_step_size,
      new_order_size,
      time * 60,
      res
    );

    await successResponse(
      res,
      200,
      "Sucessfully placed a buy order to add cash"
    );
  } catch (error) {
    const userId = req.params.id;
    await create_user_activity(
      "Error from addFomoCash function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(res, error, req.url);
  }
};

const withdrawFomoCash = async function (req, res) {
  try {
    const lad_user_id = req.userId;
    const {
      new_cash_withdraw,
      stocks_to_be_sold,
      new_initial_buy_quantity,
      new_order_size,
      new_step_size,
      new_cash_needed,
      lad_id,
      time,
    } = req.body;

    const ladderDetails = await dd_ladders_implementation.findByPk(lad_id, {
      raw: true,
      attributes: ["lad_ticker_id", "lad_trading_mode", "lad_current_status"],
    });

    if (ladderDetails.lad_current_status == "MODIFIED") {
      throw new BadRequestError("Can not place order of modified ladder, your order is already placed")
    }

    const orderDetails = await dd_orders.findOne({
      where: {
        order_user_id: lad_user_id,
        order_ladder_id: lad_id,
        order_follow_up: "WITHDRAW_CASH",
        order_status: "OPEN",
        isDeletedOrders: false,
      },
    });

    if (orderDetails) {
      throw new BadRequestError("Sell order already placed for withdraw-cash to ladder")
    }

    let currentPrice = null;
    if (ladderDetails.lad_trading_mode == "REAL") {
      const user = { broker: "AngelOne", userId: lad_user_id };
      const traTradingService = await TradingService.create(user);
      const ltp_data = await traTradingService.getLatestPrice(
        ladderDetails.lad_ticker_id
      );
      currentPrice = convertToCurrency(ltp_data.ltp);
    }
    else if (ladderDetails.lad_trading_mode == "SIMULATION-PAPER") {
      currentPrice = await getUserSimulatedPrice(ladderDetails.lad_ticker_id, lad_user_id);
    }
    else if (ladderDetails.lad_trading_mode == "REALTIME-PAPER") {
      const stockDetails = await dd_stock.findOne({ attributes: ["ticker_id", "ticker_name", "ticker_exchange"], where: { ticker_id: ladderDetails.lad_ticker_id }, raw: true });
      const tickerDetails = { tickerId: ladderDetails.lad_ticker_id, ticker: stockDetails.ticker_name, exchange: stockDetails.ticker_exchange }
      currentPrice = await getLatestStockPrice(tickerDetails);
    }

    await executePartialSellOrder(
      new_cash_withdraw,
      lad_id,
      lad_user_id,
      currentPrice,
      new_initial_buy_quantity,
      stocks_to_be_sold,
      new_cash_needed,
      new_step_size,
      new_order_size,
      time * 60,
      res
    );

    successResponse(res, 200, "Successfully withdrawn your cash from a ladder");
  } catch (error) {
    const userId = req.params.id;
    await create_user_activity(
      "Error from withdrawFomoCash function",
      userId,
      null,
      { error: error.message },
      "Logging Bugs",
      4,
      null,
      res
    );
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while updating withdraw FOMO cash."
      ),
      req.url
    );
  }
};

const checkIsBrokerHasEnoughCash = async (new_cash_added, userId) => {
  try {
    const user = { broker: "AngelOne", userId: userId };
    const traTradingService = await TradingService.create(user);
    const fundsAndMarginData = await traTradingService.getFundsAndMargin();

    console.log("fundsAndMarginData", fundsAndMarginData);

    let availableCashInBrokerAccount = convertToCurrency(
      fundsAndMarginData.availablecash
    );

    const ladderList = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        lad_deleted: { [Op.eq]: 0 },
        lad_trading_mode: "REAL",
        isDeleteLadImp: false,
      },
      raw: true,
    });

    if (ladderList.length > 0) {
      for (const ladderDetails of ladderList) {
        ladderDetails.lad_initial_buy_executed; // false mean initial buy not executed
        if (ladderDetails.lad_initial_buy_executed == true) {
          const holdingOrder = await dd_orders.findOne({
            attributes: ["order_id", "order_open_price", "order_units"],
            where: {
              order_type: "BUY",
              order_status: "OPEN",
              order_trading_mode: "REAL",
              isDeletedOrders: false,
              order_follow_up: "Cash_holding_order",
              order_ladder_id: ladderDetails.lad_id,
            },
            raw: true,
          });

          console.log("__holdingOrder", holdingOrder);

          if (holdingOrder) {
            const holdingOrderValue =
              convertToCurrency(holdingOrder.order_open_price) *
              convertToUnits(holdingOrder.order_units);
            availableCashInBrokerAccount =
              availableCashInBrokerAccount - holdingOrderValue;
          }

          const replicateOrderList = await dd_orders.findAll({
            attributes: ["order_id", "order_open_price", "order_units"],
            where: {
              order_type: "BUY",
              order_status: "OPEN",
              order_trading_mode: "REAL",
              isDeletedOrders: false,
              order_follow_up: "replicate_trade_no_follow_up",
            },
            raw: true,
          });

          if (replicateOrderList.length > 0) {
            for (const replicateOrder of replicateOrderList) {
              const replicateOrderValue =
                convertToCurrency(replicateOrder.order_open_price) *
                convertToUnits(replicateOrder.order_units);
              availableCashInBrokerAccount =
                availableCashInBrokerAccount - replicateOrderValue;
            }
          }
        } else {
          if (holdingOrder) {
            availableCashInBrokerAccount =
              availableCashInBrokerAccount -
              convertToCurrency(ladderDetails.lad_cash_allocated);
          }
        }
      }
    }

    console.log("availableCashInBrokerAccount", availableCashInBrokerAccount);

    const availableCash = availableCashInBrokerAccount;
    if (convertToCurrency(availableCash) < convertToCurrency(new_cash_added)) {
      throw new BadRequestError(
        `Cash must be less than or equal to the ${availableCash}.`
      );
    }
  } catch (error) {
    throw error;
  }
};

module.exports = {
  addFomoCash,
  withdrawFomoCash,
};
