const WebSocket = require("ws");
const { userSockets, userSocketConnecting, HEARTBEAT_INTERVAL, fetchOrderDetailsByBrokerOrderId, fetchLadderDetails } = require("../angelOneWebSocket/brokerWebSocketMethods");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { BadRequestError } = require("../../errorhandler/responseHandler");
const { SHAREKHAN_WEBSOCKET_ORDER_STATUS_URL } = require("../../brokerApis/sharKhanApis/shareKhanConstant");
const { create_user_activity } = require("../../activity/activityMethods");
const { generateThreadId } = require("../../calculations/calculations");

/* =======================
   SUBSCRIBE ACK MODULE
======================= */

function subscribeAck(ws) {
    const payload = {
        action: "subscribe",
        key: ["ack"],
        value: [""]
    };

    ws.send(JSON.stringify(payload));
    console.log("📡 Subscribing to ACK module...");
}

/* =======================
   SEND ACK REQUEST
======================= */

function sendAckRequest(CUSTOMER_ID, ws) {

    const payload = {
        action: "ack",
        key: [""],
        value: [CUSTOMER_ID]
    };

    ws.send(JSON.stringify(payload));
    console.log("📥 ACK request sent for customer:", CUSTOMER_ID);
}

/* =======================
   HANDLE ORDER ACK
======================= */

async function handleOrderAck(data, user_id) {
    if (data == "success ACK") {
        console.log("ACK got");
        const { handleExecutedOrdersOnRestart } = require("../angelOneWebSocket/brokerWebSocketController");
        await handleExecutedOrdersOnRestart(user_id);
        return;
    }
    const { handleCompletedOrder } = require("../angelOneWebSocket/brokerWebSocketController");
    const orderObject = await fetchOrderDetailsByBrokerOrderId(data.SharekhanOrderID);

    if (!orderObject) {
        return;
    }
    const ladderDetails = await fetchLadderDetails(orderObject?.order_ladder_id);

    switch (mapAckState(data.AckState)) {
        case "OPEN": // Order Open
            // await handlePartialFilledOrder(orderObject, ladderDetails, response, user_id);
            // await storeWebSocketResponseInWebSocketOrderStatusFile(response)
            break;

        case "COMPLETE": // Order complete
            await handleCompletedOrder(orderObject, ladderDetails, "socket", user_id);
            break;

        default:
            console.log("Unknown order status:", data?.AckState, data);
            break;
    }
}

/* =======================
   ACK STATE MAPPING
======================= */

function mapAckState(state) {
    const map = {
        NewOrderConfirmation: "OPEN",
        TradeConfirmation: "COMPLETE",
        PartialTradeConfirmation: "PARTIAL",  // unknown have to research
        CancelOrderConfirmation: "CANCELLED",
        OrderRejected: "REJECTED" // unknown have to research
    };

    return map[state] || "UNKNOWN";
}

