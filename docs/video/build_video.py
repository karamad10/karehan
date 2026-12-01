#!/usr/bin/env python3
"""Builds the TalentSouq how-to video (EN or AR) from screenshots + narration.

  python3 build_video.py en|ar <workdir>

Inputs (relative to this file): shots/<lang>/*.png, narration/<lang>/NN.mp3,
intro.mp4 (Easy-Peasy abstract clip), and the app's fonts/logo copied into
<workdir>/fonts and <workdir>/ts-mark.png.
Frames are laid out as HTML and rendered with headless Chrome (real text
shaping for Arabic), then animated and cross-faded with ffmpeg.
"""
import json, os, subprocess, sys, html

LANG, WORK = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
CHROME = os.path.expanduser("~/Library/Caches/ms-playwright/chromium-1243/chrome-mac-x64/"
                            "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")
W, H, FPS = 1920, 1080, 30
LEAD, TAIL = 0.6, 0.9          # silence before / after each scene's narration
XF_SHOT, XF_SCENE = 0.7, 0.9   # cross-fade lengths
RTL = LANG == "ar"

PAPER, INK, PRIMARY, MUTED = "#E7EDF0", "#0B1B23", "#0E6E63", "#4A5A63"

K = {  # kickers
    "start": ("Getting started", "البداية"),
    "seek": ("For job seekers", "للباحثين عن عمل"),
    "emp": ("For employers", "لأصحاب العمل"),
    "all": ("For everyone", "للجميع"),
}
SCENES = [  # (kicker, EN title, AR title, EN line, AR line, shots)
    ("start", "Getting started", "البداية", "Sign up in a minute and choose your role.", "سجّل خلال دقيقة واختر صفتك.", ["a-welcome", "a-signup"]),
    ("seek", "Your profile", "ملفك الشخصي", "Build a profile employers want to read.", "ملف يلفت انتباه أصحاب العمل.", ["s-profile", "s-about", "s-experience", "s-education", "s-skills", "s-details", "s-links", "s-cv"]),
    ("seek", "Finding jobs", "البحث عن وظائف", "Search, filter and apply in a few taps.", "ابحث وصفِّ النتائج وقدّم بلمسات قليلة.", ["s-jobs", "s-filters", "s-jobdetail", "s-apply"]),
    ("seek", "Tracking applications", "متابعة الطلبات", "See where every application stands.", "اعرف أين وصل كل طلب.", ["s-applications", "s-home"]),
    ("seek", "TalentAI, your AI companion", "TalentAI مساعدك الذكي", "Weekly matches that genuinely fit you.", "اقتراحات أسبوعية تناسبك فعلاً.", ["s-matches", "s-companion"]),
    ("seek", "Messages & invitations", "الرسائل والدعوات", "Talk to employers, and get invited.", "تواصل مع أصحاب العمل واستقبل الدعوات.", ["s-messages", "s-thread", "s-invites"]),
    ("seek", "Feed & notifications", "التحديثات والإشعارات", "Stay close to the people you follow.", "ابقَ قريباً ممن تتابعهم.", ["s-feed", "s-notifications"]),
    ("emp", "Your company page", "صفحة شركتك", "Your company, and its own careers page.", "شركتك، وصفحة وظائف خاصة بها.", ["e-profile", "e-about", "e-details", "e-branding"]),
    ("emp", "Posting a job", "نشر وظيفة", "Post a role, with AI help if you want it.", "انشر وظيفة، بمساعدة الذكاء الاصطناعي إن أردت.", ["e-postjob", "e-jobs"]),
    ("emp", "Applicants & pipeline", "المتقدمون والمسار", "Review, shortlist and move people forward.", "راجع واختصر وانقل المرشحين للأمام.", ["e-applicants", "e-jobapplicants", "e-applicant", "e-ats", "e-folders"]),
    ("emp", "Finding candidates", "البحث عن مرشحين", "Search the talent pool and invite.", "ابحث بين المواهب وادعُ المناسبين.", ["e-find", "e-candfilters", "e-matches"]),
    ("emp", "Interviews & assessments", "المقابلات والتقييمات", "Schedule interviews and send tests.", "حدّد المقابلات وأرسل الاختبارات.", ["e-interviews", "e-assess"]),
    ("emp", "AI Response Manager", "مدير الردود بالذكاء الاصطناعي", "A thoughtful reply for every applicant.", "رد مدروس لكل متقدّم.", ["e-response", "e-thread"]),
    ("emp", "Your team", "فريقك", "Invite colleagues and set permissions.", "ادعُ زملاءك وحدّد الصلاحيات.", ["e-members", "e-command"]),
    ("all", "Settings & privacy", "الإعدادات والخصوصية", "Notifications, language and your data.", "الإشعارات واللغة وبياناتك.", ["s-notifsettings", "s-profile"]),
]
INTRO = ("How to use TalentSouq", "كيف تستخدم TalentSouq", "A calm walkthrough for job seekers and employers.", "جولة هادئة للباحثين عن عمل ولأصحاب العمل.")
OUTRO = ("TalentSouq", "TalentSouq", "A calmer, smarter way to hire and be hired.", "طريقة أهدأ وأذكى لتوظّف وتتوظّف.")

