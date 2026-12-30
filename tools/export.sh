#!/bin/bash
# Copies the AgeSky website (PHP) into the app: tools/export.sh /path/to/website
set -e
WEB=$(cd "$1" && pwd); APP=$(cd "$(dirname "$0")/.." && pwd); WWW="$APP/app/src/main/assets/www"
rm -rf "$WWW"; mkdir -p "$WWW/assets"
(cd "$WEB" && php index.php) > /tmp/agesky.html
cp -r "$WEB/assets/css" "$WEB/assets/js" "$WEB/assets/fonts" "$WWW/assets/"
cp "$APP/native/native.js" "$WWW/assets/js/"
python3 - "$WWW" <<'P'
import re,sys
w=sys.argv[1]; h=open('/tmp/agesky.html',encoding='utf-8').read()
h=re.sub(r'<link rel="(manifest|icon|apple-touch-icon|preload)"[^>]*>\n','',h)
h=re.sub(r'<meta (?:property|name)="(?:og:|apple-|mobile-)[^>]*>\n','',h)
h=re.sub(r'(assets/[\w/.-]+)\?v=\w+',r'\1',h)
h=h.replace('"weatherApi":"api/weather.php","worker":"sw.php"','"weatherApi":"api/weather","worker":null')
h=h.replace('<script src="assets/js/zones.js" defer></script>','<script src="assets/js/native.js" defer></script>\n<script src="assets/js/zones.js" defer></script>')
assert 'native.js' in h and '"worker":null' in h and '.php' not in h
open(w+'/index.html','w',encoding='utf-8').write(h)
c=open(w+'/assets/css/app.css',encoding='utf-8').read()
c=c.replace('env(safe-area-inset-top)','var(--sat, 0px)').replace('env(safe-area-inset-bottom)','var(--sab, 0px)')
c+='\n/* ---------- inside the app ---------- */\nbody { -webkit-user-select: none; user-select: none; }\ninput, textarea { -webkit-user-select: text; user-select: text; }\n#native-settings .unsaved { margin: 0 0 6px; background: var(--ground); }\n#native-settings .unsaved .btn { flex: none; }\n#native-settings .switch { margin-top: 0; padding: 14px 0; border-top: 0; border-bottom: 1px solid var(--line); }\n#native-settings .options { margin-top: 14px; }\n#status-shade { position: fixed; z-index: 4; top: 0; left: 0; right: 0; height: var(--sat, 0px); background: var(--ground); opacity: 0; transition: opacity .15s; pointer-events: none; }\n#status-shade.on { opacity: 1; }\n.native-about { margin-top: 14px; line-height: 2; }\n'
open(w+'/assets/css/app.css','w',encoding='utf-8').write(c)
# The app rounds the place to about 10 km, the website to about 1 km.
p=w+'/assets/js/i18n.js'; s=open(p,encoding='utf-8').read(); n=0
for a,b in (('about 1 km','about 10 km'),('প্রায় ১ কিমি','প্রায় ১০ কিমি'),('करीब 1 किमी','करीब 10 किमी'),('a 1 km aprox','a 10 km aprox'),('نحو 1 كم','نحو 10 كم'),('environ 1 km','environ 10 km'),('cerca de 1 km','cerca de 10 km'),('sekitar 1 km','sekitar 10 km')):
    assert s.count(a)==1,a; s=s.replace(a,b); n+=1
s+=open(w+'/../../../../../native/words.js',encoding='utf-8').read()
open(p,'w',encoding='utf-8').write(s)
P
du -sh "$WWW"
