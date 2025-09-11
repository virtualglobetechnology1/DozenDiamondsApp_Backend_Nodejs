const axios = require('axios')
const { errorResponse } = require("../../errorhandler/responseHandler");
const { BASE_URL, HOLDING_URL_API } = require('./DhanApiConstant');
const { dd_broker } = require('../../../models/broker/brokerModel');
const { dd_user_configurations } = require('../../../util/associations');




const DhanCustomerLogin = async (req, res) => {
    try {
        const { clientId, accessToken } = req.body
        const { id } = req.params;
        console.log("clientId , accessToken", clientId, accessToken)

        if (!clientId || typeof clientId !== "string" || clientId.trim() === "") {
            return errorResponse(
                res,
                "Client ID is required and must be a non-empty string",
                req.url

            );
        }

        if (!accessToken || typeof accessToken !== "string" || accessToken.trim() === "") {
            return errorResponse(
                res,
                "Access Token is required and must be a non-empty string",
                req.url

            );
        }

        if (accessToken.length < 10) {
            return errorResponse(
                res,
                "Access Token must be at least 10 characters long",
                req.url
            )
        }


        let isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: id, broker_name: "DHAN" }, raw: true })
        if (isBrokerIdPresent == null) {
            const brokerDetail = await dd_broker.create({
                broker_name: "DHAN",
                reg_id: id,
                broker_other_details: {
                    clientId: clientId,
                    accessToken: accessToken
                }
            })

            const isBrokerIdUpdated = await dd_user_configurations.update({ broker_id: brokerDetail.dataValues.broker_id }, { where: { reg_id: id } })
        } else {
            const updatedBrokerDetail = await dd_broker.update(
                {
                    broker_other_details: {
                        clientId: clientId,
                        accessToken: accessToken
                    }

                },
                {
                    where: { reg_id: id, broker_name: "DHAN" },
                }
            );
        }

        return res.status(200).send({ status: true, message: "Success", data: { broker_name: "DHAN" } });


    } catch (error) {
        console.log(error);
        return errorResponse(
            res,
            error,
            req.url
        );
    }
}

const DhanCustomerAllHoldings = async (req, res) => {
    try {
        const { id } = req.params;

        const accessToken = await dd_broker.findOne({ where: { reg_id: id, broker_name: "DHAN" }, raw: true });
        const token = JSON.parse(accessToken?.broker_other_details)?.accessToken
        const clientId = JSON.parse(accessToken?.broker_other_details)?.clientId

        const headers = {
            "Content-Type": "application/json",
            "access-token": token,
            "client-id": clientId
        };

        const response = await axios.get(HOLDING_URL_API, { headers })
         console.log("response",response)

        return response
    } catch (error) {
        console.log(error);
        return errorResponse(
            res,
            error,
            req.url
        );
    }
}



module.exports = {
    DhanCustomerLogin,
    DhanCustomerAllHoldings
}