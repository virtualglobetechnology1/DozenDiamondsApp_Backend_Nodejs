const { BrokerList } = require("../../models/broker/brokerModel");
const { dd_sub_brokers } = require("../../models/subBrokers/dd_sub_brokers");
const { errorResponse, successResponse } = require("../errorhandler/responseHandler");

const addSubBroker = async(req,res)=>{
    try{
        const broker = req.body.broker;
        const subBroker = req.body.sub_broker;
        const abbreviation = req.body.abbreviation;

        const brokerName = await BrokerList.findOne({
            attributes: ['broker_list_id'],
            where: { broker_name: broker },
            raw: true
        });
        dd_sub_brokers.create({
            broker_id: brokerName?.broker_list_id,
            sub_broker_name: subBroker,
            abbreviation: abbreviation
        });
       
        successResponse(res,200,"Sub Broker added successfully",{});
    }catch(error){
        console.error("Error in addSubBroker:", error);
        return errorResponse(res, new InternalServerError("Internal Server Error", 500), req.url);
    }
}

module.exports = {addSubBroker};