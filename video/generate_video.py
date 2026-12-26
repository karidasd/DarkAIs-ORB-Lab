"""DarkAIs-ORB-Lab — 100% Automated Faceless Bot Video Generator.

Uses:
  - edge-tts (Microsoft Neural Voice, €0) for narration + SRT timing
  - Playwright Chromium to record smooth HD live walkthrough of DarkAIs-ORB-Lab
  - FFmpeg to mux narration, burn crisp subtitles, and export:
      * docs/demo.mp4         (720p H.264 with AI voiceover & subtitles)
      * docs/demo-preview.gif (lightweight auto-playing preview for GitHub README)

Educational & research purposes only — not investment advice.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import subprocess
import tempfile
from pathlib import Path

import edge_tts
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
SITE_URL = "https://karidasd.github.io/DarkAIs-ORB-Lab/"

VOICES = {
    "en": ["en-US-AndrewMultilingualNeural", "en-US-GuyNeural", "en-US-AriaNeural"],
    "el": ["el-GR-NestorasNeural", "el-GR-AthinaNeural"],
}

SCENES = {
    "en": [
        ("hero", "Manual day trading is dead. Systematic trading lives and reigns. Staring at charts for hours clicking buy and sell by hand is over."),
        ("thesis", "Three reasons manual traders blow up: emotions break rules, nine-to-five jobs clash with market opens, and one human can only watch one chart."),
        ("orb", "Meet DarkAIs ORB Lab, 100 percent open-source. Test Opening Range Breakouts on Gold and Nasdaq with strict one-R risk, kill-switches, and realistic losing months."),
        ("prop", "Run one thousand Monte Carlo paths against FTMO and Apex drawdown rules before risking a single dollar."),
        ("mixer", "Compare one Gold strategy against an army of twenty-five uncorrelated bots slashing drawdowns in choppy markets."),
        ("code", "Export non-repainting Pine Script v5, Python, and NinjaScript code for free, with zero paid bundles. Educational research only. Link in the description."),
    ],
    "el": [
        ("hero", "Το χειροκίνητο day trading πέθανε. Το αλγοριθμικό trading ζει και βασιλεύει. Οι ώρες μπροστά στην οθόνη πατώντας κλικ με το χέρι τελείωσαν."),
        ("thesis", "Τρεις λόγοι που καίγονται οι λογαριασμοί: τα συναισθήματα σπάνε τους κανόνες, το ωράριο συγκρούεται με τα ανοίγματα, και ένας άνθρωπος βλέπει μόνο μία οθόνη."),
        ("orb", "Αυτό είναι το DarkAIs ORB Lab, εκατό τοις εκατό ανοιχτός κώδικας. Δοκίμασε Opening Range Breakouts σε Χρυσό και Nasdaq με αυστηρό ένα R ρίσκο και ρεαλιστικούς κόκκινους μήνες."),
        ("prop", "Τρέξε χίλιες διαδρομές Monte Carlo για Prop Firms πριν ρισκάρεις ούτε ένα ευρώ."),
        ("mixer", "Δες πώς ένας στρατός είκοσι πέντε ασυσχέτιστων bots τσακίζει το drawdown σε δύσκολες αγορές."),
        ("code", "Πάρε δωρεάν κώδικα Pine Script, Python και NinjaScript, χωρίς πακέτα και συνδρομές. Μόνο για εκπαιδευτική έρευνα. Ο σύνδεσμος στην περιγραφή."),
    ],
}


def run_cmd(cmd: list[str]) -> None:
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"Command failed ({' '.join(cmd)}):\n{res.stderr[-1200:]}")


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
        text=True,
    )
    return float(json.loads(out)["format"]["duration"])


def fmt_srt_time(sec: float) -> str:
    ms = int(round(sec * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


async def synth_one(text: str, mp3: Path, lang: str) -> str:
    voices = VOICES[lang]
    for attempt in range(4):
        voice = voices[attempt % len(voices)]
        try:
            comm = edge_tts.Communicate(text, voice=voice, rate="+4%")
            await comm.save(str(mp3))
            if mp3.exists() and mp3.stat().st_size > 1000:
                return f"edge-tts:{voice}"
        except Exception as exc:
            wait = 2 * (attempt + 1)
            print(f"edge-tts attempt {attempt + 1} ({voice}) failed: {exc} -> retrying in {wait}s")
            await asyncio.sleep(wait)

    # Guaranteed fallback via gTTS if Microsoft throttles the runner IP
    from gtts import gTTS

    gTTS(text=text, lang=lang, slow=False).save(str(mp3))
    return "gTTS"


async def synth_scenes(lang: str, work: Path) -> list[dict]:
    results = []
    for idx, (key, text) in enumerate(SCENES[lang], start=1):
        mp3 = work / f"scene_{idx:02d}_{key}.mp3"
        src = await synth_one(text, mp3, lang)
        dur = probe_duration(mp3)
        results.append({"key": key, "text": text, "audio": mp3, "duration": dur})
        print(f"Synthesized {key}: {dur:.2f}s ({src})")
        await asyncio.sleep(1.0)
    return results


async def perform_scene(page, key: str, duration: float, lang: str) -> None:
    """Drive the live web app smoothly during the exact duration of this voiceover segment."""
    if key == "hero":
        if lang == "el":
            await page.click("#btn-el")
        await page.evaluate("window.scrollTo({top: 0, behavior: 'instant'})")
        await asyncio.sleep(max(1.0, duration * 0.55))
        await page.evaluate("window.scrollBy({top: 260, behavior: 'smooth'})")
        await asyncio.sleep(max(0.5, duration * 0.45))

    elif key == "thesis":
        await page.evaluate("document.querySelector('.thesis-banner')?.scrollIntoView({behavior: 'smooth', block: 'center'})")
        await asyncio.sleep(max(1.0, duration * 0.55))
        await page.evaluate("window.scrollBy({top: 260, behavior: 'smooth'})")
        await asyncio.sleep(max(0.5, duration * 0.45))

    elif key == "orb":
        await page.evaluate("window.scrollTo({top: 380, behavior: 'smooth'})")
        await asyncio.sleep(max(0.8, duration * 0.3))
        await page.click("button:has-text('New 1-Year Path'), button:has-text('Νέα Διαδρομή')")
        await asyncio.sleep(max(0.8, duration * 0.35))
        await page.evaluate("window.scrollBy({top: 340, behavior: 'smooth'})")
        await asyncio.sleep(max(0.5, duration * 0.35))

    elif key == "prop":
        await page.click("button[data-view='prop']")
        await page.evaluate("window.scrollTo({top: 330, behavior: 'smooth'})")
        await asyncio.sleep(max(0.8, duration * 0.45))
        await page.click("#view-prop button.btn-primary")
        await asyncio.sleep(max(0.8, duration * 0.55))

    elif key == "mixer":
        await page.click("button[data-view='mixer']")
        await page.evaluate("window.scrollTo({top: 330, behavior: 'smooth'})")
        await asyncio.sleep(max(0.8, duration * 0.45))
        await page.fill("#mix-n", "25")
        await page.dispatch_event("#mix-n", "input")
        await asyncio.sleep(max(0.8, duration * 0.55))

    elif key == "code":
        await page.click("button[data-view='code']")
        await page.evaluate("window.scrollTo({top: 330, behavior: 'smooth'})")
        await asyncio.sleep(max(0.8, duration * 0.4))
        await page.click(".code-tab:nth-child(2)")
        await asyncio.sleep(max(0.6, duration * 0.3))
        await page.click(".code-tab:nth-child(1)")
        await asyncio.sleep(max(0.6, duration * 0.3))


async def record_browser(scenes: list[dict], work: Path, lang: str, width: int = 1280, height: int = 720) -> Path:
    vid_dir = work / f"video_raw_{width}x{height}"
    vid_dir.mkdir(exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(
            viewport={"width": width, "height": height},
            record_video_dir=str(vid_dir),
            record_video_size={"width": width, "height": height},
        )
        page = await context.new_page()
        await page.goto(SITE_URL, wait_until="networkidle", timeout=45000)
        await asyncio.sleep(0.8)

        for sc in scenes:
            await perform_scene(page, sc["key"], sc["duration"] + 0.35, lang)

        await asyncio.sleep(0.6)
        video_path = Path(await page.video.path())
        await context.close()
        await browser.close()
    return video_path


def build_audio_and_srt(scenes: list[dict], work: Path) -> tuple[Path, Path]:
    # Concatenate per-scene mp3s with 0.35s silence gap between scenes
    silence = work / "sil.mp3"
    run_cmd(["ffmpeg", "-y", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "0.35", "-q:a", "4", str(silence)])

    concat_list = work / "concat.txt"
    lines = []
    srt_lines = []
    cursor = 0.0
    for idx, sc in enumerate(scenes, start=1):
        lines.append(f"file '{sc['audio'].as_posix()}'")
        lines.append(f"file '{silence.as_posix()}'")
        start = cursor
        end = cursor + sc["duration"]
        srt_lines.append(f"{idx}\n{fmt_srt_time(start)} --> {fmt_srt_time(end)}\n{sc['text']}\n")
        cursor = end + 0.35

    concat_list.write_text("\n".join(lines), encoding="utf-8")
    srt_path = work / "captions.srt"
    srt_path.write_text("\n".join(srt_lines), encoding="utf-8")

    narration = work / "narration.mp3"
    run_cmd(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-c:a", "libmp3lame", "-ar", "24000", "-ac", "1", "-b:a", "128k", str(narration)])
    return narration, srt_path


async def main() -> None:
    parser = argparse.ArgumentParser(description="Generate automated DarkAIs-ORB-Lab bot video")
    parser.add_argument("--lang", choices=["en", "el"], default="en")
    parser.add_argument("--format", choices=["16x9", "9x16", "both"], default="both")
    args = parser.parse_args()

    DOCS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        scenes = await synth_scenes(args.lang, work)
        narration, srt_path = build_audio_and_srt(scenes, work)
        srt_escaped = srt_path.as_posix().replace(":", "\\:")

        if args.format in ("16x9", "both"):
            raw_16x9 = await record_browser(scenes, work, args.lang, 1280, 720)
            out_mp4 = DOCS / "demo.mp4"
            sub_style = "FontName=DejaVu Sans,FontSize=17,PrimaryColour=&H00FFFFFF,OutlineColour=&H00080C18,BackColour=&H88050814,BorderStyle=3,Outline=1,Shadow=0,MarginV=24"
            run_cmd([
                "ffmpeg", "-y", "-i", str(raw_16x9), "-i", str(narration),
                "-vf", f"subtitles='{srt_escaped}':force_style='{sub_style}'",
                "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart",
                str(out_mp4),
            ])
            print(f"Created {out_mp4} ({out_mp4.stat().st_size / 1_048_576:.2f} MB)")

            out_gif = DOCS / "demo-preview.gif"
            palette = work / "palette.png"
            vf_base = "setpts=0.55*PTS,fps=8,scale=720:-1:flags=lanczos"
            run_cmd(["ffmpeg", "-y", "-t", "28", "-i", str(out_mp4), "-vf", f"{vf_base},palettegen=max_colors=96", str(palette)])
            run_cmd(["ffmpeg", "-y", "-t", "28", "-i", str(out_mp4), "-i", str(palette), "-lavfi", f"{vf_base}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3", str(out_gif)])
            print(f"Created {out_gif} ({out_gif.stat().st_size / 1_048_576:.2f} MB)")

        if args.format in ("9x16", "both"):
            # Mobile 430x764 viewport scaled to crisp 1080x1920 for IG Reels & YT Shorts
            raw_9x16 = await record_browser(scenes, work, args.lang, 430, 764)
            out_short = DOCS / "short.mp4"
            sub_vert = "FontName=DejaVu Sans,FontSize=15,PrimaryColour=&H00FFFFFF,OutlineColour=&H00080C18,BackColour=&H99050814,BorderStyle=3,Outline=1,Shadow=0,MarginV=52"
            run_cmd([
                "ffmpeg", "-y", "-i", str(raw_9x16), "-i", str(narration),
                "-vf", f"scale=1080:1920:flags=lanczos,subtitles='{srt_escaped}':force_style='{sub_vert}'",
                "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart",
                str(out_short),
            ])
            print(f"Created {out_short} ({out_short.stat().st_size / 1_048_576:.2f} MB)")


if __name__ == "__main__":
    asyncio.run(main())
