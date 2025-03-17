const BrokerFactory = require("./brokerFactory");

class TradingService {
  constructor(user) {
    this.broker = BrokerFactory.getBrokerInstance(user.broker, user.apiKey);
  }

  async placeOrder(order) {
    return this.broker.placeOrder(order);
  }

  async checkOrder(orderId) {
    return this.broker.checkOrder(orderId);
  }

  async checkPosition(userId) {
    return this.broker.checkPosition(userId);
  }
}

module.exports = TradingService;
