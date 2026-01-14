const { convertToUnits, convertToCurrency } = require("../controllers/reuse/conversion");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { BrokerInterface } = require("./broker");
const { sharekhanPlaceOrder, orderStatusByIdResponse, sharekhanCancelOrderDTO, gttPlaceOrderResponse, gttGetOrderResponse, gttCancelOrderResponse, fundAndMarginResponse, sharekhanGetAllHoldingsDTO, getTradeBookResponse, getOrderBookBookResponse, sharekhanGetHoldingsDTO, sharekhanGetPortfolioDTO } = require("../util/dto/shareKhanResponseData");

class ShareKhanBroker extends BrokerInterface {
    constructor(userId) {
        super();
        this.userId = userId;
        this.brokerMethods = require("../controllers/brokerApis/sharKhanApis/sharKhanMethods")
        this.brokerWebSocketController = require("../controllers/websocket/shareKhanWebsocket/brokerWebSocketController")
    }

    async webSocketOrderStatus(userId, options) {
        return await this.brokerWebSocketController.shareKhanWebsocketOrderStatus(userId)
    }

    async verifyOrderBookofUser(userId) {
        return true;
    }

    async restartWebSocket2POINT0(user_id, token) {
        return true
    }

    async getFundsAndMargin() {
        try {
            const fundMarginResponse = await this.brokerMethods.sharekhanGetFunds(this.userId);
            const formatResponse = fundAndMarginResponse(fundMarginResponse);
            return formatResponse?.data;
        } catch (error) {
            throw error
        }
    }

