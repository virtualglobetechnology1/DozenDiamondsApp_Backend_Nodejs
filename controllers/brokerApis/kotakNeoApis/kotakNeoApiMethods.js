const fetch = require('node-fetch');

const getKotakNeoAuthToken = async (username, password) => {
    try {
        const url = 'https://napi.kotaksecurities.com/oauth2/token';
        const headers = {
            'Authorization': 'Basic eyJ4NXQiOiJNbUprWWpVMlpETmpNelpqTURBM05UZ3pObUUxTm1NNU1qTXpNR1kyWm1OaFpHUTFNakE1TmciLCJraWQiOiJaalJqTUdRek9URmhPV1EwTm1WallXWTNZemRtWkdOa1pUUmpaVEUxTlRnMFkyWTBZVEUyTlRCaVlURTRNak5tWkRVeE5qZ3pPVGM0TWpGbFkyWXpOUV9SUzI1NiIsImFsZyI6IlJTMjU2In0.eyJzdWIiOiJjbGllbnQ1MzAzMyIsImF1dCI6IkFQUExJQ0FUSU9OIiwiYXVkIjoiNXNyMUVhSVR5R2Z3czBUT3ZUZTZJY1B1WkZVYSIsIm5iZiI6MTczMDIwMTQyMSwiYXpwIjoiNXNyMUVhSVR5R2Z3czBUT3ZUZTZJY1B1WkZVYSIsInNjb3BlIjoiZGVmYXVsdCIsImlzcyI6Imh0dHBzOlwvXC9uYXBpLmtvdGFrc2VjdXJpdGllcy5jb206NDQzXC9vYXV0aDJcL3Rva2VuIiwiZXhwIjozNzczMDIwMTQyMSwiaWF0IjoxNzMwMjAxNDIxLCJqdGkiOiI4MDkyMmQ2Yy01OTk0LTQzODctYmJlNC1jNWI0MjQzNDA0YjMifQ.H8YcBTgjXRGhQR6tPD9ys00eA026QDyyeZ_Gyc3XmDRxY2Mnwuy2Q_Vt7FAebGxQ01VT74pCpoW-1xpVOzkbfMa0q4h-Q3_y9lzc4nnDUTCkmKlz-t4j5J83gDIve8eq8wzH2D6YwMy7fQ9ZYbphImYeYoph_pDFbmtxHnOZZCNiR_j1D7elVWYx5TmLdbv4I3jqbG9D5sMcuO-yYtzP6ylcdF2gbSsNSFFukQELNRE4q0x2fa1e_3YrDOI3K6D4pnY9H62x-_SDQCWS9LDRR1NHOVlhYKj4SCws7FWjap7Kutlt2IWez8S1yf9iBjs_BTfW2emfFtO3-Ew1nl9bjQs',
            'Content-Type': 'application/x-www-form-urlencoded',
        };
        const body = new URLSearchParams({
            grant_type: 'password',
            username: `client53033`,
            password: `123#Aquib`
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
        console.log(JSON.stringify(data));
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
module.exports = { getKotakNeoAuthToken, validateLogin }
