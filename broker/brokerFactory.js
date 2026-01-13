const AngelOneBroker = require("./angelOneBroker");
const PanchPaisaBroker = require("./panchPaisaBroker");
const ProfitmartBroker = require("./profitmartBroker");
const ShareKhanBroker = require("./shareKhanBroker");
const ShoonyaBroker=require("./shoonyaBroker");
const { ZerodhaBroker } = require("./zerodhaBroker");
class BrokerFactory {
  static getBrokerInstance(brokerName, userId) {
    switch (brokerName) {
      case "AngelOne":
        return new AngelOneBroker(userId);
      case "5PAISA":
        return new PanchPaisaBroker(userId);
      case "SHOONYA":
        return new ShoonyaBroker(userId);
      case "SHAREKHAN":
        return new ShareKhanBroker(userId);
      case "Zerodha":
        return new ZerodhaBroker(userId); 
      case "PROFITMART":
        return new ProfitmartBroker(userId); 
      default:
        throw new Error("Broker not supported");
    }
  }
}

module.exports = BrokerFactory;
