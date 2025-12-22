const {
  angelOnePlaceOrder,
  angelOneIndividualOrderStatus,
  angelOneCancelRuleMethod,
  angelOneCancelOrder,
  angelOneCreateRuleMethod,
  angelOneListRuleMethod,
  getAngelOneLTPData,
  getAngelOneLiveMarketData,
  angelOneFundsAndMargins,
  getAngelOneCustomerPortfolioGetAllHoldings,
  angelOneModifyOrder,
  angelOneModifyGTTOrder,
  angelOneOrderBookMethod,
  angelOneBrokerageCalculatorMethod,
  angelOneTradeBookMethod,
  getAngelOneCustomerPortfolioGetHoldings,
} = require("../controllers/brokerApis/angelOneApis/angelOneMethods");
const { convertToUnits } = require("../controllers/reuse/conversion");
const { handlePlaceOrderResponse, handlePlaceGTTOrderResponse } = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketMethods");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { BrokerInterface } = require("./broker");

class AngelOneBroker extends BrokerInterface {
  constructor(userId) {
    super();
    this.userId = userId;
    this.brokerWebSocketController = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketController");
    this.brokerWebSocketService = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketService");
    this.brokerMethods = require("../controllers/brokerApis/angelOneApis/angelOneMethods");
  }

  async webSocketOrderStatus(userId, options) {
    return await this.brokerWebSocketController.angelOneWebsocketOrderStatus(
      userId
    );
  }

  async verifyOrderBookofUser(userId){
      return await this.brokerMethods.verifyOrderBookOfUser(userId);
  }

  async restartWebSocket2POINT0(jwtToken, feedToken) {
    return await this.brokerWebSocketService.restartWebSocket2POINT0(
      jwtToken,
      feedToken
    );
  }

  async startAngelOneSocketPrice() {
    return await this.brokerWebSocketController.startAngelOneSocketPrice();
  }

  async getFundsAndMargin() {
    try {
      return await angelOneFundsAndMargins(this.userId);
    } catch (error) {
      throw error;
    }
  }
  async getCustomerPortfolioGetAllHoldings() {
    try {
      return await getAngelOneCustomerPortfolioGetAllHoldings(this.userId);
    } catch (error) {
      throw error;
    }
  }
  async getCustomerPortfolioGetHoldings() {
    try {
      return await getAngelOneCustomerPortfolioGetHoldings(this.userId);
    } catch (error) {
      throw error;
    }
  }

  async placeOrder(order, options = {}) {
    // Call Angel One API
    try {
      const placeOrderObject = createPlaceOrderObject(order, options);
      const responseData = await angelOnePlaceOrder(placeOrderObject, order);
      await handlePlaceOrderResponse(responseData, order);
      return responseData;
    } catch (error) {
      throw error;
    }
  }

  async modifyOrder(order, options = {}) {
    // Call Angel One API
    try {
      const modifyOrderObject = createModifyOrderObject(order, options);
      return await angelOneModifyOrder(modifyOrderObject, order);
    } catch (error) {
      throw error;
    }
  }

  async placeGttOrder(order, options) {
    try {
      const gttOrderObject = createGttOrderObject(order, options);
      const responseData = await angelOneCreateRuleMethod(gttOrderObject, order);
      await handlePlaceGTTOrderResponse(responseData, order);
      return responseData;
    } catch (error) {
      throw error;
    }
  }

  async modifyGttOrder(order, options) {
    try {
      const gttOrderObject = modifyGttOrderObject(order, options);
      return await angelOneModifyGTTOrder(gttOrderObject, order);
    } catch (error) {
      throw error;
    }
  }

  async cancelOrder(orderToCancel) {
    try {
      const order_id = orderToCancel.broker_order_id;
      const cancelOrderResponse = await angelOneCancelOrder(
        order_id,
        this.userId
      );
      return cancelOrderResponse;
    } catch (error) {
      throw error;
    }
  }

  async cancelGttOrder(orderToCancel) {
    try {
      const ruleDetailsObj = cancelGttOrderObject(orderToCancel);
      const cancelGttOrderResponse = await angelOneCancelRuleMethod(
        this.userId,
        ruleDetailsObj
      );
      return cancelGttOrderResponse;
    } catch (error) {
      throw error;
    }
  }

  async getOrderDetails(orderDetails) {
    try {
      const uniqueOrderId = orderDetails.broker_uid;
      const orderStatusResponse = await angelOneIndividualOrderStatus(
        this.userId,
        uniqueOrderId
      );
      return orderStatusResponse;
    } catch (error) {
      throw error;
    }
  }

  async getGttOrderDetails(orderDetails) {
    try {
      console.log("orderDetails",orderDetails)
      const gtt_order_id = orderDetails.broker_gtt_id;
      const rule_details_res = await angelOneListRuleMethod(
        this.userId,
        gtt_order_id
      );
      return rule_details_res;
    } catch (error) {
      throw error;
    }
  }

