module.exports = {
  receiveEmailValidtn: (req, res, next) => {
    try {
      let data = req.body;

      console.log(req.body);
      let missingFields = [];
      const requiredFieldList = ["email", "number", "name", "message"];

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
      console.log(data);
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      const emailRxforlst2Char = /\@[^.]{2,}\./;
      const phonRegex = /^\d{10}$/;
      if (!emailRegex.test(data.email)) {
        return res.status(400).send({
          status: false,
          error: "Validation error",
          message: `Please enter a valid email address`,
        });
      }
      if (!emailRxforlst2Char.test(data.email)) {
        return res.status(400).send({
          status: false,
          error: "Validation error",
          message: `Atleast 2 charcters must be present in between @ and Dot`,
        });
      }
      if (!phonRegex.test(data.number)) {
        return res.status(400).send({
          status: false,
          error: "Validation error",
          message: `Please enter a valid number`,
        });
      }
      next();
    } catch (err) {
      return res.status(500).send({ msg: "Sever Error!!", status: false });
    }
  },
};
