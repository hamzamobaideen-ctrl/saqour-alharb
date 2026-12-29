"""opens the app on an emulator and looks inside: without a network, then with one"""
import json,re,subprocess,sys,time,urllib.request,websocket
APK,OUT=sys.argv[1:3];PKG='com.saqouralharb.game'
def sh(*a,t=60):return subprocess.run(['adb',*a],capture_output=True,timeout=t).stdout.decode(errors='replace')
def shot(n):open(f'{OUT}/{n}.png','wb').write(subprocess.run(['adb','exec-out','screencap','-p'],capture_output=True,timeout=120).stdout)
class Page:
    def __init__(s):
        for _ in range(60):
            pid=sh('shell','pidof',PKG).strip()
            if pid:
                sh('forward','tcp:9333',f'localabstract:webview_devtools_remote_{pid.split()[0]}')
                try:
                    L=json.load(urllib.request.urlopen('http://127.0.0.1:9333/json',timeout=5));L=[p for p in L if p['type']=='page']
                    if L:s.w=websocket.create_connection(L[0]['webSocketDebuggerUrl'],suppress_origin=True,timeout=240);s.n=0;return
                except Exception as e:s.e=e
            time.sleep(2)
        raise SystemExit('no page: %r'%getattr(s,'e',None))
    def ev(s,x):
        s.n+=1;s.w.send(json.dumps(dict(id=s.n,method='Runtime.evaluate',params=dict(expression=x,returnByValue=True,awaitPromise=True,userGesture=True))))
        while True:
            m=json.loads(s.w.recv())
            if m.get('id')==s.n:
                r=m['result'];return r['result'].get('value') if 'exceptionDetails' not in r else 'EXC '+str(r['exceptionDetails'])[:300]
    def until(s,x,t=180):
        a=time.time()
        while time.time()-a<t:
            if s.ev(x)is True:return round(time.time()-a,1)
            time.sleep(1.5)
        return 'TIMEOUT'
def launch():sh('shell','am','start','-W','-n',PKG+'/.MainActivity',t=120);return Page()
READY="!!document.getElementById('go')&&document.getElementById('go').textContent.length>1&&!document.getElementById('hangar').hidden"
print('webview',re.findall(r'versionName=(\S+)',sh('shell','dumpsys','package','com.google.android.webview'))[:1])
print(sh('install','-r',APK,t=300).strip())
sh('shell','settings','put','system','screen_off_timeout','1800000');sh('shell','settings','put','secure','immersive_mode_confirmations','confirmed')
sh('shell','cmd','connectivity','airplane-mode','enable');time.sleep(6)
print('network',repr(sh('shell','ping','-c1','-W2','8.8.8.8').strip()[-60:]))
sh('shell','wm','size','540x1200');sh('shell','wm','density','210');time.sleep(3);sh('logcat','-c');p=launch()
print('OFFLINE first open: ready after',p.until(READY),'s; online?',p.ev('navigator.onLine'))
print(p.ev("[location.href,innerWidth,innerHeight,devicePixelRatio,document.fullscreenElement===null,getComputedStyle(document.body).paddingTop]"))
print('webgl',p.ev("(()=>{const g=document.createElement('canvas').getContext('webgl2');return g?g.getParameter(g.VERSION):'none'})()"))
time.sleep(6);shot('1_first')
print('welcome',p.ev("document.getElementById('over').hidden?'none':document.getElementById('oTitle').textContent"))
sh('shell','input','keyevent','4');time.sleep(3);print('back closed it',p.ev("document.getElementById('over').hidden"),'pid',sh('shell','pidof',PKG).strip()!='')
shot('2_hangar')
print('clipboard',p.ev("(async()=>{await navigator.clipboard.writeText('AAAA-2222');await new Promise(r=>setTimeout(r,3000));return navigator.clipboard.readText()})()"))
p.ev("document.querySelectorAll('.tab,[role=tab]')[0]?.click()");p.ev("document.getElementById('go').click()");time.sleep(12);shot('3_flight')
print('flying',p.ev("[document.getElementById('hangar').hidden,document.getElementById('pad').hidden]"))
sh('shell','input','keyevent','4');time.sleep(4);print('back pauses',p.ev("[document.getElementById('over').hidden,document.getElementById('oTitle').textContent]"));shot('4_pause')
p.ev("document.getElementById('oBtns').querySelector('button').click()");time.sleep(3);print('resumed',p.ev("document.getElementById('over').hidden"))
p.ev("__game.noDraw=true");sh('shell','input','keyevent','3')
for i in range(6):
    time.sleep(3);top=re.findall(r'ResumedActivity.*?u0 (\S+)',sh('shell','dumpsys','activity','activities'))[:1];h=p.ev('document.hidden');print('home',i,top,'hidden',h,'paused',p.ev("!document.getElementById('over').hidden"))
    if h:break
p.w.close()
sh('shell','am','force-stop',PKG)
sh('shell','cmd','connectivity','airplane-mode','disable')
for _ in range(40):
    if '1 received' in sh('shell','ping','-c1','-W2','8.8.8.8'):break
    time.sleep(2)
p=launch();print('ONLINE open: ready after',p.until(READY),'s; online?',p.ev('navigator.onLine'))
p.ev('__game.noDraw=true');code=p.ev("localStorage['falcon-acct']");print('same account kept',bool(code),'overlay',p.ev("!document.getElementById('over').hidden"))
print('service worker',p.until("(async()=>{const r=await navigator.serviceWorker.getRegistration();return !!(r&&r.active)})()",240))
time.sleep(5);print('caches',p.ev("(async()=>{const o={};for(const k of await caches.keys())o[k]=(await (await caches.open(k)).keys()).length;return o})()"));p.w.close()
sh('shell','am','force-stop',PKG);time.sleep(2);p=launch();print('THIRD open: ready after',p.until(READY),'s; run by the service worker',p.ev('!!navigator.serviceWorker.controller'),'same code',p.ev("JSON.parse(localStorage['falcon-acct']).code")==json.loads(code)['code'])
p.ev("(()=>{window.__n=0;const f=()=>{__n++;requestAnimationFrame(f)};f();const g=__game;g.S.cine=0;g.S.view='chase';g.S.time='noon';g.S.map='jordan';g.setMap('jordan');g.applyTime();g.S.mission='free';g.toHangar()})()")
time.sleep(60);shot('6_hangar');print('frames in 60 s',p.ev('__n'));p.ev("__game.start()");time.sleep(60);shot('7_chase');print('frames in 120 s',p.ev('__n'),p.ev("[__game.s.state,__game.player.phase]"))
p.ev("__game.toHangar()");p.ev('__game.noDraw=true');print('account',p.ev("(async()=>{const a=await import('./acct.js');for(let i=0;i<60&&a.acct.state!=='ok';i++)await new Promise(r=>setTimeout(r,1000));return a.acct.state})()"));shot('5_third')
print('test account removed',p.ev("(async()=>{const a=await import('./acct.js');return a.dropAcct()})()"))
sh('shell','input','keyevent','4','4');time.sleep(8);print('overlay',p.ev("document.getElementById('over').hidden")if sh('shell','pidof',PKG).strip()and'saqour'in sh('shell','dumpsys','activity','activities').split('ResumedActivity')[1][:200]else'closed');print('left with back twice',PKG not in sh('shell','dumpsys','activity','activities').split('ResumedActivity')[1][:200])
print('crashes',[l for l in sh('logcat','-d').splitlines() if 'FATAL' in l or 'Fatal signal' in l][:5])
