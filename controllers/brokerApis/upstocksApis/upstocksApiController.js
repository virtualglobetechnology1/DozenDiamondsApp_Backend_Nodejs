const { dd_brokers, dd_broker } = require("../../../models/broker/brokerModel");
// const { dd_broker, dd_user_configurations } = require("../../models/brokerModel");
const {
  errorResponse,
  successResponse,
} = require("../../errorhandler/responseHandler");
const fetch = require("node-fetch");
// const { convertToUnits } = require("../../reuse/conversion");
const { fetchMarketQuote, generateLoginUrl, saveCredsToDB, generateAccessToken } = require("./upstocksApiMethods");
const { dd_user_configurations } = require("../../../util/associations");
const { UPSTOX_REDIRECT_URL } = require("./upstoxApisConstant");
// const upstoxLogin = async (req, res) => {
//   try {
//     const userId = req.params.id;
//     const UPSTOX_URL = "https://api.upstox.com/v2/login/authorization/token";
//     // const clientId = "2f0445be-e159-4ccc-be01-df492b9220aa"
//     const code = req.body.code;
//     const clientId = req.body.client_id;
//     const clientSecret = req.body.client_secret;
//     const redirectUri = "https://dozendiamonds.com";
//     const grantType = "authorization_code";

//     const body = new URLSearchParams({
//       code: code,
//       client_id: clientId,
//       client_secret: clientSecret,
//       redirect_uri: redirectUri,
//       grant_type: grantType,
//     });

//     const options = {
//       method: "POST",
//       headers: {
//         "Content-Type": "application/x-www-form-urlencoded",
//         Accept: "application/json",
//       },
//       body: body.toString(),
//     };

//     const response = await fetch(UPSTOX_URL, options);
//     const data = await response.json();
//     // console.log("data-broker", data)
//     if (response.ok) {
//       // const isBrokerIdPresent = await dd_brokers.findOne({ where: { broker_reg_id: userId, broker_assigned_user_id: data.user_id }, raw: true })
//       const isBrokerIdPresent = await dd_broker.findOne({
//         where: { reg_id: userId, broker_name: "UPSTOX" },
//         raw: true,
//       });

//       // console.log("isBrokerIdPresent", isBrokerIdPresent)
//       if (isBrokerIdPresent == null) {
//         // const brokerDetails = await dd_brokers.create({
//         //     broker_assigned_user_name: data.user_name,
//         //     broker_assigned_email: data.email,
//         //     broker_reg_id: userId,
//         //     broker_name: data.broker,
//         //     broker_code: code,
//         //     broker_client_id: clientId,
//         //     broker_client_secret: clientSecret,
//         //     broker_redirect_uri: redirectUri,
//         //     broker_access_token: data.access_token,
//         //     broker_extended_token: data.extended_token,
//         //     broker_assigned_user_id: data.user_id,
//         // })

//         const brokerDetail = await dd_broker.create({
//           broker_name: data.broker,
//           reg_id: userId,
//           broker_api_credentials: {
//             broker_code: code,
//             broker_client_id: clientId,
//             broker_client_secret: clientSecret,
//             broker_redirect_uri: redirectUri,
//           },
//           broker_other_details: data,
//         });

//         // console.log("brokerDetail", brokerDetail.dataValues.broker_id)
//         //update in user configuration tabel which broker customer selected
//         const isBrokerIdUpdated = await dd_user_configurations.update(
//           { broker_id: brokerDetail.dataValues.broker_id },
//           { where: { reg_id: userId } }
//         );

//         console.log("isBrokerIdUpdated", isBrokerIdUpdated);
//         return res
//           .status(200)
//           .send({
//             status: true,
//             message: "Success",
//             data: { broker_name: data.broker },
//           });
//         // return successResponse(res, 200, "Success", { broker_name: data.broker, })
//       } else {
//         // await dd_brokers.update({ broker_access_token: data.access_token, broker_code: code }, { where: { broker_reg_id: userId } })
//         await dd_broker.update(
//           {
//             broker_api_credentials: {
//               broker_code: code,
//               broker_client_id: clientId,
//               broker_client_secret: clientSecret,
//               broker_redirect_uri: redirectUri,
//             },
//             broker_other_details: data,
//           },
//           { where: { reg_id: userId } }
//         );
//         // return successResponse(res, 200, "Success", { broker_name: data.broker })
//         return res
//           .status(200)
//           .send({
//             status: true,
//             message: "Success",
//             data: { broker_name: data.broker },
//           });
//       }
//     } else {
//       // console.log("upstocks login error", data)
//       // return errorResponse(res, 400, `${data.errors[0].message}`, {
//       //     description: `${data.errors[0].message}`,
//       //     suggestion: "Please try again later or contact support if the issue persists.",
//       //     code: `${data.errors[0].errorCode}`
//       // })
//       return res.status(400).json({ error: `${data.errors[0].message}` });
//     }
//   } catch (error) {
//     // console.log("error from upstocksLogin", error)
//     // return errorResponse(res, 500, error)
//     return res.status(500).json({ error: error });
//   }
// };

