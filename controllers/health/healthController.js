const healthApi = async (req, res) => {
  const id = req.query.id;
  console.log("here is the id", id);
  if (id === "adbc678dozen") {
    res.status(200).send("Good connection done");
  } else {
    res.status(400).send("Error in ID");
  }
};

const awsHealth = async (req, res) => {
  try {
    res.status(200).send({ message: "Server is healthy..." });
  } catch (err) {
    console.error("Here is the error in awsHealth: ", err);
  }
};
module.exports = { healthApi, awsHealth };
