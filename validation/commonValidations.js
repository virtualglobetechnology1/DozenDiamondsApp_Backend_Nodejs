module.exports = {
  isUserIdPresentInParams: async (req, res, next) => {
    try {
      const userId = parseInt(req.params.id);
      if (!userId) {
        return res
          .status(400)
          .send({
            status: false,
            message: `Missing required fields in request params id`,
            error: {
              description: "Missing required fields in request params id",
              suggestion:
                "Please try again later or contact support if the issue persists.",
            }

          });
      }
      next();
    } catch (err) {
      console.log(err);
      return res.status(500).send({
        status: false,
        msg: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },
};

// module.exports = {
//     requiredFieldValidations: async (requiredFieldList, requestedFieldList) => {

//             try {
//                 let data = req.body;
//                 console.log(req.body);
//                 let missingFields = [];
//                 const requiredFieldList = [
//                     "web_user_name",
//                     "web_user_email",
//                     "web_user_city",
//                     "web_user_notify_about",
//                     "web_user_phone",
//                     "web_password",
//                 ];

//                 for (let i = 0; i < requiredFieldList.length; i++) {
//                     const hasField = data.hasOwnProperty(requiredFieldList[i]);
//                     if (!hasField) {
//                         missingFields.push(requiredFieldList[i]);
//                     }
//                 }

//                 if (missingFields.length > 0) {
//                     return res
//                         .status(400)
//                         .send({
//                             status: false,
//                             error: "Validation error",
//                             message: `Missing required fields:${missingFields}`,
//                         });
//                 }

//             } catch (err) {
//                 console.log(err);
//                 return res.status(500).send({
//                     status: false,
//                     msg: "Internal Server Error",
//                     error: {
//                         code: "SERVER_ERROR",
//                         description: "An unexpected error occurred on the server.",
//                         suggestion:
//                             "Please try again later or contact support if the issue persists.",
//                     },
//                     err: err.message,
//                 });
//             }

//     };
// }
