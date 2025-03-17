const { Sequelize, Op } = require("sequelize");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_trades } = require("../../models/trade/tradeModels");
const { dd_user_account_details } = require("../../models/userAcount/userAccountModel");
const { errorResponse } = require("../errorhandler/responseHandler");
const { getPositionValueRequiredParameterList } = require("../position/positionMethods");
const { getSimulatedCurrentPriceWithTickerAndTickerId } = require("../reuse/reusableMethods");
const { getLtpStockListByTokenSymbols } = require("../smartAPIs/smartApiFunctions");
const { getUnrealizedProfitRequiredParameterList } = require("../trade/tradeMethods");
const { convertToCurrency } = require("../reuse/conversion");
const { dd_positions } = require("../../models/position/positionModels");

const getTickerPriceByTickerId = (currenPriceParameterList, postn_ticker_id) => {
  for (let ticker of currenPriceParameterList) {
    if (ticker.us_ticker_id == postn_ticker_id) {
      return ticker.us_simulated_price;
    }
  }
}

const calculateUserAccountDetails = async (userId, tradingMode, customer_name) => {
  try {
    console.log("tradingMode here", tradingMode);
    console.log("userId", userId);
    let accountDetails = await dd_user_account_details.findOne({
      attributes: [
        ["account_funds_in_play", "fundsInPlay"],
        ["account_cash_for_new_ladders", "cash_for_new_ladder"],
        ["account_cash_needed_for_active_ladders", "cash_needed"],
        ["account_unallocated_cash", "unallocated_cash"],
        ["account_extra_cash_left", "extra_cash_left"],
        ["account_extra_cash_generated", "extra_cash_generated"],
      ],
      where: { account_user_id: userId, account_trading_mode: tradingMode, isAccountDetailsDeleted: false },
      raw: true,
    });

    if (!accountDetails) {
      return null;
    }
    accountDetails.customer_name = customer_name;
    const position_value_required_parameters =await dd_positions.findAll({ attributes: ['postn_id', "postn_total_quantity", "postn_ticker", "postn_ticker_id", "postn_user_id", "postn_cash_left"], where: { postn_user_id: userId, postn_position_status: "OPEN", isDeletedPosition: false, postn_trading_mode: tradingMode }, raw: true })

    const ladderDetails = await dd_ladders_implementation.findOne({
      attributes: [
        [
          Sequelize.fn(
            "SUM",
            Sequelize.where(Sequelize.col("lad_status"), "ACTIVE")
          ),
          "active_count",
        ],
        [
          Sequelize.fn(
            "SUM",
            Sequelize.where(Sequelize.col("lad_status"), "INACTIVE")
          ),
          "inactive_count",
        ],
      ],
      where: {
        lad_user_id: userId,
        lad_trading_mode: tradingMode,
        isDeleteLadImp: false
      },
      raw: true,
    });
    
    const ladderTickerDetails = await dd_ladders_implementation.findOne({
      attributes: [[Sequelize.fn('COUNT', Sequelize.fn('DISTINCT', Sequelize.col('lad_ticker_id'))), 'number_of_stocks']],
      where: {
        lad_user_id: userId,
        lad_trading_mode: tradingMode,
        isDeleteLadImp: false,
        lad_deleted: { [Op.eq]: 0 }
      },
      raw: true,
    });

    accountDetails.number_of_stocks = ladderTickerDetails?.number_of_stocks || 0;

    const activeOpenOrdersCount = await dd_orders.count({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_trading_mode: tradingMode,
        isDeletedOrders: false
      },
      raw: true,
    });
    accountDetails.number_of_orders = convertToCurrency(
      activeOpenOrdersCount || 0
    );

    accountDetails.number_of_ladders = convertToCurrency(ladderDetails?.active_count) || 0 + convertToCurrency(ladderDetails.inactive_count) || 0;

    //find CurrentPrice According to trading mode
    let currenPriceParameterList = [];
    if (true) {
      let tickerList = position_value_required_parameters.map(
        (ele) => {
          return ele.postn_ticker_id;
        }
      );
      currenPriceParameterList =
        await getSimulatedCurrentPriceWithTickerAndTickerId(tickerList, userId, tradingMode);

      accountDetails.position_value = 0
      position_value_required_parameters.forEach(post_val => {
        const price = getTickerPriceByTickerId(currenPriceParameterList, post_val.postn_ticker_id);
        accountDetails.position_value += price * post_val.postn_total_quantity
      });
    } else {
      currenPriceParameterList = await getLtpStockListByTokenSymbols();
    }
    // console.log(accountDetails);
    return accountDetails;
    // return successResponse(res, 200, "Success", accountDetails);
  } catch (error) {
    console.log("error", error);
    // errorResponse(res, 500);
  }
};

module.exports = {
  calculateUserAccountDetails
}


