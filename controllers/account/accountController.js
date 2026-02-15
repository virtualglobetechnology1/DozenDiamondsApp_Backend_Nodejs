const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const {
  successResponse,
  errorResponse,
  BadRequestError,
  NotFoundError,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { convertToUnits, convertToCurrency } = require("../reuse/conversion");
const {
  getLtpStockListByTokenSymbols,
} = require("../smartAPIs/smartApiFunctions");
const {
  getPositionValueRequiredParameterList,
} = require("../position/positionMethods");
const {
  getUnrealizedProfitRequiredParameterList,
} = require("../trade/tradeMethods");
const {
  getSimulatedCurrentPriceWithTickerAndTickerId,
} = require("../reuse/reusableMethods");
const { generateSmartApiToken } = require("../cronScheduler/corn");
const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const { Sequelize, Op } = require("sequelize");
const { dd_trades } = require("../../models/trade/tradeModels");
const { dd_orders } = require("../../models/order/orderModel");
const { dd_selected_stocks } = require("../../util/associations");
const { dd_user_stock } = require("../../models/stock/userStocksModel");
const { dd_transactions } = require("../../models/transactions/ddTransactionModel");
const TradingService = require("../../broker/tradingService");
const { dd_brokerage_and_taxes } = require("../../models/brokerageAndTaxes/brokerageAndTaxes");
const { createTransaction } = require("./accountMethods");

const getAccountDetailsApi = async (req, res) => {
  try {
    successResponse(res);
  } catch (error) {
    errorResponse(res, 500);
  }
};

const addFundToUserAccount = async (req, res) => {
  // const request_time = moment().format("HH:mm:ss");
  try {
    let data = req.body;
    const userId = parseInt(req.params.id);
    const tradingMode = req.current_trading_mode;
    if (!req.params.id) {
      return res.status(400).send({
        status: false,
        message: "User id is required field in params",
        error: {
          description: "Missing user ID in request parameters",
          suggestion: "Please provide the user ID in the request parameters.",
        },
      });
    }

    const findAccountCashDepositeAndCashLeftAndFundsInPlay =
      await dd_user_account_details.findOne({
        attributes: [
          "account_cash_deposit",
          "account_cash_left",
          "account_funds_in_play",
        ],
        where: {
          account_user_id: userId,
          account_trading_mode: tradingMode,
          isAccountDetailsDeleted: false,
        },
        raw: true,
      });

    if (!findAccountCashDepositeAndCashLeftAndFundsInPlay) {
      return res.status(404).send({
        status: false,
        message: "Error, user account not found.",
        error: {
          description: "User account not found",
          suggestion: "Please ensure you have provided the correct user ID.",
        },
      });
    }
    const updateAccountCashDeposite = (
      convertToCurrency(userAccDetails.account_cash_deposit) +
      convertToCurrency(data.amount)
    ).toFixed(2);
    const updateAccountCashleft = (
      convertToCurrency(userAccDetails.account_cash_left) +
      convertToCurrency(data.amount)
    ).toFixed(2);
    const updateAccountFundsInPlay = (
      convertToCurrency(userAccDetails.account_funds_in_play) +
      convertToCurrency(data.amount)
    ).toFixed(2);
    await dd_user_account_details.update(
      {
        account_cash_deposit: updateAccountCashDeposite,
        account_cash_left: updateAccountCashleft,
        account_funds_in_play: updateAccountFundsInPlay,
      },
      { where: { user_id: userId, account_trading_mode: tradingMode, isAccountDetailsDeleted: false }, raw: true }
    );
    return successResponse(res, 200, "Fund Added Successfully", {
      description: "The fund was added successfully.",
      suggestion: "Proceed with the next step.",
    });
  } catch (error) {
    errorResponse(res, 500);
  }
};
const getUserAccountCashDetails = async (req, res) => {
  try {
    const userId = parseInt(req.userId);
    const tradingMode = req.current_trading_mode;

    if (!userId || isNaN(userId)) {
      return errorResponse(
        res,
        new BadRequestError(
          "Invalid User ID",
          400,
          "The provided user ID is not valid."
        ),
        req.url
      );
    }

    const accountDetails = await dd_user_account_details.findOne({
      attributes: [
        "account_unallocated_cash",
        "account_cash_left_in_ladders",
        "account_cash_needed_for_active_ladders",
        "account_extra_cash_left",
        "account_extra_cash_generated",
        "account_cash_for_new_ladders",
        "account_funds_in_play",
        "account_cash_left",
      ],
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });
    if (!accountDetails) {
      return errorResponse(
        res,
        new NotFoundError(
          "Account Details Not Found",
          404,
          "No account details found for the given user ID and trading mode."
        ),
        req.url
      );
    }
    return successResponse(res, 200, "Success", accountDetails);
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};
const getUserAccountDetails = async (req, res) => {
  try {
    const userId = parseInt(req.userId);
    const tradingMode = req.current_trading_mode;
    let accountDetails = await dd_user_account_details.findOne({
      attributes: { exclude: ["createdAt", "updatedAt"] },
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });

    if (!accountDetails) {
      return errorResponse(
        res,
        new NotFoundError(
          "Account Details Not Found",
          404,
          "No account details found for the given user."
        ),
        req.originalUrl
      );
    }
    console.log("accountDetails", accountDetails);
    accountDetails.position_value_required_parameters =
      await getPositionValueRequiredParameterList(userId);
    accountDetails.unrealized_profit_required_parameters =
      await getUnrealizedProfitRequiredParameterList(userId);
    console.log("accountDetails1234", accountDetails);
    const ladderDetails = await dd_ladders_implementation.findOne({
      attributes: [
        [
          Sequelize.fn(
            "SUM",
            Sequelize.where(Sequelize.col("lad_status"), "ACTIVE")
          ),
          "active_count",
        ],
        [
          Sequelize.fn(
            "SUM",
            Sequelize.where(Sequelize.col("lad_status"), "INACTIVE")
          ),
          "inactive_count",
        ],
        [
          Sequelize.fn(
            "SUM",
            Sequelize.where(Sequelize.col("lad_status"), "CASH-EMPTY")
          ),
          "cash_empty_count",
        ],
      ],
      where: {
        lad_user_id: userId,
        lad_trading_mode: tradingMode,
        isDeleteLadImp: false,
      },
      raw: true,
    });

    if (!ladderDetails) {
      return errorResponse(
        res,
        new NotFoundError(
          "Ladder Details Not Found",
          404,
          "Ladder details not found for the given user."
        ),
        req.originalUrl
      );
    }

    const transactionDetails = await dd_transactions.findOne({
      where: { user_id: userId },
      order: [["createdAt", "DESC"]],
    });



    console.log("ladderDetails", ladderDetails);
    const activeTradesCount = await dd_trades.count({
      where: {
        trade_user_id: userId,
        trade_status: "UNSETTLED",
        trade_trading_mode: tradingMode,
        isDeleteTrade: false,
      },
      raw: true,
    });

    const activeOpenOrdersCount = await dd_orders.count({
      where: {
        order_user_id: userId,
        order_status: "OPEN",
        order_trading_mode: tradingMode,
        isDeletedOrders: false,
      },
      raw: true,
    });

    const sSList = await dd_user_stock.findAll({
      attributes: ["us_ticker"],
      where: {
        user_id: userId,
        isDeleteUserStock: false,
        trading_mode: tradingMode,
      },
      raw: true,
    });

    const visitedTickers = [...new Set(sSList.map((ss) => ss.us_ticker))];

    accountDetails.account_active_ladders_count = convertToCurrency(
      ladderDetails.active_count
    );
    accountDetails.account_inactive_ladders_count = convertToCurrency(
      ladderDetails.inactive_count
    );
    accountDetails.account_cash_empty_count = convertToCurrency(
      ladderDetails.cash_empty_count
    );
    accountDetails.account_unsettled_trades_count =
      convertToCurrency(activeTradesCount);
    accountDetails.account_open_orders_count = convertToCurrency(
      activeOpenOrdersCount
    );
    accountDetails.account_selected_tickers_count = convertToCurrency(
      visitedTickers.length
    );

    //find CurrentPrice According to trading mode
    let currenPriceParameterList = [];
    if (true) {
      let tickerList = accountDetails.position_value_required_parameters.map(
        (ele) => {
          return ele.postn_ticker_id;
        }
      );
      currenPriceParameterList =
        await getSimulatedCurrentPriceWithTickerAndTickerId(
          tickerList,
          userId,
          tradingMode
        );
    } else {
      currenPriceParameterList = await getLtpStockListByTokenSymbols();
    }
    accountDetails.currentPrices = currenPriceParameterList;

    if (tradingMode === "REAL") {
      const user = { broker: "AngelOne", userId };
      const traTradingService = await TradingService.create(user);

      // Fetch funds and margin
      const fundsAndMarginData = await traTradingService.getFundsAndMargin();
      accountDetails.account_transaction_cash_left =
        convertToCurrency(fundsAndMarginData.utilisedpayout) +
        convertToCurrency(fundsAndMarginData.utiliseddebits);

      // Latest cumulative brokerage and taxes
      const brokerageAndTaxes = await dd_brokerage_and_taxes.findOne({
        where: { reg_id: userId },
        order: [["createdAt", "DESC"]],
        attributes: ["cumulative_charges"],
        raw:true
      });
      
      accountDetails.cumulative_charges =
        convertToCurrency(brokerageAndTaxes?.cumulative_charges || 0);

      // Current price mapping
      const currentPriceSet = {};
      if (Array.isArray(accountDetails.currentPrices)) {
        for (const priceData of accountDetails.currentPrices) {
          if (priceData?.us_ticker_id != null) {
            currentPriceSet[priceData.us_ticker_id] = convertToCurrency(
              priceData.us_ltp_provided_by_broker || 0
            );
          }
        }
      }

      // Calculate total stock value
      let totalStockValue = 0;
      if (Array.isArray(accountDetails.position_value_required_parameters)) {
        for (const postnData of accountDetails.position_value_required_parameters) {
          if (postnData?.postn_ticker_id != null) {
            const stockValue =
              convertToUnits(postnData.postn_total_quantity || 0) *
              convertToCurrency((currentPriceSet[postnData.postn_ticker_id] || 0));
            console.log("stockValue", stockValue, postnData.postn_total_quantity, (currentPriceSet[postnData.postn_ticker_id] || 0));

            totalStockValue += stockValue;
          }
        }
      }

      // Final total account value
      accountDetails.total_account_value =
        totalStockValue +
        convertToCurrency(accountDetails.account_cash_needed_for_active_ladders || 0) +
        convertToCurrency(accountDetails.account_extra_cash_generated || 0) -
        convertToCurrency(accountDetails.cumulative_charges || 0) -
        convertToCurrency(accountDetails.account_cash_withdrawn || 0) +
        convertToCurrency(accountDetails.account_unallocated_cash || 0);
    }

    return successResponse(res, 200, "Success", accountDetails);
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.originalUrl
    );
  }
};

const refreshNav = async (req, res) => {
  try {
    const userId = req.params.id;
    const tradingMode = "REAL";
    const accountDetails = await dd_user_account_details.findOne({
      attributes: { exclude: ["createdAt", "updatedAt"] },
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });

    if (!accountDetails) {
      throw new NotFoundError("User Real Trading account details not found");
    }

    const user = { userId: userId };

    const traTradingService = await TradingService.create(user);
    let brokerFund = {}
    try {
      brokerFund = await traTradingService.getFundsAndMargin();
    } catch (error) {
      throw new InternalServerError(error.message);
    }

    // u alc   cn  avil  l
    // 10 100 - 50  100  20

    // u alc   cn  avil  l
    // 10 100 - 50  70  20

    // u alc   cn  avil  l    10 rs added in broker cash
    // 10 100 - 50  80  20

    const brokerAvailableCash = convertToCurrency(brokerFund.availablecash);
    const accUnallocatedCash = convertToCurrency(accountDetails.account_unallocated_cash);
    const accCashNeeded = convertToCurrency(accountDetails.account_cash_needed_for_active_ladders);
    const koshAvailableCash = accCashNeeded + accUnallocatedCash;
    if (koshAvailableCash < brokerAvailableCash) {
      const cashToAddInKoshAcc = brokerAvailableCash - koshAvailableCash;
      const updateAccObj = {
        account_funds_in_play: convertToCurrency(accountDetails.account_funds_in_play) + cashToAddInKoshAcc,
        account_cash_left: convertToCurrency(accountDetails.account_cash_left) + cashToAddInKoshAcc,
        account_cash_deposit: convertToCurrency(accountDetails.account_cash_deposit) + cashToAddInKoshAcc,
        account_unallocated_cash: convertToCurrency(accountDetails.account_unallocated_cash) + cashToAddInKoshAcc,
        account_cash_for_new_ladders: convertToCurrency(accountDetails.account_cash_for_new_ladders) + cashToAddInKoshAcc,
      }

      await createTransaction(userId, "DEPOSIT", cashToAddInKoshAcc);
      await dd_user_account_details.update(updateAccObj,
        {
          where: {
            account_user_id: userId,
            account_trading_mode: tradingMode,
            isAccountDetailsDeleted: 0,
          },
        }
      );
    } else {
      const cashToWithdrawFromKoshAcc = brokerAvailableCash - koshAvailableCash;
      if (cashToWithdrawFromKoshAcc == 0) {
        return successResponse(res, 200, "Account is up-to-date");
      } else {
        const updateAccObj = {
          account_funds_in_play: convertToCurrency(accountDetails.account_funds_in_play) + cashToWithdrawFromKoshAcc,
          account_cash_left: convertToCurrency(accountDetails.account_cash_left) + cashToWithdrawFromKoshAcc,
          account_cash_deposit: convertToCurrency(accountDetails.account_cash_deposit) + cashToWithdrawFromKoshAcc,
          account_unallocated_cash: convertToCurrency(accountDetails.account_unallocated_cash) + cashToWithdrawFromKoshAcc,
          account_cash_for_new_ladders: convertToCurrency(accountDetails.account_cash_for_new_ladders) + cashToWithdrawFromKoshAcc,
        }
        await createTransaction(userId, "WITHDRAW", cashToWithdrawFromKoshAcc);
        await dd_user_account_details.update(updateAccObj,
          {
            where: {
              account_user_id: userId,
              account_trading_mode: tradingMode,
              isAccountDetailsDeleted: 0,
            },
          }
        );
      }
    }

    return successResponse(res, 200, "Account NAV updated");
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.originalUrl
    );
  }
};


module.exports = {
  getAccountDetailsApi,
  addFundToUserAccount,
  getUserAccountDetails,
  getUserAccountCashDetails,
  refreshNav
};
