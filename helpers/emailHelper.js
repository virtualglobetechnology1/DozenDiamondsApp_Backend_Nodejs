const nodemailer = require("nodemailer");
const hbs = require("nodemailer-express-handlebars");
const path = require("path");
const AWS = require("aws-sdk");
const { dd_email_logs } = require("../models/email/emailModels");
require("dotenv").config();

AWS.config.update({
  accessKeyId: process.env.AWS_SES_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SES_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION, 
});

const handlebarOptions = {
  viewEngine: {
    defaultLayout: undefined,
  },
  viewPath: path.resolve("./views"),
  extName: ".hbs",
};


// const transporter = nodemailer.createTransport({
//   host: "mail.smtp2go.com",
//   port: 465,   // SSL supported port
//   secure: true,  // ✅ This time SSL is allowed
//   auth: {
//     user: "AKIA5J2VLKDRDEJGARO5",
//     pass: "BFrnGRQ3CDQqsghOjsi8Ng08eMekLPYLuscgThI+Rzwv",
//   },
// });

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT,
  secure: true,
  auth: {
    user: process.env.AWS_SES_ACCESS_KEY_ID, // ✅ This is your SMTP username
    pass: process.env.AWS_SES_SECRET_ACCESS_KEY, // ✅ This is your SMTP password
  },
});

transporter.verify(function (error, success) {
  if (error) {
    console.log("SMTP Error:", error);
  } else {
    console.log("SMTP Server is ready to take our messages");
  }
})


transporter.use("compile", hbs(handlebarOptions));

const emailService = (emailId, template, subject, context, attachments) => {
  const localAttachments = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
  ];
console.log("Here is the path of the logo:", localAttachments[0].path);
  if (
    attachments !== undefined &&
    attachments !== null &&
    attachments.length > 0
  ) {
    attachments.forEach((attachment) => {
      localAttachments.push(attachment);
    });
  }


  try{
  const info = transporter.sendMail({
    from: "social.media@dozendiamonds.com",
    to: emailId,
    subject: subject,
    template: template,
    context: context,
    attachments: localAttachments,
  });
    console.log("✅ Email sent:", info.messageId);
} catch (error) {
  console.error("❌ Failed to send email:", error.message);
 
}

};
const sendEmailToDevelopers = async (
  emailId,
  template,
  subject,
  context,
  attachments,
  actionType,
  userId
) => {
  console.log(
    "logs",
    emailId,
    template,
    subject,
    context,
    attachments,
    actionType
  );
  const localAttachments = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
  ];
  if (attachments && attachments.length > 0) {
    attachments.forEach((attachment) => {
      localAttachments.push(attachment);
    });
  }

 try {

    const info = await transporter.sendMail({
      from: "social.media@dozendiamonds.com",
      to: [
        "prateek.aggarwal@dozendiamonds.com",
        "saif.rahman@dozendiamonds.com",
        "harshal.maheshram@dozendiamonds.com",
      ],
      subject: subject,
      template: template,
      context: context,
      attachments: localAttachments,
    });

    console.log("✅ Email sent:", info.messageId);
    return { success: true, info };
  } catch (error) {
    console.error("❌ Failed to send email:", error.message);
    return { success: false, error };
  }
};
const receiveEmailService = (userDetails, subject) => {
  // const localAttachments = [
  //   {
  //     filename: 'appBarLogo.png',
  //     path: global.__basedir + '/assets/appBarLogo.png',
  //     cid: 'appBarLogo@1234'
  //   }
  // ];
  // if(attachments !== undefined && attachments !== null && attachments.length > 0) {
  //   attachments.forEach((attachment) => {
  //     localAttachments.push(attachment);
  //   });
  // }

  try {
    const mailOptions = {
      from: `${userDetails.email}`, // sender address
      to: `khomesh.g@virtualglobetechnology.com`, // list of receivers
      subject: `Recieved ${userDetails.name} message `, // Subject line
      //attachments :[ {path: `output${i}.csv`}],
      html: `<body>
                            <div class="container bg-primary">
                                <p>Name:-${userDetails.name}<br>Number:-${userDetails.number}<br>message:-${userDetails.message}<br></P>
                                <h3>Thank You</h3>
                                <h4> Dozen Diamonds team</h4>
                            </div>
                        </body>`,
    };
    transporter.sendMail(mailOptions, function (err, info) {
      if (err) console.log(err);
      else console.log(info);
    });
  } catch (err) {
    console.log(err);
  }
};

module.exports = { emailService, receiveEmailService, sendEmailToDevelopers };
