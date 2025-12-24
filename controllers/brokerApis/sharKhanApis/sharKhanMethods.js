const axios = require("axios");
const crypto = require("crypto");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_orders } = require("../../../models/order/orderModel");
const { BadRequestError, NotFoundError, AuthorizationError, InternalServerError } = require("../../errorhandler/responseHandler");

const {
    SHAREKHAN_ORDER_BOOK_API,
    SHAREKHAN_PLACE_ORDER_API,
    SHAREKHAN_MODIFY_ORDER_API,
    SHAREKHAN_CANCEL_ORDER_API,
    SHAREKHAN_CANCEL_ORDER_BY_ID_API,
    SHAREKHAN_TRADE_BOOK_API,
    SHAREKHAN_ORDER_HISTORY_API,
    SHAREKHAN_ORDER_TRADE_HISTORY_API,
    SHAREKHAN_HOLDINGS_API,
    SHAREKHAN_FUNDS_API
} = require("./shareKhanConstant");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { getLatestStockPrice } = require("../../stock/stockMethods");
const { ANGEL_ONE_LIVE_MARKET_DATA_URL } = require("../angelOneApis/angelOneApiConstant");

const handleShareKhanErrorStatus = (error) => {
    try {
        const code = error.status;
        if (code == "403") {
            throw new AuthorizationError("Invalid authentication token. Please log in to your ShareKhan account again.", 401, "Invalid authentication token. Please log in to your ShareKhan account again.");
        }
        else if (code == "400") {
            throw new BadRequestError("Bad parameters or Missing values for ShareKhan.", 400, "Bad parameters or Missing values for ShareKhan.");
        }
        else if (code == "404") {
            throw new NotFoundError("Requested source not found.", 404, "Requested source not found.");
        }
        else if (code == "500") {
            throw new InternalServerError("General exception. Unexpected error", 500,"General exception. Unexpected error");
        }
        else if (code == "502") {
            throw new InternalServerError("Service error. RMS Down.", 500, "Service error. RMS Down.");
        }
    } catch (error) {
        throw error
        // reject(error);
    }
};

const sharekhanPlaceOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("Place Order Input:", placeOrderObject, "\nOrder DB Object:", orderObject);

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_exchange: orderObject.order_exchange, ticker: orderObject.order_stock_name },
            raw: true,
        });

        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;

        const broker = await dd_broker.findOne({
            where: { reg_id: orderObject.order_user_id, broker_name: "SHAREKHAN" },
            raw: true
        });

        placeOrderObject.scripCode = securityCode;
        placeOrderObject.customerId = broker?.broker_api_credentials?.customerId;
        placeOrderObject.channelUser = broker?.broker_api_credentials?.customerId;
        placeOrderObject.tradingSymbol = orderObject?.order_stock_name;
        placeOrderObject.exchange = orderObject.order_exchange == "NSE" ? "NC" : "BC";

        console.log("placeOrderObject", placeOrderObject);

        const requiredFields = [
            "customerId", "scripCode", "tradingSymbol", "exchange",
            "transactionType", "quantity", "price", "orderType",
            "validity", "productType", "channelUser", "requestType", "userID"
        ];

        const payloadKeys = Object.keys(placeOrderObject);
        const isValidated = requiredFields.every(field => payloadKeys.includes(field));

        if (!isValidated) {
            throw new BadRequestError(`Missing required parameters: ${requiredFields.join(", ")}`);
        }

        const {
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            validity,
            requestType,
            productType,
            instrumentType,
            strikePrice,
            optionType,
            expiry,
            userID
        } = placeOrderObject;



        if (!broker) throw new NotFoundError("Sharekhan account not found.");

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        if (!accessToken) throw new BadRequestError("Sharekhan access token missing. Please login again.");

        const remoteOrderId = crypto.randomUUID();

        const payload = {
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty: disclosedQty || "0",
            price,
            triggerPrice: triggerPrice || "0",
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType,
            channelUser,
            validity,
            requestType,
            productType,
            instrumentType: instrumentType || "",
            strikePrice: strikePrice || "-1",
            optionType: optionType || "XX",
            expiry: expiry || "",
            remarks: remoteOrderId
        };

        console.log("📤 Sharekhan PLACE Payload:", payload);

        const response = await axios.post(SHAREKHAN_PLACE_ORDER_API, payload, {
            // headers: { "Content-Type": "application/json", "access-token": accessToken }
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            }
        });

        console.log("📥 Sharekhan PLACE Response:", response.data);

        if (response?.data?.status == 200) {
            orderObject.broker_order_id = response?.data?.data?.orderId || null;
            orderObject.broker_uid = response?.data?.data?.orderId;

            const order = await dd_orders.create(orderObject);

            if (!orderObject.order_original_id) {
                await dd_orders.update(
                    { order_original_id: order.order_id },
                    { where: { order_id: order.order_id } }
                );
            }

            return {
                success: true,
                message: "Sharekhan Order Placed Successfully ✅",
                remoteOrderId,
                brokerResponse: response.data
            };
        }

        return { success: false, brokerResponse: response.data };

    } catch (error) {
        console.error("❌ SHAREKHAN PLACE ORDER ERROR:", error?.message);
        if (error.response) console.error("API ERROR:", error?.response?.data);
        throw error;
    }
};

