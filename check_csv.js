const fs = require("fs");
const path = require("path");
const csv = require("csv-parser");
const { dd_ladders_implementation } = require("./models/ladder/ladderModels");

function estNumberOfTrade(data, stepSize) {
  if (data.length === 0) return 0;

  let lastTradedPrice = data[0].Close;
  let trades = 1;

  for (let i = 1; i < data.length; i++) {
    const price = data[i].Close;
    const pdiff = parseFloat((price - lastTradedPrice).toFixed(2));

    if (Math.abs(pdiff) > stepSize) {
      const stepsMoved = Math.floor(Math.abs(pdiff) / stepSize);
      lastTradedPrice += stepSize * stepsMoved * Math.sign(pdiff);
      trades += 1;
    }
  }

  return Math.floor(trades / 12);
}

async function processTickers() {
  const tickers = await dd_ladders_implementation.findAll({
    attributes: ["lad_ticker", "lad_step_size", "lad_id"],
  });

  for (let i = 0; i < tickers.length; i++) {
    const { lad_ticker, lad_step_size, lad_id } = tickers[i];
    const symbolName = lad_ticker.toUpperCase();

    const filePath = path.join(
      "/home/ubuntu/",
      "HistoricalData",
      "EQ-2023",
      `${symbolName}.csv`
    );

    if (!fs.existsSync(filePath)) {
      console.warn(`❌ File not found: ${filePath}. Skipping ${symbolName}.`);
      continue;
    }

    const results = [];

    try {
      await new Promise((resolve, reject) => {
        fs.createReadStream(filePath)
          .pipe(csv())
          .on("data", (row) => {
            row.Close = parseFloat(row.Close);
            if (!isNaN(row.Close)) results.push(row);
          })
          .on("end", async () => {
            try {
              const stepSize = parseFloat(lad_step_size);
              const trades = parseInt(estNumberOfTrade(results, stepSize));

              const [updated] = await dd_ladders_implementation.update(
                { no_of_trades_per_month: trades },
                { where: { lad_id: lad_id } }
              );

              console.log("✅ Update result:", updated);
              console.log(
                `✅ Ticker: ${symbolName} | Ladder ID: ${lad_id} | Estimated Trades: ${trades}`
              );
              resolve();
            } catch (updateErr) {
              console.error(
                `❗ Error updating DB for ${symbolName}: ${updateErr.message}`
              );
              reject(updateErr);
            }
          })
          .on("error", (err) => {
            console.error(
              `❗ Error reading file for ${symbolName}: ${err.message}`
            );
            reject(err);
          });
      });
    } catch (err) {
      console.error(`⚠️ Skipping ${symbolName} due to error.`);
    }
  }
}

processTickers();


// const crypto = require('crypto');

// const secret = "jcEo2iDzKAY9vRyLm3u9ITjF"; // your webhook secret

// const payload = JSON.stringify({
//   event: "subscription.charged",
//   payload: {
//     subscription: {
//       entity: {
//         id: "sub_HK93dfgds45"
//       }
//     }
//   }
// });

// const signature = crypto.createHmac('sha256', secret)
//   .update(payload)
//   .digest('hex');

// console.log("Signature:", signature);
