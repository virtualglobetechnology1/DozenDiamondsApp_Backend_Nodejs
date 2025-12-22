const TradingService = require("../../broker/tradingService");
const { dd_orders } = require("../../models/order/orderModel");
const { convertToCurrency } = require("../reuse/conversion");
const { DELETE_LADDER, CLOSE_POSITION } = require("./gradedLogicConstant");

const getTypeOfOrder = (orderObject) => {
  if (orderObject.order_ladder_id !== null && orderObject.order_follow_up == "NO_FOLLOW_UP") {
    return DELETE_LADDER;
  }
  else if (orderObject.order_ladder_id == null && orderObject.order_follow_up == "NO_FOLLOW_UP") {
    return CLOSE_POSITION;
  }
}

const updateLimitPriceOfSellOrder = async (orderObject, newOrderPrice) => {
  orderObject.order_open_price = newOrderPrice;
  const isGreaterThan250 = newOrderPrice >= 250;

  if (isGreaterThan250) {
    const remainder = (convertToCurrency(orderObject.order_open_price) % 0.05);
    const difference = (0.05 - remainder).toFixed(2);

    if (difference != 0.05) {
      newOrderPrice = (convertToCurrency(newOrderPrice) + convertToCurrency(difference)).toFixed(2);
      orderObject.order_open_price = newOrderPrice;
    }
  }

  const user = { broker: "AngelOne", userId: orderObject.order_user_id };
  const tradingService = await TradingService.create(user);

  let modifyResponse = {};
  if (orderObject.order_trading_mode == "REAL") {
    if (orderObject.broker_gtt_id) {
      // modifyResponse = await tradingService.modifyGttOrder(orderObject);
    } else {
      modifyResponse = await tradingService.modifyOrder(orderObject);
    }

    if (modifyResponse?.status == true) {
      await dd_orders.update(
        { order_open_price: orderObject.order_open_price },
        { where: { order_id: orderObject.order_id } }
      );
    }
  } else {
    await dd_orders.update(
      { order_open_price: orderObject.order_open_price },
      { where: { order_id: orderObject.order_id } }
    );
  }

  return orderObject;
}

const updateLimitPriceOfBuyOrder = async (orderObject, newOrderPrice) => {
  orderObject.order_open_price = newOrderPrice;

  const isGreaterThan250 = newOrderPrice >= 250;
  
  if (isGreaterThan250) {
    const difference = (convertToCurrency(orderObject.order_open_price) % 0.05).toFixed(2)

    if (difference != 0.05) {
      newOrderPrice = (convertToCurrency(newOrderPrice) - difference).toFixed(2);
      orderObject.order_open_price = newPrice;
    }
  }

  const user = { broker: "AngelOne", userId: orderObject.order_user_id };
  const tradingService = await TradingService.create(user);

  let modifyResponse = {};
  if (orderObject.order_trading_mode == "REAL") {
    if (orderObject.broker_gtt_id) {
      // modifyResponse = await tradingService.modifyGttOrder(orderObject);
    } else {
      modifyResponse = await tradingService.modifyOrder(orderObject);
    }

    if (modifyResponse?.status == true) {
      await dd_orders.update(
        { order_open_price: orderObject.order_open_price },
        { where: { order_id: orderObject.order_id } }
      );
    }
  } else {
    await dd_orders.update(
      { order_open_price: orderObject.order_open_price },
      { where: { order_id: orderObject.order_id } }
    );
  }

  return orderObject;
}

module.exports = { getTypeOfOrder, updateLimitPriceOfSellOrder, updateLimitPriceOfBuyOrder };
