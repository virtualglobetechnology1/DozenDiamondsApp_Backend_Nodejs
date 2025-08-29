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




    (async () => {
        try {
            const broker = new upstoxBroker(8261);

            const testOrder = {
                order_type: "BUY",
                order_status: "OPEN",
                order_ladder_name: "Sample Ladder",   // from orderDetails.order_ladder_name
                order_user_id: 8261,                   // userId
                order_position_id: 5001,              // orderDetails.order_position_id
                order_ladder_id: 2001,                // orderDetails.order_ladder_id
                order_automated: 1,
                order_open_price: 8.01,                 // limitOrderBuyPrice (example for IDEA)
                order_trading_mode: "CNC",            // orderDetails.order_trading_mode (e.g., CNC/INTRADAY)
                order_units: 2,                       // ✅ changed quantity to 1
                order_closed_units: 0,
                order_cash_gain: 0,
                order_realized_profit: 0,
                order_exchange: "BSE",                // orderDetails.order_exchange
                order_ticker_id: "7298",              // tickerId for IDEA (example)
                order_stock_name: "IDEA",             // ✅ changed from TCS → IDEA
                order_lad_unsold_stocks_cash_gain: 0.00,
                broker_order_id:"250827000001947"
                // broker_gtt_id: "GTT-C25260800129370"
            };

            // const response = await broker.placeGttOrder(testOrder, options = {});
            // const response = await broker.modifyGttOrder(testOrder, options = {})
            // const response = await broker.cancelGttOrder(testOrder)
            // const response  = await broker.getGttOrderDetails(testOrder)
            // const response  = await broker.getFundsAndMargin(8261)
            // const response = await broker.placeOrder(testOrder)
            // const response  = await broker.modifyOrder(testOrder)
            // const response  = await broker.cancelOrder(testOrder)
            const response = await broker.getOrderDetails(testOrder)
            console.log("✅ GTT Order Response:", response);
        } catch (error) {
            console.error("❌ Error placing GTT order:", error);
        }
    })();
    module.exports = upstoxBroker;