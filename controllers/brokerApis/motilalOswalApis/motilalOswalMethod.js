const axios = require("axios");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_orders } = require("../../../models/order/orderModel");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { BadRequestError, NotFoundError } = require("../../errorhandler/responseHandler");
const uid = require("rand-token").uid;

const {
    MO_GET_PROFILE_API,
    MO_PLACE_ORDER_API,
    MO_MODIFY_ORDER_API,
    MO_CANCEL_ORDER_API,
    MO_ORDER_BOOK_API,
    MO_TRADE_BOOK_API,
    MO_ORDER_DETAIL_API,
    MO_TRADE_DETAIL_API,
    MO_HOLDING_API,
    MO_MARGIN_DETAIL_API,
    MO_LTP_API
} = require("./motilalOswalApiConstant");
const { getLatestStockPrice } = require("../../stock/stockMethods");
const { ANGEL_ONE_LIVE_MARKET_DATA_URL } = require("../angelOneApis/angelOneApiConstant");


const headers = {
    Accept: "application/json",
    "User-Agent": "MOSL/V.1.1.0",
    ClientLocalIp: "1.2.3.4",
    ClientPublicIp: "1.2.3.4",
    MacAddress: "00:00:00:00:00:00",
    SourceId: "WEB",
    osname: "Windows 10",
    osversion: "10.0.19041",
    devicemodel: "AHV",
    manufacturer: "DELL",
    productname: "Your Product Name",
    productversion: "Your Product Version",
    installedappid: "AppID",
    imeino: "",
    browsername: "Chrome",
    browserversion: "105.0",
};


const motilalPlaceOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("\n========== MOTILAL PLACE ORDER ==========\n");

        console.log("placeOrderObject___", placeOrderObject);
        console.log("orderObject___", orderObject);


        const requiredFields = [
            "exchange",
            "buyorsell",
            "producttype",
            "orderduration",
            "price",
            "quantityinlot",
            "amoorder",
        ];

        const orderFields = Object.keys(placeOrderObject);
        const isValidated = requiredFields.every(f => orderFields.includes(f));

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_id: orderObject.order_ticker_id },
            raw: true,
        });

        placeOrderObject.symboltoken = Number(stockDetails?.ticker_security_code);

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: exchange, symboltoken, buyorsell, producttype, orderduration, price, quantityinlot, amoorder"
            );
        }

        const {
            exchange,
            symboltoken,
            buyorsell,
            ordertype,
            producttype,
            orderduration,
            price,
            triggerprice,
            quantityinlot,
            disclosedquantity,
            amoorder,
            goodtilldate,
            algoid,
            tag,
            participantcode,
        } = placeOrderObject;


        console.log("[STEP] Fetching Motilal Auth Token...");
        const userID = orderObject.order_user_id;

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken not found. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        const remoteOrderId = uid();

        const payload = {
            clientcode: broker.broker_api_credentials.userid || "",
            exchange,
            symboltoken,
            buyorsell,
            ordertype: ordertype || "",
            producttype,
            orderduration,
            price,
            triggerprice: triggerprice || 0,
            quantityinlot,
            disclosedquantity: disclosedquantity || 0,
            amoorder,
            algoid: algoid || "",
            goodtilldate: goodtilldate || "",
            tag: remoteOrderId || "limord",
            participantcode: participantcode || ""
        };

        console.log("[STEP] Final Payload:");
        console.log(payload);

        const response = await axios.post(MO_PLACE_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);


        if (response?.data?.status === "SUCCESS") {
            return response;
        }
        return response;

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL PLACE ORDER ==========");
        console.error(error.message);
        throw error;
    }
};

const motilalModifyOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log("\n========== MOTILAL MODIFY ORDER (SHOONYA STYLE) ==========\n");

        console.log("modifyOrderObject___", modifyOrderObject);
        console.log("orderObject___", orderObject);

        const requiredFields = [
            "uniqueorderid",
            "newordertype",
            "neworderduration",
            "newprice",
            "newquantityinlot",
            "lastmodifiedtime",
            "qtytradedtoday",
            "userID",
            "ticker_id"
        ];

        const objectKeys = Object.keys(modifyOrderObject);
        const isValidated = requiredFields.every(f => objectKeys.includes(f));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters: uniqueorderid, newordertype, neworderduration, newprice, newquantityinlot, lastmodifiedtime, qtytradedtoday, userID, ticker_id"
            );
        }

        const {
            userID,
            clientcode,
            uniqueorderid,
            newordertype,
            neworderduration,
            newprice,
            newtriggerprice,
            newquantityinlot,
            newdisclosedquantity,
            newgoodtilldate,
            lastmodifiedtime,
            qtytradedtoday,
            ticker_id
        } = modifyOrderObject;


        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_id: ticker_id },
            raw: true
        });

        if (!stockDetails) {
            throw new NotFoundError("Stock Not Found");
        }

        const payload = {
            clientcode: clientcode || "",
            uniqueorderid,
            newordertype,
            neworderduration,
            newprice,
            newtriggerprice: newtriggerprice || 0,
            newquantityinlot,
            newdisclosedquantity: newdisclosedquantity || 0,
            newgoodtilldate: newgoodtilldate || "",
            lastmodifiedtime,
            qtytradedtoday
        };

        console.log("[STEP] Final Modify Payload:");
        console.log(payload);


        const response = await axios.post(MO_MODIFY_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        if (response?.data?.status === "SUCCESS") {
            orderObject.broker_order_id = response?.data?.data?.orderid;
            return {
                ...response.data,
                remoteOrderId: orderObject.broker_uid
            };
        }

        return response.data;

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL MODIFY ORDER ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};

