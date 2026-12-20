import {element, fetchJSON, get, initTheme, setStatus} from './common.mjs';
import {axisBounds, nearest, statistics, DAY, SOURCES, durationLabel, endpoints, entityCode, extractEntities, extractEvents, extractSignals, parseWindow, searchEndpoint, shareHref, sourceLabel} from './model.mjs?v=axis';

initTheme();
const PAGE = 35;
const format = new Intl.NumberFormat('en-CA', {maximumFractionDigits:2});

const utcText = seconds => new Date(seconds * 1000).toISOString().slice(0,16).replace('T',' ');
const shortUTC = seconds => utcText(seconds).slice(5);
const dayText = ms => new Date(ms).toISOString().slice(0,10);
let historyRequest, finderRequest, current;
let radarRequest;
const toolRoot = new URL(document.body.dataset.toolRoot, location.href);
let eventLimit = PAGE;
const chartInfo = new WeakMap();
const charts = new ResizeObserver(entries => {
  for (const {target} of entries) {
    const model = chartInfo.get(target);
    if (model) paint(target, model);
  }
});

function timeDefaults(days=7) {
  const today = Date.now();
  return {from:dayText(today - (days-1) * DAY * 1000),through:dayText(today)};
}

function fillForm({type,code,from,through}) {
  get('type').value = type;
  get('code').value = code;
  get('from').value = from;
  get('through').value = through;
  updateCodeHint();
}

function syncRegion() {
  const picker = get('region-picker');
  const region = get('type').value === 'region' ? entityCode('region',get('code').value) : '';
  picker.value = [...picker.options].some(option => option.value === region) ? region : '';
}

function updateCodeHint() {
  syncRegion();
  get('code').placeholder = {country:'CA',region:'Use the region finder',asn:'AS812'}[get('type').value] || '';
}

const left = 85;
const rightMargin = 10;
const number = new Intl.NumberFormat('en-CA',{maximumFractionDigits:5});

function paint(canvas, model) {
  const {series,window,events,low,high,selected}=model;
  const {width,height}=canvas.getBoundingClientRect();
  if (!width || !height) return;
  const ratio=Math.min(devicePixelRatio || 1,2);
  canvas.width=Math.round(width*ratio);
  canvas.height=Math.round(height*ratio);
  const ctx=canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(ratio,ratio);
  const style=getComputedStyle(document.documentElement);
  const top=12,right=width-rightMargin,bottom=height-32;
  const {minimum,maximum,intervals}=axisBounds(low,high,get('zoom').checked);
  const x=t=>left+(t-window.from)*(right-left)/(window.until-window.from);
  const y=v=>bottom-(v-minimum)*(bottom-top)/(maximum-minimum);
  ctx.fillStyle='#d0863b35';
  for(const event of events){
    const start=Math.max(window.from,event.start),end=Math.min(window.until,event.start+event.duration);
    if(end>start)ctx.fillRect(x(start),top,Math.max(1,x(end)-x(start)),bottom-top);
  }
  ctx.font='12px system-ui';
  ctx.textBaseline='middle';
  ctx.strokeStyle=style.getPropertyValue('--line');
  ctx.fillStyle=style.getPropertyValue('--muted');
  ctx.textAlign='right';
  for(let i=0;i<=intervals;i++){
    const fraction=i/intervals;
    const amount=minimum+(maximum-minimum)*fraction,row=y(amount);
    ctx.beginPath();ctx.moveTo(left,row);ctx.lineTo(right,row);ctx.stroke();
    ctx.fillText(number.format(amount),left-7,row,left-9);
  }
  const ticks=width>650?5:width>410?3:2;
  for(let i=0;i<ticks;i++){
    const t=window.from+i/(ticks-1)*(window.until-window.from);
    ctx.textAlign=i===0?'left':i===ticks-1?'right':'center';
    ctx.fillText(shortUTC(t),x(t),height-13);
  }
  ctx.strokeStyle=ctx.fillStyle=style.getPropertyValue('--accent');
  ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';
  ctx.beginPath();
  series.samples.forEach((point,i)=>{
    if(point.v===null)return;
    if(series.samples[i-1]?.v!=null)ctx.lineTo(x(point.t),y(point.v));
    else {
      ctx.moveTo(x(point.t),y(point.v));
      if(series.samples[i+1]?.v==null)ctx.fillRect(x(point.t)-2,y(point.v)-2,4,4);
    }
  });
  ctx.stroke();
  ctx.strokeStyle=style.getPropertyValue('--ink');
  ctx.setLineDash([4,4]);ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(x(selected),top);ctx.lineTo(x(selected),bottom);ctx.stroke();
  const point=nearest(series,selected);
  if(point?.v!=null){
    ctx.beginPath();ctx.arc(x(point.t),y(point.v),5,0,2*Math.PI);ctx.fill();
  }
}

