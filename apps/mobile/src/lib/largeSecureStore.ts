import AsyncStorage from "@react-native-async-storage/async-storage";
import * as aesjs from "aes-js";
import * as SecureStore from "expo-secure-store";
import "react-native-get-random-values";

type EncryptedValue = {
  version: 1;
  counter: string;
  ciphertext: string;
};

const KEY_PREFIX = "talentsouq.auth-key.";

// SecureStore keys may only contain alphanumerics and ".", "-", "_". Supabase
// hands the storage adapter keys that can include other characters (e.g. a ":"
// in lock keys), which throw "Invalid key provided to SecureStore". Map any key
// to the allowed charset — deterministically, so reads and writes agree. Only
// SecureStore is constrained; AsyncStorage keeps the raw key.
function secureStoreKey(key: string) {
  return key.replace(/[^A-Za-z0-9._-]/g, "_");
}

function encryptionKeyName(key: string) {
  return `${KEY_PREFIX}${secureStoreKey(key)}`;
}

function randomBytes(length: number) {
  return globalThis.crypto.getRandomValues(new Uint8Array(length));
}

/**
 * Stores only a 256-bit encryption key in SecureStore and keeps the encrypted
 * session in AsyncStorage, avoiding SecureStore's per-value size limit.
 *
 * Existing sessions written directly to SecureStore are migrated on first
 * read so this can ship without signing users out.
 */
export class LargeSecureStore {
  private async getOrCreateEncryptionKey(key: string) {
    const secureKey = encryptionKeyName(key);
    const existing = await SecureStore.getItemAsync(secureKey);
    if (existing) return aesjs.utils.hex.toBytes(existing);

    const created = randomBytes(32);
    await SecureStore.setItemAsync(secureKey, aesjs.utils.hex.fromBytes(created));
    return created;
  }

  async getItem(key: string): Promise<string | null> {
    const encrypted = await AsyncStorage.getItem(key);
    if (!encrypted) {
      const legacyValue = await SecureStore.getItemAsync(secureStoreKey(key));
      if (!legacyValue) return null;
      await this.setItem(key, legacyValue);
      await SecureStore.deleteItemAsync(secureStoreKey(key));
      return legacyValue;
    }

    try {
      const payload = JSON.parse(encrypted) as EncryptedValue;
      if (payload.version !== 1 || !payload.counter || !payload.ciphertext) throw new Error("Invalid encrypted auth value");

      const keyHex = await SecureStore.getItemAsync(encryptionKeyName(key));
      if (!keyHex) throw new Error("Missing auth encryption key");

      const cipher = new aesjs.ModeOfOperation.ctr(
        aesjs.utils.hex.toBytes(keyHex),
        new aesjs.Counter(aesjs.utils.hex.toBytes(payload.counter)),
      );
      return aesjs.utils.utf8.fromBytes(
        cipher.decrypt(aesjs.utils.hex.toBytes(payload.ciphertext)),
      );
    } catch {
      await this.removeItem(key);
      return null;
    }
  }

  async setItem(key: string, value: string): Promise<void> {
    const encryptionKey = await this.getOrCreateEncryptionKey(key);
    const counter = randomBytes(16);
    const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(counter));
    const ciphertext = cipher.encrypt(aesjs.utils.utf8.toBytes(value));
    const payload: EncryptedValue = {
      version: 1,
      counter: aesjs.utils.hex.fromBytes(counter),
      ciphertext: aesjs.utils.hex.fromBytes(ciphertext),
    };
    await AsyncStorage.setItem(key, JSON.stringify(payload));
  }

  async removeItem(key: string): Promise<void> {
    await Promise.all([
      AsyncStorage.removeItem(key),
      SecureStore.deleteItemAsync(secureStoreKey(key)),
      SecureStore.deleteItemAsync(encryptionKeyName(key)),
    ]);
  }
}

