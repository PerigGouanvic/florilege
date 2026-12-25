#!/usr/bin/env bash
# La réserve de DOI (ReserveEtat.java), sans téléphone ni Android. Usage : bash outils/tests/essai_reserve.sh
set -euo pipefail
ici="$(cd "$(dirname "$0")" && pwd)"; d="$(mktemp -d)"; trap 'rm -rf "$d"' EXIT
curl -sSfL -o "$d/json.jar" https://repo1.maven.org/maven2/org/json/json/20240303/json-20240303.jar
javac -encoding UTF-8 -cp "$d/json.jar" -d "$d" "$ici/../../android/app/src/main/java/org/florilege/ReserveEtat.java" "$ici/java/EssaiReserve.java"
java -Dstdout.encoding=UTF-8 -cp "$d:$d/json.jar" org.florilege.EssaiReserve
