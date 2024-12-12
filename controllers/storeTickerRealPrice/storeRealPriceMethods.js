const { dd_ticker_list } = require("../../models/symbolModels/symbolModel")
const { errorResponse } = require("../errorhandler/responseHandler")
const fetchGivenTickerSecurityCode = async (tickerList) => {

    try {
        const tickerSecurityCodes = await dd_ticker_list.findAll({ attributes: ["ticker", "ticker_security_code", "ticker_exchange"], where: { ticker: tickerList, ticker_exchange: ["NSE", "BSE"] }, raw: true })
        // console.log("tickerSecurityCodes", tickerSecurityCodes)
        //remove where ticker_security_code is null
        const tickerThatSecurityCodeIsNull = tickerSecurityCodes.filter(ticker => ticker.ticker_security_code == null);
        const tickerThatSecurityCodeIsNotNull = tickerSecurityCodes.filter(ticker => ticker.ticker_security_code != null);
        const bseTickerThatSecurityCodeIsNotNull = tickerThatSecurityCodeIsNotNull.filter(ticker => ticker.ticker_exchange == "BSE");
        const bseTickerSecurityCodeList = bseTickerThatSecurityCodeIsNotNull.map(ticker => ticker.ticker_security_code);
        const nseTickerThatSecurityCodeIsNotNull = tickerThatSecurityCodeIsNotNull.filter(ticker => ticker.ticker_exchange == "NSE");
        const nseTickerSecurityCodeList = nseTickerThatSecurityCodeIsNotNull.map(ticker => ticker.ticker_security_code);
        console.log("tickerThatSecurityCodeIsNull", tickerThatSecurityCodeIsNull.length);
        console.log("bseTickerThatSecurityCodeIsNotNull", bseTickerThatSecurityCodeIsNotNull.length);
        console.log("nseTickerThatSecurityCodeIsNotNull", nseTickerThatSecurityCodeIsNotNull.length);
        console.log("tickerThatSecurityCodeIsNotNull", tickerThatSecurityCodeIsNotNull.length);
        return { NSE: nseTickerSecurityCodeList, BSE: bseTickerSecurityCodeList }
    } catch (error) {
        throw error
    }
}

module.exports = { fetchGivenTickerSecurityCode }

