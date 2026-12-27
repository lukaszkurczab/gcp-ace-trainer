// Patternly: on iOS AES comes from CommonCrypto (part of the OS), not from bundled OpenSSL code.
// The byte format stays AES-CFB128, so files written by the original implementation stay readable.
#include "openssl_aes.h"
#include "../../MMKVPredef.h"
#include <cstring>

#ifndef MMKV_DISABLE_CRYPT

namespace openssl {

static int createBlockCryptor(CCOperation op, const uint8_t *userKey, int bits, AES_KEY *key) {
    if (!userKey || !key) return -1;
    if (key->cryptor) CCCryptorRelease(key->cryptor);
    key->cryptor = nullptr;
    return CCCryptorCreateWithMode(op, kCCModeECB, kCCAlgorithmAES, ccNoPadding, nullptr, userKey, (size_t) bits / 8,
                                   nullptr, 0, 0, 0, &key->cryptor);
}

int AES_set_encrypt_key(const uint8_t *userKey, const int bits, AES_KEY *key) {
    return createBlockCryptor(kCCEncrypt, userKey, bits, key);
}

int AES_set_decrypt_key(const uint8_t *userKey, const int bits, AES_KEY *key) {
    return createBlockCryptor(kCCDecrypt, userKey, bits, key);
}

// The callers have no error path; carrying on after a failure would corrupt learning data, so stop.
static void updateBlocks(const uint8_t *in, uint8_t *out, size_t length, const AES_KEY *key) {
    size_t moved = 0;
    if (CCCryptorUpdate(key->cryptor, in, length, out, length, &moved) != kCCSuccess || moved != length) abort();
}

void AES_encrypt(const uint8_t *in, uint8_t *out, const AES_KEY *key) { updateBlocks(in, out, AES_BLOCK_SIZE, key); }
void AES_decrypt(const uint8_t *in, uint8_t *out, const AES_KEY *key) { updateBlocks(in, out, AES_BLOCK_SIZE, key); }

void AES_cfb128_encrypt(const uint8_t *in, uint8_t *out, size_t len, const AES_KEY *key, uint8_t ivec[16], uint32_t *num) {
    auto n = *num;
    while (len) {
        if (n == 0) AES_encrypt(ivec, ivec, key);
        for (; n < AES_BLOCK_SIZE && len; ++n, --len) *(out++) = ivec[n] ^= *(in++);
        n %= AES_BLOCK_SIZE;
    }
    *num = n;
}

// The keystream depends only on ciphertext, so whole blocks go to the OS in batches. Safe for in == out.
void AES_cfb128_decrypt(const uint8_t *in, uint8_t *out, size_t len, const AES_KEY *key, uint8_t ivec[16], uint32_t *num) {
    auto n = *num;
    for (; n && len; --len, n = (n + 1) % AES_BLOCK_SIZE) {
        uint8_t c = *(in++);
        *(out++) = ivec[n] ^ c;
        ivec[n] = c;
    }
    uint8_t stream[4096];
    while (len >= AES_BLOCK_SIZE) {
        size_t size = len < sizeof(stream) ? len - len % AES_BLOCK_SIZE : sizeof(stream);
        memcpy(stream, ivec, AES_BLOCK_SIZE);
        memcpy(stream + AES_BLOCK_SIZE, in, size - AES_BLOCK_SIZE);
        memcpy(ivec, in + size - AES_BLOCK_SIZE, AES_BLOCK_SIZE);
        updateBlocks(stream, stream, size, key);
        for (size_t i = 0; i < size; ++i) out[i] = in[i] ^ stream[i];
        in += size, out += size, len -= size;
    }
    if (len) {
        AES_encrypt(ivec, ivec, key);
        for (; len; --len, ++n) {
            uint8_t c = *(in++);
            *(out++) = ivec[n] ^ c;
            ivec[n] = c;
        }
    }
    *num = n;
}

} // namespace openssl

#endif // MMKV_DISABLE_CRYPT
