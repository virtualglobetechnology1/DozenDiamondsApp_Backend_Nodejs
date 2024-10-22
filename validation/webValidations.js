module.exports = {
  webSignUpValidations: (req, res, next) => {
    try {
      let data = req.body;
      console.log(Object(req.body));
      let missingFields = [];
      const requiredFieldList = [
        "reg_email",
        "reg_mobile",
        "reg_user_city",
        "reg_password",
        "reg_username",
        "reg_notify_me",
        "reg_intrested_in",
      ];

      console.log();

      for (let i = 0; i < requiredFieldList.length; i++) {
        const hasField = data.hasOwnProperty(requiredFieldList[i]);
        if (!hasField) {
          missingFields.push(requiredFieldList[i]);
        }
      }

      if (missingFields.length > 0) {
        return res.status(400).send({
          status: false,
          error: "Validation error",
          message: `Missing required fields:${missingFields}`,
        });
      }
      next();
    } catch (err) {
      console.log(err);
      return res
        .status(500)
        .send({ message: "Server Error", status: false, err: err.message });
    }
  },

  webValidations: (req, res, next) => {
    try {
      let data = req.body;
      let regex = /^[A-Za-z\s]+$/;
      let isValid = regex.test(data.reg_username);
      let maxCharacters = 50;
    } catch (err) {
      console.log(err);
      return res
        .status(500)
        .send({ message: "Server Error", status: false, err: err.message });
    }
  },
};
