export type EncodingId =
  | "hex"
  | "base32"
  | "base58"
  | "base64"
  | "cbor"
  | "html"
  | "url"
  | "jwt";

export type EncodingOperation = "encode" | "decode";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(value: string): Uint8Array {
  const normalized = value.replace(/\s+/g, "").replace(/^0x/i, "");
  if (!/^(?:[0-9a-f]{2})*$/i.test(normalized)) {
    throw new Error("Enter valid hexadecimal with an even number of digits.");
  }
  return Uint8Array.from(normalized.match(/.{2}/g) ?? [], (byte) => parseInt(byte, 16));
}

function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let buffer = 0;
  let result = "";
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      result += BASE32_ALPHABET[(buffer >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) result += BASE32_ALPHABET[(buffer << (5 - bits)) & 31];
  return result.padEnd(Math.ceil(result.length / 8) * 8, "=");
}

function decodeBase32(value: string): Uint8Array {
  const normalized = value.replace(/\s+/g, "").replace(/=+$/, "").toUpperCase();
  if (!/^[A-Z2-7]*$/.test(normalized)) {
    throw new Error("Enter valid Base32 text (letters A–Z and digits 2–7).");
  }
  let bits = 0;
  let buffer = 0;
  const bytes: number[] = [];
  for (const character of normalized) {
    buffer = (buffer << 5) | BASE32_ALPHABET.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      bytes.push((buffer >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  if (bits > 0 && (buffer & ((1 << bits) - 1)) !== 0) {
    throw new Error("The Base32 input has invalid trailing bits.");
  }
  return Uint8Array.from(bytes);
}

function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  let result = "";
  while (value > 0n) {
    const remainder = Number(value % 58n);
    result = BASE58_ALPHABET[remainder] + result;
    value /= 58n;
  }
  for (const byte of bytes) {
    if (byte !== 0) break;
    result = `1${result}`;
  }
  return result;
}

function decodeBase58(value: string): Uint8Array {
  const normalized = value.replace(/\s+/g, "");
  let number = 0n;
  for (const character of normalized) {
    const digit = BASE58_ALPHABET.indexOf(character);
    if (digit < 0) throw new Error("Enter valid Bitcoin Base58 text.");
    number = number * 58n + BigInt(digit);
  }
  const bytes: number[] = [];
  while (number > 0n) {
    bytes.unshift(Number(number & 255n));
    number >>= 8n;
  }
  for (const character of normalized) {
    if (character !== "1") break;
    bytes.unshift(0);
  }
  return Uint8Array.from(bytes);
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decodeBase64(value: string): Uint8Array {
  try {
    const normalized = value.replace(/\s+/g, "");
    if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(normalized)) {
      throw new Error();
    }
    return Uint8Array.from(atob(normalized), (character) => character.charCodeAt(0));
  } catch {
    throw new Error("Enter valid Base64 text.");
  }
}

function utf8ToString(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Decoded bytes are not valid UTF-8 text.");
  }
}

function encodeCborText(value: string): string {
  const bytes = new TextEncoder().encode(value);
  const length = bytes.length;
  const prefix: number[] = [];
  if (length < 24) {
    prefix.push(0x60 | length);
  } else if (length <= 0xff) {
    prefix.push(0x78, length);
  } else if (length <= 0xffff) {
    prefix.push(0x79, (length >>> 8) & 255, length & 255);
  } else {
    prefix.push(0x7a, (length >>> 24) & 255, (length >>> 16) & 255, (length >>> 8) & 255, length & 255);
  }
  return bytesToHex(Uint8Array.from([...prefix, ...bytes]));
}

function decodeCborText(value: string): string {
  const bytes = hexToBytes(value);
  if (bytes.length === 0) throw new Error("Enter a CBOR text string encoded as hexadecimal.");
  const initial = bytes[0];
  if ((initial >>> 5) !== 3) throw new Error("This decoder accepts CBOR text strings only.");
  const additional = initial & 31;
  let length: number;
  let offset = 1;
  if (additional < 24) {
    length = additional;
  } else {
    const count = additional === 24 ? 1 : additional === 25 ? 2 : additional === 26 ? 4 : additional === 27 ? 8 : 0;
    if (!count) throw new Error("Indefinite-length CBOR text strings are not supported.");
    if (bytes.length < offset + count) throw new Error("The CBOR input is incomplete.");
    length = 0;
    for (let index = 0; index < count; index++) {
      length = length * 256 + bytes[offset++];
      if (!Number.isSafeInteger(length)) throw new Error("The CBOR text string is too large.");
    }
  }
  if (bytes.length !== offset + length) throw new Error("The CBOR byte length does not match the input.");
  return utf8ToString(bytes.subarray(offset));
}

function decodeJwt(value: string): string {
  const parts = value.trim().split(".");
  if (parts.length !== 3 || parts.some((part) => !part)) {
    throw new Error("Enter a complete JWT with header, payload, and signature segments.");
  }
  const decodeSegment = (part: string) => {
    const base64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    return utf8ToString(decodeBase64(padded));
  };
  const prettyJson = (text: string) => {
    try {
      return JSON.stringify(JSON.parse(text), null, 2);
    } catch {
      return text;
    }
  };
  return [
    "HEADER",
    prettyJson(decodeSegment(parts[0])),
    "",
    "PAYLOAD",
    prettyJson(decodeSegment(parts[1])),
    "",
    "SIGNATURE",
    parts[2],
    "",
    "Note: decoding does not verify the JWT signature.",
  ].join("\n");
}

export function transformText(
  format: EncodingId,
  operation: EncodingOperation,
  value: string,
): string {
  const bytes = new TextEncoder().encode(value);
  switch (format) {
    case "hex":
      return operation === "encode" ? bytesToHex(bytes) : utf8ToString(hexToBytes(value));
    case "base32":
      return operation === "encode" ? encodeBase32(bytes) : utf8ToString(decodeBase32(value));
    case "base58":
      return operation === "encode" ? encodeBase58(bytes) : utf8ToString(decodeBase58(value));
    case "base64":
      return operation === "encode" ? encodeBase64(bytes) : utf8ToString(decodeBase64(value));
    case "cbor":
      return operation === "encode" ? encodeCborText(value) : decodeCborText(value);
    case "html":
      if (operation === "encode") {
        return value.replace(/[&<>"']/g, (character) => ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[character] ?? character);
      } else {
        const textarea = document.createElement("textarea");
        textarea.innerHTML = value;
        return textarea.value;
      }
    case "url":
      try {
        return operation === "encode" ? encodeURIComponent(value) : decodeURIComponent(value);
      } catch {
        throw new Error("The URL-encoded input contains an invalid escape sequence.");
      }
    case "jwt":
      if (operation === "encode") throw new Error("JWT encoding requires signing with a secret or key and is not supported here.");
      return decodeJwt(value);
  }
}
