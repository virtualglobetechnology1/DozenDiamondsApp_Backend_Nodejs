const crypto = require("crypto");
const { dd_broker } = require("../../models/broker/brokerModel");
const { create_user_activity } = require("../activity/activityMethods");
const { webHookOrderQueue } = require("../../services/queue/queue");

/* =======================
   MAP ZERODHA ORDER STATE
======================= */
function mapZerodhaOrderState(status) {
    const map = {
        OPEN: "OPEN",
        TRIGGER_PENDING: "OPEN",
        PARTIAL: "PARTIAL",
        COMPLETE: "COMPLETE",
        CANCELLED: "CANCELLED",
        REJECTED: "REJECTED",
        EXPIRED: "CANCELLED"
    };

    return map[status] || "UNKNOWN";
}

/* =======================
   HANDLE ZERODHA ORDER ACK
======================= */
async function handleZerodhaOrderAck(data, orderObject) {
    try {
        if (!data?.order_id) return;

        if (!orderObject) return;

        const { fetchLadderDetails } = require("../websocket/angelOneWebSocket/brokerWebSocketMethods");

        console.log("orderObject___handleZerodhaOrderAck", orderObject);

        const ladderDetails = await fetchLadderDetails(
            orderObject.order_ladder_id
        );

        const mappedState = mapZerodhaOrderState(data.status);

        switch (mappedState) {
            case "COMPLETE": {
                const { handleCompletedOrder } = require("../websocket/angelOneWebSocket/brokerWebSocketController");

                await handleCompletedOrder(
                    orderObject,
                    ladderDetails,
                    "postback",
                    orderObject.order_user_id
                );
                break;
            }

            case "CANCELLED":
            case "REJECTED":
                // optional cleanup
                break;
        }
    } catch (error) {
        await create_user_activity(
            `Error occurred for user in webhook: ${orderObject.order_user_id}`,
            orderObject.order_user_id,
            null,
            { error: error.message },
            "Logging Bugs",
            4,
            null
        );
    }

}

/* =======================
   ZERODHA POSTBACK HANDLER
======================= */
const zerodhaPostbackHandler = async (req, res) => {
    try {
        console.log("CALLING zerodhaPostbackHandler");
        const payload = req.body;
        console.log("payload", payload);
        if (payload?.tag == "KOSH_ORDER") {
            await webHookOrderQueue.add(payload, {
                delay: 1000 * 2, // 2 sec
                removeOnComplete: true,
            });
        }

        if (!payload?.order_id || !payload?.checksum) {
            return res.status(400).send("Invalid payload");
        }
        const { fetchOrderDetailsByBrokerOrderId } = require("../websocket/angelOneWebSocket/brokerWebSocketMethods");
        const orderObject = await fetchOrderDetailsByBrokerOrderId(
            payload.order_id
        );

        if (!orderObject) return res.status(200).send("OK");

        const broker = await dd_broker.findOne({ where: { reg_id: orderObject.order_user_id, broker_name: "Zerodha" }, raw: true })
        const apiSecret = broker?.broker_api_credentials?.api_secret;
        if (!apiSecret) return res.status(200).send("OK");

        /* ---------- CHECKSUM VERIFICATION ---------- */
        const expectedChecksum = crypto
            .createHash("sha256")
            .update(
                payload.order_id +
                payload.order_timestamp +
                apiSecret
            )
            .digest("hex");

        if (expectedChecksum !== payload.checksum) {
            console.error("❌ Zerodha checksum mismatch", payload.order_id);
            return res.status(401).send("Unauthorized");
        }

        return res.status(200).send("OK");
    } catch (error) {
        console.error("Zerodha postback error:", error);
        return res.status(500).send("Internal Server Error");
    }
};


const processWebhookQueueOrder = async (payload) => {
    try {
        if (!payload?.order_id || !payload?.checksum) {
            return;
        }
        const { fetchOrderDetailsByBrokerOrderId } = require("../websocket/angelOneWebSocket/brokerWebSocketMethods");
        const orderObject = await fetchOrderDetailsByBrokerOrderId(
            payload.order_id
        );

        if (payload?.tag != "KOSH_ORDER") return;

        if (!orderObject) return;

        const broker = await dd_broker.findOne({ where: { reg_id: orderObject.order_user_id, broker_name: "Zerodha" }, raw: true })
        const apiSecret = broker?.broker_api_credentials?.api_secret;
        if (!apiSecret) return res.status(200).send("OK");

        /* ---------- CHECKSUM VERIFICATION ---------- */
        const expectedChecksum = crypto
            .createHash("sha256")
            .update(
                payload.order_id +
                payload.order_timestamp +
                apiSecret
            )
            .digest("hex");

        if (expectedChecksum !== payload.checksum) {
            console.error("❌ Zerodha checksum mismatch", payload.order_id);
            return res.status(401).send("Unauthorized");
        }

        /* ---------- PROCESS ORDER ---------- */
        await handleZerodhaOrderAck(
            payload,
            orderObject
        );

        return;
    } catch (error) {
        console.log("error", error);

    }

}

module.exports = { zerodhaPostbackHandler, processWebhookQueueOrder };
