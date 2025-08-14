const AngelOneBroker = require("./angelOneBroker");
const PanchPaisaBroker = require("./panchPaisaBroker");
const ZerodhaBroker = require("./zerodhaBroker");

class BrokerFactory {
  static getBrokerInstance(brokerName, userId) {
    switch (brokerName) {
      case "AngelOne":
        return new AngelOneBroker(userId);
      case "5PAISA":
        return new PanchPaisaBroker(userId);
      case "Zerodha":
        return new ZerodhaBroker(userId);
      default:
        throw new Error("Broker not supported");
    }
  }
}

module.exports = BrokerFactory;
