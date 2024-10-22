
const express = require("express");
const webUserRouter = express.Router();

const auth = require("../../auth");

// const validate = require("../../validation/stockOrderValidation");
const { rateLimit } = require("express-rate-limit");
const waitlistController = require("../../controllers/web/waitlistController")
// const { webSignUpValidations } = require("../../validation/webValidations");
const { cronScheduler } = require("../../helpers/crone");
const {
    receiveEmailValidtn,
} = require("../../validation/receiveEmailValidations");

const {
    webUserRegistration,
    addNotifications,
    getAddedNotifications,
    webUserSignin,
    webUserLogin,
    fetchSelectedNotifyData,
    webuserLogout,
    webuserForgetPassword,
    webUserCreateNewPassword,
    webCreateFlags,
    sendWebsiteMessageNotification,
    verifyWebUserEmail,

} = require("../../controllers/web/webController");
const {
    authentication,
    authorization,
} = require("../../controllers/web/webAuth");

const logInLimiter = rateLimit({
    windowMs: 2 * 60 * 1000,
    limit: 5,
});
const RegisterLimiter = rateLimit({
    windowMs: 2 * 60 * 1000,
    limit: 6,
});
const emailVerifyLimiter = rateLimit({
    windowMs: 1 * 60 * 1000,
    limit: 3,
});

const blockedIps = ["56.0.2924.87", "49.36.41.249", "103.73.214.227", "192.168.29.51", "192.168.1.33"]

//192.168.29.208


const blockIp = (req, res, next) => {
    // const clientIp = req.ip
    const clientIp = req.headers['x-forwarded-for'] || req.connection.remoteAddress
    console.log("clientIp", clientIp)
    if (blockedIps.includes(clientIp)) {
        console.log("clientIp", clientIp)
        return res.status(403).send({ message: "Forbidden" })
    }
    next()
}
// webUserRouter.get("/user/:id/ladder/active/order" ,auth,user_stock_order.get_user_stock_order)
// webUserRouter.get("/user/:id/ladder/order" ,auth,user_stock_order.getOnlyCreatedStockOrder)
/**
 * @swagger
 * /web/user/signup:
 *   post:
 *     tags:
 *       - User
 *     summary: Register a user
 *     description: Register a user and receive a successful response if the server is up and running.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               // Define your request body properties here
 *             example:
 *               web_user_email: user@example.com
 *               web_user_phone: '+1-8008675309'
 *               web_user_city: 'Nagpur'
 *               web_password: 'Khomesh@123'
 *               web_user_name: 'Khomesh'
 *               web_user_notify_about: [1, 3]
 *     responses:
 *       200:
 *         description: Successful response 
 *         content:
 *           application/json:
 *             example:
 *               message: 'Congratulations! Your registration was successful. You can now sign in.'
 *               status: true
 */

webUserRouter.post("/web/user/signup", auth, RegisterLimiter, webUserRegistration);
/**
 * @swagger
 * /web/user/signin:
 *   post:
 *     tags:
 *       - User
 *     summary: Log in a user
 *     description: Receive a successful response if the server is up and running.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               // Define your request body properties here
 *             example:
 *               web_user_email: user@example.com
 *               web_password: 'Khomesh@123'
 *
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             example:
 *               message: 'You are now signed in. Redirecting to your dashboard..'
 *               status: true
 */
webUserRouter.post("/web/user/signin", auth, logInLimiter, webUserLogin);
/**
 * @swagger
 * /web/user/:user_id/getNotifyData:
 *   post:
 *     summary: Socket Api
 *     description: Get an socket response from the server
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             example:
 *               message: 'Example data'
 */
webUserRouter.get(
    "/web/user/:user_id/getNotifyData",
    authorization,
    fetchSelectedNotifyData
);
/**
 * @swagger
 * /web/user/:user_id/logout:
 *   get:
 *     tags:
 *       - User
 *     summary: Log out a user
 *     description: Receive a successful logout response if the server is up and running.
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               // Define your request body properties here
 *
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             example:
 *               message: 'User successfully logged out..'
 *               status: true
 */
webUserRouter.get("/web/user/:user_id/logout", authorization, webuserLogout);
/**
 * @swagger
 * /web/user/resetPasswordViaEmail:
 *   get:
 *     summary: Socket Api
 *     description: Get an socket response from the server
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             example:
 *               message: 'Example data'
 */
webUserRouter.post("/web/user/resetPasswordViaEmail", emailVerifyLimiter, webuserForgetPassword);

/**
 * @swagger
 * /web/user/reset-password-link:
 *   post:
 *     summary: Socket Api
 *     description: Get an socket response from the server
 *     responses:
 *       200:
 *         description: Successful response
 *         content:
 *           application/json:
 *             example:
 *               message: 'Example data'
 */
// webUserRouter.post("/web/user/reset-password-link", webUserCreateNewPassword);
webUserRouter.post("/web/user/email-verify-link", auth, emailVerifyLimiter, verifyWebUserEmail);

// webUserRouter.get("/web/user/signup",auth,getAddedNotifications)
// webUserRouter.post("/web/user/signin", webUserSignin)

webUserRouter.post("/web/user/addnotification", auth, addNotifications);
webUserRouter.get("/web/user/addnotification", auth, getAddedNotifications);
webUserRouter.post("/web/user/create-flag", webCreateFlags);

//send user detail email to admine
webUserRouter.post(
    "/web/user/submit-message",

    auth,
    logInLimiter,
    receiveEmailValidtn,
    sendWebsiteMessageNotification
);
webUserRouter.get("/web/user/cron", cronScheduler);
webUserRouter.post("/web/user/create-new-password", auth, emailVerifyLimiter, webUserCreateNewPassword);
webUserRouter.post('/web/waitlist/add-to-waitlist', auth, emailVerifyLimiter, waitlistController.addToWaitlist);
webUserRouter.get('/daily-task-cron', waitlistController.dailyTaskCron);
module.exports = webUserRouter;
//Gajbhiye
