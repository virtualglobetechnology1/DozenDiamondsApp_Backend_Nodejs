
const toWhatsAppJid = (mobile) => {
  if (!mobile) return null;

  const cleaned = mobile.toString().replace(/\D/g, "");

  return `${cleaned}@s.whatsapp.net`;
};

module.exports = { toWhatsAppJid };
