const axios = require('axios');
const { errorResponse } = require('../../errorhandler/responseHandler');
const { dd_brokers } = require('../../../models/broker/brokerModel');

const getUpstocksAuth = async (clientId, res) => {
    try {
        const redirectUrl = "https://dozendiamonds.com";
        const url = `https://api.upstox.com/v2/login/authorization/dialog?response_type=code&client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUrl)}`;
        // const url = `https://api.upstox.com/v2/login/authorization/dialog?response_type=code&client_id=2f0445be-e159-4ccc-be01-df492b9220aa&redirect_uri=https://dozendiamonds.com`;

        const config = {
            method: 'get',
            maxBodyLength: Infinity,
            url: url,
            headers: {
                // Add any headers if needed
            }
        };
        const response = await axios(config);

        // Log the response data
        // console.log("Response Data:", JSON.stringify(response.data));

        const data = JSON.stringify(response.data)
        return data
    } catch (error) {
        console.error("Error fetching the Upstox authorization:", error);

        return errorResponse(res, 500, error)
    }
};

const fetchMarketQuote = async (instrumentKeys, regId) => {

    const url = `https://api.upstox.com/v2/market-quote/ltp?instrument_key=${instrumentKeys}`;

    try {
        const brokerAccessToken = await dd_brokers.findOne({ where: { broker_reg_id: regId }, raw: true })
        // console.log("brokerAccessToken", brokerAccessToken.broker_access_token)
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                Authorization: `Bearer eyJ0eXAiOiJKV1QiLCJrZXlfaWQiOiJza192MS4wIiwiYWxnIjoiSFMyNTYifQ.eyJzdWIiOiI3RkFUTk4iLCJqdGkiOiI2NzFiNjEyYjdhMzRmNjNlMDNhOTkyMzEiLCJpc011bHRpQ2xpZW50IjpmYWxzZSwiaWF0IjoxNzI5ODQ3NTk1LCJpc3MiOiJ1ZGFwaS1nYXRld2F5LXNlcnZpY2UiLCJleHAiOjE3Mjk4OTM2MDB9.rOyYtsYP3bZU6hJjxgt57kW_wi8ESYAOAZOP6W2PHQM`,
                Accept: 'application/json'
            }
        });

        if (!response.ok) {

            throw new Error(`Error fetching market quote: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        return data
    } catch (error) {
        console.error(error);
    }
};




module.exports = { getUpstocksAuth, fetchMarketQuote };
