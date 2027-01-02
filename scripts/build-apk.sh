#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SDK="${ANDROID_HOME:-/opt/android-sdk}"
BT="$(ls -d "$SDK/build-tools/"* | sort -V | tail -n 1)"
PLAT="$(ls -d "$SDK/platforms/android-"* | sort -V | tail -n 1)"
ANDROID_JAR="$PLAT/android.jar"

echo "Using build-tools: $BT"
echo "Using platform:    $PLAT"

cd "$ROOT"
echo "1) Building web bundle..."
npm run build

echo "2) Staging assets..."
rm -rf android/assets/www android/build dist-apk
mkdir -p android/assets/www android/build/gen android/build/classes android/build/dex dist-apk
cp -r dist/* android/assets/www/
# Remove service worker from offline WebView APK (virtual host already serves local assets directly)
rm -f android/assets/www/sw.js

echo "3) Compiling Android resources..."
"$BT/aapt2" compile --dir android/res -o android/build/res.zip
"$BT/aapt2" link \
  -o android/build/base.apk \
  -I "$ANDROID_JAR" \
  --manifest android/AndroidManifest.xml \
  --java android/build/gen \
  -A android/assets \
  android/build/res.zip \
  --auto-add-overlay

echo "4) Compiling Java sources..."
javac --release 11 -classpath "$ANDROID_JAR" -d android/build/classes \
  android/build/gen/com/youmingsanguo/game/R.java \
  android/src/com/youmingsanguo/game/MainActivity.java

echo "5) Dexing with d8..."
"$BT/d8" --lib "$ANDROID_JAR" --output android/build/dex \
  $(find android/build/classes -name "*.class")

echo "6) Packaging classes.dex & zipalign..."
cp android/build/base.apk android/build/unsigned.apk
(cd android/build/dex && zip -u "$ROOT/android/build/unsigned.apk" classes.dex)
"$BT/zipalign" -f -p 4 android/build/unsigned.apk android/build/aligned.apk

KS="android/youming-debug.keystore"
if [ ! -f "$KS" ]; then
  echo "7) Generating signing keystore..."
  keytool -genkeypair -v \
    -keystore "$KS" \
    -storepass youming123 \
    -alias youming \
    -keypass youming123 \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=YoumingSanguo, O=OfflineGame, C=CN"
fi

echo "8) Signing APK..."
OUT="dist-apk/citadel-watch-3d-v6.apk"
"$BT/apksigner" sign \
  --ks "$KS" \
  --ks-pass pass:youming123 \
  --key-pass pass:youming123 \
  --out "$OUT" \
  android/build/aligned.apk

echo "9) Verifying APK..."
"$BT/apksigner" verify --verbose "$OUT" | head -n 12
"$BT/aapt2" dump badging "$OUT" | grep -E "package:|sdkVersion:|application-label:|launchable-activity:|supports-screens:" | head -n 10
ls -lh "$OUT"
