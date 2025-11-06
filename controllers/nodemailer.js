const createCsvWriter = require("csv-writer").createObjectCsvWriter;
// const path = require("path")
const fs = require("fs");
const nodemailer = require("nodemailer");
const hbs = require("nodemailer-express-handlebars");
const path = require("path");
const AWS = require("aws-sdk");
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
  console.log("req[0]", req[0]);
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

  // console.log("Ladder--data", LadderData);
  csvWriter.writeRecords(LadderData).then(async (resolved) => {
    console.log("CSV file created successfully");
    //Sending mail
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      secure: true,
      auth: {
        user: process.env.AWS_SES_ACCESS_KEY_ID,
        pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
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
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: true,
    auth: {
      user: process.env.AWS_SES_ACCESS_KEY_ID,
      pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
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
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: true,
    auth: {
      user: process.env.AWS_SES_ACCESS_KEY_ID,
      pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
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

module.exports.sendRUserDetailsViaEmail = async (
  data,
  emailSubject,
  selectedTemplate
) => {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: true,
    auth: {
      user: process.env.AWS_SES_ACCESS_KEY_ID,
      pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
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
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: true,
    auth: {
      user: process.env.AWS_SES_ACCESS_KEY_ID,
      pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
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
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: true,
    auth: {
      user: process.env.AWS_SES_ACCESS_KEY_ID,
      pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
    },
  });

  // Always attach the company logo for inline embedding via cid
  let attachments = [
    {
      filename: "appBarLogo.jpg",
      path: global.__basedir + "/assets/appBarLogo.jpg",
      cid: "appBarLogo@1234", // same cid value to be used inside the email html template
    },
  ];

  // If user sent an image attachment, add it too
  if (data.attachments && data.attachments.length > 0) {
    // Append user's attachments (buffer, filename, contentType)
    attachments = attachments.concat(data.attachments);
  }

  const mailOptions = {
    from: `social.media@dozendiamonds.com`,
    to: ["support@dozendiamonds.com"],
    subject: emailSubject,
    template: selectedTemplate,
    context: data,
    attachments: attachments,
  };

  transporter.use("compile", hbs(handlebarOptions));

  transporter.sendMail(mailOptions, function (err, info) {
    if (err) console.log("Email send error:", err);
    else console.log("Email sent:", info);
  });
};

module.exports.sendEmailToSubscribedUser = async (
  data,
  email,
  emailSubject,
  selectedTemplate
) => {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: true,
    auth: {
      user: process.env.AWS_SES_ACCESS_KEY_ID,
      pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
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
    to: [email], // list of receivers
    subject: emailSubject, // Subject line
    // attachments :[ {path: `${fileName}${i}.csv`}],
    // attachments: attachment,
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

module.exports.sendEmailLoginUser = async (
  data,
  email,
  emailSubject,
  selectedTemplate
) => {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: true,
    auth: {
      user: process.env.AWS_SES_ACCESS_KEY_ID,
      pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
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
    to: [email], // list of receivers
    subject: emailSubject, // Subject line
    // attachments :[ {path: `${fileName}${i}.csv`}],
    // attachments: attachment,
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
module.exports.dailyTaskCron = async (emailSubject) => {
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    secure: true,
    auth: {
      user: process.env.AWS_SES_ACCESS_KEY_ID,
      pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
    },
  });

  const mailOptions = {
    from: "khomesh.g@virtualglobetechnology.com",
    to: ["parvezk@virtualglobetechnology.com", `khomeshdevta@gmail.com`],
    cc: ["onkar@virtualglobetechnology.com", "info@virtualglobetechnology.com"],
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
    Email: <a href="mailto:khomesh.g@virtualglobetechnology.com">khomesh.g@virtualglobetechnology.com</a></p>`, // plain text body
  };
  transporter.use("compile", hbs(handlebarOptions));

  transporter.sendMail(mailOptions, function (err, info) {
    if (err) console.log(err);
    else console.log(info);
  });
};

module.exports.nodemailerAttachMultipleTbls = async (
  datasets,
  emailSubject,
  userDetails,
  fileName,
  selectedTemplate,
  otherAttachments,
  extraData
) => {
  try {
    const basePath = path.join(__dirname, "backups");

    // Ensure directory exists
    if (!fs.existsSync(basePath)) {
      fs.mkdirSync(basePath);
    }

    let csvFiles = [];
    for (let index = 0; index < datasets.length; index++) {
      const title = datasets[index].title;
      const dataset = datasets[index].data;

      if (!dataset || dataset.length === 0) continue; // Skip empty datasets

      let dataKeys = Object.keys(dataset[0]); // Get headers from first object
      let csvHeaderData = dataKeys.map((key) => ({ id: key, title: key.toUpperCase() }));

      // Define unique CSV file path
      const csvFilePath = path.join(basePath, `${title}_${index + 1}_${Date.now()}.csv`);
      csvFiles.push(csvFilePath);

      const csvWriter = createCsvWriter({
        path: csvFilePath,
        header: csvHeaderData,
      });

      let csvDataValues = [...dataset];

      // Append extra data if available
      if (extraData && Array.isArray(extraData)) {
        csvDataValues = [...csvDataValues, ...extraData];
      }

      console.log(`Writing CSV: ${csvFilePath}`);
      await csvWriter.writeRecords(csvDataValues);
    }

    console.log("All CSV files created successfully");

    // Email Attachments (Include CSVs + Extra Attachments)
    const attachments = [
      {
        filename: "appBarLogo.jpg",
        path: global.__basedir + "/assets/appBarLogo.jpg",
        cid: "appBarLogo@1234",
      },
      ...csvFiles.map((file) => ({ filename: path.basename(file), path: file })),
      ...otherAttachments,
    ];

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      secure: true,
      auth: {
        user: process.env.AWS_SES_ACCESS_KEY_ID,
        pass: process.env.AWS_SES_SECRET_ACCESS_KEY,
      },
    });

    const mailOptions = {
      from: "social.media@dozendiamonds.com",
      // to: [userDetails.email, "harshal.maheshram@dozendiamonds.com"],
      to: ["harshal.maheshram@dozendiamonds.com"],
      subject: emailSubject,
      attachments,
      template: selectedTemplate,
      context: userDetails,
    };

    transporter.use("compile", hbs(handlebarOptions));

    // Send Email
    transporter.sendMail(mailOptions, async (err, info) => {
      if (err) {
        console.error("Nodemailer Error:", err);
      } else {
        console.log("Email sent successfully:", info);

        // Delete CSV files after sending
        csvFiles.forEach((file) => fs.unlink(file, (err) => {
          if (err) console.error("File delete error:", err);
          else console.log("Deleted:", file);
        }));
      }
    });

  } catch (error) {
    console.error("Error in nodemailerAttachMultipleTbls:", error);
  }
};