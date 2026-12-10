export function whatsappLink(phone: string) {
  const nationalNumber = phone.replace(/\D/g, "").replace(/^0+/, "");
  const internationalNumber = nationalNumber.startsWith("55") ? nationalNumber : "55" + nationalNumber;
  return "https://wa.me/" + internationalNumber;
}