// The overview and detailed charts share a single selection and identical gap handling.
function overview(series, lowest, high, last, window, titleId) {
  const {label,unit} = SOURCES[series.source];
  const box = element('article');
  box.dataset.source = series.source;
  const svg = name => document.createElementNS('http://www.w3.org/2000/svg',name);
  const trace = svg('svg'), line = svg('path'), marker = svg('line');
  trace.setAttribute('aria-hidden','true');
  trace.setAttribute('viewBox','0 0 280 44');
  trace.setAttribute('preserveAspectRatio','none');
  const x = t => 2 + (t-window.from)*276/(window.until-window.from);
  const floor = Math.min(lowest.v,0);
  const y = v => 41 - (v-floor)*38/(Math.max(high,0)-floor || 1);
  // Each new run starts with M, so gaps stay blank, even at small sizes.
  const segments = [];
  series.samples.forEach((sample,i,samples) => {
    if (sample.v === null) return;
    const start = samples[i-1]?.v == null;
    segments.push((start?'M':'L')+x(sample.t).toFixed(3)+' '+y(sample.v).toFixed(3));
    if (start && samples[i+1]?.v == null) segments.push('h0');
  });
  line.setAttribute('d',segments.join(' '));
  marker.setAttribute('y1','0');
  marker.setAttribute('y2','44');
  trace.append(line,marker);
  const value = element('strong');
  const time = element('small');
  const actions = element('div',undefined,'actions');
  const controls = [ ['Low',lowest], ['Last',last] ].map(([text,point]) => {
    const button = element('button',text);
    button.type = 'button';
    button.title = utcText(point.t)+' UTC';
    button.setAttribute('aria-label',text+' reading for '+label);
    button.onclick = () => inspect(point.t);
    actions.append(button);
    return {button,point};
  });
  const link = element('a','Chart ↓');
  link.href = '#'+titleId;
  link.setAttribute('aria-label',label+' chart');
  actions.append(link);
  box.append(element('h4',label),trace,value,element('small',unit),time,actions);
  get('readouts').append(box);
  return (selected,point) => {
    marker.setAttribute('x1',x(selected));
    marker.setAttribute('x2',x(selected));
    value.textContent = point?.v == null ? 'No reading' : number.format(point.v);
    time.textContent = point ? utcText(point.t)+' UTC' : 'Outside sample range';
    for (const item of controls) item.button.setAttribute('aria-pressed',String(item.point.t===selected));
  };
}

function inspect(time){
  get('selection-time').textContent = utcText(time)+' UTC';
  for(const canvas of document.querySelectorAll('#signals canvas')){
    const model=chartInfo.get(canvas);
    const {series,slider,readout,median}=model;
    model.selected=time;
    const point=nearest(series,time);
    const index=Math.round((time-series.samples[0].t)/series.step);
    slider.value=String(Math.max(0,Math.min(series.samples.length-1,index)));
    const actual=point?.t??time;
    let text=utcText(actual)+' UTC · ';
    if(point?.v==null)text+='No measurement here';
    else {
      text+=number.format(point.v)+' '+SOURCES[series.source].unit;
      if(median>0){
        const change=100*(point.v-median)/median;
        text+=change===0?' · At the window median':' · '+format.format(Math.abs(change))+'% '+(change<0?'below':'above')+' the window median';
      }
    }
    model.updateOverview(time,point);
    readout.textContent=text;
    slider.setAttribute('aria-valuetext',text);
    paint(canvas,model);
  }
}

