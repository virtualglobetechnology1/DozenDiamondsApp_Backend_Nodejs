// const BrokerInterface = require("./BrokerInterface");
const { angelOnePlaceOrder, createAngelOnePlaceOrderObject } = require("../controllers/brokerApis/angelOneApis/angelOneMethods");
const { BrokerInterface } = require("./broker");

class AngelOneBroker extends BrokerInterface {
  constructor(userId) {
    super();
    this.userId = userId;
    this.brokerWebSocketController = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketController");
  }

  async webSocketOrderStatus(userId) {
    return await this.brokerWebSocketController.angelOneWebsocketOrderStatus(userId);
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

  async checkOrder(orderId) {
    // Call Angel One API
    console.log("Checking order with Angel One", orderId);
  }

  async cancelGttOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async checkPosition(userId) {
    // Call Angel One API
    console.log("Checking position with Angel One", userId);
  }
}

module.exports = AngelOneBroker;
