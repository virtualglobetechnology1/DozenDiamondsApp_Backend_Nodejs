const express = require("express");
const profileRouter = express.Router();
const auth = require("../../auth");
const { validateAndSearchticker } = require("../../middleware/validate");
const { getUserDetails, updateUserDetails } = require("../../controllers/profile/profileController");


profileRouter.get("/user/:id/getProfileDetails", auth,getUserDetails);

profileRouter.put("/user/:id/updateProfileDetails", auth,updateUserDetails);

module.exports = profileRouter;