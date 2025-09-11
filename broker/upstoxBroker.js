const { convertToUnits } = require("../controllers/reuse/conversion");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { gttPlaceOrderResponse, gttModifyOrderResponse, gttCancelOrderResponse, gttGetOrderResponse, fundAndMarginResponse, placeOrderResponseDTO, modifyOrderResponseDTO, cancelOrderResponseDTO, orderStatusResponseDTO } = require("../util/dto/upstoxResponseData");
const { BrokerInterface } = require("./broker");




class upstoxBroker extends BrokerInterface {
    constructor(userId) {
        super();
        this.userId = userId,
            this.brokerMethods = require("../controllers/brokerApis/upstocksApis/upstocksApiMethods")
            this.brokerWebSocketController = require("../controllers/websocket/upstoxWebSocket/brokerWebSocketController")
            this.brokerWebSocketService = require("../controllers/websocket/upstoxWebSocket/brokerWebSocketService")
    }

      async webSocketOrderStatus(userId, options) {
        return await this.brokerWebSocketController.upstoxWebSocketOrderStatus(userId)
    }

     async verifyOrderBookofUser(userId) {
        return await this.brokerMethods.verifyOrderBookOfUserUpstox(userId);
    }

   


    async restartWebSocket2POINT0( token) {
    return await this.brokerWebSocketService.restartWebSocket2POINT0(
      user_id,
      token
    );
  }

    async getFundsAndMargin(userId) {
        try {
            const response = await this.brokerMethods.getUpstoxFundMargin(userId)
            const formatResponse = fundAndMarginResponse(response)
            return formatResponse

        } catch (error) {
            throw error
        }
    }

    async placeOrder(order, options = {}) {
        try {
            const placeOrderObject = createUpstoxOrderObject(order, options);
            const response = await this.brokerMethods.upstoxPlaceOrderMethod(placeOrderObject, order)
            const formatResponse = placeOrderResponseDTO(response,order?.order_stock_name,response?.remoteOrderId)
            return formatResponse
        } catch (error) {
            throw error;
        }
    }

    async modifyOrder(order, options = {}) {
        try {
            const modifyOrderObject = modifyUpstoxOrderObject(order, options);
            const response = await this.brokerMethods.upstoxModifyOrderMethod(modifyOrderObject, order)
            const formatResponse = modifyOrderResponseDTO(response,response?.remoteOrderId)
             return formatResponse
        } catch (error) {
            throw error;
        }
    }

    async cancelOrder(orderToCancel){
        try {
            const order_id = orderToCancel.broker_order_id;
            const remoteOrderId = orderToCancel.broker_uid;
            const response = await this.brokerMethods.upstoxCancelOrderMethod(order_id, this.userId)
            const formatResponse = cancelOrderResponseDTO(response,remoteOrderId)
            return formatResponse
        } catch (error) {
              throw error
        }
    }

    async getOrderDetails(orderDetails){
        try {
            const uniqueOrderId = orderDetails.broker_order_id;
            const orderStatusResponse = await this.brokerMethods.upstoxIndividualOrderStatus(uniqueOrderId , this.userId)
            console.log("orderStatusResponse",orderStatusResponse)
            const formatResponse = orderStatusResponseDTO(orderStatusResponse)
            console.log("formatResponse",formatResponse)
            return formatResponse
        } catch (error) {
              throw error;
        }
    }


    async getCustomerPortfolioGetAllHoldings() {
        try {
            return this.brokerMethods.getUpstoxCustomerPortflioGetAllHoldings(this.userId)
        } catch (error) {
            throw error
        }
    }

