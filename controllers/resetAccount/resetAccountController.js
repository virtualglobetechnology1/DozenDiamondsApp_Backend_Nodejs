const {
  dd_ladders_implementation,
} = require("../../models/ladder/ladderModels");
const {
  dd_user_account_details,
} = require("../../models/userAcount/userAccountModel");
const { sequelizeInstance } = require("../../util/database");
const {
  errorResponse,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const {
  resetAccountParameters,
  retainLadder,
  updateUserAccountDetails,
} = require("./resetAccountMethod");

const resetWithRetainLadder = async (req, res) => {
  const transaction = await sequelizeInstance.transaction();
  try {
    const userId = req.userId;
    const tradingMode = req.current_trading_mode;
    const ladderDetails = await dd_ladders_implementation.findAll({
      where: {
        lad_user_id: userId,
        isDeleteLadImp: false,
        lad_trading_mode: tradingMode,
        lad_deleted: false
      },
      raw: true,
    });
    const newRunId = await resetAccountParameters(
      userId,
      transaction,
      tradingMode,
      {
        retainLadder: true,
      }
    );
    let ladderParameters = [];
    await Promise.all(
      ladderDetails.map(async (ladderDetail) => {
        ladderParameters.push(
          await retainLadder(
            res,
            newRunId,
            ladderDetail,
            ladderDetail.lad_ticker_id,
            transaction
          )
        );
      })
    );

    await transaction.commit();
    await updateUserAccountDetails(userId, tradingMode, newRunId);

    successResponse(
      res,
      200,
      "Successfully reset your account and retained the ladders",
      ladderParameters
    );
  } catch (error) {
    await transaction.rollback();
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};

module.exports = { resetWithRetainLadder };
