class BrokerInterface {
  async placeOrder(order) {
    throw new Error("Method not implemented");
  }

  async checkOrder(orderId) {
    throw new Error("Method not implemented");
  }

  async checkPosition(userId) {
    throw new Error("Method not implemented");
  }
}

module.exports = BrokerInterface;