    async placeGttOrder(order, options) {
        try {
            const gttOrderObject = createGttOrderObject(order, options = {})
            const response = await this.brokerMethods.upstoxCreateGTTOrderMethod(gttOrderObject, order)
            const formatResponse = gttPlaceOrderResponse(response)
            console.log("formatResponse", formatResponse)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async modifyGttOrder(order, options) {
        try {
            const gttOrderObject = modifyGttOrderObject(order, options = {})
            const response = await this.brokerMethods.upstoxModifyGTTOrderMethod(gttOrderObject, order)
            const formatResponse = gttModifyOrderResponse(response)
            console.log("formatResponse", formatResponse)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async cancelGttOrder(orderToCancel) {
        try {
            const ruleDetailsObj = cancelGttOrderObject(orderToCancel)
            const response = await this.brokerMethods.upstoxCancelGTTOrderMethod(ruleDetailsObj)
            const formatResponse = gttCancelOrderResponse(response)
            console.log("formatResponse", formatResponse)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }



    async getGttOrderDetails(orderDetails) {
        try {
            console.log("orderDetails", orderDetails)
            const gtt_order_id = orderDetails.broker_gtt_id;
            const rule_details_res = await this.brokerMethods.upstoxListGTTOrderMethod(
                this.userId,
                gtt_order_id
            )
            const formatResponse = gttGetOrderResponse(rule_details_res)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getLatestPrice(ticker_id){
        try {
            const stockDetails = await dd_ticker_list.findOne({
                 where: { ticker_id: ticker_id }, 
                 raw: true 
                });

                const instrument_key = {
                    exchange:stockDetails?.ticker_exchange,
                    ticker_issuer_name:stockDetails?.ticker_isin_no
                }
            const response = await this.brokerMethods.getUpstoxLTPData(instrument_key,this.userId)
            return response

        } catch (error) {
            throw error;
        }
    }

    
}

const createGttOrderObject = (orderObject, options = {}) => {
    const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
    const newUnits = orderUnits - closeUnits;

    return {
        type: "SINGLE",
        quantity: newUnits,
        product: options?.productType == "INTRADAY" ? "I" : "D",
        trigger_price: orderObject.order_open_price,
        transaction_type: orderObject.order_type === "BUY" ? "BUY" : "SELL",
        userID: orderObject.order_user_id,
        tickerId: orderObject.order_ticker_id

    }
}

const modifyGttOrderObject = (orderObject, options = {}) => {
    const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
    const newUnits = orderUnits - closeUnits;

    return {
        gtt_order_id: orderObject.broker_gtt_id,
        userID: orderObject.order_user_id,
        tickerId: orderObject.order_ticker_id,
        quantity: newUnits,
        type: "SINGLE",
        trigger_price: orderObject.order_open_price,
    }
}

const cancelGttOrderObject = (orderToCancel, options = {}) => {
    return {
        gtt_order_id: orderToCancel.broker_gtt_id,
        userID: orderToCancel.order_user_id
    }
}

const createUpstoxOrderObject = (orderObject, options = {}) => {
    const orderType = options?.orderType == "MARKET" ? "MARKET" : "LIMIT";
    const productType = options?.productType == "INTRADAY" ? "I" : "D";

    const orderUnits = Math.abs(convertToUnits(orderObject.order_units));
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units));

    const newUnits = orderUnits - closeUnits;

    const placeOrderObject = {
        tickerId: orderObject.order_ticker_id,
        userID: orderObject.order_user_id,
        transaction_type: orderObject.order_type === "BUY" ? "BUY" : "SELL",
        quantity: orderObject.order_type == "BUY"
            ? newUnits
            : newUnits,
        product: productType,
        order_type: orderType,
        validity: "DAY",
        disclosed_quantity: 0
    }

    if (orderType === "LIMIT")
        placeOrderObject.price = orderObject.order_open_price;
    return placeOrderObject;
}


const modifyUpstoxOrderObject = (orderObject, options = {}) => {
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
    const productType = options?.productType === "INTRADAY" ? "I" : "D";

    const orderUnits = Math.abs(convertToUnits(orderObject.order_units));
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units));

    const newUnits = orderUnits - closeUnits;

    const modifyOrderObject = {
        order_id: orderObject?.broker_order_id,
        userID: orderObject.order_user_id,
        quantity: newUnits,
        order_type: orderType,
        product: productType,
        validity: "DAY",
        disclosed_quantity: 0,
    }

    if (orderType === "LIMIT") 
        modifyOrderObject.price = orderObject.order_open_price;
        return modifyOrderObject
    }




  
    module.exports = upstoxBroker;