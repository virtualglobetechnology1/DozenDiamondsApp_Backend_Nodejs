const axios = require("axios");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");
// const {
//     SHAREKHAN_LOGIN_PAGE_URL,
//     SHAREKHAN_ACCESS_TOKEN_URL,
//     SHAREKHAN_ORDER_BOOK_API,
//     SHAREKHAN_PLACE_ORDER_API,
//     SHAREKHAN_MODIFY_ORDER_API,
//     SHAREKHAN_CANCEL_ORDER_API,
//     SHAREKHAN_CANCEL_ORDER_BY_ID_API,
//     SHAREKHAN_TRADE_BOOK_API,
//     SHAREKHAN_ORDER_HISTORY_API,
//     SHAREKHAN_ORDER_TRADE_HISTORY_API,
//     SHAREKHAN_HOLDINGS_API,
//     SHAREKHAN_FUNDS_API

// } = require("./shareKhanConstant");



const { CookieJar } = require("tough-cookie");

const { TOTP } = require("totp-generator");

const crypto = require("crypto");
const { SHAREKHAN_LOGIN_PAGE_URL,
    SHAREKHAN_ACCESS_TOKEN_URL,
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
const { convertToUnits } = require("../../reuse/conversion");
const { BadRequestError, successResponse } = require("../../errorhandler/responseHandler");
const { dd_user_account_details } = require("../../../models/userAcount/userAccountModel");
const { dd_recent_run } = require("../../../models/recentRun/recentRunModel");
const { create_user_activity } = require("../../activity/activityMethods");

// const {
//     errorResponse,
//     successResponse,
//     BadRequestError,
//     NotFoundError
// } = require("../../errorhandler/responseHandler");


const algorithm = "aes-256-gcm";
const iv = Buffer.from("AAAAAAAAAAAAAAAAAAAAAA==", "base64url");

function encryptAES(message, secretKey) {
    const key = Buffer.from(secretKey, "utf8");

    const cipher = crypto.createCipheriv(algorithm, key, iv);

    let enc = cipher.update(message, "utf8", "base64");
    enc += cipher.final("base64");

    const ct = Buffer.from(enc, "base64");
    const tag = cipher.getAuthTag();

    return Buffer.concat([ct, tag]).toString("base64url");
}


function decryptAES(encData, secretKey) {
    const key = Buffer.from(secretKey, "utf8");

    const raw = Buffer.from(encData, "base64url");

    const ciphertext = raw.slice(0, raw.length - 16);
    const tag = raw.slice(raw.length - 16);

    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    decipher.setAuthTag(tag);

    let dec = decipher.update(ciphertext, undefined, "utf8");
    dec += decipher.final("utf8");

    return dec;
}


// const sharekhanCustomerLogin = async (req, res) => {
//     console.log("\n========== SHAREKHAN LOGIN FLOW START ==========\n");

//     try {
//         const { api_key, vendor_key, version_id, state } = req.body;

//         if (!api_key) {
//             return res.status(400).json({
//                 status: false,
//                 message: "api_key is required",
//             });
//         }

//         if (!state) {
//             return res.status(400).json({
//                 status: false,
//                 message: "state is required",
//             });
//         }

//         // Build Login URL
//         let loginUrl = `${SHAREKHAN_LOGIN_PAGE_URL}?api_key=${api_key}&state=${state}`;

//         if (vendor_key) loginUrl += `&vendor_key=${vendor_key}`;
//         if (version_id) loginUrl += `&version_id=${version_id}`;

//         return res.status(200).json({
//             status: true,
//             message: "Open this URL in browser to continue Sharekhan authentication",
//             login_url: loginUrl,
//         });

//     } catch (error) {
//         console.error("LOGIN URL ERROR:", error.message);

//         return res.status(500).json({
//             status: false,
//             message: "Sharekhan Login URL generation failed",
//             error: error.message,
//         });
//     }
// };

// const sharekhanGenerateAccessToken1 = async (req, res) => {
//     console.log("\n========== SHAREKHAN ACCESS TOKEN PROCESS START ==========\n");

//     try {
//         const { apiKey, requestToken, versionId, secretKey, state } = req.body;

//         if (!requestToken || !secretKey) {
//             return res.status(400).json({
//                 status: false,
//                 message: "requestToken and secretKey are required",
//             });
//         }

//         console.log("STEP 1 → TOKEN RECEIVED");

//         // Handle Base64URL for versionId 1005
//         let decoded =
//             versionId === "1005"
//                 ? requestToken.replace(/-/g, "+").replace(/_/g, "/")
//                 : requestToken;

//         console.log("RAW TOKEN:", requestToken);
//         console.log("DECODED TOKEN:", decoded);

//         // STEP 2 → DECRYPT using your logic
//         const decrypted = decryptAES(decoded, secretKey);
//         console.log("[DECRYPTED TOKEN]:", decrypted);

//         // STEP 3 → SPLIT
//         const parts = decrypted.split("|");
//         if (parts.length !== 2) {
//             return res.status(400).json({
//                 status: false,
//                 message: "Invalid decrypted token format. Expected RequestId|CustomerId",
//             });
//         }

//         const [requestId, customerId] = parts;

//         // STEP 4 → SWAP
//         const swapped = `${customerId}|${requestId}`;
//         console.log("[SWAPPED]:", swapped);

//         // STEP 5 → ENCRYPT AGAIN using your EXACT logic
//         let encryptedSwapped = encryptAES(swapped, secretKey);
//         console.log("[ENCRYPTED TOKEN]:", encryptedSwapped);


//         // STEP 6 → MAKE SAFE (only for versionId=1005)
//         if (versionId === "1005") {
//             encryptedSwapped = encryptedSwapped
//                 .replace(/\+/g, "-")
//                 .replace(/\//g, "_")
//                 .replace(/=/g, "");
//         }

//         const payload = {
//             apiKey,
//             requestToken: encryptedSwapped,
//             state,
//         };

//         if (versionId) payload.versionId = versionId;

//         const response = await axios.post(SHAREKHAN_ACCESS_TOKEN_URL, payload);
//         console.log("Access Token Generated Sucessfully:", response.data);


//         return res.status(200).json({
//             status: true,
//             message: "Sharekhan Access Token Generated Successfully",
//             data: response.data,
//         });

//     } catch (err) {
//         console.error("ACCESS TOKEN ERROR:", err.response?.data || err.message);

//         return res.status(500).json({
//             status: false,
//             message: "Failed to generate Sharekhan access token",
//             error: err.response?.data || err.message,
//         });
//     }
// };

// const sharekhanGenerateAccessToken = async (req, res) => {
//     console.log("\n========== SHAREKHAN ACCESS TOKEN PROCESS START ==========\n");

//     try {
//         const { apiKey, requestToken, versionId, secretKey, state, userId } = req.body;

//         if (!requestToken || !secretKey) {
//             return res.status(400).json({
//                 status: false,
//                 message: "requestToken and secretKey are required",
//             });
//         }

//         console.log("STEP 1 → TOKEN RECEIVED");

//         // Handle Base64URL for versionId 1005
//         let decoded =
//             versionId === "1005"
//                 ? requestToken.replace(/-/g, "+").replace(/_/g, "/")
//                 : requestToken;

//         console.log("RAW TOKEN:", requestToken);
//         console.log("DECODED TOKEN:", decoded);

//         // STEP 2 → DECRYPT
//         const decrypted = decryptAES(decoded, secretKey);
//         console.log("[DECRYPTED TOKEN]:", decrypted);

//         // STEP 3 → SPLIT
//         const parts = decrypted.split("|");
//         if (parts.length !== 2) {
//             return res.status(400).json({
//                 status: false,
//                 message: "Invalid decrypted token format. Expected RequestId|CustomerId",
//             });
//         }

//         const [requestId, customerId] = parts;

//         // STEP 4 → SWAP
//         const swapped = `${customerId}|${requestId}`;
//         console.log("[SWAPPED]:", swapped);

//         // STEP 5 → ENCRYPT AGAIN
//         let encryptedSwapped = encryptAES(swapped, secretKey);
//         console.log("[ENCRYPTED TOKEN]:", encryptedSwapped);

//         // STEP 6 → MAKE URL-SAFE (ONLY for versionId 1005)
//         if (versionId === "1005") {
//             encryptedSwapped = encryptedSwapped
//                 .replace(/\+/g, "-")
//                 .replace(/\//g, "_")
//                 .replace(/=/g, "");
//         }

//         const payload = {
//             apiKey,
//             requestToken: encryptedSwapped,
//             state,
//         };
//         if (versionId) payload.versionId = versionId;

//         const response = await axios.post(SHAREKHAN_ACCESS_TOKEN_URL, payload);
//         console.log("Access Token Generated Sucessfully:", response.data);


//         if (response.data?.status === "success" || response.data?.accessToken) {
//             console.log("STEP 7 → Updating DB...");

//             const existingBroker = await dd_broker.findOne({
//                 where: { reg_id: userId, broker_name: "SHAREKHAN" },
//                 raw: true,
//             });

//             if (!existingBroker) {
//                 console.log("DB INSERT → Creating new Sharekhan entry...");

//                 const newBroker = await dd_broker.create({
//                     broker_name: "SHAREKHAN",
//                     reg_id: userId,
//                     broker_api_credentials: { apiKey, secretKey, versionId },
//                     broker_other_details: response.data,
//                 });

//                 console.log("DB UPDATE → Updating user_config with broker_id...");
//                 await dd_user_configurations.update(
//                     { broker_id: newBroker.dataValues.broker_id },
//                     { where: { reg_id: userId } }
//                 );

//             } else {
//                 console.log("DB UPDATE → Updating existing broker record...");

//                 await dd_broker.update(
//                     {
//                         broker_api_credentials: { apiKey, secretKey, versionId },
//                         broker_other_details: response.data,
//                     },
//                     { where: { reg_id: userId, broker_name: "SHAREKHAN" } }
//                 );
//             }

//             console.log("STEP 8 → DB Update Completed ✔");
//         }

//         return res.status(200).json({
//             status: true,
//             message: "Sharekhan Access Token Generated Successfully",
//             data: response.data,
//         });

//     } catch (err) {
//         console.error("ACCESS TOKEN ERROR:", err.response?.data || err.message);

//         return res.status(500).json({
//             status: false,
//             message: "Failed to generate Sharekhan access token",
//             error: err.response?.data || err.message,
//         });
//     }
// };
let wrapper;
async function getAxiosWrapper() {
    if (!wrapper) {
        ({ wrapper } = await import("axios-cookiejar-support"));
    }
    return wrapper;
}

//need more robust  detaiuled messages here  
async function getSharekhanRequestToken({
    apiKey,
    loginId,
    password,
    totpSecret,
    state,
    versionId,
}) {
    /* -------------------- SESSION -------------------- */
    const wrapper = await getAxiosWrapper();

    const jar = new CookieJar();
    const client = wrapper(
        axios.create({
            jar,
            withCredentials: true,
        })
    );

    /* -------------------- HEADERS (UNCHANGED) -------------------- */
    const headers = {
        authority: "api.sharekhan.com",
        accept: "*/*",
        "accept-encoding": "gzip, deflate, br, zstd",
        "accept-language": "en-US,en;q=0.9",
        "content-type": "application/json",
        origin: "https://api.sharekhan.com",
        priority: "u=1, i",
        "sec-ch-ua":
            `"Google Chrome";v="143", "Chromium";v="143", "Not A(Brand)";v="24"`,
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": `"Windows"`,
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
        "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        "x-requested-with": "XMLHttpRequest",
    };

    /* ---------------- STEP 1: GET login page ---------------- */
    await client.get(
        "https://api.sharekhan.com/skapi/auth/login.html",
        {
            params: {
                api_key: apiKey,
                state,
                version_id: versionId,
            },
            headers: {
                "User-Agent": headers["user-agent"],
            },
        }
    );

    /* ---------------- STEP 2: POST login ---------------- */
    const loginResp = await client.post(
        "https://api.sharekhan.com/skapi/auth/login",
        {
            loginId,
            membershipPwd: password,
            apiKey,
            state,
            versionId,
            isLoginAfterActivation: "0",
            userId: "",
            vendorKey: "",
        },
        { headers }
    );

    const requestSessionId = loginResp?.data?.requestSessionId;
    if (!requestSessionId) {
        throw new Error("requestSessionId missing");
    }

    /* ---------------- STEP 3: TOTP ---------------- */
    const otp = TOTP.generate(totpSecret).otp;
    console.log("TOTP:", otp);

    /* ---------------- STEP 4: Verify OTP ---------------- */
    const otpResp = await client.post(
        "https://api.sharekhan.com/skapi/auth/verifyOTP",
        {
            loginId,
            apiKey,
            otp: "",
            requestSessionId,
            state,
            totp: otp,
            userId: "",
            validateBy: "TOTP",
            vendorKey: "",
            versionId,
        },
        {
            headers,
            maxRedirects: 0,
            validateStatus: () => true,
        }
    );

    /* ---------------- STEP 5: Extract request_token ---------------- */
    const data = otpResp?.data;
    console.log("OTP response data:", data);

    if (!data?.responseUrl) {
        throw new Error("responseUrl not found");
    }

    const parsedUrl = new URL(data.responseUrl);
    const requestToken = parsedUrl.searchParams.get("request_token");

    if (!requestToken) {
        throw new Error("request_token missing");
    }

    return {
        requestToken,
        responseUrl: data.responseUrl,
    };
}



const sharekhanCustomerLogin = async (req, res, next) => {
    console.log("\n========== SHAREKHAN LOGIN START ==========\n");
    try {
        const userId = convertToUnits(req.params.id);

        const { apiKey, totpSecret, loginId, password, secretKey } = req.body;

        if (!apiKey || !totpSecret || !loginId || !password || !secretKey ) {
            throw new BadRequestError("apiKey, totpSecret, loginId, password, secretKey, versionId, and state are required");
        }
        const state = "12345"; 
        const versionId = "1005";  

        //get requests token  
        const tokenData = await getSharekhanRequestToken({
            apiKey,
            loginId,
            password,
            totpSecret,
            state,
            versionId
        });

        console.log("request token:", tokenData.requestToken);

        const requestToken = tokenData.requestToken;

        let decoded =
            versionId === "1005"
                ? requestToken.replace(/-/g, "+").replace(/_/g, "/")
                : requestToken;

        const decrypted = decryptAES(decoded, secretKey);
        const parts = decrypted.split("|");  

        if (parts.length !== 2) {
            throw new BadRequestError("Invalid requestToken format");
        }

        const [requestId, customerId] = parts;

        console.log("parts", parts);
        console.log("requestId, customerId", requestId, customerId);


        /* ===============================
            STEP 2 → SWAP & ENCRYPT
        =============================== */
        const swapped = `${customerId}|${requestId}`;
        let encryptedSwapped = encryptAES(swapped, secretKey);

        if (versionId === "1005") {
            encryptedSwapped = encryptedSwapped
                .replace(/\+/g, "-")
                .replace(/\//g, "_")
                .replace(/=/g, "");
        }

        /* ===============================
           STEP 3 → GENERATE SESSION
        =============================== */
        const payload = { apiKey, requestToken: encryptedSwapped, state, ...(versionId && { versionId }) };

        const tokenResponse = await axios.post(SHAREKHAN_ACCESS_TOKEN_URL, payload);
        console.log("tokenResponse", tokenResponse);

        const sessionData = tokenResponse.data;

        //profile details :-  tokenResponse.data.data 
        sessionData.accessToken = tokenResponse?.data?.data?.token;
        sessionData.customerProfileData = tokenResponse?.data?.data;

        if (!sessionData?.accessToken) {
            throw new BadRequestError("Failed to generate Sharekhan session");
        }

        /* ===============================
           STEP 4 → SAVE / UPDATE BROKER
        =============================== */
        const existingBroker = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!existingBroker) {
            const broker = await dd_broker.create({
                broker_name: "SHAREKHAN",
                reg_id: userId,
                broker_api_credentials: { apiKey, secretKey, versionId, customerId, password, totpSecret, loginId, state },
                broker_other_details: sessionData,
                broker_warning_status: "ACTIVE",
            });

            await dd_user_configurations.update(
                { broker_id: broker.dataValues.broker_id },
                { where: { reg_id: userId } }
            );
        } else {
            await dd_broker.update(
                {
                    broker_api_credentials: { apiKey, secretKey, versionId, customerId, password, totpSecret, loginId, state },
                    broker_other_details: sessionData,
                    broker_warning_status: "ACTIVE",
                },
                { where: { reg_id: userId, broker_name: "SHAREKHAN" } }
            );
        }

        /* ===============================
           STEP 5 → FETCH FUNDS
        =============================== */
        const SHAREKHAN_FUNDS_API_URL = SHAREKHAN_FUNDS_API + `/${"NC"}/${customerId}`

        const fundsResponse = await axios.get(SHAREKHAN_FUNDS_API_URL, {
            headers: {
                "access-token": sessionData.accessToken,
                "api-key": apiKey,
                "Content-Type": "application/json",
            },
        });

        const currentCashBalance = fundsResponse?.data?.data[0].currentCashBalance;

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
                const { shareKhanWebsocketOrderStatus } = require("../../websocket/shareKhanWebsocket/brokerWebSocketController");
                await shareKhanWebsocketOrderStatus(userId);
            }
        }

        /* ===============================
           STEP 9 → RETURN SUCCESS
        =============================== */
        return successResponse(res, 200, "Success", {
            broker_name: "SHAREKHAN",
            currentCashBalance,
            message: "success",
            sessionData: sessionData,
        });

    } catch (error) {
        console.log("error___", error);
        next(error);
    }
};

