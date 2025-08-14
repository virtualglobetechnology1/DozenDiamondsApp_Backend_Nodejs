const express = require("express");
const shoonyaRouter = express.Router();
const auth = require("../../auth");
const { isAuthenticated } = require("../../controllers/authentication");
const { shoonyaLogin } = require("../../controllers/brokerApis/shoonyaApis/shoonyaController");

shoonyaRouter.post(
      "/user/:id/shoonyaLogin", auth , isAuthenticated,
  shoonyaLogin
)

module.exports = shoonyaRouter;