def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit(f"FAILED: {' '.join(cmd[:6])}...\n{r.stderr[-2000:]}")
    return r.stdout

def dur(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).strip())

FONTS = f"""
@font-face{{font-family:Inter;font-weight:400;src:url(file://{WORK}/fonts/Inter_400Regular.ttf)}}
@font-face{{font-family:Inter;font-weight:600;src:url(file://{WORK}/fonts/Inter_600SemiBold.ttf)}}
@font-face{{font-family:Inter;font-weight:700;src:url(file://{WORK}/fonts/Inter_700Bold.ttf)}}
@font-face{{font-family:Plex;font-weight:400;src:url(file://{WORK}/fonts/IBMPlexSansArabic_400Regular.ttf)}}
@font-face{{font-family:Plex;font-weight:600;src:url(file://{WORK}/fonts/IBMPlexSansArabic_600SemiBold.ttf)}}
@font-face{{font-family:Plex;font-weight:700;src:url(file://{WORK}/fonts/IBMPlexSansArabic_700Bold.ttf)}}
"""
FAMILY = "Plex, Inter, sans-serif" if RTL else "Inter, sans-serif"

def page(body, transparent=False):
    bg = "transparent" if transparent else f"radial-gradient(1200px 800px at {'85%' if RTL else '15%'} 20%, #F4F7F8 0%, {PAPER} 60%), {PAPER}"
    return f"""<!doctype html><html dir="{'rtl' if RTL else 'ltr'}"><head><meta charset="utf-8"><style>{FONTS}
html,body{{margin:0;width:{W}px;height:{H}px;overflow:hidden;background:{bg};font-family:{FAMILY};color:{INK}}}
.text{{position:absolute;top:0;bottom:0;{'right' if RTL else 'left'}:150px;width:760px;display:flex;flex-direction:column;justify-content:center}}
.kicker{{color:{PRIMARY};font-weight:600;font-size:26px;letter-spacing:{0 if RTL else 3}px;text-transform:uppercase;margin-bottom:22px}}
.num{{color:{PRIMARY};opacity:.35;font-family:Inter;font-weight:700;font-size:30px;margin-bottom:8px}}
h1{{font-weight:700;font-size:{68 if RTL else 72}px;line-height:1.15;margin:0 0 26px;letter-spacing:{0 if RTL else -1.5}px}}
.line{{font-size:{34 if RTL else 32}px;line-height:1.5;color:{MUTED};max-width:700px}}
.dots{{position:absolute;bottom:70px;{'right' if RTL else 'left'}:150px;display:flex;gap:10px}}
.dots i{{width:26px;height:6px;border-radius:3px;background:#C9D5DA}} .dots i.on{{background:{PRIMARY}}}
.phone{{position:absolute;top:70px;{'left' if RTL else 'right'}:260px;width:432px;height:940px;border-radius:66px;background:{INK};padding:11px;
 box-shadow:0 40px 80px rgba(11,27,35,.22),0 10px 24px rgba(11,27,35,.12)}}
.phone img{{width:432px;height:940px;border-radius:56px;display:block;object-fit:cover;object-position:top}}
.brand{{display:flex;align-items:center;gap:18px;margin-bottom:34px}} .brand img{{height:74px}}
.brand b{{font-family:Inter;font-weight:700;font-size:44px;letter-spacing:-1px}} .brand b span{{color:#E07B24;font-size:28px}}
.center{{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}}
.card{{background:rgba(231,237,240,.82);border-radius:40px;padding:60px 90px;backdrop-filter:blur(8px)}}
</style></head><body>{body}</body></html>"""

