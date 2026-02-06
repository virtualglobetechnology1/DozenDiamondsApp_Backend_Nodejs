const axios = require("axios");
const crypto = require("crypto");
// const { totp } = require("otplib");
const { authenticator } = require('otplib');
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");

const { dd_user_account_details } = require("../../../models/userAcount/userAccountModel");
const { dd_recent_run } = require("../../../models/recentRun/recentRunModel");
const { create_user_activity } = require("../../activity/activityMethods");
//
const {
    PROFITMART_LOGIN_API,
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
} = require('./profitmartConstants.js');
const { errorResponse } = require("../../errorhandler/responseHandler.js");




// const axios = require("axios");

// const PROFITMART_LIMITS_API ="https://profitmax.profitmart.in/NorenWClientTP/Limits";




const getProfitmartCash = async (token, clientCode) => {
    try {
        const jData = JSON.stringify({
            uid: clientCode,
            actid: clientCode
        });

        const payload = `jData=${jData}&jKey=${token}`;

        const response = await axios.post(
            "https://profitmax.profitmart.in/NorenWClientTP/Limits",
            payload,
            {
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                timeout: 10000
            }
        );

        console.log("Profitmart Limits Response:", response.data);
        return response.data;

    } catch (error) {
        console.error(
            "Profitmart Limits Error:",
            error.response?.data || error.message
        );
        return null;
    }
};