const sharekhanModifyOrder2 = async (modifyOrderObject, orderObject) => {
    try {
        console.log("Modify Payload Received:", modifyOrderObject, "\nExisting DB Order:", orderObject);

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_exchange: orderObject.order_exchange, ticker: orderObject.order_stock_name },
            raw: true,
        });

        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;

        const broker = await dd_broker.findOne({
            where: { reg_id: orderObject.order_user_id, broker_name: "SHAREKHAN" },
            raw: true
        });


        modifyOrderObject.scripCode = securityCode;
        modifyOrderObject.customerId = broker?.broker_api_credentials?.customerId;
        modifyOrderObject.channelUser = broker?.broker_api_credentials?.customerId;
        modifyOrderObject.tradingSymbol = orderObject?.order_stock_name;


        const requiredFields = [
            "orderId", "exchange", "transactionType", "quantity", "userID"
        ];

        const inputFields = Object.keys(modifyOrderObject);
        const isValidated = requiredFields.every(field => inputFields.includes(field));

        if (!isValidated) {
            throw new BadRequestError(
                `Missing required parameters. Required: ${requiredFields.join(", ")}`
            );
        }

        const {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            executedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            validity,
            requestType,
            productType,
            userID
        } = modifyOrderObject;


        if (!broker) {
            throw new NotFoundError("Sharekhan account not found.");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!accessToken) {
            throw new BadRequestError("Sharekhan access token missing. Please login again.");
        }

        const remoteModifyId = crypto.randomUUID();

        const payload = {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty: disclosedQty || 0,
            executedQty: executedQty || 0,
            price: price || 0,
            triggerPrice: triggerPrice || "0",
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser: channelUser || "API",
            validity: validity || "GFD",
            requestType: requestType || "MODIFY",
            productType: productType || "INVESTMENT",
            remarks: remoteModifyId
        };

        console.log("📤 Sharekhan Modify Payload:", payload);

        const response = await axios.post(SHAREKHAN_MODIFY_ORDER_API, payload, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        console.log("📥 Sharekhan Modify Response:", response.data);

        if (response?.data?.status === 200) {
            return {
                success: true,
                message: "Sharekhan modify order Successful ✅",
                brokerResponse: response.data
            };
        } else {
            handleShareKhanErrorStatus(response.data)
        }

        return { success: false, brokerResponse: response.data };


    } catch (error) {
        console.error("❌ SHAREKHAN MODIFY ERROR:", error?.message);
        if (error.response) console.error("API ERROR:", error?.response?.data);
        throw error;
    }
};

const sharekhanCancelOrder1 = async (orderId, userID) => {
    try {
        if (!orderId) {
            throw new BadRequestError("Missing required parameter: orderId");
        }

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) {
            throw new NotFoundError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        if (!accessToken) {
            throw new BadRequestError("Sharekhan access token missing. Please login again.");
        }

        const url = `${SHAREKHAN_CANCEL_ORDER_API}/${orderId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        console.log("📥 SHAREKHAN CANCEL RESPONSE:", response.data);

        if (response?.data?.status == 200) {
            return {
                success: true,
                message: "Order cancelled successfully ✅",
                brokerResponse: response.data
            };
        }

        return {
            success: false,
            message: "Sharekhan cancel order failed ❌",
            brokerResponse: response.data
        };

    } catch (error) {
        console.error("❌ SHAREKHAN CANCEL ORDER ERROR:", error?.response?.data || error.message);
        // throw error;
    }
};

const sharekhanGetOrdersForDay = async (userID) => {
    try {
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found for this user");

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!customerId) throw new BadRequestError("Customer ID not found for this Sharekhan account");

        const url = `${SHAREKHAN_ORDER_BOOK_API}/${customerId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
            return {
                success: true,
                message: "Order history retrieved successfully",
                count: response.data.data.length,
                brokerResponse: response.data,
            };
        }

        return {
            success: false,
            message: "Failed to retrieve order history",
            brokerResponse: response.data,
        };

    } catch (error) {
        throw error;
    }
};

