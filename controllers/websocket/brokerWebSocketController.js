const { WebSocket } = require("ws");
const { dd_broker } = require("../../models/broker/brokerModel");

const WEBSOCKET_URL = "wss://tns.angelone.in/smart-order-update";
const user_id = 959;

(async () => {
    try {
        // Fetch broker details
        const dd_broker_details = await dd_broker.findOne({
            where: { reg_id: user_id, broker_name: "AngelOne" },
            raw: true,
        });

        if (!dd_broker_details || !dd_broker_details.broker_other_details.jwtToken) {
            console.error("Authorization token not found.");
            return;
        }

        const ws = new WebSocket(WEBSOCKET_URL, {
            headers: {
                Authorization: `Bearer ${dd_broker_details.broker_other_details.jwtToken}`,
            },
        });

        // Handle WebSocket open event
        ws.on("open", () => {
            console.log("Connected to the WebSocket server.");

            // Send periodic ping messages every 10 seconds
            setInterval(() => {
                if (ws.readyState === WebSocket.OPEN) {
                    ws.ping();
                    console.log("Ping sent.");
                }
            }, 10000);
        });

        // Handle WebSocket messages
        ws.on("message", (data) => {
            try {
                const response = JSON.parse(data);
                console.log("Received message:", response);

                if (response["order-status"]) {
                    handleOrderStatus(response);
                }
            } catch (error) {
                console.error("Error parsing message:", error.message);
            }
        });

        // Handle WebSocket errors
        ws.on("error", (error) => {
            console.error("WebSocket error:", error.message);
        });

        // Handle pong response
        ws.on("pong", () => {
            console.log("Pong received.");
        });
    } catch (error) {
        console.error("Error initializing WebSocket connection:", error.message);
    }
})();

// Example handleOrderStatus function

function handleOrderStatus(orderStatus, fullResponse) {
    switch (orderStatus) {
        case "ORDER_PLACED":
            console.log("Order placed:", fullResponse);
            // Handle logic for order placed
            break;

        case "ORDER_EXECUTED":
            console.log("Order executed:", fullResponse);
            // Handle logic for order executed
            break;

        case "ORDER_CANCELLED":
            console.log("Order cancelled:", fullResponse);
            // Handle logic for order cancelled
            break;

        case "ORDER_FAILED":
            console.log("Order failed:", fullResponse);
            // Handle logic for order failed
            break;

        default:
            console.log("Unknown order status:", orderStatus, fullResponse);
            // Handle logic for unknown statuses
            break;
    }
}    