const profitmartCustomerLogin = async (req, res) => {
    console.log("\n========== PROFITMART LOGIN FLOW START ==========\n");

    try {
        const userId = req.params.id;
        const { userid, pwd, totp_secret, vc, vendor_key, imei, apkversion } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userId });
        console.log("[STEP 2] Incoming Request Body:", { userid, vc, imei });

        // Validation
        if (!userid || !pwd || !totp_secret || !vc || !vendor_key || !imei) {
            console.warn("[VALIDATION ERROR] Missing required fields.");
            return res.status(400).json({
                status: false,
                message: "Missing required fields (userid, pwd, factor2, vc, vendor_key, imei)"
            });
        }

        // Generate TOTP
        const totp = authenticator.generate(totp_secret);
        console.log("[STEP 3] Generated TOTP (factor2):", totp);

        // Generate AppKey
        const appkey = crypto
            .createHash("sha256")
            .update(`${userid}|${vendor_key}`)
            .digest("hex");

        // Hash password
        const hashedPassword = crypto
            .createHash("sha256")
            .update(pwd)
            .digest("hex");
        console.log("[STEP 4] Password Hashed.");

        // Prepare login payload
        const jData = {
            apkversion: apkversion || "1.0.0",
            uid: userid,
            pwd: hashedPassword,
            factor2: totp,
            vc,
            appkey,
            imei,
            source: "API"
        };
        const payload = "jData=" + JSON.stringify(jData);
        console.log("[STEP 5] Final Payload:", payload);

        // Send login request
        console.log("[STEP 6] Sending Login Request to PROFITMART API...");
        const response = await axios.post(PROFITMART_LOGIN_API, payload, {
            headers: { "Content-Type": "application/x-www-form-urlencoded" }
        });

        console.log("[STEP 7] Received Response:");
        console.log(JSON.stringify(response.data, null, 2));

        // Successful login flow
        if (response?.data?.stat === "Ok") {
            console.log("[STEP 8] Login Successful → Updating Database...");

            const existingBroker = await dd_broker.findOne({
                where: { reg_id: userId, broker_name: "PROFITMART" },
                raw: true
            });

            if (!existingBroker) {
                console.log("[DB INSERT] Creating new Broker entry...");
                const brokerDetail = await dd_broker.create({
                    broker_name: "PROFITMART",
                    reg_id: userId,
                    broker_api_credentials: { userid, vc, vendor_key, appkey, imei, totp_secret, pwd },
                    broker_other_details: {
                        susertoken: response.data.susertoken,
                        actid: response.data.actid,
                        customerProfileData: response.data
                    },
                    broker_warning_status: "ACTIVE",
                });

                await dd_user_configurations.update(
                    { broker_id: brokerDetail.dataValues.broker_id },
                    { where: { reg_id: userId } }
                );
            } else {
                console.log("[DB UPDATE] Updating existing Broker record...");
                await dd_broker.update(
                    {
                        broker_api_credentials: { userid, vc, vendor_key, appkey, imei, totp_secret, pwd },
                        broker_other_details: {
                            susertoken: response.data.susertoken,
                            actid: response.data.actid,
                            customerProfileData: response.data
                        },
                        broker_warning_status: "ACTIVE",
                    },
                    { where: { reg_id: userId, broker_name: "PROFITMART" } }
                );
            }

            // Fetch Profitmart cash balance
            const profitLimit = await getProfitmartCash(response.data.susertoken, response.data.actid);
            const currentCashBalance = profitLimit?.cash;

            if (currentCashBalance !== undefined) {
                const recentRun = await dd_recent_run.findOne({
                    where: { user_id: userId, trading_mode: "REAL" },
                    raw: true,
                });

                const accountExists = await dd_user_account_details.findOne({
                    where: {
                        account_user_id: userId,
                        account_trading_mode: "REAL",
                        isAccountDetailsDeleted: 0,
                    },
                    raw: true,
                });

                if (!accountExists) {
                    await dd_user_account_details.create({
                        account_user_id: userId,
                        account_funds_in_play: currentCashBalance,
                        account_cash_left: currentCashBalance,
                        account_cash_deposit: currentCashBalance,
                        account_unallocated_cash: currentCashBalance,
                        account_cash_for_new_ladders: currentCashBalance,
                        account_trading_mode: "REAL",
                        recent_run: recentRun?.recent_run_id,
                    });
                } else {
                    console.log("User account already exists.");
                }
            }

            console.log("\n========== PROFITMART LOGIN SUCCESS ==========\n");
            return res.status(200).json({
                status: true,
                message: "Profitmart Login Successful",
                data: { broker_name: "PROFITMART", susertoken: response.data.susertoken }
            });
        }

        // Login failed
        console.warn("[STEP 9] Login Failed:", response.data);
        return res.status(400).json({
            status: false,
            message: response.data.emsg || "Profitmart Login Failed",
            data: response.data
        });

    } catch (error) {
        console.error("\n========== PROFITMART LOGIN ERROR ==========");
        console.error("Error Message:", error.message);
        if (error.response) console.error("Error Response:", error.response.data);

        return res.status(500).json({
            status: false,
            message: "An error occurred during Profitmart login",
            error: error.message
        });
    }
};



