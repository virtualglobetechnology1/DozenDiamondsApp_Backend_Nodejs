const fetch = require('node-fetch');
const crypto = require("crypto");
// Replace these with your actual API details
const API_KEY = 'vKbiGKeQ6agevOfbpQvvnPXZudr2oaCa';
const VENDOR_KEY = null; // Set to null if not required
const STATE = 'YOUR_STATE'; // Replace with your desired state parameter
const DEFAULT_LOGIN_URI = 'https://api.sharekhan.com/skapi/auth/login.html'; // Replace with Sharekhan's login URL
const btoa = require('btoa');

async function getSharKhanLoginURL() {
    // Build the URL with query parameters
    const url = `${DEFAULT_LOGIN_URI}?api_key=${API_KEY}&vender_key=${VENDOR_KEY || ''}`;

    try {
        // Fetch the login URL (assuming GET request)
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Error: ${response.statusText}`);
        }
        const loginURL = await response // Assuming it returns a URL as plain text

        console.log('Login URL:', loginURL);
        return loginURL;
    } catch (error) {
        console.error('Failed to fetch login URL:', error);
        throw error;
    }
}
const decryptRequestToken = async (apiSecretKey, apiRequestToken) => {

    const secretKey = Buffer.from(apiSecretKey, "utf-8");
    const algorithm = "aes-256-gcm";
    const iv = Buffer.from("AAAAAAAAAAAAAAAAAAAAAA==", "base64"); // Ensure the IV is in base64 format (12 bytes)

    // Step 1: Parse the `request_token` (this is just for illustration)
    const requestToken = `${apiRequestToken}`;
    console.log("requestToken", requestToken)
    const [requestId, customerId] = requestToken.split("|");

    // Decryption function
    function decryptToken(encryptedToken, secretKey, iv) {
        // Decode the base64url to base64 to be compatible with Node's crypto module
        const tokenBuffer = Buffer.from(encryptedToken, "base64url"); // Assuming base64url encoded input
        const encryptedData = tokenBuffer.slice(0, tokenBuffer.length - 16); // Extract the encrypted data
        const authTag = tokenBuffer.slice(tokenBuffer.length - 16); // Extract the auth tag

        // Create the decipher object
        const decipher = crypto.createDecipheriv(algorithm, secretKey, iv);
        decipher.setAuthTag(authTag); // Set the auth tag for authentication

        // Decrypt the data
        let decrypted = decipher.update(encryptedData, "base64", "utf8");
        decrypted += decipher.final("utf8");

        return decrypted;
    }

    // Step 2: Decrypt the `request_token`
    try {
        const decryptedToken = decryptToken(requestToken, secretKey, iv);
        console.log("Decrypted Token:", decryptedToken);
    } catch (error) {
        console.error("Decryption failed:", error);
        return; // Exit early if decryption fails
    }

    // Step 3: Swap `Customer ID` and `Request ID`
    const swappedToken = `${customerId}|${requestId}`;
    console.log("Swapped Token:", swappedToken);

    // Encryption function
    function encryptToken(data, secretKey, iv) {
        // Create cipher object
        const cipher = crypto.createCipheriv(algorithm, secretKey, iv);
        let encrypted = cipher.update(data, "utf8", "base64");
        encrypted += cipher.final("base64");

        const authTag = cipher.getAuthTag(); // Get the authentication tag
        const combinedBuffer = Buffer.concat([Buffer.from(encrypted, "base64"), authTag]);

        // Return the combined encrypted data and auth tag as base64url
        return combinedBuffer.toString("base64url");
    }

    // Step 4: Re-encrypt the swapped token
    const reEncryptedToken = encryptToken(swappedToken, secretKey, iv);
    // console.log("Re-Encrypted Token:", reEncryptedToken);
    return reEncryptedToken
}
async function loginSharekhan(apiKey, requestToken, state) {
    // Base64 encode the requestToken since versionId is not provided
    // const encodedToken = btoa(requestToken);

    // console.log("encodedToken", encodedToken)
    const url = 'https://api.sharekhan.com/skapi/services/access/token';
    const body = {
        apiKey: apiKey,
        requestToken: requestToken,
        state: state,
        versionId: 1005
    };

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const data = await response.json();

        if (response.ok) {
            console.log('Login Successful:', data);
        } else {
            console.error('Login Failed:', data);
        }
    } catch (error) {
        console.error('Error:', error);
    }
}
module.exports = { getSharKhanLoginURL, decryptRequestToken, loginSharekhan }
