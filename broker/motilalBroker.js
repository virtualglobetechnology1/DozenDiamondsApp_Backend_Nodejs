const { convertToUnits, convertToCurrency } = require("../controllers/reuse/conversion");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { BrokerInterface } = require("./broker");
const {
    motilalPlaceOrderDTO,
    motilalModifyOrderDTO,
    motilalCancelOrderDTO,
    motilalGetHoldingsDTO,
    motilalGetProfileDTO,
    motilalGetOrdersBookDTO,
    motilalGetTradeBookDTO,
    motilalGetOrderDetailsDTO,
    motilalFundAndMarginDTO

} = require("../util/dto/motilalOswalResponseData");
const { validateAfterHourParameter } = require("../helpers/validators");

class MotilalBroker extends BrokerInterface {
    constructor(userId) {
        super();
        this.userId = userId;
        this.brokerMethods = require("../controllers/brokerApis/motilalOswalApis/motilalOswalMethod");
        this.brokerWebSocketController = require("../controllers/websocket/motilalOswalWebsocket/brokerWebSocketController");
    }

    async webSocketOrderStatus(userId, options) {
        return await this.brokerWebSocketController.motilalWebsocketOrderStatus(userId);
    }

    async verifyOrderBookofUser(userId) {
        return true;
    }

    async restartWebSocket2POINT0(user_id, token) {
        return true;
    }

    async getFundsAndMargin() {
        try {
            const fundMarginResponse = await this.brokerMethods.motilalGetMarginDetail(this.userId);
            const formatResponse = motilalFundAndMarginDTO(fundMarginResponse);
            return formatResponse?.data;
        } catch (error) {
            throw error;
        }
    }

    async getCustomerPortfolioGetAllHoldings() {
        try {
            const response = await this.brokerMethods.motilalDPHolding(this.userId);
            const formatResponse = motilalGetHoldingsDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getCustomerPortfolioGetHoldings() {
        try {
            const response = await this.brokerMethods.motilalDPHolding(this.userId);
            const formatResponse = motilalGetHoldingsDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getCustomerProfileData() {
        try {
            const response = await this.brokerMethods.motilalGetProfile(this.userId);
            const formatResponse = motilalGetProfileDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async placeOrder(order, options = {}) {
        try {
            const { handlePlaceOrderResponse } = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketMethods");
            const placeOrderObject = createMotilalPlaceOrderObject(order, options);
            const response = await this.brokerMethods.motilalPlaceOrder(placeOrderObject, order);
            const formatResponse = motilalPlaceOrderDTO(response);
            await handlePlaceOrderResponse(formatResponse, order);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async modifyOrder(order, options = {}) {
        try {
            const orderDetailsResponse = await this.getOrderDetails(order);
            const modifyOrderObject = createMotilalModifyOrderObject(order, options, orderDetailsResponse);
            const response = await this.brokerMethods.motilalModifyOrder(modifyOrderObject, order);
            const formatResponse = motilalModifyOrderDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async cancelOrder(orderToCancel) {
        try {
            const order_id = orderToCancel.broker_order_id;
            const cancelOrderResponse = await this.brokerMethods.motilalCancelOrder(order_id, this.userId);
            const formatResponse = motilalCancelOrderDTO(cancelOrderResponse);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getOrderDetails(orderDetails) {
        try {
            const uniqueOrderId = orderDetails.broker_uid;
            const exchange = orderDetails?.order_exchange;
            const orderStatusResponse = await this.brokerMethods.motilalOrderDetail(
                this.userId,
                uniqueOrderId,
                exchange
            );
            const formatResponse = motilalGetOrderDetailsDTO(orderStatusResponse, uniqueOrderId);
            return formatResponse?.data;
        } catch (error) {
            throw error;
        }
    }

    async getLatestPrice(ticker_id) {
        try {
            const stockDetails = await dd_ticker_list.findOne({
                where: { ticker_id },
                raw: true
            });

            if (!stockDetails) {
                throw new BadRequestError("Ticker not found");
            }

            const exchange = stockDetails.ticker_exchange;
            const scripcode = stockDetails.ticker_security_code;


            return await this.brokerMethods.motilalGetLTP(
                this.userId,
                exchange,
                scripcode
            );

        } catch (error) {
            throw error;
        }
    }


    async getTradeBook(orderId) {
        try {
            const api_trade_book_details = await this.brokerMethods.motilalTradeBook(this.userId, orderId);
            const formatResponse = motilalGetTradeBookDTO(api_trade_book_details);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getOrderBook() {
        try {
            const api_order_book_details = await this.brokerMethods.motilalOrderBook(this.userId);
            const formatResponse = motilalGetOrdersBookDTO(api_order_book_details);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getMarketData(ticker_id) {
        try {
            const stockDetails = await dd_ticker_list.findOne({
                where: { ticker_id },
                raw: true,
            });
            const { ticker_exchange: exchange, ticker_security_code: symboltoken } = stockDetails;
            const req_body = {
                mode: "FULL",
                exchangeTokens: { [exchange]: [symboltoken] },
            };
            return await this.brokerMethods.getMotilalLiveMarketData(req_body, this.userId);
        } catch (error) {
            throw error;
        }
    }
}

// Helpers for Motilal Orders
const createMotilalPlaceOrderObject = (orderObject, options = {}) => {
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
    const transactionType = orderObject.order_type === "BUY" ? "BUY" : "SELL";
    const isAfterMarket = validateAfterHourParameter();

    const placeOrderObject = {
        clientcode: options?.clientCode || "",               // Dealer only
        exchange: orderObject.order_exchange || "NSE",
        buyorsell: transactionType,
        ordertype: orderType,
        producttype: "DELIVERY",
        orderduration: "DAY",
        price: orderType === "LIMIT"
            ? Number(convertToCurrency(orderObject.order_open_price))
            : 0,
        triggerprice: 0,
        quantityinlot: Math.abs(convertToUnits(orderObject.order_units)),
        disclosedquantity: 0,
        amoorder: isAfterMarket ? "Y" : "N",
        algoid: "",
        goodtilldate: options?.goodTillDate || "",
        tag: (options?.tag || "").substring(0, 10),
        participantcode: options?.participantCode || ""
    };

    return placeOrderObject;
};


const createMotilalModifyOrderObject = (
    orderObject,
    options = {},
    orderResponse = {}
) => {
    const orderType =
        options?.orderType === "MARKET" ? "MARKET" : "LIMIT";

    const modifyOrderObject = {
        clientcode: options?.clientCode || "",               // Dealer only
        uniqueorderid: orderObject.broker_order_id,          // Motilal order id
        newordertype: orderType,
        neworderduration: "DAY",
        newquantityinlot: Math.abs(convertToUnits(orderObject.order_units)),
        newdisclosedquantity: 0,
        newprice: orderType === "LIMIT"
            ? Number(convertToCurrency(orderObject.order_open_price))
            : 0,
        newtriggerprice: 0,
        newgoodtilldate: "",
        lastmodifiedtime: orderResponse?.lastmodifiedtime || "",
        qtytradedtoday: orderResponse?.qtytradedtoday || 0
    };

    return modifyOrderObject;
};

module.exports = MotilalBroker;
