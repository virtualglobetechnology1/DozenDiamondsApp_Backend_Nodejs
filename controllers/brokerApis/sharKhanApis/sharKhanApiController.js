// const { SharekhanApi } = require('sharekhan-api');
const { errorResponse, successResponse } = require('../../errorhandler/responseHandler');
const { getSharKhanLoginURL, decryptRequestToken, loginSharekhan } = require('./sharKhanMethods');
function base64UrlEncode(str) {
    return Buffer.from(str, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// Replace these with your actual API credentials
// const API_KEY = 'wrvM5sjXnE1TLkyhYf9VON40Qjaj5XYo';
// const CUSTOMER_ID = 'DARIN2000';
// const REQUEST_TOKEN = 'YOUR_REQUEST_TOKEN';
// const SECRET_KEY = 'YOUR_SECRET_KEY';
// const VERSION_ID = 'YOUR_VERSION_ID';
// const EXCHANGE = 'NC'; // Example exchange code; replace as needed


// // Initialize Sharekhan API instance





const sharKhanCustomerLogin = async (req, res) => {

    try {

        // const loginUrl = await getSharKhanLoginURL()
        const apiKey = req.body.api_key
        const requestToken = req.body.request_token
        const customerId = req.body.customer_id
        const apiSecretKey = req.body.api_secret_key
        const state = '12345'

        const encodedToken = base64UrlEncode(requestToken);
        // const decrypt = await decryptRequestToken(apiSecretKey, requestToken)
        // console.log("decrypt", decrypt)
        const login = await loginSharekhan(apiKey, encodedToken, state)
        // const sharekhan_api = new SharekhanApi({
        //     api_key: apiKey,
        //     customer_id: 3932802,
        // });
        console.log("login", login)
        return successResponse(res, 200, "Success", login)

    } catch (error) {
        console.log("error", error)
        return errorResponse(res, 500, "Server Error", error)
    }
}



module.exports = { sharKhanCustomerLogin }