const getProfitmartPlaceOrder = async (req, res) => {
    try {
        console.log("\n========== PROFITMART PLACE ORDER API CALLED ==========");

        const userID = req.params.id;
        console.log("User ID:", userID);

        const {
            exch,
            tsym,
            qty,
            prc,
            prd,
            trantype,
            prctyp,
            ret,
            // ticker_id,
        } = req.body;
        console.log("Request Body:", req.body);

        const requiredFields = [
            "exch",
            "tsym",
            "qty",
            "prc",
            "prd",
            "trantype",
            "prctyp",
            "ret",
            // "ticker_id",
        ];

        for (const field of requiredFields) {
            if (!req.body[field]) {
                console.error(`Missing required parameter: ${field}`);
                throw new BadRequestError(`Missing required parameter: ${field}`);
            }
        }

        // console.log("Fetching broker details for PROFITMART...");
        // const accessToken = await dd_broker.findOne({
        //     where: { reg_id: userID, broker_name: "PROFITMART" },
        //     raw: true,
        // });

        // if (!accessToken) {
        //     console.error("Profitmart account not found for user:", userID);
        //     throw new NotFoundError("Profitmart account not found.");
        // }

        // const jKey = accessToken?.broker_other_details?.susertoken;
        // const userid = accessToken?.broker_api_credentials?.userid;
        // const actid = accessToken?.broker_other_details?.actid;
        const jKey = "c4ad5321e30f25e1d425274aeaee9bab54a796bf79bdf778b986134fbc99c3b9"
        console.log("Profitmart Broker Credentials:", {
            userid: 10100386,
            actid: 10100386,
            jKey: "c4ad5321e30f25e1d425274aeaee9bab54a796bf79bdf778b986134fbc99c3b9"
            // jKey: jKey ? "Available" : "Missing",
        });

        // console.log("Fetching stock details for ticker_id:", ticker_id);
        // const stockDetails = await dd_ticker_list.findOne({
        //     where: { ticker_id },
        //     raw: true,
        // });

        // if (!stockDetails) {
        //     console.error("Stock not found for ticker_id:", ticker_id);
        // }

        // console.log("Stock Details Found:", stockDetails);

        const encodedSym = encodeURIComponent(tsym);
        console.log("Formatted (Encoded) Symbol:", encodedSym);

        const remoteOrderId = crypto.randomUUID();
        console.log("Generated Remote Order ID:", remoteOrderId);

        const jData = JSON.stringify({
            uid: String(10100386),
            // uid: String(userid),
            actid: String(10100386),
            // actid: String(actid),
            exch: String(exch),
            tsym: String(encodedSym),
            qty: String(qty),
            prc: String(prc),
            prd: String(prd),
            trantype: String(trantype),
            prctyp: String(prctyp),
            ret: String(ret),
            remarks: String(remoteOrderId),
            ordersource: "WEB",
        });

        const payload = `jData=${jData}&jKey=${jKey}`;

        console.log(" Request Payload to Profitmart:", payload);
        console.log(" Profitmart API URL:", PROFITMART_PLACE_ORDER_API);

        const response = await axios.post(PROFITMART_PLACE_ORDER_API, payload, {
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
            },
        });

        console.log(" Profitmart API Raw Response:", response.data);

        if (response?.data?.stat === "Ok") {
            console.log("Profitmart Order Placed Successfully");
            return res.status(200).send({
                success: true,
                data: {
                    ...response.data,
                    remoteOrderId,
                },
            });
        } else {
            console.error("Profitmart Order Failed:", response.data);
            return res.status(400).send({
                success: false,
                data: response?.data,
            });
        }
    } catch (error) {
        console.error(" Error in getProfitmartPlaceOrder:", error);
        return errorResponse(res, error, req.url);
    }
};

const getProfitmartModifyOrder = async (req, res) => {
    try {
        console.log("\n========== PROFITMART MODIFY ORDER API CALLED ==========");

        const userID = req.params.id;
        const {
            orderid,  // norenordno
            qty,
            prc,
            tsym,
            exch,
            prctyp,
            ret,
            trgprc,
        } = req.body;

        console.log("Request Body:", req.body);

        if (!orderid || !qty || !prc || !tsym || !exch || !prctyp) {
            throw new BadRequestError("Missing one or more required fields (orderid, qty, prc, tsym, exch, prctyp)");
        }

        console.log("Fetching broker details for PROFITMART...");
        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "PROFITMART" },
            raw: true,
        });

        if (!accessToken) {
            console.error("Profitmart account not found for user:", userID);
            throw new NotFoundError("Profitmart account not found.");
        }

        const jKey = accessToken?.broker_other_details?.susertoken;
        const userid = accessToken?.broker_api_credentials?.userid;

        if (!jKey || !userid) {
            throw new BadRequestError("Missing Profitmart credentials or session token");
        }

        console.log("Profitmart Credentials Found:", { userid, jKey: jKey ? "Available" : "Missing" });

        const encodedSym = encodeURIComponent(tsym);

        const jData = JSON.stringify({
            exch: String(exch),
            norenordno: String(orderid),
            prctyp: String(prctyp),
            prc: String(prc),
            qty: String(qty),
            tsym: String(encodedSym),
            uid: String(userid),
            ret: ret ? String(ret) : "DAY",
            ordersource: "WEB",
            ...(trgprc ? { trgprc: String(trgprc) } : {}),
        });

        const payload = `jData=${jData}&jKey=${jKey}`;
        console.log(" Request Payload to Profitmart:", payload);
        console.log(" Profitmart Modify Order URL:", PROFITMART_MODIFY_ORDER_API);

        const response = await axios.post(PROFITMART_MODIFY_ORDER_API, payload, {
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
            },
        });

        console.log(" Profitmart Modify Order Response:", response.data);

        if (response?.data?.stat === "Ok") {
            console.log("Profitmart Order Modified Successfully");
            return res.status(200).send({
                success: true,
                message: "Order modified successfully",
                data: response.data,
            });
        } else {
            console.error("Profitmart Modify Order Failed:", response.data);
            return res.status(400).send({
                success: false,
                message: "Profitmart modify order failed",
                data: response?.data,
            });
        }
    } catch (error) {
        console.error("Error in getProfitmartModifyOrder:", error);
        return errorResponse(res, error, req.url);
    }
};


