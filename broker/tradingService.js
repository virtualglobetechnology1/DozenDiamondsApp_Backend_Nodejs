const BrokerFactory = require("./brokerFactory");

class TradingService {
  constructor(user) {
    this.broker = BrokerFactory.getBrokerInstance(user.broker, user.userId);
  }
  
  async webSocketOrderStatus(userId) {
    return await this.broker.webSocketOrderStatus(userId);
  }

  async placeOrder(order, options = {}) {
    return await this.broker.placeOrder(order, options);
  }

  async checkOrder(orderId) {
    return this.broker.checkOrder(orderId);
  }

  async checkPosition(userId) {
    return this.broker.checkPosition(userId);
  }
}

module.exports = TradingService;
