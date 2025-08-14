const TradingService = require("../../../broker/tradingService");
const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_recent_run } = require("../../../models/recentRun/recentRunModel");
const { dd_user_account_details } = require("../../../models/userAcount/userAccountModel");
const { dd_user_configurations } = require("../../../util/associations");


const fetchFromAPI = async (url, headers, requestBody) => {
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers,
            body: JSON.stringify(requestBody),
        });
        return await response.json();
    } catch (err) {
        console.error(`Error fetching from API: ${url}`, err);
        throw new Error("API call failed");
    }
};

const get5paisaCustomerRequestToken = async (req, res) => {
    try {
        const { Key, Email_ID, TOTP, PIN } = req.body;
        const { id } = req.params;

        const url = 'https://Openapi.5paisa.com/VendorsAPI/Service1.svc/TOTPLogin';
        const headers = {
            'Content-Type': 'application/json',
        }

        const requestBody = {
            head: {
                Key: Key
            },
            body: {
                Email_ID: Email_ID,
                TOTP: TOTP,
                PIN: PIN
            }
        };

        const data = await fetchFromAPI(url, headers, requestBody);


        if (data?.body?.Message == "Success") {

            const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: id, broker_name: "5PAISA" }, raw: true })

            if (isBrokerIdPresent == null) {
                const brokerDetail = await dd_broker.create({
                    broker_name: "5PAISA",
                    reg_id: id,
                    broker_api_credentials: {
                        pin: PIN,
                        totp: TOTP,
                        reg_id: id,
                        clientId: Email_ID,

                    },
                    broker_other_details: {
                        key: data?.body?.Userkey,
                        requestToken: data?.body?.RequestToken
                    }
                })
                console.log("Broker details created:", brokerDetail);

                const isBrokerIdUpdated = await dd_user_configurations.update({ broker_id: brokerDetail.dataValues.broker_id }, { where: { reg_id: userID } })
            } else {
                const updatedBrokerDetail = await dd_broker.update(
                    {
                        broker_api_credentials: {
                            pin: PIN,
                            totp: TOTP,
                            reg_id: id,
                            clientId: Email_ID,

                        },
                        broker_other_details: {
                            key: data?.body?.Userkey,
                            requestToken: data?.body?.RequestToken
                        }

                    },
                    {
                        where: { reg_id: id, broker_name: "5PAISA" },
                    }
                );

            }

            return res.status(200).send({ status: true, message: "Success", data: { broker_name: "5PAISA" } });

        } else {
            return res.status(400).send({ status: false, message: "Failed", data: data?.body?.Message });
        }
    }
    catch (err) {
        console.log(err);
        res.status(500).json({ error: "An error occurred getting Request Token" });

    }
}

const get5paisaCustomerAccessToken = async (req, res) => {
    try {
        const { Key, EncryKey, UserId } = req.body;
        const { id } = req.params;


        const url = 'https://Openapi.5paisa.com/VendorsAPI/Service1.svc/GetAccessToken';
        const headers = {
            'Content-Type': 'application/json',
        }

        const existingResponse = await dd_broker.findOne({ where: { reg_id: id, broker_name: "5PAISA" }, raw: true })

        const requestBody = {
            head: {
                Key: Key
            },
            body: {
                RequestToken: existingResponse?.broker_other_details?.requestToken,
                EncryKey: EncryKey,
                UserId: UserId
            }
        };

        const data = await fetchFromAPI(url, headers, requestBody);

        if (data?.body?.Message == "Success") {
            const updatedBrokerDetail = await dd_broker.update(
                {
                    broker_other_details: {
                        accessToken: data?.body?.AccessToken,
                        Key: Key
                    },
                },
                {
                    where: { reg_id: id, broker_name: "5PAISA" },
                }
            );
        }

        const user = { broker: "5PAIsA", userId: id }
        const traTradingService = new TradingService(user);

        const response = await traTradingService.getFundsAndMargin(id)

        console.log("response149", response)

        const recent_run = await dd_recent_run.findOne({
            where: { user_id: id, trading_mode: "REAL" },
            raw: true,
        });

        const unallocatedCash = response?.data?.availablecash

        if (unallocatedCash !== undefined) {
            const accountExists = await dd_user_account_details.findOne({
                where: {
                    account_user_id: id,
                    account_trading_mode: "REAL",
                    isAccountDetailsDeleted: 0
                },
                raw: true
            });

            console.log("accountExits", accountExists);
            if (!accountExists) {
                await dd_user_account_details.create({
                    account_user_id: id,
                    account_funds_in_play: unallocatedCash,
                    account_cash_left: unallocatedCash,
                    account_cash_deposit: unallocatedCash,
                    account_unallocated_cash: unallocatedCash,
                    account_cash_for_new_ladders: unallocatedCash,
                    account_trading_mode: "REAL",
                    recent_run: recent_run?.recent_run_id,
                })
            }
        }

        return res.status(200).send({ status: true, message: "Success", data: { broker_name: "5PAISA" } });
    }
    catch (err) {
        console.log(err);
        res.status(500).json({ error: "An error occurred getting Access Token" });
    }
}

