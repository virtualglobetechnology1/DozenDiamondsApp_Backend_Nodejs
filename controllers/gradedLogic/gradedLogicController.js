const { Op } = require("sequelize");
const { dd_orders } = require("../../models/order/orderModel");
const { errorResponse, successResponse, BadRequestError, NotFoundError } = require("../errorhandler/responseHandler");
const { getTypeOfOrder, updateLimitPriceOfSellOrder } = require("./gradedLogicMethods");
const { getAllGradedOrders } = require("../../checkQueue");
const { addOrderToGradedLogicQueue } = require("./gradedLogicAlgo");
const { getLatestStockPrice, getUserSimulatedPrice } = require("../stock/stockMethods");

const getGradedOrderList = async (req, res) => {
  try {
    const userId = parseInt(req.userId);
    const tradingMode = req.current_trading_mode;

    const getAllGradedOrderList = await getAllGradedOrders();

    const db_order_book_details_set = new Set(getAllGradedOrderList.map(order => order.data.order_id));

    const orderList = await dd_orders.findAll({
      where: {
        order_user_id: userId,
        order_trading_mode: tradingMode,
        isDeletedOrders: false,
        order_status: "OPEN",
        [Op.or]: [
          { order_follow_up: "ADD_CASH" },
          { order_follow_up: "WITHDRAW_CASH" },
          { order_follow_up: "MODIFY_TARGET" },
          { order_follow_up: "NO_FOLLOW_UP" },
        ],
      },
      raw: true,
    });

    if (orderList.length > 0) {
      const gradedOrderList = orderList.filter((order) => {
        if (!db_order_book_details_set.has(order.order_id)) {
          return true;
        }
      }).map(order => {
        const gradedLogicObject = {
          type: getTypeOfOrder(order),
          orderId: order.order_id,
          message: "Your number of steps is over, please update your minimum limit price and time in minutes"
        }
        return gradedLogicObject;
      });

      return successResponse(res, 200, "Success", gradedOrderList);
    } else {
      return successResponse(res, 200, "Success", []);
    }
  } catch (error) {
    return errorResponse(
      res,
      error,
      req.originalUrl
    );
  }
};

const updateGradedOrder = async (req, res) => {
  try {
    const userId = parseInt(req.userId);
    const tradingMode = req.current_trading_mode;
    const { orderId, minimumLimitPrice, timeInMinutes } = req.body;

    if (!orderId || !minimumLimitPrice || !timeInMinutes) {
      throw new BadRequestError("missing parameters orderId, minimumLimitPrice or timeInMinutes.");
    }

    let orderDetails = await dd_orders.findByPk(orderId, { raw: true });

    let price = null;
    if (tradingMode === "REALTIME-PAPER" || tradingMode === "REAL") {
      const tickerDetails = { tickerId: orderDetails.order_ticker_id, ticker: orderDetails.order_stock_name, exchange: orderDetails.order_exchange }
      price = await getLatestStockPrice(tickerDetails);
    } else if (tradingMode === "SIMULATION-PAPER") {
      price = await getUserSimulatedPrice(orderDetails.order_ticker_id, orderDetails.order_user_id);
    }

    if (!price) {
      throw new NotFoundError("Unable to fetch price from tables");
    }

    orderDetails = await updateLimitPriceOfSellOrder(orderDetails, price);

    const gradedOptions = {
      limitPrice: price,
      minimumLimitPrice: minimumLimitPrice,
      timeInMinutes: timeInMinutes,
      currentNumberOfSteps: 0
    }

    await addOrderToGradedLogicQueue(orderDetails, gradedOptions);
    return successResponse(res, 200, "Your order has been added for graded logic execution.");

  } catch (error) {
    throw error;
  }
}

module.exports = {
  getGradedOrderList,
  updateGradedOrder
};
