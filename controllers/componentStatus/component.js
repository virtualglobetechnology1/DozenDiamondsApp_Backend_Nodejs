const {
  errorResponse,
  BadRequestError,
  NotFoundError,
  successResponse,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const {
  checkCsvStatus,
  checkTradingMode,
  checkTradingStatus,
  checkIsAnyLadderActive,
  checkAnyLadderExists,
} = require("./checkCsvStatus");

module.exports = {
  getComponentStatus: async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      if (isNaN(userId)) {
        return errorResponse(
          res,
          new BadRequestError(
            "Invalid user ID",
            400,
            "User ID must be a valid number."
          ),
          req.url
        );
      }
      const CsvStatusData = await checkCsvStatus(userId);
      if (!CsvStatusData) {
        return errorResponse(
          res,
          new NotFoundError(
            "CSV status not found",
            404,
            "No CSV status data available for this user."
          ),
          req.url
        );
      }
      const CurrentTradingMode = await checkTradingMode(userId);
      if (!CurrentTradingMode) {
        return errorResponse(
          res,
          new NotFoundError(
            "Trading mode not found",
            404,
            "No trading mode found for this user."
          ),
          req.url
        );
      }
      const CurrentTradingStatus = await checkTradingStatus(userId);
      if (!CurrentTradingStatus) {
        return errorResponse(
          res,
          new NotFoundError(
            "Trading status not found",
            404,
            "No trading status found for this user."
          ),
          req.url
        );
      }
      const isAnyLadderActive = await checkIsAnyLadderActive(
        userId,
        CurrentTradingMode.currentTradingStatus
      );
      const anyLadderExists = await checkAnyLadderExists(
        userId,
        CurrentTradingMode.currentTradingStatus
      );
      console.log(anyLadderExists);
      console.log(isAnyLadderActive);

      const result = {
        isAbleToSendCsv: CsvStatusData.isAbleToSendCsv,
        currentTradingStatus: CurrentTradingMode.currentTradingStatus,
        isStartTradingOn: Boolean(CurrentTradingStatus.isStartTradingOn),
        anyLadderActive: isAnyLadderActive.anyLadderActive,
        anyLadderExists: anyLadderExists.anyLadderExists,
      };
      return successResponse(
        res,
        200,
        "Components status retrieved successfully.",
        result
      );
    } catch (err) {
      console.log("here is the error from the getComponentStatus: ", err);
      return errorResponse(
        res,
        new InternalServerError(
          err.message,
          500,
          "An unexpected error occurred on the server."
        ),
        req.url
      );
    }
  },
};
