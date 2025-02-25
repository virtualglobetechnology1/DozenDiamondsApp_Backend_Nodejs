const { handleError } = require("../../helpers/validators");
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
} = require("../errorhandler/responseHandler");
const { dd_positions } = require("../../models/position/positionModels");
const {
  getLtpStockListByTokenSymbols,
} = require("../smartAPIs/smartApiFunctions");
const {
  generateRandomPrice,
  generateRandomNumericCode,
  generateDummyUSAISIN,
} = require("../reuse/reusableMethods");
const {
  incrementSelectedStockCount,
  decrementSelectedStockCount,
} = require("./selectedStockMethods");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const addStockInSstbl = async (req, res) => {
  try {
    const requestData = req.body;
    const userId = Number(req.params.id);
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

    const recentRun = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode.trading_mode },
      raw: true,
    });
    console.log("selectedBroker", selectedBroker);
    console.log("selectedBrokerId", selectedBrokerId);
    console.log("stockDetails", stockDetails);

    if (stockDetails == null) {
      errorResponse(res, 404, "Stock not found.");
    }
    console.log("stockDetails", stockDetails);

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
    if (isAlreadyAdded) {
      return successResponse(res, 208, "Stock already added", {
        description: "The Stock was already added.",
        suggestion:
          "Check the stock you already selected or not. or contact support for assistance.",
      });
    }

    //doing below dummy thing for USA stock after remove it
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
      });

      // await incrementSelectedStockCount(stockDetails.ticker_id, stockDetails.ticker, await generateRandomPrice(1000, 6000))
      return successResponse(
        res,
        201,
        "Stock added to selected stock successfully."
      );
    }
    if (stockDetails.ticker_security_code == null) {
      const tickerDetails = await getLtpStockListByTokenSymbols([
        stockDetails.ticker_security_code,
      ]);

      console.log("tickerDetails", tickerDetails);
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
      });

      return successResponse(
        res,
        201,
        "Stock added but random price is placed in selected stock successfully bcz of no ticker_security_code."
      );
    }
    let nseTokenSymbolList = null;
    let bseTokenSymbolList = null;
    if (stockDetails.ticker_exchange == "NSE") {
      nseTokenSymbolList = stockDetails.ticker_security_code;
    } else if (stockDetails.ticker_exchange == "BSE") {
      bseTokenSymbolList = stockDetails.ticker_security_code;
    }
    const tickerDetails = await getLtpStockListByTokenSymbols(
      [bseTokenSymbolList],
      [nseTokenSymbolList]
    );

    console.log("tickerDetails", tickerDetails);
    if (tickerDetails.success == false) {
      // return errorResponse(res, 500, tickerDetails.message, {
      //     description: ${tickerDetails.message},
      //     code: ${tickerDetails.errorcode},
      // })
      console.log("in the if statement");
      await dd_selected_stocks.create({
        ss_reg_id: userId,
        ss_ticker_id: stockDetails.ticker_id,
        ss_security_code: stockDetails.ticker_security_code,
        ss_ticker: stockDetails.ticker,
        ss_isin_no: stockDetails.ticker_isin_no,
        ss_exchange: stockDetails.ticker_exchange,
        ss_simulated_price: 5000,
        ss_ltp_provided_by_broker: 5000,
        recent_run: recentRun?.recent_run_id,
        trading_mode: tradingMode.trading_mode,
      });

      return successResponse(
        res,
        201,
        "Stock added to selected stock successfully(not by ltp from angelOne)."
      );
    }
    await dd_selected_stocks.create({
      ss_reg_id: userId,
      ss_ticker_id: stockDetails.ticker_id,
      ss_security_code: stockDetails.ticker_security_code,
      ss_ticker: stockDetails.ticker,
      ss_isin_no: stockDetails.ticker_isin_no,
      ss_exchange: stockDetails.ticker_exchange,
      ss_simulated_price: tickerDetails.fetched[0].ltp || "",
      ss_ltp_provided_by_broker: tickerDetails.fetched[0].ltp || "",
      recent_run: recentRun?.recent_run_id,
      trading_mode: tradingMode.trading_mode,
    });

    return successResponse(
      res,
      201,
      "Stock added to selected stock successfully."
    );
  } catch (error) {
    handleError(res, error);
  }
};
// const addStockInSstbl = async (req, res) => {
//   try {
//     const requestData = req.body;
//     const userId = Number(req.params.id);
//     const tickerId = requestData.tickerId;
//     const selectedBroker = req.current_selected_broker;
//     const selectedBrokerId = req.current_selected_broker_id;
//     const stockDetails = await dd_ticker_list.findByPk(tickerId, { raw: true });

