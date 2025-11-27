const {
  dd_selected_stocks,
} = require("../../models/stock/selectedStocksModel");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const {
  dd_registrations,
  dd_user_configurations,
} = require("../../util/associations");
const { convertToUnits } = require("../reuse/conversion");
const {
  errorResponse,
  successResponse,
  NotFoundError,
  BadRequestError,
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

const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const { generateSmartApiToken } = require("../cronScheduler/corn");
const addStockInSstbl = async (req, res) => {
  try {
   let count = 1;
    const requestData = req.body;
    const userId = Number(req.userId);
    const tickerId = requestData.tickerId;
    const selectedBroker = req.current_selected_broker;
    const selectedBrokerId = req.current_selected_broker_id;
    const stockDetails = await dd_ticker_list.findByPk(tickerId, { raw: true });

    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: {
        reg_id: userId,
      },
      raw: true,
    });

    if (!tradingMode) {
      return errorResponse(
        res,
        new BadRequestError(
          "Trading Mode Not Found",
          400,
          "User trading mode configuration is missing."
        )
      );
    }

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode.trading_mode },
      raw: true,
    });

    const isAlreadyAdded = await dd_selected_stocks.findOne({
      where: {
        trading_mode: tradingMode.trading_mode,
        ss_ticker_id: tickerId,
        ss_reg_id: userId,
        ss_removed: 0,
        isDeletedSelectedStocks: false,
      },
      raw: true,
    });
    console.log("isAlreadyAdded", isAlreadyAdded);
    if (isAlreadyAdded) {
      return successResponse(res, 208, "Stock already added", {
        description: "The Stock was already added.",
        suggestion:
          "Check the stock you already selected or not. or contact support for assistance.",
      });
    }
const maxOrder = await dd_selected_stocks.max("sort_order", {
  where: {
    ss_reg_id: userId,
    trading_mode: tradingMode.trading_mode,
    isDeletedSelectedStocks: 0,
    ss_removed: 0
  }
});
// If null, start at 1
const nextOrder = (maxOrder || 0) + 1;

    if (stockDetails.ticker_country == "USA") {
      await dd_selected_stocks.create({
        ss_reg_id: userId,
        ss_ticker_id: stockDetails.ticker_id,
        ss_security_code: await generateRandomNumericCode(6),
        ss_ticker: stockDetails.ticker,
        ss_isin_no: await generateDummyUSAISIN(),
        ss_exchange: stockDetails.ticker_exchange,
        ss_simulated_price: await generateRandomPrice(1000, 6000),
        ss_ltp_provided_by_broker: await generateRandomPrice(1000, 6000),
        recent_run: recentRun?.recent_run_id,
        trading_mode: tradingMode.trading_mode,
        sort_order: nextOrder 
      });

      return successResponse(res, 201, "Stock added successfully.");
    }
    if (!stockDetails.ticker_security_code) {
      const tickerDetails = await getLtpStockListByTokenSymbols([
        stockDetails.ticker_security_code,
      ]);

      await dd_selected_stocks.create({
        ss_reg_id: userId,
        ss_ticker_id: stockDetails.ticker_id,
        ss_security_code: await generateRandomNumericCode(6),
        ss_ticker: stockDetails.ticker,
        ss_isin_no: stockDetails.ticker_isin_no,
        ss_exchange: stockDetails.ticker_exchange,
        ss_simulated_price: await generateRandomPrice(1000, 6000),
        ss_ltp_provided_by_broker: await generateRandomPrice(1000, 6000),
        recent_run: recentRun?.recent_run_id,
        trading_mode: tradingMode.trading_mode,
        sort_order: nextOrder 
      });

      return successResponse(
        res,
        201,
        "Stock added with a random price due to missing ticker_security_code."
      );
    }
    let nseTokenSymbolList = null;
    let bseTokenSymbolList = null;
    if (stockDetails.ticker_exchange == "NSE") {
      nseTokenSymbolList = stockDetails.ticker_security_code;
    } else if (stockDetails.ticker_exchange == "BSE") {
      bseTokenSymbolList = stockDetails.ticker_security_code;
    }
    let tickerDetails = await getLtpStockListByTokenSymbols(
      [bseTokenSymbolList],
      [nseTokenSymbolList]
    );

    console.log("tickerDetails_______________", tickerDetails);

    while (count < 2 && (
      (tickerDetails.errorCode && ["AG8001", "AB4030"].includes(tickerDetails.errorCode)) ||
      (tickerDetails.unfetched && tickerDetails.unfetched.some(item => ["AG8001", "AB4030"].includes(item.errorCode)))
    )) {
      await generateSmartApiToken();
      tickerDetails = await getLtpStockListByTokenSymbols(
        [bseTokenSymbolList],
        [nseTokenSymbolList]
      );
      count++;
    }
    const ltpPrice =
      tickerDetails.success == false
        ? 5000
        : tickerDetails.fetched[0]?.ltp || 5000;

    await dd_selected_stocks.create({
      ss_reg_id: userId,
      ss_ticker_id: stockDetails.ticker_id,
      ss_security_code: stockDetails.ticker_security_code,
      ss_ticker: stockDetails.ticker,
      ss_isin_no: stockDetails.ticker_isin_no,
      ss_exchange: stockDetails.ticker_exchange,
      ss_simulated_price: ltpPrice,
      ss_ltp_provided_by_broker: ltpPrice,
      recent_run: recentRun?.recent_run_id,
      trading_mode: tradingMode.trading_mode,
      sort_order: nextOrder 
    });

    return successResponse(
      res,
      201,
      "Stock added to selected stock successfully."
    );
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};

