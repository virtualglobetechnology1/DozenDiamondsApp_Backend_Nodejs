
const crypto = require("crypto");
const { dd_broker } = require("../../../models/broker/brokerModel");

const fetchFromAPI = async (method, url, headers, requestBody) => {
    try {
        const response = await fetch(url, {
            method,
            headers,
            body: JSON.stringify(requestBody),
        });
        return await response.json();
    } catch (err) {
        console.error(`Error fetching from API: ${url}`, err);
        throw new Error("API call failed");
    }
};


const fetchSmcTradeToken = async (req, res) => {
    try {
        const { client_id, password, api_key } = req.body;
        const userID = req.params.id
        console.log("otp", client_id, api_key);
        const url = `https://openapi.smctradeonline.com/auth/login?api-key=${api_key}`;
        const headers = {
            'Content-Type': 'application/json',
        };
        const requestBody = {
            platform: "api",
            data: {
                client_id: client_id,
                password: password
            }
        };
        const data = await fetchFromAPI('POST', url, headers, requestBody);

       console.log("data", data);
        if (data?.status == 'success') {

            const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SMC" }, raw: true })
            if (isBrokerIdPresent == null) {
                const brokerDetail = await dd_broker.create({
                    broker_name: "SMC",
                    reg_id: userID,
                    broker_api_credentials: {
                        key: api_key,
                        clientId: client_id,

                    },
                    broker_other_details: {
                        token: data?.data?.token,

                    }
                });

            } else {
                const updatedBrokerDetail = await dd_broker.update(
                    {
                        broker_api_credentials: {
                            key: api_key,
                            clientId: client_id,
                        },
                        broker_other_details: {
                            token: data?.data?.token,

                        },
                    },
                    {
                        where: { reg_id: userID, broker_name: "SMC" },
                    }
                );
                console.log("Broker details updated:", updatedBrokerDetail);
            }

            return res.status(200).send({ status: true, message: "Success", data: data?.message }); // Return the response data;
        }
    } catch (err) {
        console.log(err);
        return res.status(500).json({ error: "An error occurred getting OTP" });
    }

}

const fetchSmcverfiyOTP = async (req, res) => {
    try {
        const { client_id, otp, api_key } = req.body;
        const userID = req.params.id

        const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SMC" }, raw: true })
        console.log("isBrokerIdPresent91", isBrokerIdPresent, JSON.parse(isBrokerIdPresent?.broker_other_details)?.token);
        const url = `https://openapi.smctradeonline.com/auth/twofa/verify?api-key=${api_key}`;
        const headers = {
            'Content-Type': 'application/json',
        };
        const requestBody = {
            platform: "api",
            data: {
                client_id: client_id,
                token: JSON.parse(isBrokerIdPresent?.broker_other_details)?.token,
                action: "api-key-validation",
                otp: otp
            }
        };
        const data = await fetchFromAPI('POST', url, headers, requestBody);
        console.log("response1222", data?.data?.request_token);
        const updatedBrokerDetail = await dd_broker.update(
            {
                broker_api_credentials: {
                    key: api_key,
                    clientId: client_id,
                },
                broker_other_details: {
                    reg_id: userID,
                    token: JSON.parse(isBrokerIdPresent?.broker_other_details)?.token,
                    requestToken: data?.data?.request_token,
                },
            },
            {
                where: { reg_id: userID, broker_name: "SMC" },
            }
        );

        console.log("Broker details updated:", updatedBrokerDetail);

        if (data?.status == 'success') {
            return res.status(200).send({ status: true, message: "Success", data: "Created Request token Successfully!" }); // Return the response data;
        }
    } catch (err) {
        console.log(err);
        return res.status(500).json({ error: "An error occurred getting Request Token" });
    }
}

