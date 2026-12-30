#!/bin/bash
# Runs the app on a virtual phone, takes pictures and looks for crashes.
P=com.tepanti.agesky.test
A=$P/com.tepanti.agesky.MainActivity
mkdir -p shots
adb install -r $(find apk -path '*debug*' -name '*.apk')
adb install -r $(find apk -path '*release*' -name '*.apk')
adb shell dumpsys webviewupdate | grep -i "current webview" > shots/info.txt
adb logcat -c
shot() { adb exec-out screencap -p > "shots/$1.png"; }
focus() { echo "$1: $(adb shell dumpsys window | grep mCurrentFocus)" >> shots/info.txt; }
go() { adb shell am force-stop $P; adb shell "am start -W -n $A --es query '$2' --es page '$3'" | grep TotalTime >> shots/info.txt; sleep "${4:-8}"; shot "$1"; }
go 01-first '' '' 6
sleep 8; shot 01b-first-later
go 02-age 'demo=1&sky=morning' ''
sleep 3; shot 02b-ask; focus ask
adb shell pm grant $P android.permission.POST_NOTIFICATIONS
go 03-night-bn 'demo=1&sky=night&lang=bn' ''
go 04-people 'demo=1&sky=sunset' people
go 05-milestones-ar 'demo=1&sky=dusk&lang=ar' milestones
go 06-tools 'demo=1&sky=afternoon' tools; focus tools
adb shell input keyevent KEYCODE_BACK; sleep 4; shot 07-back-once; focus back-once
adb shell input keyevent KEYCODE_BACK; sleep 3; focus back-twice
look() { adb shell am force-stop $P; adb shell "am start -W -n $A --es query '$2' --es look widget" > /dev/null; sleep 10; shot "$1"; }
look 11-widget-en 'demo=1&sky=sunset'
look 12-widget-bn 'demo=1&sky=night&lang=bn'
go 13-first-bn 'demo=1&sky=sunset&lang=bn&who=amina1' '' 4
adb shell input swipe 540 1900 540 400 300; sleep 2; shot 14-scrolled
# The released version, shrunk the way the Play Store gets it
adb shell am start -W -n com.tepanti.agesky/com.tepanti.agesky.MainActivity --es page tools | grep TotalTime; sleep 8; shot 15-release-tools
adb shell input tap 1000 200; sleep 3; shot 16-release-settings; focus release
adb shell am force-stop com.tepanti.agesky
# Notification: move the phone's clock past nine in the morning of a birthday (example: Amina, today)
go 08-plan 'demo=1&sky=midday' ''
adb root; sleep 4
adb shell input keyevent KEYCODE_HOME
adb shell run-as $P cat shared_prefs/agesky.xml | head -c 900 >> shots/info.txt
Y=$(($(adb shell date +%Y | tr -d '\r') + 1))
at() { adb shell "date $1" >> shots/info.txt; sleep 25; adb shell dumpsys notification --noredact | grep -A60 "pkg=$P" | grep -E "android.title|android.text=" | sort -u | sed "s/^/$1 /" >> shots/info.txt; }
adb shell cmd appops set $P RUN_ANY_IN_BACKGROUND allow
at 02110859$Y.50; sleep 40; at 02110901$Y.00
at 02280901$Y.00
adb shell cmd statusbar expand-notifications; sleep 2; shot 09-notification; adb shell cmd statusbar collapse
adb shell dumpsys alarm | grep -A2 "agesky.FIRE" >> shots/info.txt
adb shell am force-stop $P; adb shell "am start -W -n $A --es page 'person-leah1'" > /dev/null; sleep 8; shot 10-wish
adb logcat -b events -d | grep -E 'am_crash|am_anr' | grep agesky > shots/events.txt
adb logcat -d -v brief | grep -E "FATAL|E/AndroidRuntime|CONSOLE" > shots/log.txt
cat shots/info.txt
