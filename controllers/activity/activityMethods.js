const { dd_orders } = require("../../models/order/orderModel");

const { dd_user_activity } = require("../../models/Activity/activityModel");
const {
  errorResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { currentTime } = require("../../helpers/moment");
const {
  dd_registrations,
  dd_user_configurations,
} = require("../../util/associations");
const { web_personal } = require("../../models/web/webNotifyAboutModel");
const {
  ddUserActivityWebSocket,
} = require("../websocket/internalWebSocketController");
const { userActivityWs } = require("../websocket/webSocketInitializer");
const {
  sendWhatsAppMessage,
} = require("../../helpers/whatsApp/whatsAppApiHelper");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const createOrderExecuteActivity = async (orderId, orderType, res) => {
  try {
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });

    let type = `${orderType} Trade Execute`;
    let jsonData = {};
    jsonData.trade_execution_price = orderDetails.order_execution_price;
    jsonData.ticketNumber = 0;
    jsonData.buyQuantity = orderDetails.order_closed_units;

    await create_user_activity(
      `${orderDetails.order_stock_name} ${orderType} Trade Closed.`,
      orderDetails.order_user_id,
      orderDetails.order_ladder_id,
      jsonData,
      type,
      1,
      null,
      res
    );
  } catch (error) {
    // console.log("createOrderExecuteActivity", createOrderExecuteActivity);
    return errorResponse(res, 500);
  }
};

const create_user_activity = async (
  title,
  userID,
  ladId,
  jsonData,
  actType,
  act_level,
  act_title_color,
  res,
  threadId = null
) => {
  try {
    let data = {};
    data.act_message_title = title;
    data.act_user_id = userID;

    const userDetails = await dd_registrations.findByPk(userID, {
      attributes: ["reg_username"],
      raw: true,
    });

    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: { reg_id: userID },
      raw: true,
    });

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userID, trading_mode: tradingMode?.trading_mode || "" },
    });

    data.act_message_subtitle = JSON.stringify(jsonData);
    data.act_type = actType;
    data.act_lad_id = ladId;
    data.activity_trading_mode = tradingMode?.trading_mode || "";
    data.act_title_color = act_title_color || "#4CAF50";
    data.act_level = act_level;
    data.recent_run = recentRun?.dataValues?.recent_run_id;
    data.threadId = threadId;
    
    let userActivityData = await dd_user_activity.create(data);

    // sendWhatsAppMessage("918600264697", {...data,username:userDetails.reg_username});
    //  console.log(userActivityWs,"userActivityWs");

    if (userActivityWs && userActivityWs.clients.size > 0) {
      ddUserActivityWebSocket(userActivityWs);
    } else {
      console.log("No active WebSocket clients to notify.");
    }
    let result = userActivityData.get({ plain: true });

    result.createdAt = currentTime();
  } catch (error) {
    console.log("error-inside activity methods", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while creating user activity."
      )
    );
  }
};
module.exports = { createOrderExecuteActivity, create_user_activity };
