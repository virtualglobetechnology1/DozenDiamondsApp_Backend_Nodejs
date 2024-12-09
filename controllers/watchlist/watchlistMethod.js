const { dd_ticker_with_ladder } = require("../../models/tickerWithLadder/tickerWithLadderModel");

const decrementWatchlistCount = async (tickerId) => {
    try {
        const tickerRecord = await dd_ticker_with_ladder.findOne({
            where: { ladder_ticker_id: tickerId },
        });

        if (tickerRecord) {
            // Decrement the watchlist_count
            tickerRecord.watchlist_count -= 1;

            // Check if all counts are zero
            if (
                tickerRecord.watchlist_count <= 0 &&
                tickerRecord.ladder_count <= 0 &&
                tickerRecord.selected_ticker_count <= 0
            ) {
                // Delete the ticker record
                await tickerRecord.destroy();
                console.log(
                    `Ticker ${tickerRecord.ladder_ticker_name} removed as all counts reached zero.`
                );
            } else {
                // Ensure watchlist_count does not go below zero
                if (tickerRecord.watchlist_count < 0) {
                    tickerRecord.watchlist_count = 0;
                }
                // Save the updated record
                await tickerRecord.save();
                console.log(
                    `Ticker ${tickerRecord.ladder_ticker_name} updated: watchlist_count = ${tickerRecord.watchlist_count}, ladder_count = ${tickerRecord.ladder_count}, selected_ticker_count = ${tickerRecord.selected_ticker_count}.`
                );
            }
        } else {
            console.warn(`No ticker record found with ladder_ticker_id: ${tickerId}`);
        }
    } catch (error) {
        console.error("Error in decrementWatchlistCount:", error);
        throw error;
    }
};
const incrementWatchlistCount = async (tickerId, tickerName, price) => {
    try {
        const [tickerRecord, created] = await dd_ticker_with_ladder.findOrCreate({
            where: { ladder_ticker_id: tickerId },
            defaults: {
                ladder_ticker_name: tickerName,
                price,
                watchlist_count: 1, // Initially set to 1
                ladder_count: 0, // Default ladder count
                selected_ticker_count: 0, // Default selected ticker count
            },
        });

        if (!created) {
            // Increment the watchlist_count dynamically
            tickerRecord.watchlist_count += 1;
            await tickerRecord.save(); // Save the updated record
        }

        console.log(`Watchlist count for ticker ${tickerName} processed successfully!`);
    } catch (error) {
        console.error('Error in incrementWatchlistCount:', error);
        throw error;
    }
};


module.exports = { incrementWatchlistCount, decrementWatchlistCount }