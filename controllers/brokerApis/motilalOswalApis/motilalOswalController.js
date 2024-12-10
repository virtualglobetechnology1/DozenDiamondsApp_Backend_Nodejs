const { dd_broker } = require("../../../models/broker/brokerModel");
const { dd_user_configurations } = require("../../../util/associations");
const { errorResponse, successResponse } = require("../../errorhandler/responseHandler");
const { convertToUnits } = require("../../reuse/conversion");
const fetch = require('node-fetch');
const crypto = require('crypto');

const motilalOswalCustomerLogin = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id);
        const { userid ,password,twoFA,apiKey } = req.body;
          console.log("req.body", req.body);
        const url = `https://openapi.motilaloswal.com/rest/login/v3/authdirectapi`;
        const headers = {
           'Accept':'application/json',
           'User-Agent': 'MOSL/V.1.1.0',
           'vendorinfo': 'EBOM013051',
           'ApiKey': apiKey,
           'SourceId': 'WEB',
            'MacAddress': '00:00:00:00:00:00',
            'ClientLocalIp': '1.2.3.4',
            'ClientPublicIp': '1.2.3.4',
            'osname': 'Windows 10',
            'osversion': '10.0.19041',
            'devicemodel': 'AHV',
            'manufacturer': 'DELL',
            'productname': 'MyTradingApp',
            'productversion': '1.0.0',
            'browsername': 'Chrome',
            'browserversion': '105.0'
        }
     
        const hashedPassword = crypto
            .createHash('sha256')
            .update(password + apiKey)
            .digest('hex');


        const requestBody = JSON.stringify({
             "userid": userid,
            "password": hashedPassword,
            "2FA": twoFA
        });
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: requestBody,
            maxBodyLength: Infinity,
        });

        const data = await response.json();
        console.log("data", data);
        
        if (data?.status === 'SUCCESS') {
            const isBrokerIdPresent = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "MotilalOswal" }, raw: true })

            if (isBrokerIdPresent == null) {
                const brokerDetail = await dd_broker.create({
                    broker_name: "MotilalOswal",
                    reg_id: userId,
                    broker_api_credentials: {
                        userid:userid ,
                        password:hashedPassword,
                        twoFA:twoFA,
                        apiKey :apiKey 

                    },
                    broker_other_details: {
                     authToken:data?.AuthToken
                    }
                }) 

                const isBrokerIdUpdated = await dd_user_configurations.update({ broker_id: brokerDetail.dataValues?.broker_id }, { where: { reg_id: userId } })
            }else{
               
                    const updatedBrokerDetail = await dd_broker.update(
                        {
                            broker_api_credentials: {
                                userid:userid ,
                                password:hashedPassword,
                                twoFA:twoFA,
                                apiKey :apiKey 
        
                            },
                            broker_other_details: {
                             authToken:data?.AuthToken
                            }
                        },
                        {
                            where: { reg_id:userId, broker_name: "MotilalOswal" },
                        }
                    );
                }
            
            return successResponse(res, 200, "Success", data);
        } else {
            return errorResponse(res, 400, "Error", data);
        }
        
    } catch (error) {
        return errorResponse(res, 400, "Error", error);
    }
};

const motilalOswalCustomerVerifyOtp = async (req, res) => {
    try {
        const userId = convertToUnits(req.params.id);
        const { otp } = req.body;
        const AuthToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "MotilalOswal" }, raw: true });


        if(AuthToken == null){
            errorResponse(res, 400, "Error", "Broker not found");
        }
        const token = AuthToken?.broker_other_details?.authToken;
        const apiKey = AuthToken?.broker_api_credentials?.apiKey;
          console.log("req.body",AuthToken,token,apiKey);
        const url = `https://openapi.motilaloswal.com/rest/login/v3/verifyotp`;
        const headers = {
           'Accept':'application/json',
           'User-Agent': 'MOSL/V.1.1.0',
           'vendorinfo': 'EBOM013051',
           'ApiKey': apiKey,
           'SourceId': 'WEB',
            'MacAddress': '00:00:00:00:00:00',
            'ClientLocalIp': '1.2.3.4',
            'ClientPublicIp': '1.2.3.4',
            'osname': 'Windows 10',
            'osversion': '10.0.19041',
            'devicemodel': 'AHV',
            'manufacturer': 'DELL',
            'productname': 'MyTradingApp',
            'productversion': '1.0.0',
            'browsername': 'Chrome',
            'browserversion': '105.0',
            'Authorization': token
        }
     
        const requestBody = JSON.stringify({
            "otp": otp,
       });
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body: requestBody,
            maxBodyLength: Infinity,
           
        });
        const data = await response.json();

        console.log("data", data);
        
       
        if (data?.status === 'SUCCESS') {
            return successResponse(res, 200, "SuccessFully Login in MotilalOswal", data);
        } else {
            return errorResponse(res, 400, "Facing issue while login", data);
        }
    } catch (error) {
        return errorResponse(res, 400, "Error", error);
    }
};