const motilalCancelOrder = async (uniqueorderid, userID, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL CANCEL ORDER (SHOONYA STYLE) ==========\n");

        if (!uniqueorderid) {
            throw new BadRequestError("uniqueorderid is required");
        }

        if (!userID) {
            throw new BadRequestError("userID is required");
        }

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;
        
        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        const payload = {
            clientcode,
            uniqueorderid
        };

        console.log("[STEP] Final Cancel Payload:");
        console.log(payload);

        const response = await axios.post(MO_CANCEL_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        if (response?.data?.status === "SUCCESS") {
            return {
                success: true,
                message: "Order cancelled successfully",
                data: response.data
            };
        }

        return {
            success: false,
            message: response?.data?.message || "Cancel Order Failed",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL CANCEL ORDER ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};

const motilalOrderBook = async (userID, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL ORDER BOOK (SHOONYA STYLE) ==========\n");

        if (!userID) {
            throw new BadRequestError("userID is required");
        }

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        const payload = { clientcode };

        console.log("[STEP] Final OrderBook Payload:");
        console.log(payload);

        const response = await axios.post(MO_ORDER_BOOK_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);


        if (response?.data?.status === "SUCCESS") {
            return {
                success: true,
                message: "Order Book Fetched Successfully",
                data: response.data
            };
        }

        // --------------------------------------------
        // FAILURE CASE
        // --------------------------------------------
        return {
            success: false,
            message: response?.data?.message || "Failed to fetch Order Book",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL ORDER BOOK ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};

const motilalTradeBook = async (userID, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL TRADE BOOK (SHOONYA STYLE) ==========\n");

        // --------------------------------------------
        // VALIDATION
        // --------------------------------------------
        if (!userID) {
            throw new BadRequestError("userID is required");
        }

        // --------------------------------------------
        // FETCH AUTH TOKEN FROM DATABASE
        // --------------------------------------------
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        // --------------------------------------------
        // BUILD FINAL PAYLOAD
        // --------------------------------------------
        const payload = { clientcode };

        console.log("[STEP] Final TradeBook Payload:");
        console.log(payload);

        // --------------------------------------------
        // API CALL
        // --------------------------------------------
        const response = await axios.post(MO_TRADE_BOOK_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        // --------------------------------------------
        // SUCCESS CASE
        // --------------------------------------------
        if (response?.data?.status === "SUCCESS") {
            return {
                success: true,
                message: "Trade Book Fetched Successfully",
                data: response.data
            };
        }

        // --------------------------------------------
        // FAILURE CASE
        // --------------------------------------------
        return {
            success: false,
            message: response?.data?.message || "Failed to fetch Trade Book",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL TRADE BOOK ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};

const motilalOrderDetail = async (userID, uniqueorderid, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL ORDER DETAIL (SHOONYA STYLE) ==========\n");

        // --------------------------------------------
        // VALIDATION
        // --------------------------------------------
        if (!userID) {
            throw new BadRequestError("userID is required");
        }
        if (!uniqueorderid) {
            throw new BadRequestError("uniqueorderid is required");
        }

        // --------------------------------------------
        // FETCH AUTH TOKEN FROM DATABASE
        // --------------------------------------------
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        // --------------------------------------------
        // BUILD FINAL PAYLOAD
        // --------------------------------------------
        const payload = {
            clientcode,
            uniqueorderid
        };

        console.log("[STEP] Final OrderDetail Payload:");
        console.log(payload);

        // --------------------------------------------
        // API CALL
        // --------------------------------------------
        const response = await axios.post(MO_ORDER_DETAIL_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        // --------------------------------------------
        // SUCCESS CASE
        // --------------------------------------------
        if (response?.data?.status === "SUCCESS") {
            return {
                success: true,
                message: "Order Detail Fetched Successfully",
                data: response.data
            };
        }

        // --------------------------------------------
        // FAILURE CASE
        // --------------------------------------------
        return {
            success: false,
            message: response?.data?.message || "Failed to fetch Order Detail",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL ORDER DETAIL ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};

const motilalTradeDetail = async (userID, uniqueorderid, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL TRADE DETAIL (SHOONYA STYLE) ==========\n");

        // --------------------------------------------
        // VALIDATION
        // --------------------------------------------
        if (!userID) {
            throw new BadRequestError("userID is required");
        }
        if (!uniqueorderid) {
            throw new BadRequestError("uniqueorderid is required");
        }

        // --------------------------------------------
        // FETCH AUTH TOKEN FROM DATABASE
        // --------------------------------------------
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        // --------------------------------------------
        // BUILD FINAL PAYLOAD
        // --------------------------------------------
        const payload = {
            clientcode,
            uniqueorderid
        };

        console.log("[STEP] Final TradeDetail Payload:");
        console.log(payload);

        // --------------------------------------------
        // API CALL
        // --------------------------------------------
        const response = await axios.post(MO_TRADE_DETAIL_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        // --------------------------------------------
        // SUCCESS CASE
        // --------------------------------------------
        if (response?.data?.status === "SUCCESS") {
            return {
                success: true,
                message: "Trade Detail Fetched Successfully",
                data: response.data
            };
        }

        // --------------------------------------------
        // FAILURE CASE
        // --------------------------------------------
        return {
            success: false,
            message: response?.data?.message || "Failed to fetch Trade Detail",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL TRADE DETAIL ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};


const motilalDPHolding = async (userID, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL DP HOLDING (SHOONYA STYLE) ==========\n");

        // --------------------------------------------
        // VALIDATION
        // --------------------------------------------
        if (!userID) {
            throw new BadRequestError("userID is required");
        }

        // --------------------------------------------
        // FETCH AUTH TOKEN FROM DATABASE
        // --------------------------------------------
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        // --------------------------------------------
        // BUILD FINAL PAYLOAD
        // --------------------------------------------
        const payload = {};

        // clientcode is mandatory only for Dealer
        if (clientcode) {
            payload.clientcode = clientcode;
        }

        console.log("[STEP] Final DP Holding Payload:");
        console.log(payload);

        // --------------------------------------------
        // API CALL
        // --------------------------------------------
        const response = await axios.post(MO_HOLDING_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(JSON.stringify(response.data, null, 2));

        // --------------------------------------------
        // SUCCESS CASE
        // --------------------------------------------
        if (response?.data?.status === "SUCCESS") {
            return {
                success: true,
                message: "DP Holding Data Fetched Successfully",
                data: response.data
            };
        }

        // --------------------------------------------
        // FAILURE CASE
        // --------------------------------------------
        return {
            success: false,
            message: response?.data?.message || "Failed to fetch DP Holding Data",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL DP HOLDING ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};

const motilalGetProfile = async (userID, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL GET PROFILE (SHOONYA STYLE) ==========\n");

        // --------------------------------------------
        // VALIDATION
        // --------------------------------------------
        if (!userID) {
            throw new BadRequestError("userID is required");
        }

        // --------------------------------------------
        // FETCH AUTH TOKEN FROM DATABASE
        // --------------------------------------------
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        // --------------------------------------------
        // BUILD FINAL PAYLOAD
        // --------------------------------------------
        const payload = {};

        // clientcode is mandatory only for Dealer
        if (clientcode) {
            payload.clientcode = clientcode;
        }

        console.log("[STEP] Final Get Profile Payload:");
        console.log(payload);

        // --------------------------------------------
        // API CALL
        // --------------------------------------------
        const response = await axios.post(MO_GET_PROFILE_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(JSON.stringify(response.data, null, 2));

        // --------------------------------------------
        // SUCCESS CASE
        // --------------------------------------------
        if (response?.data?.status === "SUCCESS") {
            return {
                success: true,
                message: "Profile Data Fetched Successfully",
                data: response.data
            };
        }

        // --------------------------------------------
        // FAILURE CASE
        // --------------------------------------------
        return {
            success: false,
            message: response?.data?.message || "Failed to fetch profile data",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL GET PROFILE ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};

const motilalPlaceGTTOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("\n========== MOTILAL PLACE GTT ORDER ==========\n");

        console.log("placeOrderObject___", placeOrderObject);
        console.log("orderObject___", orderObject);

        const requiredFields = [
            "exchange",
            "symboltoken",
            "buyorsell",
            "producttype",
            "price",
            "triggerprice",
            "quantityinlot",
            "amoorder",
            "userID",
            "ticker_id"
        ];

        const orderFields = Object.keys(placeOrderObject);
        const isValidated = requiredFields.every(f => orderFields.includes(f));

        if (!isValidated) {
            throw new BadRequestError(
                "Missing required parameters for GTT order"
            );
        }

        const {
            exchange,
            symboltoken,
            buyorsell,
            ordertype,
            producttype,
            price,
            triggerprice,
            quantityinlot,
            disclosedquantity,
            amoorder,
            algoid,
            tag,
            participantcode,
            userID,
            ticker_id
        } = placeOrderObject;

        console.log("[STEP] Fetching Motilal Auth Token...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken not found. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_id },
            raw: true
        });

        if (!stockDetails) {
            throw new NotFoundError("Stock Not Found");
        }

        const remoteOrderId = uid();

        const payload = {
            clientcode: placeOrderObject.clientcode || "",
            exchange,
            symboltoken,
            buyorsell,
            ordertype: ordertype || "STOPLOSS",
            producttype,
            orderduration: "GTC",
            price,
            triggerprice,
            quantityinlot,
            disclosedquantity: disclosedquantity || 0,
            amoorder,
            algoid: algoid || "",
            goodtilldate: "",
            tag: tag || remoteOrderId,
            participantcode: participantcode || ""
        };

        console.log("[STEP] Final GTT Payload:");
        console.log(payload);

        const response = await axios.post(MO_PLACE_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        // if (response?.data?.status === "SUCCESS") {
        //     orderObject.broker_order_id = response?.data?.data?.orderid;
        //     orderObject.broker_uid = remoteOrderId;
        //     orderObject.order_type = "GTT";

        //     const order = await dd_orders.create(orderObject);

        //     if (!orderObject.order_original_id) {
        //         await dd_orders.update(
        //             { order_original_id: order.order_id },
        //             { where: { order_id: order.order_id } }
        //         );
        //     }

        //     return {
        //         ...response.data,
        //         remoteOrderId
        //     };
        // }

        return response.data;

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL PLACE GTT ORDER ==========");
        console.error(error.message);
        throw error;
    }
};

const motilalModifyGTTOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log("\n========== MOTILAL MODIFY GTT ORDER ==========\n");

        console.log("modifyOrderObject___", modifyOrderObject);
        console.log("orderObject___", orderObject);

        const requiredFields = [
            "uniqueorderid",
            "newordertype",
            "newprice",
            "newtriggerprice",
            "newquantityinlot",
            "lastmodifiedtime",
            "qtytradedtoday",
            "userID"
        ];

        const orderFields = Object.keys(modifyOrderObject);
        const isValidated = requiredFields.every(f => orderFields.includes(f));

        if (!isValidated) {
            throw new BadRequestError("Missing required parameters for Modify GTT order");
        }

        const {
            clientcode,
            uniqueorderid,
            newordertype,
            newprice,
            newtriggerprice,
            newquantityinlot,
            newdisclosedquantity,
            lastmodifiedtime,
            qtytradedtoday,
            userID
        } = modifyOrderObject;

        console.log("[STEP] Fetching Motilal Auth Token...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken not found. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        const payload = {
            clientcode: clientcode || "",
            uniqueorderid,
            newordertype,
            neworderduration: "GTC",
            newprice,
            newtriggerprice,
            newquantityinlot,
            newdisclosedquantity: newdisclosedquantity || 0,
            newgoodtilldate: "",
            lastmodifiedtime,
            qtytradedtoday
        };

        console.log("[STEP] Final Modify GTT Payload:");
        console.log(payload);

        const response = await axios.post(MO_MODIFY_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        if (response?.data?.status === "SUCCESS") {
            await dd_orders.update(
                {
                    modified_price: newprice,
                    modified_trigger_price: newtriggerprice,
                    modified_quantity: newquantityinlot
                },
                { where: { broker_order_id: uniqueorderid } }
            );

            return response.data;
        }

        return response.data;

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL MODIFY GTT ORDER ==========");
        console.error(error.message);
        throw error;
    }
};

const motilalCancelGttOrder = async (cancelOrderObject, orderObject) => {
    try {
        console.log("\n========== MOTILAL CANCEL ORDER ==========\n");

        console.log("cancelOrderObject___", cancelOrderObject);
        console.log("orderObject___", orderObject);

        const requiredFields = [
            "uniqueorderid",
            "userID"
        ];

        const orderFields = Object.keys(cancelOrderObject);
        const isValidated = requiredFields.every(f => orderFields.includes(f));

        if (!isValidated) {
            throw new BadRequestError("Missing required parameters for Cancel Order");
        }

        const {
            clientcode,
            uniqueorderid,
            userID
        } = cancelOrderObject;

        console.log("[STEP] Fetching Motilal Auth Token...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken not found. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        const payload = {
            clientcode: clientcode || "",
            uniqueorderid
        };

        console.log("[STEP] Final Cancel Payload:");
        console.log(payload);

        const response = await axios.post(MO_CANCEL_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken,
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        if (response?.data?.status === "SUCCESS") {
            await dd_orders.update(
                { order_status: "CANCELLED" },
                { where: { broker_order_id: uniqueorderid } }
            );

            return response.data;
        }

        return response.data;

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL CANCEL ORDER ==========");
        console.error(error.message);
        throw error;
    }
};


const motilalGetMarginDetail = async (userID, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL MARGIN DETAIL (SHOONYA STYLE) ==========\n");

        // --------------------------------------------
        // VALIDATION
        // --------------------------------------------
        if (!userID) {
            throw new BadRequestError("userID is required");
        }

        // --------------------------------------------
        // FETCH AUTH TOKEN FROM DATABASE
        // --------------------------------------------
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        // --------------------------------------------
        // BUILD FINAL PAYLOAD
        // --------------------------------------------
        const payload = {};

        // clientcode required only for Dealer
        if (clientcode) {
            payload.clientcode = clientcode;
        }

        console.log("[STEP] Final Margin Detail Payload:");
        console.log(payload);

        // --------------------------------------------
        // API CALL
        // --------------------------------------------
        const response = await axios.post(MO_MARGIN_DETAIL_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken
            }
        });

        console.log("[API RESPONSE]");
        // --------------------------------------------
        // SUCCESS CASE
        // --------------------------------------------
        if (response?.data?.status === "SUCCESS") {

            const marginList = response?.data?.data || [];

            const totalAvailableMargin = marginList.find(
                item => item.particulars === "Total Available Margin(A-B-C-D)"
            );

            return {
                success: true,
                message: "Margin Detail Fetched Successfully",
                data: totalAvailableMargin || null
            };
        }

        // --------------------------------------------
        // FAILURE CASE
        // --------------------------------------------
        return {
            success: false,
            message: response?.data?.message || "Failed to fetch Margin Detail",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL MARGIN DETAIL ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};


const motilalGetLatestPrice = async (tickerDetails) => {
    // file in stockMethods
    // getLatestStockPrice
    const price = await getLatestStockPrice(tickerDetails);
    return {
        ltp: price
    };
}

const getMotilalLiveMarketData = async (req_body, user_id) => {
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

const motilalGetLTP = async (userID, exchange, scripcode, clientcode = "") => {
    try {
        console.log("\n========== MOTILAL LTP (PRICE) ==========\n");

        // -------------------------------
        // Validations
        // -------------------------------
        if (!userID) {
            throw new BadRequestError("userID is required");
        }

        if (!exchange) {
            throw new BadRequestError("exchange is required");
        }

        if (!scripcode) {
            throw new BadRequestError("scripcode is required");
        }

        // -------------------------------
        // Fetch broker details
        // -------------------------------
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;
        const apiKey = broker?.broker_api_credentials?.apiKey;
        const userid = broker?.broker_api_credentials?.userid;
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("AuthToken:", AuthToken);

        // -------------------------------
        // Payload (clientcode only for dealer)
        // -------------------------------
        const payload = {
            exchange,
            scripcode
        };

        if (clientcode) {
            payload.clientcode = clientcode;
        }

        console.log("[STEP] Final LTP Payload:");
        console.log(payload);

        // -------------------------------
        // API Call
        // -------------------------------
        const response = await axios.post(MO_LTP_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken
            }
        });

        console.log("[API RESPONSE]");
        console.log(response.data);

        // -------------------------------
        // Success case
        // -------------------------------
        if (response?.data?.status === "SUCCESS") {
            return {
                success: true,
                message: "LTP Data Fetched Successfully",
                data: response.data
            };
        }

        // -------------------------------
        // Failure case
        // -------------------------------
        return {
            success: false,
            message: response?.data?.message || "Failed to fetch LTP data",
            data: response?.data
        };

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL LTP ==========");
        console.error(error.message);

        if (error.response) {
            console.error("Motilal API Error Response:", error.response.data);
        }

        throw error;
    }
};



module.exports = {
    motilalPlaceOrder,
    motilalModifyOrder,
    motilalCancelOrder,
    motilalOrderBook,
    motilalTradeBook,
    motilalOrderDetail,
    motilalTradeDetail,
    motilalDPHolding,
    motilalGetProfile,
    motilalPlaceGTTOrder,
    motilalModifyGTTOrder,
    motilalCancelGttOrder,
    motilalGetMarginDetail,
    motilalGetLatestPrice,
    getMotilalLiveMarketData,
    motilalGetLTP
}