const getProfitmartCancelOrder = async (req, res) => {
    try {
        console.log("Profitmart Cancel Order API Called");

        const { orderid } = req.body;
        const userID = req.params.id;

        if (!orderid) {
            throw new BadRequestError("Missing required parameter: orderid");
        }

        // const accessToken = await dd_broker.findOne({
        //     where: { reg_id: userID, broker_name: "PROFITMART" },
        //     raw: true,
        // });

        // if (!accessToken) {
        //     throw new BadRequestError("Profitmart account not found for this user");
        // }

        const jKey = "c4ad5321e30f25e1d425274aeaee9bab54a796bf79bdf778b986134fbc99c3b9"
        const userid = 10100386
        // const jKeys = accessToken?.broker_other_details?.susertoken;
        // const userid = accessToken?.broker_api_credentials?.userid;

        const jData = JSON.stringify({
            norenordno: String(orderid),
            uid: String(userid),
        });

        const payload = `jData=${jData}&jKey=${jKey}`;

        const response = await axios.post(
            PROFITMART_CANCEL_ORDER_API,
            payload,
            { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
        );

        console.log("Profitmart Cancel Order Response:", response.data);

        if (response?.data?.stat === "Ok") {
            return res.status(200).send({
                success: true,
                message: "Order cancelled successfully",
                data: response.data,
            });
        } else {
            return errorResponse(res, 400, "Profitmart cancel order failed", response.data);
        }
    } catch (error) {
        console.error("Error in getProfitmartCancelOrder:", error);
        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const getProfitmartOrderBook = async (req, res) => {
    try {
        const userId = req.params.id;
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

        if (response?.data?.stat?.toLowerCase() === "ok") {
            return res.status(200).send({
                success: true,
                message: "Order Book fetched successfully",
                data: response.data,
            });
        } else if (response?.data?.emsg && response.data.emsg.includes("no data")) {
            return res.status(200).send({
                success: true,
                message: "No Orders Found",
                data: [],
            });
        } else {
            return res.status(400).send({
                success: false,
                message: "Profitmart Order Book fetch failed",
                data: response?.data,
            });
        }
    } catch (error) {
        return errorResponse(res, error, req.url);
    }
};

const getProfitmartTradeBook = async (req, res) => {
    try {
        console.log("PROFITMART TRADE BOOK API CALLED");

        const userID = req.params.id;

        // const accessToken = await dd_broker.findOne({
        //     where: { reg_id: userID, broker_name: "PROFITMART" },
        //     raw: true,
        // });

        // if (!accessToken) {
        //     throw new NotFoundError("Profitmart account not found.");
        // }

        // const jKey = accessToken?.broker_other_details?.susertoken;
        // const userid = accessToken?.broker_api_credentials?.userid;
        // const actid = accessToken?.broker_other_details?.actid;

        // if (!jKey || !userid || !actid) {
        //     throw new BadRequestError("Missing Profitmart credentials or session token");
        // }

        const jKey = "c4ad5321e30f25e1d425274aeaee9bab54a796bf79bdf778b986134fbc99c3b9"
        const jData = JSON.stringify({
            uid: String(10100386),
            actid: String(10100386),
            // uid: String(userid),
            // actid: String(actid),
        });

        const payload = `jData=${jData}&jKey=${jKey}`;

        const response = await axios.post(PROFITMART_TRADE_BOOK_API, payload, {
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });

        console.log("Response is:", response.data.emsg);


        if (response?.data?.stat?.toLowerCase() === "ok") {
            return res.status(200).send({
                success: true,
                message: "Trade Book fetched successfully",
                data: response.data,
            });
        } else if (response?.data?.emsg && response.data.emsg.includes("no data")) {
            return res.status(200).send({
                success: true,
                message: "No Trades Found",
                data: [],
            });
        } else {
            return res.status(400).send({
                success: false,
                message: "Profitmart Trade Book fetch failed",
                data: response?.data,
            });
        }
    } catch (error) {
        return errorResponse(res, error, req.url);
    }
};

const getProfitmartSingleOrderHistory = async (req, res) => {
    try {
        console.log("PROFITMART SINGLE ORDER HISTORY API CALLED");

        const userID = req.params.id;
        const { norenordno } = req.body;


        // const accessToken = await dd_broker.findOne({
        //     where: { reg_id: userID, broker_name: "PROFITMART" },
        //     raw: true,
        // });

        // if (!accessToken) {
        //     throw new NotFoundError("Profitmart account not found.");
        // }

        // const jKey = accessToken?.broker_other_details?.susertoken;
        // const userid = accessToken?.broker_api_credentials?.userid;
        const jKey = "c4ad5321e30f25e1d425274aeaee9bab54a796bf79bdf778b986134fbc99c3b9"
        const userid = "10100386"

        if (!jKey || !userid || !norenordno) {
            throw new BadRequestError("Missing Profitmart credentials or order number");
        }

        const jData = JSON.stringify({
            uid: String(userid),
            norenordno: String(norenordno),
        });

        const payload = `jData=${jData}&jKey=${jKey}`;

        const response = await axios.post(PROFITMART_SINGLE_ORDER_HISTORY_API, payload, {
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });

        if (response?.data?.stat?.toLowerCase() === "ok") {
            return res.status(200).send({
                success: true,
                message: "Single Order History fetched successfully",
                data: response.data,
            });
        } else if (response?.data?.emsg && response.data.emsg.includes("no data")) {
            return res.status(200).send({
                success: true,
                message: "No Order History Found",
                data: [],
            });
        } else {
            return res.status(400).send({
                success: false,
                message: "Profitmart Single Order History fetch failed",
                data: response?.data,
            });
        }
    } catch (error) {
        return errorResponse(res, error, req.url);
    }
};

const getProfitmartHoldings = async (req, res) => {
    try {
        console.log("PROFITMART HOLDINGS API CALLED");

        const userID = req.params.id;
        const { prd } = req.body;

        // const accessToken = await dd_broker.findOne({
        //     where: { reg_id: userID, broker_name: "PROFITMART" },
        //     raw: true,
        // });

        // if (!accessToken) {
        //     throw new NotFoundError("Profitmart account not found.");
        // }

        // const jKey = accessToken?.broker_other_details?.susertoken;
        // const userid = accessToken?.broker_api_credentials?.userid;
        // const actid = accessToken?.broker_api_credentials?.actid;

        const jKey = "c4ad5321e30f25e1d425274aeaee9bab54a796bf79bdf778b986134fbc99c3b9"
        const userid = "10100386"
        const actid = "10100386"


        if (!jKey || !userid || !actid || !prd) {
            throw new BadRequestError("Missing Profitmart credentials or required fields");
        }

        const jData = JSON.stringify({
            uid: String(userid),
            actid: String(actid),
            prd: String(prd),
        });

        const payload = `jData=${jData}&jKey=${jKey}`;

        const response = await axios.post(PROFITMART_HOLDINGS_API, payload, {
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });


        if (response?.data?.stat?.toLowerCase() === "ok") {
            return res.status(200).send({
                success: true,
                message: "Holdings fetched successfully",
                data: response.data,
            });
        } else if (response?.data?.emsg && response.data.emsg.includes("no data")) {
            return res.status(200).send({
                success: true,
                message: "No Holdings Found",
                data: [],
            });
        } else {
            return res.status(400).send({
                success: false,
                message: "Profitmart Holdings fetch failed",
                data: response?.data,
            });
        }
    } catch (error) {
        return errorResponse(res, error, req.url);
    }
};

const getProfitmartLimits = async (req, res) => {
    try {
        console.log("PROFITMART LIMITS API CALLED");

        const userID = req.params.id;
        const { prd, s_prdt_ali, seg, exch } = req.body;

        // const accessToken = await dd_broker.findOne({
        //     where: { reg_id: userID, broker_name: "PROFITMART" },
        //     raw: true,
        // });

        // if (!accessToken) {
        //     throw new NotFoundError("Profitmart account not found.");
        // }

        // const jKey = accessToken?.broker_other_details?.susertoken;
        // const userid = accessToken?.broker_api_credentials?.userid;
        // const actid = accessToken?.broker_api_credentials?.actid;

        // if (!jKey || !userid || !actid) {
        //     throw new BadRequestError("Missing Profitmart credentials or required fields");
        // }

        const jData = JSON.stringify({
            uid: String(10100386),
            actid: String(10100386),
            uid: String(userid),
            actid: String(actid),
            ...(prd ? { prd: String(prd) } : {}),
            ...(s_prdt_ali ? { s_prdt_ali: String(s_prdt_ali) } : {}),
            ...(seg ? { seg: String(seg) } : {}),
            ...(exch ? { exch: String(exch) } : {}),
        });

        const jKey = "d9d9cc0a1021dfdd74c86d7c39bf57a05736be708c9d2b343cbb66a2b354ef85e"
        // const payload = `jData=${jData}&jKey=${jKey}`;
        const payload = `jData=${jData}&jKey=${jKey}`;

        console.log("payload Data:", payload);

        const response = await axios.post(PROFITMART_LIMITS_API, payload, {
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });
        // const response = await axios.post("https://profitmax.profitmart.in/NorenWClientTP/Limits", payload, {
        //     headers: { "Content-Type": "application/x-www-form-urlencoded" },
        // });

        if (response?.data?.stat?.toLowerCase() === "ok") {
            return res.status(200).send({
                success: true,
                message: "Limits fetched successfully",
                data: response.data,
            });
        } else if (response?.data?.emsg && response.data.emsg.includes("no data")) {
            return res.status(200).send({
                success: true,
                message: "No Limits Found",
                data: [],
            });
        } else {
            return res.status(400).send({
                success: false,
                message: "Profitmart Limits fetch failed",
                data: response?.data,
            });
        }
    } catch (error) {
        console.log("Error", error);

        return errorResponse(res, error, req.url);
    }
};


const getProfitmartBrokerageCalculator = async (req, res) => {
    try {
        console.log("ProfitMart Brokerage Calculator API Called");

        const userID = req.params.id;
        const { exch, tsym, qty, prc, prd, trantype } = req.body;

        if (!exch || !tsym || !qty || !prc || !prd || !trantype) {
            throw new BadRequestError("Missing required parameters: exch, tsym, qty, prc, prd, or trantype");
        }

        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "PROFITMART" },
            raw: true,
        });

        if (!accessToken) {
            throw new BadRequestError("ProfitMart account not found for this user");
        }

        const jKey = accessToken?.broker_other_details?.susertoken;
        const uid = accessToken?.broker_api_credentials?.userid;
        const actid = accessToken?.broker_other_details?.actid;

        const url = PROFITMART_CUSTOMER_BROKERAGE_API;

        const jData = JSON.stringify({
            uid,
            actid,
            exch,
            tsym,
            qty,
            prc,
            prd,
            trantype,
        });

        const payload = `jData=${jData}&jKey=${jKey}`;

        console.log("Sending payload to ProfitMart:", payload);

        const response = await axios.post(url, payload, { headers: PROFITMART_HEADER });

        if (response?.data?.stat === "Ok") {
            console.log("ProfitMart Brokerage Calculated Successfully:", response.data);
            return successResponse(res, 200, "ProfitMart brokerage fetched successfully", response.data);
        } else {
            console.warn("ProfitMart Brokerage Fetch Failed:", response.data);
            return errorResponse(res, 400, "ProfitMart brokerage fetch failed", response.data);
        }

    } catch (error) {
        console.error("Error in getProfitmartBrokerageCalculator:", error);
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred while calculating brokerage for ProfitMart.",
            suggestion: "Please try again later or contact support if the issue persists.",
        });
    }
};

