#!/usr/bin/env python3
import json, subprocess, sys, os, time
base = os.path.expanduser('~/workspace/noryx-studio')
data = json.load(open(os.path.join(base, 'narration-scripts.json')))
outdir = os.path.join(base, 'public', 'narration')
os.makedirs(outdir, exist_ok=True)
log = open(os.path.join(base, 'narration-log.txt'), 'w')
for seg in data['segments']:
    out = os.path.join(outdir, seg['file'])
    if os.path.exists(out) and os.path.getsize(out) > 10000:
        # verify duration still
        r = subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0', out], capture_output=True, text=True)
        print(f"SKIP {seg['file']} {r.stdout.strip()}s", flush=True)
        log.write(f"{seg['id']},{seg['file']},{r.stdout.strip()},skipped\n"); log.flush()
        continue
    ok = False
    for attempt in range(3):
        r = subprocess.run(['/opt/hatch/bin/tts','speak','--text', seg['text'], '--voice', data['voice'], '--language','es','--output', out], capture_output=True, text=True, timeout=180)
        if r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 5000:
            ok = True; break
        print(f"RETRY {seg['file']} attempt {attempt+1}: {r.stdout[:200]} {r.stderr[:200]}", flush=True)
        time.sleep(2)
    if not ok:
        print(f"FAILED {seg['file']}", flush=True); log.write(f"{seg['id']},{seg['file']},,FAILED\n"); log.flush(); continue
    r = subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0', out], capture_output=True, text=True)
    dur = r.stdout.strip()
    print(f"OK {seg['file']} {dur}s", flush=True)
    log.write(f"{seg['id']},{seg['file']},{dur},ok\n"); log.flush()
log.close()
print("DONE")
