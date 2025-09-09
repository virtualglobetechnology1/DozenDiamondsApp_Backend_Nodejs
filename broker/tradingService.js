
const Redis = require("ioredis");
const BrokerFactory = require("./brokerFactory");
const { dd_orders } = require("../models/order/orderModel");

class TradingService {
  constructor (user) { 
    this.broker = BrokerFactory.getBrokerInstance(user.broker, user.userId);
  }

  async webSocketOrderStatus(userId, options) {
    try {
      return await this.broker.webSocketOrderStatus(userId, options);
    } catch (error) {
      throw error;
    }
  }

  async orderBookOfUser(userId){
    try {
      return await this.broker.getOrderBook(userId)
    } catch (error) {
       throw error
    }
  }

  async verifyOrderBookofUser(userId){
    try{
      return await this.broker.verifyOrderBookofUser(userId);
    }catch (error) {
      throw error;
    }
  }

  async verifyOrderBookOfAllUser(){
    try {
       return await this.broker.verifyOrderBookOfAllUser();
    } catch (error) {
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

  async fetchOrderDetailsByBrokerOrderId(BrokerOrderId){
    try {
      return dd_orders.findOne({ where: { broker_order_id: BrokerOrderId }, raw: true });
    } catch (error) {
      
    }
  }

}

module.exports = TradingService;
