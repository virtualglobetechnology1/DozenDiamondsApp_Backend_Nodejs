const AngelOneBroker = require("./angelOneBroker");
const PanchPaisaBroker = require("./panchPaisaBroker");

class BrokerFactory {
  static getBrokerInstance(brokerName, userId) {
    switch (brokerName) {
      case "AngelOne":
        return new AngelOneBroker(userId);
      case "5PAISA":
        return new PanchPaisaBroker(userId);
      default:
        throw new Error("Broker not supported");
    }
  }
}

module.exports = BrokerFactory;
