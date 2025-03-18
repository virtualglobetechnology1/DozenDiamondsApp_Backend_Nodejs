const AngelOneBroker = require("./angelOneBroker");

class BrokerFactory {
  static getBrokerInstance(brokerName, apiKey) {
    switch (brokerName) {
      case "ANGEL1":
        return new AngelOneBroker(apiKey);
      // Add more brokers here
      default:
        throw new Error("Broker not supported");
    }
  }
}

module.exports = BrokerFactory;
