
const express = require("express");

const smcAceApiRouters = express.Router();
const { generateSmcAceAccessToken } = require("../../controllers/smcAceApis/smcAceController")
const { generateKotakNeoAccessToken } = require("../../controllers/brokerController/kotakNeo/kotakNeoMethods")
const { logInToKotakNeo } = require("../../controllers/brokerController/kotakNeo/kotakNeoController")


smcAceApiRouters.get("/smc-ace-api/access-token", generateSmcAceAccessToken);
smcAceApiRouters.get("/kotak-neo-api/access-token", generateKotakNeoAccessToken);
smcAceApiRouters.get("/kotak-neo-api/log-in", logInToKotakNeo);


module.exports = { smcAceApiRouters };
