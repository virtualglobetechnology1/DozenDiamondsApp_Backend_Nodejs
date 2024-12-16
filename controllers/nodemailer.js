const createCsvWriter = require("csv-writer").createObjectCsvWriter;
// const path = require("path")
const fs = require("fs");
const nodemailer = require("nodemailer");
const hbs = require("nodemailer-express-handlebars");
const path = require("path");
require('dotenv').config()

const handlebarOptions = {
  viewEngine: {
    defaultLayout: undefined,
  },
  viewPath: path.resolve("./views"),
  extName: ".hbs",
};

module.exports.nodemailer = async (
  req,
  emailSubject,
  userDetails,
  fileName,
  selectedTemplate,
  otherAttachments,
  extraData
) => {
  // console.log(otherAttachments)
  // console.log(userDetails)
  console.log("req[0]", req[0])
  let dataKeys = Object.keys(req[0]);
  // console.log(dataKeys)
  let csvheaderData = dataKeys.map((ele, index) => {
    return { id: ele, title: ele.toUpperCase() };
  });
  let csvDataValues = req;
  let csvExtraVal = extraData;
  // console.log(csvheaderData)
  // console.log(csvDataValues)
  let i = Math.random();
  const csvWriter = createCsvWriter({
    path: `${fileName}${i}.csv`,
    header: csvheaderData,
  });

  let attachment = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
    {
      path: `${fileName}${i}.csv`,
    },
  ];
  if (
    (otherAttachments != undefined || otherAttachments != null,
      otherAttachments.length > 0)
  ) {
    for (let i = 0; i < otherAttachments.length; i++) {
      attachment.push(otherAttachments[i]);
    }
  }

  console.log(attachment);
  const LadderData = csvDataValues;
  //itterate data

  if (csvExtraVal) {
    for (let i = 0; i < csvExtraVal.length; i++) {
      LadderData.push(csvExtraVal[i]);
    }
  }

  console.log("Ladder--data", LadderData);
  csvWriter.writeRecords(LadderData).then(async (resolved) => {
    console.log("CSV file created successfully");
    //Sending mail
    const transporter = await nodemailer.createTransport({
      // service: 'gmail',
      // // auth: {
      // //         user: 'vgtemployee12@gmail.com',
      // //         pass: 'kjgswifjxrmxvcap'
      // //     }
      // // host: 'pro.turbo-smtp.com',
      // host: 'mail.smtp2go.com',
      // // port: 587,
      // // secure: false,
      // auth: {
      //     // user: 'parvezk@virtualglobetechnology.com',
      //     // pass: 'DsmQcH0F',
      //     // user: 'vgtemployee12@gmail.com',
      //     // pass: 'kjgswifjxrmxvcap'
      //     user: 'virtualglobetechnology.com',
      //     pass: 'dFJHFw483u3nCuoX'
      // }

      host: "mail.smtp2go.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: {
        // user: "virtualglobetechnology.com",
        // pass: "Fdtbbwnj2bh29s9U",
        user: "social.media@dozendiamonds.com",
        pass: "GJcmTo7Lhre4MkCx",
      },
    });
    const mailOptions = {
      from: "social.media@dozendiamonds.com", // sender address
      to: `${userDetails.email}`, // list of receivers
      subject: emailSubject, // Subject line
      // attachments :[ {path: `${fileName}${i}.csv`}],
      attachments: attachment,
      // html: `<p>${emailSubject}</p>`// plain text body
      template: selectedTemplate,
      context: userDetails,
    };
    //use handlebars
    transporter.use("compile", hbs(handlebarOptions));

    transporter.sendMail(mailOptions, function (err, info) {
      if (err) console.log("nodemailer error", err);
      else console.log("info", info);

      fs.unlink(`${fileName}${i}.csv`, function (err) {
        if (err) throw err;
        console.log("File deleted!");
      });
    });
  });
};

