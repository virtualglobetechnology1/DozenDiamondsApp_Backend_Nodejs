const { WebSocket } = require("ws");
const { dd_broker } = require("../../models/broker/brokerModel");
const { errorResponse, BadRequestError, AuthorizationError, InternalServerError } = require("../errorhandler/responseHandler");
const { dd_orders } = require("../../models/order/orderModel");
const { executeOrderForRealTrading,
    // cancelPartialExecutedOrderForRealTrading
} = require("../order/orderMethods");
const { dd_ladders_implementation } = require("../../models/ladder/ladderModels");
const { angelOneIndividualOrderStatus } = require("../brokerApis/angelOneApis/angelOneMethods");

const WEBSOCKET_URL = "wss://tns.angelone.in/smart-order-update";
// const user_id = 1103;

let ws;
const angelOneWebsocketOrderStatus = async (user_id) => {
    try {
        console.log("In angelOneWebsocketOrderStatus");
        if (user_id && ws?.clientId === user_id) {
            console.log("Connection already exists for user:", user_id);
            return;
        }

        const dd_broker_details = await dd_broker.findOne({
            where: { reg_id: user_id, broker_name: "AngelOne" },
            raw: true,
        });

        if (!dd_broker_details || !dd_broker_details.broker_other_details.jwtToken) {
            throw new BadRequestError("Authorization token not found.");
        }

        await new Promise((resolve, reject) => {
            ws = new WebSocket(WEBSOCKET_URL, {
                headers: {
                    Authorization: `Bearer ${dd_broker_details.broker_other_details.jwtToken}`,
                },
            });

            ws.on("open", () => {
                console.log("Connected to the WebSocket server.");
                ws.clientId = user_id;
                resolve();
            });

            ws.on("error", (error) => handleAngelOneWebSocketOrderStatusError(error, reject));
        });

        ws.on("message", (data) => {
            try {
                const response = JSON.parse(data);
                console.log("Received message:", response);
                if (response["order-status"]) {
                    handleAngelOneOrderStatus(response["order-status"], response);
                }
            } catch (error) {
                throw error
            }
        });

        // ws.on("error", (error) => handleAngelOneWebSocketOrderStatusError(error));

    } catch (error) {
        throw error;
    }
}

async function handleAngelOneOrderStatus(orderStatus, response) {
    try {
        const brokerOrderId = response?.orderData?.orderid;
        const orderObject = await fetchOrderDetailsByBrokerOrderId(brokerOrderId);
        const ladderDetails = await fetchLadderDetails(orderObject?.order_ladder_id);

        switch (orderStatus) {
            case "AB00": // Order Open
                console.log("after-successful connection", response);
                break;

            case "AB01": // Order Open
                console.log("Order created:", response);
                break;

            case "AB02": // Order Cancelled
                console.log("Order cancelled:", response);
                break;

            case "AB03": // Order Rejected
                await handleRejectedOrder(orderObject, ladderDetails);
                break;

            case "AB04": // Order modified
                console.log("Order modified:", response);
                break;

            case "AB05": // Order complete
                await handleCompletedOrder(orderObject, ladderDetails);
                break;

            case "AB06": // after market order req received
                console.log("after market order req received");
                break;

            case "AB07": // cancelled after market order
                console.log("cancelled after market order");
                break;

            case "AB08": // modify after market order req received
                console.log("modify after market order req received");
                break;

            case "AB09": // Order open pending ( partial executed )
                // await handlePartialOrder(orderObject, ladderDetails);
                break;

            case "AB10": // Order open pending ( partial executed )
                console.log("trigger pending");
                break;

            case "AB11": // Order open pending ( partial executed )
                // await handlePartialOrder(orderObject, ladderDetails);
                console.log("modify pending");
                break;

            default:
                console.log("Unknown order status:", orderStatus, response);
                break;
        }
    } catch (error) {
        throw error
    }
}

async function handleRejectedOrder(orderObject, ladderDetails) {
    try {
        if(orderObject){
            const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
            await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode);
        }
    } catch (error) {
        console.log("Error in handleRejectedOrder: ", error);
        throw error;
    }
}

async function handleCompletedOrder(orderObject, ladderDetails) {
    try {
        if (orderObject) {// order already exist
            const isInitialBuyExecuted = ladderDetails?.lad_initial_buy_executed ? false : true;
            await executeOrderForRealTrading(orderObject, isInitialBuyExecuted, "", orderObject.order_user_id, orderObject.order_trading_mode);
        }
    } catch (error) {
        console.log("Error in handleCompletedOrder: ", error);
        throw error;
    }
}

async function handlePartialOrder(orderObject, ladderDetails) {
    try {
        console.log("Order is partially executed:");
        // const responseMessage = await cancelPartialExecutedOrderForRealTrading(orderObject.order_user_id, orderObject.broker_order_id);
        if (responseMessage === "SUCCESS") {
            const statusResponse = await angelOneIndividualOrderStatus(orderObject.order_user_id, responseMessage.data.uniqueorderid);
            if (statusResponse.orderstatus === "cancelled") {
                await executeOrderForRealTrading(orderObject, ladderDetails.lad_initial_buy_executed ? false : true, "", orderObject.order_user_id, orderObject.order_trading_mode, "PARTIALLY_CLOSED");
            }
        }
    } catch (error) {
        console.log("Error in handlePartialOrder: ", error);
        throw error;
    }
}

const handleAngelOneWebSocketOrderStatusError = (error, reject) => {
    try {
        const errorMessage = error.message;
        if (errorMessage.split(" ").includes("403")) {
            throw new AuthorizationError("Your authorization token has expired. Please log in again with your broker account to continue.", 403);
        } else if (errorMessage.split(" ").includes("401")) {
            throw new AuthorizationError("Your authorization token is invalid. Please log in again with your broker account to continue.", 401);
        } else if (errorMessage.split(" ").includes("429")) {
            throw new AuthorizationError("Connection limit exceeded. Please try again later.", 429);
        } else {
            throw new InternalServerError("WebSocket error:" + errorMessage);
        }
    } catch (error) {
        reject(error);
    }
};

async function fetchOrderDetailsByBrokerOrderId(brokerOrderId) {
    return dd_orders.findOne({ where: { broker_order_id: brokerOrderId }, raw: true });
}

async function fetchLadderDetails(orderLadderId) {
    return dd_ladders_implementation.findByPk(orderLadderId, { raw: true });
}

module.exports = {
    angelOneWebsocketOrderStatus,
    fetchOrderDetailsByBrokerOrderId,
    fetchLadderDetails,
    handleCompletedOrder
}