const { Op } = require("sequelize");
const {
  user_activity,
  dd_user_activity,
} = require("../../models/Activity/activityModel.js");
const { user_ladder } = require("../../models/ladder/laddermodel.js");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels.js");
const {
  open_order_buy,
} = require("../../models/openOrder/openOrderBuyModel.js");
const {
  open_order_sell,
} = require("../../models/openOrder/openOrderSellModel.js");
const { dd_orders } = require("../../models/order/orderModel.js");
const { position } = require("../../models/position/positionModel.js");
const { dd_positions } = require("../../models/position/positionModels.js");
const { dd_trades } = require("../../models/trade/tradeModels.js");

const {
  dd_registrations,
  dd_user_configurations,
} = require("../../util/associations.js");

module.exports = {
  checkCsvStatus: async (userId) => {
    try{
    const isAbleToSendPositionCsv = await dd_positions.findAll({
      where: {
        postn_user_id: userId,
        postn_position_status: "OPEN",
        isDeletedPosition: false,
      },
      raw: true,
    });
    const isAbleToSendLadderCsv = await dd_ladders_implementation.findAll({
      where: { lad_user_id: userId, lad_deleted: 0, isDeleteLadImp: false },
      raw: true,
    });

    const isAbleToSendtradeCsv = await dd_trades.findAll({
      where: {
        trade_user_id: userId,
        trade_unsettled_trade_units: { [Op.gt]: 0 },
        isDeleteTrade: false,
      },
      raw: true,
    });
    const isAbleToSendOpenBuyOrdersCsv = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_status: "CLOSED",
        isDeletedOrders: false,
      },
      raw: true,
    });
    const isAbleToSendActivityCsv = await dd_user_activity.findAll({
      where: { act_user_id: userId, isDeleteUserActivity: false },
      raw: true,
    });

    console.log("isAbleToSendActivityCsv",isAbleToSendActivityCsv)
    return {
      isAbleToSendCsv: {
        position: isAbleToSendPositionCsv.length == 0 ? false : true,
        trade: isAbleToSendtradeCsv.length == 0 ? false : true,
        ladder: isAbleToSendLadderCsv.length == 0 ? false : true,
        open_order: isAbleToSendOpenBuyOrdersCsv.length == 0 ? false : true,
        activity: isAbleToSendActivityCsv.length == 0 ? false : true,
      },
    };
  }catch(err){
    console.log(err);
    throw err;
  }
  },
  checkTradingMode: async (userId) => {
    try {
      const tradingModeData = await dd_user_configurations.findOne({
        attributes: ["trading_mode"],
        where: { reg_id: userId },
        raw: true,
      });

      console.log("tradingModeData");

      return {
        currentTradingStatus: tradingModeData.trading_mode,
      };
    } catch (err) {
      console.log(err);
    }
  },
  checkTradingStatus: async (userId) => {
    try {
      const tradingStatusData = await dd_registrations.findOne({
        attributes: ["reg_trading_status"],
        where: { reg_id: userId },
        raw: true,
      });

      console.log("tradingStatusData");

      return {
        isStartTradingOn: tradingStatusData.reg_trading_status,
      };
    } catch (err) {
      console.log(err);
    }
  },
  checkIsAnyLadderActive: async (userId, tradingMode) => {
    try {
      const userLadders = await dd_ladders_implementation.findAll({
        where: {
          lad_user_id: userId,
          lad_status: "ACTIVE",
          lad_deleted: 0,
          isDeleteLadImp: false,
          lad_trading_mode: tradingMode,
        },
        raw: true,
      });
      let flag = false;
      if (userLadders.length != 0) {
        flag = true;
      }
      return {
        anyLadderActive: flag,
      };
    } catch (err) {
      console.log(err);
    }
  },
  checkAnyLadderExists: async (userId, tradingMode) => {
    try {
      const userLadders = await dd_ladders_implementation.findOne({
        where: {
          lad_user_id: userId,
          lad_deleted: 0,
          isDeleteLadImp: false,
          lad_trading_mode: tradingMode,
        },
      });
      return { anyLadderExists: !!userLadders };
    } catch (error) {
      console.error("Error checking if any ladder exists:", error);
      return { anyLadderExists: false };
    }
  },
};