//     console.log("selectedBroker", selectedBroker);
//     console.log("selectedBrokerId", selectedBrokerId);
//     console.log("stockDetails", stockDetails);

//     if (stockDetails == null) {
//       errorResponse(res, 404, "Stock not found.");
//     }
//     console.log("stockDetails", stockDetails);

//     const isAlreadyAdded = await dd_selected_stocks.findOne({
//       where: { ss_ticker_id: tickerId, ss_reg_id: userId, ss_removed: 0 },
//       raw: true,
//     });
//     if (isAlreadyAdded) {
//       return successResponse(res, 208, "Stock already added", {
//         description: "The Stock was already added.",
//         suggestion:
//           "Check the stock you already selected or not. or contact support for assistance.",
//       });
//     }

//     //doing below dummy thing for USA stock after remove it
//     if (stockDetails.ticker_country == "USA") {
//       await dd_selected_stocks.create({
//         ss_reg_id: userId,
//         ss_ticker_id: stockDetails.ticker_id,
//         ss_security_code: await generateRandomNumericCode(6),
//         ss_ticker: stockDetails.ticker,
//         ss_isin_no: await generateDummyUSAISIN(),
//         ss_exchange: stockDetails.ticker_exchange,
//         ss_simulated_price: await generateRandomPrice(1000, 6000),
//         ss_ltp_provided_by_broker: await generateRandomPrice(1000, 6000),
//       });

//       // await incrementSelectedStockCount(stockDetails.ticker_id, stockDetails.ticker, await generateRandomPrice(1000, 6000))
//       return successResponse(
//         res,
//         201,
//         "Stock added to selected stock successfully."
//       );
//     }
//     // if (stockDetails.ticker_exchange == "NSE") {
//       // const tickerDetails = await getLtpStockListByTokenSymbols([
//       //   stockDetails.ticker_security_code,
//       // ]);

//       console.log("tickerDetails", tickerDetails);
//     //   await dd_selected_stocks.create({
//     //     ss_reg_id: userId,
//     //     ss_ticker_id: stockDetails.ticker_id,
//     //     ss_security_code: await generateRandomNumericCode(6),
//     //     ss_ticker: stockDetails.ticker,
//     //     ss_isin_no: stockDetails.ticker_isin_no,
//     //     ss_exchange: stockDetails.ticker_exchange,
//     //     ss_simulated_price: await generateRandomPrice(1000, 6000),
//     //     ss_ltp_provided_by_broker: await generateRandomPrice(1000, 6000),
//     //   });

//     //   await incrementSelectedStockCount(
//     //     stockDetails.ticker_id,
//     //     stockDetails.ticker,
//     //     await generateRandomPrice(1000, 6000)
//     //   );
//     //   return successResponse(
//     //     res,
//     //     201,
//     //     "Stock added but random price is placed in selected stock successfully bcz of no ticker_security_code."
//     //   );
//     // }
//     let nseTokenSymbolList = null;
//     let bseTokenSymbolList = null;
//     if (stockDetails.ticker_exchange == "NSE") {
//       nseTokenSymbolList = stockDetails.ticker_security_code;
//     } else if (stockDetails.ticker_exchange == "BSE") {
//       bseTokenSymbolList = stockDetails.ticker_security_code;
//     }
//     const tickerDetails = await getLtpStockListByTokenSymbols(
//       [bseTokenSymbolList],
//       [nseTokenSymbolList]
//     );

//     console.log("tickerDetails", tickerDetails);
//     if (tickerDetails.success == false) {
//       // return errorResponse(res, 500, tickerDetails.message, {
//       //     description: `${tickerDetails.message}`,
//       //     code: `${tickerDetails.errorcode}`,
//       // })
//       console.log("in the if statement");
//       await dd_selected_stocks.create({
//         ss_reg_id: userId,
//         ss_ticker_id: stockDetails.ticker_id,
//         ss_security_code: stockDetails.ticker_security_code,
//         ss_ticker: stockDetails.ticker,
//         ss_isin_no: stockDetails.ticker_isin_no,
//         ss_exchange: stockDetails.ticker_exchange,
//         ss_simulated_price: 5000,
//         ss_ltp_provided_by_broker: 5000,
//       });

