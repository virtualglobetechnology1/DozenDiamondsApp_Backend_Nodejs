const axios = require("axios");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_ticker_list } = require("../../../models/symbolModels/symbolModel");
const { NotFoundError, BadRequestError } = require("../../errorhandler/responseHandler");
const {
    PROFITMART_USER_DETAILS_API,
    PROFITMART_CLIENT_DETAILS_API,
    PROFITMART_PLACE_ORDER_API,
    PROFITMART_MODIFY_ORDER_API,
    PROFITMART_CANCEL_ORDER_API,
    PROFITMART_EXIT_SNO_ORDER_API,
    PROFITMART_ORDER_MARGIN_API,
    PROFITMART_BASKET_MARGIN_API,
    PROFITMART_ORDER_BOOK_API,
    PROFITMART_MULTI_LEG_ORDER_BOOK_API,
    PROFITMART_SINGLE_ORDER_HISTORY_API,
    PROFITMART_TRADE_BOOK_API,
    PROFITMART_ORDER_REPORT_API,
    PROFITMART_HOLDINGS_API,
    PROFITMART_LIMITS_API,
    PROFITMART_SUB_LIMITS_API,
    PROFITMART_MAX_PAYOUT_API
} = require("./profitmartConstants");
const { dd_orders } = require("../../../models/order/orderModel");
const ShortUniqueId = require("short-unique-id");
const { v4: uuidv4 } = require("uuid");
const { getUserIdsWithOpenOrders, fetchUserNormalOpenOrder } = require("../angelOneApis/angelOneMethods");
const { getLatestStockPrice } = require("../../stock/stockMethods");

const uid = new ShortUniqueId({ length: 13, dictionary: "number" });



const profitmartPlaceOrder = async (placeOrderObject, orderObject) => {
    try {
        console.log("Inside order for Profitmart");

        console.log("orderObject___", placeOrderObject, orderObject);

        const requiredFields = ["exch", "tsym", "qty", "prc", "prd", "trantype", "prctyp", "ret", "ticker_id", "userID"];
        const orderFields = Object.keys(placeOrderObject);
        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError("Missing required parameters: exch, tsym, qty, prc, prd, trantype, prctyp, ret, ticker_id, userID");
        }

        const { exch, tsym, qty, prc, prd, trantype, prctyp, ret, userID, ticker_id } = placeOrderObject;

        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "PROFITMART" },
            raw: true
        });

        if (!accessToken) {
            throw new NotFoundError("Profitmart account not found");
        }

        const jKey = accessToken?.broker_other_details?.susertoken;
        const userid = accessToken?.broker_api_credentials?.userid;
        const actid = accessToken?.broker_other_details?.actid;

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_id },
            raw: true
        });

        if (!stockDetails) {
            throw new NotFoundError("Stock Not Found");
        }

        const remoteOrderId = crypto.randomUUID();
        const encodedSym = encodeURIComponent(tsym);

        const url = PROFITMART_PLACE_ORDER_API;
        const headers = { headers: { "Content-Type": "application/x-www-form-urlencoded" } };

        const jData = JSON.stringify({
            uid: String(userid),
            actid: String(actid),
            exch: String(exch),
            tsym: String(encodedSym),
            qty: String(qty),
            prc: String(prc),
            prd: String(prd),
            trantype: String(trantype),
            prctyp: String(prctyp),
            ret: String(ret),
            remarks: String(remoteOrderId),
            ordersource: "WEB"
        });

        const payload = `jData=${jData}&jKey=${jKey}`;
        const response = await axios.post(url, payload, headers);

        if (response?.data?.stat === "Ok") {
            return {
                ...response?.data,
                remoteOrderId
            };
        } else {
            return response;
        }
    } catch (error) {
        throw error;
    }
};


