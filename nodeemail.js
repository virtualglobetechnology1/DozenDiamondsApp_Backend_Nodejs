const nodemailer = require("nodemailer");
let transporter = nodemailer.createTransport({
  host: "pro.turbo-smtp.com",
  port: 587,
  auth: {
    user: process.env.SMTP_USERNAME1,
    pass: process.env.SMTP_PASSWORD1,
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
