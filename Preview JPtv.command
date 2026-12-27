#!/bin/zsh -l
# Double-click to open the theme preview and the test page in the browser, both with demo data.
cd "${0:A:h}" && source scripts/install-common.zsh || exit 1

SITE="http://127.0.0.1:5173"
answers() { curl -gsf -m 3 "$SITE/design/$1.html" 2>/dev/null | grep -q "<title>JPtv" }
show() {
  open "$SITE/design/themes.html"
  open "$SITE/design/test.html"
  print "Theme preview:  $SITE/design/themes.html"
  print "Test page:      $SITE/design/test.html   (arrows move, Enter is OK, Backspace is Back)"
}

print -P "%BJPtv preview%b"
need_node

if answers test; then
  step "Opening the pages"
  show
  finish 0
fi

step "Starting the preview"
npm run dev >"$LOG" 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT INT TERM HUP
for try in {1..30}; do
  answers test && break
  kill -0 $SERVER 2>/dev/null || break
  sleep 0.5
done
if ! answers test; then
  tail -15 "$LOG"
  stop "The preview could not start. If the text above says port 5173 is in use, close the other program that uses it and try again."
fi
show
print ""
read -r "?Keep this window open while you look. Press Enter to stop the preview. "