function seriesBox(series,window,events,index) {
  const article=element('article');
  const {label,detail,unit}=SOURCES[series.source];
  const known=series.samples.filter(p=>p.v!==null);
  const {lowest,high,median}=statistics(series.samples);
  const low=lowest.v;
  const heading=element('div',undefined,'signal-heading');
  const title = element('h4',label);
  title.id = 'signal-'+index;
  title.tabIndex = -1;
  const updateOverview = overview(series,lowest,high,known.at(-1),window,title.id);
  heading.append(title,element('p',detail));
  const summary=element('p','Window median '+number.format(median)+' · Lowest '+number.format(low)+' · Highest '+number.format(high));
  const jump=element('button','Inspect low · '+utcText(lowest.t)+' UTC');
  jump.type='button';
  jump.onclick=()=>inspect(lowest.t);
  const chart=element('canvas',undefined,'signal-canvas');
  chart.setAttribute('role','img');
  chart.setAttribute('aria-label',label+' over time in UTC, measured in '+unit+'. '+summary.textContent);
  const slider=element('input');
  slider.type='range';slider.min='0';slider.max=String(series.samples.length-1);slider.step='1';
  slider.setAttribute('aria-label','Inspect '+label+' by time');
  slider.oninput=()=>inspect(series.samples[Number(slider.value)].t);
  const readout=element('p',undefined,'reading');
  const pointAt=event=>{
    const rect=chart.getBoundingClientRect();
    const fraction=Math.max(0,Math.min(1,(event.clientX-rect.left-left)/(rect.width-left-rightMargin)));
    const time=window.from+fraction*(window.until-window.from);
    inspect(nearest(series,time)?.t??time);
  };
  chart.addEventListener('click',pointAt);
  chart.addEventListener('pointermove',event=>{if(event.pointerType==='mouse')pointAt(event);});
  const caption=element('p',known.length.toLocaleString()+' readings · '+(series.samples.length-known.length)+' missing slots · '+durationLabel(series.step)+' between samples · Last reading '+number.format(known.at(-1).v)+' at '+utcText(known.at(-1).t)+' UTC','chart-caption');
  const disclosure=element('details',undefined,'signal-table');
  disclosure.append(element('summary','All '+series.samples.length.toLocaleString()+' sample times and values'));
  disclosure.addEventListener('toggle',()=>{
    if(!disclosure.open||disclosure.querySelector('table'))return;
    const table=element('table'),head=element('thead'),titles=element('tr'),body=element('tbody');
    for(const text of ['Time UTC',unit]){
      const cell=element('th',text);cell.scope='col';titles.append(cell);
    }
    head.append(titles);
    for(const {t,v} of series.samples){
      const row=element('tr');
      row.append(element('td',utcText(t)),element('td',v===null?'Missing':String(v)));
      body.append(row);
    }
    table.append(head,body);disclosure.append(table);
  });
  const axis=element('strong','↑ '+unit+'   ·   Time in UTC →','axis-title');
  article.append(heading,summary,jump,axis,chart,slider,readout,caption,disclosure);
  chartInfo.set(chart,{updateOverview,series,window,low,high,median,slider,readout,selected:lowest.t,events:events.filter(e=>e.source===series.source)});
  charts.observe(chart);
  return article;
}