const sharekhanCustomerReLogin = async (req, res, next) => {
    console.log("\n========== SHAREKHAN LOGIN START ==========\n");
    try {
        const userId = convertToUnits(req.params.id);

       const {apiKey,totpSecret,loginId,password,secretKey,versionId,state} = req.body;

     if (!apiKey || !totpSecret || !loginId || !password || !secretKey || !versionId || !state) {
       throw new BadRequestError("apiKey, totpSecret, loginId, password, secretKey, versionId, and state are required");
     }
       
        
        
      const tokenData = await getSharekhanRequestToken({
            apiKey,
            loginId,
            password,
            totpSecret,
            state,
            versionId
        });

        console.log("request token:", tokenData.requestToken);

        const requestToken = tokenData.requestToken;    
        
        /* ===============================
           STEP 1 → TOKEN DECODE
        =============================== */
        let decoded =
            versionId === "1005"
                ? requestToken.replace(/-/g, "+").replace(/_/g, "/")
                : requestToken;

        const decrypted = decryptAES(decoded, secretKey);
        const parts = decrypted.split("|");

        if (parts.length !== 2) {
            throw new BadRequestError("Invalid requestToken format");
        }

        const [requestId, customerId] = parts;

        console.log("parts", parts);
        console.log("requestId, customerId", requestId, customerId);


        /* ===============================
           STEP 2 → SWAP & ENCRYPT
        =============================== */
        const swapped = `${customerId}|${requestId}`;
        let encryptedSwapped = encryptAES(swapped, secretKey);

        if (versionId === "1005") {
            encryptedSwapped = encryptedSwapped
                .replace(/\+/g, "-")
                .replace(/\//g, "_")
                .replace(/=/g, "");
        }

        /* ===============================
           STEP 3 → GENERATE SESSION
        =============================== */
        const payload = { apiKey, requestToken: encryptedSwapped, state, ...(versionId && { versionId }) };

        const tokenResponse = await axios.post(SHAREKHAN_ACCESS_TOKEN_URL, payload);
        console.log("tokenResponse", tokenResponse);

        const sessionData = tokenResponse.data;
        sessionData.accessToken = tokenResponse?.data?.data?.token;

        console.log("sessionData?.accessToken", sessionData?.accessToken);


        if (!sessionData?.accessToken) {
            throw new BadRequestError("Failed to generate Sharekhan session");
        }

        /* ===============================
           STEP 4 → SAVE / UPDATE BROKER
        =============================== */
        const existingBroker = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!existingBroker) {
            const broker = await dd_broker.create({
                broker_name: "SHAREKHAN",
                reg_id: userId,
                broker_api_credentials: { apiKey, secretKey, versionId, customerId },
                broker_other_details: sessionData,
                broker_warning_status: "ACTIVE",
            });

            await dd_user_configurations.update(
                { broker_id: broker.dataValues.broker_id },
                { where: { reg_id: userId } }
            );
        } else {
            await dd_broker.update(
                {
                    broker_api_credentials: { apiKey, secretKey, versionId, customerId },
                    broker_other_details: sessionData,
                    broker_warning_status: "ACTIVE",
                },
                { where: { reg_id: userId, broker_name: "SHAREKHAN" } }
            );
        }

        /* ===============================
           STEP 5 → FETCH FUNDS
        =============================== */
        const SHAREKHAN_FUNDS_API_URL = SHAREKHAN_FUNDS_API + `/${"NC"}/${customerId}`

        const fundsResponse = await axios.get(SHAREKHAN_FUNDS_API_URL, {
            headers: {
                "access-token": sessionData.accessToken,
                "api-key": apiKey,
                "Content-Type": "application/json",
            },
        });
        console.log("fundsResponse", fundsResponse.data.data[0].currentCashBalance);


        const currentCashBalance = fundsResponse?.data?.data[0].currentCashBalance;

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

            if (accountExists) {
                await dd_user_account_details.update({
                    account_user_id: userId,
                    account_funds_in_play: currentCashBalance,
                    account_cash_left: currentCashBalance,
                    account_cash_deposit: currentCashBalance,
                    account_unallocated_cash: currentCashBalance,
                    account_cash_for_new_ladders: currentCashBalance,
                    account_trading_mode: "REAL",
                    recent_run: recentRun?.recent_run_id,
                },
                    {
                        where: {
                            account_user_id: userId,
                            account_trading_mode: "REAL",
                            isAccountDetailsDeleted: 0,
                        },
                    }
                );
            }
        }

        /* ===============================
           STEP 9 → RETURN SUCCESS
        =============================== */
        return successResponse(res, 200, "Success", {
            broker_name: "SHAREKHAN",
            currentCashBalance,
            message: "success"
        });

    } catch (error) {
        console.log("error___", error);
        next(error);
    }
};