const sharekhanGetTradesForDay = async (userID) => {
    try {
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found for this user");

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!customerId) throw new BadRequestError("Customer ID not found for this Sharekhan account");

        const url = `${SHAREKHAN_TRADE_BOOK_API}/${customerId}?reportType=trades`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });
        console.log("response?.data_______________", response?.data);

        // if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
        //     return {
        //         success: true,
        //         message: "Trade history retrieved successfully",
        //         count: response.data.data.length,
        //         brokerResponse: response.data,
        //     };
        // }

        // return {
        //     success: false,
        //     message: "Failed to retrieve trade history",
        //     data: response.data,
        // };

    } catch (error) {
        throw error;
    }
};

const sharekhanGetTradeBook = async (userID, orderId) => {
    try {
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found for this user");

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!customerId) throw new BadRequestError("Customer ID not found for this Sharekhan account");

        const orderDetails = await dd_orders.findByPk(orderId, { raw: true, attributes: ["order_exchange", "broker_order_id"] });
        console.log("orderId",orderId);
        
        const exchange = orderDetails.order_exchange == "NSE" ? "NC" : "BC"


        const url = `${SHAREKHAN_ORDER_TRADE_HISTORY_API}/${exchange}/${customerId}/${orderDetails.broker_order_id}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });
        console.log("response?.data_______________", response?.data);

        if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
            return {
                success: true,
                message: "Trade history retrieved successfully",
                count: response.data.data.length,
                brokerResponse: response.data,
            };
        }

        return {
            success: false,
            message: "Failed to retrieve trade history",
            brokerResponse: response.data,
        };

    } catch (error) {
        throw error;
    }
};

const sharekhanGetOrderHistory = async (userID, orderId) => {
    try {
        if (!orderId) throw new BadRequestError("Order ID is required");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found for this user");

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!customerId) throw new BadRequestError("Customer ID not found for this Sharekhan account");

        const url = `${SHAREKHAN_ORDER_HISTORY_API}/${customerId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        const historyList = response?.data?.data || [];
        const filteredHistory = historyList.filter((item) => item.orderId == orderId);

        return {
            success: true,
            message: "Order history retrieved successfully",
            orderId,
            totalRecords: filteredHistory.length,
            data: filteredHistory,
        };

    } catch (error) {
        throw error;
    }
};

const sharekhanGetTradesOfOrder = async (userID, orderId, exchange) => {
    try {
        if (!orderId) throw new BadRequestError("Order ID is required");
        if (!exchange) throw new BadRequestError("Exchange is required");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found for this user");

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!customerId) throw new BadRequestError("Customer ID missing for this Sharekhan account");

        const url = `${SHAREKHAN_ORDER_TRADE_HISTORY_API}/${exchange}/${customerId}/${orderId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
            return {
                success: true,
                message: "Trades for order retrieved successfully",
                orderId,
                exchange,
                count: response.data.data.length,
                data: response.data.data,
            };
        } else {
            return response.data;
        }

    } catch (error) {
        throw error;
    }
};

const sharekhanGetHoldings = async (userID) => {
    try {
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found for this user");

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!customerId) throw new BadRequestError("Customer ID not found for this Sharekhan account");

        const url = `${SHAREKHAN_HOLDINGS_API}/${customerId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        if (response?.data?.status === 200) {
            if (!Array.isArray(response?.data?.data)) {
                response.data.data = []
            }
            return {
                success: true,
                message: "Holdings retrieved successfully",
                count: response.data.data.length,
                brokerResponse: response.data,
            };
        } else {
            handleShareKhanErrorStatus(response?.data)
        }
    } catch (error) {
        if (error.response) {
            handleShareKhanErrorStatus(error.response);
        }
        throw error;
    }
};


const sharekhanModifyOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log(
            "\n========== SHAREKHAN MODIFY ORDER METHOD CALLED ==========\n"
        );
        console.log(
            "📥 Modify Payload Received:",
            modifyOrderObject,
            "\n📦 Existing DB Order:",
            orderObject
        );

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_exchange: orderObject.order_exchange, ticker: orderObject.order_stock_name },
            raw: true,
        });

        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;

        const broker = await dd_broker.findOne({
            where: { reg_id: orderObject.order_user_id, broker_name: "SHAREKHAN" },
            raw: true
        });

        modifyOrderObject.scripCode = securityCode;
        modifyOrderObject.customerId = broker?.broker_api_credentials?.customerId;
        modifyOrderObject.channelUser = broker?.broker_api_credentials?.customerId;
        modifyOrderObject.tradingSymbol = orderObject?.order_stock_name;

        /* -------------------- VALIDATION -------------------- */
        const requiredFields = [
            "orderId",
            "customerId",
            "scripCode",
            "tradingSymbol",
            "exchange",
            "transactionType",
            "quantity",
        ];

        const inputFields = Object.keys(modifyOrderObject);
        const isValidated = requiredFields.every(field =>
            inputFields.includes(field)
        );

        if (!isValidated) {
            throw new BadRequestError(
                `Missing required parameters. Required: ${requiredFields.join(", ")}`
            );
        }

        /* -------------------- DESTRUCTURE INPUT -------------------- */
        const {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            executedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            validity,
            requestType,
            productType,
            userID,
        } = modifyOrderObject;

        /* -------------------- FETCH BROKER -------------------- */
        console.log("[STEP] Fetching Sharekhan Broker Details...");


        if (!broker) {
            throw new NotFoundError("Sharekhan account not found.");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!accessToken) {
            throw new BadRequestError(
                "Sharekhan access token missing. Please login again."
            );
        }

        /* -------------------- BUILD PAYLOAD -------------------- */
        const remoteModifyId = crypto.randomUUID();

        const payload = {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty: disclosedQty || 0,
            executedQty: executedQty || 0,
            price: price || "0",
            triggerPrice: triggerPrice || "0",
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser: channelUser || "API",
            validity: validity || "MyGTD",
            requestType: requestType || "MODIFY",
            productType: productType || "INVESTMENT",
            remarks: remoteModifyId,
        };

        console.log("📤 Sharekhan Modify Payload:", payload);

        /* -------------------- API CALL -------------------- */
        const response = await axios.post(
            SHAREKHAN_MODIFY_ORDER_API,
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey,
                },
            }
        );

        console.log("📥 Sharekhan Modify Response:", response.data);

        /* -------------------- RESPONSE HANDLING -------------------- */

        if (response?.data?.status === 200) {
            return {
                success: true,
                message: "Sharekhan modify GTT order Successful ✅",
                brokerResponse: response.data
            };
        } else {
            handleShareKhanErrorStatus(response.data)
        }

        return { success: false, brokerResponse: response.data };

    } catch (error) {
        console.error("\n❌ SHAREKHAN MODIFY METHOD ERROR");
        console.error("Error Message:", error?.message);
        if (error.response) {
            console.error("API Error:", error?.response?.data);
        }
        console.error("=========================================\n");
        throw error;
    }
};


