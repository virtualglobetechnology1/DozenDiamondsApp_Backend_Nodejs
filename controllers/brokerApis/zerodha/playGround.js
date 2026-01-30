const crypto = require("crypto");

// Mock Kite instance
const getKiteInstance = async (user_id) => {
    return {
        placeOrder: async (type, payload) => {
            console.log("Mock placeOrder called with:", type, payload);
            return {
                order_id: "MOCK12345",
                status: "success"
            };
        }
    };
};

// The function from your code (without DB)
const zerodhaPlaceOrder = async (placeOrderObject) => {
    try {
        console.log("Zerodha Place Input:", placeOrderObject);

        const requiredFields = [
            "tradingsymbol",
            "exchange",
            "transaction_type",
            "order_type",
            "quantity",
            "product",
            "validity"
        ];

        const payloadKeys = Object.keys(placeOrderObject);
        const isValidated = requiredFields.every(f => payloadKeys.includes(f));

        if (!isValidated) {
            throw new Error(
                `Missing required parameters: ${requiredFields.join(", ")}`
            );
        }

        const {
            tradingsymbol,
            exchange,
            transaction_type,
            order_type,
            quantity,
            product,
            price,
            trigger_price,
            disclosed_quantity,
            validity,
            user_id
        } = placeOrderObject;

        const remoteOrderId = crypto.randomUUID();

        const payload = {
            tradingsymbol,
            exchange,
            transaction_type,
            order_type,
            quantity,
            product,
            price: price || 0,
            trigger_price: trigger_price || 0,
            disclosed_quantity: disclosed_quantity || 0,
            validity,
            tag: remoteOrderId
        };

        console.log("Zerodha PLACE Payload:", payload);

        const kc = await getKiteInstance(user_id);

        const response = await kc.placeOrder("regular", payload);

        console.log("Zerodha PLACE Response:", response);

        if (!response?.order_id) {
            throw new Error("Zerodha order placement failed.");
        }

        return {
            success: true,
            message: "Zerodha Order Placed Successfully",
            remoteOrderId,
            brokerOrderId: response.order_id,
            brokerResponse: response
        };

    } catch (error) {
        console.error("ZERODHA PLACE ORDER ERROR:", error?.message);
        throw error;
    }
};

// --- Test ---
(async () => {
    const testOrder = {
        user_id: ZAK096,             // Needed for getKiteInstance
        tradingsymbol: "IdEA",
        exchange: "NSE",
        transaction_type: "BUY",
        order_type: "MARKET",
        quantity: 1,
        product: "MIS",
        validity: "DAY",
        // price: 2500
    };

    const result = await zerodhaPlaceOrder(testOrder);
    console.log("Test Result:", result);
})();
