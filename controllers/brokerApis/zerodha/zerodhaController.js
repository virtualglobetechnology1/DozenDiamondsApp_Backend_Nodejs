const { errorResponse, successResponse } = require("../../errorhandler/responseHandler");
const { saveCredsToDB, generateLoginUrl, generateAccessToken, } = require("./zerodhaMethod");

const { dd_user_account_details } = require("../../../models/userAcount/userAccountModel");
const { dd_recent_run } = require("../../../models/recentRun/recentRunModel");

const { KiteConnect } = require("kiteconnect");
// const { errorResponse } = require("../../errorhandler/responseHandler");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");

const zerodhaCustomerLogin = async (req, res) => {
    try {
        const userId = req.params.id;
        const { api_key, api_secret, request_token } = req.body;

        // Validate inputs
        if (!api_key || !api_secret || !request_token) {
            return res.status(400).json({
                message: "api_key, api_secret, and request_token are required",
            });
        }


        // Step 1: Create KiteConnect instance
        const kc = new KiteConnect({ api_key });

        // Step 2: Generate session using request_token
        const session = await kc.generateSession(request_token, api_secret);

        // Step 3: Validate access token
        if (!session.access_token) {
            return res.status(400).json({
                message: "Failed to generate access token",
            });
        }

        const tokens = {
            access_token: session.access_token,
            public_token: session.public_token,
            api_key,
            api_secret
        };
        const existingBroker = await dd_broker.findOne({
            where: { reg_id: userId, broker_name: "Zerodha" },
            raw: true,
        });

        if (!existingBroker) {
            // Save temporary credentials (or update if exists)
            const broker = await dd_broker.create({
                reg_id: userId,
                broker_name: "Zerodha",
                broker_api_credentials: {
                    api_key,
                    api_secret
                },
                broker_warning_status: "ACTIVE",
            });

            const broker_id = broker.broker_id;

            // Step 4: Save tokens
            await dd_broker.update(
                {
                    broker_other_details: tokens,
                    broker_warning_status: "ACTIVE"
                },
                {
                    where: {
                        broker_id,
                        broker_name: "Zerodha"
                    }
                }
            );

            // Step 5: Link broker to user
            await dd_user_configurations.update(
                { broker_id },
                { where: { reg_id: userId } }
            );
        } else {
            const broker_id = existingBroker.broker_id;
            await dd_broker.update(
                {
                    broker_other_details: tokens,
                    broker_warning_status: "ACTIVE"
                },
                {
                    where: {
                        broker_id,
                        broker_name: "Zerodha"
                    }
                }
            );

            // Step 5: Link broker to user
            await dd_user_configurations.update(
                { broker_id },
                { where: { reg_id: userId } }
            );
        }

        const cashInfo = await kc.getMargins();

        console.log("balance from  zerodha ", cashInfo);

        const currentCashBalance = cashInfo.equity?.available?.live_balance || 0

        if (cashInfo !== undefined) {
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
            }
        }

        // .available.cash

        // Step 6: Response
        // return res.status(200).json({
        //     message: "Zerodha Login Successful",
        //     broker_id,
        //     user_id: session.user_id,
        //     access_token: session.access_token,
        //     public_token: session.public_token
        // });
        return successResponse(res, 200, "Success", { broker_name: "Zerodha" })

    } catch (error) {
        console.log("Error in login:", error);
        return errorResponse(res, 500, "Login failed");
    }
};


const getAccessToken = async (req, res) => {
    try {
        const { request_token, broker_id } = req.query
        console.log("Request token:", request_token);
        console.log("Redirect Params:", broker_id);

        if (!request_token || !broker_id) {
            return res.status(400).json({ message: "Missing request_token or state" });
        }

        const session = await generateAccessToken(broker_id, request_token)
        const redisData = {
            userId : session.user_id,
            broker: "ZERODHA"
        };

        const redisKey = `userId:${session.user_id}`;

        await redis.set(redisKey,JSON.stringify(redisData))

        return res.status(200).json({
            message: "Login successful",
            access_token: session.access_token,
            user_id: session.user_id,
        });

    } catch (error) {
        console.error(error);
        return errorResponse(res, 400, "Server Error")
    }
}

async function getKiteInstance(userID) {
    const accessToken = await dd_broker.findOne({
        where: {
            reg_id: userID,
            broker_name: "Zerodha"
        },
        raw: true
    })

    if (!accessToken) {
        throw new Error("Access token not found for user");
    }

    const kc = new KiteConnect({ api_key: accessToken.broker_api_credentials.api_key });
    kc.setAccessToken(accessToken.broker_other_details.access_token);

    return kc;
}

async function getZerodhaOrderBookController(req, res) {
    try {
        const userId = req.params.id
        const kc = await getKiteInstance(userId);
        const orderBook = await kc.getOrders();
        // console.log("Zerodha Order Book Response: ", orderBook);
        return res.status(200).json(orderBook);
    } catch (error) {
        return res.status(500).json({ error: error?.message });
    }
}

const zerodhaCancelOrderController = async (req, res) => {
    try {
        const orderid = req.body.orderid;
        const userId = req.params.id
        const kc = await getKiteInstance(userId);
        const variety = "regular";

        const response = await kc.cancelOrder(variety, orderid)
        return res.status(200).json(response);
    } catch (error) {
        return res.status(500).json({ error: error?.message });

    }
}


module.exports = {
    zerodhaCustomerLogin,
    getAccessToken,
    getZerodhaOrderBookController,
    zerodhaCancelOrderController
}