const getProfitmartPositionBook = async (req, res) => {
    try {
        console.log("ProfitMart Position Book API Called");

        const userID = req.params.id;

        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "PROFITMART" },
            raw: true,
        });

        if (!accessToken) {
            throw new BadRequestError("ProfitMart account not found for this user");
        }

        const jKey = accessToken?.broker_other_details?.susertoken;
        const uid = accessToken?.broker_api_credentials?.userid;
        const actid = accessToken?.broker_other_details?.actid;

        const url = PROFITMART_CUSTOMER_POSITION_BOOK_API;

        const jData = JSON.stringify({
            uid,
            actid,
        });

        const payload = `jData=${jData}&jKey=${jKey}`;

        console.log("Sending payload to ProfitMart:", payload);

        const response = await axios.post(url, payload, { headers: PROFITMART_HEADER });

        if (Array.isArray(response?.data) && response?.data[0]?.stat === "Ok") {
            console.log("ProfitMart Position Book Retrieved Successfully:", response.data);
            return successResponse(res, 200, "ProfitMart position book fetched successfully", response.data);
        } else if (response?.data?.stat === "Not_Ok") {
            console.warn("ProfitMart Position Book Fetch Failed:", response.data);
            return errorResponse(res, 400, "ProfitMart position book fetch failed", response.data);
        } else {
            console.warn("Unexpected ProfitMart Response:", response.data);
            return errorResponse(res, 400, "Unexpected response from ProfitMart", response.data);
        }

    } catch (error) {
        console.error("Error in getProfitmartPositionBook:", error);
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred while fetching position book for ProfitMart.",
            suggestion: "Please try again later or contact support if the issue persists.",
        });
    }
};

