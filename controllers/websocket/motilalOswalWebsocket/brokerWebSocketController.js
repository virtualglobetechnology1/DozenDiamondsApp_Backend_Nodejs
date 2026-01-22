const WebSocket = require("ws");

const {
    userSockets,
    userSocketConnecting,
    HEARTBEAT_INTERVAL,
    fetchOrderDetailsByBrokerOrderId,
    fetchLadderDetails
} = require("../angelOneWebSocket/brokerWebSocketMethods");

const { dd_broker } = require("../../../models/broker/brokerModel");
const { BadRequestError } = require("../../errorhandler/responseHandler");
const { create_user_activity } = require("../../activity/activityMethods");
const { generateThreadId } = require("../../calculations/calculations");

/* =======================
   ORDER STATE MAPPING
======================= */
function mapOrderState(status) {
    const map = {
        sent: "OPEN",        // order sent but not yet confirmed
        confirm: "OPEN",     // order confirmed
        traded: "COMPLETE",  // fully executed
        complete: "COMPLETE",
        rejected: "REJECTED",
        cancelled: "CANCELLED"
    };
    return map[status?.toLowerCase()] || "UNKNOWN";
}

/* =======================
   HANDLE ORDER UPDATE
======================= */
async function handleOrderUpdate(data, user_id) {
    console.log("Received order update:", data);

    const brokerOrderId = data?.orderid || data?.brokerorderid;
    if (!brokerOrderId) return;

    const orderObject = await fetchOrderDetailsByBrokerOrderId(brokerOrderId);
    if (!orderObject) {
        console.log("Order not found in DB:", brokerOrderId);
        return;
    }

    const ladderDetails = await fetchLadderDetails(orderObject.order_ladder_id);

    if (mapOrderState(data.orderstatus) === "COMPLETE") {
        const { handleCompletedOrder } =
            require("../angelOneWebSocket/brokerWebSocketController");

        await handleCompletedOrder(orderObject, ladderDetails, "socket", user_id);
        console.log("Completed order handled:", brokerOrderId);
    }
}

/* =======================
   MAIN MOTILAL WS FUNCTION
======================= */
const motilalWebsocketOrderStatus = async (user_id) => {
    try {
        if (!user_id) return;

        const existingSocket = userSockets[user_id];
        if (
            existingSocket &&
            (existingSocket.readyState === WebSocket.OPEN ||
                existingSocket.readyState === WebSocket.CONNECTING)
        ) {
            return;
        }

        if (userSocketConnecting[user_id]) return;
        userSocketConnecting[user_id] = true;

        /* -----------------------
           FETCH BROKER DETAILS
        ----------------------- */
        const broker = await dd_broker.findOne({
            where: { reg_id: user_id, broker_name: "MOTILAL" },
            raw: true
        });

        const clientid = broker?.broker_api_credentials?.userid;
        const authtoken = broker?.broker_other_details?.AuthToken;
        const apikey = broker?.broker_api_credentials?.apiKey;
        console.log("clientid,authtoken,apikey",clientid,authtoken,apikey);
        
        if (!clientid || !authtoken || !apikey) {
            delete userSocketConnecting[user_id];
            throw new BadRequestError("Motilal auth details missing");
        }

        const WS_URL = "wss://openapi.motilaloswal.com/ws";
        const ws = new WebSocket(WS_URL);

        userSockets[user_id] = ws;
        ws.clientId = user_id;
        ws.isSubscribed = false;
        ws.isAlive = true;

        /* -----------------------
           HEARTBEAT
        ----------------------- */
        ws.__heartbeatInterval = setInterval(() => {
            if (ws.readyState !== WebSocket.OPEN) return;

            if (!ws.isAlive) {
                ws.terminate();
                return;
            }

            ws.isAlive = false;
            ws.send(JSON.stringify({
                clientid,
                action: "heartbeat"
            }));
        }, HEARTBEAT_INTERVAL);

        ws.on("open", async () => {
            delete userSocketConnecting[user_id];

            ws.send(JSON.stringify({
                clientid,
                authtoken,
                apikey
            }));

            try {
                const threadId = generateThreadId();
                await create_user_activity(
                    `Motilal WS connected. ThreadId: ${threadId}`,
                    user_id,
                    null,
                    {},
                    "Logging calls",
                    5,
                    null,
                    null,
                    threadId
                );
            } catch { }
        });

        ws.on("message", async (data) => {
            let msg;
            try {
                msg = JSON.parse(data.toString());
            } catch {
                return;
            }

            /* -----------------------
               SUBSCRIBE ONCE
            ----------------------- */
            if (
                !ws.isSubscribed &&
                (msg.type === "auth" || msg.message?.includes("Auth"))
            ) {
                ws.send(JSON.stringify({
                    clientid,
                    action: "TradeSubscribe"
                }));

                ws.send(JSON.stringify({
                    clientid,
                    action: "OrderSubscribe"
                }));

                ws.isSubscribed = true;
                console.log("Trade & Order subscribed ONCE");
            }

            /* -----------------------
               ORDER UPDATES
            ----------------------- */
            if (msg.type === "order" || msg.orderstatus) {
                await handleOrderUpdate(msg, ws.clientId);
            }
        });

        ws.on("error", () => {
            ws.closedByUser = true;
        });

        ws.on("close", () => {
            const { cleanupUser, scheduleReconnect } =
                require("../angelOneWebSocket/brokerWebSocketController");

            clearInterval(ws.__heartbeatInterval);
            cleanupUser(user_id);

            if (!ws.closedByUser) {
                scheduleReconnect(user_id);
            }
        });

    } catch (error) {
        const { cleanupUser } =
            require("../angelOneWebSocket/brokerWebSocketController");

        cleanupUser(user_id);
        throw error;
    }
};

module.exports = {
    motilalWebsocketOrderStatus
};