const sharekhanPlaceOrder = async (req, res) => {
    try {
        console.log("\n========== SHAREKHAN PLACE ORDER API CALLED ==========\n");

        const userId = req.params.id;
        console.log("[STEP 1] User ID:", userId);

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
            // instrumentType,
            // strikePrice,
            // optionType,
            // expiry
        } = req.body;

        console.log("[STEP 2] Incoming Order Body:", req.body);

        const requiredFields = [
            "customerId", "scripCode", "tradingSymbol", "exchange", "transactionType",
            "quantity", "price", "orderType", "validity", "productType", "channelUser", "requestType"
        ];

        for (const field of requiredFields) {
            if (!req.body[field]) {
                console.error(`[VALIDATION ERROR] Missing required parameter: ${field}`);
                throw new BadRequestError(`Missing required parameter: ${field}`);
            }
        }

        console.log("[STEP 3] Fetching Sharekhan Broker Details...");
        // const broker = await dd_broker.findOne({
        //     where: { reg_id: userId, broker_name: "SHAREKHAN" },
        //     raw: true
        // });

        // if (!broker) {
        //     console.error("[ERROR] Sharekhan Account Not Found!");
        //     throw new NotFoundError("Sharekhan account not found.");
        // }

        // const accessToken = broker?.broker_other_details?.accessToken;
        // console.log("[STEP 4] Access Token:", accessToken ? "Available ✅" : "Not Found ❌");

        // const apiKey = broker?.broker_api_credentials?.apiKey;


        const remoteOrderId = crypto.randomUUID();
        console.log("[STEP 5] Generated Remote Order ID:", remoteOrderId);

        const orderParams = {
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
            // instrumentType: instrumentType || "",
            // strikePrice: strikePrice || "-1",
            // optionType: optionType || "XX",
            // expiry: expiry || "",
            remarks: remoteOrderId,
        };

        console.log("[STEP 6] Final Payload To Sharekhan:", orderParams);

        // console.log("[STEP 7] Calling Sharekhan Order API:", SHAREKHAN_NEW_ORDER);

        const response = await axios.post("https://api.sharekhan.com/skapi/services/orders", orderParams, {
            headers: {
                "Content-Type": "application/json",
                // "access-token": "eyJ0eXAiOiJzZWMiLCJhbGciOiJIUzI1NiJ9.eyJqdGkiOiJqYmoxMUpmeDdHVzV6bjFEdWlvOHlLWVpEZGZESWNUWmJlejhQN090d0YvRWdKb3lVaE52UmxDc1Q5UmVoUXBmSlBIVEl2eXdKM3lzL3J3V1UzMVgyT1U0Qlc1Q0wyLzF1b3JxQUlucmhzQUdYR2ZwVVFic1lLTk5RcUxrOFdvMjdsYk12NFRMa2xYbVVEcEpGdnRTNHVuZUk3WDRUOWZBUU16cHVXM0I5OEUvbXZHc1FBNnNmeWd2eGJpTFQrUFMiLCJpYXQiOjE3NjQ2NTAxNzQsImV4cCI6MTc2NDcwMDE5OX0.jU-Dfev5khllid0Z4GaHddfpB84qkNcXN5GRhkfeHN0",
                "access-token": accessToken,
                // "api-key": "o5xhKuqbqNAEmP3H3EXp4P3n9DEL2zDz"
                "api-key": apiKey
            }
        });


        console.log("[STEP 8] Sharekhan API Raw Response:", response.data);

        return res.status(200).json({
            status: true,
            message: "Order Placed Sucessfully",
            data: response.data
        });

        // if (response?.data?.status === "success" || response?.data?.message?.includes("Success")) {
        //     console.log("[STEP 9] Sharekhan Order Placed Successfully ");
        //     return res.status(200).json({
        //         success: true,
        //         message: "Sharekhan Order Placed Successfully",
        //         data: {
        //             ...response.data,
        //             remoteOrderId
        //         }
        //     });
        // } else {
        //     console.warn("[STEP 9] Sharekhan Order Failed ❌", response.data);
        //     return res.status(400).json({
        //         success: false,
        //         data: response.data
        //     });
        // }

    } catch (error) {
        console.error("\n========== SHAREKHAN PLACE ORDER ERROR ==========");
        console.error("Error Message:", error.message);
        if (error.response) console.error("API Response Data:", error.response.data);
        console.error("=================================================\n");

        // return errorResponse(res, error, req.url);
    }
};


