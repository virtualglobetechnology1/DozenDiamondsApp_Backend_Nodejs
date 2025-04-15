const { dd_registrations } = require("../../util/associations");
const { BadRequestError, errorResponse, NotFoundError, InternalServerError, successResponse } = require("../errorhandler/responseHandler");
const {
  genericWebSocket,
} = require("../websocket/internalWebSocketController");
const blockingAccount = async (req, res, genericWs) => {
  try {
    const isBlocking = req.body.isBlocking;
    const userId = req.params.id;
    if (!userId) {
      return errorResponse(
        res,
        new BadRequestError("User ID is required", 400, "Please provide a valid user ID."),
        req.url
      );
    }
    const user = await dd_registrations.findAll({
      where: { reg_id: userId },
      raw: true,
    });

    if (!user) {
      return errorResponse(
        res,
        new NotFoundError("User not found", 404, "The requested user does not exist."),
        req.url
      );
    }
    if (user.reg_account_status === (isBlocking ? "BLOCKED" : "UNBLOCKED")) {
      return errorResponse(
        res,
        new BadRequestError(
          `User is already ${isBlocking ? "blocked" : "unblocked"}`,
          400,
          `The user account is already in ${isBlocking ? "BLOCKED" : "UNBLOCKED"} state.`
        ),
        req.url
      );
    }
    const [rowsUpdated] = await dd_registrations.update(
      {
        reg_account_status: isBlocking ? "BLOCKED" : "UNBLOCKED",
      },
      {
        where: { reg_id: userId },
      }
    );
    console.log("here is the rowsUpdated", rowsUpdated);
    if (rowsUpdated === 0) {
      return res
        .status(404)
        .send({
          success: false,
          message: isBlocking
            ? "User is already blocked"
            : "User is already unblocked",
        });
    }


    if (!rowsUpdated) {
      return errorResponse(
        res,
        new InternalServerError(
          "Failed to update user status",
          500,
          "An issue occurred while updating the user status in the database."
        ),
        req.url
      );
    }

    try {
      await genericWebSocket(userId, genericWs);
    } catch (wsError) {
      console.error("WebSocket error:", wsError);
    }
    return successResponse(res, 200, `Account successfully ${isBlocking ? "blocked" : "unblocked"}`, {
      userId,
      newStatus: isBlocking ? "BLOCKED" : "UNBLOCKED",
    });
  } catch (error) {
    console.error("Error blocking/unblocking account:", error);
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, err.message),
      req.url
    );
  }
};

module.exports = { blockingAccount };
