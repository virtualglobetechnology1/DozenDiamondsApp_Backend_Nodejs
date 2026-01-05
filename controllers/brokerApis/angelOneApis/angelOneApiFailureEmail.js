const nodemailer = require("nodemailer");
const sendAngelAutoLoginFailedEmail = async(failedObj = {}) => {
  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false, // true for 465
      auth: {
        user: process.env.EMAIL_USER, // your email
        pass: process.env.EMAIL_PASS, // your app password
      },
    });

    const htmlBody = `
      <h3>🚨 Angel One Auto Login Failed</h3>
      <p>The auto-login process for Angel One has failed.</p>
      <p><b>Details:</b></p>
      <pre style="background:#f4f4f4;padding:10px;border-radius:6px;">
${JSON.stringify(failedObj, null, 2)}
      </pre>
    `;

    const info = await transporter.sendMail({
      from: "contact@dozendiamonds.com",
      to: ["saif.rahman@dozendiamonds.com", "adrian.dacunha@dozendiamonds.com"],
      subject: "Angel One Auto-Login Failed",
      html: htmlBody,
    });

    console.log("Failure email sent:", info.messageId);
  } catch (err) {
    console.error("Error sending failure email:", err);
  }
}
const sendOrderCreationFailedEmail = async (failedObj = {}) => {
  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 587,
      secure: false, // true for 465
      auth: {
        user: process.env.EMAIL_USER, // your email
        pass: process.env.EMAIL_PASS, // your app password
      },
    });

    const htmlBody = `
      <h3>🚨 Real trading order creation Failed</h3>
      <p>The order creation process for real-trading has failed.</p>
      <p><b>Details:</b></p>
      <pre style="background:#f4f4f4;padding:10px;border-radius:6px;">
${JSON.stringify(failedObj, null, 2)}
      </pre>
    `;

    const info = await transporter.sendMail({
      from: "contact@dozendiamonds.com",
      to: ["prateek.aggarwal@dozendiamonds.com", "saif.rahman@dozendiamonds.com", "harshal.maheshram@dozendiamonds.com", "adrian.dacunha@dozendiamonds.com"],
      subject: "Real trading order creation failed",
      html: htmlBody,
    });

    console.log("Failure email sent:", info.messageId);
  } catch (err) {
    console.error("Error sending failure email:", err);
  }
}
module.exports = { sendAngelAutoLoginFailedEmail, sendOrderCreationFailedEmail };