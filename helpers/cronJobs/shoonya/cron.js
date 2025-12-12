const node_cron = require("node-cron");

const { checkShoonyaLoginForUsers } = require("../../../controllers/brokerApis/shoonyaApis/shoonyaMethod");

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
}
 
};


