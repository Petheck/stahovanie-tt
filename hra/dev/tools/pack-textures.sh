#!/usr/bin/env bash
# Basis Universal 1.15 (npm basisu@1.16.3). Three.js compressed textures have flipY=false.
set -eu
cd "$(dirname "$0")/../../tex"
for name in cracked_concrete cracked_concrete_02 rough_plaster_broken damaged_plaster; do
  "${BASISU:-basisu}" -ktx2 -q 240 -comp_level 2 -mipmap -y_flip -no_multithreading -file "$name.jpg" -output_file "$name.ktx2"
done
