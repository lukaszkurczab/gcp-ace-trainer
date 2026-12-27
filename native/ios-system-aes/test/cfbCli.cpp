// Reads "<e|d> <in-place 0|1> <keyHex> <ivHex> <dataHex> <chunk,chunk,...>" lines and prints the result as hex.
#include "../replacement/openssl_aes.h"
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

using Bytes = std::vector<uint8_t>;
static Bytes unhex(const std::string &s) {
    Bytes out;
    for (size_t i = 0; i + 1 < s.size(); i += 2) out.push_back((uint8_t) std::stoi(s.substr(i, 2), nullptr, 16));
    return out;
}

int main() {
    std::string line;
    while (std::getline(std::cin, line)) {
        std::istringstream fields(line);
        std::string op, keyHex, ivHex, dataHex, chunks, chunk;
        bool inPlace;
        fields >> op >> inPlace >> keyHex >> ivHex >> dataHex >> chunks;
        Bytes key = unhex(keyHex), iv = unhex(ivHex), in = unhex(dataHex), out(in.size());
        if (inPlace) out = in;
        openssl::AES_KEY aes;
        if (openssl::AES_set_encrypt_key(key.data(), (int) key.size() * 8, &aes) != 0) return 1;
        uint32_t num = 0;
        size_t at = 0;
        std::istringstream sizes(chunks);
        while (std::getline(sizes, chunk, ',')) {
            size_t size = std::stoul(chunk);
            const uint8_t *from = (inPlace ? out.data() : in.data()) + at;
            (op == "e" ? openssl::AES_cfb128_encrypt : openssl::AES_cfb128_decrypt)(from, out.data() + at, size, &aes, iv.data(), &num);
            at += size;
        }
        for (uint8_t byte : out) printf("%02x", byte);
        printf("\n");
    }
}
