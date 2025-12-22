class BrokerInterface {
  async webSocketOrderStatus(order) {
    throw new Error("Method not implemented");
  }

  async restartWebSocket_2_POINT_0(token) {
    throw new Error("Method not implemented");
  }
  // async startAngelOneSocketPrice(userId) {
  //   throw new Error("Method not implemented");
  // }

  async placeOrder(order) {
    throw new Error("Method not implemented");
  }

  async placeDayOrder(order) {
    throw new Error("Method not implemented");
  }

  async placeGttOrder(order) {
    throw new Error("Method not implemented");
  }
  async modifyGttOrder(order) {
    throw new Error("Method not implemented");
  }

  async checkOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async modifyOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async cancelOrder(orderDetails) {
    throw new Error("Method not implemented");
  }

  async cancelGttOrder(orderDetails) {
    throw new Error("Method not implemented");
  }

  async checkOrderBook(userId) {
    throw new Error("Method not implemented");
  }

  async getOrderDetails(orderDetails) {
    throw new Error("Method not implemented");
  }

  async getGttOrderDetails(orderDetails) {
    throw new Error("Method not implemented");
  }

  async getFundsAndMargin(userId) {
    throw new Error("Method not implemented");
  }
  async getCustomerPortfolioGetAllHoldings(userId) {
    throw new Error("Method not implemented");
  }
  async getCustomerProfileData(userId) {
    throw new Error("Method not implemented");
  }

  async getPosition(userId) {
    throw new Error("Method not implemented");
  }

  async getLatestPrice(tickerId) {
    throw new Error("Method not implemented");
  }
  async getMarketData(tickerId) {
    throw new Error("Method not implemented");
  }
}

module.exports = {
  BrokerInterface
}
