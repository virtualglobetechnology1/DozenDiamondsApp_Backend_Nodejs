const { dd_broker, dd_brokers } = require("../../../models/broker/brokerModel")
const { dd_user_configurations } = require("../../../util/associations")

const { successResponse, errorResponse } = require("../../errorhandler/responseHandler")
const { convertToUnits } = require("../../reuse/conversion")
const { getKotakNeoAccessToken, validateLogin, kotakViewTokenStep1, kotakGenerateOtpStep2 } = require("./kotakNeoApiMethods")

// const kotakNeoCustomerLogin = async (req, res) => {

//     try {

//         const clientId = req.body.client_id
//         const clientPassword = req.body.client_password
//         const clientApiPassword = req.body.client_api_password
//         const clientMobileNumber = req.body.client_number
//         const curlString = req.body.c_URL
//         const authMatch = curlString.match(/-H Authorization:\s+Basic\s+([^\s]+)/);
//         const userId = convertToUnits(req.params.id)

//         if (authMatch) {
//             let authToken = authMatch[1];
//             console.log("authToken compare:", authToken == "OVpoQ1lKM2VzUE5OaXR1d2JqbkMzUWRGSXQwYTpQTl9al91U0tQdExZRkZFbFRmcTRRVUJXYjRh");
//             console.log("Authorization Token:", authToken);
//             authToken = `Basic ${authToken}`
//             const accessToken = await getKotakNeoAccessToken(clientId, clientApiPassword, authToken)

//             console.log("accessToken", accessToken.access_token)
//             const getViewToken = await kotakViewTokenStep1(clientMobileNumber, clientPassword, accessToken.access_token)

//             console.log("getViewToken", getViewToken)
//             const getGeneratedOtp = await kotakGenerateOtpStep2(getViewToken.data.token, accessToken.access_token)

//             const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "KOTAK" }, raw: true })
//             // console.log("isBrokerIdPresent", isBrokerIdPresent)
//             if (isBrokerIdPresent == null) {
//                 const brokerDetail = await dd_broker.create({
//                     broker_name: "KOTAK",
//                     reg_id: userId,
//                     broker_api_credentials: {
//                         clientId: req.body.client_id,
//                         client_password: req.body.client_password,
//                         client_api_password: req.body.client_api_password,
//                         client_number: req.body.client_number,
//                         c_URL: req.body.c_URL,
//                         authMatch: authToken,

//                     },
//                     broker_other_details: {
//                         sid: getViewToken.data.sid,
//                         rid: getViewToken.data.rid,
//                         greetingName: getViewToken.data.greetingName,
//                         sub_id: getGeneratedOtp.sub_id,
//                         token: getViewToken.data.token,
//                         accessToken: accessToken.access_token
//                     }
//                 })

//                 // console.log("brokerDetail", brokerDetail.dataValues.broker_id)
//                 //update in user configuration tabel which broker customer selected 
//                 const isBrokerIdUpdated = await dd_user_configurations.update({ broker_id: brokerDetail.dataValues.broker_id }, { where: { reg_id: userId } })

//                 // console.log("isBrokerIdUpdated", isBrokerIdUpdated)
//                 return successResponse(res, 200, "Success", { broker_name: "KOTAK", })
//             }
//             else {
//                 // await dd_brokers.update({ broker_access_token: data.access_token, broker_code: code }, { where: { broker_reg_id: userId } })
//                 await dd_broker.update({
//                     broker_api_credentials: {
//                         clientId: req.body.client_id,
//                         client_password: req.body.client_password,
//                         client_api_password: req.body.client_api_password,
//                         client_number: req.body.client_number,
//                         c_URL: req.body.c_URL,
//                         authMatch: authToken,

//                     },
//                     broker_other_details: {
//                         sid: getViewToken.data.sid,
//                         rid: getViewToken.data.rid,
//                         greetingName: getViewToken.data.greetingName,
//                         sub_id: getGeneratedOtp.sub_id,
//                         token: getViewToken.data.token,
//                         accessToken: accessToken.access_token
//                     }
//                 }, { where: { reg_id: userId, broker_name: "KOTAK", } })
//                 // return successResponse(res, 200, "Success", { broker_name: data.broker })
//             }
//             let result = {
//                 sid: getViewToken.data.sid,
//                 rid: getViewToken.data.rid,
//                 greetingName: getViewToken.data.greetingName,
//                 sub_id: getGeneratedOtp.sub_id,
//                 token: getViewToken.data.token,
//                 accessToken: accessToken.access_token
//             }
//             return successResponse(res, 200, "Success", result)
//         } else {
//             console.log("Authorization Token not found.");
//             return successResponse(res, 400, "Authorization Token not found.", {})
//         }
//         //2841
//         // const result = await validateLogin(clientMobileNumber, clientPassword)
//     } catch (error) {
//         console.log("error", error)
//         return errorResponse(res, 500, error)
//     }
// }

const kotakNeoCustomerLogin = async (req, res) => {
    try {
       
      const consumerKey = req.body.consumerKey
      const consumerSecret = req.body.consumerSecret
      const username = req.body.username
      const password = req.body.password    
      const credentials = `${consumerKey}:${consumerSecret}`;
      const base64Credentials = Buffer.from(credentials).toString('base64');
      const headers = {
        'Authorization': `Basic ${base64Credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      };
      const url = 'https://napi.kotaksecurities.com/oauth2/token';
      const body = new URLSearchParams({
        grant_type: 'password',
        username: `${username}`,
        password: `${password}`
      });
      const response = await fetch(url, {
        method: 'POST',
        headers: headers,
        body: body
      });
      const data = await response.json();
     console.log("data", data);
     
        return successResponse(res, 200, "Success", {
            accessToken: data
        })
    } catch (error) {
        console.log("error", error)
        return errorResponse(res, 500, error)
    }
}




module.exports = { kotakNeoCustomerLogin }