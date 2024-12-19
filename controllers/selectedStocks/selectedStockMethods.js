const { dd_user_stock } = require("../../models/stock/userStocksModel")
const { dd_ticker_with_ladder } = require("../../models/tickerWithLadder/tickerWithLadderModel")
const { dd_selected_stocks } = require("../../util/associations")
const { errorResponse } = require("../errorhandler/responseHandler")


const getLadderCreationTickers = async (userId) => {

    try {
        const ladderCreationTickerList = await dd_selected_stocks.findAll({
            attributes: ["ss_id", "ss_reg_id", "ss_ticker_id", "ss_ticker", ["ss_simulated_price", "ss_current_price"], "ss_exchange",]
            , where: { ss_reg_id: userId, ss_removed: 0 }, raw: true
        })

        const ladderCreationTickerIdList = await dd_user_stock.findAll({
            attributes: ["us_ticker_id","us_id","us_ticker","us_ticker_security_code", "us_ticker_isin_no", "us_ticker_exchange","us_number_of_ladder","us_simulated_price"],
            where: { user_id: userId }, raw: true
        })
            
        
        // const currentTradingMode = await checkCurrentSimulationMode(userId)
        // console.log("ladderCreationTickerList", ladderCreationTickerList)
        return { status: true, messsage: "Success", statusCode: 200, data: { ladder_creation_ticker_list:ladderCreationTickerList } }
    }
    catch (error) {
        console.log("error", error)
        errorResponse(res, 500)
    }
}

const decrementSelectedStockCount = async (tickerId) => {
    try {
        const tickerRecord = await dd_ticker_with_ladder.findOne({
            where: { ladder_ticker_id: tickerId },
        });

        if (tickerRecord) {
            // Decrement the selected_ticker_count
            tickerRecord.selected_ticker_count -= 1;

            // Check if all counts are zero
            if (
                tickerRecord.selected_ticker_count <= 0 &&
                tickerRecord.ladder_count <= 0 &&
                tickerRecord.watchlist_count <= 0
            ) {
                // Delete the ticker record
                await tickerRecord.destroy();
                console.log(
                    `Ticker ${tickerRecord.ladder_ticker_name} removed as all counts reached zero.`
                );
            } else {
                // Ensure selected_ticker_count does not go below zero
                if (tickerRecord.selected_ticker_count < 0) {
                    tickerRecord.selected_ticker_count = 0;
                }
                // Save the updated record
                await tickerRecord.save();
                console.log(
                    `Ticker ${tickerRecord.ladder_ticker_name} updated: selected_ticker_count = ${tickerRecord.selected_ticker_count}, ladder_count = ${tickerRecord.ladder_count}, watchlist_count = ${tickerRecord.watchlist_count}.`
                );
            }
        } else {
            console.warn(`No ticker record found with ladder_ticker_id: ${tickerId}`);
        }
    } catch (error) {
        console.error("Error in decrementSelectedStockCount:", error);
        throw error;
    }
};

const incrementSelectedStockCount = async (tickerId, tickerName, price) => {
    try {
        const [tickerRecord, created] = await dd_ticker_with_ladder.findOrCreate({
            where: { ladder_ticker_id: tickerId },
            defaults: {
                ladder_ticker_name: tickerName,
                price,
                watchlist_count: 0, // Initially set to 1
                ladder_count: 0, // Default ladder count
                selected_ticker_count: 1, // Default selected ticker count
            },
        });

        if (!created) {
            // Increment the watchlist_count dynamically
            tickerRecord.selected_ticker_count += 1;
            await tickerRecord.save(); // Save the updated record
        }

        console.log(`Watchlist count for ticker ${tickerName} processed successfully!`);
    } catch (error) {
        console.error('Error in incrementWatchlistCount:', error);
        throw error;
    }
};


module.exports = { getLadderCreationTickers, decrementSelectedStockCount, incrementSelectedStockCount }