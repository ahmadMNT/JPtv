#!/bin/zsh -l
# Double-click to build JPtv, install it on the LG TV and open it.
cd "${0:A:h}" && source scripts/install-common.zsh || exit 1

DEVICE=tv
APP=com.lumotv.player

print -P "%BJPtv for LG TV%b"
print "Before you go on: the TV is on, on the same Wi-Fi as this Mac, and Dev Mode is on in its Developer Mode app."
need_node

saved_ip() {
  ares-setup-device --listfull 2>/dev/null | node -e '
    const text = require("fs").readFileSync(0, "utf8");
    const tv = JSON.parse(text.slice(text.indexOf("["))).find((d) => d.name === process.argv[1]);
    if (tv) console.log(tv.deviceinfo.ip);
  ' $DEVICE 2>/dev/null
}

# The TV lets this Mac in: it has given its key, and the passphrase was right.
let_in() { patiently 30 ares-install --device $DEVICE --list </dev/null >"$LOG" 2>&1 }

# Fetches the TV's key, which only its Key Server hands out.
get_key() {
  local answer
  until nc -z -G 5 "$IP" 9991 >/dev/null 2>&1; do
    print "Key Server is off. On the TV, open the Developer Mode app, turn on Key Server, and leave the app open."
    read -r "answer?Press Enter when it is on, or type q to stop: " || return 1
    [[ "$answer" == [qQ]* ]] && return 1
  done
  print "Type the passphrase shown in the TV's Developer Mode app. Capital and small letters matter."
  ares-novacom --device $DEVICE --getkey
}

step "Looking for the TV"
IP=$(saved_ip)
if [[ -z "$IP" ]]; then
  print "This Mac doesn't know your TV yet. Its IP address is in the TV's Developer Mode app."
  ask_ip "IP address: " || stop "No address was given."
  quietly ares-setup-device --add $DEVICE -i "username=prisoner" -i "host=$IP" -i "port=9922" || stop "The TV could not be saved."
fi
until nc -z -G 5 "$IP" 9922 >/dev/null 2>&1; do
  print "The TV isn't answering at $IP. Check that it is on, and that Dev Mode is on and has time left."
  ask_ip "Type the IP address the TV shows now, or press Enter to stop: " || stop "The TV wasn't found."
  quietly ares-setup-device --modify $DEVICE -i "host=$IP" || stop "The new address could not be saved."
done
print "Found it at $IP."

# Needed the first time, and again whenever Dev Mode was turned off and on: that gives the TV a new key.
until let_in; do
  step "Getting the TV's key"
  get_key || stop "The TV didn't give its key. Open this file again when Key Server is on."
  let_in && break
  print "The TV didn't accept that passphrase. Let's try again."
done

step "Building the app"
quietly npm run package || stop "The app didn't build."

step "Installing it on the TV"
IPK=(out/$APP*.ipk(om))
quietly patiently 180 ares-install --device $DEVICE "$IPK[1]" || stop "The TV didn't accept the app."

step "Opening it"
quietly patiently 60 ares-launch $APP --device $DEVICE || stop "JPtv is installed, but it didn't open. Open it from the TV's Home screen."

print -P "\n%F{green}%BDone.%b%f JPtv is open on your LG TV."
finish 0
