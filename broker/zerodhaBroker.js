const { zerodhaPlaceOrder, zerodhaModifyOrder, zerodhaCancelOrder, zerodhaCreateGTTOrder, zerodhaModifyGTTOrder, zerodhaCancelGTTOrder, zerodhaIndividualOrderStatus, zerodhaGetGTTOrders, getZerodhaLiveMarketData, getZerodhaLTPData } = require("../controllers/brokerApis/zerodha/zerodhaMethod");
const { BrokerInterface } = require("./broker");
const { convertToUnits } = require("../controllers/reuse/conversion");
const { options } = require("joi");
const { placeOrderResponseDTO, modifyOrderResponseDTO, cancelOrderResponseDTO, gttPlaceOrderResponse, gttModifyOrderResponse, gttCancelOrderResponse, fundAndMarginResponse, orderStatusResponseDTO, gttGetOrderResponse } = require("../util/dto/zerodhaResponseData");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");


class ZerodhaBroker extends BrokerInterface {
    constructor(userId) {
        super();
        this.userId = userId;
        // this.brokerWebSocketController = require("../controllers/websocket/zerodhaWebSocket/brokerWebSocketController");
        // this.brokerMethods = require("../controllers/brokerApis/zerodha/zerodhaMethod");
    }

    async webSocketOrderStatus(userId, options) {
        return await this.brokerWebSocketController.zerodhaWebSocketOrderStatus(
            userId
        );
    }

    async restartWebSocket_2_POINT_0(jwtToken, feedToken) {
        return await this.brokerWebSocketController.restartWebSocket_2_POINT_0(
            jwtToken, feedToken
        );
    }

    async startZerodhaSocketPrice() {
        return await this.brokerZerodhaSocketController.startZerodhaSocketPrice();
    }

    async verifyOrderBookofUser(userId) {
        return await this.brokerMethods.verifyZerodhaOrderBookOfUser(userId);
    }



