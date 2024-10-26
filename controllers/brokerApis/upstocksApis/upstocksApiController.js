
const { dd_brokers } = require("../../../models/broker/brokerModel");
const { errorResponse, successResponse } = require("../../errorhandler/responseHandler")
const fetch = require('node-fetch');
const { convertToUnits } = require("../../reuse/conversion");
const { fetchMarketQuote } = require("./upstocksApiMethods");
const upstoxLogin = async (req, res) => {

    try {
        const userId = convertToUnits(req.params.id)
        const UPSTOX_URL = 'https://api.upstox.com/v2/login/authorization/token'
        // const clientId = "2f0445be-e159-4ccc-be01-df492b9220aa"
        const code = req.body.code
        const clientId = req.body.client_id
        const clientSecret = req.body.client_secret
        const redirectUri = 'https://dozendiamonds.com'
        const grantType = 'authorization_code'

        const body = new URLSearchParams({
            code: code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            grant_type: grantType
        })

        const options = {
            method: "POST",
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Accept': 'application/json'
            },
            body: body.toString()
        }

        const response = await fetch(UPSTOX_URL, options)
        const data = await response.json();
        console.log("data-broker", data)
        if (response.ok) {
            const isBrokerIdPresent = await dd_brokers.findOne({ where: { broker_reg_id: userId, broker_assigned_user_id: data.user_id }, raw: true })
            // console.log("isBrokerIdPresent", isBrokerIdPresent)
            if (isBrokerIdPresent == null) {
                const brokerDetails = await dd_brokers.create({
                    broker_assigned_user_name: data.user_name,
                    broker_assigned_email: data.email,
                    broker_reg_id: userId,
                    broker_name: data.broker,
                    broker_code: code,
                    broker_client_id: clientId,
                    broker_client_secret: clientSecret,
                    broker_redirect_uri: redirectUri,
                    broker_access_token: data.access_token,
                    broker_extended_token: data.extended_token,
                    broker_assigned_user_id: data.user_id,
                })
                return successResponse(res, 200, "Success", { broker_name: data.broker, })
            }
            else {
                await dd_brokers.update({ broker_access_token: data.access_token, broker_code: code }, { where: { broker_reg_id: userId } })
                return successResponse(res, 200, "Success", { broker_name: data.broker })
            }

        } else {
            // console.log("upstocks login error", data)
            return errorResponse(res, 400, `${data.errors[0].message}`, {
                description: `${data.errors[0].message}`,
                suggestion: "Please try again later or contact support if the issue persists.",
                code: `${data.errors[0].errorCode}`
            })
        }
    } catch (error) {
        // console.log("error from upstocksLogin", error)
        return errorResponse(res, 500, error)
    }
}
const upstoxFetchMarket = async (req, res) => {
    try {

        const regId = convertToUnits(req.params.id)
        const instrument_key = req.body.instrument_key
        const responseData = await fetchMarketQuote(`${instrument_key}`, regId)

        return res.status(200).json(responseData)

    } catch (error) {
        console.log("error", error)
        return errorResponse(res, 500, error)
    }
}
module.exports = { upstoxLogin, upstoxFetchMarket }