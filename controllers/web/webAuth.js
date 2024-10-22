const jwt = require("jsonwebtoken")
const { web_user_details } = require("../../models/web/webUserModel")
const { web_blacklisted_token } = require("../../models/web/webBlacklistedTokenModel")

module.exports = {
    authentication: async(req,res,next) => {
        try {
            let data = req.body
            
            const findIsUserAlreadyExist = await web_user_details.findOne({ where: { web_user_email: data.web_user_email } ,raw:true})
            console.log(findIsUserAlreadyExist)
            if (!findIsUserAlreadyExist) {
                return res.status(400).send({message:"email not found" , status:false})
            }
            // //create token
            // let payload = {
            //     web_user_id: findIsUserAlreadyExist.web_user_id,
            //     web_user_email:findIsUserAlreadyExist.web_user_email
            // }
            // const secretKey ="AppleBall"
            // const token = jwt.sign(payload, secretKey)
          
            // res.set("Authorization" , `${token}`)
            
            next()
        }
        catch (err) {
            console.log(err)
            return res.status(500).send({message:"server error !!" , status:false , err:err.message})
        }
    }
    ,

    authorization: async(req,res,next) => {
        
        try {
            let data = req.body
            const userId= req.params.user_id

            let bearerToken = req.headers.authorization
            if (!bearerToken) {
                return res.status(400).send({message:"Authentication token is required in header" ,status:false})
            }
            // console.log(bearerToken)
            
            const isTokenblackListed = await web_blacklisted_token.findOne({ where: { web_blt: bearerToken }, raw: true })
            let tokenWithoutBearer = bearerToken.split(" ")[1]
          
            if (isTokenblackListed) {
                 
                return res.status(403).send({message:"Access Denied" ,status:false})
            }
            // console.log(tokenWithoutBearer)
             const secretKey ="AppleBall"

            const decodedToken = jwt.verify(tokenWithoutBearer, secretKey)
            
            if (decodedToken.web_user_id != userId) {
                return res.status(403).send({message:"Access Denied" ,status:false})
            }
            next()
        }
        catch (err) {
            console.log(err)
         return res.status(500).send({message:"server error !!" , status:false , err:err.message}) 
        }
    }
}