const removeStockInSstbl = async (req, res) => {
  try {
    const requestData = req.body;
    const userId = convertToUnits(req.userId);
    const tickerId = requestData.tickerId;
    if (!tickerId) {
      return errorResponse(
        res,
        new BadRequestError(
          "Missing Required Field",
          400,
          "Ticker ID is required to remove a stock."
        ),
        req.url
      );
    }
    const istickerIdPresentInSStbl = await dd_selected_stocks.findOne({
      where: { ss_reg_id: userId, ss_ticker_id: tickerId, ss_removed: 0 },
      raw: true,
    });

    if (!istickerIdPresentInSStbl) {
      return errorResponse(
        res,
        new NotFoundError(
          "Ticker Not Found",
          404,
          "Invalid ticker ID or stock already removed."
        ),
        req.url
      );
    }

    const isSsRemoved = await dd_selected_stocks.update(
      { ss_removed: 1 },
      {
        where: { ss_reg_id: userId, ss_ticker_id: tickerId },
      }
    );

    return successResponse(res, 200, "Stock removed successfully", {
      affectedRows: isSsRemoved[0],
    });
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};
const fetchStocksInSstbl = async (req, res) => {
  try {
    const userId = Number(req.userId);
    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: {
        reg_id: userId,
      },
      raw: true,
    });
    const selectedStockList = await dd_selected_stocks.findAll({
      where: {
        ss_reg_id: userId,
        ss_removed: 0,
        isDeletedSelectedStocks: false,
        trading_mode: tradingMode.trading_mode,
      },
      raw: true,
      logging: console.log,
    });

    console.log("selectedStockList", selectedStockList);
    if (selectedStockList.length <= 0) {
      return successResponse(res, 200, "No Stock Found", selectedStockList);
    }
    return successResponse(res, 200, "Success", selectedStockList);
  } catch (error) {
    console.error("Error in fetchStockInSstbl:", error);
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};
const updateCashAllocate = async (req, res) => {
  try {
    const { tickerId, amount } = req.body;
    const userId = Number(req.userId);

    if (!tickerId || !amount) {
      return errorResponse(
        res,
        new BadRequestError(
          "Missing required fields",
          400,
          "Both `tickerId` and `amount` are required."
        ),
        req.url
      );
    }

    const isSsAmountUpdated = await dd_selected_stocks.update(
      { ss_allocated_amount: amount },
      {
        where: { ss_reg_id: userId, ss_ticker_id: tickerId },
        raw: true,
      }
    );

    if (isSsAmountUpdated[0] === 0) {
      return errorResponse(
        res,
        new NotFoundError(
          "Stock allocation update failed",
          404,
          "No matching stock found for the given `userId` and `tickerId`."
        ),
        req.url
      );
    }

    return successResponse(res, 200, "Cash allocation updated successfully", {
      userId,
      tickerId,
      allocatedAmount: amount,
    });
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};

const fetchSsListWithLadderNames = async (req, res) => {
  try {
    const userRegId = parseInt(req.userId);

    if (!userRegId) {
      return errorResponse(
        res,
        new BadRequestError(
          "Validation Error",
          400,
          "Missing required 'id' field in request params."
        ),
        req.url
      );
    }

    const isUserExist = await dd_registrations.findOne({
      where: { reg_id: userRegId },
      raw: true,
    });
    if (!isUserExist) {
      return errorResponse(
        res,
        new NotFoundError(
          "User Not Found",
          404,
          "The user does not exist in the system."
        ),
        req.url
      );
    }
    const sSList = await dd_selected_stocks.findAll({
      where: { ss_reg_id: userRegId },
      raw: true,
    });

    if (sSList.length === 0) {
      return successResponse(res, 200, "No stocks found", []);
    }

    const result = await Promise.all(
      sSList.map(async (stock) => {
        const ladderNames = await getLadderNames(userRegId, stock.ticker);
        const currentPrice = await getMarketPriceByticker(
          stock.ticker,
          userRegId
        );

        return {
          ticker: stock.ticker,
          currentPrice: currentPrice,
          ladderName: ladderNames,
        };
      })
    );
    return successResponse(res, 200, "Stock List Retrieved", result);
  } catch (error) {
    console.error("Error in fetchSsListWithLadderNames:", error);
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};

module.exports = {
  addStockInSstbl,
  fetchStocksInSstbl,
  updateCashAllocate,
  fetchSsListWithLadderNames,
  removeStockInSstbl,
};