const sharekhanCancelOrder = async (orderId, userID) => {
    try {
        console.log("🟡 SHAREKHAN CANCEL ORDER CALLED", { orderId, userID });
        console.log("🟡 SHAREKHAN CANCEL ORDER CALLED", { orderId, userID });

        /* -------------------- VALIDATION -------------------- */
        if (!orderId) {
            throw new BadRequestError("Missing required parameter: orderId");
        }

        if (!userID) {
            throw new BadRequestError("Missing required parameter: userID");
        }

        /* -------------------- FETCH ORDER FROM DB -------------------- */
        const order = await dd_orders.findOne({
            where: { id: orderId, user_id: userID },
            raw: true
        });

        if (!order) {
            throw new NotFoundError("Order not found in database");
        }

        /* -------------------- FETCH BROKER -------------------- */
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) {
            throw new NotFoundError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!accessToken) {
            throw new BadRequestError(
                "Sharekhan access token missing. Please login again."
            );
        }

        /* -------------------- BUILD CANCEL PAYLOAD -------------------- */
        const payload = {
            orderId: String(order.broker_order_id),
            customerId: String(order.customer_id),
            scripCode: Number(order.scrip_code),
            tradingSymbol: order.trading_symbol,
            exchange: order.exchange,
            transactionType: order.transaction_type,
            quantity: Number(order.quantity),
            disclosedQty: Number(order.disclosed_qty || 0),
            executedQty: Number(order.executed_qty || 0),
            price: String(order.price || "0"),
            triggerPrice: String(order.trigger_price || "0"),
            rmsCode: order.rms_code,
            afterHour: order.after_hour || "N",
            orderType: order.order_type,
            channelUser: "API",
            validity: order.validity,
            requestType: "CANCEL",
            productType: order.product_type
        };

        console.log("📤 SHAREKHAN CANCEL PAYLOAD:", payload);

        /* -------------------- API CALL -------------------- */
        const response = await axios.post(
            SHAREKHAN_CANCEL_ORDER_API,
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey
                }
            }
        );

        console.log("📥 SHAREKHAN CANCEL RESPONSE:", response.data);

        /* -------------------- RESPONSE HANDLING -------------------- */
        if (
            response?.data?.status === 200 ||
            response?.data?.status === "SUCCESS" ||
            response?.data?.message?.includes("Success")
        ) {
            return {
                success: true,
                message: "Order cancelled successfully ✅",
                brokerResponse: response.data
            };
        }

        return {
            success: false,
            message: "Sharekhan cancel order failed ❌",
            data: response.data
        };

    } catch (error) {
        console.error(
            "❌ SHAREKHAN CANCEL ORDER ERROR:",
            error.response?.data || error.message
        );
        throw error;
    }
};

