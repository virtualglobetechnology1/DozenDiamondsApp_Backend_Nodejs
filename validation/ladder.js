function isvalidRequestBody(requestBody) {
  return Object.keys(requestBody).length > 0;
}

function isNegativeInt(num) {
  return num <= 0;
}
module.exports = {
  createLadder: async (req, res, next) => {
    try {
      let data = req.body;
      console.log("data", data);
      if (!req.params.id) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "User ID is required in the request parameters.",
            suggestion:
              "Please ensure that a user ID is included in the request parameters and try again. Check your input fields to make sure all required information is provided.",
          },
        });
      }
      if (!isvalidRequestBody(req.body)) {
        return res
          .status(400)
          .send({ status: false, message: "Can-not accept empty request" });
      }

      if (!data.lad_initial_buy_quantity) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description:
              "lad_initial_buy_quantity is required in the request parameters.",
            suggestion:
              "Please ensure that a lad_initial_buy_quantity is included in the request parameters and try again. Check your input fields to make sure all required information is provided.",
          },
        });
      }

      if (isNegativeInt(data.lad_initial_buy_quantity)) {
        return res.status(400).send({
          staus: false,
          message: "lad_initial_buy_quantity is must be greater then zero",
        });
      }
      if (!data.lad_initial_purchase_price) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description:
              "lad_initial_purchase_price is required in the request parameters.",
            suggestion:
              "Please ensure that a lad_initial_purchase_price is included in the request parameters and try again. Check your input fields to make sure all required information is provided.",
          },
        });
      }
      if (isNegativeInt(data.lad_initial_purchase_price)) {
        return res.status(400).send({
          staus: false,
          message: "lad_initial_purchase_price is must be greater then zero",
        });
      }
      if (!data.lad_target_price) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description:
              "lad_target_price is required in the request parameters.",
            suggestion:
              "Please ensure that a lad_target_price is included in the request parameters and try again. Check your input fields to make sure all required information is provided.",
          },
        });
      }
      if (!data.lad_num_of_steps_above_initial) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description:
              "lad_num_of_steps_above_initial is required in the request parameters.",
            suggestion:
              "Please ensure that a lad_num_of_steps_above_initial is included in the request parameters and try again. Check your input fields to make sure all required information is provided.",
          },
        });
      }

      if (isNegativeInt(data.lad_target_price)) {
        return res.status(400).send({
          staus: false,
          message: "lad_target_price is must be greater then zero",
        });
      }

      if (
        Number(data.lad_target_price) < Number(data.lad_initial_purchase_price)
      ) {
        return res.status(400).send({
          staus: false,
          message:
            "lad_target_price is must be greater then lad_initial_purchase_price",
        });
      }

      if (!data.lad_default_buy_sell_quantity) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description:
              "lad_default_buy_sell_quantity is required in the request parameters.",
            suggestion:
              "Please ensure that a lad_default_buy_sell_quantity is included in the request parameters and try again. Check your input fields to make sure all required information is provided.",
          },
        });
      }
      if (isNegativeInt(data.lad_default_buy_sell_quantity)) {
        return res.status(400).send({
          staus: false,
          message: "target_price is must be greater then zero",
        });
      }
      if (data.lad_minimum_price) {
        if (data.lad_minimum_price > data.lad_initial_purchase_price) {
          return res.status(400).send({
            staus: false,
            message:
              "lad_minimum_price is must be less then initial_purchase_price",
          });
        }
      }
    } catch (err) {
      res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
    next();
  },

  updateLadder: async (req, res, next) => {
    try {
      let data = req.body;
      if (!data.lad_id) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "lad_id is a required field.",
            suggestion:
              "Please include the 'lad_id' in your request and try again. Make sure that all required fields are filled out to proceed with the operation.",
          },
        });
      }
      if (!data.lad_ticker) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "lad_ticker is a required field.",
            suggestion:
              "Please include the 'lad_ticker' in your request and try again. Ensure all necessary fields are provided to successfully complete the request.",
          },
        });
      }
      next();
    } catch (err) {
      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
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
  deleteLadder: async (req, res, next) => {
    try {
      let data = req.body;
      if (!data.lad_id) {
        return res.status(400).send({
          status: false,
          message: "Bad Request",
          error: {
            description: "lad_id is a required field.",
            suggestion:
              "Please include the 'lad_id' in your request and try again. Ensure all required fields are provided for the operation to proceed successfully.",
          },
        });
      }
      next();
    } catch (err) {
      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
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

//Gajbhiye
