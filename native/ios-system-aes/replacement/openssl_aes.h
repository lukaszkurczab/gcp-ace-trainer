// Patternly: CommonCrypto-backed replacement, see openssl_cfb128.cpp.
#ifndef HEADER_AES_H
#define HEADER_AES_H
#ifdef __cplusplus

#include <CommonCrypto/CommonCryptor.h>
#include <cstdint>
#include <cstdlib>
#include <stddef.h>
#include "../../MMKVPredef.h"

#ifndef MMKV_DISABLE_CRYPT

namespace openssl {

#define AES_BLOCK_SIZE 16

struct AES_KEY {
    CCCryptorRef cryptor = nullptr;
    AES_KEY() = default;
    AES_KEY(const AES_KEY &) = delete;
    AES_KEY &operator=(const AES_KEY &) = delete;
    ~AES_KEY() { if (cryptor) CCCryptorRelease(cryptor); }
};

int AES_set_encrypt_key(const uint8_t *userKey, const int bits, AES_KEY *key);
int AES_set_decrypt_key(const uint8_t *userKey, const int bits, AES_KEY *key);
void AES_encrypt(const uint8_t *in, uint8_t *out, const AES_KEY *key);
void AES_decrypt(const uint8_t *in, uint8_t *out, const AES_KEY *key);
void AES_cfb128_encrypt(const uint8_t *in, uint8_t *out, size_t length, const AES_KEY *key, uint8_t *ivec, uint32_t *num);
void AES_cfb128_decrypt(const uint8_t *in, uint8_t *out, size_t length, const AES_KEY *key, uint8_t *ivec, uint32_t *num);

} // namespace openssl

#endif // MMKV_DISABLE_CRYPT
#endif // __cplusplus
#endif // HEADER_AES_H
