const { successResponse, errorResponse } = require("../../errorhandler/responseHandler")
const { getKotakNeoAuthToken, validateLogin } = require("./kotakNeoApiMethods")

const kotakNeoCustomerLogin = async (req, res) => {

    try {

        const clientId = req.body.client_id
        const clientPassword = req.body.client_password
        const clientMobileNumber = req.body.client_number
        // const accessToken = await getKotakNeoAuthToken(clientId, clientPassword)
        const result = await validateLogin(clientMobileNumber, clientPassword)

        return successResponse(res, 200, "Success", result)
    } catch (error) {

        return errorResponse(res, 500, error)
    }
}

module.exports = { kotakNeoCustomerLogin }