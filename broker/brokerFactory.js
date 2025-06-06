const AngelOneBroker = require("./angelOneBroker");

class BrokerFactory {
  static getBrokerInstance(brokerName, userId) {
    switch (brokerName) {
      case "AngelOne":
        return new AngelOneBroker(userId);
      // Add more brokers here
      default:
        throw new Error("Broker not supported");
    }
  }
}

module.exports = BrokerFactory;
