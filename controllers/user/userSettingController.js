const { dd_recent_run } = require("../../models/recentRun/recentRunModel");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { dd_user_configurations } = require("../../util/associations");
const {
  errorResponse,
  successResponse,
  NotFoundError,
  BadRequestError,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { convertToUnits } = require("../reuse/conversion");

// const toggleTradingMode = async (req, res) => {
//   try {
//     const { trading_mode } = req.body;
//     if (!trading_mode) {
//       return errorResponse(
//         res,
//         new BadRequestError(
//           "Missing trading_mode",
//           400,
//           "Trading mode is required."
//         ),
//         req.url
//       );
//     }

//     const tradingMode = trading_mode.toUpperCase();
//     const userId = convertToUnits(req.params.id);

//     const configurationStatus = await dd_user_configurations.update(
//       { trading_mode: tradingMode },
//       { where: { reg_id: userId }, raw: true }
//     );

//     if (!configurationStatus[0]) {
//       return errorResponse(
//         res,
//         new NotFoundError(
//           "User not found",
//           404,
//           "No matching user found for the provided ID."
//         ),
//         req.url
//       );
//     }
//     const existingAccount = await dd_user_account_details.findOne({
//       where: {
//         account_user_id: userId,
//         account_trading_mode: tradingMode,
//         isAccountDetailsDeleted: false,
//       },
//       raw: true,
//     });

//     const recent_run = await dd_recent_run.findOne({
//       where: { user_id: userId, trading_mode: tradingMode },
//       raw: true,
//     });

//     if (!existingAccount) {
//       await dd_user_account_details.create(
//         {
//           account_user_id: userId,
//           account_funds_in_play: 1000000,
//           account_cash_left: 1000000,
//           account_cash_deposit: 1000000,
//           account_unallocated_cash: 1000000,
//           account_cash_for_new_ladders: 1000000,
//           account_trading_mode: tradingMode,
//           recent_run: recent_run?.recent_run_id,
//         },
//         { where: { account_user_id: userId }, raw: true }
//       );
//     }
  
//     let isQuestionSolvedInRealTrade = null;
//     if (tradingMode === "REAL") {
//       const userConfiguration = await dd_user_configurations.findOne({
//         where: { reg_id: userId },
//         attributes: ['isQuestionSolvedInRealTrade'],  
//         raw: true,
//       });

//       isQuestionSolvedInRealTrade = userConfiguration?.isQuestionSolvedInRealTrade || false;
//     }

   
//     const responseData = {
//       trading_mode: tradingMode,
//     };

//     if (tradingMode === "REAL") {
//       responseData.isQuestionSolvedInRealTrade = isQuestionSolvedInRealTrade;
//     }

//     return successResponse(res, 200, "Trading mode updated successfully", responseData);
//   } catch (error) {
//     console.log(error);
//     return errorResponse(
//       res,
//       new InternalServerError (
//         error.message,
//         500,
//         "Something went wrong while updating trading mode"
//       ),
//       req.url
//     );
//   }
// };


const  toggleTradingMode = async (req, res) => {
  try {
    const { trading_mode } = req.body;
    if (!trading_mode) {
      return errorResponse(
        res,
        new BadRequestError(
          "Missing trading_mode",
          400,
          "Trading mode is required."
        ),
        req.url
      );
    }

    const tradingMode = trading_mode.toUpperCase();
    const userId = convertToUnits(req.params.id);

    // Check if REAL mode and verify question status first
    if (tradingMode === "REAL") {
      const userConfiguration = await dd_user_configurations.findOne({
        where: { reg_id: userId },
        attributes: ['isQuestionSolvedInRealTrade','webinar_otp_verified'],
        raw: true,
      });

      const isQuestionSolvedInRealTrade = userConfiguration?.isQuestionSolvedInRealTrade;
      const webinar_otp_verified = userConfiguration?.webinar_otp_verified;

      if (!isQuestionSolvedInRealTrade) {
        return successResponse(res, 200, "Quiz not passed. User remains in PAPER trading mode.", {
          isQuestionSolvedInRealTrade: false
        });
      }
      
      if (!webinar_otp_verified) {
                return successResponse(
                  res,
                  200,
                  "You are not allowed to start trading. Please verify the webinar OTP.",
                  { webinar_otp_verified: false }
                );
              }
    }

    // Now update trading mode
    const configurationStatus = await dd_user_configurations.update(
      { trading_mode: tradingMode },
      { where: { reg_id: userId }, raw: true }
    );

    if (!configurationStatus[0]) {
      return errorResponse(
        res,
        new NotFoundError(
          "User not found",
          404,
          "No matching user found for the provided ID."
        ),
        req.url
      );
    }

    const existingAccount = await dd_user_account_details.findOne({
      where: {
        account_user_id: userId,
        account_trading_mode: tradingMode,
        isAccountDetailsDeleted: false,
      },
      raw: true,
    });

    const recent_run = await dd_recent_run.findOne({
      where: { user_id: userId, trading_mode: tradingMode },
      raw: true,
    });

    if (!existingAccount) {
      await dd_user_account_details.create({
        account_user_id: userId,
        account_funds_in_play: 1000000,
        account_cash_left: 1000000,
        account_cash_deposit: 1000000,
        account_unallocated_cash: 1000000,
        account_cash_for_new_ladders: 1000000,
        account_trading_mode: tradingMode,
        recent_run: recent_run?.recent_run_id,
      });
    }

    const responseData = {
      trading_mode: tradingMode,
    };

    if (tradingMode === "REAL") {
      responseData.isQuestionSolvedInRealTrade = true;
    }

    return successResponse(res, 200, "Trading mode updated successfully", responseData);
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "Something went wrong while updating trading mode"
      ),
      req.url
    );
  }
};


module.exports = { toggleTradingMode };