const shareKhanWebsocketOrderStatus = async (user_id) => {
    try {
        console.log("In shareKhanWebsocketOrderStatus");
        if (!user_id) {
            console.log("userId not found.......");
            return;
        }

        const existingSocket = userSockets[user_id];
        if (existingSocket) {
            if (existingSocket.readyState === WebSocket.OPEN ||
                existingSocket.readyState === WebSocket.CONNECTING) {
                console.log("Connection already exists or is being established for user:", user_id);
                return;
            }

            if (existingSocket.readyState === WebSocket.CLOSING ||
                existingSocket.readyState === WebSocket.CLOSED) {
                delete userSockets[user_id];
            }
        }

        if (userSocketConnecting[user_id]) { // Prevent race-condition double calls
            console.log("WebSocket is already in the process of connecting for user:", user_id);
            return;
        }

        userSocketConnecting[user_id] = true;

        const dd_broker_details = await dd_broker.findOne({
            where: { reg_id: user_id, broker_name: "SHAREKHAN" },
            raw: true,
        });

        const customerId = dd_broker_details?.broker_api_credentials?.customerId;
        const token = dd_broker_details?.broker_other_details?.accessToken;
        const apiKey = dd_broker_details?.broker_api_credentials?.apiKey;

        if (!dd_broker_details || !token) {
            delete userSocketConnecting[user_id];
            throw new BadRequestError("Authorization token not found.");
        }

        const WS_URL = `${SHAREKHAN_WEBSOCKET_ORDER_STATUS_URL}?ACCESS_TOKEN=${token}&API_KEY=${apiKey}`;
        const ws = new WebSocket(WS_URL);

        userSockets[user_id] = ws;
        ws.clientId = user_id;
        ws.customerId = customerId;
        ws.isAlive = true; // heartbeat flag

        const heartbeat = () => {
            if (!ws || ws.readyState !== WebSocket.OPEN) return;

            if (!ws.isAlive) {
                // Didn't receive pong from last ping → terminate and reconnect
                console.warn(`No pong from user ${user_id}. Terminating socket.`);
                ws.terminatedByHeartbeat = true;
                ws.terminate(); // will trigger 'close' → scheduleReconnect
                return;
            }

            ws.isAlive = false; // will be set true on pong
            ws.ping(); // send ping
        };

        ws.__heartbeatInterval = setInterval(heartbeat, HEARTBEAT_INTERVAL);

        ws.on('pong', () => {
            ws.isAlive = true; // pong received → socket alive
        });


        ws.on("open", async () => {
            console.log("Connected to the WebSocket server.");
            delete userSocketConnecting[user_id];
            try {
                const threadId = generateThreadId();
                await create_user_activity(
                    `ThreadId generated for ws order status: ${threadId}`,
                    user_id,
                    null,
                    {},
                    "Logging calls",
                    5,
                    null,
                    null,
                    threadId
                );
            } catch (error) {
                console.log("Activity log failed:", error.message);
            }
        });

        ws.on("message", async (data) => {
            let response;
            try {
                try {
                    response = JSON.parse(data.toString());
                } catch (err) {
                    // console.error("Invalid WS JSON:", data);
                    return;
                }

                /* 1️⃣ Connection Success */
                if (response.status === 100 && response.message === "connect") {
                    console.log("✅ Session created:", response.data);
                    subscribeAck(ws);
                    return;
                }

                /* 2️⃣ Subscription Confirmation */
                if (response.status === 100 && response.message === "subscribe") {
                    console.log("📡 Subscription response:", response.data);

                    if (response.data.includes("success ACK")) {
                        sendAckRequest(ws.customerId, ws);
                        await handleOrderAck(response.data, ws.clientId);
                    }
                    return;
                }

                /* 3️⃣ ACK EVENTS (ORDER UPDATES) */
                if (response.status === 100 && response.data?.SharekhanOrderID) {
                    console.log("response____", response);
                    console.log("response.data", response.data);
                    const jsonData = response?.data || {}
                    await create_user_activity(
                        `Sharekhan order status: ${response.data?.SharekhanOrderID}`,
                        user_id,
                        null,
                        jsonData,
                        "Logging calls",
                        5,
                        null,
                        null,
                    );
                    await handleOrderAck(response.data, ws.clientId);
                }
            } catch (error) {
                await create_user_activity(
                    `Error occurred for user while getting msg from share khan websocket: ${user_id}`,
                    user_id,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null
                );
            }
        });


        ws.on("error", async (error) => {
            try {
                const userId = ws.clientId || user_id;
                const errorMessage = error.message;
                ws.closedByUser = true;
                await create_user_activity(
                    `Error occurred for user in Share Khan websocket: ${userId}`,
                    userId,
                    null,
                    { error: errorMessage },
                    "Logging Bugs",
                    4,
                    null
                );
            } catch (err) {
                console.log(err);
            }
        });

        ws.on("close", () => {
            const { cleanupUser, scheduleReconnect } = require("../angelOneWebSocket/brokerWebSocketController");
            const user_id = ws.clientId;
            clearInterval(ws.__heartbeatInterval);
            cleanupUser(user_id);

            console.warn(`WebSocket connection closed for user ${user_id}. Removing from active sockets.`);
            if (ws.closedByUser === true) {
                console.warn("Closed intentionally, not reconnecting.");
                return;
            }
            scheduleReconnect(user_id);
        });


    } catch (error) {
        const { cleanupUser } = require("../angelOneWebSocket/brokerWebSocketController");
        const ws = userSockets[user_id];
        if (ws) {
            ws.closedByUser = true;
        }
        cleanupUser(user_id);
        await create_user_activity(
            `Error occurred for user while connecting ShareKhan websocket: ${user_id}`,
            user_id,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null
        );
        throw error;
    }
}

const handleShareKhanOrderTracking = async () => {
    try {
        const brokerList = await dd_broker.findAll({
            where: { broker_name: "SHAREKHAN" },
            raw: true
        });

        for (const broker of brokerList) {
            const userId = broker.reg_id;
            try {
                const { handleExecutedOrdersOnRestart } = require("../angelOneWebSocket/brokerWebSocketController");
                await handleExecutedOrdersOnRestart(userId);
            } catch (error) {
                await create_user_activity(
                    `Error occurred for user in Share Khan websocket: ${userId}`,
                    userId,
                    null,
                    { error: error.message },
                    "Logging Bugs",
                    4,
                    null
                );
            }
        }
    } catch (error) {
        console.log("HANDLE handleShareKhanOrderTracking", error?.message);

    }

}

module.exports = {
    shareKhanWebsocketOrderStatus,
    handleShareKhanOrderTracking
}
