const nodemailer = require("nodemailer");
require("dotenv").config();

let transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: true,
  auth: {
    user: process.env.AWS_SES_ACCESS_KEY_ID,
    pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
  },
});

message = {
  from: "noreply@paytopwd.com",
  to: "onkar@virtualglobetechnology.com",
  subject: "Just Tesying",
  text: "<h1>Hello SMTP Email</h1>",
};

transporter.sendMail(message, function (err, info) {
  if (err) {
    console.log(err);
  } else {
    console.log(info);
  }
});