module.exports.nodemailerForForgetPass = async (
  data,
  emailSubject,
  selectedTemplate
) => {
  const transporter = await nodemailer.createTransport({
    host: "mail.smtp2go.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: {
      // user: "virtualglobetechnology.com",
      // pass: "Fdtbbwnj2bh29s9U",
      // user: "virtualglobetechnology@gmail.com",
      // pass: "TuNdxesORHSXLBc3",
      user: "social.media@dozendiamonds.com",
      pass: "GJcmTo7Lhre4MkCx",
    },
  });

  console.log("selectedTemplate", selectedTemplate);
  console.log("data", data);

  let attachment = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
  ];
  const mailOptions = {
    from: "social.media@dozendiamonds.com", // sender address
    to: `${data.email}`, // list of receivers
    subject: emailSubject, // Subject line
    // attachments :[ {path: `${fileName}${i}.csv`}],
    attachments: attachment,
    // html: `<p>${emailSubject}</p>`// plain text body
    template: selectedTemplate,
    context: data,
  };
  transporter.use("compile", hbs(handlebarOptions));

  transporter.sendMail(mailOptions, function (err, info) {
    if (err) console.log(err);
    else console.log(info);
  });
};
module.exports.sendContactFormEmail = async (
  data,
  emailSubject,
  selectedTemplate
) => {
  const transporter = nodemailer.createTransport({
    host: "mail.smtp2go.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: {
      // user: "virtualglobetechnology.com",
      // pass: "Fdtbbwnj2bh29s9U",
      // user: "virtualglobetechnology@gmail.com",
      // pass: "TuNdxesORHSXLBc3",
      user: "social.media@dozendiamonds.com",
      pass: "GJcmTo7Lhre4MkCx",
    },
  });

  let attachment = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
  ];
  const mailOptions = {
    from: "social.media@dozendiamonds.com", // sender address
    to: `contact@dozendiamonds.com`, // list of receivers
    subject: emailSubject, // Subject line
    // attachments :[ {path: `${fileName}${i}.csv`}],
    attachments: attachment,
    // html: `<p>${emailSubject}</p>`// plain text body
    template: selectedTemplate,
    context: data,
  };
  transporter.use("compile", hbs(handlebarOptions));

  transporter.sendMail(mailOptions, function (err, info) {
    if (err) console.log(err);
    else console.log(info);
  });
};

