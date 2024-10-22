
const moment = require("moment")

module.exports = {
    addTimeInUtc:  (utcTime) => {
        
        return moment(utcTime).add(5,"hour").add(30,"minute")
    }
,
    currentTime: () => {
      
        return moment().format()
    }
    ,
    subTimeInUtc: (utcTime) => {
         return moment(utcTime).subtract(5,"hour").subtract(30,"minute")
    }
    ,
   
} 