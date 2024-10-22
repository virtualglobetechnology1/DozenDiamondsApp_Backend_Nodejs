// module.exports = {
//     create_user_activity : async (title) => {
    
//     try {
//         // let data = req.body
 
//         // data.user_id=parseInt(req.params.id)
//         // let userID = parseInt(req.params.id)
//         console.log(title)
//         let userActivityData = await user_activity.create(title)
//         // let result = { ...userActivityData.dataValues }

//         console.log(userActivityData)



//         let result = userActivityData.get({ plain: true })

//          //Manupilating time
//         result.createdAt = currentTime()
//         result.updatedAt = currentTime()
//         // console.log(result)
//         // console.log(typeof(result[0].act_message))
//         return res.status(200).send({data:result , status:true ,msg:"Success"})
//     }
//     catch (err) {
//         return res.status(500).send({msg:"Server Error !!" ,status:false , msg:err.name})
//     }
// }
// }