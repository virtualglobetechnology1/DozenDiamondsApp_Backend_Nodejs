const TradingService = require('../../../broker/tradingService');
const { InternalServerError } = require('../../errorhandler/responseHandler');
const { dd_orders } = require('../../../models/order/orderModel');
const { verifyOrderBookOfUser } = require('../../brokerApis/angelOneApis/angelOneMethods');
const { fetchOrderDetailsByBrokerOrderId, userSockets, userSocketConnecting, fetchOrderDetailsByBrokerGttOrderId, handleAngelOneErrorStatus } = require('./brokerWebSocketMethods');
const { orderQueue } = require('../../../checkQueue');
const { convertToCurrency } = require('../../reuse/conversion');
const { updateCountFieldsInAccountTbl } = require('../../account/accountMethods');

const createRealTradingOrder = async (orderObject, options = {}) => {
    try {
        let isInitialBuy = false;
        if (options.isInitialBuy && options.isInitialBuy == true) {
            isInitialBuy = options.isInitialBuy;
        }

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

        const user = { broker: "AngelOne", userId: orderObject.order_user_id }
        const traTradingService = new TradingService(user);
        if (isDuplicateOrder != null && options.GTT_ORDER) {
            duplicateOrderList.push(orderObject);
        } else {
            console.log("Going in angelOneWebsocketOrderStatus");
            const isGreaterThan250 = orderObject.order_open_price >= 250;
            if (isGreaterThan250) {
                const orderIsBuy = orderObject.order_type == "BUY";
                const difference = orderIsBuy
                    ? (convertToCurrency(orderObject.order_open_price) % 0.05).toFixed(2)
                    : (
                        0.05 -
                        (convertToCurrency(orderObject.order_open_price) % 0.05)
                    ).toFixed(2);

                if (convertToCurrency(difference) != 0.05) {
                    if (orderIsBuy) {
                        const newPrice = (
                            convertToCurrency(orderObject.order_open_price) -
                            convertToCurrency(difference)
                        ).toFixed(2);
                        orderObject.order_open_price = newPrice;
                    } else {
                        const newPrice = (
                            convertToCurrency(orderObject.order_open_price) +
                            convertToCurrency(difference)
                        ).toFixed(2);
                        orderObject.order_open_price = newPrice;
                    }
                }
            }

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
                    orderObject.order_id = orderDetails.order_id;
                    createOrderList.push(orderDetails);

                } else if (placeOrderDetails.status == "rejected") {
                    const orderDetails = await fetchOrderDetailsByBrokerOrderId(response.data.orderid);
                    orderObject.order_id = orderDetails.order_id;
                    // If reason is ckt limit
                    if (placeOrderDetails.text.includes("circuit limit")) {
                        createOrderList.push(orderDetails);
                    } else {
                        await dd_orders.update({ order_status: "REJECTED_BY_BROKER" }, { where: { order_id: orderDetails.order_id } });
                        throw new InternalServerError("Order rejected by AngelOne", 422, placeOrderDetails.text);
                    }
                }
            } else {
                console.log("Error in createRealTradingOrder_____", response);
                await handleAngelOneErrorStatus(response);
                // throw new InternalServerError(response.message, response.errorcode);
            }

            if (isInitialBuy == true) {
                console.log("Adding order to queue for processing...");
                // await orderQueue.add(orderObject, { delay: 120000 });
                // await orderQueue.add(orderObject, { delay: 1000 * 30 }); // 30 seconds delay
            }

            await updateCountFieldsInAccountTbl(
                orderObject.order_user_id,
                orderObject.order_trading_mode
            );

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