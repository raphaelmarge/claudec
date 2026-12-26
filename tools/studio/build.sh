#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .work
for program in superres compose; do
  g++ -O3 -std=c++17 $(pkg-config --cflags opencv4) "$program.cpp" -o ".work/$program" $(pkg-config --libs opencv4)
done
model() {
  if ! [ -f ".work/$2" ]; then
    curl -fsSL --retry 2 "https://raw.githubusercontent.com/Saafke/FSRCNN_Tensorflow/master/models/$1.pb" -o ".work/$2.new"
    echo "$3  .work/$2.new" | sha256sum -c -
    mv ".work/$2.new" ".work/$2"
  fi
  echo "$3  .work/$2" | sha256sum -c -
}
model FSRCNN_x2 fsrcnn.pb 366b33f0084c7b3f2bf6724f0a2c77bca94fcec9d7b6d72389d330073b380d5c
model FSRCNN-small_x2 small.pb 429e4793d049c1ae16ddbbc322fd11c3c08831c0c20137390b4d098976a2b0d9
model FSRCNN_x4 fsrcnn4.pb 5c68d18db561aed8ead4ffedf1b897ea615baaf60ebf6c35f8e641f8fa4a21bf
