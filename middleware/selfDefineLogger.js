
const moment = require('moment'); // require

const {user_activity}= require("../models/Activity/activityModel")
module.exports.userActivityLogger = async (userID, title, subtitle) => {
    //  console.log(userID,message)
    // console.log(moment().format())
    // let isActivityCreated = await user_activity.findOne({ where: { user_id: userID } })
    
    // if (isActivityCreated) {
    //     let arrayMessage = [ isActivityCreated.act_message]
        
        
    //     arrayMessage.push({ message: message, timestamp: moment().format() })
    //     console.log(arrayMessage)
    //     const result =arrayMessage.join()
    //     await user_activity.update({ act_message: result } ,{where:{user_id:userID}})
    // }
    // else {
    await user_activity.create({ user_id: userID, act_message_title :title , act_message_subtitle:subtitle})
    // }
    
}