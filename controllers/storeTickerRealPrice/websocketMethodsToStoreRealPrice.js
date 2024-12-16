
const { TOTP } = require("totp-generator");
const {
    SmartAPI,
    WebSocket,
    WebSocketClient,
    WebSocketV2,
} = require("smartapi-javascript");
const fs = require("fs");
const path = require('path');
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const { successResponse, errorResponse } = require("../errorhandler/responseHandler");
const { dd_selected_stocks } = require("../../util/associations");
const { executeOrderForSimulation } = require("../order/orderMethods");
const { handleSimulationPaper } = require("../ladder/ladderPracticeMarketMethods");
let smart_api = new SmartAPI({
    api_key: "1eJAppsH", // PROVIDE YOUR API KEY HERE
    // OPTIONAL : If user has valid access token and refresh token then it can be directly passed to the constructor.
    // access_token: "YOUR_ACCESS_TOKEN",
    // refresh_token: "YOUR_REFRESH_TOKEN"
})
const webSocket = require('ws');
const connectAngelOneWebSocketToStoreRealPrice = async (jwtToken, feedToken, bseSecurityCode, nseSecurityCode,) => {

    let web_socket = new WebSocketV2({
        jwttoken: `${jwtToken}`,
        apikey: '1eJAppsH',
        clientcode: 'P481181',
        feedtype: `${feedToken}`,
    });
    // for mode, action and exchangeTypes , can use values from constants file.
    web_socket.connect().then((res) => {
        let bse_json_req = {
            correlationID: 'bse_correlation_id',
            action: 1,
            mode: 3,
            exchangeType: 3,
            tokens: bseSecurityCode,
        };
        web_socket.fetchData(bse_json_req);
        let nse_json_req = {
            correlationID: 'nse_correlation_id',
            action: 1,
            mode: 3,
            exchangeType: 1,
            tokens: nseSecurityCode,
        };
        web_socket.fetchData(nse_json_req);
        web_socket.on('tick', receiveTick); //

        async function receiveTick(data) {
            console.log('receiveTick:::::', data);
            // if (socket.readyState === webSocket.OPEN) {
            //     socket.send(JSON.stringify(data));
            // }
            // if (data != "pong") {
            //     const tokenInt = parseInt(data.token.replace(/"/g, ''), 10);
            //     console.log('token-id', tokenInt);
            //     //update broker ltp in db
            //     const lastTradedPrice = convertToCurrency(data.last_traded_price) / 100
            //     const stock = await dd_selected_stocks.findOne({
            //         where: { ss_reg_id: userId, ss_security_code: tokenInt, ss_removed: 0 },
            //         attributes: ['ss_ltp_provided_by_broker', "ss_security_code"], raw: true
            //     });
            //     console.log('stock-->', stock);
            //     console.log('isPriceChange', stock.ss_ltp_provided_by_broker, lastTradedPrice, convertToCurrency(stock.ss_ltp_provided_by_broker) != lastTradedPrice);
            //     if (stock && convertToCurrency(stock.ss_ltp_provided_by_broker) != lastTradedPrice) {
            //         const isPriceUpdatedInDb = await dd_selected_stocks.update(
            //             { ss_ltp_provided_by_broker: lastTradedPrice },
            //             { where: { ss_reg_id: userId, ss_security_code: tokenInt, ss_removed: 0 } }
            //         );
            //         console.log('isPriceUpdatedInDb:', isPriceUpdatedInDb);
            //         console.log('Price updated to:', lastTradedPrice);

            //         // Prepare log entry
            //         const logEntry = {
            //             timestamp: new Date().toISOString(),
            //             subscription_mode: data.subscription_mode,
            //             exchange_type: data.exchange_type,
            //             token: tokenInt,
            //             sequence_number: data.sequence_number,
            //             exchange_timestamp: data.exchange_timestamp,
            //             last_traded_price: lastTradedPrice,
            //         };

            //         // Write log to file
            //         const logFilePath = path.join(__dirname, 'price_change_logs.log');
            //         fs.appendFileSync(logFilePath, JSON.stringify(logEntry, null, 2) + ',\n', 'utf8');
            //         console.log('Logged price change:', logEntry);
            //         //call our function
            //         await handleSimulationPaper(userId, "REALTIME-PAPER", tokenInt, res)
            //     } else {
            //         console.log('No price change detected.');
            //     }
            // }
        }
    });
}


module.exports = { connectAngelOneWebSocketToStoreRealPrice }