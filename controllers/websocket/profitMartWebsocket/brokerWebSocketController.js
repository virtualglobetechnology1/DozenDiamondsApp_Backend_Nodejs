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
function mapOrderState(status, reporttype) {
    if (reporttype === "Fill") return "COMPLETE";

    const map = {
        New: "OPEN",
        Replaced: "OPEN",
        Complete: "COMPLETE",
        Rejected: "REJECTED",
        Canceled: "CANCELLED"
    };

    return map[status] || "UNKNOWN";
}

/* =======================
   HANDLE ORDER UPDATE
======================= */
async function handleOrderUpdate(data, user_id) {
    const brokerOrderId = data?.norenordno;
    if (!brokerOrderId) return;

    const orderObject = await fetchOrderDetailsByBrokerOrderId(brokerOrderId);
    if (!orderObject) return;

    const ladderDetails = await fetchLadderDetails(orderObject.order_ladder_id);

    if (mapOrderState(data.status, data.reporttype) === "COMPLETE") {
        const { handleCompletedOrder } =
            require("../angelOneWebSocket/brokerWebSocketController");

        await handleCompletedOrder(orderObject, ladderDetails, "socket", user_id);
    }
}

/* =======================
   MAIN WS FUNCTION
======================= */
const profitmartWebsocketOrderStatus = async (user_id) => {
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

        const broker = await dd_broker.findOne({
            where: { reg_id: user_id, broker_name: "PROFITMART" },
            raw: true
        });

        const uid = broker?.broker_api_credentials?.userid;
        const actid = broker?.broker_other_details?.actid;
        const susertoken = broker?.broker_other_details?.susertoken;

        if (!uid || !susertoken) {
            delete userSocketConnecting[user_id];
            throw new BadRequestError("Profitmart auth details missing");
        }

        const WS_URL =
            `wss://profitmax.profitmart.in/NorenWSTP/?uid=${uid}&actid=${actid}` +
            `&susertoken=${susertoken}&source=WEB`;

        const ws = new WebSocket(WS_URL);

        userSockets[user_id] = ws;
        ws.clientId = user_id;
        ws.isAlive = true;

        ws.__heartbeatInterval = setInterval(() => {
            if (ws.readyState !== WebSocket.OPEN) return;

            if (!ws.isAlive) {
                ws.terminate();
                return;
            }

            ws.isAlive = false;
            ws.ping();
        }, HEARTBEAT_INTERVAL);

        ws.on("pong", () => {
            ws.isAlive = true;
        });

        ws.on("open", async () => {
            delete userSocketConnecting[user_id];

            try {
                // 🔔 SUBSCRIBE TO ORDER UPDATES (MANDATORY)
                const orderSubscribePayload = {
                    t: "om",
                    uid: uid,
                    actid: actid
                };

                ws.send(JSON.stringify(orderSubscribePayload));
                const threadId = generateThreadId();
                await create_user_activity(
                    `Profitmart WS connected & order subscribed. ThreadId: ${threadId}`,
                    user_id,
                    null,
                    {},
                    "Logging calls",
                    5,
                    null,
                    null,
                    threadId
                );
            } catch {}
        });

        ws.on("message", async (data) => {
            try {
                let msg;
                try {
                    msg = JSON.parse(data.toString());
                } catch {
                    return;
                }

                if (msg.t === "om") {
                    await handleOrderUpdate(msg, ws.clientId);
                }

            } catch (error) {
                await create_user_activity(
                    `Error occurred for user while getting msg from profitmart websocket: ${user_id}`,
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
            ws.closedByUser = true;
            const userId = ws.clientId || user_id;
            const errorMessage = error?.message;
            await create_user_activity(
                `Error occurred for user in Profitmart websocket: ${userId}`,
                userId,
                null,
                { error: errorMessage },
                "Logging Bugs",
                4,
                null
            );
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
        const ws = userSockets[user_id];
        if (ws) {
            ws.closedByUser = true;
        }
        const { cleanupUser } =
            require("../angelOneWebSocket/brokerWebSocketController");

        cleanupUser(user_id);
        await create_user_activity(
            `Error occurred for user while connecting Profitmart websocket: ${user_id}`,
            user_id,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null
        );
        throw error;
    }
};

module.exports = {
    profitmartWebsocketOrderStatus
};
