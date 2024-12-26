const fetch = require('node-fetch');
const { errorResponse, successResponse } = require('../../errorhandler/responseHandler');
const jwt = require('jsonwebtoken');
const { dd_brokers, dd_broker } = require('../../../models/broker/brokerModel');
const { convertToUnits } = require('../../reuse/conversion');
const getKotakNeoAccessToken = async (username, password, cUrlAuth) => {
    try {
        console.log(username, password, cUrlAuth, "a")
        const url = 'https://napi.kotaksecurities.com/oauth2/token';
        const headers = {
            'Authorization': 'Basic OVpoQ1lKM2VzUE5OaXR1d2JqbkMzUWRGSXQwYTpQTl9Yal91U0tQdExZRkZFbFRmcTRRVUJXYjRh',
            'Content-Type': 'application/x-www-form-urlencoded',
        };

        console.log("headers", headers)
        const body = new URLSearchParams({
            grant_type: 'password',
            username: `${username}`,
            password: `${password}`
            // username: `${username}`,
            // password: `${password}`
        });

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: body,
            maxBodyLength: Infinity,
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const data = await response.json();
        // console.log(JSON.stringify(data));
        // console.log("data", data)
        return data;
    } catch (error) {
        console.error('Error fetching auth token:', error);
    }
}
const validateLogin = async (mobileNumber, password) => {
    try {
        const url = 'https://gw-napi.kotaksecurities.com/login/1.0/login/v2/validate';
        const headers = {
            'accept': '*/*',
            'Content-Type': 'application/json',
            'Authorization': 'Bearer eyJ4NXQiOiJNbUprWWpVMlpETmpNelpqTURBM05UZ3pObUUxTm1NNU1qTXpNR1kyWm1OaFpHUTFNakE1TmciLCJraWQiOiJaalJqTUdRek9URmhPV1EwTm1WallXWTNZemRtWkdOa1pUUmpaVEUxTlRnMFkyWTBZVEUyTlRCaVlURTRNak5tWkRVeE5qZ3pPVGM0TWpGbFkyWXpOUV9SUzI1NiIsImFsZyI6IlJTMjU2In0.eyJzdWIiOiJjbGllbnQ1MzAzMyIsImF1dCI6IkFQUExJQ0FUSU9OIiwiYXVkIjoiOVpoQ1lKM2VzUE5OaXR1d2JqbkMzUWRGSXQwYSIsIm5iZiI6MTczMDIwNDQ1NCwiYXpwIjoiOVpoQ1lKM2VzUE5OaXR1d2JqbkMzUWRGSXQwYSIsInNjb3BlIjoiZGVmYXVsdCIsImlzcyI6Imh0dHBzOlwvXC9uYXBpLmtvdGFrc2VjdXJpdGllcy5jb206NDQzXC9vYXV0aDJcL3Rva2VuIiwiZXhwIjoxNzMwMjkwODU0LCJpYXQiOjE3MzAyMDQ0NTQsImp0aSI6IjZhYWEwZjRmLTY5NjItNGNjYy04YmFmLTA5ZDcyMjJjODE4MCJ9.L8TLIxLLkwMq_LT-YvC4zY91PwRbZdXrglaIVLL-9OhtjN6x3oUy2trFQ_Fbr1_r8MDBQbxNqswVO_mO5VThHYAXwafgdNBQm6OtOyydR8dWxJkDa1ZXjLvjeoQWi30pmZCZzNqyYy8J5OoGhFHJtgaMfGvFUm0iPg6X2vWM90eSxLN5Ev2yrnCejBZepO0u-qVuX6hhzvtnbArS5_jy5RlACVAGdZM94Qw1s2i4ZdX8_oI-_YP05B3f7j36nVD-S3jlGSAnnXtzNLrZ3P5yxP4oYgRQKb4MKvvo0WMzRYpojCZI6axyY-314nLdttTO_6LdPAwWCBwGPgmTsjA_FA'
        };
        const body = JSON.stringify({
            "mobileNumber": `${mobileNumber}`,
            "password": `${password}`
        });

        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: body,
            maxBodyLength: Infinity
        });

        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }

        const data = await response.json();
        console.log(JSON.stringify(data));
        return data;
    } catch (error) {
        console.error('Error fetching login token:', error);
    }
}

