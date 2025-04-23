// utils/Logger.js
const Log = require("../models/logModel");

class Logger {
  constructor(route = "", userId = null) {
    this.route = route;
    this.userId = userId;
  }

  async info(message) {
    await Log.create({
      level: "info",
      route: this.route,
      userId: this.userId,
      message: typeof message === "string" ? message : JSON.stringify(message),
    });
  }

  async error(message) {
    await Log.create({
      level: "error",
      route: this.route,
      userId: this.userId,
      message: typeof message === "string" ? message : JSON.stringify(message),
    });
  }

  // Optional: Add warn, debug, etc. here
}

module.exports = Logger;
