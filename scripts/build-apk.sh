#!/usr/bin/env bash
# Reproducible Android SDK CLI build (Linux/macOS). Gradle wrapper is preferred for Android Studio.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ANDROID_HOME:?Set ANDROID_HOME to Android SDK root}"
: "${ECJ_JAR:?Set ECJ_JAR to the Eclipse compiler 3.40.0 jar}"
: "${ZHIXI_KEYSTORE:?Set ZHIXI_KEYSTORE to the private PKCS12 release signing key}"
: "${ZHIXI_STOREPASS:?Set ZHIXI_STOREPASS to release password}"
BT="$ANDROID_HOME/build-tools/35.0.0"
ANDROID="$ANDROID_HOME/platforms/android-35/android.jar"
mkdir -p build/classes build/dex
rm -rf build/classes build/dex
mkdir -p build/classes build/dex
python3 - "$ANDROID" <<'PY'
import sys,zipfile
with zipfile.ZipFile(sys.argv[1]) as i,zipfile.ZipFile('build/android-compile-stubs.jar','w',zipfile.ZIP_DEFLATED) as o:
 for n in i.namelist():
  if n.endswith('.class') and not n.startswith(('java/','javax/','org/w3c/','org/xml/','org/ietf/','sun/','jdk/','module-info')):o.writestr(n,i.read(n))
PY
java -jar "$ECJ_JAR" -17 -proc:none -encoding UTF-8 -classpath build/android-compile-stubs.jar -d build/classes $(find app/src/main/java -name '*.java')
"$BT/d8" --min-api 26 --lib "$ANDROID" --output build/dex $(find build/classes -name '*.class')
"$BT/aapt2" compile --dir app/src/main/res -o build/res.zip
# Add package only to the CLI manifest; AGP supplies namespace from build.gradle.
sed 's/<manifest /<manifest package="com.houwenn.knowledgematrix" /' app/src/main/AndroidManifest.xml > build/AndroidManifest.xml
"$BT/aapt2" link -o build/unsigned.apk -I "$ANDROID" --manifest build/AndroidManifest.xml -A app/src/main/assets build/res.zip
python3 - <<'PY'
import zipfile
with zipfile.ZipFile('build/unsigned.apk','a',zipfile.ZIP_DEFLATED) as z:z.write('build/dex/classes.dex','classes.dex')
PY
"$BT/zipalign" -f 4 build/unsigned.apk build/aligned.apk
"$BT/apksigner" sign --ks "$ZHIXI_KEYSTORE" --ks-type PKCS12 --ks-key-alias zhixi-release --ks-pass env:ZHIXI_STOREPASS --key-pass env:ZHIXI_STOREPASS --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true --v4-signing-enabled false --out build/zhixi-release.apk build/aligned.apk
"$BT/apksigner" verify --verbose --print-certs build/zhixi-release.apk
"$BT/zipalign" -c 4 build/zhixi-release.apk
