const axios = require('axios');
const { errorResponse } = require('../../errorhandler/responseHandler');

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

module.exports = { getUpstocksAuth };
