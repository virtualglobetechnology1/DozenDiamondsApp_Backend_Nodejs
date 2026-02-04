const axios = require("axios");
const crypto = require("crypto");
const { authenticator } = require('otplib');
const uid = require("rand-token").uid;
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");

const { dd_user_account_details } = require("../../../models/userAcount/userAccountModel");
const { dd_recent_run } = require("../../../models/recentRun/recentRunModel");
const { create_user_activity } = require("../../activity/activityMethods");

const {
    MO_LOGIN_API,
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


const {
    successResponse,
    errorResponse,
    BadRequestError,
    InternalServerError,
    NotFoundError,
} = require("../../errorhandler/responseHandler");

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

const motilalOswalCustomerLogin = async (req, res) => {
    console.log("\n========== MOTILAL LOGIN FLOW START ==========\n");

    try {
        const userId = req.params.id;
        const { userid, password, apiKey, totp_secret, twoFA } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userId });
        console.log("[STEP 2] Incoming Request Body:", { userid, apiKey, twoFA });

        if (!userid || !password || !apiKey || !twoFA || !totp_secret) {
            console.warn("[VALIDATION ERROR] Missing required parameters.");
            return res.status(400).json({
                status: false,
                message: "Missing required fields (userid, password, apiKey, 2FA)"
            });
        }

        const totp = authenticator.generate(totp_secret);
        console.log("[STEP 3] Generated TOTP (factor2):", totp);

        const hashPass = crypto
            .createHash("sha256")
            .update(password + apiKey)
            .digest("hex");

        console.log("[STEP 3] SHA256 Hash Generated");

        const payload = {
            userid,
            password: hashPass,
            "2FA": twoFA,
            totp: totp
        };

        console.log("[STEP 5] Sending request to Motilal API");
        headers.ApiKey = apiKey;
        headers.vendorinfo = userid;
        console.log("headers",headers);
        
        const response = await axios.post(MO_LOGIN_API, payload, { headers });

        console.log("[STEP 7] Login Successful, Saving to DB", response.data.AuthToken);
        console.log("[STEP 7] Login Successful, Saving to DB__", response.data);

        const AuthToken = response.data.AuthToken;

        const existingBroker = await dd_broker.findOne({
            where: {
                reg_id: userId,
                broker_name: "MOTILAL"
            },
            raw: true
        });

        console.log("existingBroker", existingBroker);


        if (!existingBroker) {
            console.log("[DB INSERT] Creating new broker record");

            const broker = await dd_broker.create({
                broker_name: "MOTILAL",
                reg_id: Number(userId),
                broker_api_credentials: { userid, password, apiKey, twoFA, totp, totp_secret },
                broker_other_details: { AuthToken },
                broker_warning_status: "ACTIVE",

            });

            await dd_user_configurations.update(
                { broker_id: broker.dataValues.broker_id },
                { where: { reg_id: userId } }
            );

        } else {
            console.log("[DB UPDATE] Updating existing broker record");
            await dd_broker.update(
                {
                    broker_api_credentials: { userid, password, apiKey, twoFA, totp, totp_secret },
                    broker_other_details: { AuthToken },
                    broker_warning_status: "ACTIVE",
                },
                {
                    where: {
                        reg_id: userId,
                        broker_name: "MOTILAL"
                    }
                }
            );
        }

        // console.log("[STEP 8] DB Saved Successfully");
        console.log("\n========== MOTILAL LOGIN SUCCESS ==========\n");

        /* ===============================
                   STEP 5 → FETCH FUNDS
        =============================== */

        const user = { userId: userId };
        const TradingService = require("../../../broker/tradingService");
        const traTradingService = await TradingService.create(user);
        const fundsResponse = await traTradingService.getFundsAndMargin();

        const currentCashBalance = fundsResponse?.availablecash;
        console.log("Motilal Available Margin:", currentCashBalance);

        /* ===============================
           STEP 6 → ALLOCATE CASH
        =============================== */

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
                const { motilalWebsocketOrderStatus } = require("../../websocket/motilalOswalWebsocket/brokerWebSocketController");
                await motilalWebsocketOrderStatus(userId);
            }
        }


        return res.status(200).json({
            status: true,
            message: "Motilal Login Successful",
            data: {
                broker_name: "MOTILAL",
                AuthToken
            }
        });

    } catch (error) {
        console.error("\n========== MOTILAL LOGIN ERROR ==========");
        console.error("Error:", error.message);

        if (error.response) {
            console.error("API Error:", error.response.data);
        }

        return res.status(500).json({
            status: false,
            message: "An error occurred during Motilal login",
            error: error.message
        });
    }
};