const getProfitmartUserDetails = async (req, res) => {
    try {
        console.log("ProfitMart User Details API Called");

        const userID = req.params.id;

        const accessToken = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "PROFITMART" },
            raw: true,
        });

        if (!accessToken) {
            throw new BadRequestError("ProfitMart account not found for this user");
        }

        const jKey = accessToken?.broker_other_details?.susertoken;
        const uid = accessToken?.broker_api_credentials?.userid;

        const url = PROFITMART_CUSTOMER_USER_DETAILS_API;

        const jData = JSON.stringify({ uid });

        const payload = `jData=${jData}&jKey=${jKey}`;

        console.log("Sending payload to ProfitMart:", payload);

        const response = await axios.post(url, payload, { headers: PROFITMART_HEADER });

        if (response?.data?.stat === "Ok") {
            console.log("ProfitMart User Details Retrieved Successfully:", response.data);
            return successResponse(res, 200, "ProfitMart user details fetched successfully", response.data);
        } else if (response?.data?.stat === "Not_Ok") {
            console.warn("ProfitMart User Details Fetch Failed:", response.data);
            return errorResponse(res, 400, "ProfitMart user details fetch failed", response.data);
        } else {
            console.warn("Unexpected ProfitMart Response:", response.data);
            return errorResponse(res, 400, "Unexpected response from ProfitMart", response.data);
        }

    } catch (error) {
        console.error("Error in getProfitmartUserDetails:", error);
        return errorResponse(res, 500, "Internal Server Error", {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred while fetching user details for ProfitMart.",
            suggestion: "Please try again later or contact support if the issue persists.",
        });
    }
};


