const axios = require('axios')
const crypto = require('crypto')
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");
const {
    errorResponse,
    successResponse,
    BadRequestError,
    NotFoundError,
    InternalServerError,
} = require("../../errorhandler/responseHandler");
const { convertToUnits } = require("../../reuse/conversion");
const { SHOONYA_CUSTOMER_LOGIN_API } = require('./shoonyaApiConstant');

const SHOONYA_HEADER = {
    'Content-Type': 'application/x-www-form-urlencoded'
}

const shoonyaLogin = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id)
        const { userid, pwd, factor2, vc, apiKey, imei } = req.body

        const appkey = crypto.
            createHash('sha256').
            update(userid + "|" + apiKey).
            digest('hex')

        const hashPass = crypto
            .createHash('sha256')
            .update(`${pwd}`)
            .digest('hex');


        let jData = {}

        jData = JSON.stringify({
            apkversion: "1.0.0",
            uid: userid,
            pwd: hashPass,
            factor2,
            imei,
            source: "API",
            vc,
            appkey
        });


        const payload = 'jData=' + jData

        const response = await axios.post(SHOONYA_CUSTOMER_LOGIN_API, payload, {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            }
        });


        if (response?.data?.stat == 'Ok') {
            const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "SHOONYA" }, raw: true })
            if (isBrokerIdPresent == null) {
                const brokerDetail = await dd_broker.create({
                    broker_name: "SHOONYA",
                    reg_id: userId,
                    broker_api_credentials: {
                        userid: userid,
                        vc: vc,
                        appkey: appkey,
                        apiKey: apiKey,
                        imei: imei
                    },
                    broker_other_details: {
                        susertoken: response?.data?.susertoken,
                        susertokenspl: response?.data?.susertokenspl,
                        actid: response?.data?.actid
                    }
                })

                const isBrokerIdUpdated = await dd_user_configurations.update({ broker_id: brokerDetail.dataValues.broker_id }, { where: { reg_id: userId } })
            } else {
                const updatedBrokerDetail = await dd_broker.update(
                    {
                        broker_api_credentials: {
                            userid: userid,
                            vc: vc,
                            appkey: appkey,
                            apiKey: apiKey,
                            imei: imei
                        },
                        broker_other_details: {
                            susertoken: response?.data?.susertoken,
                            susertokenspl: response?.data?.susertokenspl,
                            actid: response?.data?.actid
                        }
                    },
                    {
                        where: { reg_id: userId, broker_name: "SHOONYA" }
                    }
                )
            }

            return res.status(200).send({ status: true, message: "Success", data: { broker_name: "SHOONYA" } });

        } else {
            return res.status(400).send({ status: false, message: "Failed", data: response });
        }

    } catch (error) {
        console.log('error', error)
        res.status(500).json({ error: "An Error Occured while login", error })

    }
}




module.exports = {
    shoonyaLogin
}