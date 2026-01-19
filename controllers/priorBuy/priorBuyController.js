const { BrokerIntegrationError } = require("../../errors/broker-integration-error");
const { dd_broker } = require("../../models/broker/brokerModel");
const {
  ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_HOLDINGS_URL,
  ANGEL_ONE_CUSTOMER_LOGIN_URL,
} = require("../brokerApis/angelOneApis/angelOneApiConstant");
const { ANGEL_ONE_HEADER } = require("../brokerApis/angelOneApis/angelOneMethods");
const { TOTP } = require("totp-generator");

const fetchHoldings = async (token, apiKey) => {
  const headers = ANGEL_ONE_HEADER(token, apiKey);
  const response = await fetch(ANGEL_ONE_CUSTOMER_PORTFOLIO_GET_HOLDINGS_URL, {
    method: "GET",
    headers,
  });
  return await response.json();
};

const performLoginAndRefreshToken = async (userBrokerDetails) => {
  const { broker_api_credentials } = userBrokerDetails.dataValues;

  if (!broker_api_credentials?.qr_key) {
    throw new BrokerIntegrationError(
      "Please integrate your Angel One account again to get access to prior buy.",
      400
    );
  }

  const totp = TOTP.generate(broker_api_credentials.qr_key).otp;

  const loginHeaders = {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "X-UserType": "USER",
    "X-SourceID": "WEB",
    "X-ClientLocalIP": "CLIENT_LOCAL_IP",
    "X-ClientPublicIP": "CLIENT_PUBLIC_IP",
    "X-MACAddress": "MAC_ADDRESS",
    "X-PrivateKey": broker_api_credentials.api_key,
  };

  const loginBody = {
    clientcode: broker_api_credentials.client_code,
    password: broker_api_credentials.password,
    totp,
  };

  const response = await fetch(ANGEL_ONE_CUSTOMER_LOGIN_URL, {
    method: "POST",
    headers: loginHeaders,
    body: JSON.stringify(loginBody),
  });

  const loginData = await response.json();

  if (!loginData.status || !loginData.data?.jwtToken) {
    throw new Error("Token refresh failed: " + (loginData.message || "Unknown error"));
  }

  userBrokerDetails.broker_other_details = {
    ...(userBrokerDetails.broker_other_details || {}),
    jwtToken: loginData.data.jwtToken,
  };

  await userBrokerDetails.save();

  return loginData.data.jwtToken;
};


const findStockHolding = (holdingsData, stockName, exchange) => {
  const targetSymbol = `${stockName}-EQ`;

  return holdingsData.find(
    (holding) =>
      holding.tradingsymbol === targetSymbol && holding.exchange === exchange
  );
};

const getHoldingsOfAStock = async (req, res) => {
  try {
    const userId = req.userId;
    const { stock_name: rawStockName, stock_exchange: exchange } = req.body;

    if (!rawStockName || !exchange) {
      return res.status(400).json({
        status: false,
        message: "stock_name and exchange are required",
      });
    }

    const stockName = rawStockName.toUpperCase().trim();

    const broker = await dd_broker.findOne({
      where: { reg_id: userId },
      raw: true,
    });

    if (!broker) {
      return res.status(404).json({
        status: false,
        message: "Broker integration not found for this user",
      });
    }

    if (broker.broker_name !== "AngelOne") {
      return res.status(400).json({
        status: false,
        message: "This feature is currently supported only for Angel One",
      });
    }

    const userBrokerDetails = await dd_broker.findOne({
      where: { reg_id: userId },
    });

    const { broker_api_credentials, broker_other_details } = userBrokerDetails.dataValues;
    let { jwtToken: token } = broker_other_details || {};
    const apiKey = broker_api_credentials?.api_key;

    if (!token || !apiKey) {
      return res.status(500).json({
        status: false,
        message: "Broker credentials incomplete. Please re-integrate Angel One.",
      });
    }

    let data = await fetchHoldings(token, apiKey);
    if (!data.success && (data.errorCode == "AG8001" || data.errorCode == "AG8004")) {
      console.log("JWT Token expired. Refreshing...");
      token = await performLoginAndRefreshToken(userBrokerDetails);
      data = await fetchHoldings(token, apiKey);
    }

    if (!data.status) {
      console.error("Angel One API Error after retry:", data);
      return res.status(502).json({
        status: false,
        message: "Failed to fetch holdings. Please try again later.",
        error: data.message || "Unknown broker error",
      });
    }

    const holding = findStockHolding(data.data, stockName, exchange);

    if (!holding) {
      return res.status(200).json({
        status: false,
        message: `No holdings found for ${stockName} on ${exchange}`,
      });
    }

    return res.json({
      status: true,
      message: "Holdings fetched successfully",
      data: {
        stock_name: rawStockName,
        stock_exchange: holding.exchange,
        quantity: holding.quantity,
        average_price: holding.averageprice,
      },
    });
  } catch (error) {
    console.error("Error in getHoldingsOfAStock:", error);

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        status: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      status: false,
      message: "Internal server error. Please try again later.",
    });
  }
};

module.exports = { getHoldingsOfAStock };