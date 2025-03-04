const { dd_registrations } = require("../../util/associations");
const {
  genericWebSocket,
} = require("../websocket/internalWebSocketController");
const blockingAccount = async (req, res, genericWs) => {
  try {
    const isBlocking = req.body.isBlocking;
    const userId = req.params.id;
    console.log("here is the userId and req", isBlocking, userId);
    if (!userId) {
      return res
        .status(400)
        .send({ success: false, message: "User ID is required" });
    }
    const user = await dd_registrations.findAll({
      where: { reg_id: userId },
      raw: true,
    });

    console.log("here is your userdata", user);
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
    await genericWebSocket(userId, genericWs);
    return res.status(200).send({
      success: true,
      message: `Account successfully ${isBlocking ? "blocked" : "unblocked"}`,
    });
  } catch (error) {
    console.error("Error blocking/unblocking account:", error);
    return res.status(500).send({
      success: false,
      message: "An error occurred while updating the account status",
    });
  }
};

module.exports = { blockingAccount };
