const { successResponse, errorResponse } = require("../../errorhandler/responseHandler")
const { getKotakNeoAccessToken, validateLogin, kotakViewTokenStep1, kotakGenerateOtpStep2 } = require("./kotakNeoApiMethods")

const kotakNeoCustomerLogin = async (req, res) => {

    try {

        const clientId = req.body.client_id
        const clientPassword = req.body.client_password
        const clientApiPassword = req.body.client_api_password
        const clientMobileNumber = req.body.client_number
        const curlString = req.body.c_URL
        const authMatch = curlString.match(/-H Authorization:\s+Basic\s+([^\s]+)/);

        if (authMatch) {
            let authToken = authMatch[1];
            console.log("authToken compare:", authToken == "OVpoQ1lKM2VzUE5OaXR1d2JqbkMzUWRGSXQwYTpQTl9al91U0tQdExZRkZFbFRmcTRRVUJXYjRh");
            console.log("Authorization Token:", authToken);
            authToken = `Basic ${authToken}`
            const accessToken = await getKotakNeoAccessToken(clientId, clientApiPassword, authToken)

            console.log("accessToken", accessToken.access_token)
            const getViewToken = await kotakViewTokenStep1(clientMobileNumber, clientPassword, accessToken.access_token)

            console.log("getViewToken", getViewToken)
            const getGeneratedOtp = await kotakGenerateOtpStep2(getViewToken.data.token, accessToken.access_token)

            let result = {
                sid: getViewToken.data.sid,
                rid: getViewToken.data.rid,
                greetingName: getViewToken.data.greetingName,
                sub_id: getGeneratedOtp.sub_id,
                token: getViewToken.data.token,
                accessToken: accessToken.access_token
            }
            return successResponse(res, 200, "Success", result)
        } else {
            console.log("Authorization Token not found.");
        }
        //2841
        // const result = await validateLogin(clientMobileNumber, clientPassword)


    } catch (error) {

        console.log("error", error)
        return errorResponse(res, 500, error)
    }
}

module.exports = { kotakNeoCustomerLogin }