// Portflio Management

const get5paisaCustomerPortfolio = async (req, res) => {
    try {
        const { key, ClientCode } = req.body;
        const userID = req.params.id

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "5PAISA" }, raw: true });
        console.log("accessToken", JSON.parse(accessToken?.broker_api_credentials)?.accessToken);
        const token = JSON.parse(accessToken?.broker_api_credentials)?.accessToken
        const url = 'https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V3/Holding';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `bearer ${token}`
        }

        const requestBody = {
            head: {
                key: key
            },
            body: {
                ClientCode: ClientCode
            }
        };

        const data = await fetchFromAPI(url, headers, requestBody);
        if (data?.body?.Data >= 0) {
            return res.status(200).send({ status: true, message: "Success", data: data });
        } else {
            return res.status(400).send({ status: false, message: "Failed", data: data?.body?.Message });
        }
    }
    catch (err) {
        console.log(err);
        res.status(500).json({ error: "An error occurred getting Portfolio" });

    }
}

const get5paisaCustomerNetWisePosition = async (req, res) => {
    try {
        const { key, ClientCode } = req.body;
        const userID = req.params.id

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "5PAISA" }, raw: true });
        const token = JSON.parse(accessToken?.broker_api_credentials)?.accessToken
        const url = 'https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V4/Margin';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `bearer ${token}`
        }

        const requestBody = {
            head: {
                key: key
            },
            body: {
                ClientCode: ClientCode
            }
        };

        const data = await fetchFromAPI(url, headers, requestBody);

        if (data?.body?.NetPositionDetail >= 0) {
            return res.status(200).send({ status: true, message: "Success", data: data });
        } else {
            return res.status(400).send({ status: false, message: "Failed", data: data?.body?.Message });
        }
    }
    catch (err) {
        console.log(err);
        res.status(500).json({ error: "An error occurred getting NetWisePosition" });

    }
}

//Funds Management
const get5paisaCustomerFundsManagement = async (req, res) => {
    try {
        const { key, ClientCode } = req.body;
        const userID = req.params.id

        const accessToken = await dd_broker.findOne({ where: { reg_id: userID, broker_name: "5PAISA" }, raw: true });
        const token = JSON.parse(accessToken?.broker_api_credentials)?.accessToken
        const url = 'https://Openapi.5paisa.com/VendorsAPI/Service1.svc/V4/Margin';
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `bearer ${token}`
        }

        const requestBody = {
            head: {
                key: key
            },
            body: {
                ClientCode: ClientCode
            }
        };

        const data = await fetchFromAPI(url, headers, requestBody);

        if (data?.body?.Message == '') {
            return res.status(200).send({ status: true, message: "Success", data: data });
        } else {
            return res.status(400).send({ status: false, message: "Failed", data: data?.body?.Message });
        }
    } catch (error) {
        console.log(err);
        res.status(500).json({ error: "An error occurred getting Funds Management" });

    }
}



module.exports = { get5paisaCustomerRequestToken, get5paisaCustomerAccessToken, get5paisaCustomerPortfolio, get5paisaCustomerNetWisePosition, get5paisaCustomerFundsManagement }



