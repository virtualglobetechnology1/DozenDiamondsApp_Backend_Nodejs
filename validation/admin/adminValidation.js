module.exports = {
  adminLogInValidation: (req, res, next) => {
    try {
      let requestedData = req.body;
      let missingFields = [];
      const requiredFieldList = ["username", "password"];

      if (!requestedData.username) {
        return res.status(400).send({
          status: false,
          error: "Validation error",
          message: `Missing required fields:username`,
        });
      }
      if (!requestedData.password) {
        return res.status(400).send({
          status: false,
          error: "Validation error",
          message: `Missing required fields: password`,
        });
      }
      //   for (let i = 0; i < requiredFieldList.length; i++) {
      //     const hasField = data.hasOwnProperty(requiredFieldList[i]);
      //     if (!hasField) {
      //       missingFields.push(requiredFieldList[i]);
      //     }
      //   }

      //   if (missingFields.length > 0) {
      //     return res.status(400).send({
      //       status: false,
      //       error: "Validation error",
      //       message: `Missing required fields:${missingFields}`,
      //     });
      //   }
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
