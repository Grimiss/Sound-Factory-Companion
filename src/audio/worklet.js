import { SynthEngine } from "./engine.js?v=17";
class SFPolyProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.engine = new SynthEngine(sampleRate);
    this.blocks = 0;
    this.port.onmessage = ({ data }) => {
      if (data.type === "snapshot") {
        this.port.postMessage({
          type: "snapshot",
          id: data.id,
          state: this.engine.snapshot(),
        });
      } else if (data.type === "panic" || data.type === "patch" || data.type === "diagnostic" || data.type === "voiceLimit")
        this.engine.handle(data);
      else this.engine.schedule(data);
    };
  }
  process(inputs, outputs) {
    const out = outputs[0];
    if (out.length < 2) return true;
    try { this.engine.render(out[0], out[1]); } catch(e) { if(!this.reported){this.reported=true;this.port.postMessage({type:"error",message:"DSP: "+e.message});} return true; }
    if (++this.blocks % 192 === 0) {
      const e = this.engine;
      this.port.postMessage({
        type: "state",
        arpVisualTick: e.arpVisualTick,
        arpVisualPosition: e.arpVisualPosition,
        arpVisualCount: e.arpVisualCount,
        arpPlaying: e.music.arp.on && e.arpVisualCount > 0 && (e.music.arp.clock!=="midi" || e.frame<e.arpSyncUntil),
        arpSyncReady: e.frame < e.arpSyncUntil,
        seqIndex: e.seqIndex,
        seqPlaying: e.seqPlaying,
        autoPlaying: e.autoPlaying,
        autoRecording: e.autoRecording,
        voices: e.voices.filter((v) => v.amp.stage).length,
      });
    }
    return true;
  }
}
registerProcessor("sf-poly", SFPolyProcessor);
