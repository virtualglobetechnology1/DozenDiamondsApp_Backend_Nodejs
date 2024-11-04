

const { dd_broker } = require("../../../models/broker/brokerModel")
const { dd_user_configurations } = require("../../../util/associations")
const { errorResponse, successResponse } = require("../../errorhandler/responseHandler")
const { convertToUnits } = require("../../reuse/conversion")
const { generateIciciSecuritySession, getMarketPrice, getMarketQuotes, getIciciCustomerDetailsViaApis } = require("./iciciSecuritiesApiMethods")
const iciciCustomerLogin = async (req, res) => {

    try {

        const userId = convertToUnits(req.params.id)
        const apiKey = req.body.api_key
        const apiSecret = req.body.api_secret_key
        const sessionKey = req.body.api_session_key

        const iciciCustomerDetails = await generateIciciSecuritySession(apiKey, apiSecret, sessionKey)

        console.log("iciciCustomerDetails", iciciCustomerDetails)
        if (iciciCustomerDetails.statusCode == 400) {
            return errorResponse(res, iciciCustomerDetails.statusCode, `${iciciCustomerDetails.errorMessage}`, {
                description: `${iciciCustomerDetails.errorMessage}`,
                suggestion: "Please try again later or contact support if the issue persists.",
                code: "N-A"
            })
        }
        console.log()
        if (iciciCustomerDetails.Status == 200) {
            const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "ICICI" }, raw: true })
            console.log("isBrokerIdPresent", isBrokerIdPresent)
            if (isBrokerIdPresent == null) {

                const brokerDetail = await dd_broker.create({
                    broker_name: iciciCustomerDetails.Success.idirect_user_name,
                    reg_id: userId,
                    broker_api_credentials: {
                        api_key: apiKey,
                        api_secret_key: apiSecret,
                        api_session_key: sessionKey
                    },
                    broker_other_details: iciciCustomerDetails.Success
                })

                // console.log("brokerDetail", brokerDetail.dataValues.broker_id)
                //update in user configuration tabel which broker customer selected 
                const isBrokerIdUpdated = await dd_user_configurations.update({ broker_id: brokerDetail.dataValues.broker_id }, { where: { reg_id: userId } })

                console.log("isBrokerIdUpdated", isBrokerIdUpdated)
                return successResponse(res, 200, "Success", { broker_name: "ICICI", })
            }
            else {
                await dd_broker.update({
                    broker_api_credentials: {
                        api_key: apiKey,
                        api_secret_key: apiSecret,
                        api_session_key: sessionKey
                    },
                    broker_other_details: customerDetailsResponse.Success
                }, { where: { reg_id: userId } })
                return successResponse(res, 200, "Success", { broker_name: "ICICI" })
            }

        }
        // return successResponse(res, 200, "Success", iciciCustomerDetails.Success)
    } catch (error) {
        return errorResponse(res, 500, "Server Error", error)
    }
}

const fetchStockPriceUsingIciciBroker = async (req, res) => {

    try {

        const userId = convertToUnits(req.params.id)

        const sessionKey = req.body.api_session_key
        const stockCode = req.body.stock_code        // e.g., "RELIANCE"
        const exchangeCode = req.body.exchange
        const apiKey = "6u621b5$5033c4(3cL91Y729&H54810x"
        const appSecret = "9187+27D1F$905TI49&BN20669622FS!"
        // const result = await getMarketPrice(sessionKey, stockCode, exchangeCode, apiKey)
        const iciciCustomerDetails = await getIciciCustomerDetailsViaApis(sessionKey, apiKey, appSecret,)

        console.log("iciciCustomerDetails", iciciCustomerDetails.Success.session_token)
        const sessionToken = iciciCustomerDetails.Success.session_token
        // const result = await getMarketQuotes(sessionToken, stockCode, exchangeCode, apiKey, appSecret)

        var axios = require('axios');
        var data = JSON.stringify({
            "stock_code": "CNXBAN",
            "exchange_code": "NFO",
            "expiry_date": "2022-05-26T06:00:00.000Z",
            "product_type": "Futures",
            "right": "Others",
            "strike_price": "0"
        });

        //checksum computation:
        var crypto = require('crypto');

        var secret_key = appSecret;
        var time_stamp = new Date().getTime().toString();
        var data = JSON.stringify(req.body); // 'body' is the body of the current request
        var rawChecksum = time_stamp + '\r\n' + data;
        var appkey = apiKey
        var checksum = crypto.createHmac('sha256', secret_key).update(rawChecksum);

        // to base64
        checksum.digest('base64');

        var config = {
            method: 'get',
            url: 'https://api.icicidirect.com/breezeapi/api/v1/quotes',
            headers: {
                'Content-Type': 'application/json',
                'X-Checksum': 'token ' + checksum,
                'X-Timestamp': time_stamp,
                'X-AppKey': appkey,
                'X-SessionToken': sessionToken
            },
            data: data
        };

        axios(config)
            .then(function (response) {
                console.log(JSON.stringify(response.data));
            })
            .catch(function (error) {
                console.log(error);
            });

        return successResponse(res, 200, "Success", result)
    } catch (error) {

        return errorResponse(res, 500, "Server Error", error)
    }
}


module.exports = { iciciCustomerLogin, fetchStockPriceUsingIciciBroker }