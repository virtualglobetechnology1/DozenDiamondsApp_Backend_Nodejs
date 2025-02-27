require("dotenv").config();
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");
const { TOTP } = require("totp-generator");

let smart_api = new SmartAPI({
  api_key: process.env.API_KEY,
});

const fs = require("fs");

module.exports = {
  getLtpStockListByTokenSymbols: async (
    bseTokenSymbolList,
    nseTokenSymbolList
  ) => {
    try {
      console.log("bseTokenSymbolList", bseTokenSymbolList);
      console.log("nseTokenSymbolList", nseTokenSymbolList);

      let jwtToken = process.env.JWT_TOKEN;
      jwtToken = fs.readFileSync("smart-api-token.txt", "utf-8");

      setTimeout(() => {
        console.log("After 1 second");
      }, 1000);
      const fetch = require("node-fetch");

      const url =
        "https://apiconnect.angelbroking.com/rest/secure/angelbroking/market/v1/quote/";
      const body = {
        mode: "LTP",
        exchangeTokens: {},
      };

      if (nseTokenSymbolList) {
        body.exchangeTokens.NSE = nseTokenSymbolList;
      }
      if (bseTokenSymbolList) {
        body.exchangeTokens.BSE = bseTokenSymbolList;
      }

      console.log("body", body);
      const headers = {
        "X-PrivateKey": "1eJAppsH",
        Authorization: `Bearer ${jwtToken}`,
        "Content-Type": "application/json",
      };
      const response = await fetch(url, {
        method: "POST",
        body: JSON.stringify(body),
        headers: headers,
      });

      let responseData = await response.json();

      if (responseData.success == false) {
        return responseData;
      } else {
        return responseData.data;
      }
    } catch (err) {
      throw err;
    }
  },
};
