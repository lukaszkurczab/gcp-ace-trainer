#!/bin/zsh
# XCUITest driver for the physical iPhone (Maestro 2.10 cannot drive physical iOS devices).
# Drives the already installed app (com.lkurczab.patternly) by bundle id; no host app, no source changes.
# Usage: DEV_TEAM_ID=<free team id> ./run.sh <name> [-only-testing:DeviceUITests/Scenarios/test01_...]
# Regenerates DeviceUITests.xcodeproj (ruby xcodeproj gem), takes /private/tmp/patternly-lock-device, runs on the device
# (DEVICE env overrides the UDID) and exports screenshots + UI trees to results/<name>/ (git-ignored).
set -u
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
cd "$(dirname "$0")"
name=$1; shift
: ${DEV_TEAM_ID:=$(grep -o "DEVELOPMENT_TEAM = [A-Z0-9]*" ../../../ios/Patternly.xcodeproj/project.pbxproj 2>/dev/null | head -1 | awk "{print \$3}")}
DEV_TEAM_ID=$DEV_TEAM_ID ruby generate.rb
DEVICE=${DEVICE:-0637DB41-756C-5B7E-B4D4-6435E9DE8380}
rm -rf results/$name.xcresult results/$name
mkdir /private/tmp/patternly-lock-device || { echo "device lock busy"; exit 3; }
trap 'rmdir /private/tmp/patternly-lock-device' EXIT
xcodebuild test -project DeviceUITests.xcodeproj -scheme DeviceUITests -destination "id=$DEVICE" -resultBundlePath results/$name.xcresult -derivedDataPath ${DD:-results/dd} "$@" 2>&1 | grep -E "error:|Test Case|TEST (SUCCEEDED|FAILED)|XCTAssert" | cut -c1-300
xcrun xcresulttool export attachments --path results/$name.xcresult --output-path results/$name >/dev/null 2>&1
python3 - "$name" <<'PY'
import json,sys,os
d="results/"+sys.argv[1]
m=json.load(open(d+"/manifest.json"))
for t in m:
    for a in t["attachments"]:
        n=a["suggestedHumanReadableName"].split("_0_")[0]
        ext=os.path.splitext(a["exportedFileName"])[1]
        os.rename(d+"/"+a["exportedFileName"], d+"/"+n+ext)
print(sorted(os.listdir(d)))
PY