const generateSmcAccessToken = async (req, res) => {
    try {
        const { secret_key, api_key } = req.body;
        const userID = req.params.id
        const isBrokerIdPresent = await dd_broker.findOne({
            where: { reg_id: userID, broker_name: "SMC" },
            raw: true,
        });

        if (!isBrokerIdPresent?.broker_other_details) {
            return res.status(400).json({ error: "Broker details not found" });
        }

        const reqToken = JSON.parse(isBrokerIdPresent?.broker_other_details)?.requestToken;

        const key = api_key + reqToken; // Concatenate API key and request token
        const hmac = crypto.createHmac("sha256", Buffer.from(key)); // HMAC using SHA-256
        hmac.update(secret_key); // Use the secret key as the message
        const signature = hmac.digest("hex");

        const requestBody = {
            api_key: api_key,
            signature: signature,
            req_token: reqToken,
        };

        const url = "https://openapi.smctradeonline.com/auth/token";

        // Define the headers
        const headers = {
            "Content-Type": "application/json",
        };

        // Make the POST request
        const response = await fetch(url, {
            method: "POST",
            headers,
            body: JSON.stringify(requestBody),
        });

        const responseData = await response.json();
        console.log("SMC Access Token Response:", responseData);
        if (responseData?.status === "success") {
            // Update the broker details with the access token
            await dd_broker.update(
                {
                    broker_other_details: {
                        requestToken: JSON.parse(isBrokerIdPresent?.broker_other_details)?.requestToken,
                        accessToken: responseData?.data?.access_token,
                    }

                },
                { where: { reg_id: userID, broker_name: "SMC" } }
            );

            return res.status(200).json({
                status: true,
                message: "Access token generated successfully",
                data: responseData?.data,
            });
        } else {
            return res.status(400).json({
                status: false,
                message: "Failed to generate access token",
                error: responseData,
            });
        }

    } catch (err) {
        console.log(err);
        return res.status(500).json({ error: "An error occurred getting Access Token" });
    }
}

//Portflio 

const fetchSmcTradeHolding = async (req, res) => {
    try {
        const userID = req.params.id
        const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SMC" }, raw: true });
        if (!isBrokerIdPresent?.broker_other_details) {
            return res.status(400).json({ error: "Broker details not found" });
        }

        const url = `https://openapi.smctradeonline.com/trading/holdings`;

        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${JSON.parse(isBrokerIdPresent?.broker_other_details)?.accessToken}`
        };

        const data = await fetchFromAPI('GET', url, headers, {});

        if (data?.status === 'success') {
            return res.status(200).send({ status: true, message: "Success", data: data?.data }); // Return the response data;
        } else {
            return res.status(400).send({ status: false, message: "Failed", data: data });
        }
    } catch (error) {
        console.log(error);
        return res.status(500).json({ error: "An error occurred getting  Holding Details" });
    }
}

const fetchSmcTradePosition = async (req, res) => {
    try {
        const userID = req.params.id
        const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SMC" }, raw: true });
        if (!isBrokerIdPresent?.broker_other_details) {
            return res.status(400).json({ error: "Broker details not found" });
        }

        const url = `https://openapi.smctradeonline.com/trading/positions`;

        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${JSON.parse(isBrokerIdPresent?.broker_other_details)?.accessToken}`
        };

        const data = await fetchFromAPI('GET', url, headers, {});

        if (data?.status === 'success') {
            return res.status(200).send({ status: true, message: "Success", data: data?.data }); // Return the response data;
        } else {
            return res.status(400).send({ status: false, message: "Failed", data: data });
        }
    } catch (error) {
        console.log(error);
        return res.status(500).json({ error: "An error occurred getting  Position Details" });
    }
}

const updateSmcTradePosition = async (req, res) => {
    try {
        const userID = req.params.id
        const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "SMC" }, raw: true });
        if (!isBrokerIdPresent?.broker_other_details) {
            return res.status(400).json({ error: "Broker details not found" });
        }

        const url = `https://openapi.smctradeonline.com/trading/positions`;

        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${JSON.parse(isBrokerIdPresent?.broker_other_details)?.accessToken}`
        };

        const data = await fetchFromAPI('PUT', url, headers, {});

        if (data?.status === 'success') {
            return res.status(200).send({ status: true, message: "Success", data: data?.data }); // Return the response data;
        } else {
            return res.status(400).send({ status: false, message: "Failed", data: data });
        }
    } catch (error) {
        console.log(error);
        return res.status(500).json({ error: "An error occurred updating  Position Details" });
    }
}



module.exports = { fetchSmcTradeToken, fetchSmcverfiyOTP, generateSmcAccessToken, fetchSmcTradeHolding, fetchSmcTradePosition, updateSmcTradePosition }


// {
//     "message": "Please enter TOTP",
//     "status": "success",
//     "data": {
//         "token": "0cbc36962099a17e05918969401b39786e0cef84dd1a747a2878b426dcee0b94",
//         "is_change_mpin_required": false,
//         "is_2fa_enabled": true
//     }
// }

// "platform":"web","data":{"client_id":"YPZ0518","password":"123#Aquib"}}: 

// https://openapi.smctradeonline.com/auth/login
// https://openapi.smctradeonline.com/auth/twofa/verify

// {"platform":"web","data":{"client_id":"YPZ0518","token":"0cbc36962099a17e05918969401b39786e0cef84dd1a747a2878b426dcee0b94","action":"login","otp":"899434"}}: 
