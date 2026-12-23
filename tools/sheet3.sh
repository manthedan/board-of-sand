#!/bin/bash
# tools/sheet3.sh out.png a.png b.png ... : contact sheet, two across
out=$1; shift; in=(); n=0; f=""; for i in "$@"; do in+=(-i "$i"); done
n=$#; pads=""; lay=""; for ((k=0;k<n;k++)); do pads+="[$k:v]"; x=$([ $((k%2)) = 0 ] && echo 0 || echo w0); r=$((k/2)); y=0; for ((q=0;q<r;q++)); do y="$y+h0"; done; lay+="${x}_${y}|"; done
timeout 100 ffmpeg -loglevel error -y "${in[@]}" -filter_complex "${pads}xstack=inputs=$n:layout=${lay%|}:fill=black,scale=1900:-1" "$out"
