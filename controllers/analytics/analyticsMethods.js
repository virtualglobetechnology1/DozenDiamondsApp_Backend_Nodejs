const { Op } = require("sequelize");
const { dd_orders } = require("../../models/order/orderModel.js");
const { dd_registrations } = require("../../util/associations.js");
const { errorResponse } = require("../errorhandler/responseHandler.js");
const { emailService } = require("../../helpers/emailHelper");
const moment = require("moment");
const { convertToCurrency } = require("../reuse/conversion.js");
const { nodemailer } = require("../nodemailer.js");

const getPreviousOrderByStartDate = async (start, stock_name, user_id ,tradingMode) => {
  return await dd_orders.findAll({
    where: {
      order_user_id: user_id,
      order_stock_name: stock_name,
      createdAt: {
        [Op.lte]: start,
      },
      order_trading_mode:tradingMode,
      order_status: "closed",
      order_closed_units: { [Op.ne]: 0 },
      isDeletedOrders: false,
    },
    raw: true,
  });
};

const getFilteredOrderFromStartDateToEndDate = async (
  today,
  start,
  end,
  momentEndDate,
  currentDate,
  stock_name,
  user_id,
  tradingMode
) => {
  return await dd_orders.findAll({
    where: {
      order_user_id: user_id,
      order_stock_name: stock_name,
      createdAt: {
        [Op.gte]: start,
        [Op.lte]: momentEndDate == today ? currentDate : end,
      },
      order_status: "CLOSED",
      order_trading_mode:tradingMode,
      order_closed_units: { [Op.ne]: 0 },
      isDeletedOrders: false,
    },
    raw: true,
  });
};

const customCsvFunction = async (finalResult, userID, csv_name, res) => {
  try {
    const userDetails = await dd_registrations.findOne({
      where: { reg_id: parseInt(userID) },
    });
    let userData = {};
    userData.email = userDetails.reg_email;
    userData.name = userDetails.reg_username;
    userData.message = `A CSV document is attached containing user ${csv_name} records.
                  Thank you for choosing our services. If you have any questions or require further assistance, please do
                  not hesitate to contact us.`;
    console.log(userData);
    const otherAttachments = [
      {
        filename: "csvLogo.png",
        path: global.__basedir + "/assets/csvLogo.png",
        cid: "csvLogo@123",
      },
    ];
    let emailSubject = `User-${csv_name.split("").join("")}-CSV`;
    let fileName = `${userDetails.reg_username}-${csv_name.split("").join("")}`;
    let selectedTemplate = "analytics";
    // console.log("finalResult", finalResult);

    if (finalResult.length == 0) {
      return errorResponse(
        res,
        400,
        `No ${csv_name.toLowerCase()} data found`,
        {
          code: "NO_DATA_FOUND",
          description: `We could not find any ${csv_name.toLowerCase()} data matching your request.`,
          suggestion: "Please contact support for further assistance.",
        }
      );
    }
    nodemailer(
      finalResult,
      emailSubject,
      userData,
      fileName,
      selectedTemplate,
      otherAttachments
    );
  } catch (err) {
    console.log(err);
    res.status(500).send({
      status: false,
      message: "Internal Server Error",
      error: {
        code: "SERVER_ERROR",
        description: "An unexpected error occurred on the server.",
        suggestion:
          "Please try again later or contact support if the issue persists.",
      },
      err: err.message,
    });
  }
};

const getNextClosestSellOrder = (orderDetails, currentIndex) => {
  for (let i = currentIndex + 1; i < orderDetails.length; i++) {
    // Start from the next index
    if (orderDetails[i].order_closed_units < 0) {
      // return { units: orderDetails[i].order_closed_units, index: i, price: orderDetails[i].order_execution_price };
      return true;
    }
  }
  return false; // If no next sell order is found
};

