const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// Secret key for signing JWTs (keep this secure)
const secretKey = 'your_secret_key_here';
// Encryption key and algorithm
const encryptionKey = crypto.randomBytes(32); // 256 bits
const encryptionAlgorithm = 'aes-256-cbc';


async function encryptData(data) {
    const iv = crypto.randomBytes(16); // Initialization vector
    const cipher = crypto.createCipheriv(encryptionAlgorithm, encryptionKey, iv);
    let encryptedData = cipher.update(data, 'utf8', 'hex');
    encryptedData += cipher.final('hex');
    return iv.toString('hex') + ':' + encryptedData;
}
async function encryptExpireTimePeriod(data) {
    const iv = crypto.randomBytes(16); // Initialization vector
    const cipher = crypto.createCipheriv(encryptionAlgorithm, encryptionKey, iv);
    let encryptedData = cipher.update(data, 'utf8', 'hex');
    encryptedData += cipher.final('hex');
    return iv.toString('hex') + ':' + encryptedData;
}

async function generateToken(userData, expireTimePeriod) {
    let jwtSecretKey = process.env.JWT_SECRET_KEY;
    const encryptedData = encryptData(JSON.stringify(userData));
    // console.log(encryptData)
    const encryptedExpireTimePeriod = encryptExpireTimePeriod(JSON.stringify(expireTimePeriod));
    const token = jwt.sign({ data: encryptedData }, jwtSecretKey, expireTimePeriod); // JWT expires in 1 hour
    return token;
}


module.exports = {
    generateToken: async (req, res) => {

        // Example user data (assuming it's extracted from the request)
        let token = ""
        let clientID = req.body.clientID;
        let secretKey = req.body.secretKey;
        if (
            clientID == process.env.CLIENT_ID &&
            secretKey == process.env.JWT_SECRET_KEY
        ) {

            let data = {
                time: Date(),
                clientID: req.ip
            };
            let expireTimePeriod = {
                expiresIn: "3000s",
                algorithm: "HS512",
            };

            // Function to encrypt data


            token = await generateToken(data, expireTimePeriod);


        }





        // Send the token in the response
        res.status(200).json({ token });
    }
};
