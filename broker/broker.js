class BrokerInterface {
  async webSocketOrderStatus(order) {
    throw new Error("Method not implemented");
  }

  async placeOrder(order) {
    throw new Error("Method not implemented");
  }

  async placeDayOrder(order) {
    throw new Error("Method not implemented");
  }

  async placeGTTOrder(order) {
    throw new Error("Method not implemented");
  }

  async checkOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async modifyOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async cancelOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async checkOrderBook(userId) {
    throw new Error("Method not implemented");
  }

  async getOrderDetails(userId) {
    throw new Error("Method not implemented");
  }

  async getFundsAndMargin(userId) {
    throw new Error("Method not implemented");
  }

  async getPosition(userId) {
    throw new Error("Method not implemented");
  }
}

module.exports = {
  BrokerInterface
}
