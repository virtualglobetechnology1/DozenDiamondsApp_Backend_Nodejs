const TradingService = require('../../../broker/tradingService');
const { InternalServerError } = require('../../errorhandler/responseHandler');
const { dd_orders } = require('../../../models/order/orderModel');
const { verifyOrderBookOfUser } = require('../../brokerApis/angelOneApis/angelOneMethods');
const { fetchOrderDetailsByBrokerOrderId, userSockets, userSocketConnecting } = require('./brokerWebSocketMethods');

const createRealTradingOrder = async (orderObject, options = {}) => {
    try {
        const user = {
            broker: "AngelOne",
            userId: orderObject.order_user_id
        }
        const traTradingService = new TradingService(user);

        console.log("IN createRealTradingOrder", orderObject)
        if (!orderObject.order_original_id) {
            const largestOriginalId = await dd_orders.max("order_original_id");
            orderObject.order_original_id = largestOriginalId + 1;
        }

        let duplicateOrderList = [];
        let createOrderList = [];

        let isDuplicateOrder = await dd_orders.findOne({
            where: orderObject,
            raw: true,
        });

        console.log(isDuplicateOrder)
        if (isDuplicateOrder != null && options.GTT_ORDER) {
            duplicateOrderList.push(orderObject);
        } else {
            console.log("Going in angelOneWebsocketOrderStatus");
            await traTradingService.webSocketOrderStatus(orderObject.order_user_id);

            const message = await verifyOrderBookOfUser(orderObject.order_user_id);

            // before creating new order clear timeOut if there is any close socket connection exist
            if (userSockets[orderObject.order_user_id]?.closeSocketTimeout) {
                const previousCloseSocketTimeout = userSockets[orderObject.order_user_id].closeSocketTimeout;
                clearTimeout(previousCloseSocketTimeout);
            }

            const response = await traTradingService.placeOrder(orderObject, options);
            // const response = await angelOnePlaceOrder(createAngelOnePlaceOrderObject(orderObject, options), orderObject);

            console.log("response from angelOnePlaceOrder", response);
            if (response.status == true) {
                orderObject.broker_order_id = response.data.orderid;
                orderObject.broker_uid = response.data.uniqueorderid;
                const placeOrderDetails = await traTradingService.getOrderDetails({ broker_uid: response.data.uniqueorderid });
                // const placeOrderDetails = await angelOneIndividualOrderStatus(orderObject.order_user_id, response.data.uniqueorderid);
                console.log("placeOrderDetails", placeOrderDetails);

                if (placeOrderDetails.status == "open" || placeOrderDetails.status == "complete") {
                    const orderDetails = await fetchOrderDetailsByBrokerOrderId(response.data.orderid);
                    createOrderList.push(orderDetails);

                } else if (placeOrderDetails.status == "rejected") {
                    const orderDetails = await fetchOrderDetailsByBrokerOrderId(response.data.orderid);
                    // If reason is ckt limit
                    if (placeOrderDetails.text.includes("circuit limit")) {
                        createOrderList.push(orderDetails);
                    } else {
                        await dd_orders.update({ order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderDetails.order_id } });
                        throw new InternalServerError("Order rejected by AngelOne", 422, placeOrderDetails.text);
                    }
                }
            } else {
                console.log("Error in createRealTradingOrder", response.errorcode);
                throw new InternalServerError(response.message, response.errorcode);
            }

            return {
                status: true,
                duplicateOrderList: duplicateOrderList,
                createOrderList: createOrderList,
            };
        }
    } catch (error) {
        console.log("Error in createRealTradingOrder: ", error);
        throw error;
        // return { status: false, message: "Error", error: error };
    }
};

module.exports = {
    createRealTradingOrder
}