    async placeOrder(order, options = {}) {
        try {
            const placeOrderObject = createZerodhaOrderObject(order, options);
            const response = await zerodhaPlaceOrder(placeOrderObject, order);
            const formatResponse = placeOrderResponseDTO(response, order.order_stock_name, response?.remoteOrderId);
            console.log("Zerodha Order Response: ", formatResponse);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async modifyOrder(order, options = {}) {
        try {
            const modifyOrderObject = createZerodhaModifyOrderObject(order, options);
            const response = await zerodhaModifyOrder(modifyOrderObject, order);
            const formatResponse = modifyOrderResponseDTO(response, response?.remoteOrderId);
            console.log("Zerodha Modify Order Response: ", formatResponse);
            return formatResponse;
        }
        catch (error) {
            throw error;
        }
    }

    async cancelOrder(orderToCancel) {
        try {
            const order_id = orderToCancel.broker_order_id;
            const remoteOrderId = orderToCancel.broker_uid;

            const cancelOrderResponse = await zerodhaCancelOrder(order_id, orderToCancel.order_user_id);
            const formatResponse = cancelOrderResponseDTO(cancelOrderResponse, orderToCancel.order_stock_name, remoteOrderId);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getOrderDetails(orderDetails) {
        try {
            const orderId = orderDetails.order_broker_id;

            const orderStatusResponse = await zerodhaIndividualOrderStatus(
                orderId,
                this.userId,
            );
            const formatResponse = orderStatusResponseDTO(orderStatusResponse)
            return formatResponse?.data;
        } catch (error) {
            throw error;
        }
    }

    async placeGttOrder(order, options) {
        try {
            const gttOrderObject = zerodhaGttPlaceorderObject(order, options)
            const response = await zerodhaCreateGTTOrder(gttOrderObject, order)
            const formatResponse = gttPlaceOrderResponse(response)
            return formatResponse;

        } catch (error) {
            throw error;
        }
    }

    async modifyGttOrder(order, options) {
        try {
            const gttModifyOrderObject = zerodhaGTTModifyOrderObject(order, options)
            const response = await zerodhaModifyGTTOrder(gttModifyOrderObject, order)
            const formatResponse = gttModifyOrderResponse(response)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async cancelGttOrder(orderToCancel) {
        try {
            const gttCancelOrderObject = zerodhaGTTCancelOrderObject(orderToCancel);
            const cancelGttOrderResponse = await zerodhaCancelGTTOrder(
                this.userId,
                gttCancelOrderObject
            );

            const formatResponse = gttCancelOrderResponse(cancelGttOrderResponse, orderToCancel.order_stock_name);
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getGttOrderDetails(orderDetails) {
        try {
            const gtt_order_id = orderDetails.broker_gtt_id;
            const gttDetails = await zerodhaGetGTTOrders(
                this.userId,
                gtt_order_id
            )
            const formatResponse = gttGetOrderResponse(gttDetails)
            return formatResponse;
        } catch (error) {
            throw error;
        }
    }

    async getFundsAndMargin() {
        try {
            const FundMarginResponse = await zerodhaGetFundsAndMargin(this.userId);
            const formatResponse = await fundAndMarginResponse(FundMarginResponse);
            return formatResponse;

        } catch (error) {
            throw error;
        }
    }

    async getCustomerPortfolioGetAllHoldings() {
        try {
            const holdingsResponse = await getZerodhaCustomerPortflioGetAllHoldings(this.userId);
            return holdingsResponse;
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
      const req_body = {
        exchange: stockDetails?.ticker_exchange,
        tradingsymbol: stockDetails?.ticker_security_code,
        symboltoken: stockDetails?.ticker_security_code,
      };
      return await getZerodhaLTPData(req_body, this.userId);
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
          const { ticker_exchange, ticker_security_code } =
            stockDetails;
          const req_body = {
            mode: "FULL",
            exchangeTokens: [
                {
                    exchange: ticker_exchange,
                    tradingsymbol:ticker_security_code
                }
            ]
          };
          return await getZerodhaLiveMarketData(req_body, this.userId);
        } catch (error) {
          throw error;
        }
      }
    
    
}

const createZerodhaOrderObject = (orderObject, options = {}) => {
    const orderType = options?.orderType == "MARKET" ? "MARKET" : "LIMIT";
    const productType =
        options?.productType === "INTRADAY" ? "MIS" : "CNC";

    const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
    const newUnits = orderUnits - closeUnits;

    const placeOrderObject = {
        exchange: orderObject.exchange,
        tradingsymbol: orderObject.order_stock_name,
        transaction_type: orderObject.order_type,
        order_type: orderType,
        quantity: newUnits,
        product: productType,
        validity: "DAY",
        disclosed_quantity: 0,
        user_id: orderObject.order_user_id,
        trigger_price: 0
    }

    if (orderType == "LIMIT")
        placeOrderObject.Price = Number(orderObject.order_open_price);
    return placeOrderObject;
}

const createZerodhaModifyOrderObject = (orderObject, options = {}) => {
    const orderType = options?.orderType == "MARKET" ? "MARKET" : "LIMIT";

    const modifyOrderObject = {
        order_id: orderObject.order_broker_id,
        quantity: orderObject.order_type == "BUY"
            ? orderObject.order_units
            : -orderObject.order_units,
        user_id: orderObject.order_user_id,
        order_type: orderType,
    }

    if (orderType == "LIMIT")
        modifyOrderObject.price = orderObject.order_open_price;
    return modifyOrderObject;
}

const zerodhaGttPlaceorderObject = (orderObject, options = {}) => {
    const orderUnits = Math.abs(convertToUnits(orderObject.order_units))
    const closeUnits = Math.abs(convertToUnits(orderObject.order_closed_units))
    const newUnits = orderUnits - closeUnits
    return {
        exchange: orderObject.order_exchange,
        tradingsymbol: orderObject.order_stock_name,
        trigger_values: orderObject.order_open_price,
        transaction_type: orderObject.order_type,
        quantity: orderObject.order_type == "BUY"
            ? newUnits
            : -newUnits,
        product: "CNC",
        order_type: "LIMIT",
        user_id: orderObject.order_user_id,
    }
}


const zerodhaGTTModifyOrderObject = (orderObject, options = {}) => {
    return {
        trigger_id: orderObject.broker_gtt_id,
        exchange: orderObject.order_exchange,
        tradingsymbol: orderObject.order_stock_name,
        trigger_values: orderObject.order_open_price,
        transaction_type: orderObject.order_type,
        quantity: orderObject.order_type == "BUY"
            ? newUnits
            : -newUnits,
        product: "CNC",
        order_type: "LIMIT",
        user_id: orderObject.order_user_id,

    }
}

const zerodhaGTTCancelOrderObject = (orderToCancel, options = {}) => {
    return {
        trigger_id: orderToCancel.broker_gtt_id
    }
}
module.exports = ZerodhaBroker;