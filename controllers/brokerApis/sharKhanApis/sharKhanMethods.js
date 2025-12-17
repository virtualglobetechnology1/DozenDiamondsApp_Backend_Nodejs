const axios = require("axios");
const crypto = require("crypto");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_orders } = require("../../../models/order/orderModel");
const { BadRequestError, NotFoundError } = require("../../errorhandler/responseHandler");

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

} = require("./sharekhanApiConstants");


const sharekhanPlaceOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("Place Order Input:", placeOrderObject, "\nOrder DB Object:", orderObject);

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

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) throw new NotFoundError("Sharekhan account not found.");

        const accessToken = broker?.broker_other_details?.accessToken;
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

        const response = await axios.post(SHAREKHAN_ORDER_BOOK_API, payload, {
            // headers: { "Content-Type": "application/json", "access-token": accessToken }
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            }
        });

        console.log("📥 Sharekhan PLACE Response:", response.data);

        if (response?.data?.status === "success") {

            orderObject.broker_order_id = response?.data?.data?.orderId || null;
            orderObject.broker_uid = remoteOrderId;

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
        console.error("❌ SHAREKHAN PLACE ORDER ERROR:", error.message);
        if (error.response) console.error("API ERROR:", error.response.data);
        throw error;
    }
};

const sharekhanModifyOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log("Modify Payload Received:", modifyOrderObject, "\nExisting DB Order:", orderObject);

        const requiredFields = [
            "orderId", "customerId", "scripCode", "tradingSymbol",
            "exchange", "transactionType", "quantity", "userID"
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

        const broker = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SHAREKHAN" }, raw: true });

        if (!broker) {
            throw new NotFoundError("Sharekhan account not found.");
        }

        const accessToken = broker?.broker_other_details?.accessToken;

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
            price: price || "0",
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

        // const headers = {
        //     "Content-Type": "application/json",
        //     "access-token": accessToken
        // };


        const response = await axios.post(SHAREKHAN_MODIFY_ORDER_API, payload, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        console.log("📥 Sharekhan Modify Response:", response.data);

        if (response?.data?.status === "success" || response?.data?.message?.includes("Success")) {
            return {
                ...response.data,
                remoteModifyId,
                remoteOrderId: orderObject?.broker_uid
            };
        } else {
            return response.data;
        }

    } catch (error) {
        console.error("❌ SHAREKHAN MODIFY ERROR:", error.message);
        if (error.response) console.error("API ERROR:", error.response.data);
        throw error;
    }
};

const sharekhanCancelOrder = async (orderId, userID) => {
    try {
        console.log("🟡 SHAREKHAN CANCEL ORDER CALLED", { orderId, userID });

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

        if (response?.data?.status === "SUCCESS" || response?.data?.success === true) {
            return {
                success: true,
                message: "Order cancelled successfully ✅",
                data: response.data
            };
        }

        return {
            success: false,
            message: "Sharekhan cancel order failed ❌",
            data: response.data
        };

    } catch (error) {
        console.error("❌ SHAREKHAN CANCEL ORDER ERROR:", error.response?.data || error.message);
        throw error;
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
                data: response.data.data,
            };
        }

        return {
            success: false,
            message: "Failed to retrieve order history",
            data: response.data,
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

        if (!customerId) throw new BadRequestError("Customer ID not found for this Sharekhan account");

        const url = `${SHAREKHAN_TRADE_BOOK_API}/${customerId}?reportType=trades`;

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
                message: "Trade history retrieved successfully",
                count: response.data.data.length,
                data: response.data.data,
            };
        }

        return {
            success: false,
            message: "Failed to retrieve trade history",
            data: response.data,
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

        if (!customerId) throw new BadRequestError("Customer ID not found for this Sharekhan account");

        const url = `${SHAREKHAN_HOLDINGS_API}/${customerId}`;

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
                message: "Holdings retrieved successfully",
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

module.exports = {
    sharekhanPlaceOrder,
    sharekhanModifyOrder,
    sharekhanCancelOrder,
    sharekhanGetOrdersForDay,
    sharekhanGetTradesForDay,
    sharekhanGetOrderHistory,
    sharekhanGetTradesOfOrder,
    sharekhanGetHoldings
};