const sharekhanCancelOrderByOrderId = async (orderId, userID) => {
    try {
        console.log("🟡 SHAREKHAN CANCEL ORDER CALLED", { orderId, userID });

        /* -------------------- VALIDATION -------------------- */
        if (!orderId) {
            throw new BadRequestError("Missing required parameter: orderId");
        }

        if (!userID) {
            throw new BadRequestError("Missing required parameter: userID");
        }

        /* -------------------- FETCH ORDER FROM DB -------------------- */
        const order = await dd_orders.findOne({
            where: { broker_order_id: orderId, order_user_id: userID },
            raw: true
        });
        console.log("order_______________", order);

        if (!order) {
            throw new NotFoundError("Order not found in database");
        }

        /* -------------------- FETCH BROKER -------------------- */
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) {
            throw new NotFoundError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!accessToken) {
            throw new BadRequestError(
                "Sharekhan access token missing. Please login again."
            );
        }

        const url = `${SHAREKHAN_CANCEL_ORDER_BY_ID_API}/${orderId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey,
            },
        });

        console.log("response________", response.data);


        /* -------------------- RESPONSE HANDLING -------------------- */
        if (response?.data?.status === 200) {
            return {
                success: true,
                message: "Funds fetched successfully",
                brokerResponse: response.data,
            };
        }

        console.log("📥 SHAREKHAN CANCEL RESPONSE:", response.data);

        /* -------------------- RESPONSE HANDLING -------------------- */
        if (
            response?.data?.status === 200
        ) {
            return {
                success: true,
                message: "Order cancelled successfully ✅",
                brokerResponse: response.data
            };
        }

        return {
            success: false,
            message: "Sharekhan cancel order failed ❌",
            brokerResponse: response.data
        };

    } catch (error) {
        console.error(
            "❌ SHAREKHAN CANCEL ORDER ERROR:",
            error.response?.data || error.message
        );
        throw error;
    }
};

const sharekhanPlaceGTTOrder = async (placeGTTOrderObject, orderObject) => {
    try {
        console.log("\n========== SHAREKHAN PLACE GTT ORDER METHOD CALLED ==========\n");
        console.log("📥 Incoming GTT Order Object:", placeGTTOrderObject);

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_exchange: orderObject.order_exchange, ticker: orderObject.order_stock_name },
            raw: true,
        });

        if (stockDetails == null) {
            throw new NotFoundError("Stock not found.");
        }

        const { ticker_security_code: securityCode } = stockDetails;

        const broker = await dd_broker.findOne({
            where: { reg_id: orderObject.order_user_id, broker_name: "SHAREKHAN" },
            raw: true
        });

        placeGTTOrderObject.scripCode = securityCode;
        placeGTTOrderObject.customerId = broker?.broker_api_credentials?.customerId;
        placeGTTOrderObject.channelUser = broker?.broker_api_credentials?.customerId;
        placeGTTOrderObject.tradingSymbol = orderObject?.order_stock_name;


        // ✅ REQUIRED FIELD VALIDATION
        const requiredFields = [
            "customerId",
            "scripCode",
            "tradingSymbol",
            "exchange",
            "transactionType",
            "quantity",
            "price",
            "triggerPrice",
            "channelUser",
            "productType",
        ];

        const payloadKeys = Object.keys(placeGTTOrderObject);
        const isValidated = requiredFields.every(field => payloadKeys.includes(field));

        if (!isValidated) {
            throw new BadRequestError(`Missing required parameters: ${requiredFields.join(", ")}`);
        }

        const {
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            gtdd,
            productType,
            userID
        } = placeGTTOrderObject;

        if (!broker) throw new NotFoundError("Sharekhan account not found.");

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        if (!accessToken) throw new BadRequestError("Sharekhan access token missing. Please login again.");

        const remoteOrderId = crypto.randomUUID();
        console.log("[STEP] Generated Remote Order ID:", remoteOrderId);

        // 🔒 Force GTT payload
        const payload = {
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty: disclosedQty || 0,
            price,
            triggerPrice,
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser,
            validity: "MyGTD",
            gtdd,
            requestType: "NEW",
            productType,
            remarks: remoteOrderId
        };

        console.log("📤 Sharekhan GTT Payload:", payload);

        // 🔹 Call Sharekhan API
        const response = await axios.post(
            "https://api.sharekhan.com/skapi/services/orders",
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey
                }
            }
        );

        console.log("📥 Sharekhan GTT API Response:", response.data);
        // ✅ Update order DB object
        orderObject.broker_gtt_id = response?.data?.orderId || null;

        const order = await dd_orders.create(orderObject);

        if (!orderObject.order_original_id) {
            await dd_orders.update(
                { order_original_id: order.order_id },
                { where: { order_id: order.order_id } }
            );
        }

        return {
            success: true,
            message: "GTT Order Placed Successfully ✅",
            remoteOrderId,
            brokerResponse: response.data
        };

    } catch (error) {
        console.error("\n❌ SHAREKHAN PLACE GTT ORDER ERROR:", error?.message);
        if (error.response) console.error("API ERROR:", error?.response?.data);
        throw error;
    }
};


const sharekhanModifyGTTOrder = async (modifyGTTOrderObject, orderObject) => {
    try {
        console.log("\n========== SHAREKHAN MODIFY GTT ORDER METHOD CALLED ==========\n");
        console.log("📥 Incoming MODIFY GTT Order Object:", modifyGTTOrderObject);

        // ✅ REQUIRED FIELD VALIDATION
        const requiredFields = [
            "orderId",
            "customerId",
            "scripCode",
            "tradingSymbol",
            "exchange",
            "transactionType",
            "quantity",
            "price",
            "triggerPrice",
            "channelUser",
            "productType",
            "gtdd" // GTT specific
        ];

        const inputFields = Object.keys(modifyGTTOrderObject);
        const isValidated = requiredFields.every(field => inputFields.includes(field));

        if (!isValidated) {
            throw new BadRequestError(`Missing required parameters: ${requiredFields.join(", ")}`);
        }

        const {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            executedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            gtdd,
            productType,
            userID
        } = modifyGTTOrderObject;

        // ✅ Fetch broker details
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found.");

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        if (!accessToken) throw new BadRequestError("Sharekhan access token missing. Please login again.");

        const remoteModifyId = crypto.randomUUID();
        console.log("[STEP] Generated Remote Modify ID:", remoteModifyId);

        // 🔒 Force GTT MODIFY payload
        const payload = {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty: disclosedQty || 0,
            executedQty: executedQty || 0,
            price,
            triggerPrice,
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser,
            validity: "MyGTD",
            gtdd,
            requestType: "MODIFY",
            productType,
            remarks: remoteModifyId
        };

        console.log("📤 Sharekhan MODIFY GTT Payload:", payload);

        // 🔹 Call Sharekhan API
        const response = await axios.post(
            "https://api.sharekhan.com/skapi/services/orders",
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey
                }
            }
        );

        console.log("📥 Sharekhan MODIFY GTT API Response:", response.data);

        return {
            success: true,
            message: "GTT Order Modified Successfully ✅",
            remoteModifyId,
            remoteOrderId: orderObject?.broker_uid,
            brokerResponse: response.data
        };

    } catch (error) {
        console.error("\n❌ SHAREKHAN MODIFY GTT ORDER ERROR:", error.message);
        if (error.response) console.error("API ERROR:", error.response.data);
        throw error;
    }
};


const sharekhanCancelGTTOrder = async (cancelGTTOrderObject, orderObject) => {
    try {
        console.log("\n========== SHAREKHAN CANCEL GTT ORDER METHOD CALLED ==========\n");
        console.log("📥 Incoming CANCEL GTT Order Object:", cancelGTTOrderObject);

        // ✅ REQUIRED FIELD VALIDATION
        const requiredFields = [
            "orderId",
            "customerId",
            "scripCode",
            "tradingSymbol",
            "exchange",
            "transactionType",
            "channelUser",
            "productType"
        ];

        const inputFields = Object.keys(cancelGTTOrderObject);
        const isValidated = requiredFields.every(field => inputFields.includes(field));

        if (!isValidated) {
            throw new BadRequestError(`Missing required parameters: ${requiredFields.join(", ")}`);
        }

        const {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity,
            disclosedQty,
            executedQty,
            price,
            triggerPrice,
            rmsCode,
            afterHour,
            orderType,
            channelUser,
            productType,
            userID
        } = cancelGTTOrderObject;

        // ✅ Fetch broker details
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found.");

        const accessToken = broker?.broker_other_details?.accessToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        if (!accessToken) throw new BadRequestError("Sharekhan access token missing. Please login again.");

        const remoteCancelId = crypto.randomUUID();
        console.log("[STEP] Generated Remote Cancel ID:", remoteCancelId);

        // 🔒 Force GTT CANCEL payload
        const payload = {
            orderId,
            customerId,
            scripCode,
            tradingSymbol,
            exchange,
            transactionType,
            quantity: quantity || 0,
            disclosedQty: disclosedQty || 0,
            executedQty: executedQty || 0,
            price: price || 0,
            triggerPrice: triggerPrice || 0,
            rmsCode: rmsCode || "ANY",
            afterHour: afterHour || "N",
            orderType: orderType || "NORMAL",
            channelUser,
            validity: "MyGTD",
            requestType: "CANCEL",
            productType,
            remarks: remoteCancelId
        };

        console.log("📤 Sharekhan CANCEL GTT Payload:", payload);

        // 🔹 Call Sharekhan API
        const response = await axios.post(
            "https://api.sharekhan.com/skapi/services/orders",
            payload,
            {
                headers: {
                    "Content-Type": "application/json",
                    "access-token": accessToken,
                    "api-key": apiKey
                }
            }
        );

        console.log("📥 Sharekhan CANCEL GTT API Response:", response.data);

        return {
            success: true,
            message: "GTT Order Cancelled Successfully ✅",
            remoteCancelId,
            remoteOrderId: orderObject?.broker_uid,
            brokerResponse: response.data
        };

    } catch (error) {
        console.error("\n❌ SHAREKHAN CANCEL GTT ORDER ERROR:", error.message);
        if (error.response) console.error("API ERROR:", error.response.data);
        throw error;
    }
};



const sharekhanGetFunds = async (userID, exchange) => {
    try {
        /* -------------------- FETCH BROKER -------------------- */
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new NotFoundError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!accessToken) {
            throw new BadRequestError("Sharekhan access token missing. Please login again.");
        }

        if (!customerId) {
            throw new BadRequestError("Customer ID not found for this Sharekhan account");
        }
        exchange = "NC"
        if (!exchange) {
            throw new BadRequestError("Exchange is required (e.g. NSE / BSE)");
        }

        /* -------------------- API CALL -------------------- */
        const url = `${SHAREKHAN_FUNDS_API}/${exchange}/${customerId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey,
            },
        });

        /* -------------------- RESPONSE HANDLING -------------------- */
        if (response?.data?.status === 200) {
            return {
                success: true,
                message: "Funds fetched successfully",
                brokerResponse: response.data,
            };
        } else {
            handleShareKhanErrorStatus(response?.data)
        }

        return {
            success: false,
            message: response.data.message || "Failed to fetch funds",
            brokerResponse: response.data.data || {},
        };

    } catch (error) {
        if (error.response) {
            handleShareKhanErrorStatus(error.response);
        }
        throw error;
    }
};