// const motilalCustomerLogin = async (req, res) => {
//     console.log("\n========== MOTILAL LOGIN FLOW START ==========\n");

//     try {
//         // const userId = convertToUnits(req.params.id);
//         const userId = req.params.id;
//         const { userid, password, apiKey, twoFA, totp } = req.body;


//         console.log("[STEP 1] Incoming Request Params:", { userId });
//         console.log("[STEP 2] Incoming Request Body:", { userid, apiKey, twoFA });


//         if (!userid || !password || !apiKey || !twoFA) {
//             console.warn("[VALIDATION ERROR] Missing required parameters.");
//             return res.status(400).json({
//                 status: false,
//                 message: "Missing required fields (userid, password, apiKey, 2FA)"
//             });
//         }

//         const hashPass = crypto
//             .createHash("sha256")
//             .update(password + apiKey)
//             .digest("hex");

//         console.log("[STEP 3] SHA256 Hash Generated (password + apiKey):", hashPass);

//         const payload = {
//             userid,
//             password: hashPass,
//             "2FA": twoFA,
//         };


//         if (totp) {
//             payload.totp = totp;
//             console.log("[STEP 4.1] TOTP Login - Added 6 digit Authenticator Code:", totp);
//         } else {
//             console.log("[STEP 4.1] OTP Login - No TOTP Provided.");
//         }

//         console.log("[STEP 5] Final Payload to Motilal:", payload);

//         console.log("[STEP 6] Sending POST Request to Motilal API:", MO_LOGIN_API);

//         const response = await axios.post(MO_LOGIN_API, payload, {
//             headers
//         });

//         console.log("[STEP 7] Received Response from Motilal:");
//         console.log(JSON.stringify(response.data, null, 2));

//         res.status(200).json({
//             status: true,
//             message: "Motilal login successful",
//             data: response.data
//         })


//         console.log("hi  jhjj");

//         if (response?.data?.status === "SUCCESS") {
//             console.log("[STEP 8] Login Successful, Updating Database...");

//             const AuthToken = response.data.AuthToken;

//             const existingBroker = await dd_broker.findOne({
//                 where: { reg_id: userId, broker_name: "MOTILAL" },
//                 raw: true
//             });

//             if (!existingBroker) {
//                 console.log("[DB INSERT] Creating new broker entry...");

//                 const brokerDetail = await dd_broker.create({
//                     broker_name: "MOTILAL",
//                     reg_id: Number(userId),
//                     broker_api_credentials: { userid, apiKey, twoFA, totp },
//                     broker_other_details: { AuthToken }
//                 });

//                 // console.log("[DB UPDATE] Updating user configuration with new broker_id...");
//                 // await dd_user_configurations.update(
//                 //     { broker_id: brokerDetail.dataValues.broker_id },
//                 //     { where: { reg_id: userId } }
//                 // );
//             } else {
//                 console.log("[DB UPDATE] Updating existing broker record...");
//                 await dd_broker.update(
//                     {
//                         broker_api_credentials: { userid, apiKey, twoFA, totp },
//                         broker_other_details: { AuthToken }
//                     },
//                     { where: { reg_id: userId, broker_name: "MOTILAL" } }
//                 );
//             }

//             console.log("[STEP 9] Database updated successfully.");
//             console.log("\n========== MOTILAL LOGIN SUCCESS ==========\n");

//             return res.status(200).json({
//                 status: true,
//                 message: "Motilal Login Successful",
//                 data: { broker_name: "MOTILAL" }
//             });
//         }

