# MMKVCore 2.4.0 with AES from CommonCrypto (part of iOS) in place of the bundled OpenSSL code.
# Everything else is the upstream podspec. The version must equal the one NitroMmkv.podspec requires;
# after a react-native-mmkv upgrade `pod install` fails here until this file is reviewed.
require 'digest'

replacement = %w[openssl_aes.h openssl_cfb128.cpp].to_h { |name| [name, File.binread(File.join(__dir__, 'replacement', name))] }
upstream_sha256 = {
  'openssl_aes.h' => '8eeb1d2106ec1aeca35a492533e7cb702dfd74f92f846dbf15085b252db20af4',
  'openssl_cfb128.cpp' => 'b5dd00b7ecf1b491a41388fe605b83a984a34b59e632f5f200583a6a6c47510d',
}

Pod::Spec.new do |s|
  s.name = 'MMKVCore'
  s.version = '2.4.0'
  s.summary = 'MMKVCore for MMKV, with iOS system AES.'
  s.homepage = 'https://github.com/Tencent/MMKV'
  s.license = { :type => 'BSD 3-Clause', :file => 'LICENSE.TXT' }
  s.authors = { 'guoling' => 'guoling@tencent.com' }
  s.platforms = { :ios => '13.0' }
  s.source = { :git => 'https://github.com/Tencent/MMKV.git', :tag => 'v2.4.0' }
  # `pack('m0')` is base64: the replacement travels inside the spec, so CocoaPods reinstalls the pod when it changes.
  s.prepare_command = <<~CMD
    set -eu
    cd Core/aes/openssl
    #{upstream_sha256.map { |name, sha| "echo '#{sha}  #{name}' | shasum -a 256 -c -" }.join("\n")}
    #{replacement.map { |name, bytes| "echo '#{[bytes].pack('m0')}' | base64 -D > #{name}" }.join("\n")}
    rm openssl_aes_core.cpp openssl_aesv8-armx.S openssl_aes_locl.h
  CMD
  s.source_files = 'Core', 'Core/*.{h,cpp,hpp}', 'Core/aes/*', 'Core/aes/openssl/*', 'Core/crc32/*.h'
  s.public_header_files = %w[
    Core/MMBuffer.h Core/MMKV.h Core/MMKVHandler.h Core/MMKVLog.h Core/MMKVPredef.h Core/MiniPBCoder.h
    Core/PBUtility.h Core/ScopedLock.hpp Core/ThreadLock.h
    Core/aes/openssl/openssl_md5.h Core/aes/openssl/openssl_opensslconf.h
  ]
  s.compiler_flags = '-x objective-c++'
  s.requires_arc = %w[
    Core/MemoryFile.cpp Core/ThreadLock.cpp Core/InterProcessLock.cpp Core/MMKVLog.cpp Core/PBUtility.cpp
    Core/MemoryFile_OSX.cpp aes/openssl/openssl_cfb128.cpp aes/openssl/openssl_md5_one.cpp
    aes/openssl/openssl_md5_dgst.cpp aes/AESCrypt.cpp
  ]
  s.frameworks = 'CoreFoundation'
  s.ios.frameworks = 'UIKit'
  s.libraries = 'z', 'c++'
  s.pod_target_xcconfig = {
    'CLANG_CXX_LANGUAGE_STANDARD' => 'gnu++20',
    'CLANG_CXX_LIBRARY' => 'libc++',
    'CLANG_WARN_OBJC_IMPLICIT_RETAIN_SELF' => 'NO',
    'DEFINES_MODULE' => 'YES',
  }
end
