 
exports.token = function () { 
  //const config = process.env; 
  var axios = require('axios');
  var data = JSON.stringify({
    "clientID": "DOZEN_DIAMONDS_CLIENT_ID",
    "secretKey": "5+5`3LaZLjE[>nBq10tLcZ-{?/HlG]:uJZZ[A@LJZ/q+BcG^bBMtA(POv!}l2IohUBB/,%tNMep=B5]6GMLi:uJ}Bpm89`/FRlPG)Q8;K)~`:gI+I?"
  });

  var config = {
    method: 'post',
    url: 'http://localhost:3000/user/generateToken/',
    headers: { 
      'Content-Type': 'application/json'
    },
    data : data
  };

  axios(config)
  .then(function (response) {
    return res.status(200).send({ error: true, result: response.data});
    //console.log(JSON.stringify(response.data));
  })
  .catch(function (error) {
    return res.status(400).send({ error: true, message: error });
    //console.log(error);
  }); 
};


//jwt ->payload.header.signature


