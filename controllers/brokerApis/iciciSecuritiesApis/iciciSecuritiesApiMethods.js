const { dd_brokers, dd_broker } = require('../../../models/broker/brokerModel');
const { successResponse, errorResponse } = require('../../errorhandler/responseHandler');
const { errorLogger } = require('../../logs/errorLogger');
const fetch = require('node-fetch');
const BreezeConnect = require('breezeconnect').BreezeConnect;
const axios = require('axios');
const crypto = require('crypto');
// const appKey = "6u621b5$5033c4(3cL91Y729&H54810x";
// const appSecret = "9187+27D1F$905TI49&BN20669622FS!";


const generateIciciSecuritySession = async (appKey, appSecret, sessionKey) => {

    try {

        const breeze = new BreezeConnect({ "appKey": appKey });

        // console.log("breeze", breeze)

        //Obtain your session key from https://api.icicidirect.com/apiuser/login?api_key=YOUR_API_KEY
        //Incase your api-key has special characters(like +,=,!) then encode the api key before using in the url as shown below.
        const encodedApiKey = encodeURI(appKey);
        const loginUrl = `https://api.icicidirect.com/apiuser/login?api_key=${encodedApiKey}`;

        console.log("Login URL:", loginUrl);

        //Generate Session
        const sessionResponse = await breeze.generateSession(appSecret, sessionKey);
        console.log("Session generated successfully:", sessionResponse);
        const customerDetailsResponse = await getIciciCustomerDetails(appKey, sessionKey)
        // apiCalls()
        // function apiCalls() {
        //     breeze.getFunds().then(function (resp) {
        //         console.log("Final Response");
        //         console.log(resp);
        //     });
        // }

        return customerDetailsResponse
    } catch (error) {
        console.log("error", error)
        return { statusCode: 400, errorMessage: error }
    }
}

const getIciciCustomerDetails = async (appKey, sessionKey) => {
    try {
        const breeze = new BreezeConnect({ "appKey": appKey });
        const data = await breeze.getCustomerDetails(sessionKey);

        // console.log(data);

        return data


    } catch (error) {
        console.error("Error fetching customer details:", error);
    }
};

const getMarketPrice = async (sessionKey, stockCode, exchange, appKey) => {

    try {
        const breeze = new BreezeConnect({ "appKey": appKey });
        const response = await breeze.getQuotes({
            stockCode: `${stockCode}`,
            exchangeCode: `${exchange}`
        });
        console.log("Market Price Data:", response);
        return response;

    } catch (error) {

        console.error("Error fetching market price:", error.message || error);
        // return null;
    }
}



const getMarketQuotes = async (sessionToken, stockCode, exchange, appKey, appSecret) => {
    try {

        var axios = require('axios');
        var data = JSON.stringify({
            "stock_code": "RELIANCE",
            "exchange_code": "NSE",

        });

        //checksum computation:
        var crypto = require('crypto');

        var secret_key = appSecret;
        var time_stamp = new Date().getTime().toString();
        var data = JSON.stringify(req.body); // 'body' is the body of the current request
        var rawChecksum = time_stamp + '\r\n' + data;
        var appkey = appKey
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

    } catch (error) {
        console.error("Error fetching market quotes:", error.message);

    }
};

const getIciciCustomerDetailsViaApis = async (sessionToken, appKey, apiSecretKey) => {
    try {
        // Define request data
        const data = {
            "SessionToken": sessionToken,
            "AppKey": appKey
        };

        // Convert data to JSON string
        const jsonData = JSON.stringify(data);

        // Compute checksum
        const timeStamp = new Date().getTime().toString();
        const rawChecksum = `${timeStamp}\r\n${jsonData}`;
        const checksum = crypto.createHmac('sha256', apiSecretKey)
            .update(rawChecksum)
            .digest('base64');

        // Configure the API request
        const config = {
            method: 'get', // Change to POST
            url: 'https://api.icicidirect.com/breezeapi/api/v1/customerdetails',
            headers: {
                'Content-Type': 'application/json',
                'X-Checksum': checksum,
                'X-Timestamp': timeStamp,
                'X-AppKey': appKey
            },
            data: jsonData // Attach the request data
        };

        // Make the API call
        const response = await axios(config);
        console.log("Customer Details Response:", response.data);
        return response.data; // Return the response for further processing

    } catch (error) {
        console.error("Error fetching customer details:", error.response ? error.response.data : error.message);
        throw error; // Propagate the error
    }
};

module.exports = { generateIciciSecuritySession, getIciciCustomerDetails, getMarketPrice, getMarketQuotes, getIciciCustomerDetailsViaApis }