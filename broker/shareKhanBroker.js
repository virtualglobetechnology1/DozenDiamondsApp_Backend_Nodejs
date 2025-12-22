const { convertToUnits } = require("../controllers/reuse/conversion");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { BrokerInterface } = require("./broker");
const { sharekhanPlaceOrder, orderStatusByIdResponse, sharekhanCancelOrderDTO, gttPlaceOrderResponse, gttGetOrderResponse, gttCancelOrderResponse, fundAndMarginResponse, sharekhanGetAllHoldingsDTO, getTradeBookResponse, getOrderBookBookResponse, sharekhanGetHoldingsDTO, sharekhanGetPortfolioDTO } = require("../util/dto/shareKhanResponseData");

class ShareKhanBroker extends BrokerInterface {
    constructor(userId) {
        super();
        this.userId = userId;
        this.brokerMethods = require("../controllers/brokerApis/sharKhanApis/sharKhanMethods")
    }

    async webSocketOrderStatus(userId, options) {
        return true;
        // return await this.brokerWebSocketController.shoonyaWebSocketOrderStatus(userId)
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
            const placeOrderObject = createPlaceOrderObject(order, options)
            const response = await this.brokerMethods.sharekhanPlaceOrder(placeOrderObject, order)
            const formatResponse = sharekhanPlaceOrder(response)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async modifyOrder(order, options = {}) {
        try {
            // const modifyOrderObject = createModifyOrderObject(order, options)
            // const response = await this.brokerMethods.sharekhanModifyOrder2(modifyOrderObject, order)
            // const formatResponse = modifyOrderResponseDTO(response, order.order_stock_name, response?.remoteOrderId)
            // return formatResponse;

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
            const gttOrderObject = createGttOrderObject(order, options = {})
            const response = await this.brokerMethods.sharekhanPlaceGTTOrder(gttOrderObject, order)
            const formatResponse = gttPlaceOrderResponse(response)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async modifyGttOrder(order, options) {
        try {
            // const gttOrderObject = modifyGttOrderObject(order, options = {})
            // const response = await this.brokerMethods.sharekhanModifyGTTOrder(gttOrderObject, order)
            // const formatResponse = gttModifyOrderResponse(response)
            // return formatResponse;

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

    const placeOrderObject = {
        "transactionType": transactionType,
        "quantity": newUnits,
        "disclosedQty": 0,
        "triggerPrice": "0",
        "rmsCode": "ANY",
        "afterHour": "N",
        "orderType": "NORMAL",
        "validity": "GFD",
        "requestType": "NEW",
        "productType": "INVESTMENT",
        "userID": orderObject.order_user_id
    }

    if (orderType == "LIMIT") {
        placeOrderObject.price = orderObject.order_open_price;
    }
    return placeOrderObject;
}

const createModifyOrderObject = (orderObject, options = {}) => {
    const prctyp = options?.orderType == "MARKET" ? "MKT" : "LMT";
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
    const prd =
        options?.productType == "INTRADAY" ? "MIS" : "C";

    const modifyOrderObject = {
        exch: orderObject.order_exchange,
        norenordno: orderObject.broker_order_id,
        tysm: orderObject.order_stock_name,
        qty:
            orderObject.order_type == "BUY"
                ? orderObject.order_units
                : -orderObject.order_units,
        prd: prd,
        trantype: orderObject.order_type == "BUY" ? "B" : "S",
        prctyp: prctyp,
        ret: "DAY",
        ticker_id: orderObject.order_ticker_id,
        userID: orderObject.order_user_id
    }

    if (orderType == "LIMIT")
        modifyOrderObject.prc = orderObject.order_open_price;
    return modifyOrderObject
}

const createGttOrderObject = (orderObject, options = {}) => {
    const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
    const newUnits = orderUnits - closeUnits;
    const transactionType = orderObject.order_type == "BUY" ? "B" : "S"
    const exchange = orderObject.order_exchange == "NSE" ? "NC" : "BC"

    return {
        "transactionType": transactionType,
        "quantity": newUnits,
        "disclosedQty": 0,
        "triggerPrice": "0",
        "rmsCode": "ANY",
        "afterHour": "N",
        "orderType": "NORMAL",
        "validity": "MyGTD",
        "requestType": "NEW",
        "productType": "INVESTMENT",
        "userID": orderObject.order_user_id,
        "price": orderObject.order_open_price,
        "exchange": exchange,
        "gtdd": "N"
    }
}

const modifyGttOrderObject = (orderObject, options = {}) => {
    const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
    const newUnits = orderUnits - closeUnits;
    return {
        al_id: orderObject.broker_gtt_id,
        userID: orderObject.order_user_id,
        exch: orderObject.order_exchange,
        tsym:
            orderObject.order_stock_name.endsWith("-EQ")
                ? orderObject.order_stock_name
                : `${orderObject.order_stock_name}-EQ`,
        trantype: orderObject.order_type,
        prctyp:
            options?.orderType == "MARKET" ? "MKT" : "LMT",
        prd:
            options?.productType === "INTRADAY" ? "MIS" : "C",
        ret: "DAY",
        ai_t: "L",
        validity: "GTT",
        qty: newUnits,
        prc: orderObject.order_open_price,
        userID: orderObject.order_user_id


    }
}

const cancelGttOrderObject = (orderToCancel, options = {}) => {
    return {
        al_id: orderToCancel.broker_gtt_id,
        userID: orderToCancel.order_user_id
    }
}

module.exports = ShareKhanBroker;