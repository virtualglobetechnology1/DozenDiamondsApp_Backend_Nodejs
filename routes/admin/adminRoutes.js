const express = require("express");
const adminRouter = express.Router();
const { rateLimit } = require("express-rate-limit");

const auth = require("../../auth");

const {
  adminLogIn,
  fetchAllRegisterUsers,
  searchRegisterUsersByNameEmail,
  deleteUsersByRegId,
  getRegisterUserCount,
  getDeleteAccountUserRequest,
  getUserAccountDeleteReqCount,
  getAprovedDeleteAccountList,
  getRejectedDeleteAccountList,
  getAprovedDeleteAccountListCount,
  getRejectedDeleteAccountListCount,
  sendEmailToUsersToCheckStatus
} = require("../../controllers/admin/adminControllers");
const {
  adminLogInValidation,
} = require("../../validation/admin/adminValidation");

const adminLogInLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 10,
});
//Admin login
adminRouter.post(
  "/web/admin/login",
  adminLogInLimiter,
  auth,
  adminLogInValidation,
  adminLogIn
);

//Admin get all Customers
adminRouter.get(
  "/web/admin/:admin_id/register-user-list",
  auth,
  fetchAllRegisterUsers
);

//Admin Seach by name ,email,
adminRouter.get(
  "/web/admin/:adminId/search-register-users",
  auth,
  searchRegisterUsersByNameEmail
);
//Admin Delete by id,
adminRouter.delete(
  "/web/admin/:adminId/register-user/delete",
  auth,
  deleteUsersByRegId
);
adminRouter.get(
  "/web/admin/:adminId/user-account-delete-request/approved",
  auth,
  getAprovedDeleteAccountList
);
adminRouter.get(
  "/web/admin/:adminId/user-account-delete-request/approved/count",
  auth,
  getAprovedDeleteAccountListCount
);
adminRouter.get(
  "/web/admin/:adminId/user-account-delete-request/rejected",
  auth,
  getRejectedDeleteAccountList
);
adminRouter.get(
  "/web/admin/:adminId/user-account-delete-request/rejected/count",
  auth,
  getRejectedDeleteAccountListCount
);
adminRouter.get(
  "/web/admin/:adminId/register-user/count",
  auth,
  getRegisterUserCount
);
adminRouter.get(
  "/web/admin/:adminId/user-account-delete-request/count",
  auth,
  getUserAccountDeleteReqCount
);

// adminRouter.get(
//   "/web/admin/:adminId/user-account-delete-request/approved",
//   auth,
//   getAprovedDeleteAccountList
// );

adminRouter.get(
  "/web/admin/:adminId/user-account-delete-request",
  auth,
  getDeleteAccountUserRequest
);
adminRouter.post(
  "/web/admin/:adminId/check-user-status",
  auth,
  sendEmailToUsersToCheckStatus
);
module.exports = { adminRouter };