const motilalOswalCustomerResendOtp = async (req, res) => {

    try {
        const userId = convertToUnits(req.params.id);
       
        const AuthToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "MotilalOswal" }, raw: true });


        if(AuthToken == null){
            errorResponse(res, 400, "Error", "Broker not found");
        }
        const token = AuthToken?.broker_other_details?.authToken;
        const apiKey = AuthToken?.broker_api_credentials?.apiKey;
          
        const url = `https://openapi.motilaloswal.com/rest/login/v3/resendotp`;
        const headers = {
           'Accept':'application/json',
           'User-Agent': 'MOSL/V.1.1.0',
           'vendorinfo': 'EBOM013051',
           'ApiKey': apiKey,
           'SourceId': 'WEB',
            'MacAddress': '00:00:00:00:00:00',
            'ClientLocalIp': '1.2.3.4',
            'ClientPublicIp': '1.2.3.4',
            'osname': 'Windows 10',
            'osversion': '10.0.19041',
            'devicemodel': 'AHV',
            'manufacturer': 'DELL',
            'productname': 'MyTradingApp',
            'productversion': '1.0.0',
            'browsername': 'Chrome',
            'browserversion': '105.0',
            'Authorization': token
        }
     
       
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            
           
        });
        const data = await response.json();

        if (data?.status === 'SUCCESS') {
            return successResponse(res, 200, "SuccessFully Login in MotilalOswal", data);
        } else {
            return errorResponse(res, 400, "Facing issue while login", data);
        }
    } catch (error) {
        return errorResponse(res, 400, "Error", error);
    }
};

const motilalOswalCustomerGetProfile = async (req, res) => {

    try {
        const userId = convertToUnits(req.params.id);
        const AuthToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "MotilalOswal" }, raw: true });


        if(AuthToken == null){
            errorResponse(res, 400, "Error", "Broker not found");
        }

        const token = AuthToken?.broker_other_details?.authToken;
        const apiKey = AuthToken?.broker_api_credentials?.apiKey;
        const clientcode = AuthToken?.broker_api_credentials?.userid;

        const url = `https://openapi.motilaloswal.com/rest/login/v1/getprofile`;
        const headers = {
           'Accept':'application/json',
           'User-Agent': 'MOSL/V.1.1.0',
           'vendorinfo': 'EBOM013051',
           'ApiKey': apiKey,
           'SourceId': 'WEB',
            'MacAddress': '00:00:00:00:00:00',
            'ClientLocalIp': '1.2.3.4',
            'ClientPublicIp': '1.2.3.4',
            'osname': 'Windows 10',
            'osversion': '10.0.19041',
            'devicemodel': 'AHV',
            'manufacturer': 'DELL',
            'productname': 'MyTradingApp',
            'productversion': '1.0.0',
            'browsername': 'Chrome',
            'browserversion': '105.0',
            'Authorization': token
        }
     
       
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body:JSON.stringify({
                "clientcode":clientcode
            })
            
           
        });
        const data = await response.json();
        if (data?.status === 'SUCCESS') {
            return successResponse(res, 200, "SuccessFully Fetched Profile", data);
        } else {
            return errorResponse(res, 400, "Facing issue while fetching Profile ", data);
        }
    } catch (error) {
        return errorResponse(res, 400, "Error", error);
    }

};

const motilalOswalCustomerLogout = async(req,res) =>{
    try {
        const userId = convertToUnits(req.params.id);
        const AuthToken = await dd_broker.findOne({ where: { reg_id: userId, broker_name: "MotilalOswal" }, raw: true });


        if(AuthToken == null){
            errorResponse(res, 400, "Error", "Broker not found");
        }

        const token = AuthToken?.broker_other_details?.authToken;
        const apiKey = AuthToken?.broker_api_credentials?.apiKey;
        const clientcode = AuthToken?.broker_api_credentials?.userid;

        const url = `https://openapi.motilaloswal.com/rest/login/v1/logout`;
        const headers = {
           'Accept':'application/json',
           'User-Agent': 'MOSL/V.1.1.0',
           'vendorinfo': 'EBOM013051',
           'ApiKey': apiKey,
           'SourceId': 'WEB',
            'MacAddress': '00:00:00:00:00:00',
            'ClientLocalIp': '1.2.3.4',
            'ClientPublicIp': '1.2.3.4',
            'osname': 'Windows 10',
            'osversion': '10.0.19041',
            'devicemodel': 'AHV',
            'manufacturer': 'DELL',
            'productname': 'MyTradingApp',
            'productversion': '1.0.0',
            'browsername': 'Chrome',
            'browserversion': '105.0',
            'Authorization': token
        }
     
       
        const response = await fetch(url, {
            method: 'POST',
            headers: headers,
            body:JSON.stringify({
                "clientcode":clientcode
            })
            
           
        });
        const data = await response.json();
        if (data?.status === 'SUCCESS') {
            return successResponse(res, 200, "SuccessFully Fetched Profile", data);
        } else {
            return errorResponse(res, 400, "Facing issue while fetching Profile ", data);
        }
    } catch (error) {
        return errorResponse(res, 400, "Error", error);
    }
}


module.exports = { motilalOswalCustomerLogin ,motilalOswalCustomerVerifyOtp,motilalOswalCustomerResendOtp,motilalOswalCustomerGetProfile ,motilalOswalCustomerLogout};