;
module.exports.sendRUserDetailsViaEmail = async (
  data,
  emailSubject,
  selectedTemplate
) => {
  const transporter = nodemailer.createTransport({
    host: "mail.smtp2go.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: {
      // user: "virtualglobetechnology.com",
      // pass: "Fdtbbwnj2bh29s9U",
      // user: "virtualglobetechnology@gmail.com",
      // pass: "TuNdxesORHSXLBc3",
      user: "social.media@dozendiamonds.com",
      pass: "GJcmTo7Lhre4MkCx",
    },
  })
  let attachment = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
  ];
  const mailOptions = {
    from: "social.media@dozendiamonds.com", // sender address
    to: [`contact@dozendiamonds.com`], // list of receivers
    // to: `khomesh.g@virtualglobetechnology.com`, // list of receivers
    subject: emailSubject, // Subject line
    // attachments :[ {path: `${fileName}${i}.csv`}],
    attachments: attachment,
    // html: `<p>${emailSubject}</p>`// plain text body
    template: selectedTemplate,
    context: data,
  };
  transporter.use("compile", hbs(handlebarOptions));

  transporter.sendMail(mailOptions, function (err, info) {
    if (err) console.log(err);
    else console.log(info);
  });
};
module.exports.nodemailerToSendBulkEmail = async (
  data,
  listOFEmail,
  emailSubject,
  selectedTemplate
) => {
  const transporter = await nodemailer.createTransport({
    host: "mail.smtp2go.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: {
      // user: "virtualglobetechnology.com",
      // pass: "Fdtbbwnj2bh29s9U",
      // user: "virtualglobetechnology@gmail.com",
      // pass: "TuNdxesORHSXLBc3",
      user: "social.media@dozendiamonds.com",
      pass: "GJcmTo7Lhre4MkCx",
    },
  });

  let attachment = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
  ];
  const mailOptions = {
    from: "social.media@dozendiamonds.com", // sender address
    to: `${listOFEmail}`, // list of receivers
    subject: emailSubject, // Subject line
    // attachments :[ {path: `${fileName}${i}.csv`}],
    attachments: attachment,
    // html: `<p>${emailSubject}</p>`// plain text body
    template: selectedTemplate,
    context: data,
  };
  transporter.use("compile", hbs(handlebarOptions));

  transporter.sendMail(mailOptions, function (err, info) {
    if (err) console.log(err);
    else console.log(info);
  });
};
module.exports.sendEmailToContact = async (
  data,
  email,
  emailSubject,
  selectedTemplate
) => {
  const transporter = await nodemailer.createTransport({
    host: "mail.smtp2go.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: {
      // user: "virtualglobetechnology.com",
      // pass: "Fdtbbwnj2bh29s9U",
      // user: "virtualglobetechnology@gmail.com",
      // pass: "TuNdxesORHSXLBc3",
      user: "social.media@dozendiamonds.com",
      pass: "GJcmTo7Lhre4MkCx",
    },
  });

  let attachment = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234",
    },
  ];
  const mailOptions = {
    from: `social.media@dozendiamonds.com`, // sender address
    to: [`khomesshgajbhiye@gmail.com`, 'abdul.shadaab@dozendiamonds.com'], // list of receivers
    subject: emailSubject, // Subject line
    // attachments :[ {path: `${fileName}${i}.csv`}],
    attachments: attachment,
    // html: `<p>${emailSubject}</p>`// plain text body
    template: selectedTemplate,
    context: data,
  };
  transporter.use("compile", hbs(handlebarOptions));

  transporter.sendMail(mailOptions, function (err, info) {
    if (err) console.log(err);
    else console.log(info);
  });
};

//dailyTaskCron
module.exports.dailyTaskCron = async (
  emailSubject
) => {
  const transporter = nodemailer.createTransport({
    host: "mail.smtp2go.com",
    port: 587,
    secure: false,
    requireTLS: true,
    auth: {
      user: "virtualglobetechnology.com",
      pass: "Fdtbbwnj2bh29s9U",
      // user: "virtualglobetechnology@gmail.com",
      // pass: "TuNdxesORHSXLBc3",
    },
  });

  const mailOptions = {
    from: "khomesh.g@virtualglobetechnology.com",
    to: ["parvezk@virtualglobetechnology.com", `khomeshdevta@gmail.com`,],
    cc: ['onkar@virtualglobetechnology.com', 'info@virtualglobetechnology.com'],
    subject: emailSubject,
    html: `<p>Dear Parvez Sir,</p>
    <p>I trust this message finds you well. As part of our ongoing efforts to maintain transparency and keep you informed about project progress, I am pleased to share the daily updates for Dozen Diamonds in the attached Excel link.</p>
    <p><a href="https://docs.google.com/spreadsheets/d/1rT4t4v-MbpugeNEnqH0Cg2BgWevj9Ygy/edit?usp=sharing&ouid=115240502446921321448&rtpof=true&sd=true">Excel Link</a></p>
    <p>Thank you for your time and attention.</p>
    <p>Best regards,<br>
    Khomesh Gajbhiye<br>
    Virtual Globe Technology<br>
    +91-9970690330<br>
    Visit: <a href="http://www.virtualglobetechnology.com">www.virtualglobetechnology.com</a><br>
    Email: <a href="mailto:khomesh.g@virtualglobetechnology.com">khomesh.g@virtualglobetechnology.com</a></p>`,// plain text body

  };
  transporter.use("compile", hbs(handlebarOptions));

  transporter.sendMail(mailOptions, function (err, info) {
    if (err) console.log(err);
    else console.log(info);
  });
};