const sharekhanModifyOrder = async (req, res) => {
    try {
        console.log("\n========== SHAREKHAN MODIFY ORDER API CALLED ==========\n");

        const userId = req.params.id;
        console.log("[STEP 1] User ID:", userId);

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
            productType
        } = req.body;

        console.log("[STEP 2] Incoming Modify Body:", req.body);

        const requiredFields = [
            "orderId", "customerId", "scripCode", "tradingSymbol",
            "exchange", "transactionType", "quantity"
        ];

        for (const field of requiredFields) {
            if (!req.body[field]) {
                console.error(`[VALIDATION ERROR] Missing required parameter: ${field}`);
                throw new BadRequestError(`Missing required parameter: ${field}`);
            }
        }

        console.log("[STEP 3] Fetching Sharekhan Broker Details...");
        const broker = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "SHAREKHAN" },
            raw: true
        });

        if (!broker) {
            console.error("[ERROR] Sharekhan Account Not Found!");
            throw new NotFoundError("Sharekhan account not found.");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        console.log("[STEP 4] Access Token:", accessToken ? "Available ✅" : "Not Found ❌");

        const remoteModifyId = crypto.randomUUID();
        console.log("[STEP 5] Generated Modify Reference ID:", remoteModifyId);

        const modifyParams = {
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

        console.log("[STEP 6] Final Modify Payload To Sharekhan:", modifyParams);

        console.log("[STEP 7] Calling Sharekhan Modify API:", SHAREKHAN_MODIFY_ORDER_API);

        const response = await axios.post(SHAREKHAN_MODIFY_ORDER_API, modifyParams, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        console.log("[STEP 8] Sharekhan Modify API Response:", response.data);

        if (response?.data?.status === "success" || response?.data?.message?.includes("Success")) {
            console.log("[STEP 9] Sharekhan Order Modified Successfully ✅");
            return res.status(200).json({
                success: true,
                message: "Sharekhan Order Modified Successfully",
                data: {
                    ...response.data,
                    remoteModifyId
                }
            });
        } else {
            console.warn("[STEP 9] Sharekhan Modify Failed ❌", response.data);
            return res.status(400).json({
                success: false,
                data: response.data
            });
        }

    } catch (error) {
        console.error("\n========== SHAREKHAN MODIFY ORDER ERROR ==========");
        console.error("Error Message:", error.message);
        if (error.response) console.error("API Response Data:", error.response.data);
        console.error("=================================================\n");

        return errorResponse(res, error, req.url);
    }
};

const sharekhanCancelOrderByOrderId = async (req, res) => {
    try {
        console.log("\n===== SHAREKHAN CANCEL ORDER API CALLED =====\n");

        const { orderId } = req.body;
        const userID = req.params.id;

        if (!orderId) {
            throw new BadRequestError("Missing required parameter: orderId");
        }

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new BadRequestError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;

        const url = `${SHAREKHAN_CANCEL_ORDER_API}/${orderId}`;

        const response = await axios.post(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        console.log("Sharekhan Cancel Response:", response.data);

        if (response?.data?.status === "SUCCESS" || response?.data?.success === true) {
            return res.status(200).send({
                success: true,
                message: "Order cancelled successfully",
                data: response.data,
            });
        } else {
            return errorResponse(res, 400, "Sharekhan cancel order failed", response.data);
        }

    } catch (error) {
        console.error("Error in sharekhanCancelOrder:", error.response?.data || error.message);
        return errorResponse(res, 500, "Internal Server Error", error.response?.data || error.message);
    }
};


const sharekhanCancelOrder = async (req, res) => {
    try {
        console.log("\n===== SHAREKHAN CANCEL ORDER API CALLED =====\n");

        const userID = req.params.id;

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
            productType
        } = req.body;

        // ----------- Basic Validation -----------
        if (!orderId || !customerId || !scripCode) {
            throw new BadRequestError("Missing required parameters for cancel order");
        }

        // ----------- Fetch Broker Account -----------
        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new BadRequestError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        if (!accessToken) {
            throw new BadRequestError("Missing Sharekhan access token");
        }

        // ----------- API URL -----------
        const url = `${SHAREKHAN_CANCEL_ORDER_API}`;

        // ----------- Request Body as per documentation -----------
        const payload = {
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
            requestType: "CANCEL",
            productType
        };

        console.log("Sharekhan Cancel Order Payload:", payload);

        // ----------- API Call -----------
        const response = await axios.post(url, payload, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        console.log("Sharekhan Cancel Response:", response.data);

        // ----------- Success Logic -----------
        if (response?.data?.status === 200) {
            return res.status(200).send({
                success: true,
                message: "Order cancelled successfully",
                data: response.data,
            });
        }

        return errorResponse(res, 400, "Sharekhan cancel order failed", response.data);

    } catch (error) {
        console.error("Error in sharekhanCancelOrder:", error.response?.data || error.message);
        return errorResponse(res, 500, "Internal Server Error", error.response?.data || error.message);
    }
};


const sharekhanGetOrdersForDay = async (req, res) => {
    try {
        const userID = req.params.id;

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new BadRequestError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;

        if (!customerId) {
            throw new BadRequestError("Customer ID not found for this Sharekhan account");
        }

        const url = `${SHAREKHAN_ORDER_BOOK_API}/${customerId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
            return res.status(200).send({
                success: true,
                message: "Order history retrieved successfully",
                count: response.data.data.length,
                data: response.data.data,
            });
        } else {
            return errorResponse(res, 400, "Failed to retrieve order history", response.data);
        }

    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", error.response?.data || error.message);
    }
};

const sharekhanGetTradesForDay = async (req, res) => {
    try {
        const userID = req.params.id;

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new BadRequestError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;

        if (!customerId) {
            throw new BadRequestError("Customer ID not found for this Sharekhan account");
        }

        const url = `${SHAREKHAN_TRADE_BOOK_API}/${customerId}?reportType=trades`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
            return res.status(200).send({
                success: true,
                message: "Trade history retrieved successfully",
                count: response.data.data.length,
                data: response.data.data,
            });
        } else {
            return errorResponse(res, 400, "Failed to retrieve trade history", response.data);
        }

    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", error.response?.data || error.message);
    }
};

const sharekhanGetOrderHistory = async (req, res) => {
    try {
        const userID = req.params.id;
        const orderId = req.params.orderId;

        if (!orderId) {
            throw new BadRequestError("Order ID is required");
        }

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new BadRequestError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;

        if (!customerId) {
            throw new BadRequestError("Customer ID not found for this Sharekhan account");
        }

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

        return res.status(200).send({
            success: true,
            message: "Order history retrieved successfully",
            orderId,
            totalRecords: filteredHistory.length,
            data: filteredHistory,
        });

    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", error.response?.data || error.message);
    }
};

const sharekhanGetTradesOfOrder = async (req, res) => {
    try {
        const { id: userID, orderId } = req.params;
        const { exchange } = req.query;

        if (!orderId) {
            throw new BadRequestError("Order ID is required");
        }

        if (!exchange) {
            throw new BadRequestError("Exchange is required (Example: exchange=NSE)");
        }

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new BadRequestError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;

        if (!customerId) {
            throw new BadRequestError("Customer ID missing for this Sharekhan account");
        }

        const url = `${SHAREKHAN_ORDER_TRADE_HISTORY_API}/${exchange}/${customerId}/${orderId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
            return res.status(200).send({
                success: true,
                message: "Trades for order retrieved successfully",
                orderId,
                exchange,
                count: response.data.data.length,
                data: response.data.data,
            });
        } else {
            return errorResponse(res, 400, "Failed to retrieve trades for this order", response.data);
        }

    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", error.response?.data || error.message);
    }
};

const sharekhanGetHoldings = async (req, res) => {
    try {
        const userID = req.params.id;

        const broker = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SHAREKHAN" },
            raw: true,
        });

        if (!broker) {
            throw new BadRequestError("Sharekhan account not found for this user");
        }

        const accessToken = broker?.broker_other_details?.accessToken;
        const customerId = broker?.broker_api_credentials?.customerId;

        if (!customerId) {
            throw new BadRequestError("Customer ID not found for this Sharekhan account");
        }

        const url = `${SHAREKHAN_HOLDINGS_API}/${customerId}`;

        const response = await axios.get(url, {
            headers: {
                "Content-Type": "application/json",
                "access-token": accessToken,
                "api-key": apiKey
            },
        });

        if (response?.data?.status === 200 && Array.isArray(response?.data?.data)) {
            return res.status(200).send({
                success: true,
                message: "Holdings retrieved successfully",
                count: response.data.data.length,
                data: response.data.data,
            });
        } else {
            return errorResponse(res, 400, "Failed to retrieve holdings", response.data);
        }

    } catch (error) {
        return errorResponse(res, 500, "Internal Server Error", error.response?.data || error.message);
    }
};







