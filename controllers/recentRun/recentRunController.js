const { dd_run } = require("../../models/run/runModel");
const {
  successResponse,
  errorResponse,
} = require("../errorhandler/responseHandler");
const { updateAllTablesRecentRuns, findRunIds } = require("./recentRunMethods");

const getAllTheRecentRunOfAUser = async (req, res) => {
  try {
    const userId = req.params.id;
    const runIdList = await findRunIds(true, userId);

    if (runIdList.length === 0) {
      return errorResponse(res, 404, "User doesn't have any runs", {});
    }

    return successResponse(res, 200, "here is the run ids", {
      recent_run: runIdList,
    });
  } catch (err) {
    console.error("here is the error in the catch ", err);
  }
};

const revertAUserToARunId = async (req, res) => {
  try {
    const userId = req.params.id;
    const runId = req.body.run_id;
    const tradingMode = req.current_trading_mode;
    await updateAllTablesRecentRuns(runId, userId,tradingMode);
    return res.status(200).json({
      status: true,
      message: "successfully updated the table",
    });
  } catch (err) {
    console.error("Here is the error in revertAUserToARunId", err);
  }
};

module.exports = { getAllTheRecentRunOfAUser, revertAUserToARunId };
