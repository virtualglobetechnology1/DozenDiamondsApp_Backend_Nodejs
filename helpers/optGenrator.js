const opt = require("otp-generator")


module.exports = {
    optgenrator: async () => {
        
        let gOtp = opt.generate(6, { lowerCaseAlphabets: false, upperCaseAlphabets: false, specialChars: false })
        
        return gOtp;
    }
}