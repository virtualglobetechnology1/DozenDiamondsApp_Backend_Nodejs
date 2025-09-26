const { gradedLogicQueue } = require("../../checkQueue");
const { dd_fcm_token } = require("../../models/firebase/ddFCMTokenModel");
const { dd_orders } = require("../../models/order/orderModel");
const { sendPushNotification } = require("../../services/pushNotificationService");

const { convertToCurrency, convertToUnits } = require("../reuse/conversion");
const { sendGenericWSMessageToUser } = require("../websocket/internalWebSocketController");
const { genericWs } = require("../websocket/webSocketInitializer");
const { getTypeOfOrder, updateLimitPriceOfSellOrder, updateLimitPriceOfBuyOrder } = require("./gradedLogicMethods");

const addOrderToGradedLogicQueue = async (order, gradedOptions) => {
  try {
    // console.log("In addOrderToGradedLogicQueue", order);

    const { limitPrice, minimumLimitPrice, timeInMinutes, currentNumberOfSteps: currentSteps } = gradedOptions;
    const numberOfSteps = convertToUnits(timeInMinutes);

    const stepSize = (convertToCurrency(limitPrice) - convertToCurrency(minimumLimitPrice)) / numberOfSteps;

    order.currentNumberOfSteps = currentSteps;
    order.limitPrice = limitPrice;
    order.minimumLimitPrice = minimumLimitPrice;
    order.timeInMinutes = timeInMinutes;
    order.stepSize = stepSize;

    await gradedLogicQueue.add(order, {
      delay: 1000 * 60 * timeInMinutes,
      removeOnComplete: true,
    });

  } catch (error) {
    throw error;
  }
}

const gradedLogicToSellOrder = async (orderDetails) => {
  try {
    const { order_id: orderId, limitPrice, minimumLimitPrice, timeInMinutes, currentNumberOfSteps: currentSteps, stepSize } = orderDetails;
    const numberOfSteps = timeInMinutes;
    // console.log('numberOfSteps, currentSteps, limitPrice', numberOfSteps, currentSteps, limitPrice);
    // console.log("orderDetails", orderDetails);

    let orderObject = await dd_orders.findByPk(orderId, { raw: true });

    if (!orderObject) {
      console.error(`Order not found for ID: ${orderId}`);
      return;
    }

    const isOrderExecuted = orderObject.order_status == "CLOSED" ? true : false;
    const isOrderCancelled = orderObject.order_status == "CANCELED" ? true : false;
    if (isOrderExecuted) {
      return;
    }

    if (!isOrderExecuted && !isOrderCancelled) {
      if (convertToUnits(currentSteps) > convertToUnits(numberOfSteps)) {
        const userId = orderObject.order_user_id;

        const gradedLogicObject = {
          type: getTypeOfOrder(orderObject),
          orderId: orderObject.order_id,
          message: "Order is not executed, please update your minimum limit price and time in minutes"
        }
        // send notification to user that your number of steps over, please update your minimum limit price and time
        const fcmTokenDetails = await dd_fcm_token.findOne({
          where: { fcm_user_id: userId },
          order: [["created_at", "DESC"]],
          attributes: ["fcm_token"],
          raw: true,
        });

        await sendPushNotification(
          [fcmTokenDetails?.fcm_token],
          gradedLogicObject.type,
          gradedLogicObject.message
        );
        await sendGenericWSMessageToUser(genericWs, userId, gradedLogicObject);
        return;
      }

      let newOrderPrice = convertToCurrency(orderObject.order_open_price) - convertToCurrency(stepSize);
      orderObject = await updateLimitPriceOfSellOrder(orderObject, newOrderPrice)

      const gradedOptions = {
        currentNumberOfSteps: currentSteps,
        limitPrice: limitPrice,
        minimumLimitPrice: minimumLimitPrice,
        timeInMinutes: timeInMinutes,
      }

      await addOrderToGradedLogicQueue(orderObject, gradedOptions);

    }
    else {
      // order has been cancelled we need to recreate order. Don't do anything here
      return;
    }
  } catch (error) {
    console.error("Error in gradedLogicToSellOrder:", error);
    throw error;
  }

};

const gradedLogicTBuyOrder = async (orderDetails) => {
  try {
    const { order_id: orderId, limitPrice, minimumLimitPrice, timeInMinutes, currentNumberOfSteps: currentSteps, stepSize } = orderDetails;
    const numberOfSteps = timeInMinutes;
    // console.log('numberOfSteps, currentSteps, limitPrice', numberOfSteps, currentSteps, limitPrice);
    // console.log("orderDetails", orderDetails);

    let orderObject = await dd_orders.findByPk(orderId, { raw: true });

    if (!orderObject) {
      console.error(`Order not found for ID: ${orderId}`);
      return;
    }

    const isOrderExecuted = orderObject.order_status == "CLOSED" ? true : false;
    const isOrderCancelled = orderObject.order_status == "CANCELED" ? true : false;
    if (isOrderExecuted) {
      return;
    }
    if (!isOrderExecuted && !isOrderCancelled) {
      if (convertToUnits(currentSteps) > convertToUnits(numberOfSteps)) {
        const userId = orderObject.order_user_id;

        const gradedLogicObject = {
          type: getTypeOfOrder(orderObject),
          orderId: orderObject.order_id,
          message: "Order is not executed, please update your minimum limit price and time in minutes"
        }

        // send notification to user that your number of steps over, please update your minimum limit price and time
        const fcmTokenDetails = await dd_fcm_token.findOne({
          where: { fcm_user_id: userId },
          order: [["created_at", "DESC"]],
          attributes: ["fcm_token"],
          raw: true,
        });

        await sendPushNotification(
          [fcmTokenDetails?.fcm_token],
          gradedLogicObject.type,
          gradedLogicObject.message
        );
        await sendGenericWSMessageToUser(genericWs, userId, gradedLogicObject);
        return;
      }

      const newOrderPrice = convertToCurrency(orderObject.order_open_price) + convertToCurrency(stepSize);
      orderObject = await updateLimitPriceOfBuyOrder(orderObject, newOrderPrice);

      const gradedOptions = {
        currentNumberOfSteps: currentSteps,
        limitPrice: limitPrice,
        minimumLimitPrice: minimumLimitPrice,
        timeInMinutes: timeInMinutes,
      }

      await addOrderToGradedLogicQueue(orderObject, gradedOptions);

    }
    else {
      // order has been cancelled we need to recreate order. Don't do anything here
      return;
    }
  } catch (error) {
    throw error;
  }
};

module.exports = { gradedLogicToSellOrder, gradedLogicTBuyOrder, addOrderToGradedLogicQueue };