const profitmartModifyOrder = async (modifyOrderObject, orderObject) => {
    try {
        console.log("orderObject___", modifyOrderObject, orderObject);

        const requiredFields = ["exch", "orderid", "tsym", "qty", "prc", "prctyp", "ret", "userID"];
        const orderFields = Object.keys(modifyOrderObject);
        const isValidated = requiredFields.every(order => orderFields.includes(order));

        if (!isValidated) {
            throw new BadRequestError("Missing required parameters: exch, orderid, tsym, qty, prc, prctyp, ret, userID");
        }

        const { exch, orderid, tsym, qty, prc, prctyp, ret, trgprc, userID, ticker_id } = modifyOrderObject;

        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "PROFITMART" },
            raw: true
        });

        if (!accessToken) {
            throw new NotFoundError("Profitmart account not found");
        }

        const jKey = accessToken?.broker_other_details?.susertoken;
        const userid = accessToken?.broker_api_credentials?.userid;
        const actid = accessToken?.broker_other_details?.actid;

        const stockDetails = await dd_ticker_list.findOne({
            where: { ticker_id },
            raw: true
        });

        if (!stockDetails) {
            throw new NotFoundError("Stock Not Found");
        }

        const encodedSym = encodeURIComponent(tsym);
        const url = PROFITMART_MODIFY_ORDER_API;
        const headers = { headers: { "Content-Type": "application/x-www-form-urlencoded" } };

        const jData = JSON.stringify({
            exch: String(exch),
            norenordno: String(orderid),
            prctyp: String(prctyp),
            prc: String(prc),
            qty: String(qty),
            tsym: String(encodedSym),
            uid: String(userid),
            actid: String(actid),
            ret: ret ? String(ret) : "DAY",
            ordersource: "WEB",
            ...(trgprc ? { trgprc: String(trgprc) } : {})
        });

        const payload = `jData=${jData}&jKey=${jKey}`;
        const response = await axios.post(url, payload, headers);

        if (response?.data?.stat === "Ok") {
            return {
                ...response.data,
                remoteOrderId: orderObject.broker_uid
            };
        } else {
            return response;
        }
    } catch (error) {
        throw error;
    }
};

const profitmartCancelOrder = async (orderid, userID) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "PROFITMART" },
            raw: true
        });

        if (!accessToken) {
            throw new NotFoundError("Profitmart account not found");
        }

        const jKey = accessToken?.broker_other_details?.susertoken;
        const userid = accessToken?.broker_api_credentials?.userid;

        const url = PROFITMART_CANCEL_ORDER_API;
        const headers = { headers: { "Content-Type": "application/x-www-form-urlencoded" } };

        const jData = JSON.stringify({
            norenordno: String(orderid),
            uid: String(userid)
        });

        const payload = `jData=${jData}&jKey=${jKey}`;
        const response = await axios.post(url, payload, headers);

        if (response?.data?.stat === "Ok") {
            return response;
        } else {
            return response;
        }
    } catch (error) {
        throw error;
    }
};

const profitmartOrderBookMethod = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "PROFITMART" },
            raw: true
        });

        const uid = accessToken?.broker_api_credentials?.userid;
        const jKey = accessToken?.broker_other_details?.susertoken;
        const url = PROFITMART_ORDER_BOOK_API;
        const headers = { "Content-Type": "application/x-www-form-urlencoded" };

        const jData = JSON.stringify({ uid });
        const payload = `jData=${jData}&jKey=${jKey}`;

        const response = await axios.post(url, payload, { headers });

        console.log("response", response?.data);

        if (response?.data?.emsg && response?.data?.emsg.includes("no data")) {
            return [];
        } else if (response?.data?.stat?.toLowerCase() === "ok") {
            return response;
        } else {
            throw new Error(`Profitmart API Error: ${response}`);
        }
    } catch (error) {
        console.error("Error Order Book:", error.response?.data || error.message);
        throw error;
    }
};

const profitmartTradeBookMethod = async (userId) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "PROFITMART" },
            raw: true
        });

        const uid = accessToken?.broker_api_credentials?.userid;
        const jKey = accessToken?.broker_other_details?.susertoken;
        const actid = accessToken?.broker_other_details?.actid;
        const url = PROFITMART_TRADE_BOOK_API;
        const headers = { "Content-Type": "application/x-www-form-urlencoded" };

        const jData = JSON.stringify({ uid, actid });
        const payload = `jData=${jData}&jKey=${jKey}`;

        const response = await axios.post(url, payload, { headers });

        console.log("response", response?.data);

        if (response?.data?.emsg && response?.data?.emsg.includes("no data")) {
            return [];
        } else if (response?.data?.stat?.toLowerCase() === "ok") {
            return response;
        } else {
            throw new Error(`Profitmart API Error: ${response}`);
        }
    } catch (error) {
        console.error("Error Trade Book:", error.response?.data || error.message);
        throw error;
    }
};

