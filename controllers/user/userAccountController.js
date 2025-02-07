const { position } = require("../../models/position/positionModel");
const { dd_ticker_list } = require("../../models/stock/stockModel");
const { user_exe_trade } = require("../../models/trade/exeTradeModel.js");
const { open_order_buy } = require("../../models/openOrder/openOrderBuyModel");
const {
  open_order_sell,
} = require("../../models/openOrder/openOrderSellModel");
const { user_ladder } = require("../../models/ladder/laddermodel");

const {
  handleInvalidLoggerRequestNdResponse,
  handlevalideLoggerRequestResponse,
  createDDLogger,
} = require("../../controllers/logs/ddLogsFunctions");
const moment = require("moment");

const { user_activity } = require("../../models/Activity/activityModel");
const { Sequelize, Op } = require("sequelize");
const { sequelizeInstance } = require("../../util/database");
const { manual_buy_order } = require("../../models/manualOrder/manualOrder");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel.js");
const { convertToCurrency } = require("../reuse/conversion.js");
const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler.js");
const { create_user_activity } = require("../activity/activityMethods.js");
module.exports = {
  getUserAccount: async (req, res) => {
    const request_time = moment().format("HH:mm:ss");
    try {
      const userId = parseInt(req.params.id);

      const accountDetails = await dd_user_account_details.findOne({
        where: { account_user_id: userId, isAccountDetailsDeleted: false },
        raw: true,
      });

      return successResponse(res, 200, "Success", accountDetails);
      // return res.status(200).send({
      //   status: true,
      //   message: "Success",
      //   success: {
      //     description: "User account details retrieved successfully.",
      //     suggestion:
      //       "Review the account details for accuracy and update if necessary.",
      //   },
      //   data: accountDetails,
      // });
    } catch (error) {
      errorResponse(res, 500);
    }
  },

  getUserAccountTcaValues: async (req, res) => {
    try {
      const result = await dd_user_account_details.findOne({
        attributes: ["account_cash_left"],
        where: { user_id: req.params.id, isAccountDetailsDeleted: false },
      });

      if (result) {
        return res.status(200).json({
          status: true,
          message: "Success",
          data: {
            account_cash_left: result.account_cash_left,
            description: "User account cash available retrieved successfully",
            suggestion: "You can use the cash available for transactions.",
          },
          data: { account_cash_left: result.account_cash_left },
        });
      } else {
        return res.status(404).json({
          status: false,
          message: "Error, we are unable to find your account.",
          error: {
            description: "User account not found",
            suggestion: "Please ensure you have provided the correct user ID.",
          },
        });
      }
    } catch (error) {
      console.error(error);
      return res.status(500).json({
        status: false,
        message: "Error retrieving account_tca value",
        error: {
          description: "Internal Server Error",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
      });
    }
  },

  addFundToUserAccount: async (req, res) => {
    const request_time = moment().format("HH:mm:ss");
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
      if (data.amount < 0) {
        return res.status(400).send({
          status: false,
          message: "Amount should not be in negative",
          error: {
            description: "negative amount in request parameters",
            suggestion: "Please provide the amount in positive.",
          },
        });
      }
      if (!data.amount) {
        return res.status(400).send({
          status: false,
          message: "amount is required field",
          error: {
            description: "Missing amount in request body",
            suggestion: "Please provide the amount in the request body.",
          },
        });
      }

      const userAccDetails = await dd_user_account_details.findOne({
        attributes: [
          "account_cash_deposit",
          "account_cash_left",
          "account_funds_in_play",
          "account_unallocated_cash",
          "account_cash_for_new_ladders",
        ],
        where: { account_user_id: userId, account_trading_mode: tradingMode, isAccountDetailsDeleted: false },
        raw: true,
      });

      console.log("userAccDetails", userAccDetails);

      if (!userAccDetails) {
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

      const updateAccountUnallocatedCash = (
        convertToCurrency(userAccDetails.account_unallocated_cash) +
        convertToCurrency(data.amount)
      ).toFixed(2);
      const updateAccountCashForNewLadders = (
        convertToCurrency(userAccDetails.account_cash_for_new_ladders) +
        convertToCurrency(data.amount)
      ).toFixed(2);

      await create_user_activity(
        `Updated Account values: \nupdateAccountCashleft: ${updateAccountCashDeposite}\nupdateAccountCashleft: ${updateAccountCashleft}\nupdateAccountFundsInPlay: ${updateAccountFundsInPlay}\nupdateAccountUnallocatedCash: ${updateAccountUnallocatedCash}\nupdateAccountCashForNewLadders: ${updateAccountCashForNewLadders}`,
        userId,
        null,
        {},
        "Calculate Details",
        2,
        null,
        res
      );

      console.log(
        updateAccountFundsInPlay,
        updateAccountUnallocatedCash,
        updateAccountCashForNewLadders
      );
      await dd_user_account_details.update(
        {
          account_unallocated_cash: updateAccountUnallocatedCash,
          account_cash_for_new_ladders: updateAccountCashForNewLadders,
          account_cash_deposit: updateAccountCashDeposite,
          account_cash_left: updateAccountCashleft,
          account_funds_in_play: updateAccountFundsInPlay,
        },
        {
          where: { account_user_id: userId, account_trading_mode: tradingMode },
          raw: true,
        }
      );
      return res.status(200).send({
        message: "Fund Added Successfully",
        status: true,
        success: {
          description: "The fund was added successfully.",
          suggestion: "Proceed with the next step.",
        },
      });
    } catch (err) {
      const userId = req.params.id;
      await create_user_activity(
        `Error from add Fund To User Account: ${err.message}`,
        userId,
        null,
        { error: err },
        "Logging Bugs",
        4,
        null,
        res
      );
      return res.status(500).send({
        status: false,
        message: "Server Error",
        error: {
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },

  totalCashForActiveLadders: async (req, res) => {
    const request_time = moment().format("HH:mm:ss");
    try {
      const UserId = parseInt(req.params.id);
      if (!UserId) {
        return res.status(400).send({
          status: false,
          message: "id is a required feild in params.",
          error: {
            description: "id is a required field.",
            suggestion:
              "Please ensure that the 'id' field is included in your url submission.",
          },
        });
      }

      const getUserTotalAmount = await dd_user_account_details.findOne({
        attributes: ["account_cash_left", "account_cash_deposit"],
        where: { user_id: UserId ,isAccountDetailsDeleted:false},
        raw: true,
      });

      console.log("getUserTotalAmount-->", getUserTotalAmount);

      let result = await user_ladder.findAll({
        attributes: [
          [
            Sequelize.literal(
              'SUM(CASE WHEN lad_status = "ACTIVE" AND lad_trading_status = true AND is_deleted = false THEN lad_cash_needed ELSE 0 END)'
            ),
            "sumOfCashNeeded",
          ],
          [
            Sequelize.literal(
              'SUM(CASE WHEN lad_status = "ACTIVE" AND lad_trading_status = false AND is_deleted = false THEN lad_max_purchase_cash_gain ELSE 0 END)'
            ),
            "sumOfCashNeededInitalActiveLadders",
          ],
        ],
        where: {
          account_user_id: UserId,
        },
        raw: true,
      });
      console.log("result-->", result);

      let totalCashNeeded = 0;

      if (
        result[0].sumOfCashNeeded == null &&
        result[0].sumOfCashNeededInitalActiveLadders == null
      ) {
        return res.status(200).send({
          message: "Success",
          status: true,
          data: {
            total_cash: getUserTotalAmount.account_cash_left,
            total_cash_needed_for_active_ladders:
              parseFloat(totalCashNeeded).toFixed(2),
            total_available_cash_for_new_ladder: (
              parseFloat(getUserTotalAmount.account_cash_left) -
              parseFloat(totalCashNeeded)
            ).toFixed(2),
            total_cash_deposite: getUserTotalAmount.account_cash_deposit,
          },
        });
      }
      if (parseInt(result[0].sumOfCashNeeded) != 0) {
        totalCashNeeded = result[0].sumOfCashNeeded;
      }
      if (parseInt(result[0].sumOfCashNeededInitalActiveLadders) != 0) {
        totalCashNeeded = result[0].sumOfCashNeededInitalActiveLadders;
      }
      return res.status(200).send({
        message: "Success",
        status: true,
        data: {
          total_cash: getUserTotalAmount.account_cash_left,
          total_cash_needed_for_active_ladders:
            parseFloat(totalCashNeeded).toFixed(2),
          total_available_cash_for_new_ladder: (
            parseFloat(getUserTotalAmount.account_cash_left) -
            parseFloat(totalCashNeeded)
          ).toFixed(2),
          total_cash_deposite: getUserTotalAmount.account_cash_deposit,
        },
      });
    } catch (err) {
      console.log(err);
      await handleInvalidLoggerRequestNdResponse(
        req,
        req.params.id,
        "Retrieve Total Cash",
        request_time,
        {
          status: false,
          message: "Internal Server Error",
          error: {
            code: "SERVER_ERROR",
            description: "An unexpected error occurred on the server.",
            suggestion:
              "Please try again later or contact support if the issue persists.",
          },
          err: err.message,
        }
      );
      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },
};
