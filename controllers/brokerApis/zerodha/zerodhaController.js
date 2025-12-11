const { errorResponse, successResponse } = require("../../errorhandler/responseHandler");
const { saveCredsToDB, generateLoginUrl, generateAccessToken, } = require("./zerodhaMethod");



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

        // Save temporary credentials (or update if exists)
        const broker = await dd_broker.create({
            reg_id: userId,
            broker_name: "Zerodha",
            broker_api_credentials: {
                api_key,
                api_secret
            }
        });

        const broker_id = broker.broker_id;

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

        // Step 4: Save tokens
        await dd_broker.update(
            { broker_other_details: tokens },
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

        // Step 6: Response
        // return res.status(200).json({
        //     message: "Zerodha Login Successful",
        //     broker_id,
        //     user_id: session.user_id,
        //     access_token: session.access_token,
        //     public_token: session.public_token
        // });
       return successResponse(res, 200, "Success", { broker_name: "AngelOne" })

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
module.exports = {
    zerodhaCustomerLogin,
    getAccessToken
}