const profitmartSingleOrderHistoryMethod = async (userId, norenordno) => {
    try {
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "PROFITMART" },
            raw: true
        });

        const uid = accessToken?.broker_api_credentials?.userid;
        const jKey = accessToken?.broker_other_details?.susertoken;
        const url = PROFITMART_SINGLE_ORDER_HISTORY_API;
        const headers = { "Content-Type": "application/x-www-form-urlencoded" };

        const jData = JSON.stringify({ uid, norenordno });
        const payload = `jData=${jData}&jKey=${jKey}`;

        const response = await axios.post(url, payload, { headers });
        console.log("response", response?.data);

        if (response?.data?.emsg && response?.data?.emsg.includes("no data")) {
            return [];
        } else if (response?.data?.stat?.toLowerCase() === "ok") {
            return response;
        } else {
            throw new Error(`Profitmart API Error: ${response}`);
        }
    } catch (error) {
        console.error("Error Single Order History:", error.response?.data || error.message);
        throw error;
    }
};

const getProfitmartCustomerGetAllHoldings = async (userId) => {
    try {
        const real_trading_users = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "PROFITMART" },
            raw: true
        });

        const uid = real_trading_users?.broker_api_credentials?.userid;
        const jKeys = real_trading_users?.broker_other_details?.susertoken;
        const actid = real_trading_users?.broker_other_details?.actid;

        const url = PROFITMART_HOLDINGS_API;
        const headers = { "Content-Type": "application/x-www-form-urlencoded" };

        const jData = JSON.stringify({
            uid: uid,
            actid: actid,
            prd: "C"
        });

        const payload = `jData=${jData}&jKey=${jKeys}`;
        const response = await axios.post(url, payload, { headers });
        if (response?.status == "200") {
            return response
        } else {
            return response
        }
    } catch (error) {
        throw error;
    }
};

const profitmartLimitsMethod = async (userID) => {
    try {
        console.log("userId", userID)
        const accessToken = await dd_broker.findOne({
            where: {
                reg_id: userID,
                broker_name: "PROFITMART"
            }
        }, { raw: true })

        const jKeys = accessToken?.broker_other_details?.susertoken
        const userid = accessToken?.broker_api_credentials?.userid
        const act_id = accessToken?.broker_other_details?.actid

        const url = PROFITMART_LIMITS_API;
        const headers = { "Content-Type": "application/x-www-form-urlencoded" }

        const jData = JSON.stringify({
            uid: userid,
            actid: act_id
        })

        const payload = `jData=${jData}&jKey=${jKeys}`
        const response = await axios.post(url, payload, { headers })
        if (response?.data?.stat == "Ok") {
            return response
        } else {
            return response
        }
    } catch (error) {
        throw error
    }
}

const profitMartGetLatestPrice = async (tickerDetails) => {
    // file in stockMethods
    // getLatestStockPrice
    const price = await getLatestStockPrice(tickerDetails);
    return {
        ltp: price
    };
}

const profitmartCustomerProfileData = async (userId) => {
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
            broker: "PROFITMART"
        }

        const brokerDetails = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "PROFITMART" } });

        if (brokerDetails) {
            const customerData = brokerDetails?.broker_other_details?.customerProfileData;
            if (customerData) {
                customerProfileData.userId = customerData.uid || "";
                customerProfileData.state = ""; // Not provided by Profitmart
                customerProfileData.fullName = customerData.uname || "";
                customerProfileData.token = customerData.susertoken || "";
                customerProfileData.customerId = customerData.actid || "";
                customerProfileData.loginId = customerData.uid || "";
                customerProfileData.email = customerData.email || "";
                customerProfileData.mobileno = customerData.m_num || "";
                customerProfileData.exchanges = Array.isArray(customerData.exarr) ? customerData.exarr : [];
                customerProfileData.btplusServiceEnabled = false; // Not available
                customerProfileData.broker = customerData.brkname || "";
            }
        }

        return {
            status: 200,
            data: customerProfileData
        }

    } catch (error) {
        throw error;

    }
}


module.exports = {
    profitmartPlaceOrder,
    profitmartModifyOrder,
    profitmartCancelOrder,
    profitmartOrderBookMethod,
    profitmartTradeBookMethod,
    profitmartSingleOrderHistoryMethod,
    getProfitmartCustomerGetAllHoldings,
    profitmartLimitsMethod,
    profitMartGetLatestPrice,
    profitmartCustomerProfileData
}