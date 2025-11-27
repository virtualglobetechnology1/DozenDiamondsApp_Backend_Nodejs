
const Redis = require("ioredis");
const { errorResponse, successResponse } = require("../../errorhandler/responseHandler");
const { saveCredsToDB, generateLoginUrl, generateAccessToken, } = require("./zerodhaMethod");
const { redisOptions } = require("../../../util/redisConfig");

const redis = new Redis(redisOptions);
const zerodhaCustomerLogin = async (req, res) => {
    try {
        const userId = req.params.id
        const { api_key, api_secret } = req.body

        if (!api_key || !api_secret) {
            return res.status(400).json({ message: "api_key and api_secret are required" });
        }

        const broker_id = await saveCredsToDB(userId, api_key, api_secret)

        const loginUrl = await generateLoginUrl(broker_id)

        console.log(loginUrl);
        console.log("Here is broker ID ", broker_id);

        return res.status(200).json({
            message: "Login URL generated",
            broker_id,
            login_url: loginUrl,
        });
        
    } catch (error) {
        console.log(error)
        return errorResponse(res, 500, "Data not found")
    }
}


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