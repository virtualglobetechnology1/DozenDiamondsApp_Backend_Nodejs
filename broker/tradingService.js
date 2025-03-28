const BrokerFactory = require("./brokerFactory");

class TradingService {
  constructor(user) {
    this.broker = BrokerFactory.getBrokerInstance(user.broker, user.userId);
  }

  async webSocketOrderStatus(userId, options) {
    try {
      return await this.broker.webSocketOrderStatus(userId, options);
    } catch (error) {
      throw error;
    }
  }

  async placeOrder(order, options = {}) {
    try {
      return await this.broker.placeOrder(order, options);
    } catch (error) {
      throw error;
    }
  }

  async placeGttOrder(order, options = {}) {
    try {
      return await this.broker.placeGttOrder(order, options);
    } catch (error) {
      throw error;
    }
  }

  async checkOrder(orderId) {
    return this.broker.checkOrder(orderId);
  }

  async getOrderDetails(orderDetails) {
    try {
      return await this.broker.getOrderDetails(orderDetails);
    } catch (error) {
      throw error;
    }
  }

  async getGttOrderDetails(orderDetails) {
    try {
      return await this.broker.getGttOrderDetails(orderDetails);
    } catch (error) {
      throw error;
    }
  }

  async cancelOrder(orderDetails) {
    try {
      return await this.broker.cancelOrder(orderDetails);
    } catch (error) {
      throw error;
    }
  }

  async cancelGttOrder(orderDetails) {
    try {
      return await this.broker.cancelGttOrder(orderDetails);
    } catch (error) {
      throw error;
    }
  }

  async checkPosition(userId) {
    return this.broker.checkPosition(userId);
  }
}

module.exports = TradingService;
