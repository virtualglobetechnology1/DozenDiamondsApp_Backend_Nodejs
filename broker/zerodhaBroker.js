const { convertToUnits, convertToCurrency } = require("../controllers/reuse/conversion");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { BrokerInterface } = require("./broker");
const {

    zerodhaPlaceOrderResponseDTO,
    zerodhaModifyOrderResponseDTO,
    zerodhaCancelOrderResponseDTO,
    zerodhaGetOrdersBookResponseDTO,
    zerodhaGetTradeBookResponseDTO,
    zerodhaGetHoldingsResponseDTO,
    zerodhaGetProfileResponseDTO,
    zerodhaGetFundAndMarginResponseDTO

} = require("../util/dto/zerodhaResponseData");

class ZerodhaBroker extends BrokerInterface {

    constructor(userId) {
        super();
        this.userId = userId;
        this.brokerMethods = require("../controllers/brokerApis/zerodha/zerodhaMethod");
    }

    async webSocketOrderStatus(userId, options) {
        const { handleExecutedOrdersOnRestart } = require("../controllers/websocket/angelOneWebSocket/brokerWebSocketController");
        await handleExecutedOrdersOnRestart(userId);
        return true;
    }

    async webSocketOrderStatus(userId, options) {
        return await this.brokerWebSocketController.zerodhaWebsocketOrderStatus(userId);
    }

    async verifyOrderBookofUser(userId) {
        return true;
    }

    async restartWebSocket2POINT0(user_id, token) {
        return true;
    }


    async getFundsAndMargin() {
        try {
            const fundMarginResponse = await this.brokerMethods.zerodhaGetFundsAndMargin(this.userId);
            const formatResponse = zerodhaGetFundAndMarginResponseDTO(fundMarginResponse);
            return formatResponse?.data;
        } catch (error) {
            throw error;
        }
    }

    async getCustomerPortfolioGetAllHoldings() {
        try {
            const response = await this.brokerMethods.getZerodhaCustomerGetAllHoldings(this.userId);
            const formatResponse = zerodhaGetHoldingsResponseDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getCustomerProfileData() {
        try {
            const response = await this.brokerMethods.getCustomerProfile(this.userId);
            const formatResponse = zerodhaGetProfileResponseDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async placeOrder(order, options = {}) {
        try {
            const placeOrderObject = createPlaceOrderObject(order, options);
            const response = await this.brokerMethods.zerodhaPlaceOrder(placeOrderObject, order);
            const formatResponse = zerodhaPlaceOrderResponseDTO(response);

            const { handlePlaceOrderResponse } = require("../controllers/websocket/zerodhaWebSocket/brokerWebSocketMethods");
            await handlePlaceOrderResponse(formatResponse, order);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async modifyOrder(order, options = {}) {
        try {
            const orderDetailsResponse = await this.getOrderDetails(order);
            const modifyOrderObject = createModifyOrderObject(order, options, orderDetailsResponse);
            const response = await this.brokerMethods.zerodhaModifyOrder(modifyOrderObject, order);
            const formatResponse = zerodhaModifyOrderResponseDTO(response);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async cancelOrder(orderToCancel) {
        try {
            const order_id = orderToCancel.broker_order_id;
            const cancelOrderResponse = await this.brokerMethods.zerodhaCancelOrder(order_id, this.userId);
            const formatResponse = zerodhaCancelOrderResponseDTO(cancelOrderResponse);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getOrderDetails(orderDetails) {
        try {
            const uniqueOrderId = orderDetails.broker_uid;
            const exchange = orderDetails?.order_exchange;
            const orderStatusResponse = await this.brokerMethods.zerodhaSingleOrderHistoryMethod(
                this.userId,
                uniqueOrderId,
                exchange
            );
            const formatResponse = zerodhaGetOrderDetails(orderStatusResponse, uniqueOrderId);
            return formatResponse?.data;
        } catch (error) {
            throw error;
        }
    }

    async getLatestPrice(ticker_id) {
        try {
            const stockDetails = await dd_ticker_list.findOne({
                where: { ticker_id: ticker_id },
                raw: true,
            });

            const tickerDetails = {
                tickerId: ticker_id,
                ticker: stockDetails.ticker,
                exchange: stockDetails?.ticker_exchange
            };
            return await this.brokerMethods.zerodhaGetLatestPrice(tickerDetails);
        } catch (error) {
            throw error;
        }
    }

    async getTradeBook(orderId) {
        try {
            const api_trade_book_details = await this.brokerMethods.zerodhaTradeBookMethod(this.userId, orderId);
            const formatResponse = zerodhaGetTradeBookResponseDTO(api_trade_book_details);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getOrderBook() {
        try {
            const api_order_book_details = await this.brokerMethods.getZerodhaOrderBook(this.userId);
            const formatResponse = zerodhaGetOrdersBookResponseDTO(api_order_book_details);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }
}

// -------------------------
// Helper Functions
// -------------------------

const createPlaceOrderObject = (orderObject, options = {}) => {
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
    const orderUnits = Math.abs(convertToUnits(orderObject.order_units));
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units));
    const newUnits = orderUnits - closeUnits;
    const transactionType = orderObject.order_type === "BUY" ? "BUY" : "SELL";

    const placeOrderObject = {
        exchange: orderObject.order_exchange,
        tradingsymbol: orderObject.order_stock_name,
        quantity: newUnits,
        price: 0,
        product: "CNC",
        transaction_type: transactionType,
        order_type: orderType,
        validity: "DAY",
        ticker_id: orderObject.order_ticker_id,
        userID: orderObject.order_user_id
    };

    if (orderType === "LIMIT") {
        placeOrderObject.price = (convertToCurrency(orderObject.order_open_price)).toFixed(2);
    }
    return placeOrderObject;
};

const createModifyOrderObject = (orderObject, options = {}, orderResponse) => {
    const orderType = options?.orderType === "MARKET" ? "MARKET" : "LIMIT";
    const transactionType = orderObject.order_type === "BUY" ? "BUY" : "SELL";

    const modifyOrderObject = {
        exchange: orderObject.order_exchange,
        order_id: orderObject.broker_order_id,
        tradingsymbol: orderObject.order_stock_name,
        quantity: orderObject.order_units,
        order_type: orderType,
        transaction_type: transactionType,
        ticker_id: orderObject.order_ticker_id,
        userID: orderObject.order_user_id
    };

    if (orderType === "LIMIT") {
        modifyOrderObject.price = (convertToCurrency(orderObject.order_open_price)).toFixed(2);
    }
    return modifyOrderObject;
};

module.exports = ZerodhaBroker;
