#!/usr/bin/env python3
"""Isolated Android emulator test only. Never targets a connected real device or account."""
import hashlib, json, os, pathlib, re, subprocess, time, xml.etree.ElementTree as ET
ROOT=pathlib.Path(os.environ["RUNNER_TEMP"]).resolve()
SERIAL="emulator-5554"
PACKAGE="md.obsidian"
NAME="BS20Test"
HERE=pathlib.Path(__file__).resolve().parent.parent
def adb(*args,timeout=45):
    return subprocess.check_output(["adb","-s",SERIAL,*args],stderr=subprocess.STDOUT,timeout=timeout).decode("utf-8",errors="replace").strip()
def shell(*args): return adb("shell",*args)
def wait(fn,description,seconds=45):
    ends=time.monotonic()+seconds
    while time.monotonic()<ends:
        try:
            v=fn()
            if isinstance(v,ET.Element) or v:return v
        except (subprocess.SubprocessError,ET.ParseError): pass
        time.sleep(.7)
    try: print("Current synthetic UI:",labels())
    except Exception: pass
    raise RuntimeError("Timed out: "+description)
def nodes():
    # The root accessibility node can be null while the first Activity starts.
    # Keep the dump in shell-owned temporary storage, and never parse a stale dump.
    target="/data/local/tmp/bs20-ui.xml"
    for attempt in range(4):
        try:
            adb("shell","rm","-f",target)
            result=adb("shell","uiautomator","dump",target,timeout=25)
            if "ERROR" in result.upper():
                print("Transient UI dump:",result[:250],flush=True)
            else:
                raw=adb("shell","cat",target)
                parsed=list(ET.fromstring(raw).iter("node"))
                if parsed:return parsed
        except (subprocess.SubprocessError,ET.ParseError) as exc:
            print("Transient UI dump error:",str(exc)[:200],flush=True)
        time.sleep(1)
    return []
def labels():
    return list(dict.fromkeys([x.get("text") or x.get("content-desc") for x in nodes() if x.get("text") or x.get("content-desc")]))[:80]
def match(pattern):
    p=re.compile(pattern,re.I)
    return next((n for n in nodes() if any(p.fullmatch(n.get(k,"").strip()) for k in ["text","content-desc"])),None)
def tap_node(n):
    points=list(map(int,re.findall(r"\d+",n.get("bounds",""))))
    if len(points)!=4:raise RuntimeError("No visible node bounds")
    x,y=(points[0]+points[2])//2,(points[1]+points[3])//2
    shell("input","tap",str(x),str(y));time.sleep(.5)
def tap(pattern,seconds=30):
    n=wait(lambda:match(pattern),"UI "+pattern,seconds);tap_node(n)
def optionally(pattern):
    n=match(pattern)
    if n is not None:tap_node(n);return True
    return False
def type_ascii(s):
    if not re.fullmatch(r"[A-Za-z0-9_ -]+",s):raise RuntimeError("Only synthetic ASCII input")
    shell("input","text",s.replace(" ","%s"))
def focused_edit():
    return next((n for n in nodes() if n.get("class","").endswith("EditText") and n.get("focused")=="true"),None)
def first_edit():
    return next((n for n in nodes() if n.get("class","").endswith("EditText")),None)
def launch():
    shell("monkey","-p",PACKAGE,"-c","android.intent.category.LAUNCHER","1")
    time.sleep(4)
def grant_storage_ui():
    # Android settings: grant only the official app access to this disposable emulator's storage.
    for _ in range(4):
        if optionally(r"Allow access to manage all files|Allow management of all files|Allow access to all files"):
            shell("input","keyevent","4");time.sleep(1)
        elif optionally(r"Allow|While using the app"):pass
        elif optionally(r"Grant permission|Allow access|Continue"):pass
        else:break