//       await incrementSelectedStockCount(
//         stockDetails.ticker_id,
//         stockDetails.ticker,
//         await generateRandomPrice(1000, 6000)
//       );
//       return successResponse(
//         res,
//         201,
//         "Stock added to selected stock successfully(not by ltp from angelOne)."
//       );
//     }
//     await dd_selected_stocks.create({
//       ss_reg_id: userId,
//       ss_ticker_id: stockDetails.ticker_id,
//       ss_security_code: stockDetails.ticker_security_code,
//       ss_ticker: stockDetails.ticker,
//       ss_isin_no: stockDetails.ticker_isin_no,
//       ss_exchange: stockDetails.ticker_exchange,
//       ss_simulated_price: tickerDetails.fetched[0].ltp||'',
//       ss_ltp_provided_by_broker: tickerDetails.fetched[0].ltp||'',
//     });

//     await incrementSelectedStockCount(
//       stockDetails.ticker_id,
//       stockDetails.ticker,
//       await generateRandomPrice(1000, 6000)
//     );
//     return successResponse(
//       res,
//       201,
//       "Stock added to selected stock successfully."
//     );
//   } catch (error) {
//     handleError(res, error);
//   }
// };

const removeStockInSstbl = async (req, res) => {
  try {
    const requestData = req.body;
    const userId = convertToUnits(req.params.id);
    const tickerId = requestData.tickerId;
    const istickerIdPresentInSStbl = await dd_selected_stocks.findOne({
      where: { ss_reg_id: userId, ss_ticker_id: tickerId, ss_removed: 0 },
      raw: true,
    });
    // console.log("istickerIdPresentInSStbl", istickerIdPresentInSStbl)
    if (istickerIdPresentInSStbl == null) {
      return errorResponse(res, 404, "Ticker not found", {
        description: "Invalid ticker ID.",
        suggestion: "Check the ticker id or contact support for assistance.",
      });
    }
    // await dd_positions.findOne({ where: { postn_ticker_id: tickerId }, raw: true })
    const isSsRemoved = await dd_selected_stocks.update(
      { ss_removed: 1 },
      {
        where: { ss_reg_id: userId, ss_ticker_id: tickerId },
      }
    );
    // await decrementSelectedStockCount(tickerId);
    return successResponse(res, 200, "Stock removed successfully", isSsRemoved);
  } catch (error) {
    errorResponse(res, 500);
  }
};
const fetchStocksInSstbl = async (req, res) => {
  try {
    const requestData = req.body;

    const userId = Number(req.params.id);
    const tradingMode = await dd_user_configurations.findOne({
      attributes: ["trading_mode"],
      where: {
        reg_id: userId,
      },
      raw: true,
    });
    console.log("here is the tradingMode", tradingMode);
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
    errorResponse(res, 500);
  }
};
const updateCashAllocate = async (req, res) => {
  try {
    const requestData = req.body;
    const userId = Number(req.params.id);
    const tickerId = requestData.tickerId;
    const amount = requestData.amount;
    const isSsAmountUpdated = await dd_selected_stocks.update(
      { ss_allocated_amount: amount },
      {
        where: { ss_reg_id: userId, ss_ticker_id: tickerId },
        raw: true,
      }
    );
    return successResponse(res, 200, "Success", isSsAmountUpdated);
  } catch (error) {
    errorResponse(res, 500);
  }
};

const fetchSsListWithLadderNames = async (req, res) => {
  try {
    const userRegId = parseInt(req.params.id);

    if (!userRegId) {
      return res.status(400).send({
        status: false,
        message: "Missing required fields in request params id",
        error: {
          description: "Validation error",
          suggestion:
            "Ensure all required fields are provided in the request parameters.",
        },
      });
    }

    const isUserExist = await dd_registrations.findOne({
      where: { reg_id: userRegId },
      raw: true,
    });
    if (!isUserExist) {
      return res.status(404).send({
        status: false,
        error: {
          description: "Not-Found-error",
          suggestion: "The user does not exist in the system.",
        },
        message: "Not an register user",
      });
    }
    const sSList = await dd_selected_stocks.findAll({
      where: { ss_reg_id: userRegId },
      raw: true,
    });

    if (sSList.length === 0) {
      return res.status(200).send({
        status: true,
        message: "No stock found",
        sucess: {
          description: "No stock items were found in the draft.",
          suggestion: "Please add stocks to the draft and try again.",
        },
        data: [],
      });
    }

    const result = await Promise.all(
      stockDraftList.map(async (stock) => {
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
    return successResponse(res, 200, "Success", result);
    return res.status(200).send({
      status: true,
      message: "Success",
      sucess: {
        suggestion: "Continue with the retrieved data as needed.",
        description: "The data was retrieved successfully.",
      },

      data: result,
    });
  } catch (error) {
    errorResponse(res, 500);
  }
};

module.exports = {
  addStockInSstbl,
  fetchStocksInSstbl,
  updateCashAllocate,
  fetchSsListWithLadderNames,
  removeStockInSstbl,
};
