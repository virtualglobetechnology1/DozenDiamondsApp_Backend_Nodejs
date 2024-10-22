const { sendSMSService } = require("../../helpers/sns/smsHelper")
const { handleError } = require("../../helpers/validators")


const testSmsApi = async (req, res) => {

    try {
        const requestedData = req.body
        const phoneNumber = requestedData.phoneNumber
        const isMessageSent = await sendSMSService(phoneNumber)

        return res.status(200).send({ status: true, data: isMessageSent })
    }
    catch (error) {

        handleError(res, error)
    }
}

module.exports = { testSmsApi }