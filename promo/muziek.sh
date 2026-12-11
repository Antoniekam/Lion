#!/bin/sh
# Zet een muziektrack onder de trailer (beeld blijft ongewijzigd).
# Gebruik: sh muziek.sh trailer_in.mp4 muziek.mp3 trailer_uit.mp4
ffmpeg -v error -y -i "$1" -i "$2" -filter_complex "[1:a]loudnorm=I=-15:TP=-1.5:LRA=11,afade=t=in:d=0.3,afade=t=out:st=57.2:d=1.8,atrim=0:59[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k -ar 48000 -t 59 -movflags +faststart "$3"
