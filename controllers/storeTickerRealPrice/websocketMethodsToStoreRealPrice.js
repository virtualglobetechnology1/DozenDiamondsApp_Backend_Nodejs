const { TOTP } = require("totp-generator");
const {
  SmartAPI,
  WebSocket,
  WebSocketClient,
  WebSocketV2,
} = require("smartapi-javascript");
const fs = require("fs");
const path = require("path");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");
const { executeOrderForSimulation } = require("../order/orderMethods");
const {
  handleSimulationPaper,
} = require("../ladder/ladderPracticeMarketMethods");
let smart_api = new SmartAPI({
  api_key: "1eJAppsH",
});
const webSocket = require("ws");
const connectAngelOneWebSocketToStoreRealPrice = async (
  jwtToken,
  feedToken,
  bseSecurityCode,
  nseSecurityCode
) => {
  let web_socket = new WebSocketV2({
    jwttoken: `${jwtToken}`,
    apikey: "1eJAppsH",
    clientcode: "P481181",
    feedtype: `${feedToken}`,
  });

  web_socket.connect().then((res) => {
    let bse_json_req = {
      correlationID: "bse_correlation_id",
      action: 1,
      mode: 3,
      exchangeType: 3,
      tokens: bseSecurityCode,
    };
    web_socket.fetchData(bse_json_req);
    let nse_json_req = {
      correlationID: "nse_correlation_id",
      action: 1,
      mode: 3,
      exchangeType: 1,
      tokens: nseSecurityCode,
    };
    web_socket.fetchData(nse_json_req);
    web_socket.on("tick", receiveTick);

    async function receiveTick(data) {
      console.log("receiveTick:::::", data);
    }
  });
};

module.exports = { connectAngelOneWebSocketToStoreRealPrice };