async function sharekhanAutoLogin(creds) {
    const {
        apiKey,
        loginId,
        password,
        totpSecret,
        secretKey,
        versionId,
        state
    } = creds;
    console.log("recived cred as ", creds)
    if (!state) {
        state = "12345";
    }
    if (!versionId) {
        versionId = "1005"
    }

    // STEP 1 → request token
    const { requestToken } = await getSharekhanRequestToken({
        apiKey,
        loginId,
        password,
        totpSecret,
        state,
        versionId
    });
    console.log("recived cred as ", creds)
    console.log("recived ", requestToken)


    // STEP 2 → decode / decrypt
    let decoded =
        versionId === "1005"
            ? requestToken.replace(/-/g, "+").replace(/_/g, "/")
            : requestToken;

    const decrypted = decryptAES(decoded, secretKey);
    const [requestId, customerId] = decrypted.split("|");

    if (!requestId || !customerId) {
        throw new Error("Invalid requestToken");
    }

    // STEP 3 → swap & encrypt
    let encrypted = encryptAES(`${customerId}|${requestId}`, secretKey);

    if (versionId === "1005") {
        encrypted = encrypted
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=/g, "");
    }

    // STEP 4 → generate session
    const tokenResp = await axios.post(SHAREKHAN_ACCESS_TOKEN_URL, {
        apiKey,
        requestToken: encrypted,
        state,
        versionId
    });

    const session = tokenResp?.data?.data;
    if (!session?.token) {
        throw new Error("Sharekhan login failed");
    }

    return {
        accessToken: session.token,
        customerId,
        profile: session,
        tokenGeneratedAt: new Date()
    };
}