function drawEvents() {
  const source = get('screen').value;
  const filtered = current.events.filter(event => !source || event.source === source);
  const rows = filtered.slice(0,eventLimit).map(event => {
    const tr = element('tr');
    tr.append(element('td',sourceLabel(event.source)),element('td',utcText(event.start)),element('td',durationLabel(event.duration)));
    return tr;
  });
  if (!rows.length) {
    const tr = element('tr');
    const message = element('td',current.eventError ? 'Detection data unavailable.' : 'No detections in this selection. Measurement coverage can vary.','muted');
    message.colSpan = 3; tr.append(message); rows.push(tr);
  }
  get('events').replaceChildren(...rows);
  get('more').hidden = filtered.length <= eventLimit;
  get('event-detail').textContent = filtered.length ? `${Math.min(eventLimit,filtered.length)} shown of ${filtered.length}` : '';
}

function render(result) {
  current = result;
  get('comparison-region').value = '';
  get('comparison-link').hidden = true;
  get('result-title').textContent = result.events.find(item => item.name)?.name || result.signals.find(item=>item.name)?.name ||
    (result.values.type === 'asn' ? `AS${result.values.code}` : `${result.values.type} · ${result.values.code}`);
  get('provenance').textContent = `${result.values.from} to ${result.values.through} UTC · Georgia Tech IODA · Retrieved ${utcText(Date.now()/1000)} UTC`;
  get('dashboard').href = result.urls.dashboard;
  get('raw-events').href = result.urls.events;
  get('raw-signals').href = result.urls.signals;
  get('event-count').textContent = result.eventError ? 'Unavailable' : result.events.length.toLocaleString();
  get('signal-count').textContent = result.signalError ? 'Unavailable' : result.signals.length.toLocaleString();
  const days = Math.ceil((result.window.until - result.window.from)/DAY);
  get('days-count').textContent = days === 1 ? '1 day' : days+' days';
  const latest = result.signals.reduce((time,series) => series.samples.reduce((last,sample) =>
    sample.v === null ? last : Math.max(last,sample.t),time),0);
  if (latest) get('provenance').textContent += ' · Latest observed signal '+utcText(latest)+' UTC';
  get('share-status').hidden = true;
  get('share-fallback').hidden = true;
  get('report').hidden = false;
  charts.disconnect();
  get('readouts').replaceChildren();
  get('readings').hidden = !result.signals.length;
  get('signals').replaceChildren(...(result.signals.length ?
    result.signals.map((series,index)=>seriesBox(series,result.window,result.events,index)) :
    [element('p',result.signalError ? 'Signal data unavailable.' : 'No primary signal samples were returned for this selection.','muted')]));
  get('chart-controls').hidden=!result.signals.length;
  if(result.signals.length)inspect(statistics(result.signals[0].samples).lowest.t);
  const options = [...new Set(result.events.map(event=>event.source))];
  get('screen').replaceChildren(new Option('All signals',''),...options.map(source=>new Option(sourceLabel(source),source)));
  eventLimit = PAGE;
  drawEvents();
}

function errorText(error) {
  if (error.name === 'TimeoutError' || error instanceof TypeError) return 'IODA did not respond. Try again or use its dashboard.';
  if (error.status === 429) return 'IODA is limiting requests. Wait before trying again.';
  return error.message;
}

