const nodemailer = require("nodemailer");
const hbs = require("nodemailer-express-handlebars");
const path = require("path");
const { dd_email_logs } = require("../models/email/emailModels");
require('dotenv').config()
const handlebarOptions = {
  viewEngine: {
    defaultLayout: undefined,
  },
  viewPath: path.resolve("./views"),
  extName: ".hbs",
};

const transporter = nodemailer.createTransport({
  // host: 'pro.turbo-smtp.com',
  // port: 587,
  // secure: false,
  // auth: {
  //   user: 'parvezk@virtualglobetechnology.com',
  //   pass: 'DsmQcH0F',
  // },

  host: "mail.smtp2go.com",
  port: 587,
  secure: false,
  requireTLS: true,
  auth: {
    // user: "virtualglobetechnology.com",
    // pass: "Fdtbbwnj2bh29s9U",
    user: "social.media@dozendiamonds.com",
    pass: "GJcmTo7Lhre4MkCx",
    // user: process.env.SMTP_USERNAME1,
    // pass: process.env.SMTP_PASSWORD1,
  },
});

transporter.use("compile", hbs(handlebarOptions));

const emailService = (emailId, template, subject, context, attachments) => {
  const localAttachments = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
  ];
  if (
    attachments !== undefined &&
    attachments !== null &&
    attachments.length > 0
  ) {
    attachments.forEach((attachment) => {
      localAttachments.push(attachment);
    });
  }

  transporter.sendMail({
    from: "social.media@dozendiamonds.com",
    to: emailId,
    subject: subject,
    template: template,
    context: context,
    attachments: localAttachments,
  });
};
const sendEmailToDevelopers = async (emailId, template, subject, context, attachments, actionType, userId) => {

  console.log("logs", emailId, template, subject, context, attachments, actionType)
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
    // Render the template with the context
    // const renderedContent = await transporter.handlebarOptions.render(template, context);

    // Send the email
    await transporter.sendMail({
      from: "social.media@dozendiamonds.com",
      to: ["khomesh.gajbhiye@dozendiamonds.com"],
      subject: subject,
      template: template,
      context: context,
      attachments: localAttachments,
    });

    console.log(`Email sent successfully to ${emailId}`);

    // Store the success log in the database
    await dd_email_logs.create({
      email_id: emailId,
      user_id: userId,
      subject: subject,
      action_type: actionType,
      status: 'SUCCESS',
      content: context, // Save the full email content
    });

  } catch (error) {
    console.error(`Failed to send email to ${emailId}:`, error.message);

    // Store the failure log in the database
    await dd_email_logs.create({
      email_id: emailId,
      subject: subject,
      user_id: userId,
      action_type: actionType,
      status: 'FAILED',
      content: '', // Store empty content on failure
      error_message: error.message,
    });

    throw error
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