const checkSharekhanLoginForUsers = async () => {
    try {
        const allBroker = await dd_broker.findAll({
            where: { broker_name: "SHAREKHAN" },
            raw: true
        });

        for (const broker of allBroker) {
            const userId = broker.reg_id;
            const creds = broker.broker_api_credentials;

            

            if (!creds) {
                console.log("Missing Sharekhan creds:", userId);
                continue;
            }

            let count = 0;

            while (count < 3) {
                try {
                    const session = await sharekhanAutoLogin(creds);

                    await dd_broker.update(
                        {
                            broker_other_details: {
                                ...broker.broker_other_details,
                                accessToken: session.accessToken,
                                customerProfileData: session.profile,
                                customerId: session.customerId,
                               // tokenGeneratedAt: session.tokenGeneratedAt
                            },
                            broker_warning_status: "ACTIVE"
                        },
                        {
                            where: {
                                reg_id: userId,
                                broker_name: "SHAREKHAN"
                            }
                        }
                    );
                    const { shareKhanWebsocketOrderStatus } = require("../../websocket/shareKhanWebsocket/brokerWebSocketController");
                    await shareKhanWebsocketOrderStatus(userId);

                    await create_user_activity(
                        `ShareKhan autologin  successful for user: ${userId}`,
                        userId,
                        {},
                        'Login',
                        1,
                        null,
                        "res"
                    );

                    console.log("Sharekhan auto-login success:", userId);
                    break;

                } catch (err) {
                    console.log(
                        `Sharekhan login failed (${count + 1}) for user ${userId}:`,
                        err.message
                    );

                    if (count === 2) {
                        // optional: email / alert

                        try {
                            const { sendAngelAutoLoginFailedEmail } = require("../angelOneApis/angelOneApiFailureEmail");
                            await sendAngelAutoLoginFailedEmail({
                                userId: broker.reg_id,
                                reason: "Invalid token",
                                moreDescriptive: `${err.message}`,
                                time: new Date(),
                            });
                        } catch (error) {

                        }
                        console.log("Final failure for user:", userId);
                    }

                    count++;
                }
            }
        }
    } catch (err) {
        console.log("Outer Sharekhan auto-login error:", err.message);
    }
};


module.exports = {
    sharekhanCustomerLogin,
    // sharekhanGenerateAccessToken,
    sharekhanPlaceOrder,
    sharekhanModifyOrder,
    sharekhanCancelOrder,
    sharekhanGetOrdersForDay,
    sharekhanGetTradesForDay,
    sharekhanGetTradesOfOrder,
    sharekhanGetHoldings,
    getSharekhanRequestToken,
    checkSharekhanLoginForUsers
    
};


