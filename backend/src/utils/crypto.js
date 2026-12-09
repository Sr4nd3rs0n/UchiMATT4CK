// Utilidades de cifrado simetrico con AES-256-GCM
// Se usa para cifrar datos sensibles en la base de datos:
//   - Secretos TOTP de los usuarios
//   - Tokens OAuth de Google
//
// VULN-08: V2 usa scrypt para derivar la clave (con salt por operacion)
// V1 (SHA-256) se mantiene para descifrar datos existentes
const crypto = require('crypto');
const config = require('../config');

const IV_LENGTH = 12;
const TAG_LENGTH = 16;
const SALT_LENGTH = 32;
const ALGORITHM = 'aes-256-gcm';
const V2_PREFIX = 'v2:';

// V1: derivacion legacy con SHA-256 (sin salt, sin iteraciones)
function deriveKeyV1() {
  return crypto
    .createHash('sha256')
    .update(config.encryption.masterKey)
    .digest();
}

// V2: derivacion segura con scrypt (salt unico por operacion)
function deriveKeyV2(salt) {
  return crypto.scryptSync(config.encryption.masterKey, salt, 32, {
    N: 16384, r: 8, p: 1
  });
}

// Cifrar siempre usa V2
function encrypt(plainText) {
  if (!plainText) return null;

  const salt = crypto.randomBytes(SALT_LENGTH);
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = deriveKeyV2(salt);

  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH
  });

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag();

  // Formato V2: v2:salt:iv:tag:ciphertext
  return `${V2_PREFIX}${salt.toString('hex')}:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted}`;
}

// Descifrar detecta V1 o V2 por el prefijo
function decrypt(encryptedText) {
  if (!encryptedText) return null;

  if (encryptedText.startsWith(V2_PREFIX)) {
    return decryptV2(encryptedText.slice(V2_PREFIX.length));
  }
  return decryptV1(encryptedText);
}

function decryptV1(encryptedText) {
  const parts = encryptedText.split(':');
  if (parts.length !== 3) {
    throw new Error('Formato de texto cifrado V1 invalido');
  }

  const [ivHex, tagHex, ciphertext] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const key = deriveKeyV1();

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH
  });
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

function decryptV2(encryptedText) {
  const parts = encryptedText.split(':');
  if (parts.length !== 4) {
    throw new Error('Formato de texto cifrado V2 invalido');
  }

  const [saltHex, ivHex, tagHex, ciphertext] = parts;
  const salt = Buffer.from(saltHex, 'hex');
  const iv = Buffer.from(ivHex, 'hex');
  const tag = Buffer.from(tagHex, 'hex');
  const key = deriveKeyV2(salt);

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: TAG_LENGTH
  });
  decipher.setAuthTag(tag);

  let decrypted = decipher.update(ciphertext, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

// Re-cifrar un valor de V1 a V2
function reencrypt(encryptedText) {
  if (!encryptedText) return null;
  if (encryptedText.startsWith(V2_PREFIX)) return encryptedText;
  const plain = decryptV1(encryptedText);
  return encrypt(plain);
}

module.exports = { encrypt, decrypt, reencrypt };