//         console.warn("[STEP 10] Motilal Login Failed:", response.data);
//         return res.status(400).json({
//             status: false,
//             message: response.data.message || "Motilal Login Failed",
//             data: response.data
//         });

//     } catch (error) {
//         console.error("\n========== MOTILAL LOGIN ERROR ==========");
//         console.error("Error Message:", error.message);

//         if (error.response) {
//             console.error("API Error Response:", error.response.data);
//         }

//         if (error.code === "ECONNABORTED") {
//             console.error("Request Timeout: Motilal API might be down or slow.");
//         }

//         console.error("=========================================\n");

//         return res.status(500).json({
//             status: false,
//             message: "An error occurred during Motilal login",
//             error: error.message
//         });
//     }
// };


const motilalOswalCustomerGetProfile = async (req, res) => {

    console.log("\n========== MOTILAL GET PROFILE API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const { clientcode } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);


        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

        const payload = {};

        if (clientcode) {
            payload.clientcode = clientcode;
        }

        console.log("[STEP 5] Final Payload Sending to Get Profile API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_GET_PROFILE_API);


        const response = await axios.post(MO_GET_PROFILE_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken
            }
        });

        console.log("[STEP 7] Motilal Get Profile Response:");
        console.log(JSON.stringify(response.data, null, 2));


        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Profile Data Fetched Successfully.");
            return res.status(200).send({
                success: true,
                message: "Profile Data Fetched Successfully",
                data: response.data
            });
        }

        console.warn("[STEP 9] Fetch Profile Failed.");
        return errorResponse(
            res,
            400,
            response.data.message || "Failed to fetch profile data",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL GET PROFILE ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }
        console.error("==================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};


const motilalPlaceOrder = async (req, res) => {
    console.log("\n========== MOTILAL PLACE ORDER API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const {
            clientcode,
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
            participantcode

        } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        if (!exchange || !symboltoken || !buyorsell || !producttype || !orderduration || price === undefined
            || !quantityinlot || !amoorder) {
            console.warn("[VALIDATION ERROR] Missing required fields.");
            throw new BadRequestError("Missing required fields for placing order");
        }

        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("Motilal AuthToken not found. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

        const payload = {
            clientcode: clientcode || "",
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
            tag: tag || "",
            participantcode: participantcode || ""
        };

        console.log("[STEP 5] Final Payload Sending to Motilal API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST request to:", MO_PLACE_ORDER_API);

        const response = await axios.post(MO_PLACE_ORDER_API, payload, {
            headers: {
                ...headers,
                // Authorization: "e694fe4601e742bcb31a565867c98876_M"
                Authorization: AuthToken

            }
        });

        console.log("[STEP 7] Motilal Place Order Response:");
        console.log(JSON.stringify(response.data, null, 2));

        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Order Placed Successfully.");
            return res.status(200).send({
                success: true,
                message: "Order placed successfully",
                data: response.data
            });
        } else {
            console.warn("[STEP 9] Motilal Order Failed");
            return errorResponse(res, 400, response.data.message || "Order failed", response.data);
        }

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL PLACE ORDER ==========");
        console.error("Error:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }

        console.error("==================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
        // return errorResponse(res, error, "MOTILAL_PLACE_ORDER");
    }
};

const motilalModifyOrder = async (req, res) => {
    console.log("\n========== MOTILAL MODIFY ORDER API CALLED ==========\n");

    try {
        const userID = req.params.id;

        const {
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
            qtytradedtoday

        } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);


        if (!uniqueorderid || !newordertype || !neworderduration || !newprice || !newquantityinlot || !lastmodifiedtime || qtytradedtoday === undefined) {
            console.warn("[VALIDATION ERROR] Missing required parameters.");
            throw new BadRequestError("Missing required fields for modify order");
        }

        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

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

        console.log("[STEP 5] Final Payload Sending to Motilal API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_MODIFY_ORDER_API);

        const response = await axios.post(MO_MODIFY_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken

            }
        });

        console.log("[STEP 7] Motilal Modify Order Response:");
        console.log(JSON.stringify(response.data, null, 2));

        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Order Modified Successfully.");
            return res.status(200).send({
                success: true,
                message: "Order Modified Successfully",
                data: response.data
            });
        }

        console.warn("[STEP 9] Modify Order Failed");
        return errorResponse(res, 400, response.data.message || "Modify Order Failed", response.data);

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL MODIFY ORDER ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }
        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const motilalCancelOrder = async (req, res) => {

    console.log("\n========== MOTILAL CANCEL ORDER API CALLED ==========\n");

    try {
        const userID = req.params.id;

        const { clientcode, uniqueorderid } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        if (!uniqueorderid) {
            console.warn("[VALIDATION ERROR] uniqueorderid missing.");
            throw new BadRequestError("uniqueorderid is required");
        }

        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);


        const payload = {
            clientcode: clientcode || "",
            uniqueorderid
        };

        console.log("[STEP 5] Final Payload Sending to Motilal Cancel Order API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_CANCEL_ORDER_API);


        const response = await axios.post(MO_CANCEL_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken

            }
        });

        console.log("[STEP 7] Motilal Cancel Order Response:");
        console.log(JSON.stringify(response.data));
        // console.log(JSON.stringify(response.data, null, 2));


        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Order Cancelled Successfully.");
            return res.status(200).send({
                success: true,
                message: "Order Cancelled Successfully",
                data: response.data
            });
        }


        console.warn("[STEP 9] Cancel Order Failed.");
        return errorResponse(
            res,
            400,
            response.data.message || "Cancel Order Failed",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL CANCEL ORDER ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }
        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const motilalOrderBook = async (req, res) => {

    console.log("\n========== MOTILAL ORDER BOOK API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const { clientcode } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);


        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

        const payload = {
            clientcode: clientcode || ""
        };

        console.log("[STEP 5] Final Payload Sending to OrderBook API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_ORDER_BOOK_API);

        const response = await axios.post(MO_ORDER_BOOK_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken

            }
        });

        console.log("[STEP 7] Motilal OrderBook Response:");
        console.log(JSON.stringify(response.data, null, 2));

        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Order Book Fetched Successfully.");
            return res.status(200).send({
                success: true,
                message: "Order Book Fetched Successfully",
                data: response.data
            });
        }

        console.warn("[STEP 9] Order Book Fetch Failed.");
        return errorResponse(
            res,
            400,
            response.data.message || "Failed to fetch Order Book",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL ORDER BOOK ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }
        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const motilalTradeBook = async (req, res) => {

    console.log("\n========== MOTILAL TRADE BOOK API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const { clientcode } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

        const payload = {
            clientcode: clientcode || ""   // required only for dealer
        };

        console.log("[STEP 5] Final Payload Sending to TradeBook API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_TRADE_BOOK_API);

        const response = await axios.post(MO_TRADE_BOOK_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken

            }
        });

        console.log("[STEP 7] Motilal Trade Book Response:");
        console.log(JSON.stringify(response.data, null, 2));


        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Trade Book Fetched Successfully.");
            return res.status(200).send({
                success: true,
                message: "Trade Book Fetched Successfully",
                data: response.data
            });
        }

        console.warn("[STEP 9] Fetch Trade Book Failed.");
        return errorResponse(
            res,
            400,
            response.data.message || "Failed to fetch Trade Book",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL TRADE BOOK ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }
        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const motilalOrderDetail = async (req, res) => {

    console.log("\n========== MOTILAL ORDER DETAIL API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const { clientcode, uniqueorderid } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        if (!uniqueorderid) {
            console.warn("[VALIDATION ERROR] uniqueorderid missing.");
            throw new BadRequestError("uniqueorderid is required");
        }


        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

        const payload = {
            clientcode: clientcode || "",
            uniqueorderid
        };

        console.log("[STEP 5] Final Payload Sending to OrderDetail API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_ORDER_DETAIL_API);

        const response = await axios.post(MO_ORDER_DETAIL_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken

            }
        });

        console.log("[STEP 7] Motilal Order Detail Response:");
        console.log(JSON.stringify(response.data, null, 2));


        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Order Detail Fetched Successfully.");
            return res.status(200).send({
                success: true,
                message: "Order Detail Fetched Successfully",
                data: response.data
            });
        }


        console.warn("[STEP 9] Fetch Order Detail Failed.");
        return errorResponse(
            res,
            400,
            response.data.message || "Failed to fetch Order Detail",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL ORDER DETAIL ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }
        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const motilalTradeDetail = async (req, res) => {

    console.log("\n========== MOTILAL TRADE DETAIL API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const { clientcode, uniqueorderid } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);


        if (!uniqueorderid) {
            console.warn("[VALIDATION ERROR] uniqueorderid missing.");
            throw new BadRequestError("uniqueorderid is required");
        }

        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);


        const payload = {
            clientcode: clientcode || "",
            uniqueorderid
        };

        console.log("[STEP 5] Final Payload Sending to TradeDetail API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_TRADE_DETAIL_API);

        const response = await axios.post(MO_TRADE_DETAIL_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken

            }
        });

        console.log("[STEP 7] Motilal Trade Detail Response:");
        console.log(JSON.stringify(response.data, null, 2));


        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Trade Detail Fetched Successfully.");
            return res.status(200).send({
                success: true,
                message: "Trade Detail Fetched Successfully",
                data: response.data
            });
        }


        console.warn("[STEP 9] Fetch Trade Detail Failed.");
        return errorResponse(
            res,
            400,
            response.data.message || "Failed to fetch Trade Detail",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL TRADE DETAIL ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }
        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};


