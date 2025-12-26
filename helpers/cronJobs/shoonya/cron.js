const node_cron = require("node-cron");

const { checkShoonyaLoginForUsers } = require("../../../controllers/brokerApis/shoonyaApis/shoonyaMethod");
const { checkSharekhanLoginForUsers } = require("../../../controllers/brokerApis/sharKhanApis/sharKhanApiController");

module.exports = {
  
  cronSchedulerToGetNewTokenShoonya: async () => {
    try {
        console.log("In cronSchedulerToGetNewTokenShoonya scheduler");

        node_cron.schedule(
            "35 8 * * *",   // everyday at 08:35 AM.
            async () => {
                console.log("Running daily Shoonya auto-login for users");
                await checkShoonyaLoginForUsers();   
            },
            { timezone: "Asia/Kolkata" }
        );

    } catch (err) {
        console.log("err in cronSchedulerToGetNewTokenShoonya", err);
    }
    },
    

    cronSchedulerToGetNewTokenSharekhan: async () => {
    try {
        console.log("In cronSchedulerToGetNewTokenSharekhan scheduler");

        node_cron.schedule(
              "35 8 * * *",   // everyday at 08:45 AM
            async () => {
                console.log("Running daily Sharekhan auto-login for users");
                await checkSharekhanLoginForUsers()
            },
            { timezone: "Asia/Kolkata" }
        );

    } catch (err) {
        console.log("err in cronSchedulerToGetNewTokenSharekhan", err);
    }
}
 
};