def filehash(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def main():
    if shell("getprop","ro.kernel.qemu")!="1":raise RuntimeError("Android virtual emulator required")
    if shell("pm","path",PACKAGE).startswith("package:") is False:raise RuntimeError("Official APK missing")
    print("Android emulator SDK:",shell("getprop","ro.build.version.sdk"))
    # The runner contains only generated files. Seed the ordinary device
    # storage permission on this verified disposable emulator, never a real
    # device. This does not verify the manual Android permission UI.
    shell("appops","set",PACKAGE,"MANAGE_EXTERNAL_STORAGE","allow")
    op=shell("appops","get",PACKAGE,"MANAGE_EXTERNAL_STORAGE")
    if not re.search(r"MANAGE_EXTERNAL_STORAGE:\s*allow",op):raise RuntimeError("Synthetic emulator storage permission unavailable")
    print("Disposable emulator storage permission granted; manual permission UI not tested",flush=True)
    launch();grant_storage_ui()
    # First run in English. No account, no sync and no private storage.
    if not optionally(r"Create new vault|Create a new vault|Create a vault|Create vault"):
        optionally(r"Get started|Start|Skip")
        tap(r"Create new vault|Create a new vault|Create a vault|Create vault",45)
    print("Vault wizard:",labels(),flush=True)
    # This is the official offline onboarding path; never choose a sync provider/account.
    for _ in range(4):
        if first_edit() is not None:break
        if optionally(r"Continue without sync|Skip sync|Not now|Device storage|Store in device storage|Local storage|On this device"):time.sleep(1)
        else:break
    print("Offline vault wizard:",labels(),flush=True)
    # WebView may expose the HTML input as a label instead of native EditText.
    def vault_name_field():
        edit=first_edit()
        return edit if edit is not None else match(r"Vault name")
    n=wait(vault_name_field,"vault name input");tap_node(n);type_ascii(NAME)
    print("Vault name after typing:",labels(),flush=True)
    # The Android IME can cover WebView controls despite accessibility
    # exposing their original bounds. Hide only if the IME is shown.
    ime=shell("dumpsys","input_method")
    if re.search(r"\b(?:mInputShown|mIsInputViewShown|mShowRequested)=true\b",ime):
        shell("input","keyevent","4");time.sleep(1)
    print("Vault after IME handling:",labels(),flush=True)
    optionally(r"Device storage(?: .*)?|Store in device storage|Local storage|On this device")
    print("Vault creation options:",labels(),flush=True)
    n=wait(lambda:match(r"Create|Create vault|Create new vault|Create a vault"),"create vault button",30)
    print("Create vault button bounds:",n.get("bounds"),flush=True)
    tap_node(n)
    print("After creation:",labels(),flush=True)
    grant_storage_ui()
    # Some releases open Android's folder picker; select device storage instead of any provider.
    if optionally(r"Use this folder"):
        optionally(r"Allow")
    def path():
        out=shell("find","/sdcard/","-maxdepth","5","-type","d","-name",NAME,"2>/dev/null","||","true")
        return next((line for line in out.splitlines() if re.fullmatch(r"/sdcard/(?:[A-Za-z0-9_ -]+/)*"+NAME,line)),None)
    vault=wait(path,"synthetic vault in device storage",40)
    print("Synthetic vault located; no user account or real device")
    temp=ROOT/"bs20-android-fixture"
    temp.mkdir(exist_ok=False)
    chapter=temp/"KoreanRevisedVersion"/"구약"/"01창세기"/"창1.md";chapter.parent.mkdir(parents=True)
    chapter.write_text("###### 1\nAndroid fixture verse one\n###### 2\nAndroid fixture verse two\n",encoding="utf-8")
    note=temp/"protected-note.md";note.write_text("synthetic protected file",encoding="utf-8")
    plugin=temp/".obsidian"/"plugins"/"bible-study-personal";plugin.mkdir(parents=True)
    for f in ["main.js","manifest.json","styles.css"]:(plugin/f).write_bytes((HERE/"dev"/f).read_bytes())
    (temp/".obsidian"/"community-plugins.json").write_text(json.dumps(["bible-study-personal"]),encoding="utf-8")
    shell("am","force-stop",PACKAGE)
    adb("push",str(temp)+"/.",vault+"/")
    # Disable connectivity after local installation; core app must work offline.
    shell("svc","wifi","disable");shell("svc","data","disable")
    launch()
    # Community plugin enabling is done only in the generated test vault via the UI.
    # UI labels differ by application version: do not blind-tap if not visible.
    if not optionally(r"Bible Study"):
        if not optionally(r"Settings|Open settings"):
            optionally(r"Open left sidebar|Toggle left sidebar|Open navigation drawer")
            tap(r"Settings|Open settings",30)
        tap(r"Community plugins",30)
        optionally(r"Turn on community plugins|Enable community plugins|Disable restricted mode")
        optionally(r"Turn on|Enable|Yes")
        if not optionally(r"Bible Study"):
            # If listed, activate the switch in the same visible row.
            n=wait(lambda:match(r"Bible Study"),"Bible Study plugin row")
            tap_node(n)
        optionally(r"Close|Back")
        shell("input","keyevent","4")
    # Command palette / plugin ribbon, only user-visible actions.
    if not optionally(r"Bible Study|Open Bible Study"):
        optionally(r"Open command palette|Command palette")
        tap(r"Bible Study: 성경 연구 열기|성경 연구 열기",30)
    tap(r"성경",30)
    wait(lambda:any("Android fixture verse one" in x for x in labels()),"actual Android scripture rendering")
    # Read-only proof from the emulator's exact synthetic paths.
    pulled=ROOT/"bs20-android-pulled";pulled.mkdir()
    adb("pull",vault+"/KoreanRevisedVersion/구약/01창세기/창1.md",str(pulled/"chapter.md"))
    adb("pull",vault+"/protected-note.md",str(pulled/"protected.md"))
    if filehash(chapter)!=filehash(pulled/"chapter.md") or filehash(note)!=filehash(pulled/"protected.md"):raise RuntimeError("Fixture source changed")
    print("PASS actual Android emulator app, offline plugin scripture rendering, synthetic source hashes unchanged")
    print("Not a Galaxy physical device, Korean IME, Dropbox or BRAT test.")
if __name__=="__main__":main()