const shareKhanGetOrderById = async (userId, orderId) => {
    try {
        const broker = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found for this user");

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;
        const apiKey = broker?.broker_api_credentials?.apiKey;

        if (!customerId) throw new BadRequestError("Customer ID not found for this Sharekhan account");

        const url = `${SHAREKHAN_ORDER_BOOK_API}/${customerId}`;
        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
            const orderResponse = getOrderByOrderId(response?.data, orderId);
            return {
                success: true,
                message: "Order details received...",
                brokerResponse: {
                    status: 200,
                    data: orderResponse
                },
            };
        }

        return {
            success: false,
            message: "Failed to retrieve order history",
            brokerResponse: response.data,
        };

    } catch (error) {
        throw error;
    }
}

const getOrderByOrderId = (response, orderId) => {
    return (
        response?.data?.find(
            order => String(order.orderId) === String(orderId)
        ) || null
    );
};


const shareKhanGetLatestPrice = async (tickerDetails) => {
    // file in stockMethods
    // getLatestStockPrice
    const price = await getLatestStockPrice(tickerDetails);
    return {
        ltp: price
    };
}

const getShareKhanLiveMarketData = async (req_body, user_id) => {
    try {
        const { getAngelOneSmartApiToken } = require("../angelOneApis/angelOneMethods");
        const { handleAngelOneErrorStatus } = require("../../websocket/angelOneWebSocket/brokerWebSocketMethods");
        const { mode, exchangeTokens } = req_body;
        const tokenDetails = await getAngelOneSmartApiToken();
        const url = ANGEL_ONE_LIVE_MARKET_DATA_URL;
        const headers = tokenDetails?.angelOneHeader;

        const requestBody = {
            mode: mode,
            exchangeTokens: exchangeTokens
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: JSON.stringify(requestBody),
            maxBodyLength: Infinity
        });


        const responseData = await response.json();
        if (responseData.status) {
            return responseData.data.fetched[0];
        } else {
            handleAngelOneErrorStatus(responseData);
        }
    } catch (error) {
        throw error;
    }
}