async function load() {
  const type = get('type').value, code = entityCode(type,get('code').value);
  if (!code) {
    const hints = {country:'Enter a two-letter country code like CA.',region:'Enter a numeric IODA region code. Use the finder to look it up.',asn:'Enter an autonomous system number such as AS812.'};
    setStatus(hints[type] || 'Choose a supported entity type.',true);
    return;
  }
  const from = get('from').value, through = get('through').value;
  let window;
  try { window = parseWindow(from,through); } catch(error) {setStatus(error.message,true); return;}
  historyRequest?.abort();
  const request = historyRequest = new AbortController();
  const values = {type,code,from,through};
  const urls = endpoints(type,code,window);
  loadRadar(type === 'asn' ? code : null);
  const options = {timeout:24000,signal:request.signal,maxBytes:5_000_000};
  get('submit').disabled = true;
  get('report').hidden = true;
  setStatus('Loading detections and signals from IODA…');
  const [events,signals] = await Promise.allSettled([
    fetchJSON(urls.events,options).then(payload=>extractEvents(payload,window)),
    fetchJSON(urls.signals,options).then(payload=>extractSignals(payload,type,code,window)),
  ]);
  if (request.signal.aborted) return;
  get('submit').disabled = false;
  const eventError = events.status === 'rejected', signalError = signals.status === 'rejected';
  render({values,window,urls,eventError,signalError,events:events.value ?? [],signals:signals.value ?? []});
  if (eventError && signalError) setStatus(`Both IODA requests failed. ${errorText(events.reason)}`,true);
  else if (eventError || signalError) setStatus(`Results are partial. ${errorText(eventError ? events.reason : signals.reason)}`,true);
  else if (!events.value.length && !signals.value.length) setStatus('IODA returned no detections or primary signal samples for this window.');
  else setStatus('IODA history loaded.');
}

async function lookupEntities(event) {
  event.preventDefault();
  const term = get('find-text').value.trim(), type = get('find-type').value;
  if (term.length < 2) {get('find-status').textContent = 'Enter at least two characters.'; return;}
  finderRequest?.abort();
  const request = finderRequest = new AbortController();
  get('find-submit').disabled = true;
  get('find-results').replaceChildren();
  get('find-status').textContent = 'Searching the IODA directory…';
  try {
    const payload = await fetchJSON(searchEndpoint(type,term),{signal:request.signal,maxBytes:600_000});
    if (request.signal.aborted) return;
    const found = extractEntities(payload,type);
    get('find-results').replaceChildren(...found.map(item => {
      const li = element('li');
      const name = element('strong',item.name);
      if (item.context && item.context !== item.name) name.append(element('small',` · ${item.context}`,'muted'));
      const action = element('button',`Use ${item.code}`);
      action.type = 'button';
      action.addEventListener('click',() => {
        get('type').value = type;
        get('code').value = item.code;
        updateCodeHint();
        get('code').focus();
        get('find-status').textContent = `Selected ${item.name}. Choose a window and load history.`;
      });
      li.append(name,action);
      return li;
    }));
    get('find-status').textContent = found.length ? `${found.length} matches. Choose a code to use it in the query.` : 'No matching codes were returned.';
  } catch(error) {
    if (!request.signal.aborted) get('find-status').textContent = errorText(error);
  } finally {
    if (!request.signal.aborted) get('find-submit').disabled = false;
  }
}

document.querySelector('.monitor').addEventListener('click',()=>{get('example').open = true});
if (location.hash === '#example') get('example').open = true;
for (const link of document.querySelectorAll('.provider-links a')) {
  if (link.pathname === location.pathname) link.setAttribute('aria-current','page');
}

if (document.body.dataset.asn) {
  document.querySelector('.lead').textContent = 'AS'+document.body.dataset.asn+
    ' · Compare routing, active probing and background traffic for this network. Each source shows its own observation time.';
}
get('code').addEventListener('input',syncRegion);
get('region-picker').addEventListener('change',event=>{
  const code = event.target.value;
  if (code) {
    get('type').value = 'region';
    get('code').value = code;
  } else if (get('type').value === 'region') {
    get('code').value = '';
  }
  updateCodeHint();
});
for (const button of get('ranges').querySelectorAll('button')) {
  button.addEventListener('click',()=>{
    const {from,through} = timeDefaults(Number(button.dataset.days));
    get('from').value = from;
    get('through').value = through;
  });
}

