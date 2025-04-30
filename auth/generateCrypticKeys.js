const crypto = require("crypto");

const client_id = crypto.randomBytes(16).toString("hex");
const secret_key = crypto.randomBytes(32).toString("hex");

console.log("Client ID:", client_id);
console.log("Secret Key:", secret_key);
