import { AudioClient } from './audio/client.js?v=17';
import { factory, validatePatch } from './presets.js';
import { specs, fromUnit, toUnit } from './parameters.js';
const $=id=>document.getElementById(id);
window.addEventListener('error',e=>{ $('status').textContent=$('keyStatus').textContent='UI error: '+e.message; });
let patch=structuredClone(factory[0]), octave=48, hold=false, serial=0;
const held=new Map(), pointers=new Map(), sliders=new Map();
let last=0;
let starting=null;
$('keys').addEventListener('contextmenu',e=>e.preventDefault());
$('keys').addEventListener('selectstart',e=>e.preventDefault());
const audio=new AudioClient(s=>{if(s.type==='error'){error(s.message);return;}if(s.type==='state'&&!$('status').textContent.startsWith('DSP:')&&performance.now()-last>250){last=performance.now();$('status').textContent='Audio on · '+s.voices+' voices · '+audio.context.sampleRate+' Hz';$('keyStatus').textContent=$('status').textContent;}});
async function start(){if(starting)return starting;starting=(async()=>{if(!audio.node){await audio.start();audio.send({type:'patch',patch});audio.send({type:'diagnostic',value:diagnostic});audio.send({type:'voiceLimit',value:voiceLimit});}else await audio.start();$('start').textContent='Audio enabled';$('status').textContent='Audio '+audio.context.state+' · '+audio.context.sampleRate+' Hz';$('keyStatus').textContent=$('status').textContent;})();try{await starting;}finally{starting=null;}}
function error(e){$('status').textContent=$('keyStatus').textContent=String(e?.message||e);}
$('start').onclick=()=>start().catch(error);
function panic(){audio.send({type:'panic'});held.clear();pointers.clear();document.querySelectorAll('.key').forEach(k=>k.classList.remove('active'));}
function apply(p){pendingParams.clear();panic();patch=structuredClone(p);audio.send({type:'patch',patch});for(const [k,{input,out}] of sliders){input.value=toUnit(k,patch.params[k]);out.textContent=displayValue(k,patch.params[k]);}try{syncArp();}catch(e){error(e);}}
factory.forEach((p,i)=>$('preset').add(new Option(p.name,i)));
$('preset').onchange=()=>apply(factory[+$('preset').value]);
const pendingParams=new Map();let paramTimer=null;
function queueParam(k,v){pendingParams.set(k,v);if(paramTimer===null)paramTimer=setTimeout(()=>{paramTimer=null;for(const [k,v] of pendingParams)audio.send({type:'param',k,v});pendingParams.clear();},33);}
const editable=new Map([['grit','Grit'],['analog','Analog'],['envAmount','Filter envelope amount'],['filterA','Attack'],['filterD','Decay'],['filterS','Sustain'],['filterR','Release'],["wave1","Oscillator 1 waveform"],["wave2","Oscillator 2 waveform"],["osc1Octave","Oscillator 1 octave"],["osc2Octave","Oscillator 2 octave"],["osc1Fine","Oscillator 1 fine"],["osc2Fine","Oscillator 2 fine"],["osc1Tune","Oscillator 1 semitones"],["osc2Tune","Oscillator 2 semitones"],["filterModel","Filter model"],["hpf","High-pass filter"],["bassBoost","Bass boost"],['enableJuno','Juno-106 ON'],['enableP6','Polysix ON'],['enableP5','Prophet-5 ON'],['levelJuno','Juno-106 level'],['levelP6','Polysix level'],['levelP5','Prophet-5 level'],['voiceMode','Voice mode'],['characterToggle','Exclusive character'],['mix1','Oscillator 1'],['mix2','Oscillator 2'],['mixSub','Sub'],['cutoff','Cutoff'],['resonance','Resonance'],['ampA','Attack'],['ampD','Decay'],['ampS','Sustain'],['ampR','Release'],['analogDetune','Age Drift'],['chorusMix','Chorus'],['delayMix','Delay'],['reverbMix','Reverb'],['tone','Tone'],['volume','Volume'],['arpRate','Tempo'],['arpGate','Gate'],['arpSwing','Swing'],['arpChance','Chance'],['arpEvolve','Evolve']]);
const groups=[
 ['Voice & circuit',/^(level|enable|character|analog|grit|voiceMode|width)/],
 ['Oscillators',/^(osc|wave|mix|subOct|pw|sync|polyMod|tune)/],
 ['Filter',/^(hpf|bassBoost|cutoff|resonance|filterModel|envAmount)/],
 ['Filter envelope',/^filter[ADSR]$/],
 ['Amplitude envelope',/^amp[ADSR]$/],
 ['LFO & modulation',/^(lfo|bend|mod$)/],
 ['Effects',/^(chorus|delay|reverb|phase)/],
 ['Master',/^(tone|volume)/],
 ['Arpeggiator',/^arp/],
 ['Automation',/^auto/],
 ['Legacy sequencer',/^seqStep/]
];
const seen=new Set();
const choices={wave1:['Saw','Triangle','Pulse','Square','Pulse (alt)','Sine'],wave2:['Saw','Triangle','Pulse','Square','Pulse (alt)','Sine'],filterModel:['Native','Roland','SSM','Curtis','MS-20','SEM','Ladder','Comb'],bassBoost:['OFF','ON']};
function displayValue(k,v){if(choices[k])return choices[k][Math.round(v)];if(k==='osc1Fine'||k==='osc2Fine')return Math.round(v*100)+' cents';if(k==='voiceMode')return ['MONO','UNISON','POLY'][Math.round(v)];if(/^(enableJuno|enableP6|enableP5|characterToggle)$/.test(k))return v>=.5?'ON':'OFF';return k==='arpRate'?Math.round(v*15)+' BPM':Number(v).toFixed(2);}
function addGroup(name,keys){if(!keys.length)return;const group=document.createElement('div');group.className='control-group';if(name==='Arpeggiator')group.id='arpSection';const heading=document.createElement('h2');heading.textContent=name;group.append(heading);const grid=document.createElement('div');grid.className='controls';group.append(grid);$('controls').append(group);
for(const k of keys){seen.add(k);const label=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');const active=editable.has(k);label.textContent=editable.get(k)||k.replace(/([a-z])([A-Z])/g,'$1 $2');label.className=active?'':'locked';input.type='range';input.min=0;input.max=1;input.step=choices[k]?1/(choices[k].length-1):/^(osc[12]Octave)$/.test(k)?0.25:/^(enableJuno|enableP6|enableP5|characterToggle)$/.test(k)?1:(k==='voiceMode' ? 0.5 : 0.001);input.disabled=!active;input.setAttribute('aria-label',label.textContent+(active?'':' (desktop control)'));label.append(input,out);grid.append(label);sliders.set(k,{input,out});if(active)input.oninput=()=>{const raw=fromUnit(k,+input.value);const v=choices[k]||/^(osc[12]Octave)$/.test(k)?Math.round(raw):raw;patch.params[k]=v;out.textContent=displayValue(k,v);if(/^(enableJuno|enableP6|enableP5)$/.test(k)&&v>=.5&&patch.params.characterToggle>=.5){for(const other of ['enableJuno','enableP6','enableP5'])if(other!==k){patch.params[other]=0;const s=sliders.get(other);s.input.value=0;s.out.textContent='OFF';queueParam(other,0);}}if(k==='arpRate')patch.arp.rate=v;if(!['arpGate','wave1','wave2','filterModel'].includes(k))queueParam(k,v);};if(['arpGate','wave1','wave2','filterModel'].includes(k))input.onchange=()=>queueParam(k,patch.params[k]);}}
for(const [name,re] of groups)addGroup(name,Object.keys(specs).filter(k=>!seen.has(k)&&re.test(k)));
addGroup('Other parameters',Object.keys(specs).filter(k=>!seen.has(k)));
const arpPanel=document.createElement('div');arpPanel.className='control-group';arpPanel.innerHTML='<h2>Arpeggiator performance</h2><div class="bar"><button id="arpOn">ARP off</button><label>Mode<select id="arpMode"><option>up</option><option>down</option><option>pendulum</option><option>random</option><option>played</option><option>walk</option></select></label><label>Octaves<select id="arpRange"><option>1</option><option>2</option><option>3</option><option>4</option></select></label><label>Division<select id="arpDivision"><option value="4">1/4</option><option value="8">1/8</option><option value="16">1/16</option><option value="32">1/32</option></select></label><label>Timing<select id="arpTiming"><option>straight</option><option>dotted</option><option>triplet</option></select></label></div><small>Use keyboard Hold to latch notes.</small>'; const arpGroup=$('arpSection');arpPanel.querySelector('h2')?.remove();arpPanel.className='arp-performance';arpPanel.style.marginBottom='16px';if(arpGroup)arpGroup.insertBefore(arpPanel,arpGroup.querySelector('.controls'));else $('controls').append(arpPanel);
function syncArp(){const a=patch.arp||{on:false,mode:'up',range:1,division:16,timing:'straight'};$('arpOn').textContent=a.on?'ARP on':'ARP off';$('arpOn').classList.toggle('active',!!a.on);$('arpMode').value=a.mode;$('arpRange').value=a.range;$('arpDivision').value=a.division;$('arpTiming').value=a.timing||'straight';}
function arpChange(value){Object.assign(patch.arp,value);audio.send({type:'arp',value});syncArp();}
$('arpOn').onclick=()=>arpChange({on:!patch.arp.on,clock:'internal'});
for(const [id,k,num] of [['arpMode','mode',false],['arpRange','range',true],['arpDivision','division',true],['arpTiming','timing',false]])$(id).onchange=()=>arpChange({[k]:num?+$(id).value:$(id).value});
const extra=document.createElement('div');extra.className='control-group locked';extra.innerHTML='<h2>Desktop performance editors</h2><div class="bar"><button disabled>External MIDI clock</button><button disabled>Automation editor</button><button disabled>MIDI settings</button></div>'; $('controls').append(extra);
function keys(){panic();$('keys').replaceChildren();$('oct').textContent='C'+(octave/12-1);for(let n=0;n<13;n++){const note=octave+n,b=document.createElement('button');b.className='key'+([1,3,6,8,10].includes(n)?' black':'');b.textContent=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B','C'][n];$('keys').append(b);
b.onpointerdown=async e=>{e.preventDefault();b.setPointerCapture(e.pointerId);const id='touch'+(++serial);if(hold&&held.has(note)){audio.send({type:'off',id:held.get(note)});held.delete(note);b.classList.remove('active');return;}pointers.set(e.pointerId,{id,note,b});try{await start();if(!pointers.has(e.pointerId))return;held.set(note,id);b.classList.add('active');audio.send({type:'on',id,note,velocity:.8});}catch(err){error(err);}};
const release=e=>{const p=pointers.get(e.pointerId);if(!p)return;pointers.delete(e.pointerId);if(!hold){audio.send({type:'off',id:p.id});held.delete(p.note);p.b.classList.remove('active');}};b.onpointerup=release;b.onpointercancel=release;b.onlostpointercapture=release;
}}
$('down').onclick=()=>{octave=Math.max(24,octave-12);keys();};$('up').onclick=()=>{octave=Math.min(84,octave+12);keys();};
$('hold').onclick=()=>{hold=!hold;$('hold').textContent=hold?'Hold on':'Hold off';$('hold').classList.toggle('active',hold);if(!hold)panic();};$('panic').onclick=panic;
document.addEventListener('visibilitychange',()=>{if(document.hidden)panic();});
$('save').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(patch,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='sf-poly-lite.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('load').onclick=()=>$('file').click();$('file').onchange=async()=>{try{const raw=JSON.parse(await $('file').files[0].text());const p=validatePatch(raw);if(['straight','dotted','triplet'].includes(raw.arp?.timing))p.arp.timing=raw.arp.timing;apply(p);$('preset').selectedIndex=-1;}catch(e){error(e);}finally{$('file').value='';}};
let voiceLimit=6;try{const saved=Number(localStorage.getItem('sf-poly-voice-limit'));if([3,6,9,12].includes(saved))voiceLimit=saved;}catch(e){}
const polyPanel=document.createElement('div');polyPanel.className='control-group';polyPanel.innerHTML='<h2>Polyphony limit</h2><div class="bar"><label>Maximum voices <select id="voiceLimit"><option>3</option><option>6</option><option>9</option><option>12</option></select></label></div><small>Device performance setting. Changing it releases all notes and clears effect tails.</small>';$('controls').prepend(polyPanel);$('voiceLimit').value=voiceLimit;$('voiceLimit').onchange=()=>{voiceLimit=Number($('voiceLimit').value);panic();audio.send({type:'voiceLimit',value:voiceLimit});try{localStorage.setItem('sf-poly-voice-limit',String(voiceLimit));}catch(e){}};
const diagnostic={};
const diag=document.createElement('div');diag.className='control-group';diag.innerHTML='<h2>Diagnostic bypass (temporary)</h2><small>Checked = bypassed. Preset values are unchanged. Release notes before switching.</small><div class="bar"></div>';for(const [k,name] of [['lfo','LFO'],['drift','Analog drift'],['chorus','Chorus'],['delay','Delay'],['reverb','Reverb'],['phaser','Phaser']]){const label=document.createElement('label'),box=document.createElement('input');box.type='checkbox';label.append(box,document.createTextNode(' '+name));diag.querySelector('.bar').append(label);box.onchange=()=>{diagnostic[k]=box.checked;audio.send({type:'diagnostic',value:{...diagnostic}});};}$('controls').prepend(diag);
keys();apply(patch);
