const { sendEmailToDevelopers } = require("../../helpers/emailHelper");
const { currentTime } = require("../../helpers/moment");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_registrations } = require("../../util/associations");

const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");

const fs = require("fs");
const path = require("path");
const checkOrderCreated = async (userId, executedladderId, requestUrl, executedOrderId) => {
  try {
    // console.log("userId, executedladderId", userId, executedladderId)
    // const requestUrl = req.base_url
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: userId },
      raw: true,
    });

    // console.log("userDetails", userDetails)
    //find ladder is exist or not
    const isLadderIdPresent = await dd_ladders_implementation.findOne({
      where: { lad_id: executedladderId },
      raw: true,
    });
    console.log("isLadderIdPresent", isLadderIdPresent);
    //find is open order created or not
    const orderList = await dd_orders.findAll({
      where: {
        order_ladder_id: executedladderId,
        // order_status: "OPEN",
        previous_ladder_order_id: executedOrderId,
        order_user_id: userId,
      },
      raw: true,
    });
    if (orderList.length == 2) {
      const buyOrderDetails = orderList.filter(order => order.order_type == "BUY")
      const sellOrderDetails = orderList.filter(order => order.order_type == "SELL")

      const attachments = [
        {
          filename: "emailVerificationIcon.png",
          path: global.__basedir + "/assets/emailVerificationIcon.png",
          cid: "envelopeLogo@123",
        },
      ];
      let timestamp = currentTime();
      let message = "Everything is working fine";
      let headerMessage = "Order Created";
      let paragaraphMessage0 =
        "The order was successfully created in the Dozen Diamonds system. Below are the details of the successful operation:";
      let paragaraphMessage =
        "The process completed successfully. If you have any additional tasks or require further assistance, please feel free to contact the technical team.";
      sendEmailToDevelopers(
        userDetails.reg_email,
        "cronErrorTemplat",
        `System Notification: No Errors`,
        {
          user: userDetails.reg_username,
          email: userDetails.reg_email,
          errorMessage: message,
          timestamp: timestamp,
          paragaraphMessage: paragaraphMessage,
          paragaraphMessage0: paragaraphMessage0,
          headerMessage: headerMessage,
          additionalDetails: isLadderIdPresent,
          buyOrderDetails: buyOrderDetails.length > 0 ? buyOrderDetails[0]: [],
          sellOrderDetails: sellOrderDetails.length > 0 ? sellOrderDetails[0] : [],
        },
        attachments
      );
      // return successResponse(res, 200, "Everything is working fine",)
    } else {

      const buyOrderDetails = orderList.filter(order => order.order_type == "BUY")
      const sellOrderDetails = orderList.filter(order => order.order_type == "SELL")
      //first check which order is not created
      const hasBuyOrder = orderList.some((order) => order.order_type === "BUY");
      // Check if "SELL" order exists
      const hasSellOrder = orderList.some(
        (order) => order.order_type === "SELL"
      ); //it will return boolean
      //send email to developers this error is happending
      let message = "";
      let headerMessage = "Order Creation Error";
      let paragaraphMessage0 =
        "An issue occurred while attempting to create an order in the Dozen Diamonds system. Below are the details of the error:";
      let paragaraphMessage =
        "Please investigate the issue at your earliest convenience. If further assistance is required, feel free to contact the technical team.";
      if (!hasBuyOrder && !hasSellOrder) {
        message = "BUY and SELL order not created.";
      } else if (!hasSellOrder) {
        message = "SELL order not created.";
      } else if (!hasBuyOrder) {
        message = "BUY order not created.";
      }
      const attachments = [
        {
          filename: "emailVerificationIcon.png",
          path: global.__basedir + "/assets/emailVerificationIcon.png",
          cid: "envelopeLogo@123",
        },
      ];
      let timestamp = currentTime();
      console.log("message", message);
      sendEmailToDevelopers(
        userDetails.reg_email,
        "cronErrorTemplat",
        `Critical Error: Order Not Created`,
        {
          user: userDetails.reg_username,
          email: userDetails.reg_email,
          errorMessage: message,
          timestamp: timestamp,
          paragaraphMessage: paragaraphMessage,
          paragaraphMessage0: paragaraphMessage0,
          headerMessage: headerMessage,
          additionalDetails: isLadderIdPresent,
          buyOrderDetails: buyOrderDetails.length > 0 ? buyOrderDetails[0]: [],
          sellOrderDetails: sellOrderDetails.length > 0 ? sellOrderDetails[0] : [],
        },
        attachments
      );

      // return successResponse(res, 200, "Email Successfully send to developers")
    }
  } catch (error) {
    console.log("error", error);
  }
};

module.exports = { checkOrderCreated };