const checkProfitmartLoginForUsers = async () => {
    const BASE_URL = "https://profitmax.profitmart.in/NorenWClientTP";
    const PROFITMART_LOGIN_API = `${BASE_URL}/QuickAuth`;

    try {
        const allBroker = await dd_broker.findAll({
            where: { broker_name: "PROFITMART" },
            raw: true
        });

        for (const broker of allBroker) {
            const userId = broker.reg_id;
            const creds = broker.broker_api_credentials;

            if (!creds) {
                console.log("Missing Profitmart creds:", userId);
                continue;
            }

            const {
                userid,
                vc,
                vendor_key,
                imei,
                totp_secret,
                pwd
            } = creds;

            if (!userid || !vc || !vendor_key || !imei || !totp_secret || !pwd) {
                console.log("Incomplete Profitmart creds for user:", userId);
                continue;
            }

            let count = 0;

            while (count < 3) {
                try {
                    const totp = authenticator.generate(totp_secret);

                    const appkey = crypto
                        .createHash("sha256")
                        .update(`${userid}|${vendor_key}`)
                        .digest("hex");

                    const hashedPassword = crypto
                        .createHash("sha256")
                        .update(pwd)
                        .digest("hex");

                    const jData = {
                        apkversion: "1.0.0",
                        uid: userid,
                        pwd: hashedPassword,
                        factor2: totp,
                        vc,
                        appkey,
                        imei,
                        source: "API"
                    };

                    const payload = "jData=" + JSON.stringify(jData);

                    const response = await axios.post(PROFITMART_LOGIN_API, payload, {
                        headers: { "Content-Type": "application/x-www-form-urlencoded" }
                    });

                    if (response?.data?.stat !== "Ok") {
                        throw new Error(response?.data?.emsg || "Profitmart login failed");
                    }

                    await dd_broker.update(
                        {
                            broker_other_details: {
                                ...broker.broker_other_details,
                                susertoken: response.data.susertoken,
                                actid: response.data.actid
                            },
                            broker_warning_status: "ACTIVE"
                        },
                        {
                            where: {
                                reg_id: userId,
                                broker_name: "PROFITMART"
                            }
                        }
                    );
                    const { profitmartWebsocketOrderStatus } = require("../../websocket/profitMartWebsocket/brokerWebSocketController.js");
                    await profitmartWebsocketOrderStatus(userId);
                    await create_user_activity(
                        `Profitmart auto-login successful for user: ${userId}`,
                        userId,
                        {},
                        "Login",
                        1,
                        null,
                        "res"
                    );

                    console.log("Profitmart auto-login success:", userId);
                    break;

                } catch (err) {
                    console.log(
                        `Profitmart login failed (${count + 1}) for user ${userId}:`,
                        err.message
                    );
                    await create_user_activity(
                        `Error occured in autologin profitmart: ${userId}`,
                        userId,
                        null,
                        { error: err.message },
                        "Logging Bugs",
                        4,
                        null
                    );

                    if (count === 2) {
                        console.log("Final Profitmart failure for user:", userId);
                    }

                    count++;
                }
            }
        }
    } catch (err) {
        console.log("Outer Profitmart auto-login error:", err.message);
    }
};

module.exports = {
    profitmartCustomerLogin,
    getProfitmartPlaceOrder,
    getProfitmartModifyOrder,
    getProfitmartCancelOrder,
    getProfitmartOrderBook,
    getProfitmartTradeBook,
    getProfitmartSingleOrderHistory,
    getProfitmartHoldings,
    getProfitmartLimits,
    getProfitmartBrokerageCalculator,
    getProfitmartPositionBook,
    getProfitmartUserDetails,
    checkProfitmartLoginForUsers

};

