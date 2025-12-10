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
    // Get pagination params from frontend app
    const page = parseInt(req.query.page) || 1;  
    const limit = parseInt(req.query.limit) || 10; 
    const offset = (page - 1) * limit;

    const runIdList = await findRunIds(true, userId);

    if (!runIdList || runIdList.length === 0) {
      return errorResponse(
        res,
        new BadRequestError("User doesn't have any runs", 400, ""),
        req.url
      );
    }

    const paginatedRuns = runIdList.slice(offset, offset + limit);

    return successResponse(res, 200, "here is the run ids", {
      recent_run: paginatedRuns,
      total: runIdList.length,
      page,
      limit,
      totalPages: Math.ceil(runIdList.length / limit),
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

    // Validate inputs
    if (!userId) {
      return errorResponse(
        res,
        new BadRequestError("Missing 'userId' in request parameters.", 400),
        req.url
      );
    }

    if (!runId) {
      console.log("here there is no run id");
      return errorResponse(
        res,
        new BadRequestError("Missing 'run_id' in request body.", 400),
        req.url
      );
    }

    if (!tradingMode) {
      return errorResponse(
        res,
        new BadRequestError(
          "Missing 'current_trading_mode' in request context.",
          400
        ),
        req.url
      );
    }

    await updateAllTablesRecentRuns(runId, userId, tradingMode);

    return successResponse(res, 200, "Successfully reverted your run", {
      status: true,
      message: `Successfully reverted the run to ${runId}`,
    });
  } catch (error) {
    console.error("Error in revertAUserToARunId:", error);

    if (error instanceof KnownApplicationError) {
      return errorResponse(
        res,
        new InternalServerError(error.message, error.statusCode || 500),
        req.url
      );
    }

    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred while reverting the user to a run ID.",
        500
      ),
      req.url
    );
  }
};

module.exports = { getAllTheRecentRunOfAUser, revertAUserToARunId };