const getClosestBuyOrder = (orderDetails, order_size) => {
  const index = orderDetails.findIndex((order) => order.order_closed_units > 0);
  if (index !== -1) {
    if (orderDetails[index].order_closed_units > order_size) {
      if (getNextClosestSellOrder(orderDetails, index)) {
        console.log(
          "I came orderDetails[index].order_closed_units",
          orderDetails[index].order_closed_units
        );
        for (let i = index + 1; i < orderDetails.length; i++) {
          if (orderDetails[i].order_closed_units > 0) {
            return {
              units: orderDetails[i].order_closed_units,
              index: i,
              price: orderDetails[i].order_execution_price,
            };
          }
        }
      } else {
        return false;
      }
    }
    return {
      units: orderDetails[index].order_closed_units,
      index,
      price: orderDetails[index].order_execution_price,
    };
  }
  return false;
};

const getPreviousClosestSellOrder = (orderDetails, currentIndex) => {
  for (let i = currentIndex - 1; i >= 0; i--) {
    if (orderDetails[i].order_closed_units < 0) {
      return {
        units: orderDetails[i].order_closed_units,
        index: i,
        price: orderDetails[i].order_execution_price,
      };
    }
  }
  return false;
};

const getClosestSellOrderAccordingToTime = (orderDetails, currentIndex) => {
  let sellOrder = null;

  for (let i = currentIndex - 1; i >= 0; i--) {
    if (orderDetails[i].order_closed_units < 0) {
      if (
        convertToCurrency(orderDetails[i].order_execution_price) >=
        convertToCurrency(orderDetails[currentIndex].order_execution_price)
      ) {
        sellOrder = {
          units: orderDetails[i].order_closed_units,
          index: i,
          price: orderDetails[i].order_execution_price,
        };
        return sellOrder;
      }
    }
  }

  if (!sellOrder) {
    for (let i = currentIndex + 1; i < orderDetails.length; i++) {
      if (orderDetails[i].order_closed_units < 0) {
        if (
          convertToCurrency(orderDetails[i].order_execution_price) >=
          convertToCurrency(orderDetails[currentIndex].order_execution_price)
        ) {
          sellOrder = {
            units: orderDetails[i].order_closed_units,
            index: i,
            price: orderDetails[i].order_execution_price,
          };
          return sellOrder;
        }
      }
    }
  }

  return sellOrder;
};

const getRecentBuyOrder = (orderDetails, order_size) => {
  const index = orderDetails.findIndex((order) => order.order_closed_units > 0);
  if (index !== -1) {
    if (orderDetails[index].order_closed_units > order_size) {
      if (getClosestSellOrderAccordingToTime(orderDetails, index)) {
        for (let i = index + 1; i < orderDetails.length; i++) {
          if (orderDetails[i].order_closed_units > 0) {
            return {
              units: orderDetails[i].order_closed_units,
              index: i,
              price: orderDetails[i].order_execution_price,
            };
          }
        }
        return false;
      } else {
        return false;
      }
    }
    return {
      units: orderDetails[index].order_closed_units,
      index,
      price: orderDetails[index].order_execution_price,
    };
  }
  return false;
};

const isSellOrderExist = (orderDetails) => {
  const index = orderDetails.findIndex((order) => order.order_closed_units < 0);
  if (index !== -1) {
    return true;
  }
  return false;
};

const getAlpha5AndAlpha10Value = (
  alpha5space,
  alpha10space,
  filteredOrder,
  order,
  index
) => {
  if (index >= 4) {
    const previousOrder = filteredOrder[alpha5space];
    const alpha5Value =
      (order.profit - previousOrder.profit) /
      (order.price - previousOrder.price);
    order.alpha5 = alpha5Value;

    const responseOrder = {
      price: order.price,
      stock_own: order.stock_own,
      alpha5: alpha5Value,
      alpha10: null,
    };
    if (index >= 9) {
      const previousOrder = filteredOrder[alpha10space];
      const alpha10Value =
        (order.profit - previousOrder.profit) /
        (order.price - previousOrder.price);
      responseOrder.alpha10 = alpha10Value;
    }
    return responseOrder;
  } else {
    return null;
  }
};

module.exports = {
  customCsvFunction,
  getPreviousOrderByStartDate,
  getFilteredOrderFromStartDateToEndDate,
  getClosestBuyOrder,
  getRecentBuyOrder,
  getPreviousClosestSellOrder,
  getClosestSellOrderAccordingToTime,
  isSellOrderExist,
  getAlpha5AndAlpha10Value,
};
