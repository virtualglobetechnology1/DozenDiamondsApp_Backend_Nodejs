const { dd_orders } = require("../../models/order/orderModel");

const { dd_user_activity } = require("../../models/Activity/activityModel");
const { errorResponse } = require("../errorhandler/responseHandler");
const { currentTime } = require("../../helpers/moment");
const { dd_registrations } = require("../../util/associations");
const { web_personal } = require("../../models/web/webNotifyAboutModel");
const { ddUserActivityWebSocket } = require("../websocket/internalWebSocketController");
const { WebSocket } = require("ws");
const userActivityWs = new WebSocket({noServer: true});
// const userActivityWs = new WebSocket("ws://localhost:8080"); // Use the correct WebSocket server URL

  userActivityWs.on("open", () => {
    console.log("Connected to the WebSocket server.");

});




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
  res
) => {
  try {
    let data = {};
    data.act_message_title = title;
    data.act_user_id = userID;

    data.act_message_subtitle = JSON.stringify(jsonData);
    data.act_type = actType;
    data.act_lad_id = ladId;

    let userActivityData = await dd_user_activity.create(data);
       //  console.log(userActivityWs,"userActivityWs");
       
    
    if (userActivityWs && userActivityWs.clients.size > 0) {
      ddUserActivityWebSocket(userID, userActivityWs);
    } else {
      console.log("No active WebSocket clients to notify.");
    }
    let result = userActivityData.get({ plain: true });

    result.createdAt = currentTime();
    result.updatedAt = currentTime();
  } catch (error) {
    console.log("error-inside activity methods", error.message);
    return errorResponse(res, 500, error);
  }
};
module.exports = { createOrderExecuteActivity, create_user_activity };
