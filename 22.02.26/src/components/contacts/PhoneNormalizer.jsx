// Phone normalization utility

export function normalizePhone(phone) {
  if (!phone) return "";
  // Remove spaces, dashes, dots, parentheses
  let cleaned = phone.replace(/[\s\-\.\(\)]/g, "");
  
  // Handle international prefix +972
  if (cleaned.startsWith("+972")) {
    cleaned = "0" + cleaned.slice(4);
  }
  if (cleaned.startsWith("972")) {
    cleaned = "0" + cleaned.slice(3);
  }
  
  // Add leading 0 for Israeli numbers that start with 5x
  if (/^[5][0-9]{8}$/.test(cleaned)) {
    cleaned = "0" + cleaned;
  }
  
  return cleaned;
}

export function normalizeContactPhones(contact) {
  return {
    ...contact,
    phone1: normalizePhone(contact.phone1),
    phone2: normalizePhone(contact.phone2),
    phone3: normalizePhone(contact.phone3),
  };
}

export function getAllPhones(contact) {
  const phones = [];
  if (contact.phone1) phones.push(normalizePhone(contact.phone1));
  if (contact.phone2) phones.push(normalizePhone(contact.phone2));
  if (contact.phone3) phones.push(normalizePhone(contact.phone3));
  return phones;
}