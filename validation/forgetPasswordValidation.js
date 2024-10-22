
module.exports = {

    resetPassValidator: async (req, res, next) => {

        let data = req.body
        if (!req.params.token) {

            return res.status(400).send({
                status: false,
                message: "Bad Request",
                error: {
                    description: "OTP is required in the request parameters.",
                    suggestion: "Please ensure that an OTP (One-Time Password) is included in the request parameters and try again. Check your input fields to make sure all required information is provided."
                }
            })
        }
        if (!data.newPassword) {

            return res.status(400).send(
                {
                    status: false,
                    message: "Bad Request",
                    error: {
                        description: "newPassword is required in the request body.",
                        suggestion: "Please provide a newPassword in the request and try again."
                    }
                }

            )
        }
        if (!data.confirmPassword) {

            return res.status(400).send(
                {
                    status: false,
                    message: "Bad Request",
                    error: {
                        description: "confirmPassword is required in the request body.",
                        suggestion: "Please provide a confirmPassword in the request and try again."
                    }
                },
            )
        }
        next()
    },

    forgetPassWordValidator: async (req, res, next) => {

        let data = req.body
        if (!data.email) {

            return res.status(400).send(
                {
                    status: false,
                    message: "Bad Request",
                    error: {
                        description: "Email is required in the request body.",
                        suggestion: "Please provide a Email in the request and try again."
                    }
                },
            )
        }


        next()

    }
}