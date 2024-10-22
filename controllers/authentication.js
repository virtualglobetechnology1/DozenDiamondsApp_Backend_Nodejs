const { error } = require("winston")
const { dd_registrations } = require("../models/user/registrationModel")
const { errorResponse } = require("./errorhandler/responseHandler")


const isAuthenticated = async (req, res, next) => {
    try {

        const requestedRegId = parseInt(req.params.id)

        const isRegisterUser = await dd_registrations.findByPk(requestedRegId, { raw: true })
        if (isRegisterUser == null) {

            return res.status(401).send({ status: false, message: "Authentication required", description: "The user is not logged in or has not provided valid authentication credentials." })
        }
        next()
    }
    catch (error) {
        console.log(error, "error")
        return errorResponse(res, 500, "server error", error)
    }
}

module.exports = { isAuthenticated }