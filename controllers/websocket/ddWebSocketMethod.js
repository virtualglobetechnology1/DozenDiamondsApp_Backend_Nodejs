const WebSocket = require('ws');
const { dd_selected_stocks } = require('../../util/associations');
const wsServer = new WebSocket.Server({ port: 8080 });
let monitoring = false; // To track if monitoring has started

wsServer.on('connection', (ws) => {
    console.log('WebSocket connection established');

    ws.on('message', async (message) => {
        const { action, tokenInt, userId } = JSON.parse(message);

        if (action === 'startMonitoring') {
            monitoring = true;
            await monitorStockPrice(ws, tokenInt, userId);
        }

        if (action === 'stopMonitoring') {
            monitoring = false;
            console.log(`Stopped monitoring ${stockSymbol}`);
        }
    });
});

async function monitorStockPrice(ws, tokenInt, userId) {
    let lastPrice = null;

    while (monitoring) {
        const stock = await dd_selected_stocks.findOne({
            where: { ss_reg_id: userId, ss_ticker_id: tokenInt, ss_removed: 0 },
            attributes: ['ss_ltp_provided_by_broker'], raw: true
        });

        if (!stock) {
            ws.send(JSON.stringify({ error: 'Stock not found' }));
            break;
        }

        const currentPrice = stock.ss_ltp_provided_by_broker;
        if (lastPrice !== null && currentPrice !== lastPrice) {
            ws.send(JSON.stringify({ symbol: stockSymbol, price: currentPrice }));
            executeOnPriceChange(stock); // Call the function on price change
        }

        lastPrice = currentPrice;

        // Check for changes every 5 seconds
        await new Promise(resolve => setTimeout(resolve, 5000));
    }
}

function executeOnPriceChange(stock) {
    console.log(`Price changed for ${stock.symbol}: ${stock.price}`);
    // Your code to execute on price change
}

console.log('WebSocket server started on ws://localhost:8080');