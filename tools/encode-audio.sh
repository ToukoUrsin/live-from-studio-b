#!/usr/bin/env bash
# Re-encode the spoken lines to mono 64 kbps MP3 (they are radio voices; every browser decodes MP3).
# Run through drun: drun --setup "sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg" -- bash tools/encode-audio.sh
set -euo pipefail
cd public/audio/lines
ffprobe -v error -show_entries stream=channels,sample_rate,bit_rate -of csv=p=0 K001.mp3 || true
before=$(du -sk . | cut -f1)
n=0
for f in *.mp3; do
  ffmpeg -v error -y -i "$f" -ac 1 -ar 44100 -c:a libmp3lame -b:a 64k -map_metadata -1 "/tmp/$f"
  mv "/tmp/$f" "$f"; n=$((n+1))
done
after=$(du -sk . | cut -f1)
ffprobe -v error -show_entries stream=channels,sample_rate,bit_rate -of csv=p=0 K001.mp3 || true
echo "re-encoded $n lines: ${before} kB -> ${after} kB"
