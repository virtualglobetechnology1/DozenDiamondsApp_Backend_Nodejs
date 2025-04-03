
const {
  errorResponse,
  successResponse,
  BadRequestError,
} = require("../errorhandler/responseHandler.js");
const { convertToUnits } = require("../reuse/conversion.js");
const nodemailer = require("../nodemailer.js");
const { dd_registrations } = require("../../util/associations.js");
const { Op } = require("sequelize");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const { dd_user_account_details } = require("../../models/userAcount/userAccountModel.js");
const { dd_trades } = require("../../models/trade/tradeModels.js");
const { dd_positions } = require("../../models/position/positionModels.js");
const { dd_user_stock } = require("../../models/stock/userStocksModel.js");
const { customCsvFunctionForBackupUsersTbl } = require("./adminMethods.js");

const backupTableById = async (req, res) => {
  try {
    const userId = req?.body?.userId;

    if (!userId) {
      throw new BadRequestError("userId is required...")
    }

    const backupLadder = await dd_ladders_implementation.findAll({ where: { lad_user_id: userId, isDeleteLadImp: false }, raw: true });
    const backupAccount = await dd_user_account_details.findAll({ where: { account_user_id: userId, isAccountDetailsDeleted: false }, raw: true });
    const backupOrders = await dd_orders.findAll({ where: { order_user_id: userId, isDeletedOrders: false }, raw: true });
    const backupTrades = await dd_trades.findAll({ where: { trade_user_id: userId, isDeleteTrade: false }, raw: true });
    const backupPosition = await dd_positions.findAll({ where: { postn_user_id: userId, isDeletedPosition: false }, raw: true });
    const backupUserStock = await dd_user_stock.findAll({ where: { user_id: userId, isDeleteUserStock: false }, raw: true });
    const userDetails = await dd_registrations.findOne({ where: { reg_id: userId }, raw: true, attributes: ["reg_username"] });

    // backup ladder order account trades position
    const accountData = backupAccount.map((account, index) => {
      account.sr_no = index + 1;
      return account;
    });

    const ladderData = backupLadder.map((ladder, index) => {
      ladder.sr_no = index + 1;
      return ladder;
    });
    const ordersData = backupOrders.map((order, index) => {
      order.sr_no = index + 1;
      return order;
    });
    const tradesData = backupTrades.map((trade, index) => {
      trade.sr_no = index + 1;
      return trade;
    });
    const positionData = backupPosition.map((postn, index) => {
      postn.sr_no = index + 1;
      return postn;
    });

    const userStockData = backupUserStock.map((user_stock, index) => {
      user_stock.sr_no = index + 1;
      return user_stock;
    });
    // const finalResult = [ accountData, ladderData, ordersData, tradesData, positionData, userStockData]
    const finalResult = [
      { title: "User Account", data: accountData },
      { title: "Ladder data", data: ladderData },
      { title: "Order data", data: ordersData },
      { title: "Trade data", data: tradesData },
      { title: "Position data", data: positionData },
      { title: "User stocks data", data: userStockData },
    ]

    const csv_name = `Backing up ${userDetails.reg_username} table data at ${new Date().toLocaleString()}`;;

    await customCsvFunctionForBackupUsersTbl(finalResult, userId, csv_name, res);
    return successResponse(res, 200, `${userDetails.reg_username} data backup successfully`);

  } catch (err) {
    // console.log(err);
    errorResponse(res, 500, err.message, err);
  }
};

module.exports = { backupTableById };