const motilalDPHolding = async (req, res) => {

    console.log("\n========== MOTILAL DP HOLDING API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const { clientcode } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);


        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

        const payload = {};

        // clientcode is mandatory only for Dealer
        if (clientcode) {
            payload.clientcode = clientcode;
        }

        console.log("[STEP 5] Final Payload Sending to DP Holding API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_HOLDING_API);

        const response = await axios.post(MO_HOLDING_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken
            }
        });

        console.log("[STEP 7] Motilal DP Holding Response:");
        console.log(JSON.stringify(response.data, null, 2));

        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] DP Holding Data Fetched Successfully.");
            return res.status(200).send({
                success: true,
                message: "DP Holding Data Fetched Successfully",
                data: response.data
            });
        }

        console.warn("[STEP 9] Fetch DP Holding Failed.");
        return errorResponse(
            res,
            400,
            response.data.message || "Failed to fetch DP holding data",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL DP HOLDING ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }
        console.error("================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};


const motilalPlaceGTTOrder = async (req, res) => {
    console.log("\n========== MOTILAL PLACE GTT ORDER API CALLED ==========\n");

    try {
        const userID = req.params.id;

        const {
            clientcode,
            exchange,
            symboltoken,
            buyorsell,
            producttype,
            price,
            triggerprice,
            quantityinlot,
            disclosedquantity,
            amoorder,
            algoid,
            tag,
            participantcode,
        } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        // ---------------- VALIDATION ----------------
        if (!exchange || !symboltoken || !buyorsell || price === undefined || triggerprice === undefined || !quantityinlot) {
            return res.status(400).send({ success: false, message: "Missing required parameters for GTT order" });
        }

        if (amoorder !== "N") {
            return res.status(400).send({ success: false, message: "GTT order must have amoorder = 'N'" });
        }

        if (Number(price) === Number(triggerprice)) {
            return res.status(400).send({ success: false, message: "Price and Trigger Price cannot be same for GTT" });
        }

        const remoteOrderId = uid().substring(0, 20);

        // ---------------- BUILD PAYLOAD ----------------
        const payload = {
            clientcode: clientcode || "",
            exchange,
            symboltoken,
            buyorsell,
            ordertype: "LIMIT",          // FIXED for GTT
            producttype,
            orderduration: "GTC",        // REQUIRED for GTT
            price,
            triggerprice,
            quantityinlot,
            disclosedquantity: disclosedquantity || 0,
            amoorder: "N",
            algoid: algoid || "",
            goodtilldate: "",
            tag: (tag || remoteOrderId).substring(0, 20),
            participantcode: participantcode || ""
        };

        console.log("[STEP 3] Final GTT Payload:");
        console.log(payload);

        // ---------------- API CALL ----------------
        console.log("[STEP 4] Sending POST request to:", MO_PLACE_ORDER_API);

        const response = await axios.post(MO_PLACE_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken
            }
        });

        console.log("[STEP 5] Motilal GTT API Response:");
        console.log(JSON.stringify(response.data, null, 2));

        if (response?.data?.status === "SUCCESS") {
            return res.status(200).send({
                success: true,
                message: "GTT Order placed successfully",
                data: response.data
            });
        }

        return res.status(400).send({
            success: false,
            message: response?.data?.message || "GTT Order failed",
            data: response.data
        });

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL PLACE GTT ORDER ==========");
        console.error("Error:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }

        console.error("====================================================\n");

        return res.status(500).send({
            success: false,
            message: error.message || "Internal Server Error"
        });
    }
};