const upstoxLogin = async (req, res) => {
  try {

    console.log("req.body", req.body)
    const userId = req.params.id;
    const redirect_uri = "http://localhost:3000/api/v1/upstox/callback"

    const { client_id, client_secret } = req.body

    if (!client_id || !redirect_uri) {
      return res.status(400).json({ message: "client_id and redirect_uri are required" });
    }

    const broker_id = await saveCredsToDB(userId, client_id, client_secret ,redirect_uri)

    const loginUrl = await generateLoginUrl(broker_id, redirect_uri)

    console.log(loginUrl);
    console.log("Here is broker ID ", broker_id);

    return res.status(200).json({
      message: "Login URL generated",
      broker_id,
      login_url: loginUrl,
    });

  } catch (error) {
    console.log("error", error);

    return res.status(500).json({ error: error });
  }
}

const getAccessToken = async (req, res) => {
  try {
    const { code, state } = req.query
    console.log("Request token:", code);
    console.log("Redirect Params:", state);
    if (!code || !state) {
      return res.status(400).json({ message: "Missing code or state" });
    }

     const session = await generateAccessToken(state, code)
     return res.status(200).json({
            message: "Login successful",
            access_token: session.access_token,
            user_id: session.user_id,
        });

  } catch (error) {
    console.log("error", error);

    return res.status(500).json({ error: error });
  }
}
const upstoxFetchMarket = async (req, res) => {
  try {
    const regId = req.params.id;
    const instrument_key = req.body.instrument_key;
    const responseData = await fetchMarketQuote(`${instrument_key}`, regId);

    return res.status(200).json(responseData);
  } catch (error) {
    console.log("error", error);

    return res.status(500).json({ error: error });
  }
};

const upstoxHolding = async (req, res) => {
  try {
    const { id } = req.params;
    const brokerDetails = await dd_broker.findOne({
      where: { reg_id: id, broker_name: "UPSTOX" },
      raw: true,
    });

    const UPSTOX_URL = "https://api.upstox.com/v2/portfolio/long-term-holdings";
    const options = {
      method: "GET",
      headers: {
        Authorization: `Bearer ${JSON.parse(brokerDetails?.broker_other_details)?.access_token
          }`,
        Accept: "application/json",
      },
    };
    const response = await fetch(UPSTOX_URL, options);
    const data = await response.json();
    console.log("response", data);

    return res.status(200).json(data);
  } catch (error) {
    console.log("error", error);

    return res.status(500).json({ error: error });
  }
};

const upstoxShortPositions = async (req, res) => {
  try {
    const { id } = req.params;
    const brokerDetails = await dd_broker.findOne({
      where: { reg_id: id, broker_name: "UPSTOX" },
      raw: true,
    });
    const UPSTOX_URL =
      "https://api.upstox.com/v2/portfolio/short-term-positions";
    const options = {
      method: "GET",
      headers: {
        Authorization: `Bearer ${JSON.parse(brokerDetails?.broker_other_details)?.access_token
          }`,
        Accept: "application/json",
      },
    };
    const response = await fetch(UPSTOX_URL, options);
    const data = await response.json();
    console.log("response", data);
    return res.status(200).json(data);
  } catch (error) {
    console.log("error", error);
    return res.status(500).json({ error: error });
  }
};

const upstoxConvertPosition = async (req, res) => {
  try {
    const { id } = req.params;
    const brokerDetails = await dd_broker.findOne({
      where: { reg_id: id, broker_name: "UPSTOX" },
      raw: true,
    });
    const {
      instrument_token,
      new_product,
      old_product,
      transaction_type,
      quantity,
    } = req.body;
    const UPSTOX_URL = "https://api.upstox.com/v2/portfolio/convert-position";
    const body = new URLSearchParams({
      instrument_token: instrument_token,
      new_product: new_product,
      old_product: old_product,
      transaction_type: transaction_type,
      quantity: quantity,
    });
    const options = {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${JSON.parse(brokerDetails?.broker_other_details)?.access_token
          }`,
        Accept: "application/json",
      },
      body: body.toString(),
    };
    const response = await fetch(UPSTOX_URL, options);
    const data = await response.json();

    return res.status(200).json(data);
  } catch (error) {
    console.log("error", error);
    return res.status(500).json({ error: error });
  }
};
module.exports = {
  upstoxLogin,
  upstoxFetchMarket,
  upstoxHolding,
  upstoxShortPositions,
  upstoxConvertPosition,
  getAccessToken
};
