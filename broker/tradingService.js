const { dd_broker } = require("../models/broker/brokerModel");
const BrokerFactory = require("./brokerFactory");

class TradingService {

  constructor(broker) {
    this.broker = broker;
  }

  static async create(user) {
    let brokerUser = {}
    if (user.broker == "AngelOne" && user.userId == null) {
      brokerUser.broker = "AngelOne"
      brokerUser.userId = null
    } else {
      brokerUser = await getBroker(user.userId);
    }

    const brokerInstance = BrokerFactory.getBrokerInstance(
      brokerUser.broker,
      brokerUser.userId
    );

    return new TradingService(brokerInstance);
  }

  async webSocketOrderStatus(userId, options) {
    try {
      return await this.broker.webSocketOrderStatus(userId, options);
    } catch (error) {
      throw error;
    }
  }

  async verifyOrderBookofUser(userId){
    try{
      return await this.broker.verifyOrderBookofUser(userId);
    }catch (error) {
      throw error;
    }
  }

  async restartWebSocket2POINT0(jwtToken, feedToken) {
    try {
      return await this.broker.restartWebSocket2POINT0(jwtToken, feedToken);
    } catch (error) {
      throw error;
    }
  }
  
  async startAngelOneSocketPrice() {
    try {
      return await this.broker.startAngelOneSocketPrice();
    } catch (error) {
      throw error;
    }
  }

  async getFundsAndMargin() {
    try {
      return await this.broker.getFundsAndMargin();
    } catch (error) {
      throw error;
    }
  }
  async getCustomerPortfolioGetAllHoldings() {
    try {
      return await this.broker.getCustomerPortfolioGetAllHoldings();
    } catch (error) {
      throw error;
    }
  }

  async getCustomerPortfolioGetHoldings() {
    try {
      return await this.broker.getCustomerPortfolioGetHoldings();
    } catch (error) {
      throw error;
    }
  }
  async getCustomerProfileData() {
    try {
      return await this.broker.getCustomerProfileData();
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

  async modifyOrder(order, options = {}) {
    try {
      return await this.broker.modifyOrder(order, options);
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

  async modifyGttOrder(order, options = {}) {
    try {
      return await this.broker.modifyGttOrder(order, options);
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

  async getLatestPrice(tickerId) {
    try {
      return this.broker.getLatestPrice(tickerId);
    } catch (error) {
      throw error;
    }
  }
  async getMarketData(tickerId) {
    try {
      return this.broker.getMarketData(tickerId);
    } catch (error) {
      throw error;
    }
  }

  async getOrderBook() {
    try {
      return this.broker.getOrderBook();
    } catch (error) {
      throw error;
    }
  }

  async getTradeBook(orderId) {
    try {
      return this.broker.getTradeBook(orderId);
    } catch (error) {
      throw error;
    }
  }

  async calculateBrokerageAndTaxes(brokerageParameters) {
    try {
      return this.broker.calculateBrokerageAndTaxes(brokerageParameters);
    } catch (error) {
      throw error;
    }
  }

}

const getBroker = async (user_id) => {
  const broker = await dd_broker.findOne({ where: { reg_id: user_id } });
  if (broker) {
    return {
      broker: broker.broker_name,
      userId: broker.reg_id,
    }
  } else {
    return {
      broker: "",
      userId: user_id,
    }
  }
}

module.exports = TradingService;
