function isvalidRequestBody(requestBody) {
  return Object.keys(requestBody).length > 0;
}

function isNegativeInt(num) {
  return num <= 0;
}

function isValidTitle(title) {
  return ["None", "None"].indexOf(title) !== -1;
}

//Gajbhiye
module.exports = {
  createTrad: async (req, res, next) => {
    try {
      let data = req.body;
      // let userID= parseInt(req.param.id)
      // if (!req.params.id) {
      //   return res.status(400).send({ message: "user_id  is required in params" });
      // }
      // if (!data.trad_stock_name) {
      //   return res.status(400).send({ message: "trad_stock_name is required" });
      // }
      // if (!data.trad_ladder_name) {
      //   return res.status(400).send({ message: "trad_ladder_name is required" });
      // }
      // if (!data.trad_stock_qty) {
      //   return res.status(400).send({ message: "trad_stock_qty is required" });
      // }
      // if (!data.trad_symbol) {
      //   return res.status(400).send({ message: "trad_symbol is required" });
      // }
      // if (!data.trad_total_profit) {
      //   return res.status(400).send({ message: "trad_total_profit is required" });
      // }
      // if (!data.trad_current_price) {
      //   return res.status(400).send({ message: "trad_current_price is required" });
      // }
      if (!req.params.id) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "The server could not understand the request due to missing 'user_id' in params.",
            suggestion: "Please include 'user_id' in the request parameters and try again."
          }
        });
      }
      if (!data.trad_stock_name) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "The server could not understand the request due to missing 'trad_stock_name'.",
            suggestion: "Please include 'trad_stock_name' in your request and try again."
          }
        });
      }
      if (!data.trad_ladder_name) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "The server could not understand the request due to missing 'trad_ladder_name'.",
            suggestion: "Please include 'trad_ladder_name' in your request and try again."
          }
        });
      }
      if (!data.trad_stock_qty) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "The server could not understand the request due to missing 'trad_stock_qty'.",
            suggestion: "Please include 'trad_stock_qty' in your request and try again."
          }
        });
      }
      if (!data.trad_symbol) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "The server could not understand the request due to missing 'trad_symbol'.",
            suggestion: "Please include 'trad_symbol' in your request and try again."
          }
        });
      }
      if (!data.trad_total_profit) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "The server could not understand the request due to missing 'trad_total_profit'.",
            suggestion: "Please include 'trad_total_profit' in your request and try again."
          }
        });
      }
      if (!data.trad_current_price) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "The server could not understand the request due to missing 'trad_current_price'.",
            suggestion: "Please include 'trad_current_price' in your request and try again."
          }
        });
      }


      next();
    } catch (err) {
      return res
        .status(500)
        .send({ message: "Server Error!!!", err: err, status: false });
    }
  },
};
