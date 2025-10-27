require("dotenv").config();
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");
const { TOTP } = require("totp-generator");

let smart_api = new SmartAPI({
  api_key: process.env.API_KEY || "1CDXunND",
});
const moment = require("moment");

const fs = require("fs");
const { dd_stock } = require("../../models/stock/stockModel");
const { generateSmartApiToken } = require("../cronScheduler/corn");
const {
  ANGEL_ONE_COOKIE,
  ANGEL_ONE_CANDLE_DATA,
  HOLIDAYS_2025,
  ANGEL_ONE_BROKERAGE_CALCULATOR,
} = require("../brokerApis/angelOneApis/angelOneApiConstant");
const { BadRequestError } = require("../errorhandler/responseHandler");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
//DLoIJVNO //xPBSOnJE

const ANGEL_ONE_HEADER = (token, apiKey) => {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    "X-PrivateKey": `${apiKey}`,
    "Accept": "application/json",
    "X-UserType": "USER",
    "X-SourceID": "WEB",
    "X-ClientLocalIP": "CLIENT_LOCAL_IP",
    "X-ClientPublicIP": "CLIENT_PUBLIC_IP",
    "X-MACAddress": "MAC_ADDRESS",
  };
};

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
        "X-PrivateKey": process.env.API_KEY,
        Authorization: `Bearer ${jwtToken}`,
        "Content-Type": "application/json",
      };
      const response = await fetch(url, {
        method: "POST",
        body: JSON.stringify(body),
        headers: headers,
      });
      console.log("here is the response: ");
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

  getBrokerageAndTaxes: async (
    object
  ) => {
    try {
      const { product_type, transaction_type, price, quantity, symbol_name, exchange } = object;
      
      let jwtToken = process.env.JWT_TOKEN;
      jwtToken = fs.readFileSync("smart-api-token.txt", "utf-8");

      const fetch = require("node-fetch");

      const url = ANGEL_ONE_BROKERAGE_CALCULATOR;

      const stockDetails = await dd_ticker_list.findOne({
        where: { ticker_exchange: exchange, ticker: symbol_name },
        raw: true,
      });

      console.log("stockDetails_________________",stockDetails);
      

      let bseSecurityCode = null;
      let nseSecurityCode = null;
      if (stockDetails.ticker_exchange == "NSE") {
        nseSecurityCode = [stockDetails.ticker_security_code];
      } else if (stockDetails.ticker_exchange == "BSE") {
        bseSecurityCode = [stockDetails.ticker_security_code];
      }
      const tickerDetails = await module.exports.getLtpStockListByTokenSymbols(
        bseSecurityCode,
        nseSecurityCode
      );
      const headers = ANGEL_ONE_HEADER(jwtToken, process.env.API_KEY);
      const requestBody = {
        "orders": [
          {
            "product_type": product_type,
            "transaction_type": transaction_type,
            "quantity": quantity,
            "price": price,
            "exchange": exchange,
            "symbol_name": tickerDetails?.fetched[0]?.tradingSymbol,
            "token": tickerDetails?.fetched[0]?.symbolToken
          }
        ]
      }
  
      const response = await fetch(url, {
        method: "POST",
        headers: headers,
        body: JSON.stringify(requestBody),
        maxBodyLength: Infinity,
      });
      if (!response.ok) {
        throw new Error(`Error: ${response.statusText}`);
      }

      const responseData = await response.json();
      if (responseData?.status == true) {
        return responseData.data;
      }
    } catch (err) {
      throw err;
    }
  },

  updatePrevClosePriceInDDStockTbl: async (security_code, exchange) => {
    // get ticker price
    try {
      if (security_code == 2147483647) {
        return;
      }
      const stock_details = await dd_stock.findOne({
        where: { stock_security_code: security_code },
        attributes: ["previous_close", "dd_stock_id"],
        raw: true,
      });

      if (!stock_details) {
        return;
      }

      if (!stock_details.previous_close) {
        const jwtToken = await generateSmartApiToken();
        const api_key = process.env.API_KEY;
        const url = ANGEL_ONE_CANDLE_DATA;
        const headers = ANGEL_ONE_HEADER(jwtToken, api_key);

        const today = moment(new Date(), "YYYY-MM-DD")
          .format("YYYY-MM-DD")
          .toString();
        const todaySplitFormat = today.split("-");
        let formattedDate = `${todaySplitFormat[2]}-${todaySplitFormat[1]}-${todaySplitFormat[0]}`;
        let previousDayDate = moment(today, "YYYY-MM-DD")
          .subtract(1, "days")
          .format("YYYY-MM-DD")
          .toString();

        if (HOLIDAYS_2025[formattedDate] || moment(today).day() === 0 || moment(today).day() === 6) {
          // for holiday
          let splitFormat = previousDayDate.split("-");
          formattedDate = `${splitFormat[2]}-${splitFormat[1]}-${splitFormat[0]}`;

          while (
            HOLIDAYS_2025[formattedDate] ||
            moment(previousDayDate).day() === 0 ||
            moment(previousDayDate).day() === 6
          ) {
            previousDayDate = moment(previousDayDate, "YYYY-MM-DD")
              .subtract(1, "days")
              .format("YYYY-MM-DD").toString();
            splitFormat = previousDayDate.split("-");
            formattedDate = `${splitFormat[2]}-${splitFormat[1]}-${splitFormat[0]}`;
          }
          previousDayDate = moment(previousDayDate, "YYYY-MM-DD")
            .subtract(1, "days")
            .format("YYYY-MM-DD").toString();
        }

        let splitFormat = previousDayDate.split("-");
        formattedDate = `${splitFormat[2]}-${splitFormat[1]}-${splitFormat[0]}`;

        while (HOLIDAYS_2025[formattedDate] ||
          moment(previousDayDate).day() === 0 ||
          moment(previousDayDate).day() === 6
        ) {
          previousDayDate = moment(previousDayDate, "YYYY-MM-DD")
            .subtract(1, "days")
            .format("YYYY-MM-DD").toString();
          splitFormat = previousDayDate.split("-");
          formattedDate = `${splitFormat[2]}-${splitFormat[1]}-${splitFormat[0]}`;
        }

        const fromDate = `${previousDayDate} 00:00`;
        const toDate = `${previousDayDate} 23:59`;
        const interval = "ONE_DAY";

        const requestBody = {
          exchange: exchange,
          symboltoken: security_code,
          interval: interval,
          fromdate: fromDate,
          todate: toDate,
        };

        const response = await fetch(url, {
          method: "POST",
          headers: headers,
          body: JSON.stringify(requestBody),
          maxBodyLength: Infinity,
        });

        const responseData = await response.json();

        if (responseData?.message == "SUCCESS") {
          const prevClosePrice = responseData.data[0][4];
          // await dd_stock.update(
          //   { previous_close: prevClosePrice },
          //   {
          //     where: { dd_stock_id: stock_details.dd_stock_id },
          //   }
          // );
          return prevClosePrice;
        } else {
          throw new BadRequestError(responseData?.message);
        }
      } else {
        const stock_details = await dd_stock.findOne({
          where: { stock_security_code: security_code },
          attributes: ["previous_close"],
          raw: true,
        });

        return stock_details.previous_close;
      }
    } catch (err) {
      console.error(
        "here is the error from the updatePrevClosePriceInDDStockTbl ",
        err
      );
      throw err;
    }
  },
};
