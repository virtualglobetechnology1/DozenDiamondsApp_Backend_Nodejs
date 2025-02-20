const { sendEmailToDevelopers } = require("../../helpers/emailHelper");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { dd_stock } = require("../../models/stock/stockModel");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { findNameAndExchange } = require("../ladder/ladderMethods");

const ladderFinderFunction = async (req, res) => {
  try {
    // Fetch ladders from the implementation table
    const laddersInTheLadderImplementationTable =
      await dd_ladders_implementation.findAll({
        where: {
          lad_deleted: 0,
        },
      });

    // Array to hold results for optional use
    const results = [];
    const arrOfTickers = [];

    for (const ladder of laddersInTheLadderImplementationTable) {
      const findingLadder = await dd_user_stock.findAll({
        where: {
          us_ticker_id: ladder.lad_ticker_id, isDeleteUserStock: false , trading_mode:ladder.lad_trading_mode
        },
      });

      let alreadyAddInTable = false;

      if (findingLadder.length === 0) {
        for (const ticker of arrOfTickers) {
          if (ladder.lad_ticker_id === ticker) {
            await dd_user_stock.increment(
              { us_number_of_ladder: 1 },
              { where: { us_ticker_id: ladder.lad_ticker_id } }
            );
            await dd_stock.increment(
              { number_of_ladder: 1 },
              { where: { ticker_id: ladder.lad_ticker_id } }
            );
            alreadyAddInTable = true;
            break;
          }
        }

        if (!alreadyAddInTable) {
          const stockDetails = await findNameAndExchange(ladder.lad_ticker_id);

          // Ensure stockDetails is valid
          if (
            !stockDetails ||
            !stockDetails.ticker_isin_no ||
            !stockDetails.ticker_exchange
          ) {
            console.error(
              `Missing stock details for ticker ID: ${ladder.lad_ticker_id}`
            );
            continue; // Skip this iteration
          }

          // Add to user stocks
          await dd_user_stock.create({
            user_id: ladder.lad_user_id,
            us_ticker: ladder.lad_ticker,
            us_ticker_security_code: stockDetails.ticker_security_code || "",
            us_ticker_id: ladder.lad_ticker_id,
            us_ticker_isin_no: stockDetails.ticker_isin_no || "",
            us_ticker_exchange: stockDetails.ticker_exchange,
            us_number_of_ladder: 1,
            us_number_of_watchlist: 0,
            us_simulated_price: ladder.lad_initial_buy_price,
            us_simulated_number_of_ladder: 0,
            trading_mode:ladder.lad_trading_mode
          });

          // Add or find stock
          const [stock, created] = await dd_stock.findOrCreate({
            where: { ticker_id: ladder.lad_ticker_id },
            defaults: {
              stock_security_code: stockDetails.ticker_security_code || "",
              ticker_name: ladder.lad_ticker,
              stock_isin_no: stockDetails.ticker_isin_no,
              ticker_price: ladder.lad_initial_buy_price,
              number_of_ladder: 1,
              ticker_exchange: stockDetails.ticker_exchange,
            },
          });

          // Log for debugging
          if (created) {
            console.log("Created new stock entry:", stock);
          }
        }

        // Add ladder to results
        results.push({
          lad_ticker_id: ladder.lad_ticker_id,
          userStocks: findingLadder,
        });

        // Send notification email
        const attachments = [
          {
            filename: "emailVerificationIcon.png",
            path: global.__basedir + "/assets/emailVerificationIcon.png",
            cid: "envelopeLogo@123",
          },
        ];
        const paragaraphMessage =
          "A ladder of a stock got created but is not added in the dd_user_stock table";

        sendEmailToDevelopers(
          "saif.rahman@dozendiamonds.com",
          "cronErrorTemplat",
          `Stock not present in the dd_user_stock table`,
          {
            user: "12",
            errorMessage: `Following stock has failed to be added in the dd_user_stock table: ${ladder.lad_ticker_id} and ${ladder.lad_ticker}.`,
            tickerId: ladder.lad_ticker_id,
            paragaraphMessage,
            headerMessage: "Failed to add stock in dd_user_stock table",
          },
          attachments
        );
      }
    }

    // Respond with results
    res.json({ ladders: results });
  } catch (e) {
    console.error("Error in the ladderFinderFunction:", e);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

module.exports = { ladderFinderFunction };
