import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createCipheriv, randomBytes, randomInt } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const SOURCE = "native/ios-system-aes";

test("the iOS MMKVCore podspec tracks the version react-native-mmkv requires", () => {
  const required = /s\.dependency 'MMKVCore', '([^']+)'/u.exec(readFileSync("node_modules/react-native-mmkv/NitroMmkv.podspec", "utf8"))?.[1];
  const provided = /s\.version = '([^']+)'/u.exec(readFileSync(`${SOURCE}/MMKVCore.podspec`, "utf8"))?.[1];
  assert.ok(required);
  assert.equal(provided, required);
});

test("the system AES replacement produces standard AES-CFB128 for any split of the data", { skip: process.platform !== "darwin" }, (context) => {
  // The replacement includes "../../MMKVPredef.h", so mirror the depth it has inside MMKVCore.
  const root = mkdtempSync(join(tmpdir(), "patternly-ios-aes-"));
  context.after(() => { rmSync(root, { recursive: true, force: true }); });
  mkdirSync(join(root, "Core/aes"), { recursive: true });
  writeFileSync(join(root, "Core/MMKVPredef.h"), "");
  cpSync(`${SOURCE}/replacement`, join(root, "Core/aes/replacement"), { recursive: true });
  cpSync(`${SOURCE}/test`, join(root, "Core/aes/test"), { recursive: true });
  const binary = join(root, "cfb");
  const compiled = spawnSync("xcrun", ["--sdk", "macosx", "clang++", "-std=c++20", "-O1", "-fsanitize=address,undefined", "-Wall", "-Wextra", "-Werror",
    join(root, "Core/aes/test/cfbCli.cpp"), join(root, "Core/aes/replacement/openssl_cfb128.cpp"), "-o", binary], { encoding: "utf8" });
  assert.equal(compiled.status, 0, compiled.stderr);

  const lines: string[] = [];
  const expected: string[] = [];
  for (let index = 0; index < 300; index++) {
    const key = randomBytes(index % 3 === 0 ? 16 : 32);
    const iv = randomBytes(16);
    const plain = randomBytes(index % 20 === 0 ? randomInt(4_000, 13_000) : randomInt(1, 200));
    const cipher = createCipheriv(key.length === 16 ? "aes-128-cfb" : "aes-256-cfb", key, iv);
    const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
    const chunks: number[] = [];
    for (let left = plain.length; left > 0; left -= chunks.at(-1)!) chunks.push(randomInt(1, left + 1));
    for (const [operation, input, output] of [["e", plain, encrypted], ["d", encrypted, plain]] as const) {
      lines.push(`${operation} ${index % 2} ${key.toString("hex")} ${iv.toString("hex")} ${input.toString("hex")} ${chunks.join(",")}`);
      expected.push(output.toString("hex"));
    }
  }
  const run = spawnSync(binary, { input: `${lines.join("\n")}\n`, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.stdout.trim().split("\n"), expected);
});
