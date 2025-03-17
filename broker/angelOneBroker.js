const BrokerInterface = require("./BrokerInterface");

class AngelOneBroker extends BrokerInterface {
  constructor(apiKey) {
    super();
    this.apiKey = apiKey;
  }

  async placeOrder(order) {
    // Call Angel One API
    console.log("Placing order with Angel One", order);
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
