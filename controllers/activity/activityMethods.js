const { dd_orders } = require("../../models/order/orderModel");

const {dd_user_activity } = require("../../models/Activity/activityModel")
const { errorResponse } = require("../errorhandler/responseHandler");
const { currentTime } = require("../../helpers/moment");

const createOrderExecuteActivity = async (orderId, orderType, res) => {
  try {
    const orderDetails = await dd_orders.findByPk(orderId, { raw: true });
    //create order execute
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
    console.log("createOrderExecuteActivity", createOrderExecuteActivity);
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

    // console.log(data)

    // data.user_id=parseInt(req.params.id)
    // let userID = parseInt(req.params.id)
    let userActivityData = await dd_user_activity.create(data);
    // let result = { ...userActivityData.dataValues }

    let result = userActivityData.get({ plain: true });

    //Manupilating time
    result.createdAt = currentTime();
    result.updatedAt = currentTime();
    // console.log("Activity-Result==>", result);
    // console.log(typeof(result[0].act_message))
    // return res.status(200).send({data:result , status:true ,message:"Success"})
  } catch (error) {
    console.log("error-inside activity methods", error.message);
    return errorResponse(res, 500, error);
  }
};

module.exports = { createOrderExecuteActivity, create_user_activity };