  async checkOrder(orderId) {
    // Call Angel One API
    console.log("Checking order with Angel One", orderId);
  }

  async checkPosition(userId) {
    // Call Angel One API
    console.log("Checking position with Angel One", userId);
  }

  async getLatestPrice(ticker_id) {
    try {
      const stockDetails = await dd_ticker_list.findOne({
        where: { ticker_id: ticker_id },
        raw: true,
      });
      const req_body = {
        exchange: stockDetails?.ticker_exchange,
        tradingsymbol: stockDetails?.ticker_exchange,
        symboltoken: stockDetails?.ticker_security_code,
      };
      return await getAngelOneLTPData(req_body, this.userId);
    } catch (error) {
      throw error;
    }
  }

  async getMarketData(ticker_id) {
    try {
      console.log("here is the ticker_id of the marketData", ticker_id);
      const stockDetails = await dd_ticker_list.findOne({
        where: { ticker_id: ticker_id },
        raw: true,
      });
      const { ticker_exchange: exchange, ticker_security_code: symboltoken } =
        stockDetails;
      const req_body = {
        mode: "FULL",
        exchangeTokens: {
          [exchange]: [symboltoken],
        },
      };
      return await getAngelOneLiveMarketData(req_body, this.userId);
    } catch (error) {
      throw error;
    }
  }

  async getOrderBook() {
    try {
      const api_order_book_details = await angelOneOrderBookMethod(this.userId);
      return api_order_book_details;
    } catch (error) {
      throw error;
    }
  }
  async getTradeBook() {
    try {
      const api_trade_book_details = await angelOneTradeBookMethod(this.userId);
      return api_trade_book_details;
    } catch (error) {
      throw error;
    }
  }

  async calculateBrokerageAndTaxes(brokerageParameters) {
    try {
      const object = {
        userId: this.userId,
        product_type: brokerageParameters.product_type,
        transaction_type: brokerageParameters.orderType,
        price: brokerageParameters.executionPrice,
        quantity: brokerageParameters.executedUnits,
        symbol_name: brokerageParameters.symbol_name,
        exchange: brokerageParameters.exchange

      }
      const brokerageAndTaxes = await angelOneBrokerageCalculatorMethod(object);
      return brokerageAndTaxes;
    } catch (error) {
      throw error;
    }
  }
}

const createPlaceOrderObject = (orderObject, options = {}) => {
  const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
  const productType =
    options?.productType === "INTRADAY" ? "INTRADAY" : "DELIVERY";

  const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
  const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
  const newUnits = orderUnits - closeUnits;

  const placeOrderObject = {
    transactiontype: orderObject.order_type,
    ordertype: orderType,
    quantity:
      orderObject.order_type == "BUY"
        ? newUnits
        : newUnits,
    tradingsymbol: orderObject.order_stock_name,
    userID: orderObject.order_user_id,
    exchange: orderObject.order_exchange,
    productType: productType,
  };

  if (orderType == "LIMIT")
    placeOrderObject.price = orderObject.order_open_price;
  return placeOrderObject;
};

const createModifyOrderObject = (orderObject, options = {}) => {
  const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
  const productType =
    options?.productType === "INTRADAY" ? "INTRADAY" : "DELIVERY";

  const modifyOrderObject = {
    ordertype: orderType,
    quantity:
      orderObject.order_type == "BUY"
        ? orderObject.order_units
        : -orderObject.order_units,
    tradingsymbol: orderObject.order_stock_name,
    userID: orderObject.order_user_id,
    exchange: orderObject.order_exchange,
    productType: productType,
    orderid: orderObject.broker_order_id
  };

  if (orderType == "LIMIT")
    modifyOrderObject.price = orderObject.order_open_price;
  return modifyOrderObject;
};

const createGttOrderObject = (orderObject, options = {}) => {
  const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
  const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
  const newUnits = orderUnits - closeUnits;
  return {
    exchange: orderObject.order_exchange,
    tradingsymbol: orderObject.order_stock_name,
    transactiontype: orderObject.order_type,
    triggerprice: orderObject.order_open_price,
    qty:
      orderObject.order_type == "BUY"
        ? newUnits
        : newUnits,
  };
};
const modifyGttOrderObject = (orderObject, options = {}) => {
  return {
    id: orderObject.broker_gtt_id,
    exchange: orderObject.order_exchange,
    tradingsymbol: orderObject.order_stock_name,
    transactiontype: orderObject.order_type,
    triggerprice: orderObject.order_open_price,
    qty:
      orderObject.order_type == "BUY"
        ? orderObject.order_units
        : -orderObject.order_units,
  };
};

const cancelGttOrderObject = (orderToCancel, options = {}) => {
  return {
    id: orderToCancel.broker_gtt_id,
    tradingsymbol: orderToCancel.order_stock_name,
    exchange: orderToCancel.order_exchange,
  };
};

module.exports = AngelOneBroker;
