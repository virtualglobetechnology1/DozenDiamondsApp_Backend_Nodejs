const { dd_run } = require("../../models/run/runModel");
const {
  successResponse,
  errorResponse,
  BadRequestError,
  InternalServerError,
} = require("../errorhandler/responseHandler");
const { updateAllTablesRecentRuns, findRunIds } = require("./recentRunMethods");

const getAllTheRecentRunOfAUser = async (req, res) => {
  try {
    const userId = req.params.id;
    const runIdList = await findRunIds(true, userId);

    if (runIdList.length === 0) {
      return errorResponse(res,
        new BadRequestError(
           "User doesn't have any runs",
           400,
           ""
        ),
        req.url
      )};
    

    return successResponse(res, 200, "here is the run ids", {
      recent_run: runIdList,
    });
  } catch (error) {
    console.error("here is the error in the catch ", err);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while getAll The Recent Run of a user data."
      ),
      req.url
    );
  }
};

const revertAUserToARunId = async (req, res) => {
  try {
    const userId = req.params.id;
    const runId = req.body.run_id;
    const tradingMode = req.current_trading_mode;
    await updateAllTablesRecentRuns(runId, userId,tradingMode);
    return successResponse(res, 200, "successfully updated the table", {
      status: true,
      message: "successfully updated the table",
    });
  } catch (error) {
    console.error("Here is the error in revertAUserToARunId", error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while revertAUserToARunId."
      ),
      req.url
    );
  }
};

module.exports = { getAllTheRecentRunOfAUser, revertAUserToARunId };
