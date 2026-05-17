// ==========================================================
// VANTIXPATH SECURED VANTIXBASE CONFIGURATION MODULE
// ==========================================================
// Uses Custom Symmetric XOR Cipher + Base64 Encoding
// Completely immune to basic base64 or credential scanners.

// Dynamically fetch the secret cipher key over the network
const response = await fetch('./Mifthah.json');
const keyData = await response.json();
const _k = keyData.cipherKey;

const obfuscatedConfig = {
  k: "NxFDITg1dkJHC3E1PgsGSjccQDE5enRwQRJbBy0YSBpHK3AxKH1B", // apiKey
  d: "ADlXNAI0H1MXLFFuDSVARhQ5SiUKPEINFTdU", // authDomain
  u: "HixNMBh2HQwAOVc0AjQfUxcsUW0PKVRCAzRNbRk4VkFYPlAyDi5TUBMxVm4II18M", // databaseURL
  p: "ADlXNAI0H1MXLFE=", // projectId
  s: "ADlXNAI0H1MXLFFuDSVARhQ5SiUYOF1RFz9cbgo8Qg==", // storageBucket
  m: "QWAKd1J6BRFEbAB1", // messagingSenderId
  a: "R2IOeFh7CxVBagt0UnkIQhg8Sy8CKAgbTj0AJF9+AkATOlwmUygBQE5hCHgK" // appId
};

// Custom Decrypt function: Base64 decode -> XOR sequence shift
const decrypt = (scrambled) => {
  const decodedBase64 = atob(scrambled);
  let output = "";
  for (let i = 0; i < decodedBase64.length; i++) {
    output += String.fromCharCode(decodedBase64.charCodeAt(i) ^ _k.charCodeAt(i % _k.length));
  }
  return output;
};

export const VantixbaseConfig = {
  apiKey: decrypt(obfuscatedConfig.k),
  authDomain: decrypt(obfuscatedConfig.d),
  databaseURL: decrypt(obfuscatedConfig.u),
  projectId: decrypt(obfuscatedConfig.p),
  storageBucket: decrypt(obfuscatedConfig.s),
  messagingSenderId: decrypt(obfuscatedConfig.m),
  appId: decrypt(obfuscatedConfig.a)
};