def render(html_text, out, transparent=False):
    p = out + ".html"
    open(p, "w").write(html_text)
    cmd = [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
           f"--window-size={W},{H}", f"--screenshot={out}", "--virtual-time-budget=3000",
           "--allow-file-access-from-files", f"file://{p}"]
    if transparent:
        cmd.insert(1, "--default-background-color=00000000")
    run(cmd)

def esc(s): return html.escape(s)

def scene_frame(i, sc, shot, out):
    kick, te, ta, le, la, _ = sc
    k = K[kick][1 if RTL else 0]
    dots = "".join(f'<i class="{"on" if j == i else ""}"></i>' for j in range(len(SCENES)))
    img = f"file://{HERE}/shots/{LANG}/{shot}.png"
    body = (f'<div class="text"><div class="kicker">{esc(k)}</div><div class="num">{i+1:02d}</div>'
            f'<h1>{esc(ta if RTL else te)}</h1><div class="line">{esc(la if RTL else le)}</div></div>'
            f'<div class="dots">{dots}</div><div class="phone"><img src="{img}"></div>')
    render(page(body), out)

def title_overlay(t, out):
    te, ta, le, la = t
    body = (f'<div class="center"><div class="card"><div class="brand" style="justify-content:center">'
            f'<img src="file://{WORK}/ts-mark.png"><b>Talent<span>Souq</span></b></div>'
            f'<h1 style="font-size:64px">{esc(ta if RTL else te)}</h1><div class="line" style="margin:auto">{esc(la if RTL else le)}</div></div></div>')
    render(page(body, transparent=True), out, transparent=True)

ENC = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium", "-crf", "18", "-r", str(FPS)]

def still_clip(png, seconds, out, zoom_in=True):
    n = int(round(seconds * FPS))
    z = f"1+0.035*on/{n}" if zoom_in else f"1.035-0.035*on/{n}"
    vf = (f"scale={W*2}:{H*2},zoompan=z='{z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={n}:s={W}x{H}:fps={FPS}")
    run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-i", png, "-vf", vf, "-frames:v", str(n), *ENC, out])

def xfade_chain(clips, lengths, xf, out):
    if len(clips) == 1:
        run(["ffmpeg", "-y", "-loglevel", "error", "-i", clips[0], "-c", "copy", out]); return
    args, fc, prev, off = [], [], "[0:v]", 0.0
    for c in clips: args += ["-i", c]
    for j in range(1, len(clips)):
        off += lengths[j-1] - xf
        lab = f"[v{j}]"
        fc.append(f"{prev}[{j}:v]xfade=transition=fade:duration={xf}:offset={off:.3f}{lab}")
        prev = lab
    run(["ffmpeg", "-y", "-loglevel", "error", *args, "-filter_complex", ";".join(fc), "-map", prev, *ENC, out])

