#!/bin/sh
# Takes the screenshots listed in shots.json with headless Chrome against `node serve.ts --port 8093`.
CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
node -e "for (const s of require('./shots.json')) console.log(s.name + ' ' + s.query)" | while read -r name query; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --window-size=1280,800 --virtual-time-budget=4000 \
    --screenshot="$(pwd -W 2>/dev/null || pwd)/screenshots/$name" "http://localhost:8093/$query" 2>/dev/null
done
ls -l screenshots
