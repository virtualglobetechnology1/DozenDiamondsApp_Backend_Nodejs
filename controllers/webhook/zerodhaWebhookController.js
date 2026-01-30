const crypto = require("crypto");
const {
    fetchOrderDetailsByBrokerOrderId,
    fetchLadderDetails
} = require("../websocket/angelOneWebSocket/brokerWebSocketMethods");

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
async function handleZerodhaOrderAck(data, user_id) {
    console.log("data, user_id",data, user_id);
    
    if (!data?.order_id) return;

    const orderObject = await fetchOrderDetailsByBrokerOrderId(
        data.order_id
    );

    if (!orderObject) return;

    const ladderDetails = await fetchLadderDetails(
        orderObject.order_ladder_id
    );

    const mappedState = mapZerodhaOrderState(data.status);

    switch (mappedState) {
        case "COMPLETE": {
            const { handleCompletedOrder } = require(
                "../websocket/angelOneWebSocket/brokerWebSocketController"
            );
            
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
}

/* =======================
   ZERODHA POSTBACK HANDLER
======================= */
const zerodhaPostbackHandler = async (req, res) => {
    try {
        console.log("CALLING zerodhaPostbackHandler");
        const payload = req.body;
        console.log("payload",payload);

        if (!payload?.order_id || !payload?.checksum) {
            return res.status(400).send("Invalid payload");
        }

        /* ---------- CHECKSUM VERIFICATION ---------- */
        const expectedChecksum = crypto
            .createHash("sha256")
            .update(
                payload.order_id +
                payload.order_timestamp +
                "njm45lgdomef8nmbsdzimt6faynalael"
            )
            .digest("hex");

        if (expectedChecksum !== payload.checksum) {
            console.error("❌ Zerodha checksum mismatch", payload.order_id);
            return res.status(401).send("Unauthorized");
        }

        /* ---------- PROCESS ORDER ---------- */
        await handleZerodhaOrderAck(
            payload,
            payload.user_id
        );

        return res.status(200).send("OK");
    } catch (error) {
        console.error("Zerodha postback error:", error);
        return res.status(500).send("Internal Server Error");
    }
};

module.exports = { zerodhaPostbackHandler };
