const { WebSocket } = require("ws");
const {
  dd_device_log,
} = require("../../models/platform_analytics/ddDeviceLogModel");
const {
  genericWs,
  ddStockTableWs,
} = require("../websocket/webSocketInitializer");
const dd_platform_analytics = require("../../models/user/userAnalyticsModel");

const addDeviceLog = async () => {
  try {
    console.log("here it is in addDeviceLog");
    genericWs.clients.forEach(async (client) => {
      if (client.readyState === WebSocket.OPEN) {
        const addingInDeviceLog = await dd_device_log.create({
          user_id: client.userId,
          device_id: client.deviceId,
        });

        console.log("Device log added successfully:", addingInDeviceLog);
      }
    });
  } catch (error) {
    console.error("Error adding device log:", error);
  }
};
const addPlatformActiveLog = async () => {
  const countOfUsersActive = await dd_platform_analytics.findOne({
    order: [["created_at", "DESC"]],
    attributes: ["active_watchlist_count"],
  });
  console.log("here is the count", countOfUsersActive.active_watchlist_count);
  if (
    !countOfUsersActive ||
    countOfUsersActive.active_watchlist_count !== ddStockTableWs.clients.size
  ) {
    await dd_platform_analytics.create({
      active_watchlist_count: ddStockTableWs.clients.size,
    });
    console.log("New record created for active watchlist count.");
  } else {
    console.log("No need to create a new record.");
  }
};
module.exports = { addDeviceLog, addPlatformActiveLog };
