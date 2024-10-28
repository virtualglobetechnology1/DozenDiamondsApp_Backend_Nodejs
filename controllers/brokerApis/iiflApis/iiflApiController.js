const { errorResponse, successResponse } = require('../../errorhandler/responseHandler');

const XTSInteractive = require('xts-interactive-api').Interactive;

const xtsInteractive = new XTSInteractive('https://developers.symphonyfintech.in');


const iiflcustomerLogin = async (req, res) => {
    try {

        var loginRequest = {
            secretKey: 'Sbvv778#Rj',
            appKey: 'a70deb63a9917a2e543960',
            source: 'WEBAPI',
        };

        let logIn = await xtsInteractive.logIn(loginRequest);

        console.log("logIn", logIn)
        return successResponse(res, 200, "Success", logIn)
    } catch (error) {

        return errorResponse(res, 500, error)
    }
}



// Enumeration and variable setup
const ENUMS = {
    token: '',
    orderSource: "SOURCE",
    socketEvent: {
        joined: 'joined',
        error: 'error',
        warning: 'warning',
        success: 'success',
        order: 'order',
        trade: 'trade',
        logout: 'logout',
        position: 'position'
    },
    orderSide: {
        BUY: 'BUY',
        SELL: 'SELL'
    },
    positionSquareOffMode: {
        DayWise: 'DayWise',
        NetWise: 'NetWise'
    },
    positionSquareOffQuantityType: {
        Percentage: 'Percentage',
        ExactQty: 'ExactQty'
    },
    dayOrNet: {
        DAY: 'DAY',
        NET: 'NET'
    },
    productType: {
        CO: 'CO',
        CNC: 'CNC',
        MIS: 'MIS',
        NRML: 'NRML'
    },
    orderType: {
        StopLimit: 'StopLimit',
        StopMarket: 'StopMarket',
        Limit: 'Limit',
        Market: 'Market'
    },
    timeInForce: {
        DAY: 'DAY',
        IOC: 'IOC'
    }
};

// Function to handle login
async function login() {
    try {
        // Define constants
        const BASE_URL = 'https://developers.symphonyfintech.in/interactive/user/session';
        const APP_KEY = 'a70deb63a9917a2e543960';
        const SECRET_KEY = 'Sbvv778#Rj';
        const SOURCE = 'WebAPI'; // or use other sources like MobileAndroidAPI, etc.
        const loginUrl = `${BASE_URL}/user/login`; // Assuming login endpoint structure
        const loginResponse = await fetch(loginUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                secretKey: SECRET_KEY,
                appKey: APP_KEY,
                source: SOURCE
            })
        });

        if (!loginResponse.ok) {
            throw new Error(`Login failed with status: ${loginResponse.status}`);
        }

        const loginData = await loginResponse.json();
        const requestToken = loginData.request_token; // Make sure this key exists in the API response

        console.log('Request Token:', requestToken);
        return requestToken;

    } catch (error) {
        console.error('Login Error:', error);
    }
}

// Function to exchange request_token for access_token
async function getAccessToken(requestToken) {
    try {
        const tokenUrl = `${BASE_URL}/user/session`;
        const tokenResponse = await fetch(tokenUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                request_token: requestToken
            })
        });

        if (!tokenResponse.ok) {
            throw new Error(`Token exchange failed with status: ${tokenResponse.status}`);
        }

        const tokenData = await tokenResponse.json();
        ENUMS.token = tokenData.access_token; // Storing access_token for further requests

        console.log('Access Token:', ENUMS.token);
        return ENUMS.token;

    } catch (error) {
        console.error('Token Exchange Error:', error);
    }
}

// Main function to execute login and token exchange flow
const authenticateIiflCred = async (req, res) => {
    try {
        const requestToken = await login();
        if (requestToken) {
            const accessToken = await getAccessToken(requestToken);
            console.log('Authentication Successful. Access Token:', accessToken);
            // Access token is ready to be used in subsequent requests
        }
    } catch (error) {
        console.error('Authentication Process Error:', error);
    }
}


module.exports = { iiflcustomerLogin, authenticateIiflCred }