const { BrokerInterface } = require("./broker");
const { placeOrderResponseDTO } = require("../util/dto/zerodhaResponseData");
const { zerodhaGetFundsAndMargin, zerodhaPlaceOrder } = require("../controllers/brokerApis/zerodha/zerodhaMethod");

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

    async placeOrder(order, options = {}) {
        try {
            const placeOrderObject = createPlaceOrderObject(order, options);

            const response = await this.brokerMethods.zerodhaPlaceOrder(
                placeOrderObject,
                order
            );

            const formattedResponse = placeOrderResponseDTO(
                response,
                order.order_stock_name,
                response?.remoteOrderId
            );

            return formattedResponse;
        } catch (error) {
            throw error;
        }
    }


    async getFundsAndMargin() {
    try {
      return await this.brokerMethods.zerodhaGetFundsAndMargin (this.userId);
    } catch (error) {
      throw error;
    }
  }
}




module.exports = { ZerodhaBroker };
