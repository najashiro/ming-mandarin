// Room signals are broadcast. Only invitations and public keys go in the
// clear. In particular, do not expose chat content or WebRTC addresses to
// unrelated players. Keys are ephemeral and are never saved in a profile.
const algorithm = { name: 'ECDH', namedCurve: 'P-256' };
const encode = (data: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(data)));
const decode = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
export async function newPair() {
  const keys = await crypto.subtle.generateKey(algorithm, false, ['deriveKey']);
  const publicKey = encode(await crypto.subtle.exportKey('raw', keys.publicKey));
  return {
    publicKey,
    async connect(remote: string, token: string) {
      if (remote.length !== 88) throw new Error('Invalid invitation');
      const other = await crypto.subtle.importKey('raw', decode(remote), algorithm, false, []);
      const key = await crypto.subtle.deriveKey(
        { name: algorithm.name, public: other },
        keys.privateKey,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      );
      const additionalData = new TextEncoder().encode(token);
      return {
        async seal(value: unknown) {
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const message = new TextEncoder().encode(JSON.stringify(value));
          const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData }, key, message);
          return encode(iv.buffer) + encode(cipher);
        },
        async read(data: string): Promise<unknown> {
          if (data.length < 40 || data.length > 48_000) throw new Error('Bad message');
          const iv = decode(data.slice(0, 16));
          const plain = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv, additionalData },
            key,
            decode(data.slice(16)),
          );
          return JSON.parse(new TextDecoder().decode(plain));
        },
      };
    },
  };
}
export type Pair = Awaited<ReturnType<typeof newPair>>;
export type PrivateChannel = Awaited<ReturnType<Pair['connect']>>;
