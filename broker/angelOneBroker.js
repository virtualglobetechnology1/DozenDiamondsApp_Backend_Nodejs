// const BrokerInterface = require("./BrokerInterface");
const { angelOnePlaceOrder, createAngelOnePlaceOrderObject } = require("../controllers/brokerApis/angelOneApis/angelOneMethods");
const { BrokerInterface } = require("./broker");

class AngelOneBroker extends BrokerInterface {
  constructor(userId) {
    super();
    this.userId = userId;
  }

  async placeOrder(order, options = {}) {
    // Call Angel One API
    try {
      const placeOrderObject = createAngelOnePlaceOrderObject(order, options);
      return await angelOnePlaceOrder(placeOrderObject, order);
    } catch (error) {
      throw error
    }
  }

  async placeGttOrder(order, options) {
    try {
      const gttOrderObject = createAngelOneGTTOrderObject(order, options);
      return await angelOneCreateRuleMethod(gttOrderObject, order);
    } catch (error) {
      throw error;
    }
  }

  async cancelOrder(orderToCancel) {
    try {
      const cancelOrderResponse = await angelOneCancelOrder(orderToCancel.broker_order_id, this.userId);
      return cancelOrderResponse;
    } catch (error) {
      throw error;
    }
  }

  async cancelGttOrder(orderToCancel) {
    try {
      const ruleDetails = {
        id: orderToCancel.broker_gtt_id,
        tradingsymbol: orderToCancel.order_stock_name,
        exchange: orderToCancel.order_exchange
      }
      const cancelGttOrderResponse = await angelOneCancelRuleMethod(this.userId, ruleDetails);
      return cancelGttOrderResponse;
    } catch (error) {
      throw error;
    }
  }

  async checkOrder(orderId) {
    // Call Angel One API
    console.log("Checking order with Angel One", orderId);
  }

  async checkPosition(userId) {
    // Call Angel One API
    console.log("Checking position with Angel One", userId);
  }
}

module.exports = AngelOneBroker;
