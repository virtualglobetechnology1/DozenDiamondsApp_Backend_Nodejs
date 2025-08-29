const AngelOneBroker = require("./angelOneBroker");
const PanchPaisaBroker = require("./panchPaisaBroker");
const ShoonyaBroker = require("./shoonyaBroker");
const ZerodhaBroker = require("./zerodhaBroker");
const upstoxBroker = require("./upstoxBroker")

class BrokerFactory {
  static getBrokerInstance(brokerName, userId) {
    switch (brokerName) {
      case "AngelOne":
        return new AngelOneBroker(userId);
      case "5PAISA":
        return new PanchPaisaBroker(userId);
      case "Zerodha":
        return new ZerodhaBroker(userId);
      case "SHOONYA":
        return new ShoonyaBroker(userId);
      case "UPSTOX":
        return new upstoxBroker(userId);
      default:
        throw new Error("Broker not supported");
    }
  }
}

module.exports = BrokerFactory;
