const login = () => {
  const axios = require("axios");
  const data = JSON.stringify({
    clientcode: "S60810286",
    password: "2244",
    totp: "774214",
    api_key: "gZPXLQns",
  });

  var config = {
    method: "post",
    url: "https://apiconnect.angelone.in//rest/auth/angelbroking/user/v1/loginByPassword",

    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-UserType": "USER",
      "X-SourceID": "WEB",
      "X-ClientLocalIP": "CLIENT_LOCAL_IP",
      "X-ClientPublicIP": "CLIENT_PUBLIC_IP",
      "X-MACAddress": "MAC_ADDRESS",
      "X-PrivateKey": "API_KEY",
    },
    data: data,
  };

  axios(config)
    .then(function (response) {
      console.log("here is the response");
      console.log(JSON.stringify(response.data));
    })
    .catch(function (error) {
      console.log(response);
      console.log("hello in the middle");
      console.log(error);
    });
};

login();
