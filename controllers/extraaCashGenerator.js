
const { dd_ladders_implementation } = require("../models/ladder/ladderModels");
const  { dd_orders } = require("../models/order/orderModel");
const { dd_registrations } = require("../util/associations");



const extraCashGenerator = async () => {
   try {

        const userDetails = await dd_registrations.findAll({where:{reg_account_status:"UNBLOCKED",temporary_or_valid:"VALID"}},{raw:true});
        // console.log("userDetails", userDetails);
        const ladderDetails = await dd_ladders_implementation.findAll({raw:true});
        const orderDetails = await dd_orders.findAll({where:{order_status:"CLOSED"}},{raw:true});
        console.log("dd_ladders_implementation",ladderDetails);
       
    //    const extraaCash = 


   } catch (error) {
       console.log("error", error);
   }





}

extraCashGenerator();