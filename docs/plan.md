# Companion development plan

Android first, iOS later; browser prototype first. Free, offline-first, no ads or accounts.

Modules: Field Recorder, SPS-9000 Lite, DSM9 Lite, SF Poly 12 Lite, mikroSEQ Lite, Audio Player.

First milestone: reuse the public standalone SF Poly engine and preset format unchanged, simplify UI, benchmark on tablet, then optimize. Preserve hidden parameters. Verify desktop import and sound parity before claiming compatibility. Do not copy private desktop source into this public repository.

Initial audit: existing AudioWorklet renders sample by sample, has 12 voices, and posts full parameter state every 16 blocks. Profile per-sample math, allocation, effects and UI message handling. These are candidates, not measured bottlenecks.
