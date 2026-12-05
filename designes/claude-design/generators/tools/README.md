# Render-check tools (copied from the session scratchpad so later sessions can reuse them)

1. Generate a component: `python3 -I ../<gen>.py <out.dc.html> <generators dir>`
2. Static HTML per state (light + dark):
   - components whose states are `is_<state>` flags: `python3 -I render2.py <comp.dc.html> <outdir> <rootclass>`
   - components with real `renderVals()` logic (e.g. S01v12/S02v12): `node render3.js <comp.dc.html> <outdir>`
3. Screenshots (absolute path!): `node shot.js <absolute outdir>` → one PNG per HTML (402×874).
4. Contact sheet with PIL, then look at the PNGs before publishing.
The logo image is a canvas blob, so it shows as alt text in local renders; that is expected.