    async getCustomerPortfolioGetAllHoldings() {
        try {
            const response = await this.brokerMethods.sharekhanGetHoldings(this.userId);
            const formatResponse = sharekhanGetAllHoldingsDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getCustomerPortfolioGetHoldings() {
        try {
            const response = await this.brokerMethods.sharekhanGetHoldings(this.userId);
            const formatResponse = sharekhanGetHoldingsDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getCustomerProfileData() {
        try {
            const response = await this.brokerMethods.getShareKhanCustomerProfileData(this.userId);
            const formatResponse = sharekhanGetPortfolioDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async placeOrder(order, options = {}) {
        try {
            const { handlePlaceOrderResponse } = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketMethods");
            const placeOrderObject = createPlaceOrderObject(order, options)
            const response = await this.brokerMethods.sharekhanPlaceOrder(placeOrderObject, order)
            const formatResponse = sharekhanPlaceOrder(response)
            await handlePlaceOrderResponse(formatResponse, order);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async modifyOrder(order, options = {}) {
        try {
            const orderDetailsResponse = await this.getOrderDetails(order);

            const modifyOrderObject = createModifyOrderObject(order, options, orderDetailsResponse)
            const response = await this.brokerMethods.sharekhanModifyOrder2(modifyOrderObject, order)
            const formatResponse = sharekhanPlaceOrder(response)
            return formatResponse;
            // not done
        } catch (error) {
            throw error;
        }
    }

    async cancelOrder(orderToCancel) {
        try {
            const order_id = orderToCancel.broker_order_id;
            const cancelOrderResponse = await this.brokerMethods.sharekhanCancelOrderByOrderId(
                order_id,
                this.userId
            )
            const formatResponse = sharekhanCancelOrderDTO(cancelOrderResponse)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async placeGttOrder(order, options) {
        try {
            const { handlePlaceGTTOrderResponse } = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketMethods");
            const gttOrderObject = createGttOrderObject(order, options = {})
            const response = await this.brokerMethods.sharekhanPlaceGTTOrder(gttOrderObject, order)
            const formatResponse = gttPlaceOrderResponse(response);
            await handlePlaceGTTOrderResponse(formatResponse, order);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async modifyGttOrder(order, options) {
        try {
            const orderDetailsResponse = await this.getGttOrderDetails(order);
            const gttOrderObject = modifyGttOrderObject(order, options = {}, orderDetailsResponse)
            const response = await this.brokerMethods.sharekhanModifyGTTOrder(gttOrderObject, order)
            const formatResponse = gttPlaceOrderResponse(response)
            return formatResponse;

            // not done
        } catch (error) {
            throw error;
        }
    }

    async cancelGttOrder(orderToCancel) {
        try {
            const ruleDetailsObj = cancelGttOrderObject(orderToCancel);
            const cancelGttOrderResponse = this.brokerMethods.sharekhanCancelOrderByOrderId(ruleDetailsObj.broker_gtt_id, ruleDetailsObj.order_user_id)
            const formatResponse = gttCancelOrderResponse(cancelGttOrderResponse);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getOrderDetails(orderDetails) {
        try {
            const uniqueOrderId = orderDetails.broker_uid;
            const exchange = orderDetails?.order_exchange
            const orderStatusResponse = await this.brokerMethods.shareKhanGetOrderById(
                this.userId,
                uniqueOrderId,
                exchange
            );  

            const formatResponse = orderStatusByIdResponse(orderStatusResponse);
            if(formatResponse.status == true){
                formatResponse.data.uniqueorderid = orderDetails.broker_uid;
            }
            return formatResponse?.data;
        } catch (error) {
            throw error;
        }
    }

    async getGttOrderDetails(orderDetails) {
        try {
            console.log("orderDetails", orderDetails)
            const gtt_order_id = orderDetails.broker_gtt_id;
            const rule_details_res = await this.brokerMethods.shareKhanGetOrderById(
                this.userId,
                gtt_order_id
            )
            const formatResponse = gttGetOrderResponse(rule_details_res)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getLatestPrice(ticker_id) {
        try {
            const stockDetails = await dd_ticker_list.findOne({
                where: { ticker_id: ticker_id },
                raw: true,
            })

            const tickerDetails = {
                tickerId: ticker_id,
                ticker: stockDetails.ticker,
                exchange: stockDetails?.ticker_exchange
            }
            return await this.brokerMethods.shareKhanGetLatestPrice(tickerDetails)
        } catch (error) {
            throw error;
        }
    }

    async getTradeBook(orderId) {
        try {
            const api_trade_book_details = await this.brokerMethods.sharekhanGetTradeBook(this.userId, orderId);
            const formatResponse = getTradeBookResponse(api_trade_book_details);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }
    async getOrderBook() {
        try {
            const api_order_book_details = await this.brokerMethods.sharekhanGetOrdersForDay(this.userId);
            const formatResponse = getOrderBookBookResponse(api_order_book_details);
            return formatResponse;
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
            return await this.brokerMethods.getShareKhanLiveMarketData(req_body, this.userId);
        } catch (error) {
            throw error;
        }
    }
}
//handle place order responese  _>function  

const createPlaceOrderObject = (orderObject, options = {}) => {
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";

    const orderUnits = Math.abs(convertToUnits(orderObject.order_units));
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units));
    const newUnits = orderUnits - closeUnits;

    const transactionType = orderObject.order_type == "BUY" ? "B" : "S"
    const afterHour = validateAfterHourParameter();

    const placeOrderObject = {
        "transactionType": transactionType,
        "quantity": newUnits,
        "disclosedQty": 0,
        "triggerPrice": "0",
        "rmsCode": "ANY",
        "afterHour": afterHour,
        "orderType": "NORMAL",
        "validity": "GFD",
        "requestType": "NEW",
        "productType": "INVESTMENT",
        "userID": orderObject.order_user_id
    }

    if (orderType == "LIMIT") {
        placeOrderObject.price = (convertToCurrency(orderObject.order_open_price)).toFixed(2);
    }
    return placeOrderObject;
}


const createModifyOrderObject = (orderObject, options = {}, orderResponse) => {
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
    const transactionType = orderObject.order_type == "BUY" ? "B" : "S"
    const afterHour = validateAfterHourParameter();

    const modifyOrderObject = {
        "orderId": orderObject?.broker_order_id,
        "transactionType": transactionType,
        "quantity": orderObject.order_type == "BUY"
            ? orderObject.order_units
            : -orderObject.order_units,
        "executedQty": orderResponse?.execQty || 0,
        "disclosedQty": 0,
        "triggerPrice": "0",
        "rmsCode": orderResponse?.rmsCode || "ANY",
        "afterHour": afterHour,
        "orderType": "NORMAL",
        "validity": "GFD",
        "exchange": orderObject.order_exchange == "NSE" ? "NC" : "BC",
        "requestType": "MODIFY",
        "productType": "INVESTMENT",
        "userID": orderObject.order_user_id
    }

    if (orderType == "LIMIT") {
        modifyOrderObject.price = (convertToCurrency(orderObject.order_open_price)).toFixed(2);
    }
    return modifyOrderObject
}

const createGttOrderObject = (orderObject, options = {}) => {
    const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
    const newUnits = orderUnits - closeUnits;
    const transactionType = orderObject.order_type == "BUY" ? "B" : "S"
    const exchange = orderObject.order_exchange == "NSE" ? "NC" : "BC"
    const afterHour = validateAfterHourParameter();

    return {
        "transactionType": transactionType,
        "quantity": newUnits,
        "disclosedQty": 0,
        "triggerPrice": "0",
        "rmsCode": "ANY",
        "afterHour": afterHour,
        "orderType": "NORMAL",
        "validity": "MyGTD",
        "requestType": "NEW",
        "productType": "INVESTMENT",
        "userID": orderObject.order_user_id,
        "price": (convertToCurrency(orderObject.order_open_price)).toFixed(2),
        "exchange": exchange,
        "gtdd": getDateAfterDays(179)

    }

}

const modifyGttOrderObject = (orderObject, options = {}, orderResponse) => {
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
    const transactionType = orderObject.order_type == "BUY" ? "B" : "S"
    const afterHour = validateAfterHourParameter();

    const modifyOrderObject = {
        "orderId": orderObject?.broker_order_id,
        "transactionType": transactionType,
        "quantity": orderObject.order_type == "BUY"
            ? orderObject.order_units
            : -orderObject.order_units,
        "executedQty": orderResponse?.execQty || 0,
        "disclosedQty": 0,
        "triggerPrice": "0",
        "rmsCode": orderResponse?.rmsCode || "ANY",
        "afterHour": afterHour,
        "orderType": "NORMAL",
        "validity": "MyGTD",
        "exchange": orderObject.order_exchange == "NSE" ? "NC" : "BC",
        "requestType": "MODIFY",
        "productType": "INVESTMENT",
        "userID": orderObject.order_user_id,
        "gtdd": getDateAfterDays(179)
    }

    if (orderType == "LIMIT") {
        modifyOrderObject.price = (convertToCurrency(orderObject.order_open_price)).toFixed(2);
    }
    return modifyOrderObject

}

const cancelGttOrderObject = (orderToCancel, options = {}) => {
    return {
        al_id: orderToCancel.broker_gtt_id,
        userID: orderToCancel.order_user_id
    }
}

function getDateAfterDays(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);

  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();

  return `${dd}/${mm}/${yyyy}`;
}


const validateAfterHourParameter = () => {
    const now = new Date();
    const istTime = new Date(
        now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" })
    );

    const hours = istTime.getHours();
    const minutes = istTime.getMinutes();

    // Market hours: 09:15 to 15:30
    const isMarketHours =
        (hours > 9 || (hours === 9 && minutes >= 15)) &&
        (hours < 15 || (hours === 15 && minutes <= 30));

    const afterHour = isMarketHours ? "N" : "Y";
    return afterHour;
}


module.exports = ShareKhanBroker;