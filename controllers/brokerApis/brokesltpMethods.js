require("dotenv").config();
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");

const fs = require("fs");
const {  dd_broker } = require("../../models/broker/brokerModel");
const { BadRequestError } = require("../errorhandler/responseHandler");

const getLtpStockListByTokenSymbolsAngelOne = async (tokenSymbolList, userId) => {
    try {
      console.log("inside of symbols", tokenSymbolList, userId);
  
      const jwtTokenDetails = await dd_broker.findOne({
        where: { reg_id: userId, broker_name: "AngelOne" },
        raw: true,
      });
  
      if (!jwtTokenDetails) {
        throw new Error("JWT token details not found for AngelOne.");
      }
  
      const { broker_api_credentials: { api_key } = {}, broker_other_details: { jwtToken: token } = {} } = jwtTokenDetails;
      const jwtToken = token?.toString() || fs.readFileSync("smart-api-token.txt", "utf-8");
  
      const url = "https://apiconnect.angelbroking.com/rest/secure/angelbroking/market/v1/quote/";
      const headers = {
        "X-PrivateKey": api_key,
        Authorization: `Bearer ${jwtToken}`,
        "Content-Type": "application/json",
      };
      const body = {
        mode: "LTP",
        exchangeTokens: {...tokenSymbolList},
      };
  
      const response = await fetch(url, {
        method: "POST",
        body: JSON.stringify(body),
        headers,
      });
  
      const responseData = await response.json();
      if(responseData.errorCode){
        throw new BadRequestError(responseData.message);
      }
      return responseData.status ? responseData.data : responseData;
    } catch (error) {
      console.error("Error fetching LTP:", error);
      throw error;
    }
  };

module.exports = {
  getLtpStockListByTokenSymbolsAngelOne,
};
