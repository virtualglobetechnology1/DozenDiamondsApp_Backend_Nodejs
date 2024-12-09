require("dotenv").config();
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");

const fs = require("fs");
const {  dd_broker } = require("../../models/broker/brokerModel");


const getLtpStockListByTokenSymbolsAngelOne = async(tokenSymbolList, userId) => {
    try {
        console.log("inside of symbols", tokenSymbolList, userId);
  
        const jwtTokenAngelOne = await dd_broker.findOne({
          where: { reg_id: userId, broker_name: "AngelOne" },
          raw: true,
        }) 
  
         console.log("jwtTokenAngelOne", jwtTokenAngelOne)
         const api_key = jwtTokenAngelOne?.broker_api_credentials?.api_key;
        let jwtToken = jwtTokenAngelOne?.broker_other_details?.jwtToken.toString()
  
        if (!jwtToken) {
          jwtToken = fs.readFileSync("smart-api-token.txt", "utf-8");
        }
        // jwtToken = fs.readFileSync("smart-api-token.txt", "utf-8");
  
        setTimeout(() => {
          console.log("After 1 second");
          // Continue with the rest of your code here
        }, 1000);
  
        const fetch = require("node-fetch");
  
        const url =
          "https://apiconnect.angelbroking.com/rest/secure/angelbroking/market/v1/quote/";
        const body = {
          mode: "LTP",
          exchangeTokens: {
            BSE: tokenSymbolList,
          },
        };
  
        const headers = {
          "X-PrivateKey": `${api_key}`,
          Authorization: `Bearer ${jwtToken}`,
          "Content-Type": "application/json",
        };
  
        const response = await fetch(url, {
          method: "POST",
          body: JSON.stringify(body),
          headers: headers,
        });
        console.log("Testresponse.data", response);
  
        const responseData = await response.json();
        // // Handle the response data here
  
        console.log("response.data", responseData);
        if (!responseData.status) {
          return responseData;
        }
        return responseData?.data;
      
      } catch (err) {
         console.error(err);
        throw err;
        
      }
    }


module.exports = {
  getLtpStockListByTokenSymbolsAngelOne,
};