const getShareKhanCustomerProfileData = async (userId) => {
    try {
        const customerProfileData = {
            userId: null,
            state: "",
            fullName: "",
            token: "",
            customerId: "",
            loginId: "",
            exchanges: [],
            btplusServiceEnabled: false,
            broker: "Sharekhan"
        }

        const brokerDetails = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "SHAREKHAN" } });

        if (brokerDetails) {
            const customerData = brokerDetails?.broker_other_details?.customerProfileData;
            if (customerData) {
                customerProfileData.userId = customerData?.userId || "";
                customerProfileData.state = customerData?.state || "";
                customerProfileData.fullName = customerData?.fullName || "";
                customerProfileData.customerId = customerData?.customerId || "";
                customerProfileData.loginId = customerData?.loginId || "";
                customerProfileData.exchanges = customerData?.exchanges || "";
                customerProfileData.btplusServiceEnabled = customerData?.btplusServiceEnabled || "";
                customerProfileData.broker = customerData?.broker || "";
            }
        }

        return {
            brokerResponse: {
                status: 200,
                data: customerProfileData
            }
        }

    } catch (error) {
        throw error;

    }
}



module.exports = {
    sharekhanPlaceOrder,
    sharekhanModifyOrder,
    sharekhanCancelOrder,
    sharekhanGetOrdersForDay,
    sharekhanGetTradesForDay,
    sharekhanGetOrderHistory,
    sharekhanGetTradesOfOrder,
    sharekhanGetHoldings,
    sharekhanGetFunds,
    sharekhanModifyOrder2,
    sharekhanPlaceGTTOrder,
    sharekhanModifyGTTOrder,
    sharekhanCancelOrder1,
    shareKhanGetOrderById,
    shareKhanGetLatestPrice,
    sharekhanGetTradeBook,
    sharekhanCancelOrderByOrderId,
    getShareKhanLiveMarketData,
    getShareKhanCustomerProfileData
};