const motilalModifyGTTOrder = async (req, res) => {
    console.log("\n========== MOTILAL MODIFY GTT ORDER API CALLED ==========\n");

    try {
        const userID = req.params.id;

        const {
            clientcode,
            uniqueorderid,
            newordertype,
            newprice,
            newtriggerprice,
            newquantityinlot,
            newdisclosedquantity,
            lastmodifiedtime,
            qtytradedtoday
        } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        /* ---------------- VALIDATION ---------------- */
        if (
            !uniqueorderid ||
            !newordertype ||
            newprice === undefined ||
            newtriggerprice === undefined ||
            !newquantityinlot ||
            !lastmodifiedtime ||
            qtytradedtoday === undefined
        ) {
            console.warn("[VALIDATION ERROR] Missing required fields for Modify GTT order");
            throw new BadRequestError("Missing required parameters for Modify GTT order");
        }

        /* ---------------- FETCH AUTH TOKEN ---------------- */
        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken not found. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found");

        /* ---------------- BUILD PAYLOAD ---------------- */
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

        console.log("[STEP 5] Final Modify GTT Payload:");
        console.log(payload);

        /* ---------------- API CALL ---------------- */
        console.log("[STEP 6] Sending POST request to:", MO_MODIFY_ORDER_API);

        const response = await axios.post(MO_MODIFY_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken
            }
        });

        console.log("[STEP 7] Motilal Modify GTT API Response:");
        console.log(JSON.stringify(response.data, null, 2));

        /* ---------------- SUCCESS / FAILURE HANDLING ---------------- */
        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] GTT Order Modified Successfully");

            await dd_orders.update(
                {
                    modified_price: newprice,
                    modified_trigger_price: newtriggerprice,
                    modified_quantity: newquantityinlot
                },
                { where: { broker_order_id: uniqueorderid } }
            );

            return res.status(200).send({
                success: true,
                message: "GTT Order modified successfully",
                data: response.data
            });
        }

        console.warn("[STEP 9] Modify GTT Order Failed");
        return errorResponse(
            res,
            400,
            response?.data?.message || "Modify GTT Order failed",
            response?.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL MODIFY GTT ORDER ==========");
        console.error("Error:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }

        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const motilalCancelGttOrder = async (req, res) => {
    console.log("\n========== MOTILAL CANCEL GTT ORDER API CALLED ==========\n");

    try {
        const userID = req.params.id;

        const {
            clientcode,
            uniqueorderid
        } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        /* ---------------- VALIDATION ---------------- */
        if (!uniqueorderid) {
            console.warn("[VALIDATION ERROR] Missing required fields for Cancel GTT order");
            throw new BadRequestError("Missing required parameters for Cancel Order");
        }

        /* ---------------- FETCH AUTH TOKEN ---------------- */
        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken not found. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found");

        /* ---------------- BUILD PAYLOAD ---------------- */
        const payload = {
            clientcode: clientcode || "",
            uniqueorderid
        };

        console.log("[STEP 5] Final Cancel GTT Payload:");
        console.log(payload);

        /* ---------------- API CALL ---------------- */
        console.log("[STEP 6] Sending POST request to:", MO_CANCEL_ORDER_API);

        const response = await axios.post(MO_CANCEL_ORDER_API, payload, {
            headers: {
                ...headers,
                Authorization: AuthToken
            }
        });

        console.log("[STEP 7] Motilal Cancel GTT API Response:");
        console.log(JSON.stringify(response.data, null, 2));

        /* ---------------- SUCCESS / FAILURE HANDLING ---------------- */
        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] GTT Order Cancelled Successfully");

            await dd_orders.update(
                { order_status: "CANCELLED" },
                { where: { broker_order_id: uniqueorderid } }
            );

            return res.status(200).send({
                success: true,
                message: "GTT Order cancelled successfully",
                data: response.data
            });
        }

        console.warn("[STEP 9] Cancel GTT Order Failed");
        return errorResponse(
            res,
            400,
            response?.data?.message || "Cancel GTT Order failed",
            response?.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL CANCEL GTT ORDER ==========");
        console.error("Error:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }

        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};


const motilalMarginDetail = async (req, res) => {

    console.log("\n========== MOTILAL MARGIN DETAIL API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const { clientcode } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

        // Payload is optional (only required for Dealer)
        const payload = {
            clientcode: clientcode || ""
        };

        console.log("[STEP 5] Final Payload Sending to Margin Detail API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_MARGIN_DETAIL_API);

        const response = await axios.post(MO_MARGIN_DETAIL_API, payload, {
            headers: {
                ...headers,
                Authorization: "5bed425576f540a4b7c104af085275a6_M"
                // Authorization: AuthToken
            }
        });

        console.log("[STEP 7] Motilal Margin Detail Response:");
        console.log(JSON.stringify(response.data, null, 2));

        if (response?.data?.status === "SUCCESS") {
            console.log("[STEP 8] Margin Detail Fetched Successfully.");

            return res.status(200).send({
                success: true,
                message: "Margin Detail Fetched Successfully",
                data: response.data
            });
        }

        console.warn("[STEP 9] Fetch Margin Detail Failed.");

        return errorResponse(
            res,
            400,
            response.data.message || "Failed to fetch Margin Detail",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL MARGIN DETAIL ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }

        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const motilalMarginDetailF = async (req, res) => {

    console.log("\n========== MOTILAL MARGIN DETAIL API CALLED ==========\n");

    try {
        const userID = req.params.id;
        const { clientcode } = req.body;

        console.log("[STEP 1] Incoming Request Params:", { userID });
        console.log("[STEP 2] Incoming Request Body:", req.body);

        console.log("[STEP 3] Fetching Motilal AuthToken from Database...");

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "MOTILAL" },
            raw: true
        });

        if (!broker) {
            throw new BadRequestError("Motilal account not found for this user");
        }

        const AuthToken = broker?.broker_other_details?.AuthToken;

        if (!AuthToken) {
            throw new BadRequestError("AuthToken missing. Please login again.");
        }

        console.log("[STEP 4] AuthToken Found:", AuthToken);

        // Payload is optional (only required for Dealer)
        const payload = {
            clientcode: clientcode || ""
        };

        console.log("[STEP 5] Final Payload Sending to Margin Detail API:");
        console.log(payload);

        console.log("[STEP 6] Sending POST Request to:", MO_MARGIN_DETAIL_API);

        const response = await axios.post(MO_MARGIN_DETAIL_API, payload, {
            headers: {
                ...headers,
                Authorization: "e694fe4601e742bcb31a565867c98876_M"
            }
        });

        console.log("[STEP 7] Motilal Margin Detail Response:");
        console.log(JSON.stringify(response.data, null, 2));

        if (response?.data?.status === "SUCCESS") {

            console.log("[STEP 8] Margin Detail Fetched Successfully.");

            const marginList = response?.data?.data || [];

            const totalAvailableMargin = marginList.find(
                item => item.particulars === "Total Available Margin(A-B-C-D)"
            );

            return res.status(200).send({
                success: true,
                message: "Margin Detail Fetched Successfully",
                data: totalAvailableMargin
                    ? {
                        srno: totalAvailableMargin.srno,
                        particulars: totalAvailableMargin.particulars,
                        amount: totalAvailableMargin.amount
                    }
                    : null
            });
        }

        console.warn("[STEP 9] Fetch Margin Detail Failed.");

        return errorResponse(
            res,
            400,
            response.data.message || "Failed to fetch Margin Detail",
            response.data
        );

    } catch (error) {
        console.error("\n========== ERROR IN MOTILAL MARGIN DETAIL ==========");
        console.error("Error Message:", error.message);

        if (error.response) {
            console.error("API Error Response:", error.response.data);
        }

        console.error("====================================================\n");

        return errorResponse(res, 500, "Internal Server Error", error.message);
    }
};

const checkMotilalLoginForUsers = async () => {

    try {
        const allBroker = await dd_broker.findAll({
            where: { broker_name: "MOTILAL" },
            raw: true
        });

        for (const broker of allBroker) {
            const userId = broker.reg_id;
            const creds = broker.broker_api_credentials;

            if (!creds) {
                console.log("Missing Motilal creds:", userId);
                continue;
            }

            const {
                userid,
                password,
                apiKey,
                totp_secret,
                twoFA
            } = creds;

            if (!userid || !password || !apiKey || !totp_secret) {
                console.log("Incomplete Motilal creds for user:", userId);
                continue;
            }

            let count = 0;

            while (count < 3) {
                try {
                    const totp = authenticator.generate(totp_secret);
                    const hashPass = crypto
                        .createHash("sha256")
                        .update(password + apiKey)
                        .digest("hex");

                    const payload = {
                        userid,
                        password: hashPass,
                        "2FA": twoFA,
                        totp: totp
                    };
                    headers.ApiKey = apiKey;
                    headers.vendorinfo = userid;
                    const response = await axios.post(
                        MO_LOGIN_API,
                        payload,
                        { headers },
                    );

                    if (response?.data?.status !== "SUCCESS") {
                        throw new Error(response?.data?.message || "Motilal login failed");
                    }

                    await dd_broker.update(
                        {
                            broker_other_details: {
                                ...broker.broker_other_details,
                                AuthToken: response.data.AuthToken
                            },
                        },
                        {
                            where: {
                                reg_id: userId,
                                broker_name: "MOTILAL"
                            }
                        }
                    );

                    const { motilalWebsocketOrderStatus } =
                        require("../../websocket/motilalOswalWebsocket/brokerWebSocketController");

                    await motilalWebsocketOrderStatus(userId);

                    await create_user_activity(
                        `Motilal auto-login successful for user: ${userId}`,
                        userId,
                        {},
                        "Login",
                        1,
                        null,
                        "res"
                    );

                    console.log("Motilal auto-login success:", userId);
                    break;

                } catch (err) {
                    console.log(
                        `Motilal login failed (${count + 1}) for user ${userId}:`,
                        err.message
                    );

                    await create_user_activity(
                        `Error occurred in Motilal auto-login: ${userId}`,
                        userId,
                        null,
                        { error: err.message },
                        "Logging Bugs",
                        4,
                        null
                    );

                    if (count === 2) {
                        console.log("Final Motilal failure for user:", userId);
                    }

                    count++;
                }
            }
        }
    } catch (err) {
        console.log("Outer Motilal auto-login error:", err.message);
    }
};



module.exports = {
    // motilalCustomerLogin,
    checkMotilalLoginForUsers,
    motilalOswalCustomerLogin,
    motilalPlaceOrder,
    motilalModifyOrder,
    motilalCancelOrder,
    motilalOrderBook,
    motilalTradeBook,
    motilalOrderDetail,
    motilalTradeDetail,
    motilalOswalCustomerGetProfile,
    motilalDPHolding,
    motilalPlaceGTTOrder,
    motilalModifyGTTOrder,
    motilalCancelGttOrder,
    motilalMarginDetail,


};