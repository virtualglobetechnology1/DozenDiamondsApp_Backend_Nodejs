
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const {
    errorResponse,
    successResponse,
    BadRequestError,
    NotFoundError,
    InternalServerError,
} = require("../errorhandler/responseHandler");
const {
    getLtpStockListByTokenSymbols,
} = require("../smartAPIs/smartApiFunctions");
const {
    generateRandomPrice,
    generateRandomNumericCode,
    generateDummyUSAISIN,
} = require("../reuse/reusableMethods");
const { incrementSelectedStockCount } = require("../selectedStocks/selectedStockMethods");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { dd_user_configurations } = require("../../util/associations");
const addStockInUserStockTable = async (req, res) => {
    try {
        const { tickerId } = req.body;
        const userId = Number(req.params.id);
        if (!userId) {
            return errorResponse(
              res,
              new BadRequestError("Validation Error", 400, "Missing required 'id' field in request params."),
              req.url
            );
          }
          if (!tickerId) {
            return errorResponse(
              res,
              new BadRequestError("Validation Error", 400, "Missing required 'tickerId' in request body."),
              req.url
            );
          }
        const stockDetails = await dd_ticker_list.findByPk(tickerId, { raw: true });
        if (!stockDetails) {
            return errorResponse(
              res,
              new NotFoundError("Stock Not Found", 404, "The requested stock does not exist."),
              req.url
            );
          }
        const tradingMode = await dd_user_configurations.findOne({attributes: ["trading_mode"], where: {user_id: userId}, raw: true})
        const recentRun = await dd_recent_run.findOne({where:{user_id: userId , trading_mode:tradingMode?.trading_mode}})
          
        const isAlreadyAdded = await dd_user_stock.findOne({
            where: { us_ticker_id: tickerId, user_id: userId, isDeleteUserStock: false },
            raw: true,
        });
        if (isAlreadyAdded) {
            return successResponse(res, 208, "Stock already added", {
                description: "The Stock was already added.",
                suggestion:
                    "Check the stock you already selected or contact support for assistance.",
            });
        }
        let simulatedPrice = await generateRandomPrice(1000, 6000);

        if (stockDetails.ticker_country === "USA") {
           const userStock = await dd_user_stock.create({
                user_id: userId,
                us_ticker_id: stockDetails.ticker_id,
                us_ticker: stockDetails.ticker,
                us_ticker_security_code: await generateRandomNumericCode(6),
                us_ticker_isin_no: await generateDummyUSAISIN(),
                us_ticker_exchange: stockDetails.ticker_exchange,
                us_simulated_price: simulatedPrice,
                trading_mode:tradingMode?.trading_mode
            });
         

            await dd_user_stock.update({recent_run:recentRun?.dataValues?.recent_run_id },{ where: {us_id: userStock?.dataValues?.us_id ,user_id: userId } })

            return successResponse(res, 201, "Stock Added Successfully.");
        }

        if (!stockDetails.ticker_security_code) {
          const userStock =  await dd_user_stock.create({
                user_id: userId,
                us_ticker_id: stockDetails.ticker_id,
                us_ticker: stockDetails.ticker,
                us_ticker_security_code: await generateRandomNumericCode(6),
                us_ticker_isin_no: stockDetails.ticker_isin_no,
                us_ticker_exchange: stockDetails.ticker_exchange,
                us_simulated_price: simulatedPrice,
                trading_mode:tradingMode?.trading_mode
            });

            await dd_user_stock.update({recent_run:recentRun?.dataValues?.recent_run_id },{ where: {us_id: userStock?.dataValues?.us_id ,user_id: userId } })

            // await incrementSelectedStockCount(stockDetails.ticker_id, stockDetails.ticker, await generateRandomPrice(1000, 6000))
            return successResponse(
                res,
                201,
                "Stock added with random price due to missing ticker_security_code."
            );
        }

        // const tokenSymbolList = [stockDetails.ticker_security_code];
        let bseSecurityCode = null
        let nseSecurityCode = null
        if (stockDetails.ticker_exchange == "NSE") {
            nseSecurityCode = [stockDetails.ticker_security_code]
        }
        else if (stockDetails.ticker_exchange == "BSE") {
            bseSecurityCode = [stockDetails.ticker_security_code]
        }
        const tickerDetails = await getLtpStockListByTokenSymbols(bseSecurityCode, nseSecurityCode);

        console.log("tickerDetails", tickerDetails)
        if (!tickerDetails.success) {
           const userStock = await dd_user_stock.create({
                user_id: userId,
                us_ticker_id: stockDetails.ticker_id,
                us_ticker: stockDetails.ticker,
                us_ticker_security_code: stockDetails.ticker_security_code,
                us_ticker_isin_no: stockDetails.ticker_isin_no,
                us_ticker_exchange: stockDetails.ticker_exchange,
                us_simulated_price: 5000,
                trading_mode:tradingMode?.trading_mode
            });

            await dd_user_stock.update({recent_run:recentRun?.dataValues?.recent_run_id },{ where: {us_id: userStock?.dataValues?.us_id ,user_id: userId } })

            // await incrementSelectedStockCount(stockDetails.ticker_id, stockDetails.ticker, await generateRandomPrice(1000, 6000))
            return successResponse(
                res,
                201,
                "Stock added to selected stock successfully(not by ltp from angelOne)."
            );
        }

        console.log("tickerDetails888888",tickerDetails)
      const userStock =  await dd_user_stock.create({
            user_id: userId,
            us_ticker_id: stockDetails.ticker_id,
            us_ticker: stockDetails.ticker,
            us_ticker_security_code: stockDetails.ticker_security_code,
            us_ticker_isin_no: stockDetails.ticker_isin_no,
            us_ticker_exchange: stockDetails.ticker_exchange,
            us_simulated_price: tickerDetails.fetched[0].ltp,
            trading_mode:tradingMode?.trading_mode
        });

        await dd_user_stock.update({recent_run:recentRun?.dataValues?.recent_run_id },{ where: { us_id: userStock?.dataValues?.us_id ,user_id: userId } })
        return successResponse(res, 201, "Stock Added successfully.");
    } catch (error) {
        console.error("Error in addStockInUserStockTable:", error);
        return errorResponse(
            res,
            new InternalServerError("Server Error", 500, "An unexpected error occurred. Please try again later."),
            req.url
          );
    }
};

module.exports = { addStockInUserStockTable }