get('finder').addEventListener('submit',lookupEntities);
get('lookup').addEventListener('submit',event=>{event.preventDefault();load();get('status').focus();});
get('type').addEventListener('change',()=>{get('code').value='';updateCodeHint();});
get('canada').addEventListener('click',()=>{fillForm({type:'country',code:'CA',...timeDefaults()});load();get('status').focus();});
get('rogers').addEventListener('click',()=>{fillForm({type:'asn',code:'812',from:'2022-07-07',through:'2022-07-10'});load();get('status').focus();});
get('screen').addEventListener('change',()=>{eventLimit=PAGE;drawEvents();});
get('more').addEventListener('click',()=>{eventLimit+=PAGE;drawEvents();});
get('zoom').addEventListener('change',()=>{
  for(const chart of document.querySelectorAll('canvas.signal-canvas'))paint(chart,chartInfo.get(chart));
});
get('theme').addEventListener('click',()=>{
  for (const chart of document.querySelectorAll('canvas.signal-canvas')) paint(chart,chartInfo.get(chart));
});
get('share').addEventListener('click', async () => {
  const url = shareHref(toolRoot.href,current.values);
  const notice = get('share-status');
  notice.hidden = false;
  try {
    await navigator.clipboard.writeText(url);
    notice.textContent = 'Query link copied.';
    get('share-fallback').hidden = true;
  } catch {
    notice.textContent = 'Copy the query link from this field.';
    const fallback = get('share-fallback');
    fallback.value = url;
    fallback.hidden = false;
    fallback.select();
  }
});

get('comparison-region').addEventListener('change', () => {
  const code = get('comparison-region').value;
  const link = get('comparison-link');
  link.hidden = !code;
  if (!code || !current) return;
  const {from, through} = current.values;
  link.href = shareHref(toolRoot.href, {type:'region', code, from, through});
});

const params = new URLSearchParams(location.search);
const saved = {type:params.get('type'),code:params.get('code'),from:params.get('from'),through:params.get('through')};
if (saved.type && saved.code && saved.from && saved.through && entityCode(saved.type,saved.code)) {
  fillForm(saved);
  load();
} else if (params.get('region') && [...get('comparison-region').options].some(option => option.value === params.get('region'))) {
  fillForm({type:'region',code:params.get('region'),...timeDefaults()});
  load();
} else if (document.body.dataset.asn) {
  fillForm({type:'asn',code:document.body.dataset.asn,...timeDefaults()});
  load();
} else {
  fillForm({type:'country',code:'CA',...timeDefaults()});
}

async function loadRadar(asn) {
  const panel = get('radar-panel');
  radarRequest?.abort();
  panel.hidden = !asn;
  get('radar-list').replaceChildren();
  if (!asn) return;
  const request = radarRequest = new AbortController();
  get('radar-status').textContent = 'Looking for dated annotations for AS' + asn + '…';
  try {
    const data = await fetchJSON('/radarscope/data/current.json',{timeout:8000,maxBytes:1500000,signal:request.signal});
    if (request.signal.aborted) return;
    if (data?.tool !== 'radarscope' || data.status !== 'ready' || !Array.isArray(data.outages) || !Number.isFinite(Date.parse(data.captured_at))) {
      throw new Error('Missing capture');
    }
    const observed = data.outages.filter(row => Array.isArray(row.asns) && row.asns.map(String).includes(asn));
    const date = new Date(data.captured_at);
    const days = Math.max(0,Math.floor((Date.now()-date.getTime())/86400000));
    get('radar-status').textContent = 'Daily Canadian capture from '+date.toLocaleString()+' ('+days+' days ago). '+
      (observed.length ? observed.length+' matching network annotations.' : 'No annotation names AS'+asn+' in the captured period.')+
      (data.outage_coverage?.truncated ? ' The source list was truncated.' : '');
    for (const item of observed.slice(0,30)) {
      const text = String(item.start_at).slice(0,16).replace('T',' ')+' UTC · '+String(item.description).slice(0,350);
      get('radar-list').append(element('li',text));
    }
  } catch {
    if (request.signal.aborted) return;
    get('radar-status').textContent = 'The daily Radar capture is unavailable. IODA signals are checked independently.';
  }
}
