
const { dd_ladders_implementation } = require("../models/ladder/ladderModels");
const  { dd_orders } = require("../models/order/orderModel");
const { dd_registrations } = require("../util/associations");



const extraCashGenerator = async () => {
   try {

    const userDetails = await dd_registrations.findAll({
        where: { reg_account_status: "UNBLOCKED", temporary_or_valid: "VALID" },
        raw: true
    });
    

    for (const user of userDetails) {
        // Fetch ladders for the current user
        const ladderDetails = await dd_ladders_implementation.findAll({
            attributes: [
                "lad_last_trade_order_price",
                "lad_step_size",
                "lad_default_buy_sell_quantity",
                "lad_id"
              ],
            where: { lad_user_id: user.reg_id },
            raw: true
        });

        for (const ladder of ladderDetails) {
            // Fetch orders related to the current ladder
            const orderDetails = await dd_orders.findAll({
                attributes: ["order_open_price","order_id", "order_user_id","order_cash_gain"],
                where: { order_status: "CLOSED", order_ladder_id:ladder.lad_id},
                raw: true
            });
         
            
            if (orderDetails.length > 1) {
                
                let totalExtraCashGenerated = 0;
                
                let previousOrderPrice = orderDetails[0].order_open_price;
                
                for (let i = 1; i < orderDetails.length; i++) {
                    let order = orderDetails[i];
                    let cashGainForCurrentOrder = Number(order.order_cash_gain);
                   
                    let cashNeededOfPreviousOrder =
                    (Math.pow(Number(previousOrderPrice), 2) * ladder.lad_default_buy_sell_quantity) /
                    Number(ladder.lad_step_size) / 2;

                    let cashNeededForCurrentOrder =
                        (Math.pow(Number(order.order_open_price), 2) * ladder.lad_default_buy_sell_quantity) /
                        Number(ladder.lad_step_size) / 2;
        
                    let extraCashGeneratedForCurrentOrder =
                        cashNeededOfPreviousOrder - cashNeededForCurrentOrder + cashGainForCurrentOrder;
                     
                         
                    if(extraCashGeneratedForCurrentOrder < 0){
                        extraCashGeneratedForCurrentOrder = 0
                    }

                    totalExtraCashGenerated += Number(extraCashGeneratedForCurrentOrder) ;
                    
                    previousOrderPrice = order.order_open_price;
                    // console.log(`Extra Cash Generated for Order ID ${order.order_id}: ${extraCashGeneratedForCurrentOrder}`);
                }
                console.log(`Total Extra Cash Generated for Ladder ID ${ladder.lad_id}: ${totalExtraCashGenerated.toFixed(2)}`);

                const [updatedRowCount] = await dd_ladders_implementation.update(
                    { lad_extra_cash_generated: totalExtraCashGenerated.toFixed(2) },
                    { where: { lad_id: ladder.lad_id } }
                );

                if (updatedRowCount > 0) {
                    console.log(`✅ Ladder ${ladder.lad_id} updated successfully.`);
                } else {
                    console.log(`⚠️ Ladder ${ladder.lad_id} update failed.`);
                }

                console.log("updatedLadder", updatedRowCount);
                
            }
          
        }
    }
   } catch (error) {
       console.log("error", error);
   }

}

extraCashGenerator();