const kotakViewTokenStep1 = async (mobileNumber, password, authToken) => {


    const url = 'https://gw-napi.kotaksecurities.com/login/1.0/login/v2/validate';

    const headers = {
        'accept': '*/*',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`  // Add the dynamic token here
    };

    const body = JSON.stringify({
        mobileNumber: mobileNumber,  // Add the dynamic mobile number here
        password: password           // Add the dynamic password here
    });

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: body,
            // Set a large body limit if necessary
            size: Infinity
        });

        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status} `);
        }

        const data = await response.json();
        // console.log('Response:', data);
        return data
    } catch (error) {
        console.error('Error:', error);
    }

}

const kotakGenerateOtpStep2 = async (viewToken, authToken) => {

    try {

        // console.log("view", viewToken, authToken)
        const decoded = jwt.decode(viewToken)

        if (decoded) {
            console.log("Sub value:", decoded.sub);

            const url = 'https://gw-napi.kotaksecurities.com/login/1.0/login/otp/generate';

            const headers = {
                'accept': '*/*',
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`  // Add the dynamic token here
            };

            const body = JSON.stringify({
                "userId": decoded.sub,
                "sendEmail": true,
                "isWhitelisted": true
            });


            const response = await fetch(url, {
                method: 'POST',
                headers: headers,
                body: body,
                // Set a large body limit if necessary
                size: Infinity
            });

            if (!response.ok) {
                throw new Error(`HTTP error! Status: ${response.status} `);
            }

            const data = await response.json();
            data.sub_id = decoded.sub
            console.log('Response:', data);
            return data

        } else {
            console.log("Invalid token");
            return { error: "Invalid token", statusCode: 400 }
        }
    } catch (error) {

        return { error: error, statusCode: 500 }
    }
}

const KotakGenerateSessionTokenStep3 = async (req, res) => {

    try {

        const requestedData = req.body
        // const subId = requestedData.sub_id
        const userId = convertToUnits(req.params.id)
        // const rid = requestedData.rid_id
        // const sid = requestedData.sid_id
        // const token = requestedData.token
        // const accessToken = requestedData.accessToken
        const otp = requestedData.otp

        const brokerDetails = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "KOTAK" }, raw: true })
        console.log("brokerDetails", brokerDetails?.broker_other_details)
        // console.log("otp", otp)
        // console.log("subId", subId)
        // return successResponse(res, 200, "Success", requestedData)
        const url = 'https://gw-napi.kotaksecurities.com/login/1.0/login/v2/validate';

        const headers = {
            'accept': '*/*',
            'sid': brokerDetails.broker_other_details.sid,
            'Auth': brokerDetails.broker_other_details.token,
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${brokerDetails.broker_other_details.accessToken}`  // Add the dynamic token here
        };
        // console.log('Headers:', headers);

        const body = JSON.stringify({
            "userId": brokerDetails.broker_other_details.sub_id,
            "otp": otp
        });


        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: body,
            // Set a large body limit if necessary
            size: Infinity
        });

        if (!response.ok) {
            // console.log("response", response)
            return errorResponse(res, 400, `${response.status}`, response.error)
            // throw new Error(`HTTP error! Status: ${response.status} `);
        }
        const result = await response.json();
        return successResponse(res, 200, "Success", result.data)
    } catch (error) {

        console.log("error", error)
        return errorResponse(res, 500, "Server Error", error)
    }
}
module.exports = { getKotakNeoAccessToken, validateLogin, kotakViewTokenStep1, kotakGenerateOtpStep2, KotakGenerateSessionTokenStep3 }
