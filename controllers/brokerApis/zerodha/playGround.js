const crypto = require("crypto");
const { KiteConnect } = require("kiteconnect");


async function getKiteInstance() {
    const kc = new KiteConnect({
        api_key: "n9z5cfu75yw85kiv"
    });
    kc.setAccessToken("UWQ9BcflPtXMErriWD3YdjNnZ5jPiHuK");
    return kc;
}

// Zerodha Place Order Function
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

        const isValidated = requiredFields.every(f =>
            Object.keys(placeOrderObject).includes(f)
        );

        if (!isValidated) {
            throw new Error("Missing required parameters");
        }

        const {
            tradingsymbol,
            exchange,
            transaction_type,
            order_type,
            quantity,
            product,
            price,
            validity
        } = placeOrderObject;


        // const remoteOrderId = crypto.randomUUID().slice(0, 20);

        // Build payload
        const payload = {
            tradingsymbol: tradingsymbol.toUpperCase(),
            exchange,
            transaction_type,
            order_type,
            quantity,
            product,
            validity,
            // tag: remoteOrderId
        };

        // Add price only if not MARKET
        if (order_type !== "MARKET") {
            payload.price = price;
        }

        console.log("Zerodha PLACE Payload:", payload);

        // Get Kite instance
        const kc = await getKiteInstance();

        // Place order
        const response = await kc.placeOrder("regular", payload);

        console.log("Zerodha PLACE Response:", response);

        return {
            success: true,
            message: "Zerodha Order Placed Successfully",
            remoteOrderId,
            brokerOrderId: response.order_id,
            brokerResponse: response
        };

    } catch (error) {
        console.error("ZERODHA PLACE ORDER ERROR:", error.message);
        return {
            success: false,
            message: error.message
        };
    }
};

const zerodhaGetFundsAndMargin = async (userID) => {
    try {
        const kc = await getKiteInstance(userID);
        const response = await kc.getMargins();
        console.log("Zerodha Funds and Margin Response: ", response);
        return {
            ...response,
            status: true
        };
    } catch (error) {
        throw error;
    }
}

const getCustomerProfile = async (userID) => {
    try {
        const kc = await getKiteInstance(userID);
        const profile = await kc.getProfile();
        return profile
    } catch (error) {
        throw error;
    }
}

const getZerodhaCustomerPortflioGetAllHoldings = async (userId) => {
    try {
        const kc = await getKiteInstance(userId);
        const holding = await kc.getHoldings();
        console.log("Zerodha Holdings Response: ", holding);
        return holding;

    } catch (error) {
        throw error;
    }
}

const getZerodhaOrderBook = async (userId) => {
    try {
        const kc = await getKiteInstance(userId);
        const orderBook = await kc.getOrders();
        console.log("Zerodha Order Book Response: ", orderBook);
        return orderBook;
    } catch (error) {
        throw error;
    }
}


(async () => {
    const userID = "ZAK096"
    const result = await getZerodhaOrderBook(userID)

    console.log("orderBook response:", result);

})()


// Holdings Data

// (async () => {
//     const userID = "ZAK096"
//     const result = await getZerodhaCustomerPortflioGetAllHoldings(userID);

//     console.log("Holdings Data:", result)
// })()



// customer Profile Data

// (async () => {
//     const userID = "ZAK096"
//     const result = await getCustomerProfile(userID);

//     console.log("Profile data:", result);

// })()

// Funds

// (async () => {
//     const userID = "ZAK096"
//     const result = await zerodhaGetFundsAndMargin(userID)

//     console.log("Funds result:", result)
// })();


// Place Order

// (async () => {
//     const testOrder = {
//         tradingsymbol: "IDEA",
//         exchange: "NSE",
//         transaction_type: "BUY",
//         order_type: "MARKET",
//         quantity: 1,
//         product: "MIS",
//         validity: "DAY"
//     };

//     const result = await zerodhaPlaceOrder(testOrder);
//     console.log("Test Result:", result);
// })();