def main():
    fr, cl = f"{WORK}/frames/{LANG}", f"{WORK}/clips/{LANG}"
    os.makedirs(fr, exist_ok=True); os.makedirs(cl, exist_ok=True)
    narr = [f"{HERE}/narration/{LANG}/{i:02d}.mp3" for i in range(17)]
    nd = [dur(p) for p in narr]

    scene_clips, scene_len = [], []
    # Intro (scene 0): the Easy-Peasy clip, slowed to fit the narration, with the title card over it.
    T0 = nd[0] + LEAD + TAIL + 0.6
    src = dur(f"{HERE}/intro.mp4")
    title_overlay(INTRO, f"{fr}/intro.png")
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{HERE}/intro.mp4", "-loop", "1", "-i", f"{fr}/intro.png",
         "-filter_complex", f"[0:v]setpts={T0/src:.4f}*PTS,scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS}[b];"
         f"[1:v]format=rgba,fade=t=in:st=0.8:d=1.2:alpha=1[t];[b][t]overlay=0:0:shortest=1,fade=t=in:st=0:d=0.8",
         "-t", f"{T0:.3f}", *ENC, f"{cl}/s00.mp4"])
    scene_clips.append(f"{cl}/s00.mp4"); scene_len.append(T0)

    for i, sc in enumerate(SCENES):
        shots = sc[5]
        T = nd[i+1] + LEAD + TAIL
        n = len(shots)
        L = (T + (n-1) * XF_SHOT) / n
        sub, lens = [], []
        for j, shot in enumerate(shots):
            png = f"{fr}/{i+1:02d}-{j}.png"
            scene_frame(i, sc, shot, png)
            c = f"{cl}/{i+1:02d}-{j}.mp4"
            still_clip(png, L, c, zoom_in=(j % 2 == 0))
            sub.append(c); lens.append(L)
        out = f"{cl}/s{i+1:02d}.mp4"
        xfade_chain(sub, lens, XF_SHOT, out)
        scene_clips.append(out); scene_len.append(T)
        print(f"scene {i+1:02d} {T:5.1f}s {n} shots", flush=True)

    # Outro (scene 16): the same clip, reversed, with the closing card.
    T16 = nd[16] + LEAD + TAIL + 1.5
    title_overlay(OUTRO, f"{fr}/outro.png")
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{HERE}/intro.mp4", "-loop", "1", "-i", f"{fr}/outro.png",
         "-filter_complex", f"[0:v]reverse,setpts={T16/src:.4f}*PTS,scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS}[b];"
         f"[1:v]format=rgba,fade=t=in:st=0.6:d=1.2:alpha=1[t];[b][t]overlay=0:0:shortest=1,fade=t=out:st={T16-1.2:.3f}:d=1.2",
         "-t", f"{T16:.3f}", *ENC, f"{cl}/s16.mp4"])
    scene_clips.append(f"{cl}/s16.mp4"); scene_len.append(T16)

    video = f"{WORK}/video-{LANG}.mp4"
    xfade_chain(scene_clips, scene_len, XF_SCENE, video)

    # Audio: each narration at its scene's start + LEAD; the intro clip's own
    # ambience quietly under the opening and closing.
    starts, t = [], 0.0
    for L in scene_len:
        starts.append(t); t += L - XF_SCENE
    total = t + XF_SCENE
    args, fc, mix = [], [], []
    for k, p in enumerate(narr):
        args += ["-i", p]
        ms = int((starts[k] + LEAD) * 1000)
        fc.append(f"[{k}:a]aresample=44100,aformat=channel_layouts=stereo,adelay={ms}|{ms}[n{k}]"); mix.append(f"[n{k}]")
    k = len(narr)
    args += ["-i", f"{HERE}/intro.mp4", "-i", f"{HERE}/intro.mp4"]
    fc.append(f"[{k}:a]aresample=44100,aformat=channel_layouts=stereo,volume=0.18,afade=t=in:d=1,afade=t=out:st={src-2:.2f}:d=2[m0]")
    o = int(starts[16] * 1000)
    fc.append(f"[{k+1}:a]aresample=44100,aformat=channel_layouts=stereo,volume=0.18,afade=t=in:d=1.5,afade=t=out:st={src-2.5:.2f}:d=2.5,adelay={o}|{o}[m1]")
    mix += ["[m0]", "[m1]"]
    fc.append(f"{''.join(mix)}amix=inputs={len(mix)}:normalize=0,apad,atrim=0:{total:.3f}[a]")
    audio = f"{WORK}/audio-{LANG}.m4a"
    run(["ffmpeg", "-y", "-loglevel", "error", *args, "-filter_complex", ";".join(fc), "-map", "[a]", "-c:a", "aac", "-b:a", "192k", audio])

    os.makedirs(f"{HERE}/out", exist_ok=True)
    final = f"{HERE}/out/talentsouq-how-to-{LANG}.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-i", audio, "-map", "0:v", "-map", "1:a",
         "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", final])
    print(json.dumps({"final": final, "seconds": round(dur(final), 1)}))

if __name__ == "__main__":
    main()
