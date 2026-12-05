// tools.js — every tool on the site, in one file.
// Loaded by each tools/<id>.html after app.js and play.js. The block at the bottom
// runs only the tool whose id matches <body data-id>, so one file serves all pages.
// To add an established tool: add its section here, register it in PLAYABLES, and list it in data.js.
// New standalone browser tools may live in new-tools.js; scripts/build.js loads that module only for their detail pages.
// Contents (each section below is one tool):
//   base-converter
//   calculator
//   case-converter
//   color-converter
//   color-picker
//   contrast-checker
//   countdown-timer
//   currency-converter
//   date-calculator
//   device-info
//   dice-coin
//   diff-checker
//   file-converter
//   file-name-getter
//   pdf-compressor
//   fraction-calculator
//   game-deals
//   gradient-generator
//   hash-generator
//   image-resizer
//   json-csv
//   json-explorer
//   json-formatter
//   line-tools
//   lorem-ipsum
//   markdown-preview
//   notepad
//   palette-generator
//   password-generator
//   percentage-calculator
//   pomodoro
//   qr-generator
//   reaction-timer
//   regex-tester
//   screen-capture
//   split-bill
//   stopwatch
//   text-encoder
//   text-to-speech
//   timestamp-converter
//   todo-list
//   unit-converter
//   uuid-generator
//   watermark-tool
//   wheel-spinner
//   word-counter
//   world-clock

var PLAYABLES = {};
/* ===================================================================
   Shared helpers used by more than one tool
   =================================================================== */

/* GET JSON with a timeout and a small localStorage cache. If the network fails
   and an older cached copy exists, that is returned instead of an error. */
function fetchJson(url, opts){
  opts = opts || {};
  var ttl = opts.ttl == null ? 600000 : opts.ttl, key = 'vs-http-' + url;
  if(ttl){ var c = lsGet(key, null); if(c && Date.now() - c.t < ttl) return Promise.resolve(c.v); }
  var ctl = typeof AbortController === 'function' ? new AbortController() : null;
  var timer = setTimeout(function(){ if(ctl) ctl.abort(); }, opts.timeout || 12000);
  return fetch(url, ctl ? {signal: ctl.signal} : undefined)
    .then(function(r){ clearTimeout(timer); if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function(v){
      if(ttl && JSON.stringify(v).length < 400000) lsSet(key, {t: Date.now(), v: v});
      return v;
    })
    .catch(function(e){
      clearTimeout(timer);
      var old = lsGet(key, null);
      if(old && opts.stale !== false) return old.v;
      throw e;
    });
}

/* ---------- currency ---------- */
var POPULAR_CUR = ['AUD','USD','NZD','CAD','GBP','EUR','JPY','CNY','KRW','INR','SGD','HKD','CHF','SEK','NOK','DKK','PLN','CZK','BRL','MXN','ZAR','TRY','THB','PHP','IDR','MYR','AED','TWD'];
var TZ_CUR = {'Pacific/Auckland':'NZD','Europe/London':'GBP','Europe/Dublin':'EUR','Europe/Zurich':'CHF','Europe/Stockholm':'SEK','Europe/Oslo':'NOK','Europe/Copenhagen':'DKK','Europe/Warsaw':'PLN','Europe/Prague':'CZK','Europe/Budapest':'HUF','Europe/Istanbul':'TRY',
  'Asia/Tokyo':'JPY','Asia/Seoul':'KRW','Asia/Kolkata':'INR','Asia/Calcutta':'INR','Asia/Singapore':'SGD','Asia/Hong_Kong':'HKD','Asia/Shanghai':'CNY','Asia/Bangkok':'THB','Asia/Manila':'PHP','Asia/Jakarta':'IDR','Asia/Kuala_Lumpur':'MYR','Asia/Dubai':'AED','Asia/Taipei':'TWD',
  'Africa/Johannesburg':'ZAR','America/Sao_Paulo':'BRL','America/Mexico_City':'MXN','America/Toronto':'CAD','America/Vancouver':'CAD','America/Edmonton':'CAD','America/Winnipeg':'CAD','America/Halifax':'CAD','America/St_Johns':'CAD','America/Regina':'CAD'};
var REGION_CUR = {AU:'AUD',NZ:'NZD',GB:'GBP',UK:'GBP',US:'USD',CA:'CAD',IE:'EUR',DE:'EUR',FR:'EUR',ES:'EUR',IT:'EUR',NL:'EUR',BE:'EUR',AT:'EUR',PT:'EUR',FI:'EUR',GR:'EUR',JP:'JPY',KR:'KRW',IN:'INR',SG:'SGD',HK:'HKD',CN:'CNY',CH:'CHF',SE:'SEK',NO:'NOK',DK:'DKK',PL:'PLN',CZ:'CZK',BR:'BRL',MX:'MXN',ZA:'ZAR',TR:'TRY',TH:'THB',PH:'PHP',ID:'IDR',MY:'MYR',AE:'AED',TW:'TWD'};

/* Where the visitor probably is, worked out from the browser's own timezone and
   language (nothing is sent anywhere). Falls back to AUD. */
function guessCurrency(){
  var tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch(e){}
  if(TZ_CUR[tz]) return {code: TZ_CUR[tz], why: 'your timezone'};
  if(/^Australia\//.test(tz)) return {code: 'AUD', why: 'your timezone'};
  if(/^Europe\//.test(tz)) return {code: 'EUR', why: 'your timezone'};
  if(/^(America|US)\//.test(tz)) return {code: 'USD', why: 'your timezone'};
  var m = /[-_]([A-Za-z]{2})$/.exec(navigator.language || '');
  // en-US is the default language setting for many people outside the US, so it isn't treated as evidence.
  if(m && m[1].toUpperCase() !== 'US' && REGION_CUR[m[1].toUpperCase()]) return {code: REGION_CUR[m[1].toUpperCase()], why: 'your browser language'};
  return {code: 'AUD', why: 'the default'};
}
function getCurrency(){
  var saved = lsGet('vs-currency', null);
  if(saved) return {code: saved, why: 'your saved choice'};
  return guessCurrency();
}
function setCurrency(code){ lsSet('vs-currency', code); }

/* Exchange rates with USD as the base (cached for six hours). */
function fxLoad(){
  var cached = lsGet('vs-fx', null);
  if(cached && Date.now() - cached.t < 6 * 3600 * 1000) return Promise.resolve(cached);
  return fetchJson('https://open.er-api.com/v6/latest/USD', {ttl: 0, timeout: 8000, stale: false})
    .then(function(d){ if(!d || !d.rates) throw new Error('bad response'); return {t: Date.now(), date: String(d.time_last_update_utc || '').slice(0, 16), rates: d.rates, src: 'open.er-api.com'}; })
    .catch(function(){
      return fetchJson('https://api.frankfurter.app/latest?from=USD', {ttl: 0, timeout: 8000, stale: false})
        .then(function(d){ d.rates.USD = 1; return {t: Date.now(), date: d.date, rates: d.rates, src: 'Frankfurter (ECB)'}; });
    })
    .then(function(c){ lsSet('vs-fx', c); return c; })
    .catch(function(){
      if(cached){ cached.stale = true; return cached; }
      throw new Error('Could not load exchange rates');
    });
}
function curName(code){
  try { return new Intl.DisplayNames(['en'], {type: 'currency'}).of(code) || code; } catch(e){ return code; }
}
function fmtMoney(n, code){
  try { return new Intl.NumberFormat(undefined, {style: 'currency', currency: code}).format(n); }
  catch(e){ return code + ' ' + n.toFixed(2); }
}
function currencyOptionsHtml(rates, selected){
  var all = rates ? Object.keys(rates) : POPULAR_CUR.slice();
  var pop = POPULAR_CUR.filter(function(c){ return all.indexOf(c) > -1; });
  var rest = all.filter(function(c){ return pop.indexOf(c) < 0; }).sort();
  function opt(c){ return '<option value="' + c + '"' + (c === selected ? ' selected' : '') + '>' + c + ' — ' + esc(curName(c)) + '</option>'; }
  return '<optgroup label="Common">' + pop.map(opt).join('') + '</optgroup>' + (rest.length ? '<optgroup label="All currencies">' + rest.map(opt).join('') + '</optgroup>' : '');
}

/* ---------- files ---------- */
function saveBlob(name, blob){
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function(){ URL.revokeObjectURL(a.href); }, 4000);
}
function fmtSize(n){ return n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB'; }

var _crcTable = null;
function crc32(u8){
  if(!_crcTable){
    _crcTable = [];
    for(var n = 0; n < 256; n++){ var c = n; for(var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; _crcTable[n] = c >>> 0; }
  }
  var crc = 0xFFFFFFFF;
  for(var i = 0; i < u8.length; i++) crc = _crcTable[(crc ^ u8[i]) & 255] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
/* Store-only (uncompressed) ZIP. files: [{name, data: Uint8Array}] → Blob */
function makeZip(files){
  var chunks = [], central = [], offset = 0, enc = new TextEncoder(), d = new Date();
  var dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  var dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  files.forEach(function(f){
    var name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
    var h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, dosTime, true); h.setUint16(12, dosDate, true); h.setUint32(14, crc, true);
    h.setUint32(18, size, true); h.setUint32(22, size, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    chunks.push(new Uint8Array(h.buffer), name, f.data);
    var c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, dosTime, true); c.setUint16(14, dosDate, true); c.setUint32(16, crc, true);
    c.setUint32(20, size, true); c.setUint32(24, size, true); c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + size;
  });
  var cdSize = 0; central.forEach(function(x){ cdSize += x.length; });
  var end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob(chunks.concat(central, [new Uint8Array(end.buffer)]), {type: 'application/zip'});
}


/* ---------- searchable currency picker (used wherever a currency can be chosen) ---------- */
var CUR_ALIASES = {USD:'usa us america united states dollar', GBP:'uk britain england scotland pound sterling', EUR:'europe euro germany france spain italy ireland', JPY:'japan yen', CAD:'canada', AUD:'australia aussie',
  NZD:'new zealand kiwi', CNY:'china yuan renminbi', KRW:'korea won', INR:'india rupee', CHF:'switzerland swiss franc', SEK:'sweden krona', NOK:'norway krone', DKK:'denmark krone', BRL:'brazil real', MXN:'mexico peso', ZAR:'south africa rand', SGD:'singapore', HKD:'hong kong', TRY:'turkey lira', PLN:'poland zloty'};
function currencyPicker(host, cfg){
  var rates = cfg.rates || null, value = cfg.value, open = false, active = 0, shown = [];
  host.innerHTML = '<div class="cur-pick"><button type="button" class="cur-btn" aria-haspopup="listbox"><span></span>'+icon('chevronDown',{size:14})+'</button>'+
    '<div class="cur-pop" hidden><input type="text" placeholder="Search by code, name or country…" aria-label="Search currencies" autocomplete="off"><div class="cur-list" role="listbox"></div></div></div>';
  var root = host.firstChild, btn = root.querySelector('.cur-btn'), pop = root.querySelector('.cur-pop'), input = pop.querySelector('input'), list = pop.querySelector('.cur-list');
  function codes(){ var all = rates ? Object.keys(rates) : POPULAR_CUR.slice(); var pop2 = POPULAR_CUR.filter(function(c){ return all.indexOf(c) > -1; }); return pop2.concat(all.filter(function(c){ return pop2.indexOf(c) < 0; }).sort()); }
  function label(){ btn.firstChild.textContent = value + ' — ' + curName(value); }
  function draw(){
    var q = input.value.trim().toLowerCase();
    shown = codes().filter(function(c){ return !q || (c + ' ' + curName(c) + ' ' + (CUR_ALIASES[c] || '')).toLowerCase().indexOf(q) > -1; });
    active = Math.max(0, Math.min(active, shown.length - 1));
    list.innerHTML = shown.length ? shown.map(function(c, i){
      return '<button type="button" role="option" class="cur-item'+(i === active ? ' on' : '')+(c === value ? ' sel' : '')+'" data-c="'+c+'"><b>'+c+'</b><small>'+esc(curName(c))+'</small></button>';
    }).join('') : '<div class="cur-empty">No currency matches “'+esc(input.value)+'”.</div>';
    var on = list.querySelector('.on'); if(on && on.scrollIntoView) on.scrollIntoView({block: 'nearest'});
  }
  function show(on){
    open = on; pop.hidden = !on; root.classList.toggle('open', on);
    if(on){ input.value = ''; active = Math.max(0, codes().indexOf(value)); draw(); input.focus(); }
  }
  function pick(c){ value = c; label(); show(false); if(cfg.onChange) cfg.onChange(c); }
  btn.addEventListener('click', function(){ show(!open); });
  input.addEventListener('input', function(){ active = 0; draw(); });
  input.addEventListener('keydown', function(e){
    if(e.key === 'ArrowDown'){ e.preventDefault(); active = Math.min(shown.length - 1, active + 1); draw(); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); active = Math.max(0, active - 1); draw(); }
    else if(e.key === 'Enter'){ e.preventDefault(); if(shown[active]) pick(shown[active]); }
    else if(e.key === 'Escape'){ e.preventDefault(); show(false); btn.focus(); }
  });
  list.addEventListener('click', function(e){ var b = e.target.closest('[data-c]'); if(b) pick(b.getAttribute('data-c')); });
  document.addEventListener('click', function(e){ if(open && !root.contains(e.target)) show(false); });
  label();
  return {get: function(){ return value; }, set: function(c){ value = c; label(); }, setRates: function(r){ rates = r; if(open) draw(); }};
}

/* ==================================================================
   tools / base-converter
   ================================================================== */
function mountBaseConverter(container){
  mountEmbed(container, 'TOOL / NUMBER BASE CONVERTER', function(body){
    var opts = ''; for(var b = 2; b <= 36; b++) opts += '<option value="'+b+'"'+(b === 10 ? ' selected' : '')+'>Base '+b+'</option>';
    body.innerHTML =
      '<div class="tool-grid two"><div class="field"><label for="bc-in">Number</label><input id="bc-in" spellcheck="false" autocomplete="off" placeholder="255"></div>'+
      '<div class="field"><label for="bc-from">From</label><select id="bc-from">'+opts+'</select></div></div>'+
      '<div class="err-text" id="bc-err" role="alert"></div><div class="result-card" id="bc-out"></div>';
    var $ = function(s){ return body.querySelector(s); };
    var DIG = '0123456789abcdefghijklmnopqrstuvwxyz';
    function parse(s, base){
      s = s.trim().toLowerCase().replace(/[\s_]/g, '');
      var neg = false; if(s[0] === '-'){ neg = true; s = s.slice(1); }
      if(base === 16) s = s.replace(/^0x/, ''); if(base === 2) s = s.replace(/^0b/, ''); if(base === 8) s = s.replace(/^0o/, '');
      if(!s) return null;
      var v = 0n, B = BigInt(base);
      for(var i = 0; i < s.length; i++){
        var d = DIG.indexOf(s[i]);
        if(d < 0 || d >= base) throw new Error('“'+s[i]+'” is not a valid digit in base '+base+'.');
        v = v * B + BigInt(d);
      }
      return neg ? -v : v;
    }
    function run(){
      $('#bc-err').textContent = '';
      var v;
      try { v = parse($('#bc-in').value, parseInt($('#bc-from').value, 10)); }
      catch(e){ $('#bc-err').textContent = e.message; $('#bc-out').innerHTML = ''; return; }
      if(v === null){ $('#bc-out').innerHTML = '<div class="result-sub">Enter a number to convert.</div>'; return; }
      var rows = [[2,'Binary'],[8,'Octal'],[10,'Decimal'],[16,'Hexadecimal'],[32,'Base 32'],[36,'Base 36']];
      $('#bc-out').innerHTML = '<dl class="kv">'+rows.map(function(r){
        var s = v.toString(r[0]); return '<dt>'+r[1]+'</dt><dd>'+esc(r[0] === 16 ? s.toUpperCase() : s)+' <button type="button" class="hist-clear" data-copy="'+esc(s)+'">Copy</button></dd>';
      }).join('')+'</dl>';
    }
    body.addEventListener('input', run); body.addEventListener('change', run);
    body.addEventListener('click', function(e){ var b = e.target.closest('[data-copy]'); if(b) copyText(b.getAttribute('data-copy'), 'Value'); });
    run();
  });
}
PLAYABLES['base-converter'] = mountBaseConverter;

/* ==================================================================
   tools / calculator
   ================================================================== */
/* ---------------- Calculator ---------------- */
function mountCalculator(container){
  mountEmbed(container, 'TOOL / CALCULATOR', function(body){
    body.innerHTML =
      '<div class="calc-pad">'+
        '<div class="tool-output calc-expr" id="calc-expr" style="text-align:right;color:var(--muted)"></div>'+
        '<div class="tool-output calc-val" id="calc-val" style="text-align:right;font-weight:bold">0</div>'+
        '<div class="calc-keys">'+
          ['AC','⌫','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','0','.','='].map(function(k){
            var span = k==='0' ? 'grid-column:span 2' : '';
            return '<button class="game-btn'+(['÷','×','−','+','='].indexOf(k)>-1?'':' secondary')+'" data-key="'+k+'" style="'+span+'">'+k+'</button>';
          }).join('')+
        '</div>'+
      '</div>';
    var display='0', op=null, prevVal=null, justEq=false;
    var hist = toolHistory('calculator');
    var exprEl = body.querySelector('#calc-expr'), valEl = body.querySelector('#calc-val');
    function compute(a,b,o){ a=parseFloat(a); b=parseFloat(b); var r = o==='+'?a+b:o==='−'?a-b:o==='×'?a*b:(b!==0?a/b:NaN); return Math.round(r*1e10)/1e10; }
    function press(k){
      if(/[0-9]/.test(k)){
        if(justEq){ display='0'; justEq=false; }
        if(display==='0') display='';
        display += k;
      } else if(k==='.'){
        if(display.indexOf('.')===-1) display += '.';
      } else if(k==='AC'){ display='0'; op=null; prevVal=null; justEq=false; exprEl.textContent=''; }
      else if(k==='⌫'){ display = display.length>1 ? display.slice(0,-1) : '0'; }
      else if(k==='%'){ display = String(parseFloat(display)/100); }
      else if(['÷','×','−','+'].indexOf(k)>-1){
        if(op && !justEq){ display = String(compute(prevVal, display, op)); }
        prevVal = display; op = k; exprEl.textContent = display+' '+k; display='0'; justEq=false; return;
      } else if(k==='='){
        if(op && prevVal!==null){ var r = compute(prevVal, display, op); exprEl.textContent = prevVal+' '+op+' '+display+' ='; hist.add({text:prevVal+' '+op+' '+display, result:String(r)}); display = String(r); op=null; prevVal=null; justEq=true; }
      }
      valEl.textContent = display;
    }
    Array.prototype.slice.call(body.querySelectorAll('[data-key]')).forEach(function(b){ b.addEventListener('click', function(){ press(b.getAttribute('data-key')); }); });
    hist.mount(body, {title:'History', format:function(e){ return {main:e.text+' =', sub:e.result}; }, onPick:function(e){ display = e.result; justEq = true; op = null; prevVal = null; valEl.textContent = display; }});
  });
}
PLAYABLES['calculator'] = mountCalculator;

/* ==================================================================
   tools / case-converter
   ================================================================== */
function mountCaseConverter(container){
  mountEmbed(container, 'TOOL / CASE CONVERTER', function(body){
    function words(s){ return s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean); }
    var CASES = [
      ['UPPER CASE', function(s){ return s.toUpperCase(); }],
      ['lower case', function(s){ return s.toLowerCase(); }],
      ['Title Case', function(s){ return s.toLowerCase().replace(/(^|[\s\-–—(])([a-z])/g, function(m, a, b){ return a + b.toUpperCase(); }); }],
      ['Sentence case', function(s){ return s.toLowerCase().replace(/(^\s*|[.!?]\s+)([a-z])/g, function(m, a, b){ return a + b.toUpperCase(); }); }],
      ['camelCase', function(s){ return words(s).map(function(w, i){ w = w.toLowerCase(); return i ? w[0].toUpperCase() + w.slice(1) : w; }).join(''); }],
      ['PascalCase', function(s){ return words(s).map(function(w){ w = w.toLowerCase(); return w[0].toUpperCase() + w.slice(1); }).join(''); }],
      ['snake_case', function(s){ return words(s).map(function(w){ return w.toLowerCase(); }).join('_'); }],
      ['kebab-case', function(s){ return words(s).map(function(w){ return w.toLowerCase(); }).join('-'); }],
      ['CONSTANT_CASE', function(s){ return words(s).map(function(w){ return w.toUpperCase(); }).join('_'); }],
    ];
    body.innerHTML =
      '<div class="field"><label for="cc-in">Text</label><textarea id="cc-in" spellcheck="false" placeholder="Type or paste text"></textarea></div>'+
      '<div class="tool-row" style="margin-top:12px">'+CASES.map(function(c, i){ return '<button type="button" class="game-btn secondary" data-i="'+i+'">'+c[0]+'</button>'; }).join('')+'</div>'+
      '<div class="field"><label for="cc-out">Result</label><textarea id="cc-out" readonly spellcheck="false"></textarea></div>'+
      '<div class="tool-row" style="margin-top:12px"><button class="game-btn" id="cc-copy">Copy result</button><button class="game-btn secondary" id="cc-swap">Move result to input</button></div>';
    var $ = function(s){ return body.querySelector(s); };
    body.addEventListener('click', function(e){
      var b = e.target.closest('[data-i]'); if(!b) return;
      $('#cc-out').value = CASES[+b.getAttribute('data-i')][1]($('#cc-in').value);
    });
    $('#cc-copy').addEventListener('click', function(){ if($('#cc-out').value) copyText($('#cc-out').value, 'Result'); });
    $('#cc-swap').addEventListener('click', function(){ if($('#cc-out').value){ $('#cc-in').value = $('#cc-out').value; $('#cc-in').dispatchEvent(new Event('input', {bubbles:true})); } });
  });
}
PLAYABLES['case-converter'] = mountCaseConverter;

/* ==================================================================
   tools / color-converter
   ================================================================== */
// tools/color-converter.js
function mountColorConverter(container){
  mountEmbed(container, 'TOOL / COLOUR CONVERTER', function(body){
    body.innerHTML =
      '<div class="tool-grid"><div class="field"><label for="cl-in">Any colour (hex, rgb(), hsl() or a name)</label><input id="cl-in" value="#6b98e6" spellcheck="false" autocomplete="off"></div>'+
      '<div class="field"><label for="cl-pick">Picker</label><input id="cl-pick" type="color" class="big" value="#6b98e6"></div></div>'+
      '<div class="err-text" id="cl-err" role="alert"></div>'+
      '<div class="contrast-preview" id="cl-prev" style="height:90px;margin-bottom:14px"></div>'+
      '<div class="result-card"><dl class="kv" id="cl-out"></dl></div>'+
      '<div class="result-card"><div class="field-label" style="margin-bottom:8px">Shades</div><div class="dice-row" id="cl-shades"></div></div>';
    var $ = function(s){ return body.querySelector(s); };
    function parse(s){
      s = s.trim(); if(!s) return null;
      var m;
      if((m = /^#?([0-9a-f]{3,8})$/i.exec(s)) && [3, 4, 6, 8].indexOf(m[1].length) > -1){
        var h = m[1]; if(h.length < 5) h = h.split('').map(function(c){ return c + c; }).join('');
        return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)];
      }
      if((m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(s))) return [+m[1], +m[2], +m[3]].map(function(v){ return Math.min(255, v); });
      if((m = /^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/i.exec(s))) return hsl2rgb(+m[1], +m[2] / 100, +m[3] / 100);
      var t = document.createElement('span'); t.style.color = ''; t.style.color = s;
      if(!t.style.color) return null;
      document.body.appendChild(t); var c = getComputedStyle(t).color; t.remove();
      m = /(\d+)[^\d]+(\d+)[^\d]+(\d+)/.exec(c); return m ? [+m[1], +m[2], +m[3]] : null;
    }
    function hsl2rgb(h, s, l){
      h = ((h % 360) + 360) % 360; var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = l - c / 2, r = 0, g = 0, b = 0;
      if(h < 60){ r = c; g = x; } else if(h < 120){ r = x; g = c; } else if(h < 180){ g = c; b = x; } else if(h < 240){ g = x; b = c; } else if(h < 300){ r = x; b = c; } else { r = c; b = x; }
      return [r, g, b].map(function(v){ return Math.round((v + m) * 255); });
    }
    function rgb2hsl(r, g, b){
      r /= 255; g /= 255; b /= 255; var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = 0;
      if(d){ s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if(h < 0) h += 360; }
      return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
    }
    function hex(r, g, b){ return '#' + [r, g, b].map(function(v){ return v.toString(16).padStart(2, '0'); }).join(''); }
    function render(rgb){
      var r = rgb[0], g = rgb[1], b = rgb[2], hsl = rgb2hsl(r, g, b);
      var mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, v = Math.round(mx * 100), sv = mx ? Math.round((mx - mn) / mx * 100) : 0;
      var k = 1 - mx, c = k < 1 ? Math.round((1 - r / 255 - k) / (1 - k) * 100) : 0, m = k < 1 ? Math.round((1 - g / 255 - k) / (1 - k) * 100) : 0, y = k < 1 ? Math.round((1 - b / 255 - k) / (1 - k) * 100) : 0;
      var rows = [['HEX', hex(r, g, b).toUpperCase()], ['RGB', 'rgb(' + r + ', ' + g + ', ' + b + ')'], ['HSL', 'hsl(' + hsl[0] + ', ' + hsl[1] + '%, ' + hsl[2] + '%)'],
        ['HSV', 'hsv(' + hsl[0] + ', ' + sv + '%, ' + v + '%)'], ['CMYK', 'cmyk(' + c + '%, ' + m + '%, ' + y + '%, ' + Math.round(k * 100) + '%)']];
      $('#cl-out').innerHTML = rows.map(function(x){ return '<dt>' + x[0] + '</dt><dd>' + esc(x[1]) + ' <button type="button" class="hist-clear" data-copy="' + esc(x[1]) + '">Copy</button></dd>'; }).join('');
      $('#cl-prev').style.background = hex(r, g, b);
      $('#cl-shades').innerHTML = [10, 25, 40, 55, 70, 85, 95].map(function(l){
        var c2 = hsl2rgb(hsl[0], hsl[1] / 100, l / 100), hx = hex(c2[0], c2[1], c2[2]);
        return '<button type="button" class="die" style="background:' + hx + ';color:' + (l > 55 ? '#000' : '#fff') + ';font-size:10px" data-copy="' + hx.toUpperCase() + '" title="Copy ' + hx.toUpperCase() + '">' + l + '</button>';
      }).join('');
    }
    function update(src){
      var rgb = parse($('#cl-in').value);
      $('#cl-err').textContent = rgb ? '' : 'Not a colour I recognise. Try #6b98e6, rgb(107,152,230), hsl(218,70%,65%) or a name like teal.';
      if(!rgb) return;
      render(rgb); if(src !== 'pick') $('#cl-pick').value = hex(rgb[0], rgb[1], rgb[2]);
    }
    $('#cl-in').addEventListener('input', function(){ update('text'); });
    $('#cl-pick').addEventListener('input', function(){ $('#cl-in').value = this.value; update('pick'); });
    body.addEventListener('click', function(e){ var b = e.target.closest('[data-copy]'); if(b) copyText(b.getAttribute('data-copy'), 'Colour'); });
    update('text');
  });
}
PLAYABLES['color-converter'] = mountColorConverter;

/* ==================================================================
   tools / color-picker
   ================================================================== */
/* ---------------- Color Picker (image sampler) ---------------- */
function mountColorPicker(container){
  mountEmbed(container, 'TOOL / COLOR PICKER', function(body){
    body.innerHTML =
      '<div class="tl-split cp-split"><div class="tl-main"><input type="file" accept="image/*,.heic,.heif,.avif,.ico,.bmp,.tif,.tiff,.svg,.gif,.webp,.jfif" id="cp-file" class="tool-row">'+
      '<canvas id="cp-canvas" style="max-width:100%;cursor:crosshair;border:1px solid var(--line)"></canvas></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('pipette',{size:14})+' Sampled colour</h3><div class="tool-output" id="cp-out">Upload an image, then click it to sample a color.</div></div></div>';
    var canvas = body.querySelector('#cp-canvas'), ctx = canvas.getContext('2d');
    body.querySelector('#cp-file').addEventListener('change', function(e){
      var file = e.target.files[0]; if(!file) return;
      var reader = new FileReader();
      reader.onload = function(ev){
        var img = new Image();
        img.onload = function(){ canvas.width = img.width; canvas.height = img.height; ctx.drawImage(img,0,0); };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
    canvas.addEventListener('click', function(e){
      var rect = canvas.getBoundingClientRect();
      var x = Math.floor((e.clientX-rect.left) * (canvas.width/rect.width));
      var y = Math.floor((e.clientY-rect.top) * (canvas.height/rect.height));
      var d = ctx.getImageData(x,y,1,1).data;
      var hex = '#'+[d[0],d[1],d[2]].map(function(v){return v.toString(16).padStart(2,'0');}).join('');
      body.querySelector('#cp-out').innerHTML = '<span class="cp-sw" style="background:'+hex+'"></span>'+hex+' — rgb('+d[0]+', '+d[1]+', '+d[2]+')';
    });
  });
}
PLAYABLES['color-picker'] = mountColorPicker;

/* ==================================================================
   tools / contrast-checker
   ================================================================== */
function mountContrast(container){
  mountEmbed(container, 'TOOL / CONTRAST CHECKER', function(body){
    body.innerHTML =
      '<div class="tool-grid"><div class="field"><label for="cc-fg">Text colour</label><input id="cc-fg" type="color" class="big" value="#eef0f4"></div>'+
      '<div class="field"><label for="cc-bg">Background colour</label><input id="cc-bg" type="color" class="big" value="#0b0c0f"></div>'+
      '<div class="field"><span class="field-label">&nbsp;</span><button class="game-btn secondary" id="cc-swap" style="height:42px">⇄ Swap</button></div></div>'+
      '<div class="contrast-preview" id="cc-prev"><b>Sample heading</b>The quick brown fox jumps over the lazy dog.</div>'+
      '<div class="result-card"><div class="result-big" id="cc-ratio"></div><div class="result-sub">contrast ratio</div>'+
      '<dl class="kv" style="margin-top:14px"><dt>Normal text</dt><dd class="badge-row" id="cc-n"></dd><dt>Large text</dt><dd class="badge-row" id="cc-l"></dd><dt>UI components</dt><dd class="badge-row" id="cc-u"></dd></dl></div>';
    var $ = function(s){ return body.querySelector(s); };
    function lum(hex){
      var c = [1, 3, 5].map(function(i){ var v = parseInt(hex.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
      return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
    }
    function badge(ok, label){ return '<span class="'+(ok ? 'pass' : 'fail')+'">'+label+' '+(ok ? 'PASS' : 'FAIL')+'</span>'; }
    function update(){
      var fg = $('#cc-fg').value, bg = $('#cc-bg').value, a = lum(fg), b = lum(bg);
      var r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      $('#cc-ratio').textContent = (Math.floor(r * 100) / 100).toFixed(2) + ' : 1';
      $('#cc-prev').style.cssText = 'color:'+fg+';background:'+bg;
      $('#cc-n').innerHTML = badge(r >= 4.5, 'AA') + badge(r >= 7, 'AAA');
      $('#cc-l').innerHTML = badge(r >= 3, 'AA') + badge(r >= 4.5, 'AAA');
      $('#cc-u').innerHTML = badge(r >= 3, 'AA');
    }
    $('#cc-swap').addEventListener('click', function(){
      var t = $('#cc-fg').value; $('#cc-fg').value = $('#cc-bg').value; $('#cc-bg').value = t;
      $('#cc-fg').dispatchEvent(new Event('input', {bubbles:true})); update();
    });
    body.addEventListener('input', update); update();
  });
}
PLAYABLES['contrast-checker'] = mountContrast;

/* ==================================================================
   tools / countdown-timer
   ================================================================== */
// The target time is saved, so a running countdown keeps counting if you reload or close the tab.

function mountCountdown(container){
  mountEmbed(container, 'TOOL / COUNTDOWN TIMER', function(body){
    body.innerHTML =
      '<div class="tool-row"><span class="seg" id="cd-seg"><button type="button" data-m="dur" class="on">Duration</button><button type="button" data-m="date">Target date</button></span>'+
        '<select id="cd-mode" style="display:none"><option value="dur">dur</option><option value="date">date</option></select></div>'+
      '<div id="cd-dur" class="tool-grid"><div class="field"><label for="cd-h">Hours</label><input id="cd-h" type="number" min="0" max="999" value="0"></div>'+
        '<div class="field"><label for="cd-m">Minutes</label><input id="cd-m" type="number" min="0" max="59" value="5"></div>'+
        '<div class="field"><label for="cd-s">Seconds</label><input id="cd-s" type="number" min="0" max="59" value="0"></div></div>'+
      '<div id="cd-date" class="tool-grid" hidden><div class="field"><label for="cd-target">Count down to</label><input id="cd-target" type="datetime-local"></div></div>'+
      '<div class="cd-display" id="cd-disp" role="timer" aria-live="off">00:00:00</div><p class="hint" id="cd-note" style="text-align:center"></p>'+
      '<div class="tool-row" style="justify-content:center"><button class="game-btn" id="cd-start">Start</button><button class="game-btn secondary" id="cd-pause" hidden>Pause</button><button class="game-btn secondary" id="cd-reset">Reset</button><label><input type="checkbox" id="cd-sound" checked> Sound at zero</label></div>';
    var $ = function(s){ return body.querySelector(s); };
    var KEY = 'vs-countdown', st = lsGet(KEY, null), iv = null, fired = false;

    function fmt(ms){
      var t = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(t / 86400), h = Math.floor(t % 86400 / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
      var p = function(n){ return String(n).padStart(2, '0'); };
      return (d ? d + 'd ' : '') + p(h) + ':' + p(m) + ':' + p(s);
    }
    function beep(){
      try {
        var a = new (window.AudioContext || window.webkitAudioContext)(), n = 0;
        (function one(){ var o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination);
          g.gain.setValueAtTime(.2, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .25); o.start(); o.stop(a.currentTime + .25);
          if(++n < 3) setTimeout(one, 350); })();
      } catch(e){}
    }
    function sync(){
      var m = $('#cd-mode').value;
      $('#cd-dur').hidden = m !== 'dur'; $('#cd-date').hidden = m !== 'date';
      Array.prototype.forEach.call(body.querySelectorAll('#cd-seg button'), function(b){ b.classList.toggle('on', b.getAttribute('data-m') === m); });
    }
    function tick(){
      if(!st){ return; }
      var left = st.paused ? st.remaining : st.end - Date.now();
      $('#cd-disp').textContent = fmt(left);
      document.title = fmt(left) + ' · Countdown';
      if(left <= 0){
        clearInterval(iv); iv = null;
        $('#cd-disp').classList.add('done'); $('#cd-note').textContent = 'Time’s up.';
        $('#cd-start').textContent = 'Start'; $('#cd-pause').hidden = true;
        if(!fired){ fired = true; if($('#cd-sound').checked) beep(); notify('Countdown finished', 'ok', {force:true}); }
        st = null; lsSet(KEY, null);
      }
    }
    function start(){
      var end;
      if($('#cd-mode').value === 'dur'){
        var ms = ((+$('#cd-h').value || 0) * 3600 + (+$('#cd-m').value || 0) * 60 + (+$('#cd-s').value || 0)) * 1000;
        if(ms <= 0){ notify('Set a duration first', 'warn'); return; }
        end = Date.now() + ms;
      } else {
        end = new Date($('#cd-target').value).getTime();
        if(isNaN(end) || end <= Date.now()){ notify('Pick a date and time in the future', 'warn'); return; }
      }
      st = {end:end}; lsSet(KEY, st); fired = false;
      $('#cd-disp').classList.remove('done'); $('#cd-note').textContent = 'Ends ' + new Date(end).toLocaleString();
      $('#cd-start').textContent = 'Restart'; $('#cd-pause').hidden = false; $('#cd-pause').textContent = 'Pause';
      clearInterval(iv); iv = setInterval(tick, 250); tick();
    }
    function reset(){
      clearInterval(iv); iv = null; st = null; lsSet(KEY, null); fired = false; $('#cd-pause').hidden = true; document.title = document.title.replace(/^[\d: d]+ · Countdown$/, 'Countdown Timer');
      $('#cd-disp').textContent = '00:00:00'; $('#cd-disp').classList.remove('done'); $('#cd-note').textContent = ''; $('#cd-start').textContent = 'Start';
    }
    $('#cd-seg').addEventListener('click', function(e){
      var b = e.target.closest('[data-m]'); if(!b) return;
      $('#cd-mode').value = b.getAttribute('data-m'); $('#cd-mode').dispatchEvent(new Event('change', {bubbles:true})); sync();
    });
    $('#cd-mode').addEventListener('change', sync);
    function togglePause(){
      if(!st) return;
      if(!st.paused){
        st.remaining = Math.max(0, st.end - Date.now()); st.paused = true;
        clearInterval(iv); iv = null; lsSet(KEY, st);
        $('#cd-pause').textContent = 'Resume'; $('#cd-note').textContent = 'Paused — ' + fmt(st.remaining) + ' remaining'; tick();
      } else {
        st.end = Date.now() + st.remaining; st.paused = false; lsSet(KEY, st);
        $('#cd-pause').textContent = 'Pause'; $('#cd-note').textContent = 'Ends ' + new Date(st.end).toLocaleString();
        iv = setInterval(tick, 250); tick();
      }
    }
    $('#cd-start').addEventListener('click', start); $('#cd-pause').addEventListener('click', togglePause); $('#cd-reset').addEventListener('click', reset);
    onUnmount(body, function(){ clearInterval(iv); });
    sync();
    if(st && st.end){
      if(st.paused){ $('#cd-note').textContent = 'Paused — ' + fmt(st.remaining) + ' remaining'; $('#cd-start').textContent = 'Restart'; $('#cd-pause').hidden = false; $('#cd-pause').textContent = 'Resume'; tick(); }
      else if(st.end > Date.now()){ $('#cd-note').textContent = 'Ends ' + new Date(st.end).toLocaleString(); $('#cd-start').textContent = 'Restart'; $('#cd-pause').hidden = false; iv = setInterval(tick, 250); tick(); }
      else { st = null; lsSet(KEY, null); }
    }
  });
}
PLAYABLES['countdown-timer'] = mountCountdown;

/* ==================================================================
   tools / currency-converter
   ================================================================== */
// tools/currency-converter
function mountCurrencyConverter(container){
  mountEmbed(container, 'TOOL / CURRENCY CONVERTER', function(body){
    var cur = getCurrency(), fx = null;
    body.innerHTML =
      '<div class="cv-layout"><div>'+
        '<div class="tool-grid"><div class="field"><label for="cv-amt">Amount</label><input id="cv-amt" inputmode="decimal" value="100" autocomplete="off"></div>'+
        '<div class="field"><span class="field-label">From</span><div id="cv-from-w"></div></div>'+
        '<div class="field"><span class="field-label">To</span><div id="cv-to-w"></div></div></div>'+
        '<div class="tool-row"><button class="game-btn secondary" id="cv-swap">⇄ Swap</button><button class="game-btn secondary" id="cv-save">Save to history</button></div>'+
        '<div class="err-text" id="cv-err" role="alert"></div>'+
        '<div class="result-card"><div class="result-big" id="cv-out">—</div><div class="result-sub" id="cv-rate"></div></div>'+
        '<div class="result-card"><div class="field-label" style="margin-bottom:8px">The same amount in other currencies</div><dl class="kv" id="cv-more"></dl></div>'+
      '</div></div>';
    var $ = function(s){ return body.querySelector(s); };
    var hist = toolHistory('currency-converter', {same: function(a, b){ return a.text === b.text; }});
    var from = lsGet('vs-cv-from', 'USD'), to = lsGet('vs-cv-to', cur.code === 'USD' ? 'AUD' : cur.code);
    var pf = currencyPicker($('#cv-from-w'), {value: from, onChange: function(c){ from = c; run(); }});
    var pt = currencyPicker($('#cv-to-w'), {value: to, onChange: function(c){ to = c; run(); }});

    function convert(amount, a, b){ return amount / fx.rates[a] * fx.rates[b]; }
    function amount(){ return parseFloat(String($('#cv-amt').value).replace(/,/g, '')); }
    function run(){
      lsSet('vs-cv-from', from); lsSet('vs-cv-to', to);
      if(!fx) return;
      var amt = amount();
      if(!fx.rates[from] || !fx.rates[to]){ $('#cv-out').textContent = '—'; $('#cv-rate').textContent = 'No rate available for that pair.'; return; }
      if(isNaN(amt)){ $('#cv-out').textContent = '—'; $('#cv-more').innerHTML = ''; return; }
      var r = convert(1, from, to);
      $('#cv-out').textContent = fmtMoney(convert(amt, from, to), to);
      $('#cv-rate').textContent = '1 ' + from + ' = ' + r.toLocaleString(undefined, {maximumFractionDigits: 6}) + ' ' + to + '  ·  1 ' + to + ' = ' + (1 / r).toLocaleString(undefined, {maximumFractionDigits: 6}) + ' ' + from +
        '  ·  rates ' + (fx.date || 'today') + (fx.stale ? ' (offline copy)' : '');
      $('#cv-more').innerHTML = ['USD', 'AUD', 'EUR', 'GBP', 'NZD', 'CAD', 'JPY'].filter(function(c){ return c !== from && fx.rates[c]; })
        .map(function(c){ return '<dt>' + c + '</dt><dd>' + esc(fmtMoney(convert(amt, from, c), c)) + '</dd>'; }).join('');
    }
    function save(){
      var amt = amount();
      if(!fx || isNaN(amt) || !fx.rates[from] || !fx.rates[to]) return;
      hist.add({text: amt + ' ' + from + ' → ' + to, result: fmtMoney(convert(amt, from, to), to)});
      notify('Saved to history', 'ok');
    }
    $('#cv-amt').addEventListener('input', run);
    $('#cv-amt').addEventListener('change', function(){ save(); run(); });
    $('#cv-swap').addEventListener('click', function(){ var t = from; from = to; to = t; pf.set(from); pt.set(to); run(); });
    $('#cv-save').addEventListener('click', save);
    hist.mount(body, {title: 'History', format: function(e){ return {main: e.text, sub: e.result}; }});
    fxLoad().then(function(c){ fx = c; pf.setRates(c.rates); pt.setRates(c.rates); run(); }).catch(function(){ $('#cv-err').textContent = 'Exchange rates couldn’t be loaded. Check your connection and reload.'; });
  });
}
PLAYABLES['currency-converter'] = mountCurrencyConverter;

/* ==================================================================
   tools / date-calculator
   ================================================================== */
// Dates are handled as UTC midnights so daylight-saving changes never skew day counts.

function mountDateCalc(container){
  mountEmbed(container, 'TOOL / DATE CALCULATOR', function(body){
    var today = new Date().toISOString().slice(0, 10);
    body.innerHTML =
      '<div class="result-card"><div class="field-label" style="margin-bottom:10px">Difference between two dates</div>'+
        '<div class="tool-grid two"><div class="field"><label for="dc-a">From</label><input id="dc-a" type="date"></div><div class="field"><label for="dc-b">To</label><input id="dc-b" type="date"></div></div>'+
        '<div id="dc-diff" class="mono-out"></div></div>'+
      '<div class="result-card"><div class="field-label" style="margin-bottom:10px">Add or subtract time</div>'+
        '<div class="tool-grid"><div class="field"><label for="dc-base">Start date</label><input id="dc-base" type="date"></div>'+
        '<div class="field"><label for="dc-op">Operation</label><select id="dc-op"><option value="1">Add</option><option value="-1">Subtract</option></select></div>'+
        '<div class="field"><label for="dc-n">Amount</label><input id="dc-n" type="number" value="30"></div>'+
        '<div class="field"><label for="dc-unit">Unit</label><select id="dc-unit"><option value="d">Days</option><option value="w">Weeks</option><option value="m">Months</option><option value="y">Years</option></select></div></div>'+
        '<div id="dc-add" class="result-big" style="font-size:24px"></div></div>';
    var $ = function(s){ return body.querySelector(s); };
    if(!$('#dc-a').value) $('#dc-a').value = today;
    if(!$('#dc-base').value) $('#dc-base').value = today;
    var hist = toolHistory('date-calculator', {same:function(a, b){ return a.text === b.text; }});
    var DAY = 86400000, WD = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    function utc(s){ var p = s.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
    function show(d){ return WD[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + d.toLocaleString('en-AU', {month:'long', timeZone:'UTC'}) + ' ' + d.getUTCFullYear(); }
    function diff(save){
      var a = $('#dc-a').value, b = $('#dc-b').value, out = $('#dc-diff');
      if(!a || !b){ out.textContent = 'Pick two dates.'; return; }
      var A = utc(a), B = utc(b), neg = B < A; if(neg){ var t = A; A = B; B = t; }
      var days = Math.round((B - A) / DAY);
      var y = B.getUTCFullYear() - A.getUTCFullYear(), m = B.getUTCMonth() - A.getUTCMonth(), d = B.getUTCDate() - A.getUTCDate();
      if(d < 0){ m--; d += new Date(Date.UTC(B.getUTCFullYear(), B.getUTCMonth(), 0)).getUTCDate(); }
      if(m < 0){ y--; m += 12; }
      var text = (neg ? 'Earlier by ' : '') + y + ' years, ' + m + ' months, ' + d + ' days';
      out.textContent = days.toLocaleString() + ' days total  (' + Math.floor(days / 7) + ' weeks, ' + days % 7 + ' days)\n' + text;
      if(save) hist.add({text:a + ' → ' + b + ' = ' + days + ' days', sub:text});
    }
    function add(save){
      var base = $('#dc-base').value, n = parseInt($('#dc-n').value, 10), out = $('#dc-add');
      if(!base || isNaN(n)){ out.textContent = '—'; return; }
      var d = utc(base), k = n * (+$('#dc-op').value), u = $('#dc-unit').value;
      if(u === 'd') d = new Date(d.getTime() + k * DAY);
      else if(u === 'w') d = new Date(d.getTime() + k * 7 * DAY);
      else {
        var day = d.getUTCDate(); d.setUTCDate(1);
        if(u === 'm') d.setUTCMonth(d.getUTCMonth() + k); else d.setUTCFullYear(d.getUTCFullYear() + k);
        var last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, last));
      }
      out.textContent = show(d);
      if(save) hist.add({text:base + (k < 0 ? ' − ' : ' + ') + Math.abs(n) + ' ' + $('#dc-unit').selectedOptions[0].text.toLowerCase() + ' = ' + d.toISOString().slice(0, 10), sub:show(d)});
    }
    body.addEventListener('input', function(){ diff(false); add(false); });
    body.addEventListener('change', function(){ diff(true); add(true); });
    hist.mount(body, {title:'History', format:function(e){ return {main:e.text, sub:e.sub}; }});
    diff(false); add(false);
  });
}
PLAYABLES['date-calculator'] = mountDateCalc;

/* ==================================================================
   tools / device-info
   ================================================================== */
/* ---------------- Device Info ---------------- */
function mountDeviceInfo(container){
  mountEmbed(container, 'TOOL / DEVICE INFO', function(body){
    body.innerHTML = '<div class="tool-output">Scanning…</div>';
    var nav = navigator, ua = nav.userAgent;
    var browser = ua.indexOf('Edg/')>-1?'Edge':ua.indexOf('Chrome/')>-1?'Chrome':ua.indexOf('Firefox/')>-1?'Firefox':ua.indexOf('Safari/')>-1?'Safari':'Unknown';
    var os = /Win/.test(ua)?'Windows':/Mac/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':/Android/.test(ua)?'Android':/iPhone|iPad/.test(ua)?'iOS':'Unknown';
    var rows = [
      ['Browser', browser], ['OS', os], ['Platform', nav.platform||'—'],
      ['CPU cores', nav.hardwareConcurrency||'—'], ['Device RAM', nav.deviceMemory ? nav.deviceMemory+'GB' : '—'],
      ['Screen', screen.width+'×'+screen.height], ['Viewport', window.innerWidth+'×'+window.innerHeight],
      ['Pixel ratio', (window.devicePixelRatio||1)+'x'], ['Language', nav.language],
      ['Online', nav.onLine ? 'Yes' : 'No'], ['Cookies enabled', nav.cookieEnabled ? 'Yes' : 'No'],
      ['Touch support', nav.maxTouchPoints>0 ? 'Yes ('+nav.maxTouchPoints+' pts)' : 'No'],
    ];
    function render(publicIp, publicIpv6){
      body.innerHTML = '<div class="di-wrap">'+
        (publicIp ? '<div class="di-ip"><b>Public IPv4:</b> <span id="di-ip4">'+esc(publicIp)+'</span> <button type="button" class="game-btn secondary" id="di-copy4">Copy</button></div>' : '<div class="tool-msg">Public IPv4 unavailable (offline or blocked)</div>')+
        (publicIpv6 ? '<div class="di-ip"><b>Public IPv6:</b> <span id="di-ip6">'+esc(publicIpv6)+'</span> <button type="button" class="game-btn secondary" id="di-copy6">Copy</button></div>' : '<div class="tool-msg">Public IPv6 unavailable or not supported by this connection</div>')+
        '<p class="hint">Public IP addresses are requested from ipify, an external service. Your browser sends the request directly to that provider.</p>'+
        '<div class="di-grid">'+rows.map(function(r){ return '<div class="di-row"><span>'+r[0]+'</span><b>'+esc(String(r[1]))+'</b></div>'; }).join('')+'</div>'+
      '</div>';
      [['di-copy4',publicIp],['di-copy6',publicIpv6]].forEach(function(x){ var b=body.querySelector('#'+x[0]); if(b) b.addEventListener('click',function(){ if(navigator.clipboard&&navigator.clipboard.writeText) navigator.clipboard.writeText(x[1]).then(function(){notify('IP address copied','ok');}).catch(function(){notify('Clipboard access was blocked','warn');}); else notify('Clipboard is not supported in this browser','warn'); }); });
    }
    Promise.all([
      fetch('https://api.ipify.org?format=json').then(function(r){ if(!r.ok) throw new Error('IPv4 lookup failed'); return r.json(); }).then(function(d){ return d.ip; }).catch(function(){ return null; }),
      fetch('https://api6.ipify.org?format=json').then(function(r){ if(!r.ok) throw new Error('IPv6 lookup failed'); return r.json(); }).then(function(d){ return d.ip; }).catch(function(){ return null; })
    ]).then(function(ips){ render(ips[0],ips[1]); });
  });
}
PLAYABLES['device-info'] = mountDeviceInfo;

/* ==================================================================
   tools / dice-coin
   ================================================================== */
function mountDiceCoin(container){
  mountEmbed(container, 'TOOL / DICE & COIN', function(body){
    var SIDES = [4, 6, 8, 10, 12, 20, 100];
    body.innerHTML =
      '<div class="tool-row"><div class="field" style="width:120px"><label for="dc-sides">Dice type</label><select id="dc-sides">'+SIDES.map(function(s){ return '<option value="'+s+'"'+(s === 6 ? ' selected' : '')+'>d'+s+'</option>'; }).join('')+'</select></div>'+
        '<div class="field" style="width:110px"><label for="dc-count">How many</label><input id="dc-count" type="number" min="1" max="10" value="2"></div>'+
        '<button class="game-btn" id="dc-roll">Roll</button><button class="game-btn secondary" id="dc-flip">Flip a coin</button></div>'+
      '<div class="result-card" id="dc-out"><div class="result-sub">Roll some dice or flip a coin.</div></div>';
    var $ = function(s){ return body.querySelector(s); };
    var hist = toolHistory('dice-coin');
    function rnd(n){
      if(window.crypto && crypto.getRandomValues){
        var max = Math.floor(4294967296 / n) * n, b = new Uint32Array(1);
        do { crypto.getRandomValues(b); } while(b[0] >= max);
        return b[0] % n;
      }
      return Math.floor(Math.random() * n);
    }
    $('#dc-roll').addEventListener('click', function(){
      var sides = +$('#dc-sides').value, n = Math.max(1, Math.min(10, parseInt($('#dc-count').value, 10) || 1)), r = [], sum = 0;
      for(var i = 0; i < n; i++){ var v = rnd(sides) + 1; r.push(v); sum += v; }
      $('#dc-out').innerHTML = '<div class="dice-row">'+r.map(function(v){ return '<span class="die">'+v+'</span>'; }).join('')+'</div>'+
        '<div class="result-big">'+sum+'</div><div class="result-sub">'+n+'d'+sides+(n > 1 ? ' total' : '')+'</div>';
      hist.add({text:n+'d'+sides+' → '+r.join(', ')+(n > 1 ? ' = '+sum : '')});
    });
    $('#dc-flip').addEventListener('click', function(){
      var heads = rnd(2) === 0;
      $('#dc-out').innerHTML = '<div class="coin">'+(heads ? 'HEADS' : 'TAILS')+'</div><div class="result-sub">Coin flip</div>';
      hist.add({text:'Coin → '+(heads ? 'Heads' : 'Tails')});
    });
    hist.mount(body, {title:'Roll history', format:function(e){ return {main:e.text}; }});
  });
}
PLAYABLES['dice-coin'] = mountDiceCoin;

/* ==================================================================
   tools / diff-checker
   ================================================================== */
/* ---------------- Diff Checker ---------------- */
function mountDiffChecker(container){
  mountEmbed(container, 'TOOL / DIFF CHECKER', function(body){
    body.innerHTML =
      '<div class="diff-columns">'+
        '<div><div class="tool-msg">Original</div><textarea class="tool-textarea" id="diff-a"></textarea></div>'+
        '<div><div class="tool-msg">Modified</div><textarea class="tool-textarea" id="diff-b"></textarea></div>'+
      '</div>'+
      '<div class="tool-row"><button class="game-btn" id="diff-run">Compare</button></div>'+
      '<div class="tool-output" id="diff-out" style="font-family:monospace"></div>';
    function lcs(a,b){
      var m=a.length,n=b.length, dp=[];
      for(var i=0;i<=m;i++){ dp.push(new Array(n+1).fill(0)); }
      for(i=1;i<=m;i++) for(var j=1;j<=n;j++) dp[i][j] = a[i-1]===b[j-1] ? dp[i-1][j-1]+1 : Math.max(dp[i-1][j],dp[i][j-1]);
      return dp;
    }
    function backtrack(dp,a,b,i,j){
      if(i===0 && j===0) return [];
      if(i===0) return backtrack(dp,a,b,0,j-1).concat([{type:'add',line:b[j-1]}]);
      if(j===0) return backtrack(dp,a,b,i-1,0).concat([{type:'del',line:a[i-1]}]);
      if(a[i-1]===b[j-1]) return backtrack(dp,a,b,i-1,j-1).concat([{type:'ctx',line:a[i-1]}]);
      if(dp[i-1][j] >= dp[i][j-1]) return backtrack(dp,a,b,i-1,j).concat([{type:'del',line:a[i-1]}]);
      return backtrack(dp,a,b,i,j-1).concat([{type:'add',line:b[j-1]}]);
    }
    function run(){
      var a = body.querySelector('#diff-a').value.split('\n');
      var b = body.querySelector('#diff-b').value.split('\n');
      if(a.length*b.length>300000){body.querySelector('#diff-out').textContent='This comparison is too large for the line-by-line algorithm. Try comparing smaller sections (up to roughly 500 lines per side, depending on length).';return;}
      var dp = lcs(a,b);
      var ops = backtrack(dp,a,b,a.length,b.length);
      var adds=0, dels=0;
      var html = ops.map(function(o){
        if(o.type==='add') adds++;
        if(o.type==='del') dels++;
        var color = o.type==='add' ? '#36c979' : o.type==='del' ? '#ff535e' : 'var(--muted)';
        var prefix = o.type==='add' ? '+ ' : o.type==='del' ? '- ' : '  ';
        return '<div style="color:'+color+'">'+prefix+esc(o.line)+'</div>';
      }).join('');
      body.querySelector('#diff-out').innerHTML = '<div class="tool-msg">+'+adds+' added, -'+dels+' removed</div>'+html;
    }
    body.querySelector('#diff-run').addEventListener('click', run);
  });
}
PLAYABLES['diff-checker'] = mountDiffChecker;

/* ==================================================================
   tools / file-converter
   ================================================================== */
// One converter for everything: images, video, GIFs, audio and documents. Runs entirely in the browser; nothing is uploaded.

/* ---------- shared loaders: FFmpeg (WebAssembly), pdf.js and pdf-lib are fetched from jsDelivr on first use ---------- */
var vsLibCache = {};
function vsLoadScript(url){
  if(!vsLibCache[url]) vsLibCache[url] = new Promise(function(res, rej){
    var s = document.createElement('script'); s.src = url; s.onload = res;
    s.onerror = function(){ delete vsLibCache[url]; rej(new Error('A helper library could not be loaded. Check your connection and try again.')); };
    document.head.appendChild(s);
  });
  return vsLibCache[url];
}
function vsLoadPdfLib(){ return window.PDFLib ? Promise.resolve(window.PDFLib) : vsLoadScript('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js').then(function(){ return window.PDFLib; }); }
function vsLoadPdfJs(){
  if(window.pdfjsLib && window.pdfjsLib._vsReady) return Promise.resolve(window.pdfjsLib);
  var base = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
  return vsLoadScript(base + 'pdf.min.js').then(function(){ return fetch(base + 'pdf.worker.min.js'); }).then(function(r){ if(!r.ok) throw new Error('The PDF engine could not be loaded.'); return r.text(); }).then(function(t){
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([t], {type: 'text/javascript'}));
    window.pdfjsLib._vsReady = true; return window.pdfjsLib;
  });
}
var vsFF = {inst: null, loading: null, progress: null, lastErr: ''};
function vsLoadFFmpeg(onStatus){
  if(vsFF.inst) return Promise.resolve(vsFF.inst);
  if(vsFF.loading) return vsFF.loading;
  var base = 'https://cdn.jsdelivr.net/npm/', core = base + '@ffmpeg/core@0.12.6/dist/esm/';  /* module worker (needed for a cross-origin CDN) requires the ESM core */
  if(onStatus) onStatus('Loading the FFmpeg engine (first use only)…');
  vsFF.loading = Promise.all([vsLoadScript(base + '@ffmpeg/ffmpeg@0.12.10/dist/umd/ffmpeg.js'), vsLoadScript(base + '@ffmpeg/util@0.12.1/dist/umd/index.js')]).then(function(){
    var U = window.FFmpegUtil, e = new window.FFmpegWASM.FFmpeg();
    e.on('progress', function(p){ if(vsFF.progress && isFinite(p.progress)) vsFF.progress(Math.max(0, Math.min(1, p.progress))); });
    e.on('log', function(m){ if(m.message && /error|invalid|unsupported|no such|not found/i.test(m.message)) vsFF.lastErr = m.message; });
    return Promise.all([U.toBlobURL(base + '@ffmpeg/ffmpeg@0.12.10/dist/umd/814.ffmpeg.js', 'text/javascript'), U.toBlobURL(core + 'ffmpeg-core.js', 'text/javascript'), U.toBlobURL(core + 'ffmpeg-core.wasm', 'application/wasm')]).then(function(u){
      return e.load({classWorkerURL: u[0], coreURL: u[1], wasmURL: u[2]});
    }).then(function(){ vsFF.inst = e; vsFF.loading = null; return e; });
  }).catch(function(err){ vsFF.loading = null; throw err; });
  return vsFF.loading;
}

/* Minimal GIF89a encoder: shared median-cut palette, optional dithering and transparency, LZW compression.
   frames: [{data: Uint8ClampedArray (RGBA), delay: centiseconds}], all frames share width x height. */
function encodeGif(frames, w, h, opt){
  opt = opt || {};
  var maxColors = Math.max(2, Math.min(256, opt.colors || 256)), transparent = !!opt.transparent, loop = opt.loop === false ? -1 : 0;
  var nColors = transparent ? maxColors - 1 : maxColors;

  /* ---- palette: median cut over a sample of opaque pixels from every frame ---- */
  var sample = [], total = 0, i, f, d;
  frames.forEach(function(fr){ total += fr.data.length / 4; });
  var step = Math.max(1, Math.floor(total / 60000));
  frames.forEach(function(fr){
    d = fr.data;
    for(i = 0; i < d.length; i += 4 * step){
      if(transparent && d[i + 3] < 128) continue;
      sample.push(d[i] << 16 | d[i + 1] << 8 | d[i + 2]);
    }
  });
  if(!sample.length) sample.push(0);
  var boxes = [sample];
  function range(box){
    var mn = [255, 255, 255], mx = [0, 0, 0];
    for(var k = 0; k < box.length; k++){
      var c = box[k], ch = [c >> 16, (c >> 8) & 255, c & 255];
      for(var j = 0; j < 3; j++){ if(ch[j] < mn[j]) mn[j] = ch[j]; if(ch[j] > mx[j]) mx[j] = ch[j]; }
    }
    var r = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], axis = r[0] >= r[1] && r[0] >= r[2] ? 0 : r[1] >= r[2] ? 1 : 2;
    return {axis: axis, size: r[axis]};
  }
  while(boxes.length < nColors){
    var bi = -1, best = 0;
    for(i = 0; i < boxes.length; i++){
      if(boxes[i].length < 2) continue;
      var rg = range(boxes[i]), score = rg.size * Math.log(boxes[i].length + 1);
      if(rg.size > 0 && score > best){ best = score; bi = i; }
    }
    if(bi < 0) break;
    var box = boxes[bi], ax = range(box).axis, shift = 16 - 8 * ax;
    box.sort(function(a, b){ return ((a >> shift) & 255) - ((b >> shift) & 255); });
    var mid = box.length >> 1;
    boxes.splice(bi, 1, box.slice(0, mid), box.slice(mid));
  }
  var pal = boxes.map(function(b){
    var r = 0, g = 0, bl = 0;
    for(var k = 0; k < b.length; k++){ r += b[k] >> 16; g += (b[k] >> 8) & 255; bl += b[k] & 255; }
    return [Math.round(r / b.length), Math.round(g / b.length), Math.round(bl / b.length)];
  });
  var tIndex = -1;
  if(transparent){ tIndex = pal.length; pal.push([0, 0, 0]); }
  var bits = 1; while((1 << bits) < pal.length) bits++;
  var size = 1 << bits; while(pal.length < size) pal.push([0, 0, 0]);

  /* ---- nearest colour lookup (cached on a 15-bit key) ---- */
  var cache = new Int16Array(32768).fill(-1), real = transparent ? pal.length - 1 : pal.length;
  function nearest(r, g, b){
    var key = (r >> 3) << 10 | (g >> 3) << 5 | (b >> 3), c = cache[key];
    if(c >= 0) return c;
    var bd = 1e9, bx = 0, rr = (r & 248) | 4, gg = (g & 248) | 4, bb = (b & 248) | 4;
    for(var k = 0; k < real; k++){
      if(k === tIndex) continue;
      var p = pal[k], dr = p[0] - rr, dg = p[1] - gg, db = p[2] - bb, dist = dr * dr * 3 + dg * dg * 4 + db * db * 2;
      if(dist < bd){ bd = dist; bx = k; }
    }
    cache[key] = bx; return bx;
  }
  function indexFrame(data){
    var out = new Uint8Array(w * h), n = w * h, p, a;
    if(opt.dither){
      var errs = new Float32Array((w + 2) * 6), cur = 0, nxt = (w + 2) * 3, y, x, k, e;
      for(y = 0; y < h; y++){
        for(x = 0; x < w; x++){
          p = (y * w + x) * 4;
          if(transparent && data[p + 3] < 128){ out[y * w + x] = tIndex; continue; }
          var c3 = [0, 0, 0];
          for(k = 0; k < 3; k++){ var v = data[p + k] + errs[cur + (x + 1) * 3 + k]; c3[k] = v < 0 ? 0 : v > 255 ? 255 : v; }
          var idx = nearest(c3[0] | 0, c3[1] | 0, c3[2] | 0), q = pal[idx];
          out[y * w + x] = idx;
          for(k = 0; k < 3; k++){
            e = c3[k] - q[k];
            errs[cur + (x + 2) * 3 + k] += e * 7 / 16;
            errs[nxt + x * 3 + k] += e * 3 / 16;
            errs[nxt + (x + 1) * 3 + k] += e * 5 / 16;
            errs[nxt + (x + 2) * 3 + k] += e * 1 / 16;
          }
        }
        var t = cur; cur = nxt; nxt = t;
        for(k = 0; k < (w + 2) * 3; k++) errs[nxt + k] = 0;
      }
      return out;
    }
    for(p = 0; p < n; p++){
      a = p * 4;
      out[p] = transparent && data[a + 3] < 128 ? tIndex : nearest(data[a], data[a + 1], data[a + 2]);
    }
    return out;
  }

  /* ---- LZW ---- */
  function lzw(idx, minCode){
    var clear = 1 << minCode, eoi = clear + 1, next = eoi + 1, codeSize = minCode + 1;
    var out = [], cur = 0, nbits = 0, block = [];
    var tbl = new Int32Array(4096 * 256), stamp = new Int32Array(4096 * 256), gen = 1;
    function emit(code){
      cur |= code << nbits; nbits += codeSize;
      while(nbits >= 8){ block.push(cur & 255); cur >>>= 8; nbits -= 8; if(block.length === 255){ out.push(255); for(var q = 0; q < 255; q++) out.push(block[q]); block = []; } }
    }
    emit(clear);
    var prefix = idx[0];
    for(var k = 1; k < idx.length; k++){
      var c = idx[k], key = prefix << 8 | c;
      if(stamp[key] === gen){ prefix = tbl[key]; continue; }
      emit(prefix);
      if(next < 4096){
        stamp[key] = gen; tbl[key] = next++;
        if(next - 1 === (1 << codeSize) && codeSize < 12) codeSize++;
      } else { emit(clear); gen++; next = eoi + 1; codeSize = minCode + 1; }
      prefix = c;
    }
    emit(prefix); emit(eoi);
    if(nbits > 0) block.push(cur & 255);
    if(block.length){ out.push(block.length); for(var m = 0; m < block.length; m++) out.push(block[m]); }
    out.push(0);
    return out;
  }

  /* ---- assemble file ---- */
  var bytes = [];
  function u16(v){ bytes.push(v & 255, (v >> 8) & 255); }
  function str(s){ for(var k = 0; k < s.length; k++) bytes.push(s.charCodeAt(k)); }
  var minCode = Math.max(2, bits);
  str('GIF89a'); u16(w); u16(h); bytes.push(0x80 | 0x70 | (bits - 1), 0, 0);
  pal.forEach(function(c){ bytes.push(c[0], c[1], c[2]); });
  if(frames.length > 1 && loop === 0){ bytes.push(0x21, 0xFF, 11); str('NETSCAPE2.0'); bytes.push(3, 1, 0, 0, 0); }
  frames.forEach(function(fr){
    var packed = (transparent ? 2 : 1) << 2 | (transparent ? 1 : 0);
    bytes.push(0x21, 0xF9, 4, packed); u16(Math.max(2, Math.round(fr.delay || 10))); bytes.push(tIndex >= 0 ? tIndex : 0, 0);
    bytes.push(0x2C); u16(0); u16(0); u16(w); u16(h); bytes.push(0, minCode);
    var data = lzw(indexFrame(fr.data), minCode);
    for(var k = 0; k < data.length; k++) bytes.push(data[k]);
  });
  bytes.push(0x3B);
  return new Blob([new Uint8Array(bytes)], {type: 'image/gif'});
}

function mountFileConverter(container){
  mountEmbed(container, 'TOOL / FILE CONVERTER', function(body){
    var MODES = {
      img: {label: 'Images', accept: 'image/*,.heic,.heif,.avif,.ico,.bmp,.tif,.tiff,.svg,.gif,.webp,.jfif', hint: 'PNG, JPG, WebP, GIF, BMP, SVG, AVIF and ICO can be read. HEIC and TIFF only open in Safari.'},
      vid: {label: 'Video & GIF', accept: 'video/*,image/gif,.gif,.mkv,.avi,.mov,.flv,.wmv,.m4v,.3gp,.ts,.mpg,.mpeg,.webm', hint: 'MP4, MOV, MKV, WebM, AVI and animated GIFs. Needs the FFmpeg engine (downloads once).'},
      aud: {label: 'Audio', accept: 'audio/*,.mp3,.wav,.flac,.ogg,.oga,.m4a,.aac,.opus,.wma,.aiff', hint: 'MP3, WAV, FLAC, OGG, M4A, Opus, AAC and more.'},
      doc: {label: 'Documents', accept: '.txt,.md,.markdown,.csv,.json,.html,.htm,.xml,.log,.pdf,application/pdf,text/*', hint: 'Text, Markdown, HTML, CSV, JSON and PDF.'}
    };
    var FORMATS = {
      img: [['png', 'PNG'], ['jpeg', 'JPEG'], ['webp', 'WebP'], ['avif', 'AVIF'], ['bmp', 'BMP'], ['ico', 'ICO (icon)'], ['gif', 'GIF'], ['pdf', 'PDF']],
      vid: [['mp4', 'MP4 (H.264)'], ['webm', 'WebM'], ['mov', 'MOV'], ['mkv', 'MKV'], ['avi', 'AVI'], ['gif', 'Animated GIF'], ['webp', 'Animated WebP'], ['png', 'PNG (single frame)'], ['jpg', 'JPG (single frame)'], ['mp3', 'MP3 (audio only)'], ['m4a', 'M4A / AAC (audio only)'], ['ogg', 'OGG (audio only)'], ['opus', 'Opus (audio only)'], ['wav', 'WAV (audio only)'], ['flac', 'FLAC (audio only)']],
      aud: [['mp3', 'MP3'], ['m4a', 'M4A / AAC'], ['ogg', 'OGG Vorbis'], ['opus', 'Opus'], ['wav', 'WAV'], ['flac', 'FLAC']],
      doc: [['pdf', 'PDF'], ['html', 'HTML'], ['txt', 'Plain text'], ['json', 'JSON'], ['csv', 'CSV'], ['png', 'PNG pages (from PDF)'], ['jpg', 'JPG pages (from PDF)']]
    };
    var DOC_TARGETS = {pdf: ['txt', 'png', 'jpg'], csv: ['json', 'pdf'], json: ['csv', 'pdf'], md: ['html', 'txt', 'pdf'], html: ['txt', 'pdf'], txt: ['pdf', 'html']};
    var MIME = {mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska', avi: 'video/x-msvideo', gif: 'image/gif', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', opus: 'audio/ogg', wav: 'audio/wav', flac: 'audio/flac'};

    function opt(v, l, sel){ return '<option value="' + v + '"' + (sel ? ' selected' : '') + '>' + l + '</option>'; }
    function field(id, label, inner, m, f){ return '<div class="field" id="' + id + '-f" data-m="' + m + '"' + (f ? ' data-f="' + f + '"' : '') + '><label for="' + id + '">' + label + '</label>' + inner + '</div>'; }
    body.innerHTML =
      '<div class="tool-row"><span class="seg slide tabs-line" id="fv-seg"><i class="seg-thumb"></i>' + Object.keys(MODES).map(function(k, i){ return '<button type="button" data-m="' + k + '"' + (i ? '' : ' class="on"') + '>' + MODES[k].label + '</button>'; }).join('') + '</span></div>' +
      '<label class="fv-drop" id="fv-drop" for="fv-file"><b>Drop files here</b> or click to choose<span id="fv-hint"></span></label>' +
      '<input type="file" id="fv-file" multiple hidden data-nopersist>' +
      '<div class="tool-grid">' +
        '<div class="field"><label for="fv-fmt">Convert to</label><select id="fv-fmt"></select></div>' +
        field('fv-q', 'Quality <span id="fv-qv">90</span>%', '<input id="fv-q" type="range" min="10" max="100" value="90">', 'img', 'jpeg webp avif pdf') +
        field('fv-w', 'Max width (px)', '<input id="fv-w" inputmode="numeric" placeholder="Original">', 'img', 'png jpeg webp avif bmp gif pdf') +
        field('fv-h', 'Max height (px)', '<input id="fv-h" inputmode="numeric" placeholder="Original">', 'img', 'png jpeg webp avif bmp gif pdf') +
        field('fv-bg', 'Background for transparent areas', '<input id="fv-bg" type="color" class="big" value="#ffffff">', 'img', 'jpeg bmp pdf gif') +
        field('fv-gcol', 'GIF colours', '<select id="fv-gcol">' + opt(256, '256', 1) + opt(128, '128') + opt(64, '64') + opt(32, '32') + opt(16, '16') + '</select>', 'img', 'gif') +
        field('fv-delay', 'Frame delay (ms)', '<input id="fv-delay" inputmode="numeric" value="500">', 'img', 'gif') +
        field('vc-w', 'Max width', '<select id="vc-w">' + opt(0, 'Keep original') + [1920, 1280, 854, 640, 480, 320].map(function(n){ return opt(n, n + ' px'); }).join('') + '</select>', 'vid', 'mp4 webm mov mkv avi gif webp png jpg') +
        field('vc-fps', 'Frame rate', '<select id="vc-fps">' + opt(0, 'Keep original') + [30, 24, 15, 12, 10, 5].map(function(n){ return opt(n, n + ' fps'); }).join('') + '</select>', 'vid', 'mp4 webm mov mkv avi gif webp') +
        field('vc-q', 'Quality <span id="vc-qv">Balanced</span>', '<input id="vc-q" type="range" min="1" max="5" value="3">', 'vid', 'mp4 webm mov mkv avi gif webp jpg mp3 m4a ogg opus') +
        field('vc-ss', 'Start at (seconds)', '<input id="vc-ss" inputmode="decimal" placeholder="0">', 'vid') +
        field('vc-t', 'Length (seconds)', '<input id="vc-t" inputmode="decimal" placeholder="Whole file">', 'vid', 'mp4 webm mov mkv avi gif webp mp3 m4a ogg opus wav flac') +
        field('ac-br', 'Bitrate', '<select id="ac-br">' + opt('src', 'Source (match input)', 1) + opt('64k', '64 kbps') + opt('96k', '96 kbps') + opt('128k', '128 kbps') + opt('192k', '192 kbps') + opt('256k', '256 kbps') + opt('320k', '320 kbps') + '</select>', 'aud', 'mp3 m4a ogg opus') +
        field('ac-rate', 'Sample rate', '<select id="ac-rate">' + opt(0, 'Keep original') + opt(48000, '48 kHz') + opt(44100, '44.1 kHz') + opt(22050, '22.05 kHz') + opt(16000, '16 kHz') + '</select>', 'aud', 'mp3 m4a ogg wav flac') +
        field('fv-dscale', 'Page resolution', '<select id="fv-dscale">' + opt(1, 'Standard (1×)') + opt(1.5, 'Sharp (1.5×)') + opt(2, 'High (2×)', 1) + opt(3, 'Very high (3×)') + '</select>', 'doc', 'png jpg') +
      '</div>' +
      '<div class="tool-row" id="fv-icorow" data-m="img" data-f="ico"><span class="field-label">Icon sizes</span>' + [16, 32, 48, 64, 128, 256].map(function(s){ return '<label><input type="checkbox" id="fv-ico' + s + '"' + ([16, 32, 48, 256].indexOf(s) > -1 ? ' checked' : '') + '> ' + s + '</label>'; }).join(' ') + '</div>' +
      '<div class="tool-row" id="fv-mergerow" data-m="img" data-f="pdf gif"><label><input type="checkbox" id="fv-merge"> <span id="fv-mergel"></span></label></div>' +
      '<div class="tool-row" id="fv-gifrow" data-m="img" data-f="gif"><label><input type="checkbox" id="fv-dither"> Dither (smoother gradients, bigger file)</label> <label><input type="checkbox" id="fv-gtrans" checked> Keep transparency</label> <label id="fv-gloopl"><input type="checkbox" id="fv-gloop" checked> Loop forever</label></div>' +
      '<div class="tool-row" id="vc-chk" data-m="vid" data-f="mp4 webm mov mkv avi gif webp"><label id="vc-mutel"><input type="checkbox" id="vc-mute"> Remove audio</label> <label id="vc-loopl"><input type="checkbox" id="vc-loop" checked> Loop forever</label></div>' +
      '<div class="tool-row" id="ac-chk" data-m="aud" data-f="mp3 m4a ogg opus wav flac"><label><input type="checkbox" id="ac-mono"> Mix down to mono</label></div>' +
      '<div class="tool-row"><button class="game-btn" id="fv-go" disabled>Convert</button><button class="game-btn secondary" id="fv-cancel" hidden>Cancel</button><button class="game-btn secondary" id="fv-zip" disabled>Download all (.zip)</button><button class="game-btn secondary" id="fv-clear" disabled>Clear</button><span class="hint" id="fv-sum"></span></div>' +
      '<div style="height:8px;background:var(--surface-2);border:1px solid var(--line);border-radius:6px;overflow:hidden" id="fv-bar" hidden><div id="fv-fill" style="height:100%;width:0;background:var(--accent)"></div></div>' +
      '<div class="gd-list" id="fv-list" hidden></div><div id="fv-prev"></div>';

    var $ = function(s){ return body.querySelector(s); };
    var items = [], busy = false, seq = 0, cancelled = false, mode = 'img', fmtTouched = false, QL = ['Smallest', 'Small', 'Balanced', 'Good', 'Best'];
    function canEncode(t){ try { return document.createElement('canvas').toDataURL(t).indexOf('data:' + t) === 0; } catch(e){ return false; } }
    if(!canEncode('image/avif')) FORMATS.img = FORMATS.img.filter(function(f){ return f[0] !== 'avif'; });
    function extOf(n){ return ((n || '').match(/\.([^.]+)$/) || [, ''])[1].toLowerCase(); }
    function baseName(n){ return n.replace(/\.[^.]+$/, '') || 'file'; }

    /* ---------- encoders ---------- */
    function latin1(s){ var u = new Uint8Array(s.length); for(var i = 0; i < s.length; i++){ var c = s.charCodeAt(i); u[i] = c < 256 ? c : 63; } return u; }
    function readImage(file){
      return new Promise(function(res, rej){
        var url = URL.createObjectURL(file), im = new Image();
        im.onload = function(){ res({im: im, url: url, w: im.naturalWidth || 1024, h: im.naturalHeight || (im.naturalWidth ? 0 : 768)}); };
        im.onerror = function(){ URL.revokeObjectURL(url); rej(new Error('This browser can’t read that image format')); };
        im.src = url;
      });
    }
    function canvasFor(src, o){
      var w = src.w, h = src.h, r = Math.min(o.maxW ? o.maxW / w : 1, o.maxH ? o.maxH / h : 1, 1);
      w = Math.max(1, Math.round(w * r)); h = Math.max(1, Math.round(h * r));
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d');
      if(o.bg){ x.fillStyle = o.bg; x.fillRect(0, 0, w, h); }
      x.drawImage(src.im, 0, 0, w, h);
      return c;
    }
    function toBlob(c, type, q){ return new Promise(function(res){ c.toBlob(res, type, q); }); }
    function encodeBMP(c){
      var w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, row = Math.ceil(w * 3 / 4) * 4, size = 54 + row * h;
      var buf = new ArrayBuffer(size), v = new DataView(buf), u = new Uint8Array(buf);
      u[0] = 66; u[1] = 77; v.setUint32(2, size, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true); v.setInt32(18, w, true); v.setInt32(22, h, true);
      v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, row * h, true); v.setInt32(38, 2835, true); v.setInt32(42, 2835, true);
      for(var y = 0; y < h; y++){ var o = 54 + (h - 1 - y) * row; for(var x = 0; x < w; x++){ var s = (y * w + x) * 4, p = o + x * 3; u[p] = d[s + 2]; u[p + 1] = d[s + 1]; u[p + 2] = d[s]; } }
      return new Blob([buf], {type: 'image/bmp'});
    }
    function encodeICO(src, sizes){
      return Promise.all(sizes.map(function(s){
        var c = document.createElement('canvas'); c.width = c.height = s;
        var r = Math.min(s / src.w, s / src.h), dw = src.w * r, dh = src.h * r;
        c.getContext('2d').drawImage(src.im, (s - dw) / 2, (s - dh) / 2, dw, dh);
        return toBlob(c, 'image/png').then(function(b){ return b.arrayBuffer(); }).then(function(ab){ return {s: s, u: new Uint8Array(ab)}; });
      })).then(function(list){
        var head = 6 + 16 * list.length, total = head; list.forEach(function(l){ total += l.u.length; });
        var buf = new ArrayBuffer(total), v = new DataView(buf), u = new Uint8Array(buf), off = head;
        v.setUint16(2, 1, true); v.setUint16(4, list.length, true);
        list.forEach(function(l, i){
          var p = 6 + i * 16; u[p] = l.s >= 256 ? 0 : l.s; u[p + 1] = l.s >= 256 ? 0 : l.s;
          v.setUint16(p + 4, 1, true); v.setUint16(p + 6, 32, true); v.setUint32(p + 8, l.u.length, true); v.setUint32(p + 12, off, true);
          u.set(l.u, off); off += l.u.length;
        });
        return new Blob([buf], {type: 'image/x-icon'});
      });
    }
    function buildImagePdf(pages){
      var enc = new TextEncoder(), parts = [], offsets = [], pos = 0;
      function add(x){ var u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); pos += u.length; }
      function obj(n, fn){ offsets[n] = pos; add(n + ' 0 obj\n'); fn(); add('\nendobj\n'); }
      add('%PDF-1.4\n');
      var n = pages.length;
      obj(1, function(){ add('<< /Type /Catalog /Pages 2 0 R >>'); });
      obj(2, function(){ add('<< /Type /Pages /Count ' + n + ' /Kids [' + pages.map(function(p, i){ return (3 + 3 * i) + ' 0 R'; }).join(' ') + '] >>'); });
      pages.forEach(function(p, i){
        var pw = Math.round(p.w * .75 * 100) / 100, ph = Math.round(p.h * .75 * 100) / 100, pn = 3 + 3 * i, cn = 4 + 3 * i, im = 5 + 3 * i;
        obj(pn, function(){ add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + im + ' 0 R >> >> /Contents ' + cn + ' 0 R >>'); });
        var cs = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
        obj(cn, function(){ add('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream'); });
        obj(im, function(){ add('<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.jpeg.length + ' >>\nstream\n'); add(p.jpeg); add('\nendstream'); });
      });
      var total = 2 + 3 * n, xref = pos, x = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
      for(var i = 1; i <= total; i++) x += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
      add(x + 'trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
      return new Blob(parts, {type: 'application/pdf'});
    }
    function buildTextPdf(text){
      var COLS = 81, PER = 58, lines = [];
      text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n').forEach(function(l){
        if(!l.length){ lines.push(''); return; }
        while(l.length > COLS){ var cut = l.lastIndexOf(' ', COLS); if(cut < COLS * .5) cut = COLS; lines.push(l.slice(0, cut)); l = l.slice(cut).replace(/^ /, ''); }
        lines.push(l);
      });
      var pages = []; for(var i = 0; i < lines.length; i += PER) pages.push(lines.slice(i, i + PER));
      if(!pages.length) pages.push(['']);
      var parts = [], offsets = [], pos = 0;
      function add(x){ var u = typeof x === 'string' ? latin1(x) : x; parts.push(u); pos += u.length; }
      function obj(n, fn){ offsets[n] = pos; add(n + ' 0 obj\n'); fn(); add('\nendobj\n'); }
      function esc(s){ return s.replace(/[\\()]/g, '\\$&'); }
      add('%PDF-1.4\n');
      obj(1, function(){ add('<< /Type /Catalog /Pages 2 0 R >>'); });
      obj(2, function(){ add('<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map(function(p, i){ return (4 + 2 * i) + ' 0 R'; }).join(' ') + '] >>'); });
      obj(3, function(){ add('<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>'); });
      pages.forEach(function(p, i){
        var pn = 4 + 2 * i, cn = 5 + 2 * i;
        var cs = 'BT /F1 10 Tf 12.5 TL 54 788 Td\n' + p.map(function(l){ return '(' + esc(l) + ') Tj T*'; }).join('\n') + '\nET';
        obj(pn, function(){ add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + cn + ' 0 R >>'); });
        obj(cn, function(){ var b = latin1(cs); add('<< /Length ' + b.length + ' >>\nstream\n'); add(b); add('\nendstream'); });
      });
      var total = 3 + 2 * pages.length, xref = pos, x = 'xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n';
      for(var k = 1; k <= total; k++) x += String(offsets[k]).padStart(10, '0') + ' 00000 n \n';
      add(x + 'trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
      return new Blob(parts, {type: 'application/pdf'});
    }
    function encodeWav(buf, mono){
      var ch = mono ? 1 : Math.min(buf.numberOfChannels, 2), len = buf.length, rate = buf.sampleRate, n = buf.numberOfChannels;
      var dv = new DataView(new ArrayBuffer(44 + len * ch * 2));
      function str(o, s){ for(var i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
      str(0, 'RIFF'); dv.setUint32(4, 36 + len * ch * 2, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
      dv.setUint32(24, rate, true); dv.setUint32(28, rate * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, len * ch * 2, true);
      var chans = []; for(var c = 0; c < n; c++) chans.push(buf.getChannelData(c));
      var off = 44;
      for(var i = 0; i < len; i++){
        for(var k = 0; k < ch; k++){
          var s; if(mono){ s = 0; for(var q = 0; q < n; q++) s += chans[q][i]; s /= n; } else s = chans[k][i];
          s = Math.max(-1, Math.min(1, s)); dv.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7FFF, true); off += 2;
        }
      }
      return new Blob([dv.buffer], {type: 'audio/wav'});
    }
    function decodeAudio(file, rate, mono){
      return file.arrayBuffer().then(function(ab){
        var AC = window.AudioContext || window.webkitAudioContext; if(!AC) throw new Error('Audio decoding isn’t supported here');
        var ctx = new AC();
        return new Promise(function(res, rej){ ctx.decodeAudioData(ab, res, function(){ rej(new Error('This browser can’t decode that file')); }); })
          .then(function(buf){ ctx.close && ctx.close(); return buf; });
      }).then(function(buf){
        if(!rate || rate === buf.sampleRate) return buf;
        var off = new OfflineAudioContext(buf.numberOfChannels, Math.ceil(buf.length * rate / buf.sampleRate), rate), src = off.createBufferSource();
        src.buffer = buf; src.connect(off.destination); src.start();
        return off.startRendering();
      }).then(function(buf){ return encodeWav(buf, mono); });
    }


    /* ---------- FFmpeg (loaded on first use, shared with other tools) ---------- */
    function ffArgs(fmt, input, out, o){
      var a = [], q = o.q;
      var AUD = {mp3: ['libmp3lame'], m4a: ['aac'], ogg: ['libvorbis'], opus: ['libopus'], wav: ['pcm_s16le'], flac: ['flac']};
      if(AUD[fmt]){
        if(o.ss > 0) a.push('-ss', String(o.ss));
        a.push('-i', input);
        if(o.t > 0) a.push('-t', String(o.t));
        a.push('-vn', '-c:a', AUD[fmt][0]);
        if(fmt !== 'wav' && fmt !== 'flac') a.push('-b:a', o.br);
        if(o.rate > 0 && fmt !== 'opus') a.push('-ar', String(o.rate));
        if(o.mono) a.push('-ac', '1');
        a.push(out); return a;
      }
      if(o.ss > 0) a.push('-ss', String(o.ss));
      a.push('-i', input);
      if(o.t > 0 && fmt !== 'png' && fmt !== 'jpg') a.push('-t', String(o.t));
      var even = o.w > 0 ? "scale='min(" + o.w + ",iw)':-2" : 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
      if(fmt === 'png' || fmt === 'jpg'){
        a.push('-frames:v', '1', '-an');
        if(o.w > 0) a.push('-vf', "scale='min(" + o.w + ",iw)':-1");
        if(fmt === 'jpg') a.push('-q:v', String([10, 6, 4, 3, 2][q - 1]));
        a.push(out); return a;
      }
      if(fmt === 'gif'){
        var f = o.fps || 12, cols = [32, 64, 128, 200, 256][q - 1], sc = o.w > 0 ? "scale='min(" + o.w + ",iw)':-1:flags=lanczos" : 'scale=iw:-1:flags=lanczos';
        a.push('-an', '-filter_complex', '[0:v]fps=' + f + ',' + sc + ',split[a][b];[a]palettegen=max_colors=' + cols + '[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', '-loop', o.loop ? '0' : '-1', out); return a;
      }
      if(fmt === 'webp'){
        a.push('-an', '-vf', 'fps=' + (o.fps || 12) + ',' + (o.w > 0 ? "scale='min(" + o.w + ",iw)':-1" : 'scale=iw:-1'), '-c:v', 'libwebp', '-q:v', String([30, 45, 60, 75, 90][q - 1]), '-loop', o.loop ? '0' : '1', out); return a;
      }
      var vf = []; if(o.fps > 0) vf.push('fps=' + o.fps); vf.push(even); vf.push('format=yuv420p'); a.push('-vf', vf.join(','));
      var crf = [34, 30, 26, 22, 18][q - 1];
      if(fmt === 'webm') a.push('-c:v', 'libvpx', '-crf', String(crf + 4), '-b:v', '1M', o.mute ? '-an' : '-c:a', o.mute ? '-sn' : 'libvorbis');
      else if(fmt === 'avi') a.push('-c:v', 'mpeg4', '-q:v', String([8, 6, 4, 3, 2][q - 1]), '-vtag', 'xvid', o.mute ? '-an' : '-c:a', o.mute ? '-sn' : 'libmp3lame');
      else a.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-preset', 'veryfast', '-crf', String(crf), o.mute ? '-an' : '-c:a', o.mute ? '-sn' : 'aac');
      if(fmt === 'mp4') a.push('-movflags', '+faststart');
      a.push(out); return a;
    }
    /* "Source" bitrate: average bitrate of the input (size / duration), clamped to what the encoder allows. */
    function resolveBr(it, fmt, o){
      if(o.br !== 'src' || !AUDIO_ONLY(fmt) || fmt === 'wav' || fmt === 'flac') return Promise.resolve(o);
      var FALL = '192k', lim = {mp3: [32, 320], m4a: [32, 320], ogg: [32, 320], opus: [16, 320]}[fmt];
      if(mode !== 'aud') return Promise.resolve(Object.assign({}, o, {br: FALL}));
      var lossless = /^(wav|flac|aiff?|alac)$/.test(extOf(it.file.name));
      return new Promise(function(res){
        var a = new Audio(), u = URL.createObjectURL(it.file), done = false;
        function fin(k){ if(done) return; done = true; URL.revokeObjectURL(u); a.removeAttribute('src'); res(Object.assign({}, o, {br: k})); }
        a.preload = 'metadata';
        a.onloadedmetadata = function(){
          var d = a.duration; if(!isFinite(d) || d <= 0) return fin(FALL);
          var k = lossless ? lim[1] : Math.round(it.file.size * 8 / d / 1000);
          fin(Math.max(lim[0], Math.min(lim[1], k)) + 'k');
        };
        a.onerror = function(){ fin(FALL); };
        setTimeout(function(){ fin(FALL); }, 4000);
        a.src = u;
      });
    }
    function ffConvert(it, fmt, o){
      var ext = (extOf(it.file.name) || 'bin').replace(/[^a-z0-9]/g, '').slice(0, 8) || 'bin', input = 'input.' + ext, out = 'output.' + fmt, ff;
      return vsLoadFFmpeg(function(m){ it.sub = m; drawStatus(it); }).then(function(e){
        ff = e; vsFF.lastErr = '';
        vsFF.progress = function(p){ it.sub = 'Converting… ' + Math.round(p * 100) + '%'; $('#fv-fill').style.width = (p * 100).toFixed(1) + '%'; drawStatus(it); };
        it.sub = 'Reading file…'; drawStatus(it);
        return it.file.arrayBuffer().then(function(ab){ return ff.writeFile(input, new Uint8Array(ab)); });
      }).then(function(){
        it.sub = 'Converting…'; drawStatus(it);
        return resolveBr(it, fmt, o).then(function(oo){ return ff.exec(ffArgs(fmt, input, out, oo)); });
      }).then(function(rc){
        if(rc !== 0 && rc !== undefined) throw new Error(vsFF.lastErr || 'FFmpeg could not convert this file to ' + fmt.toUpperCase() + '.');
        return ff.readFile(out);
      }).then(function(data){
        if(!data || !data.length) throw new Error('The conversion produced an empty file. The input may have no ' + (AUDIO_ONLY(fmt) ? 'audio' : 'video') + ' stream.');
        var blob = new Blob([data.buffer], {type: MIME[fmt]});
        try { ff.deleteFile(input); ff.deleteFile(out); } catch(x){}
        return [{blob: blob, name: baseName(it.file.name) + '.' + fmt}];
      }).catch(function(err){
        var msg = String(err && err.message || err);
        if(cancelled || /terminate|abort/i.test(msg)){ vsFF.inst = null; throw new Error('Cancelled'); }
        throw new Error(msg + (/memory|alloc/i.test(msg) ? ' The file may be too large for this browser.' : ''));
      });
    }
    function AUDIO_ONLY(f){ return ['mp3', 'm4a', 'ogg', 'opus', 'wav', 'flac'].indexOf(f) > -1; }

    /* ---------- documents ---------- */
    function docKind(name){
      var e = extOf(name);
      return e === 'pdf' ? 'pdf' : e === 'csv' ? 'csv' : e === 'json' ? 'json' : (e === 'md' || e === 'markdown') ? 'md' : (e === 'html' || e === 'htm') ? 'html' : 'txt';
    }
    function parseCsv(t){
      var rows = [], row = [], cur = '', q = false, i, c;
      t = t.replace(/^\uFEFF/, '');
      var first = t.split('\n')[0] || '', delim = [',', ';', '\t'].map(function(d){ return [d, first.split(d).length]; }).sort(function(a, b){ return b[1] - a[1]; })[0][0];
      for(i = 0; i < t.length; i++){
        c = t[i];
        if(q){ if(c === '"'){ if(t[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += c; }
        else if(c === '"') q = true;
        else if(c === delim){ row.push(cur); cur = ''; }
        else if(c === '\n' || c === '\r'){ if(c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
        else cur += c;
      }
      if(cur !== '' || row.length){ row.push(cur); rows.push(row); }
      return rows.filter(function(r){ return r.length > 1 || r[0] !== ''; });
    }
    function csvToJson(t){
      var rows = parseCsv(t); if(!rows.length) throw new Error('The CSV file is empty');
      var head = rows[0].map(function(h, i){ return h.trim() || 'column' + (i + 1); });
      return JSON.stringify(rows.slice(1).map(function(r){ var o = {}; head.forEach(function(h, i){ o[h] = r[i] === undefined ? '' : r[i]; }); return o; }), null, 2);
    }
    function jsonToCsv(t){
      var data; try { data = JSON.parse(t); } catch(e){ throw new Error('This is not valid JSON'); }
      if(!Array.isArray(data)) data = (data && typeof data === 'object') ? [data] : null;
      if(!data || !data.length) throw new Error('Expected a JSON array of objects or arrays');
      var cell = function(v){ if(v == null) return ''; if(typeof v === 'object') v = JSON.stringify(v); v = String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      if(data.every(Array.isArray)) return data.map(function(r){ return r.map(cell).join(','); }).join('\n');
      var keys = []; data.forEach(function(o){ if(o && typeof o === 'object') Object.keys(o).forEach(function(k){ if(keys.indexOf(k) < 0) keys.push(k); }); });
      if(!keys.length) throw new Error('Expected a JSON array of objects or arrays');
      return keys.map(cell).join(',') + '\n' + data.map(function(o){ return keys.map(function(k){ return cell(o && o[k]); }).join(','); }).join('\n');
    }
    function htmlToText(h){
      var d = new DOMParser().parseFromString(h, 'text/html');
      Array.prototype.forEach.call(d.querySelectorAll('script,style,noscript,template'), function(n){ n.remove(); });
      Array.prototype.forEach.call(d.querySelectorAll('br,p,div,li,tr,h1,h2,h3,h4,h5,h6,pre'), function(n){ n.appendChild(d.createTextNode('\n')); });
      return (d.body ? d.body.textContent : '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
    }
    function mdToHtml(t, title){
      var inner = typeof renderMarkdown === 'function' ? renderMarkdown(t) : '<pre>' + esc(t) + '</pre>';
      return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(title) + '</title>' +
        '<style>body{font:16px/1.65 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;color:#1a1a1a}pre,code{background:#f3f3f3;border-radius:4px}pre{padding:12px;overflow:auto}code{padding:1px 4px}img{max-width:100%}blockquote{margin-left:0;padding-left:14px;border-left:3px solid #ccc;color:#555}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}</style></head><body>\n' + inner + '\n</body></html>\n';
    }
    function textToUnicodePdf(text){
      /* Fallback when the text has characters the built-in PDF font lacks: draw each page onto a canvas. */
      var W = 1190, H = 1684, M = 100, LH = 34, FONT = '22px system-ui, "Segoe UI", sans-serif', c = document.createElement('canvas'), x = c.getContext('2d'), lines = [];
      c.width = W; c.height = H; x.font = FONT;
      text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n').forEach(function(l){
        if(!l){ lines.push(''); return; }
        var cur = '';
        l.split(/(\s+)/).forEach(function(w){ if(cur && x.measureText(cur + w).width > W - 2 * M){ lines.push(cur.replace(/\s+$/, '')); cur = w.replace(/^\s+/, ''); } else cur += w; });
        lines.push(cur);
      });
      var per = Math.floor((H - 2 * M) / LH), count = Math.max(1, Math.ceil(lines.length / per)), pages = [], chain = Promise.resolve();
      for(var p = 0; p < count; p++) (function(p){ chain = chain.then(function(){
        x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = '#111'; x.font = FONT; x.textBaseline = 'top';
        lines.slice(p * per, (p + 1) * per).forEach(function(l, i){ x.fillText(l, M, M + i * LH); });
        return toBlob(c, 'image/jpeg', .85).then(function(b){ return b.arrayBuffer(); }).then(function(ab){ pages.push({w: W, h: H, jpeg: new Uint8Array(ab)}); });
      }); })(p);
      return chain.then(function(){ return buildImagePdf(pages); });
    }
    function pdfOut(it, fmt, o){
      return vsLoadPdfJs().then(function(lib){
        return it.file.arrayBuffer().then(function(ab){ return lib.getDocument({data: new Uint8Array(ab)}).promise; });
      }).then(function(doc){
        var base = baseName(it.file.name), outs = [], p = Promise.resolve();
        if(fmt === 'txt'){
          var parts = [];
          for(var n = 1; n <= doc.numPages; n++) (function(n){ p = p.then(function(){ return doc.getPage(n).then(function(pg){ return pg.getTextContent(); }).then(function(tc){
            var line = '', last = null; tc.items.forEach(function(s){ if(last !== null && Math.abs(s.transform[5] - last) > 2 && !/\n$/.test(line)) line += '\n'; line += s.str + (s.hasEOL ? '\n' : ''); last = s.transform[5]; });
            parts.push(line.trim()); it.sub = 'Reading page ' + n + ' of ' + doc.numPages; drawStatus(it); }); }); })(n);
          return p.then(function(){ doc.destroy(); return [{blob: new Blob([parts.join('\n\n— page break —\n\n') + '\n'], {type: 'text/plain'}), name: base + '.txt'}]; });
        }
        for(var k = 1; k <= doc.numPages; k++) (function(k){ p = p.then(function(){
          if(cancelled) throw new Error('Cancelled');
          it.sub = 'Rendering page ' + k + ' of ' + doc.numPages; drawStatus(it);
          return doc.getPage(k).then(function(pg){
            var vp = pg.getViewport({scale: o.dscale * 96 / 72}), c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
            var x = c.getContext('2d'); if(fmt === 'jpg'){ x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
            return pg.render({canvasContext: x, viewport: vp}).promise.then(function(){ return toBlob(c, fmt === 'jpg' ? 'image/jpeg' : 'image/png', .92); })
              .then(function(b){ outs.push({blob: b, name: base + (doc.numPages > 1 ? '-page-' + String(k).padStart(String(doc.numPages).length, '0') : '') + '.' + fmt}); c.width = c.height = 0; });
          });
        }); })(k);
        return p.then(function(){ doc.destroy(); return outs; });
      });
    }
    function convertDoc(it, fmt, o){
      var kind = docKind(it.file.name), allowed = DOC_TARGETS[kind] || [];
      if(allowed.indexOf(fmt) < 0) return Promise.reject(new Error('Can’t convert ' + kind.toUpperCase() + ' to ' + fmt.toUpperCase() + ' here'));
      if(kind === 'pdf') return pdfOut(it, fmt, o);
      return (it.text != null ? Promise.resolve(it.text) : it.file.text()).then(function(t){
        var base = baseName(it.name);
        if(fmt === 'json') return [{blob: new Blob([csvToJson(t)], {type: 'application/json'}), name: base + '.json'}];
        if(fmt === 'csv') return [{blob: new Blob([jsonToCsv(t)], {type: 'text/csv'}), name: base + '.csv'}];
        if(fmt === 'html') return [{blob: new Blob([kind === 'md' ? mdToHtml(t, base) : '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>' + esc(base) + '</title></head><body><pre style="white-space:pre-wrap;font:14px/1.5 ui-monospace,monospace">' + esc(t) + '</pre></body></html>\n'], {type: 'text/html'}), name: base + '.html'}];
        if(fmt === 'txt') return [{blob: new Blob([kind === 'html' ? htmlToText(t) : t], {type: 'text/plain'}), name: base + '.txt'}];
        if(kind === 'html') t = htmlToText(t);
        if(kind === 'json'){ try { t = JSON.stringify(JSON.parse(t), null, 2); } catch(e){} }
        return (/[^\u0000-\u00ff]/.test(t) ? textToUnicodePdf(t) : Promise.resolve(buildTextPdf(t))).then(function(b){ return [{blob: b, name: base + '.pdf'}]; });
      });
    }

    /* ---------- conversion ---------- */
    function frameCanvas(src, w, h, bg){
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var x = c.getContext('2d'); if(bg){ x.fillStyle = bg; x.fillRect(0, 0, w, h); }
      var r = Math.min(w / src.width, h / src.height), dw = Math.round(src.width * r), dh = Math.round(src.height * r);
      x.drawImage(src, Math.floor((w - dw) / 2), Math.floor((h - dh) / 2), dw, dh);
      return c;
    }
    function gifOptions(o){ return {colors: o.gcol, dither: o.dither, transparent: o.gtrans, loop: o.gloop}; }
    function convertImage(it, o){
      return readImage(it.file).then(function(src){
        var f = o.fmt, c;
        function done(blob, ext){ URL.revokeObjectURL(src.url); if(!blob) throw new Error('This browser can’t encode ' + ext.toUpperCase()); return [{blob: blob, name: baseName(it.file.name) + '.' + ext}]; }
        if(f === 'ico') return encodeICO(src, o.icoSizes).then(function(b){ return done(b, 'ico'); });
        var flat = (f === 'jpeg' || f === 'bmp' || f === 'pdf' || (f === 'gif' && !o.gtrans)) ? o.bg : null;
        c = canvasFor(src, {maxW: o.maxW, maxH: o.maxH, bg: flat});
        if(f === 'bmp') return done(encodeBMP(c), 'bmp');
        if(f === 'gif'){
          if(o.merge){ it.canvas = c; URL.revokeObjectURL(src.url); return []; }
          var blob = encodeGif([{data: c.getContext('2d').getImageData(0, 0, c.width, c.height).data, delay: 10}], c.width, c.height, gifOptions(o));
          return done(blob, 'gif');
        }
        if(f === 'pdf') return toBlob(c, 'image/jpeg', o.q).then(function(b){ return b.arrayBuffer(); }).then(function(ab){
          URL.revokeObjectURL(src.url);
          it.page = {w: c.width, h: c.height, jpeg: new Uint8Array(ab)};
          return o.merge ? [] : [{blob: buildImagePdf([it.page]), name: baseName(it.file.name) + '.pdf'}];
        });
        var type = f === 'jpeg' ? 'image/jpeg' : f === 'webp' ? 'image/webp' : f === 'avif' ? 'image/avif' : 'image/png';
        return toBlob(c, type, o.q).then(function(b){ return done(b && b.type === type ? b : null, f === 'jpeg' ? 'jpg' : f); });
      });
    }
    function convertOne(it, o){
      if(mode === 'doc') return convertDoc(it, o.fmt, o);
      if(mode === 'img') return convertImage(it, o);
      if(mode === 'aud' && o.fmt === 'wav' && !(o.ss > 0)){
        return decodeAudio(it.file, o.rate, o.mono).then(function(b){ return [{blob: b, name: baseName(it.file.name) + '.wav'}]; }, function(){ return ffConvert(it, 'wav', o); });
      }
      return ffConvert(it, o.fmt, o);
    }
    function readOpts(){
      var g = function(id){ return $('#' + id); }, fmt = g('fv-fmt').value;
      var sizes = [16, 32, 48, 64, 128, 256].filter(function(s){ return g('fv-ico' + s).checked; });
      return {fmt: fmt, q: (+g('fv-q').value) / 100, maxW: parseInt(g('fv-w').value, 10) || 0, maxH: parseInt(g('fv-h').value, 10) || 0, bg: g('fv-bg').value,
        icoSizes: sizes.length ? sizes : [32], merge: g('fv-merge').checked, gcol: +g('fv-gcol').value, dither: g('fv-dither').checked, gtrans: g('fv-gtrans').checked, gloop: g('fv-gloop').checked,
        delay: Math.max(20, parseInt(g('fv-delay').value, 10) || 500),
        w: +g('vc-w').value, fps: +g('vc-fps').value, vq: +g('vc-q').value, ss: parseFloat(g('vc-ss').value) || 0, t: parseFloat(g('vc-t').value) || 0, mute: g('vc-mute').checked, loop: g('vc-loop').checked,
        br: g('ac-br').value, rate: +g('ac-rate').value, mono: g('ac-mono').checked, dscale: +g('fv-dscale').value};
    }
    function finalise(o){
      /* combined outputs: one PDF, or one animated GIF, from every image */
      if(mode !== 'img' || !o.merge) return;
      if(o.fmt === 'pdf'){
        var pages = items.filter(function(i){ return i.page; }).map(function(i){ return i.page; });
        if(pages.length) items.push({id: ++seq, name: 'combined.pdf', file: {name: 'combined.pdf', size: 0}, state: 'done', out: [{blob: buildImagePdf(pages), name: 'combined.pdf'}], result: true});
      } else if(o.fmt === 'gif'){
        var cs = items.filter(function(i){ return i.canvas; }).map(function(i){ return i.canvas; });
        if(cs.length){
          var w = cs[0].width, h = cs[0].height;
          var frames = cs.map(function(c){ var fc = frameCanvas(c, w, h, o.gtrans ? null : o.bg); return {data: fc.getContext('2d').getImageData(0, 0, w, h).data, delay: Math.round(o.delay / 10)}; });
          items.push({id: ++seq, name: 'animation.gif', file: {name: 'animation.gif', size: 0}, state: 'done', out: [{blob: encodeGif(frames, w, h, gifOptions(o)), name: 'animation.gif'}], result: true});
        }
      }
      items.forEach(function(i){ delete i.canvas; });
    }
    function run(){
      if(busy || !items.length) return;
      items = items.filter(function(i){ return !i.result; });
      var o = readOpts(); if(mode === 'vid' || mode === 'aud') o.q = o.vq;
      busy = true; cancelled = false; $('#fv-go').disabled = true; $('#fv-prev').innerHTML = ''; $('#fv-bar').hidden = (mode !== 'vid' && mode !== 'aud'); $('#fv-fill').style.width = '0';
      $('#fv-cancel').hidden = !(mode === 'vid' || mode === 'aud' || (mode === 'doc' && docKind(items[0].file.name) === 'pdf'));
      if(mode === 'img' && o.merge && o.fmt === 'gif' && items.length < 2) o.merge = false;
      var chain = Promise.resolve(), idx = 0, total = items.length;
      items.forEach(function(it){
        chain = chain.then(function(){
          if(cancelled){ it.state = 'err'; it.err = 'Cancelled'; return; }
          it.state = 'work'; it.out = null; it.sub = ''; idx++; $('#fv-fill').style.width = '0'; drawList();
          return convertOne(it, o).then(function(out){ it.out = out; it.state = 'done'; }, function(e){ it.state = 'err'; it.err = e.message || 'Failed'; });
        }).then(drawList);
      });
      chain.then(function(){
        try { finalise(o); } catch(e){ notify('Could not build the combined file: ' + e.message, 'err'); }
        busy = false; $('#fv-go').disabled = false; $('#fv-cancel').hidden = true; drawList();
        setTimeout(function(){ if(!busy) $('#fv-bar').hidden = true; }, 1000);
        var ok = items.filter(function(i){ return i.state === 'done' && !i.result; }).length;
        notify(ok + ' of ' + total + ' converted', ok ? 'ok' : 'err');
        var done = items.filter(function(i){ return i.out && i.out.length; });
        if(done.length === 1 && done[0].out.length === 1) showPreview(done[0].out[0]);
      });
    }
    function showPreview(x){
      var b = x.blob, t = b.type || '', el;
      if(b.size > 150 * 1048576 || !/^(video|audio|image)\/(mp4|webm|quicktime|mpeg|ogg|wav|flac|gif|webp|png|jpeg)/.test(t)) return;
      el = document.createElement(/^image/.test(t) ? 'img' : /^audio/.test(t) ? 'audio' : 'video');
      if(el.tagName === 'IMG') el.alt = 'Preview of the converted file'; else el.controls = true;
      el.style.cssText = 'max-width:100%;max-height:360px;margin-top:8px;border-radius:6px'; el.src = URL.createObjectURL(b);
      $('#fv-prev').innerHTML = ''; $('#fv-prev').appendChild(el);
    }

    /* ---------- list ---------- */
    function rowStatus(it){
      var outSize = it.out ? it.out.reduce(function(s, x){ return s + x.blob.size; }, 0) : 0;
      return it.state === 'work' ? esc(it.sub || 'Converting…') : it.state === 'err' ? '<span class="fail">' + esc(it.err) + '</span>' :
        it.state === 'done' ? (it.out.length ? fmtSize(it.file.size || 0) + ' → <b>' + fmtSize(outSize) + '</b>' + (it.out.length > 1 ? ' · ' + it.out.length + ' files' : '') : 'Added to the combined file') : 'Ready · ' + fmtSize(it.file.size || 0);
    }
    function drawStatus(it){ var n = body.querySelector('[data-st="' + it.id + '"]'); if(n) n.innerHTML = rowStatus(it); }
    function drawList(){
      var list = $('#fv-list'), real = items.filter(function(i){ return !i.result; }); list.hidden = !items.length;
      list.innerHTML = items.map(function(it){
        return '<div class="fv-row"><div class="gd-main"><div class="gd-title">' + esc(it.name) + '</div><div class="gd-sub" data-st="' + it.id + '">' + rowStatus(it) + '</div></div>' +
          (it.out && it.out.length ? '<button type="button" class="game-btn secondary" data-save="' + it.id + '">Save' + (it.out.length > 1 ? ' all' : '') + '</button>' : '') +
          (it.result ? '' : '<button type="button" class="hist-clear" data-rm="' + it.id + '" aria-label="Remove ' + esc(it.name) + '">✕</button>') + '</div>';
      }).join('');
      $('#fv-go').disabled = busy || !real.length; $('#fv-zip').disabled = !items.some(function(i){ return i.out && i.out.length; }); $('#fv-clear').disabled = !items.length || busy;
      $('#fv-sum').textContent = real.length ? real.length + ' file' + (real.length === 1 ? '' : 's') : '';
    }

    /* ---------- format / option visibility ---------- */
    function fmtList(){
      var list = FORMATS[mode];
      if(mode === 'doc' && items.length){ var al = DOC_TARGETS[docKind(items[0].file.name)] || ['pdf']; list = list.filter(function(f){ return al.indexOf(f[0]) > -1; }); }
      return list;
    }
    function bestDefault(ext){
      var m = {img: {png: 'jpeg', jpg: 'png', jpeg: 'png', webp: 'png', gif: 'png', svg: 'png', bmp: 'png'}, vid: {mp4: 'gif', gif: 'mp4', webm: 'mp4', mov: 'mp4'}, aud: {mp3: 'wav', wav: 'mp3', flac: 'mp3', m4a: 'mp3', ogg: 'mp3'}}[mode] || {};
      return m[ext] || FORMATS[mode][0][0];
    }
    function refreshFormats(pick){
      var sel = $('#fv-fmt'), cur = pick || sel.value, list = fmtList();
      sel.innerHTML = list.map(function(f){ return opt(f[0], f[1], f[0] === cur); }).join('');
      if(!list.some(function(f){ return f[0] === cur; })) sel.value = list[0][0];
      sel.dispatchEvent(new Event('input', {bubbles: true}));
      fmtUi();
    }
    function fmtUi(){
      var f = $('#fv-fmt').value;
      Array.prototype.forEach.call(body.querySelectorAll('[data-m]:not(button)'), function(n){
        var fs = n.getAttribute('data-f');
        n.hidden = n.getAttribute('data-m') !== mode || (fs && fs.split(' ').indexOf(f) < 0);
      });
      $('#fv-mergel').textContent = f === 'gif' ? 'Combine all images into one animated GIF' : 'Combine all images into one PDF (one page each)';
      $('#fv-delay-f').hidden = $('#fv-delay-f').hidden || !$('#fv-merge').checked;
      $('#fv-gloopl').hidden = !$('#fv-merge').checked;
      $('#fv-qv').textContent = $('#fv-q').value;
      $('#vc-qv').textContent = QL[$('#vc-q').value - 1];
      $('#vc-mutel').hidden = f === 'gif' || f === 'webp'; $('#vc-loopl').hidden = !(f === 'gif' || f === 'webp');
      if(mode === 'vid' && f === 'gif'){ if($('#vc-fps').value === '0'){ $('#vc-fps').value = '12'; $('#vc-fps').dispatchEvent(new Event('input', {bubbles: true})); } if($('#vc-w').value === '0'){ $('#vc-w').value = '480'; $('#vc-w').dispatchEvent(new Event('input', {bubbles: true})); } }
    }
    function setMode(m, keepItems){
      mode = m;
      Array.prototype.forEach.call(body.querySelectorAll('#fv-seg button'), function(b){ b.classList.toggle('on', b.getAttribute('data-m') === m); }); posSeg();
      $('#fv-file').accept = MODES[m].accept; $('#fv-hint').textContent = MODES[m].hint;
      if(!keepItems) items = [];
      fmtTouched = false; $('#fv-prev').innerHTML = '';
      refreshFormats(bestDefault('')); drawList();
    }
    function modeFor(f){
      var e = extOf(f.name), t = f.type || '';
      if(/^audio\//.test(t) || /^(mp3|wav|flac|ogg|oga|m4a|aac|opus|wma|aiff)$/.test(e)) return 'aud';
      if(e === 'gif') return 'gif';
      if(/^video\//.test(t) || /^(mp4|mov|mkv|avi|flv|wmv|m4v|3gp|ts|mpg|mpeg|webm)$/.test(e)) return 'vid';
      if(/^image\//.test(t) || /^(png|jpe?g|webp|bmp|svg|avif|ico|heic|heif|tiff?|jfif)$/.test(e)) return 'img';
      if(/^(pdf|txt|md|markdown|csv|json|html?|xml|log)$/.test(e) || /^text\//.test(t) || t === 'application/pdf' || t === 'application/json') return 'doc';
      return null;
    }
    function addFiles(files){
      files = Array.prototype.slice.call(files); if(!files.length) return;
      var first = modeFor(files[0]); if(first === 'gif') first = (mode === 'img' && items.length) ? 'img' : 'vid';
      if(first && first !== mode) setMode(first);
      var keep = [], skipped = 0;
      files.forEach(function(f){
        var m = modeFor(f); if(m === 'gif') m = (mode === 'img' || mode === 'vid') ? mode : 'vid';
        if(m === mode || m === null) keep.push(f); else skipped++;
      });
      items = items.filter(function(i){ return !i.result; });
      keep.forEach(function(f){ items.push({id: ++seq, file: f, name: f.name}); });
      if(skipped) notify(skipped + ' file' + (skipped === 1 ? '' : 's') + ' skipped: they don’t belong on the ' + MODES[mode].label + ' tab', 'warn');
      if(keep.length && !fmtTouched) refreshFormats(bestDefault(extOf(items[0].file.name))); else refreshFormats();
      drawList();
    }

    /* ---------- events ---------- */
    $('#fv-file').addEventListener('change', function(){ addFiles(this.files); this.value = ''; });
    var drop = $('#fv-drop');
    ['dragenter', 'dragover'].forEach(function(t){ drop.addEventListener(t, function(e){ e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function(t){ drop.addEventListener(t, function(e){ e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function(e){ if(e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
    $('#fv-go').addEventListener('click', run);
    $('#fv-clear').addEventListener('click', function(){ items = []; $('#fv-prev').innerHTML = ''; refreshFormats(); drawList(); });
    $('#fv-cancel').addEventListener('click', function(){ cancelled = true; if(vsFF.inst){ try { vsFF.inst.terminate(); } catch(e){} vsFF.inst = null; vsFF.loading = null; } });
    $('#fv-zip').addEventListener('click', function(){
      var files = [], used = {};
      items.forEach(function(i){ (i.out || []).forEach(function(x){ files.push(x); }); });
      Promise.all(files.map(function(x){ return x.blob.arrayBuffer().then(function(ab){
        var n = x.name, k = 1; while(used[n]){ n = x.name.replace(/(\.[^.]*)?$/, ' (' + (k++) + ')$1'); } used[n] = 1;
        return {name: n, data: new Uint8Array(ab)};
      }); })).then(function(list){ saveBlob('converted-files.zip', makeZip(list)); });
    });
    $('#fv-list').addEventListener('click', function(e){
      var s = e.target.closest('[data-save]'), r = e.target.closest('[data-rm]');
      if(s){ var it = items.filter(function(i){ return String(i.id) === s.getAttribute('data-save'); })[0]; if(it) it.out.forEach(function(x){ saveBlob(x.name, x.blob); }); }
      if(r && !busy){ items = items.filter(function(i){ return String(i.id) !== r.getAttribute('data-rm'); }); refreshFormats(); drawList(); }
    });
    body.addEventListener('input', function(e){ if(e.target.id === 'fv-q' || e.target.id === 'vc-q') fmtUi(); });
    body.addEventListener('change', function(e){ if(e.target.id === 'fv-fmt'){ fmtTouched = true; fmtUi(); } if(e.target.id === 'fv-merge') fmtUi(); });
    function posSeg(instant){
      var seg = $('#fv-seg'), th = seg && seg.querySelector('.seg-thumb'), on = seg && seg.querySelector('button.on');
      if(!th || !on || !on.offsetWidth) return;
      if(instant) th.classList.add('nomove');
      th.style.setProperty('--x', on.offsetLeft + 'px'); th.style.setProperty('--y', on.offsetTop + 'px');
      th.style.setProperty('--w', on.offsetWidth + 'px'); th.style.setProperty('--h', on.offsetHeight + 'px');
      if(instant){ th.offsetWidth; th.classList.remove('nomove'); }
    }
    requestAnimationFrame(function(){ posSeg(true); });
    if(window.ResizeObserver) new ResizeObserver(function(){ posSeg(true); }).observe($('#fv-seg'));
    $('#fv-seg').addEventListener('click', function(e){ var b = e.target.closest('[data-m]'); if(b && !busy) setMode(b.getAttribute('data-m')); });
    onUnmount(body, function(){ if(vsFF.inst){ try { vsFF.inst.terminate(); } catch(e){} } });
    setMode('img');
  });
}
PLAYABLES['file-converter'] = mountFileConverter;


/* ==================================================================
   tools / pdf-compressor
   ================================================================== */
// Three methods, all in the browser (pdf-lib + pdf.js load from jsDelivr on first use; the PDF is never uploaded):
//   smart    - recompress and downscale the images inside the PDF, keep text and vector graphics untouched
//   raster   - redraw every page as a JPEG: smallest result, but text is no longer selectable
//   lossless - rewrite the file with compressed object streams and optional metadata removal
function mountPdfCompressor(container){
  mountEmbed(container, 'TOOL / PDF COMPRESSOR', function(body){
    var PRESETS = {
      light:    {label: 'Light (best quality)',   q: 85, side: 3000, dpi: 150},
      balanced: {label: 'Balanced (recommended)', q: 72, side: 2000, dpi: 110},
      strong:   {label: 'Strong',                 q: 55, side: 1400, dpi: 96},
      extreme:  {label: 'Extreme (smallest)',     q: 40, side: 1000, dpi: 72}
    };
    function opt(v, l, sel){ return '<option value="' + v + '"' + (sel ? ' selected' : '') + '>' + l + '</option>'; }
    body.innerHTML =
      '<p class="tool-msg">Shrink PDFs with a preset or your own settings. <b>Smart</b> keeps text sharp and selectable and recompresses the images; <b>Rasterise</b> turns pages into pictures for the smallest files; <b>Lossless</b> only tidies the file structure. Files stay on your device.</p>' +
      '<label class="fv-drop" id="pc-drop" for="pc-file"><b>Drop PDF files here</b> or click to choose<span>Scanned documents and image-heavy PDFs shrink the most.</span></label>' +
      '<input type="file" id="pc-file" accept="application/pdf,.pdf" multiple hidden data-nopersist>' +
      '<div class="tool-grid">' +
        '<div class="field"><label for="pc-preset">Preset</label><select id="pc-preset">' + Object.keys(PRESETS).map(function(k){ return opt(k, PRESETS[k].label, k === 'balanced'); }).join('') + opt('custom', 'Custom') + '</select></div>' +
        '<div class="field"><label for="pc-method">Method</label><select id="pc-method">' + opt('smart', 'Smart: keep text, recompress images', 1) + opt('raster', 'Rasterise pages (text not selectable)') + opt('lossless', 'Lossless clean-up only') + '</select></div>' +
        '<div class="field" id="pc-q-f"><label for="pc-q">JPEG quality <span id="pc-qv">72</span>%</label><input id="pc-q" type="range" min="20" max="95" value="72"></div>' +
        '<div class="field" id="pc-side-f"><label for="pc-side">Largest image side</label><select id="pc-side">' + opt(0, 'Original size') + [3000, 2000, 1600, 1400, 1200, 1000, 800].map(function(n){ return opt(n, n + ' px', n === 2000); }).join('') + '</select></div>' +
        '<div class="field" id="pc-dpi-f" hidden><label for="pc-dpi">Page resolution</label><select id="pc-dpi">' + [[72, '72 dpi (screen, smallest)'], [96, '96 dpi'], [110, '110 dpi'], [150, '150 dpi (readable print)'], [200, '200 dpi'], [300, '300 dpi (print)']].map(function(d){ return opt(d[0], d[1], d[0] === 110); }).join('') + '</select></div>' +
      '</div>' +
      '<div class="tool-row"><label id="pc-grey-l"><input type="checkbox" id="pc-grey"> Convert images to greyscale</label> <label><input type="checkbox" id="pc-meta" checked> Remove metadata (title, author, XMP)</label></div>' +
      '<div class="tool-row"><button class="game-btn" id="pc-go" disabled>Compress</button><button class="game-btn secondary" id="pc-zip" disabled>Download all (.zip)</button><button class="game-btn secondary" id="pc-clear" disabled>Clear</button><span class="hint" id="pc-sum"></span></div>' +
      '<div class="gd-list" id="pc-list" hidden></div>' +
      '<div class="tool-output" id="pc-note" aria-live="polite"></div>';

    var $ = function(s){ return body.querySelector(s); };
    var items = [], busy = false, seq = 0;

    function readOpts(){ return {method: $('#pc-method').value, q: (+$('#pc-q').value) / 100, side: +$('#pc-side').value, dpi: +$('#pc-dpi').value, grey: $('#pc-grey').checked, meta: $('#pc-meta').checked}; }
    function setVal(id, v){ var e = $('#' + id); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }
    function ui(){
      var m = $('#pc-method').value;
      $('#pc-q-f').hidden = m === 'lossless'; $('#pc-side-f').hidden = m !== 'smart'; $('#pc-dpi-f').hidden = m !== 'raster';
      $('#pc-grey-l').hidden = m === 'lossless'; $('#pc-qv').textContent = $('#pc-q').value;
      var nt = $('#pc-note'); nt.textContent = m === 'raster' ? 'Rasterising redraws every page as a picture. Text can no longer be selected or searched, and links are lost.' : m === 'lossless' ? 'Lossless clean-up rarely saves more than a few percent. Use Smart or Rasterise for real savings.' : '';
      nt.hidden = !nt.textContent;
    }
    var applying = false;
    function applyPreset(k){ var p = PRESETS[k]; if(!p) return; applying = true; setVal('pc-q', p.q); setVal('pc-side', p.side); setVal('pc-dpi', p.dpi); applying = false; ui(); }

    function toJpeg(c, q){ return new Promise(function(res){ c.toBlob(res, 'image/jpeg', q); }).then(function(b){ return b.arrayBuffer(); }).then(function(ab){ return new Uint8Array(ab); }); }
    function greyscale(x, w, h){
      var d = x.getImageData(0, 0, w, h), p = d.data;
      for(var i = 0; i < p.length; i += 4){ var g = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0; p[i] = p[i + 1] = p[i + 2] = g; }
      x.putImageData(d, 0, 0);
    }
    function name(L, o){ return L.PDFName.of(o); }
    function filterOf(L, dict){
      var f = dict.get(name(L, 'Filter')); if(!f) return '';
      if(f instanceof L.PDFArray){ if(f.size() !== 1) return 'multi'; f = f.lookup(0); }
      return f instanceof L.PDFName ? f.decodeText() : 'other';
    }
    function comps(L, ctx, dict){
      var cs = ctx.lookup(dict.get(name(L, 'ColorSpace')));
      if(cs instanceof L.PDFName){ var n = cs.decodeText(); return n === 'DeviceRGB' ? 3 : n === 'DeviceGray' ? 1 : 0; }
      if(cs instanceof L.PDFArray && cs.size() === 2){
        var kind = cs.lookup(0);
        if(kind instanceof L.PDFName && kind.decodeText() === 'ICCBased'){ var prof = ctx.lookup(cs.get(1)); var nn = prof && prof.dict && ctx.lookup(prof.dict.get(name(L, 'N'))); return nn && nn.asNumber ? ([1, 3].indexOf(nn.asNumber()) > -1 ? nn.asNumber() : 0) : 0; }
      }
      return 0;
    }
    function num(L, ctx, dict, key){ var v = ctx.lookup(dict.get(name(L, key))); return v && v.asNumber ? v.asNumber() : 0; }

    function recompressImage(L, ctx, ref, stream, o){
      var dict = stream.dict, w = num(L, ctx, dict, 'Width'), h = num(L, ctx, dict, 'Height'), n = comps(L, ctx, dict), f = filterOf(L, dict);
      if(!w || !h || !n || num(L, ctx, dict, 'BitsPerComponent') !== 8) return Promise.resolve(false);
      if(dict.has(name(L, 'Mask')) || dict.has(name(L, 'Decode')) || ctx.lookup(dict.get(name(L, 'ImageMask'))) === L.PDFBool.True) return Promise.resolve(false);
      var sm = ctx.lookup(dict.get(name(L, 'SMask'))); if(sm && sm.dict && sm.dict.has(name(L, 'Matte'))) return Promise.resolve(false);
      if(f !== 'DCTDecode' && f !== 'FlateDecode') return Promise.resolve(false);
      if(w * h < 4096) return Promise.resolve(false);                       // icons and tiny pictures: not worth it
      var src;
      if(f === 'DCTDecode'){
        src = createImageBitmap(new Blob([stream.contents], {type: 'image/jpeg'}));
      } else {
        var raw; try { raw = L.decodePDFRawStream(stream).decode(); } catch(e){ return Promise.resolve(false); }
        if(!raw || raw.length < w * h * n) return Promise.resolve(false);
        var id = new ImageData(w, h), px = id.data, i, j;
        if(n === 3) for(i = 0, j = 0; i < w * h; i++, j += 3){ px[i * 4] = raw[j]; px[i * 4 + 1] = raw[j + 1]; px[i * 4 + 2] = raw[j + 2]; px[i * 4 + 3] = 255; }
        else for(i = 0; i < w * h; i++){ px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = raw[i]; px[i * 4 + 3] = 255; }
        src = createImageBitmap(id);
      }
      return src.then(function(bmp){
        var s = o.side > 0 ? Math.min(1, o.side / Math.max(bmp.width, bmp.height)) : 1, nw = Math.max(1, Math.round(bmp.width * s)), nh = Math.max(1, Math.round(bmp.height * s));
        var c = document.createElement('canvas'); c.width = nw; c.height = nh;
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, nw, nh); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, nw, nh);
        if(bmp.close) bmp.close();
        if(o.grey) greyscale(x, nw, nh);
        return toJpeg(c, o.q).then(function(bytes){
          c.width = c.height = 0;
          if(bytes.length > stream.contents.length * 0.92) return false;       // not worth it: keep the original
          var nd = dict.clone(ctx);
          nd.set(name(L, 'Filter'), name(L, 'DCTDecode')); nd.delete(name(L, 'DecodeParms'));
          nd.set(name(L, 'Width'), L.PDFNumber.of(nw)); nd.set(name(L, 'Height'), L.PDFNumber.of(nh)); nd.set(name(L, 'BitsPerComponent'), L.PDFNumber.of(8));
          if(o.grey || n !== 3 || f === 'DCTDecode' && n === 1) nd.set(name(L, 'ColorSpace'), name(L, 'DeviceRGB'));
          ctx.assign(ref, L.PDFRawStream.of(nd, bytes));
          return true;
        });
      }, function(){ return false; });
    }
    function stripMeta(L, pdf){
      try { var info = pdf.getInfoDict(); info.keys().slice().forEach(function(k){ info.delete(k); }); } catch(e){}
      try { pdf.catalog.delete(L.PDFName.of('Metadata')); } catch(e){}
    }
    function smart(it, buf, o, lossless){
      return vsLoadPdfLib().then(function(L){
        return L.PDFDocument.load(buf, {updateMetadata: false}).then(function(pdf){
          var ctx = pdf.context, list = lossless ? [] : ctx.enumerateIndirectObjects().filter(function(e){
            var s = e[1]; return s instanceof L.PDFRawStream && ctx.lookup(s.dict.get(name(L, 'Subtype'))) === name(L, 'Image');
          }), done = 0, changed = 0, chain = Promise.resolve();
          list.forEach(function(e){ chain = chain.then(function(){
            it.sub = 'Recompressing image ' + (++done) + ' of ' + list.length; drawStatus(it);
            return recompressImage(L, ctx, e[0], e[1], o).then(function(ok){ if(ok) changed++; }, function(){});
          }); });
          return chain.then(function(){
            if(o.meta) stripMeta(L, pdf);
            return pdf.save({useObjectStreams: true}).then(function(bytes){ return {bytes: bytes, note: list.length ? changed + ' of ' + list.length + ' images recompressed' : lossless ? '' : 'no images found'}; });
          });
        });
      });
    }
    function raster(it, buf, o){
      return Promise.all([vsLoadPdfJs(), vsLoadPdfLib()]).then(function(libs){
        var js = libs[0], L = libs[1];
        return js.getDocument({data: new Uint8Array(buf.slice(0))}).promise.then(function(doc){
          return L.PDFDocument.create().then(function(out){
            var chain = Promise.resolve();
            for(var n = 1; n <= doc.numPages; n++) (function(n){ chain = chain.then(function(){
              it.sub = 'Page ' + n + ' of ' + doc.numPages; drawStatus(it);
              return doc.getPage(n).then(function(pg){
                var base = pg.getViewport({scale: 1}), vp = pg.getViewport({scale: o.dpi / 72}), c = document.createElement('canvas');
                c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
                var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
                return pg.render({canvasContext: x, viewport: vp}).promise.then(function(){
                  if(o.grey) greyscale(x, c.width, c.height);
                  return toJpeg(c, o.q);
                }).then(function(bytes){ c.width = c.height = 0; return out.embedJpg(bytes); }).then(function(img){
                  var page = out.addPage([base.width, base.height]); page.drawImage(img, {x: 0, y: 0, width: base.width, height: base.height});
                });
              });
            }); })(n);
            return chain.then(function(){ var pages = doc.numPages; doc.destroy(); out.setProducer('Velocity Systems'); out.setCreator('Velocity Systems'); return out.save({useObjectStreams: true}).then(function(bytes){ return {bytes: bytes, note: pages + (pages === 1 ? ' page' : ' pages') + ' rasterised'}; }); });
          });
        });
      });
    }
    function compress(it, o){
      return it.file.arrayBuffer().then(function(buf){
        if(o.method === 'raster') return raster(it, buf, o);
        return smart(it, buf, o, o.method === 'lossless');
      }).then(function(r){
        var orig = it.file.size, saved = orig - r.bytes.length, base = it.file.name.replace(/\.pdf$/i, '');
        if(saved <= 0){
          it.out = [{blob: it.file.slice(0, orig, 'application/pdf'), name: base + '-compressed.pdf'}];
          it.note = 'No savings possible with these settings, so the original is kept. Try a stronger preset.';
          it.nogain = true;
        } else {
          it.out = [{blob: new Blob([r.bytes], {type: 'application/pdf'}), name: base + '-compressed.pdf'}];
          it.note = r.note; it.nogain = false;
        }
      }).catch(function(e){
        var m = String(e && e.message || e);
        throw new Error(/encrypt|password/i.test(m) ? 'This PDF is password-protected. Remove the password first.' : /Invalid PDF|No PDF header|Failed to parse/i.test(m) ? 'This file is not a valid PDF.' : m);
      });
    }

    function rowStatus(it){
      if(it.state === 'work') return esc(it.sub || 'Working…');
      if(it.state === 'err') return '<span class="fail">' + esc(it.err) + '</span>';
      if(it.state === 'done'){
        var a = it.file.size, b = it.nogain ? a : it.out[0].blob.size, pct = a ? Math.round((1 - b / a) * 100) : 0;
        return it.nogain ? esc(it.note) : fmtSize(a) + ' → <b>' + fmtSize(b) + '</b> (−' + pct + '%)' + (it.note ? ' · ' + esc(it.note) : '');
      }
      return 'Ready · ' + fmtSize(it.file.size);
    }
    function drawStatus(it){ var n = body.querySelector('[data-st="' + it.id + '"]'); if(n) n.innerHTML = rowStatus(it); }
    function drawList(){
      var list = $('#pc-list'); list.hidden = !items.length;
      list.innerHTML = items.map(function(it){
        return '<div class="fv-row"><div class="gd-main"><div class="gd-title">' + esc(it.file.name) + '</div><div class="gd-sub" data-st="' + it.id + '">' + rowStatus(it) + '</div></div>' +
          (it.out ? '<button type="button" class="game-btn secondary" data-save="' + it.id + '">Save</button>' : '') +
          '<button type="button" class="hist-clear" data-rm="' + it.id + '" aria-label="Remove ' + esc(it.file.name) + '">✕</button></div>';
      }).join('');
      var done = items.filter(function(i){ return i.state === 'done'; }), a = 0, b = 0;
      done.forEach(function(i){ a += i.file.size; b += i.nogain ? i.file.size : i.out[0].blob.size; });
      $('#pc-go').disabled = busy || !items.length; $('#pc-zip').disabled = !done.length; $('#pc-clear').disabled = !items.length || busy;
      $('#pc-sum').textContent = done.length > 1 ? 'Total ' + fmtSize(a) + ' → ' + fmtSize(b) : items.length ? items.length + ' file' + (items.length === 1 ? '' : 's') : '';
    }
    function add(files){
      var bad = 0;
      Array.prototype.forEach.call(files, function(f){
        if(/\.pdf$/i.test(f.name) || f.type === 'application/pdf') items.push({id: ++seq, file: f}); else bad++;
      });
      if(bad) notify(bad + ' file' + (bad === 1 ? ' is' : 's are') + ' not a PDF and was skipped', 'warn');
      drawList();
    }
    function run(){
      if(busy || !items.length) return;
      var o = readOpts(), chain = Promise.resolve(); busy = true; drawList();
      items.forEach(function(it){ chain = chain.then(function(){
        it.state = 'work'; it.out = null; it.sub = 'Reading…'; drawList();
        return compress(it, o).then(function(){ it.state = 'done'; }, function(e){ it.state = 'err'; it.err = e.message || 'Failed'; });
      }).then(drawList); });
      chain.then(function(){
        busy = false; drawList();
        var ok = items.filter(function(i){ return i.state === 'done'; }).length;
        notify(ok + ' of ' + items.length + ' compressed', ok ? 'ok' : 'err');
      });
    }

    $('#pc-file').addEventListener('change', function(){ add(this.files); this.value = ''; });
    var drop = $('#pc-drop');
    ['dragenter', 'dragover'].forEach(function(t){ drop.addEventListener(t, function(e){ e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function(t){ drop.addEventListener(t, function(e){ e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', function(e){ if(e.dataTransfer && e.dataTransfer.files.length) add(e.dataTransfer.files); });
    $('#pc-go').addEventListener('click', run);
    $('#pc-clear').addEventListener('click', function(){ items = []; drawList(); });
    $('#pc-zip').addEventListener('click', function(){
      var used = {}, outs = []; items.forEach(function(i){ if(i.out) outs.push(i.out[0]); });
      Promise.all(outs.map(function(x){ return x.blob.arrayBuffer().then(function(ab){ var n = x.name, k = 1; while(used[n]) n = x.name.replace(/(\.[^.]*)?$/, ' (' + (k++) + ')$1'); used[n] = 1; return {name: n, data: new Uint8Array(ab)}; }); }))
        .then(function(list){ saveBlob('compressed-pdfs.zip', makeZip(list)); });
    });
    $('#pc-list').addEventListener('click', function(e){
      var s = e.target.closest('[data-save]'), r = e.target.closest('[data-rm]');
      if(s){ var it = items.filter(function(i){ return String(i.id) === s.getAttribute('data-save'); })[0]; if(it && it.out) saveBlob(it.out[0].name, it.out[0].blob); }
      if(r && !busy){ items = items.filter(function(i){ return String(i.id) !== r.getAttribute('data-rm'); }); drawList(); }
    });
    $('#pc-preset').addEventListener('change', function(){ applyPreset(this.value); });
    $('#pc-method').addEventListener('change', ui);
    ['pc-q', 'pc-side', 'pc-dpi'].forEach(function(id){ $('#' + id).addEventListener('input', function(){ ui(); if(!applying && $('#pc-preset').value !== 'custom'){ var p = PRESETS[$('#pc-preset').value]; if(p && (+$('#pc-q').value !== p.q || +$('#pc-side').value !== p.side || +$('#pc-dpi').value !== p.dpi)) setVal('pc-preset', 'custom'); } }); });
    ui();
  });
}
PLAYABLES['pdf-compressor'] = mountPdfCompressor;

/* ==================================================================
   tools / fraction-calculator
   ================================================================== */
// Exact fraction arithmetic using BigInt, so large numerators never lose precision.

function mountFractionCalc(container){
  mountEmbed(container, 'TOOL / FRACTION CALCULATOR', function(body){
    var OPS = {'+':'Add', '-':'Subtract', '×':'Multiply', '÷':'Divide'};
    function fracIn(p, label){
      return '<div class="field"><span class="field-label">'+label+'</span><div class="frac-in">'+
        '<input class="whole" id="'+p+'-w" inputmode="numeric" placeholder="0" autocomplete="off" aria-label="'+label+' whole number">'+
        '<div class="frac-stack"><input id="'+p+'-n" inputmode="numeric" placeholder="num" autocomplete="off" aria-label="'+label+' numerator"><hr>'+
        '<input id="'+p+'-d" inputmode="numeric" placeholder="den" autocomplete="off" aria-label="'+label+' denominator"></div></div></div>';
    }
    body.innerHTML =
      '<div class="frac-row">'+fracIn('a','First')+
        '<div class="field"><span class="field-label">Operation</span><div class="frac-ops" id="fc-ops">'+
          Object.keys(OPS).map(function(o){ return '<button type="button" data-op="'+o+'" title="'+OPS[o]+'" aria-label="'+OPS[o]+'">'+o+'</button>'; }).join('')+
        '</div><select id="fc-op" style="display:none"><option>+</option><option>-</option><option>×</option><option>÷</option></select></div>'+
        fracIn('b','Second')+'</div>'+
      '<div class="err-text" id="fc-err" role="alert"></div>'+
      '<div class="result-card" id="fc-result"><div class="result-sub">Enter two fractions. Mixed numbers work: put the whole part on the left.</div></div>'+
      '<div class="result-card"><div class="field-label" style="margin-bottom:8px">Decimal to fraction</div>'+
        '<div class="tool-row"><input id="fc-dec" inputmode="decimal" placeholder="e.g. 0.375" autocomplete="off" style="width:160px"><span id="fc-dec-out" class="mono-out"></span></div></div>';

    var $ = function(s){ return body.querySelector(s); };
    var hist = toolHistory('fraction-calculator', {same:function(a,b){ return a.expr === b.expr; }});
    var current = null;

    /* ---- BigInt helpers ---- */
    function abs(x){ return x < 0n ? -x : x; }
    function gcd(a, b){ a = abs(a); b = abs(b); while(b){ var t = a % b; a = b; b = t; } return a; }
    function norm(n, d){ if(d < 0n){ n = -n; d = -d; } var g = gcd(n, d) || 1n; return {n:n / g, d:d / g}; }
    function fmt(f){ return f.d === 1n ? String(f.n) : f.n + '/' + f.d; }
    function mixed(f){
      if(f.d === 1n || abs(f.n) < f.d) return fmt(f);
      var w = f.n / f.d, r = abs(f.n % f.d);
      return r === 0n ? String(w) : w + ' ' + r + '/' + f.d;
    }
    function decimal(f, digits){
      var neg = f.n < 0n, n = abs(f.n), out = (neg ? '-' : '') + (n / f.d), r = n % f.d;
      if(r === 0n) return out;
      out += '.';
      for(var i = 0; i < digits && r !== 0n; i++){ r *= 10n; out += (r / f.d); r %= f.d; }
      return r === 0n ? out : out + '…';
    }

    /* ---- reading the inputs ---- */
    function val(id){ return $('#'+id).value.trim(); }
    function readFrac(p){
      var w = val(p+'-w'), n = val(p+'-n'), d = val(p+'-d');
      if(w === '' && n === '' && d === '') return null;
      [w, n, d].forEach(function(x){ if(x !== '' && !/^-?\d+$/.test(x)) throw new Error('Use whole numbers only (no decimals) in each box.'); });
      if(w !== '' && n === '' && d !== '') throw new Error('Add a numerator, or clear the denominator.');
      var D = d === '' ? 1n : BigInt(d);
      if(D === 0n) throw new Error('A denominator cannot be zero.');
      var W = w === '' ? 0n : BigInt(w), N = n === '' ? 0n : BigInt(n);
      var neg = w.charAt(0) === '-', num;
      if((w !== '' && W !== 0n) || neg){ num = abs(W) * D + abs(N); if(neg) num = -num; } else num = N;
      return norm(num, D);
    }

    function compute(){
      $('#fc-err').textContent = '';
      var A, B;
      try { A = readFrac('a'); B = readFrac('b'); }
      catch(e){ $('#fc-err').textContent = e.message; current = null; return null; }
      if(!A || !B){ current = null; $('#fc-result').innerHTML = '<div class="result-sub">Enter two fractions. Mixed numbers work: put the whole part on the left.</div>'; return null; }
      var op = $('#fc-op').value, R, steps = [];
      var sa = mixed(A) !== fmt(A) ? mixed(A)+' = '+fmt(A) : fmt(A), sb = mixed(B) !== fmt(B) ? mixed(B)+' = '+fmt(B) : fmt(B);
      if(op === '+' || op === '-'){
        var L = A.d / gcd(A.d, B.d) * B.d, an = A.n * (L / A.d), bn = B.n * (L / B.d);
        steps.push('Common denominator: '+L);
        steps.push(fmt(A)+' → '+an+'/'+L+',  '+fmt(B)+' → '+bn+'/'+L);
        var top = op === '+' ? an + bn : an - bn;
        steps.push(an+(op === '+' ? ' + ' : ' − ')+bn+' = '+top+'  →  '+top+'/'+L);
        R = norm(top, L);
      } else if(op === '×'){
        steps.push('Multiply across: ('+A.n+' × '+B.n+') / ('+A.d+' × '+B.d+')');
        R = norm(A.n * B.n, A.d * B.d);
      } else {
        if(B.n === 0n){ $('#fc-err').textContent = 'You can’t divide by zero.'; current = null; return null; }
        steps.push('Flip the second fraction and multiply: '+fmt(A)+' × '+fmt(norm(B.d, B.n)));
        R = norm(A.n * B.d, A.d * B.n);
      }
      steps.push('Simplify to lowest terms: '+fmt(R));
      var expr = '('+mixed(A)+') '+op+' ('+mixed(B)+')';
      current = {expr:expr, result:fmt(R), mixed:mixed(R), dec:decimal(R, 10), R:R};
      $('#fc-result').innerHTML =
        '<div class="result-big">'+esc(fmt(R))+'</div>'+
        '<dl class="kv" style="margin-top:12px"><dt>Mixed</dt><dd>'+esc(mixed(R))+'</dd><dt>Decimal</dt><dd>'+esc(decimal(R, 10))+'</dd><dt>Percent</dt><dd>'+esc(decimal(norm(R.n * 100n, R.d), 6))+'%</dd></dl>'+
        '<ol class="steps"><li>Inputs: '+esc(sa)+(op === '÷' ? '  ÷  ' : '  '+op+'  ')+esc(sb)+'</li>'+steps.map(function(s){ return '<li>'+esc(s)+'</li>'; }).join('')+'</ol>'+
        '<div class="tool-row"><button class="game-btn" id="fc-save">Save to history</button><button class="game-btn secondary" id="fc-copy">Copy result</button><button class="game-btn secondary" id="fc-chain">Use as first fraction</button></div>';
      $('#fc-save').addEventListener('click', save);
      $('#fc-copy').addEventListener('click', function(){ copyText(fmt(R), 'Result'); });
      $('#fc-chain').addEventListener('click', function(){ setFrac('a', R); });
      return current;
    }
    function save(){ if(current){ hist.add({expr:current.expr, result:current.result, dec:current.dec}); notify('Saved to history', 'ok'); } }
    function setFrac(p, f){
      var w = '', n = String(f.n), d = String(f.d);
      if(f.d === 1n){ w = n; n = ''; d = ''; }
      $('#'+p+'-w').value = w; $('#'+p+'-n').value = n; $('#'+p+'-d').value = d === '' ? '' : d;
      ['w','n','d'].forEach(function(k){ $('#'+p+'-'+k).dispatchEvent(new Event('input', {bubbles:true})); });
    }

    function setOp(op){
      $('#fc-op').value = op;
      Array.prototype.forEach.call(body.querySelectorAll('#fc-ops button'), function(b){ b.classList.toggle('on', b.getAttribute('data-op') === op); });
      $('#fc-op').dispatchEvent(new Event('change', {bubbles:true}));
    }
    body.querySelector('#fc-ops').addEventListener('click', function(e){
      var b = e.target.closest('[data-op]'); if(b){ setOp(b.getAttribute('data-op')); compute(); }
    });
    body.addEventListener('input', function(e){ if(e.target.id !== 'fc-dec') compute(); });
    body.addEventListener('keydown', function(e){ if(e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.id !== 'fc-dec'){ compute(); save(); } });

    $('#fc-dec').addEventListener('input', function(){
      var v = this.value.trim(), out = $('#fc-dec-out');
      if(!v){ out.textContent = ''; return; }
      var m = /^(-?)(\d*)\.?(\d*)$/.exec(v);
      if(!m || (m[2] === '' && m[3] === '')){ out.textContent = 'Enter a number like 0.375 or 2.5'; return; }
      var places = m[3].length, n = BigInt((m[2] || '0') + m[3]) * (m[1] ? -1n : 1n);
      var f = norm(n, 10n ** BigInt(places));
      out.textContent = '= ' + fmt(f) + (abs(f.n) >= f.d && f.d !== 1n ? '   (' + mixed(f) + ')' : '');
    });

    hist.mount(body, {title:'History', format:function(e){ return {main:e.expr+' = '+e.result, sub:'≈ '+e.dec}; },
      onPick:function(e){ var parts = e.result.split('/'); setFrac('a', norm(BigInt(parts[0]), BigInt(parts[1] || '1'))); compute(); }});
    setOp($('#fc-op').value || '+');
    compute();
  });
}
PLAYABLES['fraction-calculator'] = mountFractionCalc;

/* ==================================================================
   tools / game-deals
   ================================================================== */
// tools/game-deals
// Game Deals & Freebies. Prices come from CheapShark (USD) and giveaways from GamerPower; both are
// read straight from your browser. Prices are converted from USD with a daily exchange rate, so they
// are estimates: stores can charge differently in your region.
function mountGameDeals(container){
  mountEmbed(container, 'TOOL / GAME DEALS & FREEBIES', function(body){
    var CS = 'https://www.cheapshark.com/api/1.0', GP = 'https://www.gamerpower.com/api', PAGE = 40, GPAGE = 18;
    var PLATFORMS = [['', 'All platforms'], ['pc', 'PC'], ['steam', 'Steam'], ['epic-games-store', 'Epic Games'], ['gog', 'GOG'], ['ubisoft', 'Ubisoft'], ['itchio', 'itch.io'], ['battlenet', 'Battle.net'],
      ['ps5', 'PlayStation 5'], ['ps4', 'PlayStation 4'], ['xbox-series-xs', 'Xbox Series X|S'], ['xbox-one', 'Xbox One'], ['switch', 'Nintendo Switch'], ['android', 'Android'], ['ios', 'iOS'], ['vr', 'VR']];
    var fx = null, stores = null, storeList = [], cur = getCurrency(), freeLoaded = false, picker = null, dealsRequest = 0;

    body.innerHTML =
      '<div class="gd-top"><span class="seg" id="gd-seg"><button type="button" data-t="deals" class="on">'+icon('tag',{size:14})+' Deals</button><button type="button" data-t="free">'+icon('gift',{size:14})+' Free stuff</button><button type="button" data-t="wish">'+icon('heart',{size:14})+' Wishlist <span id="gd-wcount"></span></button></span>'+
        '<select id="gd-tab" style="display:none"><option value="deals">deals</option><option value="free">free</option><option value="wish">wish</option></select>'+
        '<div class="gd-cur"><span class="field-label">Prices in</span><div id="gd-cur-w"></div></div></div>'+
      '<p class="hint" id="gd-fx">Loading exchange rates…</p>'+
      '<div id="gd-local-warning" class="tool-msg gd-local-warning" role="status" hidden></div>'+

      '<div id="gd-deals" class="gd-layout">'+
        '<aside class="gd-filters"><div class="field"><span class="field-label">Stores to search</span><details class="gd-check-picker" id="gd-store-wrap"><summary id="gd-store-summary">All stores</summary><div class="gd-check-options" id="gd-store-options"><label><input type="checkbox" id="gd-store-all" checked> All stores</label></div></details></div>'+
          '<div class="field"><label for="gd-kind">Content type</label><select id="gd-kind"><option value="all">Games &amp; DLC</option><option value="game">Games only</option><option value="dlc">DLC &amp; add-ons</option></select></div>'+
          '<div class="field"><label for="gd-sort">Sort by</label><select id="gd-sort"><option value="Deal Rating">Best deal</option><option value="Price">Lowest price</option><option value="Savings">Biggest discount</option><option value="recent">Newest deals</option><option value="Reviews">Steam reviews</option><option value="Metacritic">Metacritic</option><option value="Title">Title A–Z</option></select></div>'+
          '<div class="field"><label for="gd-max">Max price (<span id="gd-maxc"></span>)</label><input id="gd-max" inputmode="decimal" autocomplete="off" placeholder="No limit"></div>'+
          '<label><input type="checkbox" id="gd-sale"> On sale only</label><button type="button" class="game-btn secondary gd-reset-filters" id="gd-reset-filters" hidden>Reset filters</button></aside>'+
        '<section class="gd-main"><div id="gd-pager-top"></div><div class="gd-searchbar">'+icon('search',{size:18})+'<input id="gd-q" type="search" autocomplete="off" placeholder="Search for a game, e.g. Hades or Elden Ring — leave empty for the top deals"><button class="game-btn" id="gd-go">Search</button></div>'+
          '<div class="gd-links" id="gd-links"></div><div id="gd-results"></div></section>'+
      '</div>'+

      '<div id="gd-wish" hidden><h3 class="gd-h">'+icon('heart',{size:14})+' Your wishlist</h3><p class="hint">Saved in this browser only. Use the heart on any deal to add a game; prices refresh whenever you open this tab.</p><div id="gw-list"></div></div>'+

      '<div id="gd-free" class="gd-layout gd-free-layout" hidden>'+
        '<aside class="gd-filters">'+
          '<div class="field"><label for="gf-type">Giveaway type</label><select id="gf-type"><option value="">Everything</option><option value="game">Full games</option><option value="loot">In-game loot &amp; DLC</option><option value="beta">Beta access</option></select></div>'+
          '<div class="field"><span class="field-label">Platforms</span><details class="gd-check-picker" id="gf-plat-wrap"><summary id="gf-plat-summary">All platforms</summary><div class="gd-check-options"><input type="search" class="gd-picker-search" id="gf-plat-search" placeholder="Search platforms…" aria-label="Search platforms"><label><input type="checkbox" id="gf-plat-all" checked> All platforms</label>'+PLATFORMS.filter(function(p){return p[0];}).map(function(p){return '<label data-platform-label="'+esc((p[0]+' '+p[1]).toLowerCase())+'"><input type="checkbox" data-gf-platform="'+p[0]+'"> '+p[1]+'</label>';}).join('')+'</div></details></div>'+
          '<div class="field"><label for="gf-sort">Sort by</label><select id="gf-sort"><option value="date">Newest</option><option value="value">Highest value</option><option value="popularity">Most popular</option></select></div>'+
          '<div class="field"><span class="field-label">Official store freebies</span><details class="gd-check-picker" id="gf-store-wrap"><summary id="gf-store-summary">All stores</summary><div class="gd-check-options" id="gf-store-options"><label><input type="checkbox" id="gf-store-all" checked> All stores</label></div></details></div>'+
          '<label class="gd-check-inline"><input type="checkbox" id="gf-hide"> Show claimed in active lists</label><button type="button" class="game-btn secondary" id="gf-refresh">Refresh results</button>'+
        '</aside>'+
        '<section class="gd-main"><div class="gd-searchbar">'+icon('search',{size:18})+'<input id="gf-q" type="search" autocomplete="off" placeholder="Search free games, giveaways and loot by name or platform"></div>'+
          '<div id="gf-stats" class="gd-stats"></div>'+
          '<h3 class="gd-h">Giveaways &amp; freebies</h3><div id="gf-list"></div><div id="gf-pager"></div>'+
          '<h3 class="gd-h">Free right now on official stores</h3><p class="hint">Claimed store freebies are hidden here. Mark a free deal as claimed to keep it in your claimed list.</p><div id="gf-zero"></div><details class="gd-claimed-panel" id="gf-claimed-panel"><summary>Claimed games <span id="gf-claimed-count">0</span></summary><div id="gf-claimed-list"></div></details>'+
        '</section>'+
      '</div>';

    var $ = function(s){ return body.querySelector(s); };

    function selectedStoreIds(prefix){
      return Array.prototype.slice.call(body.querySelectorAll('[data-'+prefix+'-store]:checked')).map(function(x){return x.getAttribute('data-'+prefix+'-store');});
    }
    function syncStorePicker(prefix){
      var selected=selectedStoreIds(prefix), all=$('#'+prefix+'-store-all'), summary=$('#'+prefix+'-store-summary');
      if(all) all.checked=selected.length===0;
      if(summary) summary.textContent=selected.length ? selected.length+' store'+(selected.length===1?'':'s')+' selected' : 'All stores';
    }
    function populateStorePicker(prefix){
      var options=$('#'+prefix+'-store-options'); if(!options)return;
      options.innerHTML='<label><input type="checkbox" id="'+prefix+'-store-all" checked> All stores</label>'+storeList.map(function(st){return '<label><input type="checkbox" data-'+prefix+'-store="'+esc(st.storeID)+'"> '+esc(st.storeName)+'</label>';}).join('');
      syncStorePicker(prefix);
    }
    function handleStorePicker(prefix){
      var wrap=$('#'+prefix+'-store-wrap');
      wrap.addEventListener('change',function(e){
        if(e.target.id===prefix+'-store-all' && e.target.checked){wrap.querySelectorAll('[data-'+prefix+'-store]').forEach(function(x){x.checked=false;});}
        else if(e.target.matches('[data-'+prefix+'-store]') && e.target.checked){$('#'+prefix+'-store-all').checked=false;}
        if(!selectedStoreIds(prefix).length) $('#'+prefix+'-store-all').checked=true;
        syncStorePicker(prefix);
        if(prefix==='gd'){syncResetButton();pageData=[];searchDeals(0);}else drawFree();
      });
    }
    handleStorePicker('gd'); handleStorePicker('gf');
    function filtersAreEdited(){
      return $('#gd-kind').value !== 'all' || $('#gd-sort').value !== 'Deal Rating' || $('#gd-max').value.trim() !== '' || $('#gd-sale').checked || selectedStoreIds('gd').length > 0;
    }
    function syncResetButton(){ var b=$('#gd-reset-filters'); if(b) b.hidden=!filtersAreEdited(); }
    $('#gd-reset-filters').addEventListener('click',function(){
      $('#gd-kind').value='all'; $('#gd-sort').value='Deal Rating'; $('#gd-max').value=''; $('#gd-sale').checked=false;
      body.querySelectorAll('[data-gd-store]').forEach(function(x){x.checked=false;});
      if($('#gd-store-all')) $('#gd-store-all').checked=true;
      syncStorePicker('gd'); syncResetButton(); pageData=[]; searchDeals(0);
    });

    /* ---- currency ---- */
    function rate(){ return fx && fx.rates[cur.code] ? fx.rates[cur.code] : 1; }
    function code(){ return fx && fx.rates[cur.code] ? cur.code : 'USD'; }
    function money(usd){ return fmtMoney(usd * rate(), code()); }
    function renderCurrency(){
      $('#gd-maxc').textContent = code();
      $('#gd-fx').textContent = fx
        ? (cur.code === 'USD' ? 'Prices shown in US dollars (' + cur.why + ')' : 'Prices converted from USD to ' + cur.code + ' (' + curName(cur.code) + ') — from ' + cur.why + (fx.stale ? ' · rates may be out of date' : '') + ' · rates ' + (fx.date || 'today') + '. Stores may charge differently in your region.')
        : 'Exchange rates unavailable — showing US dollars.';
    }
    picker = currencyPicker($('#gd-cur-w'), {value: cur.code, onChange: function(c){ cur = {code: c, why: 'your saved choice'}; setCurrency(c); renderCurrency(); redrawAll(); }});
    $('#gd-maxc').textContent = cur.code;
    function msg(text, retry){ return '<div class="empty-state" style="margin:14px 0">' + esc(text) + (retry ? ' <button class="game-btn secondary" data-retry="' + retry + '">Try again</button>' : '') + '</div>'; }
    function noMatch(q){ var isDlc=$('#gd-kind').value==='dlc', steam='https://store.steampowered.com/search/?term='+encodeURIComponent(q||'')+(isDlc?'&category1=21':''); return '<div class="gd-no-match"><h4>No live price matches found</h4><p>CheapShark returned no offers for <strong>“'+esc(q|| (isDlc?'DLC and add-ons':'these filters'))+'”</strong>. This does not mean the item is unavailable; CheapShark only indexes participating stores.</p><div class="gd-no-match-actions"><a class="game-btn secondary" target="_blank" rel="noopener" href="'+steam+'">Search Steam Store'+(isDlc?' for DLC':'')+' ↗</a><button type="button" class="game-btn secondary" data-clear-deal-search>Clear filters</button></div><small>Steam opens a separate store search. Its results are not live price data from this comparison.</small></div>'; }
    /* CheapShark does not expose a reliable game-vs-DLC field on every deal. Label by title
       heuristics and make that limitation explicit rather than claiming authoritative metadata. */
    function dealKind(d){ var title=String(d.title||''); return /\b(dlc|expansion|season pass|soundtrack|ost|upgrade|content pack|cosmetic pack|character pack|map pack|add[- ]on|story pack|bonus pack|supporter pack|starter pack)\b/i.test(title) ? 'dlc' : 'game'; }
    function kindBadge(d){ var k=dealKind(d); return '<span class="gd-kind-badge '+k+'" title="Inferred from the listing title; store metadata may differ">'+(k==='dlc'?'DLC / ADD-ON':'GAME')+'</span>'; }
    if(location.protocol==='file:'){
      $('#gd-local-warning').hidden=false;
      $('#gd-local-warning').innerHTML='<strong>Opened as a local file.</strong> Live deals and exchange rates can fail from <code>file://</code> because browsers restrict cross-origin requests. Test the live finder at <a href="https://velocitysystems.pages.dev/tools/game-deals.html" target="_blank" rel="noopener">velocitysystems.pages.dev</a>, or run <code>python -m http.server</code> in the project folder and open <code>http://localhost:8000/tools/game-deals.html</code>.';
    }

    /* ---- shared pager ---- */
    function pagerHtml(page, hasNext, total, id){
      var pages = total ? Math.max(1, total) : null;
      return '<div class="gd-pager" data-pager="' + id + '"><button type="button" class="game-btn secondary" data-p="first"' + (page === 0 ? ' disabled' : '') + '>« First</button>'+
        '<button type="button" class="game-btn secondary" data-p="prev"' + (page === 0 ? ' disabled' : '') + '>‹ Previous</button>'+
        '<span class="gd-pg">Page <b>' + (page + 1) + '</b>' + (pages ? ' of ' + pages : '') + '</span>'+
        '<button type="button" class="game-btn secondary" data-p="next"' + (hasNext ? '' : ' disabled') + '>Next ›</button></div>';
    }

    /* ---- Deals tab ---- */
    var dealsPage = 0, dealsTotal = null, pageData = [], dealsHeading = '', dealsLoading = false, lastQ = '';
    function storeName(id){ return (stores && stores[id]) || 'Store ' + id; }
    function shopLinks(q){
      var enc = encodeURIComponent(q || '');
      var L = [['Steam', 'https://store.steampowered.com/search/?term=' + enc], ['Steam DLC', 'https://store.steampowered.com/search/?term=' + enc + '&category1=21'], ['GOG', 'https://www.gog.com/en/games?query=' + enc], ['Epic', 'https://store.epicgames.com/en-US/browse?q=' + enc],
        ['Instant Gaming', 'https://www.instant-gaming.com/en/search/?query=' + enc], ['Eneba', 'https://www.eneba.com/store/all?text=' + enc], ['Kinguin', 'https://www.kinguin.net/listing?active=1&phrase=' + enc],
        ['G2A', 'https://www.g2a.com/search?query=' + enc], ['Gamivo', 'https://www.gamivo.com/catalogsearch/result/?q=' + enc], ['CDKeys', 'https://www.cdkeys.com/catalogsearch/result/?q=' + enc]];
      $('#gd-links').innerHTML = q
        ? '<span class="field-label">Also search</span>' + L.map(function(l){ return '<a class="sec-chip" target="_blank" rel="noopener" href="' + l[1] + '">' + l[0] + ' ↗</a>'; }).join('') +
          '<span class="hint" style="width:100%;margin:6px 0 0">Steam, GOG and Epic are official stores. The others resell keys, so check seller ratings before buying.</span>'
        : '';
    }
    /* dealIDs from the API are already URL-encoded; encoding them again broke the redirect and sent people to the wrong (or no) game. */
    function dealHref(d){
      if(String(d.storeID) === '1' && d.steamAppID && d.steamAppID !== 'null' && d.steamAppID !== '0') return 'https://store.steampowered.com/app/' + encodeURIComponent(d.steamAppID) + '/';
      var id = String(d.dealID || ''); try { id = decodeURIComponent(id); } catch(e) {}
      return 'https://www.cheapshark.com/redirect?dealID=' + encodeURIComponent(id);
    }
    /* ---- price history (CheapShark /games?ids= returns cheapestPriceEver) + wishlist ---- */
    var hist = {}, wish = lsGet('vs-gd-wishlist', []);
    if(!Array.isArray(wish)) wish = [];
    function inWish(gid){ return wish.some(function(w){ return String(w.gameID) === String(gid); }); }
    function saveWish(){ lsSet('vs-gd-wishlist', wish.slice(0, 200)); $('#gd-wcount').textContent = wish.length ? '(' + wish.length + ')' : ''; }
    function fmtMonth(unix){ var d = new Date(Number(unix) * 1000); return isNaN(d) ? '' : d.toLocaleDateString(undefined, {month: 'short', year: 'numeric'}); }
    function loadHistory(list){
      var ids = []; list.forEach(function(d){ if(d.gameID && !hist[d.gameID] && ids.indexOf(d.gameID) < 0) ids.push(d.gameID); });
      if(!ids.length) return;
      fetchJson(CS + '/games?ids=' + ids.slice(0, 25).join(','), {ttl: 3600000}).then(function(o){
        Object.keys(o || {}).forEach(function(k){ var c = o[k] && o[k].cheapestPriceEver; if(c) hist[k] = {price: parseFloat(c.price), date: c.date}; });
        if(pageData.length) drawDeals();
        if(!$('#gd-free').hidden) drawFree();
      }).catch(function(){ /* badges are a bonus: the list works without them */ });
    }
    function histBits(gid, sale){
      var h = hist[gid]; if(!h || isNaN(h.price)) return {badge: '', sub: ''};
      if(sale <= h.price + 0.005) return {badge: '<span class="gd-badge low" title="The lowest price CheapShark has ever tracked for this game">' + icon('trendingDown', {size: 11}) + ' ALL-TIME LOW</span>', sub: ''};
      return {badge: '', sub: ' · Lowest ever ' + money(h.price) + (h.date ? ' (' + fmtMonth(h.date) + ')' : '')};
    }
    function heartBtn(gid, on){
      var label = on ? 'Remove from wishlist' : 'Add to wishlist';
      return '<button type="button" class="gd-heart' + (on ? ' on' : '') + '" data-wish="' + esc(gid) + '" aria-pressed="' + on + '" aria-label="' + label + '" title="' + label + '">' + icon('heart', {size: 18, fill: on ? 'currentColor' : 'none'}) + '</button>';
    }
    function dealRow(d, showClaim){
      var sale = parseFloat(d.salePrice), normal = parseFloat(d.normalPrice), save = Math.round(parseFloat(d.savings));
      var hb = histBits(d.gameID, sale), href = esc(dealHref(d));
      return '<div class="gd-deal" data-gid="' + esc(d.gameID) + '" data-title="' + esc(d.title) + '" data-thumb="' + esc(d.thumb || '') + '" data-steam="' + esc(d.steamAppID || '') + '">'+
        '<a class="gd-thumbwrap" tabindex="-1" aria-hidden="true" target="_blank" rel="noopener" href="' + href + '">' + (d.thumb ? '<img class="gd-thumb" src="' + esc(d.thumb) + '" alt="" loading="lazy">' : '<span class="gd-thumb"></span>') + '</a>'+
        '<div class="gd-main"><div class="gd-title-line"><a class="gd-title gd-open" target="_blank" rel="noopener" href="' + href + '">' + esc(d.title) + '</a>' + kindBadge(d) + hb.badge + '</div><div class="gd-sub"><span class="gd-store-name">' + esc(storeName(d.storeID)) + '</span>' + (showClaim && sale===0 ? ' <button type="button" class="gd-claim" data-claim="store-'+esc(d.gameID)+'" data-claim-title="'+esc(d.title)+'" data-claim-source="store" data-claim-detail="'+esc(storeName(d.storeID))+'">Mark claimed</button>' : '') +
          (d.steamRatingPercent && d.steamRatingPercent !== '0' ? ' · ' + esc(d.steamRatingPercent) + '% positive' : '') + (d.metacriticScore && d.metacriticScore !== '0' ? ' · Metacritic ' + esc(d.metacriticScore) : '') + hb.sub + '</div></div>'+
        '<div class="gd-was">' + (normal > sale ? money(normal) : '') + '</div>'+
        '<div class="gd-now' + (sale === 0 ? ' free' : '') + '">' + (sale === 0 ? 'FREE' : money(sale)) + '</div>'+
        '<div class="gd-off' + (save > 0 ? '' : ' none') + '"' + (save > 0 ? '' : ' title="This game is at its normal price right now"') + '>' + (save > 0 ? '−' + save + '%' : 'No discount') + '</div>'+
        heartBtn(d.gameID, inWish(d.gameID)) + '</div>';
    }
    /* ---- Wishlist tab: current best price per saved game ---- */
    var wishData = null, wishBusy = false;
    function drawWish(){
      var box = $('#gw-list');
      if(!wish.length){ box.innerHTML = msg('Your wishlist is empty. Search for a game on the Deals tab and tap the heart to save it.'); return; }
      box.innerHTML = '<div class="gd-list">' + wish.map(function(w){
        var info = wishData && wishData[w.gameID], deals = info && info.deals || [];
        var best = deals.slice().sort(function(a, b){ return parseFloat(a.price) - parseFloat(b.price); })[0];
        var h = info && info.cheapestPriceEver, hp = h ? parseFloat(h.price) : NaN;
        var href = best ? esc(dealHref({storeID: best.storeID, dealID: best.dealID, steamAppID: info.info && info.info.steamAppID})) : (w.steamAppID ? 'https://store.steampowered.com/app/' + encodeURIComponent(w.steamAppID) + '/' : 'https://www.cheapshark.com/redirect?dealID=');
        var sale = best ? parseFloat(best.price) : NaN, normal = best ? parseFloat(best.retailPrice) : NaN, save = best ? Math.round(parseFloat(best.savings)) : 0;
        var low = best && !isNaN(hp) && sale <= hp + 0.005;
        var sub = wishBusy && !wishData ? 'Checking prices…' : !best ? 'No current price found' : esc(storeName(best.storeID)) + (!low && !isNaN(hp) ? ' · Lowest ever ' + money(hp) + (h.date ? ' (' + fmtMonth(h.date) + ')' : '') : '');
        return '<div class="gd-deal">'+
          '<a class="gd-thumbwrap" tabindex="-1" aria-hidden="true" target="_blank" rel="noopener" href="' + href + '">' + (w.thumb ? '<img class="gd-thumb" src="' + esc(w.thumb) + '" alt="" loading="lazy">' : '<span class="gd-thumb"></span>') + '</a>'+
          '<div class="gd-main"><a class="gd-title gd-open" target="_blank" rel="noopener" href="' + href + '">' + esc(w.title) + '</a>' + (low ? '<span class="gd-badge low">' + icon('trendingDown', {size: 11}) + ' ALL-TIME LOW</span>' : '') + '<div class="gd-sub">' + sub + '</div></div>'+
          '<div class="gd-was">' + (best && normal > sale ? money(normal) : '') + '</div>'+
          '<div class="gd-now' + (best && sale === 0 ? ' free' : '') + '">' + (best ? (sale === 0 ? 'FREE' : money(sale)) : '—') + '</div>'+
          '<div class="gd-off' + (save > 0 ? '' : ' none') + '"' + (save > 0 ? '' : ' title="This game is at its normal price right now"') + '>' + (save > 0 ? '−' + save + '%' : 'No discount') + '</div>' + heartBtn(w.gameID, true) + '</div>';
      }).join('') + '</div>';
    }
    function loadWish(){
      drawWish(); if(!wish.length) return;
      wishBusy = true;
      fetchJson(CS + '/games?ids=' + wish.slice(0, 25).map(function(w){ return w.gameID; }).join(','), {ttl: 600000}).then(function(o){ wishData = o || {}; wishBusy = false; drawWish(); })
        .catch(function(){ wishBusy = false; if(!wishData) $('#gw-list').insertAdjacentHTML('afterbegin', msg('Couldn’t refresh prices from CheapShark. Your saved games are below.', 'wish')); });
    }
    function sortDeals(list, by){
      var n = function(x){ return parseFloat(x) || 0; };
      var fn = {'Price': function(a, b){ return n(a.salePrice) - n(b.salePrice); }, 'Savings': function(a, b){ return n(b.savings) - n(a.savings); },
        'Reviews': function(a, b){ return n(b.steamRatingPercent) - n(a.steamRatingPercent); }, 'Metacritic': function(a, b){ return n(b.metacriticScore) - n(a.metacriticScore); },
        'recent': function(a, b){ return n(b.lastChange) - n(a.lastChange); }, 'Title': function(a, b){ return a.title.localeCompare(b.title); }}[by];
      return fn ? list.slice().sort(fn) : list;
    }
    /* The list stays on screen while the next page loads, so nothing jumps or blanks. */
    function drawDeals(){
      var maxLocal = parseFloat($('#gd-max').value), list = pageData, kind=$('#gd-kind').value;
      if(kind!=='all') list = list.filter(function(d){ return dealKind(d)===kind; });
      if(!isNaN(maxLocal)) list = list.filter(function(d){ return parseFloat(d.salePrice) * rate() <= maxLocal; });
      list = sortDeals(list, $('#gd-sort').value);
      var pager = pagerHtml(dealsPage, pageData.length >= PAGE, dealsTotal, 'deals');
      $('#gd-pager-top').innerHTML = pager;
      $('#gd-results').innerHTML = '<h3 class="gd-h">' + esc(dealsHeading) + (dealsLoading ? ' · loading…' : '') + '</h3>' +
        (list.length ? '<div class="gd-list' + (dealsLoading ? ' busy' : '') + '">' + list.map(dealRow).join('') + '</div>' : ($('#gd-kind').value!=='all' ? noMatch($('#gd-q').value.trim()) : msg('Nothing matches. Try a shorter name, another store, or untick “On sale only”.'))) +
        pager;
    }
    function searchDeals(page){
      var q = $('#gd-q').value.trim();
      var requestId = ++dealsRequest;
      dealsPage = page || 0; lastQ = q; shopLinks(q);
      var sort = $('#gd-sort').value;
      var url = CS + '/deals?pageSize=' + PAGE + '&pageNumber=' + dealsPage + '&sortBy=' + encodeURIComponent(sort === 'recent' ? 'Recent' : sort);
      if(['Savings', 'Reviews', 'Metacritic'].indexOf(sort) > -1) url += '&desc=1';
      if(q) url += '&title=' + encodeURIComponent(q);
      var chosenStores=selectedStoreIds('gd');
      if(chosenStores.length) url += '&storeID=' + encodeURIComponent(chosenStores.join(','));
      if($('#gd-sale').checked || !q) url += '&onSale=1';
      var maxLocal = parseFloat($('#gd-max').value);
      if(!isNaN(maxLocal)) url += '&upperPrice=' + Math.ceil(maxLocal / rate());
      dealsLoading = true; dealsHeading = q ? 'Results for “' + q + '”' : 'Top deals right now';
      if(pageData.length) drawDeals(); else $('#gd-results').innerHTML = '<div class="empty-state" style="margin:14px 0">Searching stores…</div>';
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = setTimeout(function(){ if(ctl) ctl.abort(); }, 12000);
      fetch(url, ctl ? {signal:ctl.signal} : undefined).then(function(r){
        clearTimeout(timer); if(!r.ok) throw new Error('HTTP '+r.status);
        var total = parseInt(r.headers.get('X-Total-Page-Count'),10); dealsTotal = isNaN(total)?null:total;
        return r.json();
      }).then(function(deals){
        if(requestId !== dealsRequest) return;
        if(!Array.isArray(deals)) throw new Error('Unexpected reply');
        if(!deals.length && (q || selectedStoreIds('gd').length || !isNaN(maxLocal))){
          /* CheapShark's sale-only and store/price filters can hide otherwise valid title matches.
             Retry the title without restrictive filters, then apply store/price locally. If the
             sale-only search was empty, deliberately drop onSale too (matching the older finder). */
          var fallback = CS + '/deals?pageSize=' + PAGE + '&pageNumber=' + dealsPage + '&sortBy=' + encodeURIComponent(sort === 'recent' ? 'Recent' : sort);
          if(['Savings','Reviews','Metacritic'].indexOf(sort)>-1) fallback += '&desc=1';
          if(q) fallback += '&title=' + encodeURIComponent(q);
          return fetchJson(fallback, {ttl:0, timeout:10000, stale:false}).then(function(retry){
            if(requestId !== dealsRequest) return;
            pageData = Array.isArray(retry) ? retry : [];
            var chosen=selectedStoreIds('gd'); if(chosen.length) pageData = pageData.filter(function(d){return chosen.indexOf(String(d.storeID))>-1;});
            if(!isNaN(maxLocal)) pageData = pageData.filter(function(d){return parseFloat(d.salePrice)*rate()<=maxLocal;});
            dealsLoading=false;
            if(!pageData.length && q){
              $('#gd-results').innerHTML = noMatch(q);
              return;
            }
            drawDeals(); loadHistory(pageData);
          });
        }
        pageData=deals; dealsLoading=false;
        if(!pageData.length && q){
          $('#gd-results').innerHTML = noMatch(q);
          return;
        }
        drawDeals(); loadHistory(deals);
      }).catch(function(){
        if(requestId !== dealsRequest) return;
        dealsLoading=false;
        $('#gd-results').innerHTML=msg(location.protocol==='file:' ? 'This page is opened with file://, so the browser may block the live API. Open the hosted Game Deals page or run a local HTTP server, then retry.' : 'CheapShark did not respond in time or could not be reached. The search has stopped; check your connection and try again.','deals');
      });
    }
    $('#gd-results').addEventListener('click', function(e){ if(e.target.closest('[data-clear-deal-search]')){ $('#gd-store-all').checked=true; body.querySelectorAll('[data-gd-store]').forEach(function(x){x.checked=false;}); syncStorePicker('gd'); $('#gd-max').value=''; $('#gd-sale').checked=false; $('#gd-kind').value='all'; $('#gd-sort').value='Deal Rating'; syncResetButton(); pageData=[]; searchDeals(0); } });
    $('#gd-go').addEventListener('click', function(){ pageData = []; searchDeals(0); });
    $('#gd-q').addEventListener('keydown', function(e){ if(e.key === 'Enter'){ pageData = []; searchDeals(0); } });
    ['#gd-sort', '#gd-sale', '#gd-kind'].forEach(function(s){ $(s).addEventListener('change', function(){ syncResetButton(); searchDeals(0); }); });
    $('#gd-max').addEventListener('input', function(){ syncResetButton(); if(pageData.length) drawDeals(); });
    $('#gd-max').addEventListener('change', function(){ syncResetButton(); searchDeals(0); });

    /* ---- Free stuff tab ---- */
    var claimed = lsGet('vs-gd-claimed', []), claimedMeta = lsGet('vs-gd-claimed-meta', []), giveaways = [], zero = [], gpage = 0;
    if(!Array.isArray(claimed)) claimed=[]; if(!Array.isArray(claimedMeta)) claimedMeta=[];
    function endsIn(s){
      if(!s || s === 'N/A') return '';
      var t = Date.parse(String(s).replace(' ', 'T') + 'Z'); if(isNaN(t)) return '';
      var ms = t - Date.now(); if(ms <= 0) return 'Ended';
      var d = Math.floor(ms / 86400000), h = Math.floor(ms % 86400000 / 3600000);
      return 'Ends in ' + (d ? d + 'd ' : '') + h + 'h';
    }
    function worthUsd(w){ var m = /([\d.,]+)/.exec(w || ''); return m ? parseFloat(m[1].replace(/,/g, '')) || 0 : 0; }
    function isGiveawayClaimed(g){return claimed.some(function(id){return String(id)===String(g.id);});}
    function isStoreClaimed(d){return claimed.indexOf('store-'+String(d.gameID))>-1;}
    function rememberClaim(id,title,source,detail){
      claimedMeta=claimedMeta.filter(function(m){return String(m.id)!==String(id);});
      claimedMeta.push({id:String(id),title:String(title||'Claimed game'),source:String(source||'giveaway'),detail:String(detail||'')});
      claimedMeta=claimedMeta.slice(-300);lsSet('vs-gd-claimed-meta',claimedMeta);
    }
    function giveawayCard(g){
      var isClaimed = isGiveawayClaimed(g), w = worthUsd(g.worth), end = endsIn(g.end_date);
      return '<div class="gd-card' + (isClaimed ? ' claimed' : '') + '">'+
        ((g.thumbnail || g.image) ? '<img class="gd-cimg" src="' + esc(g.thumbnail || g.image) + '" alt="" loading="lazy">' : '')+
        '<div class="gd-cbody"><div class="gd-badges"><span class="pass">' + esc((g.type || 'game').toUpperCase()) + '</span>' + (end ? '<span class="gd-end">' + esc(end) + '</span>' : '') + '</div>'+
          '<div class="gd-title">' + esc(g.title) + '</div>'+
          '<div class="gd-sub">' + esc(String(g.platforms || '').split(',').slice(0, 3).join(' · ')) + (g.users ? ' · ' + Number(g.users).toLocaleString() + ' claimed' : '') + '</div>'+
          (w ? '<div class="gd-worth"><s>' + money(w) + '</s> now free</div>' : '')+
          '<div class="tool-row" style="margin:10px 0 0"><a class="game-btn" target="_blank" rel="noopener" href="' + esc(g.open_giveaway_url || g.gamerpower_url || '#') + '">Get it ↗</a>'+
          '<button type="button" class="game-btn secondary" data-claim="' + esc(g.id) + '" data-claim-title="'+esc(g.title)+'" data-claim-source="giveaway" data-claim-detail="'+esc(String(g.platforms||'Platform not listed'))+'">' + (isClaimed ? '✓ Claimed' : 'Mark claimed') + '</button></div></div></div>';
    }
    function selectedPlatforms(){ return Array.prototype.slice.call(body.querySelectorAll('[data-gf-platform]:checked')).map(function(x){return x.getAttribute('data-gf-platform');}); }
    function syncPlatformPicker(){
      var selected=selectedPlatforms(), all=$('#gf-plat-all');
      all.checked=selected.length===0;
      $('#gf-plat-summary').textContent=selected.length?selected.length+' platform'+(selected.length===1?'':'s')+' selected':'All platforms';
    }
    $('#gf-plat-wrap').addEventListener('change',function(e){
      if(e.target.id==='gf-plat-all' && e.target.checked){body.querySelectorAll('[data-gf-platform]').forEach(function(x){x.checked=false;});}
      else if(e.target.matches('[data-gf-platform]') && e.target.checked){$('#gf-plat-all').checked=false;}
      syncPlatformPicker();loadFree();
    });
    $('#gf-plat-search').addEventListener('input',function(){
      var q=this.value.trim().toLowerCase();
      body.querySelectorAll('#gf-plat-wrap [data-platform-label]').forEach(function(label){label.hidden=!!q && label.getAttribute('data-platform-label').indexOf(q)<0;});
    });
    function platformMatches(g){
      var selected=selectedPlatforms(); if(!selected.length)return true;
      var text=String(g.platforms||'').toLowerCase();
      return selected.some(function(key){var p=PLATFORMS.filter(function(x){return x[0]===key;})[0];return text.indexOf(key.toLowerCase())>-1 || (p && text.indexOf(p[1].toLowerCase())>-1);});
    }
    function drawFree(){
      var q = $('#gf-q').value.trim().toLowerCase(), hide = $('#gf-hide').checked;
      var list = giveaways.filter(function(g){ return platformMatches(g) && (!q || (g.title + ' ' + g.platforms + ' ' + (g.description || '')).toLowerCase().indexOf(q) > -1) && (hide || !isGiveawayClaimed(g)); });
      var total = giveaways.reduce(function(s, g){ return s + worthUsd(g.worth); }, 0);
      var claimedGiveaways=giveaways.filter(isGiveawayClaimed), claimedStore=zero.filter(isStoreClaimed);
      $('#gf-stats').innerHTML = giveaways.length ? '<span><b>' + list.length + '</b> active shown</span><span><b>' + money(total) + '</b> total value</span><span><b>' + (claimedGiveaways.length+claimedStore.length) + '</b> claimed by you</span>' + (q ? '<span><b>' + list.length + '</b> match</span>' : '') : '';
      var pages = Math.max(1, Math.ceil(list.length / GPAGE)); gpage = Math.min(gpage, pages - 1);
      var slice = list.slice(gpage * GPAGE, gpage * GPAGE + GPAGE);
      $('#gf-list').innerHTML = slice.length ? '<div class="gd-grid">' + slice.map(giveawayCard).join('') + '</div>' : msg(giveaways.length ? 'Nothing matches that search.' : 'No active giveaways match those filters right now.');
      $('#gf-pager').innerHTML = list.length > GPAGE ? pagerHtml(gpage, gpage < pages - 1, pages, 'gf') : '';
      var chosenFreeStores=selectedStoreIds('gf');
      var z = sortDeals(zero, 'Title').filter(function(d){ return !isStoreClaimed(d) && (!chosenFreeStores.length || chosenFreeStores.indexOf(String(d.storeID))>-1) && (!q || d.title.toLowerCase().indexOf(q) > -1); });
      $('#gf-zero').innerHTML = z.length ? '<div class="gd-list">' + z.map(function(d){return dealRow(d,true);}).join('') + '</div>' : msg(zero.length ? 'No unclaimed store freebies match those filters.' : 'Nothing is priced at zero on the tracked stores at the moment.');
      claimedGiveaways.forEach(function(g){if(!claimedMeta.some(function(m){return String(m.id)===String(g.id);}))rememberClaim(g.id,g.title,'giveaway',String(g.platforms||'Platform not listed'));});
      claimedStore.forEach(function(d){var id='store-'+d.gameID;if(!claimedMeta.some(function(m){return String(m.id)===id;}))rememberClaim(id,d.title,'store',storeName(d.storeID));});
      var claimedHtml=claimedMeta.filter(function(m){return claimed.some(function(id){return String(id)===String(m.id);});}).slice().reverse().map(function(m){return '<div class="gd-claimed-row"><span>'+esc(m.title)+'</span><small>'+esc(m.source==='store'?'Official store · '+m.detail:'Giveaway · '+m.detail)+'</small><button type="button" class="game-btn secondary" data-claim="'+esc(m.id)+'">Unmark claimed</button></div>';});
      $('#gf-claimed-count').textContent=claimedHtml.length;
      $('#gf-claimed-list').innerHTML=claimedHtml.length?claimedHtml.join(''):'<p class="hint">Games you mark as claimed will appear here, saved in this browser.</p>';
    }
    function loadFree(){
      freeLoaded = true; gpage = 0;
      if(!giveaways.length) $('#gf-list').innerHTML = '<div class="empty-state" style="margin:14px 0">Loading giveaways…</div>';
      if(!zero.length) $('#gf-zero').innerHTML = '<div class="empty-state" style="margin:14px 0">Loading store freebies…</div>';
      var url = GP + '/giveaways?sort-by=' + encodeURIComponent($('#gf-sort').value);
      if($('#gf-type').value) url += '&type=' + encodeURIComponent($('#gf-type').value);
      var a = fetchJson(url, {ttl: 300000}).then(function(d){ giveaways = Array.isArray(d) ? d : []; return true; }).catch(function(){ giveaways = []; return false; });
      var b = fetchJson(CS + '/deals?upperPrice=0&pageSize=40&sortBy=recent', {ttl: 300000}).then(function(d){ zero = Array.isArray(d) ? d : []; loadHistory(zero); return true; }).catch(function(){ zero = []; return false; });
      Promise.all([a, b]).then(function(ok){
        drawFree();
        if(!ok[0]) $('#gf-list').innerHTML = msg('Couldn’t reach GamerPower. Try again in a moment.', 'free');
        if(!ok[1]) $('#gf-zero').innerHTML = msg('Couldn’t reach CheapShark. Try again in a moment.', 'free');
      });
    }
    ['#gf-type', '#gf-sort'].forEach(function(s){ $(s).addEventListener('change', loadFree); });
    $('#gf-refresh').addEventListener('click', loadFree);
    $('#gf-q').addEventListener('input', function(){ gpage = 0; drawFree(); });
    $('#gf-hide').addEventListener('change', function(){ gpage = 0; drawFree(); });

    /* ---- clicks: pager, claim, retry ---- */
    body.addEventListener('click', function(e){
      var pg = e.target.closest('[data-p]');
      if(pg){
        var id = pg.closest('[data-pager]').getAttribute('data-pager'), a = pg.getAttribute('data-p');
        if(id === 'deals'){ var np = a === 'first' ? 0 : a === 'prev' ? dealsPage - 1 : dealsPage + 1; searchDeals(Math.max(0, np)); $('#gd-results').scrollIntoView({block: 'start'}); }
        else { gpage = Math.max(0, a === 'first' ? 0 : a === 'prev' ? gpage - 1 : gpage + 1); drawFree(); $('#gf-list').scrollIntoView({block: 'start'}); }
        return;
      }
      var hw = e.target.closest('[data-wish]');
      if(hw){
        var gid = hw.getAttribute('data-wish'), row = hw.closest('.gd-deal'), idx = -1;
        wish.forEach(function(w, i){ if(String(w.gameID) === gid) idx = i; });
        if(idx > -1) wish.splice(idx, 1);
        else if(row && row.getAttribute('data-title')) wish.unshift({gameID: gid, title: row.getAttribute('data-title'), thumb: row.getAttribute('data-thumb'), steamAppID: row.getAttribute('data-steam')});
        saveWish();
        if(!$('#gd-wish').hidden) drawWish(); else { if(pageData.length) drawDeals(); if(giveaways.length || zero.length) drawFree(); }
        return;
      }
      var c = e.target.closest('[data-claim]');
      if(c){
        var rawId = c.getAttribute('data-claim'), i = claimed.findIndex(function(id){return String(id)===String(rawId);});
        if(i > -1){claimed.splice(i,1);claimedMeta=claimedMeta.filter(function(m){return String(m.id)!==String(rawId);});lsSet('vs-gd-claimed-meta',claimedMeta);}
        else {claimed.push(/^store-/.test(rawId) ? rawId : (/^\d+$/.test(rawId) ? Number(rawId) : rawId));rememberClaim(rawId,c.getAttribute('data-claim-title')||((c.closest('.gd-card')&&c.closest('.gd-card').querySelector('.gd-title')||{}).textContent)||'Claimed game',c.getAttribute('data-claim-source')||(/^store-/.test(rawId)?'store':'giveaway'),c.getAttribute('data-claim-detail')||'');}
        lsSet('vs-gd-claimed', claimed.slice(-300)); drawFree(); return;
      }
      var r = e.target.getAttribute && e.target.getAttribute('data-retry');
      if(r === 'deals') searchDeals(dealsPage); else if(r === 'free') loadFree(); else if(r === 'wish') loadWish();
    });

    /* ---- tabs, images, startup ---- */
    function showTab(){
      var t = $('#gd-tab').value;
      $('#gd-deals').hidden = t !== 'deals'; $('#gd-free').hidden = t !== 'free'; $('#gd-wish').hidden = t !== 'wish';
      Array.prototype.forEach.call(body.querySelectorAll('#gd-seg button'), function(b){ b.classList.toggle('on', b.getAttribute('data-t') === t); });
      if(t === 'free' && !freeLoaded) loadFree();
      if(t === 'wish') loadWish();
    }
    $('#gd-seg').addEventListener('click', function(e){
      var b = e.target.closest('[data-t]'); if(!b) return;
      $('#gd-tab').value = b.getAttribute('data-t'); $('#gd-tab').dispatchEvent(new Event('change', {bubbles: true}));
    });
    $('#gd-tab').addEventListener('change', showTab);
    body.addEventListener('error', function(e){ if(e.target.tagName === 'IMG') e.target.style.visibility = 'hidden'; }, true);
    function redrawAll(){ if(pageData.length) drawDeals(); if(giveaways.length || zero.length) drawFree(); if(!$('#gd-wish').hidden) drawWish(); }

    fxLoad().then(function(c){ fx = c; picker.setRates(c.rates); renderCurrency(); redrawAll(); }).catch(function(){ fx = null; renderCurrency(); });
    renderCurrency(); saveWish(); syncResetButton();
    fetchJson(CS + '/stores', {ttl: 86400000}).then(function(list){
      stores = {}; storeList = [];
      list.forEach(function(st){ if(String(st.isActive) === '1'){ stores[st.storeID] = st.storeName; storeList.push({storeID:String(st.storeID),storeName:st.storeName}); } });
      storeList.sort(function(a,b){return a.storeName.localeCompare(b.storeName);});
      populateStorePicker('gd'); populateStorePicker('gf');
      if(pageData.length) drawDeals(); if(giveaways.length || zero.length) drawFree();
    }).catch(function(){});
    setTimeout(function(){ showTab(); searchDeals(0); }, 30);
  });
}
PLAYABLES['game-deals'] = mountGameDeals;

/* ==================================================================
   tools / gradient-generator
   ================================================================== */
/* ---------------- Gradient Generator ---------------- */
function mountGradientGenerator(container){
  mountEmbed(container, 'TOOL / CSS GRADIENT', function(body){
    body.innerHTML =
      '<div class="tl-split"><div class="tl-main"><div id="grad-preview" class="grad-preview"></div></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('palette',{size:14})+' Colours</h3><div class="tool-row grad-controls">'+
        '<input type="color" id="grad-c1" value="#3b82f6" aria-label="First colour"><input type="color" id="grad-c2" value="#9b7bff" aria-label="Second colour">'+
        '<label class="grad-angle">Angle <input type="range" id="grad-angle" min="0" max="360" value="135"></label>'+
      '</div>'+
      '<div class="tool-output" id="grad-out" style="cursor:pointer"></div></div></div>';
    function update(){
      var c1=body.querySelector('#grad-c1').value, c2=body.querySelector('#grad-c2').value, ang=body.querySelector('#grad-angle').value;
      var css = 'linear-gradient('+ang+'deg, '+c1+', '+c2+')';
      body.querySelector('#grad-preview').style.background = css;
      body.querySelector('#grad-out').textContent = 'background: '+css+';';
    }
    ['grad-c1','grad-c2','grad-angle'].forEach(function(id){ body.querySelector('#'+id).addEventListener('input', update); });
    body.querySelector('#grad-out').addEventListener('click', function(){ navigator.clipboard.writeText(this.textContent); });
    update();
  });
}
PLAYABLES['gradient-generator'] = mountGradientGenerator;

/* ==================================================================
   tools / hash-generator
   ================================================================== */
// Uses the browser's Web Crypto API. The text you type is never saved or sent anywhere.

function mountHashGenerator(container){
  mountEmbed(container, 'TOOL / HASH GENERATOR', function(body){
    var ALGS = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
    body.innerHTML =
      '<div class="field"><label for="hg-in">Text to hash</label><textarea id="hg-in" data-nopersist spellcheck="false" style="min-height:120px" placeholder="Type or paste text"></textarea></div>'+
      '<label style="display:block;margin:10px 0"><input type="checkbox" id="hg-upper"> Uppercase hex</label>'+
      '<div class="result-card" id="hg-out"></div>';
    var $ = function(s){ return body.querySelector(s); };
    function hex(buf){ return Array.prototype.map.call(new Uint8Array(buf), function(b){ return b.toString(16).padStart(2, '0'); }).join(''); }
    var run = 0;
    function update(){
      var id = ++run, text = $('#hg-in').value;
      if(!(window.crypto && crypto.subtle)){ $('#hg-out').innerHTML = '<div class="err-text">Hashing needs a secure page (https:// or localhost).</div>'; return; }
      var data = new TextEncoder().encode(text);
      Promise.all(ALGS.map(function(a){ return crypto.subtle.digest(a, data).then(hex); })).then(function(hs){
        if(id !== run) return;
        var up = $('#hg-upper').checked;
        $('#hg-out').innerHTML = '<dl class="kv">'+ALGS.map(function(a, i){
          var h = up ? hs[i].toUpperCase() : hs[i];
          return '<dt>'+a+'</dt><dd>'+h+' <button type="button" class="hist-clear" data-copy="'+h+'">Copy</button></dd>';
        }).join('')+'</dl>';
      });
    }
    body.addEventListener('input', update); body.addEventListener('change', update);
    body.addEventListener('click', function(e){ var b = e.target.closest('[data-copy]'); if(b) copyText(b.getAttribute('data-copy'), 'Hash'); });
    update();
  });
}
PLAYABLES['hash-generator'] = mountHashGenerator;

/* ==================================================================
   tools / image-resizer
   ================================================================== */
/* ---------------- Image Resizer ---------------- */
function mountImageResizer(container){
  mountEmbed(container, 'TOOL / IMAGE RESIZER', function(body){
    body.innerHTML =
      '<input type="file" accept="image/*,.heic,.heif,.avif,.ico,.bmp,.tif,.tiff,.svg,.gif,.webp,.jfif" id="rz-file" class="tool-row">'+
      '<div class="tool-row"><label style="font:11px monospace">Width <input type="number" id="rz-w" value="800" style="width:80px"></label>'+
      '<label style="font:11px monospace">Height <input type="number" id="rz-h" value="600" style="width:80px"></label></div>'+
      '<canvas id="rz-canvas" style="max-width:100%;border:1px solid var(--line)"></canvas>'+
      '<div class="tool-row"><button class="game-btn" id="rz-download">Download</button></div>';
    var canvas = body.querySelector('#rz-canvas'), ctx = canvas.getContext('2d'), img=null;
    body.querySelector('#rz-file').addEventListener('change', function(e){
      var file = e.target.files[0]; if(!file) return;
      var reader = new FileReader();
      reader.onload = function(ev){
        img = new Image();
        img.onload = function(){
          body.querySelector('#rz-w').value = img.width;
          body.querySelector('#rz-h').value = img.height;
          render();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
    function render(){
      if(!img) return;
      var w = parseInt(body.querySelector('#rz-w').value,10) || img.width;
      var h = parseInt(body.querySelector('#rz-h').value,10) || img.height;
      canvas.width = w; canvas.height = h;
      ctx.drawImage(img,0,0,w,h);
    }
    ['rz-w','rz-h'].forEach(function(id){ body.querySelector('#'+id).addEventListener('input', render); });
    body.querySelector('#rz-download').addEventListener('click', function(){
      if(!img) return;
      var a = document.createElement('a'); a.download='resized.png'; a.href = canvas.toDataURL('image/png'); a.click();
    });
  });
}
PLAYABLES['image-resizer'] = mountImageResizer;

/* =====================================================================
   tools / bulk-image-compressor
   Compress many images at once in the browser (canvas re-encode to JPEG or WebP). Nothing is uploaded.
   ===================================================================== */
function mountBulkCompressor(container){
  mountEmbed(container, 'TOOL / BATCH IMAGE PROCESSOR', function(body){
    body.innerHTML =
      '<div class="tl-split"><div class="tl-main">'+
        '<label class="drop-zone" for="bc-file">'+icon('upload',{size:18})+' <span>Choose images, or drop them here</span></label>'+
        '<input type="file" id="bc-file" multiple accept="image/*" style="position:absolute;opacity:0;width:1px;height:1px">'+
        '<div id="bc-list" class="bc-list"></div></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('settings',{size:14})+' Settings</h3>'+
        '<div class="field"><label for="bc-format">Output format</label><select id="bc-format"><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option><option value="image/png">PNG (lossless)</option></select></div>'+
        '<div class="field"><label for="bc-q">Quality: <span id="bc-qv">75</span>%</label><input type="range" id="bc-q" min="30" max="95" value="75"></div>'+
        '<div class="field"><label for="bc-max">Longest side (px, 0 = keep size)</label><input type="number" id="bc-max" min="0" max="12000" value="2000"></div>'+
        '<div class="field"><label for="bc-prefix">Filename prefix</label><input id="bc-prefix" placeholder="e.g. web-"></div><div class="field"><label for="bc-suffix">Filename suffix</label><input id="bc-suffix" value="-optimised"></div>'+
        '<div class="tool-row tl-btns"><button class="game-btn" id="bc-run" disabled>'+icon('zap',{size:14})+' Compress</button><button class="game-btn secondary" id="bc-clear" disabled>Clear</button><button class="game-btn secondary" id="bc-zip" disabled>Download all as ZIP</button></div>'+
        '<div class="tool-msg" id="bc-msg">Add some images to begin.</div></div></div>';
    var files = [], results = [];
    var list = body.querySelector('#bc-list'), msg = body.querySelector('#bc-msg');
    function draw(){
      list.innerHTML = files.map(function(f, i){
        var r = results[i];
        return '<div class="bc-row"><span class="bc-name">'+esc(f.name)+'</span><span class="bc-size">'+fmtBytes(f.size)+
          (r ? ' → <b>'+fmtBytes(r.blob.size)+'</b> <i>'+(r.blob.size < f.size ? '−'+Math.round(100-r.blob.size/f.size*100)+'%' : 'no gain')+'</i>' : '')+'</span>'+
          (r ? '<a class="game-btn secondary" download="'+esc(r.name)+'" href="'+r.url+'">Save</a>' : '')+'</div>';
      }).join('');
      body.querySelector('#bc-run').disabled = !files.length; body.querySelector('#bc-clear').disabled = !files.length; body.querySelector('#bc-zip').disabled = !results.some(Boolean);
    }
    function add(fl){
      Array.prototype.forEach.call(fl, function(f){ if(/^image\//.test(f.type)) files.push(f); });
      results = []; msg.textContent = files.length + ' image' + (files.length === 1 ? '' : 's') + ' ready.'; draw();
    }
    body.querySelector('#bc-file').addEventListener('change', function(e){ add(e.target.files); this.value = ''; });
    var dz = body.querySelector('.drop-zone');
    ['dragover','dragenter'].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); dz.classList.add('over'); }); });
    ['dragleave','drop'].forEach(function(ev){ dz.addEventListener(ev, function(e){ e.preventDefault(); dz.classList.remove('over'); }); });
    dz.addEventListener('drop', function(e){ if(e.dataTransfer) add(e.dataTransfer.files); });
    body.querySelector('#bc-q').addEventListener('input', function(){ body.querySelector('#bc-qv').textContent = this.value; });
    body.querySelector('#bc-clear').addEventListener('click', function(){ results.forEach(function(r){ URL.revokeObjectURL(r.url); }); files = []; results = []; msg.textContent = 'Add some images to begin.'; draw(); });
    function one(f, fmt, q, max){
      return new Promise(function(res, rej){
        var url = URL.createObjectURL(f), im = new Image();
        im.onerror = function(){ URL.revokeObjectURL(url); rej(new Error('Could not read ' + f.name)); };
        im.onload = function(){
          var w = im.naturalWidth, h = im.naturalHeight, k = max > 0 ? Math.min(1, max / Math.max(w, h)) : 1;
          var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          var x = c.getContext('2d'); if(fmt === 'image/jpeg'){ x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
          c.toBlob(function(b){ if(!b) return rej(new Error('Your browser cannot encode ' + fmt)); res({blob:b, url:URL.createObjectURL(b), name:(body.querySelector('#bc-prefix').value||'')+f.name.replace(/\.[^.]+$/, '')+(body.querySelector('#bc-suffix').value||'')+'.'+(fmt==='image/webp'?'webp':fmt==='image/png'?'png':'jpg')}); }, fmt, fmt==='image/png'?undefined:q);
        };
        im.src = url;
      });
    }
    body.querySelector('#bc-zip').addEventListener('click', async function(){
      var packed = [];
      for(var i=0;i<results.length;i++){
        if(!results[i]) continue;
        packed.push({name:results[i].name, data:new Uint8Array(await results[i].blob.arrayBuffer())});
      }
      if(!packed.length){ msg.textContent='Compress at least one image first.'; return; }
      try { saveBlob('compressed-images.zip', makeZip(packed), 'application/zip'); msg.textContent='ZIP created with '+packed.length+' image(s).'; }
      catch(e){ msg.textContent='Could not create the ZIP in this browser.'; }
    });
    body.querySelector('#bc-run').addEventListener('click', function(){
      var fmt = body.querySelector('#bc-format').value, q = parseInt(body.querySelector('#bc-q').value, 10) / 100, max = parseInt(body.querySelector('#bc-max').value, 10) || 0;
      msg.textContent = 'Compressing…'; results = [];
      var chain = Promise.resolve(), failed = 0;
      files.forEach(function(f, i){ chain = chain.then(function(){ return one(f, fmt, q, max).then(function(r){ results[i] = r; }).catch(function(){ failed++; }); }).then(function(){ draw(); }); });
      chain.then(function(){
        var before = 0, after = 0; results.forEach(function(r, i){ if(r){ before += files[i].size; after += r.blob.size; } });
        msg.textContent = before ? 'Saved ' + fmtBytes(Math.max(0, before - after)) + ' in total (' + fmtBytes(before) + ' → ' + fmtBytes(after) + ').' + (failed ? ' ' + failed + ' file(s) could not be read.' : '') : 'None of those files could be read as images.';
      });
    });
  });
}
PLAYABLES['bulk-image-compressor'] = mountBulkCompressor;


/* ==================================================================
   tools / json-csv
   ================================================================== */
function mountJsonCsv(container){
  mountEmbed(container, 'TOOL / JSON ⇄ CSV', function(body){
    body.innerHTML =
      '<div class="tool-row"><span class="seg" id="jc-seg"><button type="button" data-m="j2c" class="on">JSON → CSV</button><button type="button" data-m="c2j">CSV → JSON</button></span>'+
        '<select id="jc-mode" style="display:none"><option value="j2c">j2c</option><option value="c2j">c2j</option></select>'+
        '<select id="jc-delim" class="cat-sort-select" style="width:auto"><option value=",">Comma</option><option value=";">Semicolon</option><option value="&#9;">Tab</option></select></div>'+
      '<div class="tool-grid two"><div class="field"><label for="jc-in">Input</label><textarea id="jc-in" spellcheck="false" placeholder=\'[{"name":"Ada","age":36}]\'></textarea></div>'+
        '<div class="field"><label for="jc-out">Output</label><textarea id="jc-out" readonly spellcheck="false"></textarea></div></div>'+
      '<div class="err-text" id="jc-err" role="alert"></div>'+
      '<div class="tool-row"><button class="game-btn secondary" id="jc-copy" disabled>Copy output</button><button class="game-btn secondary" id="jc-dl" disabled>Download</button></div>';
    var $ = function(s){ return body.querySelector(s); };

    function parseCsv(text, d){
      text = text.replace(/^\uFEFF/, '');
      var rows = [], row = [], cur = '', q = false;
      for(var i = 0; i < text.length; i++){
        var c = text[i];
        if(q){
          if(c === '"'){ if(text[i+1] === '"'){ cur += '"'; i++; } else q = false; } else cur += c;
        } else if(c === '"'){ q = true; }
        else if(c === d){ row.push(cur); cur = ''; }
        else if(c === '\n' || c === '\r'){ if(c === '\r' && text[i+1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
        else cur += c;
      }
      if(q) throw new Error('CSV contains an unclosed quoted field. Check the quotation marks.');
      if(cur !== '' || row.length){ row.push(cur); rows.push(row); }
      return rows.filter(function(r){ return !(r.length === 1 && r[0] === ''); });
    }
    function cell(v, d){
      if(v === null || v === undefined) return '';
      var s = typeof v === 'object' ? JSON.stringify(v) : String(v);
      return (s.indexOf(d) > -1 || /["\n\r]/.test(s)) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    function convert(){
      var err = $('#jc-err'), d = $('#jc-delim').value, src = $('#jc-in').value;
      err.textContent = '';
      if(!src.trim()){ $('#jc-out').value = ''; $('#jc-copy').disabled=true; $('#jc-dl').disabled=true; return; }
      try {
        if($('#jc-mode').value === 'j2c'){
          var data = JSON.parse(src);
          if(!Array.isArray(data)) data = [data];
          var keys = [];
          data.forEach(function(o){ if(o && typeof o === 'object') Object.keys(o).forEach(function(k){ if(keys.indexOf(k) < 0) keys.push(k); }); });
          if(!keys.length) throw new Error('Expected an array of objects.');
          $('#jc-out').value = [keys.map(function(k){ return cell(k, d); }).join(d)].concat(data.map(function(o){
            return keys.map(function(k){ return cell(o ? o[k] : '', d); }).join(d);
          })).join('\n');
        } else {
          var rows = parseCsv(src, d);
          if(rows.length < 1) throw new Error('No rows found.');
          var head = rows[0];
          $('#jc-out').value = JSON.stringify(rows.slice(1).map(function(r){
            var o = {}; head.forEach(function(h, i){
              var v = r[i] === undefined ? '' : r[i];
              o[h] = v !== '' && !isNaN(Number(v)) && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
            }); return o;
          }), null, 2);
        }
        $('#jc-copy').disabled=!$('#jc-out').value; $('#jc-dl').disabled=!$('#jc-out').value;
      } catch(e){ err.textContent = e.message; $('#jc-out').value = ''; $('#jc-copy').disabled=true; $('#jc-dl').disabled=true; }
    }
    $('#jc-seg').addEventListener('click', function(e){
      var b = e.target.closest('[data-m]'); if(!b) return;
      $('#jc-mode').value = b.getAttribute('data-m'); $('#jc-mode').dispatchEvent(new Event('change', {bubbles:true}));
    });
    function sync(){ Array.prototype.forEach.call(body.querySelectorAll('#jc-seg button'), function(b){ b.classList.toggle('on', b.getAttribute('data-m') === $('#jc-mode').value); }); }
    body.addEventListener('input', convert);
    body.addEventListener('change', function(){ sync(); convert(); });
    $('#jc-copy').addEventListener('click', function(){ if($('#jc-out').value) copyText($('#jc-out').value, 'Output'); });
    $('#jc-dl').addEventListener('click', function(){
      if(!$('#jc-out').value) return;
      var j = $('#jc-mode').value === 'c2j';
      downloadText(j ? 'data.json' : 'data.csv', $('#jc-out').value, j ? 'application/json' : 'text/csv');
    });
    sync(); convert();
  });
}
PLAYABLES['json-csv'] = mountJsonCsv;

/* ==================================================================
   tools / json-explorer
   ================================================================== */
/* ---------------- JSON Explorer (tree view) ---------------- */
function mountJsonExplorer(container){
  mountEmbed(container, 'TOOL / JSON EXPLORER', function(body){
    body.innerHTML =
      '<div class="tl-split"><div class="tl-main"><textarea class="tool-textarea" id="jx-in">{"name":"Velocity Systems","tools":["Snake","Wordle","Tetris"],"stats":{"games":10,"tools":22}}</textarea>'+
      '<div class="tool-row tl-btns" style="justify-content:flex-start"><button class="game-btn" id="jx-parse">'+icon('play',{size:14})+' Parse</button></div></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('code',{size:14})+' Tree</h3><div class="tool-output jx-tree" id="jx-tree" style="font-family:monospace;margin-top:0"></div></div></div>';
    function node(val, key, indent){
      var pad = '<span style="display:inline-block;width:'+(indent*16)+'px"></span>';
      if(val===null) return '<div>'+pad+'<b>'+key+'</b>: <span style="color:var(--muted)">null</span></div>';
      if(typeof val !== 'object') return '<div>'+pad+'<b>'+key+'</b>: <span style="color:#36c979">'+JSON.stringify(val)+'</span></div>';
      var isArr = Array.isArray(val);
      var entries = Object.entries(val);
      var header = '<div>'+pad+(key?'<b>'+key+'</b>: ':'')+(isArr?'[':'{')+entries.length+' items'+(isArr?']':'}')+'</div>';
      var children = entries.map(function(e){ return node(e[1], isArr?'['+e[0]+']':e[0], indent+1); }).join('');
      return header + children;
    }
    body.querySelector('#jx-parse').addEventListener('click', function(){
      try {
        var val = JSON.parse(body.querySelector('#jx-in').value);
        body.querySelector('#jx-tree').innerHTML = node(val, '', 0);
      } catch(e){
        body.querySelector('#jx-tree').innerHTML = '<span style="color:#ff535e">Invalid JSON — '+esc(e.message)+'</span>';
      }
    });
    body.querySelector('#jx-parse').click();
  });
}
PLAYABLES['json-explorer'] = mountJsonExplorer;

/* ==================================================================
   tools / json-formatter
   ================================================================== */
/* JSON Formatter (tool) */
function mountJsonFormatter(container){
  mountEmbed(container, 'TOOL / JSON FORMATTER', function(body){
    body.innerHTML =
      '<div class="tl-split"><div class="tl-main"><textarea class="tool-textarea" id="json-in" spellcheck="false" placeholder=\'Paste JSON here, e.g. {"a":1,"b":[1,2,3]}\'></textarea></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('code',{size:14})+' Actions</h3><div class="tool-row tl-btns" style="margin-top:0"><button class="game-btn" id="json-format">Format</button><button class="game-btn secondary" id="json-minify">Minify</button></div>'+
      '<div class="tool-msg" id="json-msg"></div>'+
      '<div class="tool-output" id="json-out" style="display:none"></div></div></div>';
    var input = body.querySelector('#json-in');
    var msg = body.querySelector('#json-msg');
    var out = body.querySelector('#json-out');
    function parseOrFail(){
      try {
        var val = JSON.parse(input.value);
        msg.className = 'tool-msg ok'; msg.textContent = 'Valid JSON';
        return val;
      } catch(e){
        msg.className = 'tool-msg err'; msg.textContent = 'Invalid JSON — ' + e.message;
        out.style.display = 'none';
        return undefined;
      }
    }
    body.querySelector('#json-format').addEventListener('click', function(){
      var val = parseOrFail();
      if(val === undefined) return;
      var pretty = JSON.stringify(val, null, 2);
      out.style.display = 'block'; out.textContent = pretty;
      input.value = pretty;
    });
    body.querySelector('#json-minify').addEventListener('click', function(){
      var val = parseOrFail();
      if(val === undefined) return;
      var min = JSON.stringify(val);
      out.style.display = 'block'; out.textContent = min;
      input.value = min;
    });
  });
}
PLAYABLES['json-formatter'] = mountJsonFormatter;

/* ==================================================================
   tools / line-tools
   ================================================================== */
function mountLineTools(container){
  mountEmbed(container, 'TOOL / LINE TOOLS', function(body){
    var ACTIONS = {
      'Sort A–Z':    function(a){ return a.slice().sort(function(x, y){ return x.localeCompare(y, undefined, {numeric:true, sensitivity:'base'}); }); },
      'Sort Z–A':    function(a){ return a.slice().sort(function(x, y){ return y.localeCompare(x, undefined, {numeric:true, sensitivity:'base'}); }); },
      'By length':   function(a){ return a.slice().sort(function(x, y){ return x.length - y.length; }); },
      'Reverse':     function(a){ return a.slice().reverse(); },
      'Shuffle':     function(a){ a = a.slice(); for(var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; },
      'Just clean':  function(a){ return a; },
    };
    body.innerHTML =
      '<div class="tool-row"><label><input type="checkbox" id="lt-trim" checked> Trim each line</label><label><input type="checkbox" id="lt-blank" checked> Remove blank lines</label>'+
        '<label><input type="checkbox" id="lt-dupe"> Remove duplicates</label><label><input type="checkbox" id="lt-case"> Ignore case when comparing</label></div>'+
      '<div class="tool-grid two"><div class="field"><label for="lt-in">Input (one item per line)</label><textarea id="lt-in" spellcheck="false"></textarea></div>'+
      '<div class="field"><label for="lt-out">Output</label><textarea id="lt-out" readonly spellcheck="false"></textarea></div></div>'+
      '<div class="tool-row">'+Object.keys(ACTIONS).map(function(k){ return '<button type="button" class="game-btn secondary" data-a="'+k+'">'+k+'</button>'; }).join('')+
        '<button class="game-btn" id="lt-copy">Copy output</button></div><p class="hint" id="lt-stat"></p>';
    var $ = function(s){ return body.querySelector(s); };
    body.addEventListener('click', function(e){
      var b = e.target.closest('[data-a]'); if(!b) return;
      var lines = $('#lt-in').value.split(/\r?\n/), before = lines.length;
      if($('#lt-trim').checked) lines = lines.map(function(l){ return l.trim(); });
      if($('#lt-blank').checked) lines = lines.filter(function(l){ return l !== ''; });
      if($('#lt-dupe').checked){
        var seen = {}, ic = $('#lt-case').checked;
        lines = lines.filter(function(l){ var k = ic ? l.toLowerCase() : l; if(seen[k]) return false; seen[k] = 1; return true; });
      }
      lines = ACTIONS[b.getAttribute('data-a')](lines);
      $('#lt-out').value = lines.join('\n');
      $('#lt-stat').textContent = before + ' lines in → ' + lines.length + ' lines out';
    });
    $('#lt-copy').addEventListener('click', function(){ if($('#lt-out').value) copyText($('#lt-out').value, 'Output'); });
  });
}
PLAYABLES['line-tools'] = mountLineTools;

/* ==================================================================
   tools / lorem-ipsum
   ================================================================== */
function mountLorem(container){
  mountEmbed(container, 'TOOL / LOREM IPSUM', function(body){
    var W = ('lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum').split(' ');
    body.innerHTML =
      '<div class="tool-row"><div class="field" style="width:130px"><label for="li-type">Generate</label><select id="li-type"><option value="p">Paragraphs</option><option value="s">Sentences</option><option value="w">Words</option></select></div>'+
        '<div class="field" style="width:110px"><label for="li-n">Amount</label><input id="li-n" type="number" min="1" max="200" value="3"></div>'+
        '<label><input type="checkbox" id="li-classic" checked> Start with “Lorem ipsum…”</label><button class="game-btn" id="li-go">Generate</button><button class="game-btn secondary" id="li-copy">Copy</button></div>'+
      '<textarea class="tool-textarea" id="li-out" readonly style="min-height:240px" aria-label="Generated text"></textarea>';
    var $ = function(s){ return body.querySelector(s); };
    function rw(){ return W[Math.floor(Math.random() * W.length)]; }
    function sentence(){
      var n = 6 + Math.floor(Math.random() * 10), a = [];
      for(var i = 0; i < n; i++) a.push(rw());
      var s = a.join(' ');
      if(n > 9){ var at = 3 + Math.floor(Math.random() * (n - 6)); a[at] += ','; s = a.join(' '); }
      return s[0].toUpperCase() + s.slice(1) + '.';
    }
    function para(){ var n = 3 + Math.floor(Math.random() * 4), a = []; for(var i = 0; i < n; i++) a.push(sentence()); return a.join(' '); }
    function gen(){
      var n = Math.max(1, Math.min(200, parseInt($('#li-n').value, 10) || 1)), t = $('#li-type').value, out;
      if(t === 'w'){ var a = []; for(var i = 0; i < n; i++) a.push(rw()); out = a.join(' '); }
      else { var parts = []; for(var j = 0; j < n; j++) parts.push(t === 's' ? sentence() : para()); out = parts.join(t === 's' ? ' ' : '\n\n'); }
      if($('#li-classic').checked){
        var start = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit';
        out = t === 'w' ? start.toLowerCase().replace(',', '').split(' ').slice(0, n).concat(out.split(' ').slice(Math.min(n, 8))).slice(0, n).join(' ')
                        : start + '. ' + out.replace(/^[^.]*\.\s*/, '');
        if(t !== 'w' && !/[.!?]$/.test(out)) out += '.';
      }
      $('#li-out').value = out;
    }
    $('#li-go').addEventListener('click', gen);
    $('#li-copy').addEventListener('click', function(){ copyText($('#li-out').value, 'Text'); });
    gen();
  });
}
PLAYABLES['lorem-ipsum'] = mountLorem;

/* ==================================================================
   tools / markdown-preview
   ================================================================== */
// Small Markdown renderer. All text is HTML-escaped first, so raw HTML in the input is shown as text, never run.

function mountMarkdownPreview(container){
  mountEmbed(container, 'TOOL / MARKDOWN PREVIEW', function(body){
    var SAMPLE = '# Heading\n\nSome **bold**, some *italic*, and `inline code`.\n\n- A list item\n- Another one\n\n> A quote\n\n```\ncode block\n```\n\n[A link](https://example.com)';
    body.innerHTML =
      '<div class="md-split"><div class="field"><label for="md-in">Markdown</label><textarea id="md-in" spellcheck="false" style="min-height:300px">'+esc(SAMPLE)+'</textarea></div>'+
      '<div class="field"><span class="field-label">Preview</span><div class="md-out" id="md-out"></div></div></div>'+
      '<div class="tool-row" style="margin-top:12px"><button class="game-btn secondary" id="md-copy">Copy rendered HTML</button><button class="game-btn secondary" id="md-clear">Clear</button></div>';
    var $ = function(s){ return body.querySelector(s); };

    function inline(t){
      t = esc(t);
      var codes = [];
      t = t.replace(/`([^`]+)`/g, function(m, c){ codes.push(c); return '\u0000' + (codes.length - 1) + '\u0000'; });
      t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function(m, label, url){
        return /^(https?:|mailto:|\/|#|\.)/i.test(url.replace(/&amp;/g, '&')) ? '<a href="'+url+'" target="_blank" rel="noreferrer noopener">'+label+'</a>' : m;
      });
      t = t.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, function(m, a, b){ return '<strong>'+(a || b)+'</strong>'; });
      t = t.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>').replace(/(^|[^\w_])_([^_\s][^_]*)_(?!\w)/g, '$1<em>$2</em>');
      t = t.replace(/~~([^~]+)~~/g, '<del>$1</del>');
      return t.replace(/\u0000(\d+)\u0000/g, function(m, i){ return '<code>'+codes[+i]+'</code>'; });
    }
    function render(md){
      var L = md.replace(/\r\n?/g, '\n').split('\n'), out = '', i = 0;
      while(i < L.length){
        var l = L[i], m;
        if(/^```/.test(l)){
          var code = []; i++;
          while(i < L.length && !/^```/.test(L[i])){ code.push(L[i]); i++; }
          i++; out += '<pre><code>'+esc(code.join('\n'))+'</code></pre>'; continue;
        }
        if(!l.trim()){ i++; continue; }
        if((m = /^(#{1,6})\s+(.*)$/.exec(l))){ out += '<h'+m[1].length+'>'+inline(m[2])+'</h'+m[1].length+'>'; i++; continue; }
        if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){ out += '<hr>'; i++; continue; }
        if(/^>\s?/.test(l)){
          var q = []; while(i < L.length && /^>\s?/.test(L[i])){ q.push(L[i].replace(/^>\s?/, '')); i++; }
          out += '<blockquote>'+inline(q.join(' '))+'</blockquote>'; continue;
        }
        if(/^\s*[-*+]\s+/.test(l)){
          var ul = []; while(i < L.length && /^\s*[-*+]\s+/.test(L[i])){ ul.push('<li>'+inline(L[i].replace(/^\s*[-*+]\s+/, ''))+'</li>'); i++; }
          out += '<ul>'+ul.join('')+'</ul>'; continue;
        }
        if(/^\s*\d+[.)]\s+/.test(l)){
          var ol = []; while(i < L.length && /^\s*\d+[.)]\s+/.test(L[i])){ ol.push('<li>'+inline(L[i].replace(/^\s*\d+[.)]\s+/, ''))+'</li>'); i++; }
          out += '<ol>'+ol.join('')+'</ol>'; continue;
        }
        var p = [];
        while(i < L.length && L[i].trim() && !/^(```|#{1,6}\s|>|\s*[-*+]\s|\s*\d+[.)]\s)/.test(L[i])){ p.push(L[i]); i++; }
        out += '<p>'+inline(p.join('\n')).replace(/\n/g, '<br>')+'</p>';
      }
      return out;
    }
    function update(){ $('#md-out').innerHTML = render($('#md-in').value); }
    $('#md-in').addEventListener('input', update);
    $('#md-copy').addEventListener('click', function(){ copyText($('#md-out').innerHTML, 'HTML'); });
    $('#md-clear').addEventListener('click', function(){ $('#md-in').value = ''; $('#md-in').dispatchEvent(new Event('input', {bubbles:true})); });
    update();
  });
}
PLAYABLES['markdown-preview'] = mountMarkdownPreview;

/* ==================================================================
   tools / notepad
   ================================================================== */
/* ---------------- Notepad ---------------- */
function mountNotepad(container){
  mountEmbed(container, 'TOOL / NOTEPAD', function(body){
    body.innerHTML =
      '<div style="display:grid;grid-template-columns:180px 1fr;gap:12px">'+
        '<div><div class="tool-row"><button class="game-btn secondary" id="np-new" style="width:100%">+ New note</button></div><div id="np-list" style="font:11px monospace"></div></div>'+
        '<div><input class="tool-textarea" id="np-title" style="min-height:auto;padding:8px;margin-bottom:8px" placeholder="Title">'+
        '<textarea class="tool-textarea" id="np-body" placeholder="Start writing..."></textarea></div>'+
      '</div>';
    var notes = {};
    try { notes = JSON.parse(localStorage.getItem('vs-notes')||'{}'); } catch(e){ notes = {}; }
    var currentId = null;
    function save(){ localStorage.setItem('vs-notes', JSON.stringify(notes)); }
    function genId(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
    function renderList(){
      var items = Object.entries(notes).sort(function(a,b){ return b[1].modified-a[1].modified; });
      body.querySelector('#np-list').innerHTML = items.map(function(entry){
        var id=entry[0], n=entry[1];
        return '<div class="game-btn'+(id===currentId?'':' secondary')+'" style="margin-bottom:4px;cursor:pointer;text-align:left" data-note="'+id+'">'+esc(n.title||'Untitled')+'</div>';
      }).join('') || '<div class="tool-msg">No notes yet</div>';
      Array.prototype.slice.call(body.querySelectorAll('[data-note]')).forEach(function(b){ b.addEventListener('click', function(){ open(b.getAttribute('data-note')); }); });
    }
    function open(id){
      currentId = id;
      var n = notes[id];
      body.querySelector('#np-title').value = n.title;
      body.querySelector('#np-body').value = n.body;
      renderList();
    }
    function newNote(){
      var id = genId();
      notes[id] = {title:'Untitled', body:'', modified:Date.now()};
      save(); renderList(); open(id);
    }
    function saveCurrent(){
      if(!currentId) return;
      notes[currentId].title = body.querySelector('#np-title').value || 'Untitled';
      notes[currentId].body = body.querySelector('#np-body').value;
      notes[currentId].modified = Date.now();
      save(); renderList();
    }
    body.querySelector('#np-new').addEventListener('click', newNote);
    body.querySelector('#np-title').addEventListener('input', saveCurrent);
    body.querySelector('#np-body').addEventListener('input', saveCurrent);
    renderList();
    var firstId = Object.keys(notes)[0];
    if(firstId) open(firstId); else newNote();
  }, {persist:false});
}
PLAYABLES['notepad'] = mountNotepad;

/* ==================================================================
   tools / palette-generator
   ================================================================== */
/* ---------------- Palette Generator ---------------- */
function mountPaletteGenerator(container){
  mountEmbed(container, 'TOOL / COLOR PALETTE', function(body){
    body.innerHTML =
      '<div class="tl-split pal-split"><div class="tl-main"><div id="pal-swatches" class="pal-swatches"></div></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('palette',{size:14})+' Palette</h3><div class="tool-row tl-btns"><button class="game-btn" id="pal-gen">'+icon('refresh',{size:14})+' Generate</button></div>'+
      '<div class="tool-output" id="pal-out"></div></div></div>';
    var colors = [];
    function rand(min,max){ return min+Math.random()*(max-min); }
    function hslToHex(h,s,l){
      h/=360; s/=100; l/=100;
      function hue2rgb(p,q,t){ if(t<0)t+=1; if(t>1)t-=1; if(t<1/6)return p+(q-p)*6*t; if(t<1/2)return q; if(t<2/3)return p+(q-p)*(2/3-t)*6; return p; }
      var r,g,b;
      if(s===0){ r=g=b=l; } else { var q=l<0.5?l*(1+s):l+s-l*s, p=2*l-q; r=hue2rgb(p,q,h+1/3); g=hue2rgb(p,q,h); b=hue2rgb(p,q,h-1/3); }
      return '#'+[r,g,b].map(function(x){ return Math.round(x*255).toString(16).padStart(2,'0'); }).join('');
    }
    function generate(){
      colors = [];
      for(var i=0;i<5;i++) colors.push(hslToHex(rand(0,360), rand(40,80), rand(30,65)));
      body.querySelector('#pal-swatches').innerHTML = colors.map(function(c){ return '<div class="pal-sw" style="background:'+c+'" data-c="'+c+'" title="'+c+'"></div>'; }).join('');
      Array.prototype.slice.call(body.querySelectorAll('[data-c]')).forEach(function(el){ el.addEventListener('click', function(){ navigator.clipboard.writeText(el.getAttribute('data-c')); }); });
      body.querySelector('#pal-out').textContent = colors.join('  ');
    }
    body.querySelector('#pal-gen').addEventListener('click', generate);
    generate();
  });
}
PLAYABLES['palette-generator'] = mountPaletteGenerator;

/* ==================================================================
   tools / password-generator
   ================================================================== */
/* ---------------- Password Generator ---------------- */
function mountPasswordGenerator(container){
  mountEmbed(container, 'TOOL / PASSWORD GENERATOR', function(body){
    body.innerHTML =
      '<div class="tl-split"><div class="tl-main"><div class="tool-output pw-out" id="pw-out" style="cursor:pointer">Click Generate</div>'+
      '<div class="tool-row tl-btns"><button class="game-btn" id="pw-gen">Generate</button><button class="game-btn secondary" id="pw-copy">Copy</button></div>'+
      '<div class="tool-msg" id="pw-strength"></div></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('settings',{size:14})+' Options</h3>'+
      '<div class="field"><label for="pw-len">Length: <span id="pw-len-val">20</span></label><input type="range" id="pw-len" min="6" max="64" value="20"></div>'+
      '<div class="opt-grid">'+
        '<label class="opt"><input type="checkbox" id="pw-upper" checked> Uppercase</label>'+
        '<label class="opt"><input type="checkbox" id="pw-lower" checked> Lowercase</label>'+
        '<label class="opt"><input type="checkbox" id="pw-num" checked> Numbers</label>'+
        '<label class="opt"><input type="checkbox" id="pw-sym" checked> Symbols</label>'+
      '</div></div></div>';
    var UPPER='ABCDEFGHIJKLMNOPQRSTUVWXYZ', LOWER='abcdefghijklmnopqrstuvwxyz', NUMS='0123456789', SYMS='!@#$%^&*()-_=+[]{}|;:,.<>?';
    function generate(){
      var len = parseInt(body.querySelector('#pw-len').value,10);
      var pool = '';
      if(body.querySelector('#pw-upper').checked) pool += UPPER;
      if(body.querySelector('#pw-lower').checked) pool += LOWER;
      if(body.querySelector('#pw-num').checked) pool += NUMS;
      if(body.querySelector('#pw-sym').checked) pool += SYMS;
      if(!pool) pool = LOWER + NUMS;
      var pw = '';
      for(var i=0;i<len;i++) pw += pool[Math.floor(Math.random()*pool.length)];
      body.querySelector('#pw-out').textContent = pw;
      var score = 0;
      if(pw.length>=12) score++; if(pw.length>=16) score++; if(pw.length>=20) score++;
      if(/[A-Z]/.test(pw)) score++; if(/[a-z]/.test(pw)) score++; if(/[0-9]/.test(pw)) score++; if(/[^A-Za-z0-9]/.test(pw)) score++;
      var labels = ['Very weak','Weak','Fair','Strong','Very strong'];
      var idx = Math.min(4, Math.floor(score/7*5));
      body.querySelector('#pw-strength').textContent = labels[idx]+' — ~'+Math.round(pw.length*Math.log2(Math.max(pool.length,2)))+' bits entropy';
    }
    body.querySelector('#pw-len').addEventListener('input', function(){ body.querySelector('#pw-len-val').textContent=this.value; generate(); });
    ['pw-upper','pw-lower','pw-num','pw-sym'].forEach(function(id){ body.querySelector('#'+id).addEventListener('change', generate); });
    body.querySelector('#pw-gen').addEventListener('click', generate);
    body.querySelector('#pw-copy').addEventListener('click', function(){ navigator.clipboard.writeText(body.querySelector('#pw-out').textContent); });
    body.querySelector('#pw-out').addEventListener('click', function(){ navigator.clipboard.writeText(this.textContent); });
    generate();
  });
}
PLAYABLES['password-generator'] = mountPasswordGenerator;

/* ==================================================================
   tools / percentage-calculator
   ================================================================== */
function mountPercentCalc(container){
  mountEmbed(container, 'TOOL / PERCENTAGE CALCULATOR', function(body){
    var CARDS = [
      {id:'p1', title:'What is X% of Y?', a:'Percent (X)', b:'Of (Y)',
       run:function(a,b){ var r = a / 100 * b; return {main:fmtN(r), text:a+'% of '+b+' = '+fmtN(r)}; }},
      {id:'p2', title:'X is what % of Y?', a:'Value (X)', b:'Total (Y)',
       run:function(a,b){ if(b === 0) return null; var r = a / b * 100; return {main:fmtN(r)+'%', text:a+' is '+fmtN(r)+'% of '+b}; }},
      {id:'p3', title:'% change from X to Y', a:'From (X)', b:'To (Y)',
       run:function(a,b){ if(a === 0) return null; var r = (b - a) / Math.abs(a) * 100; return {main:(r > 0 ? '+' : '')+fmtN(r)+'%', text:a+' → '+b+' is '+(r > 0 ? '+' : '')+fmtN(r)+'%'}; }},
      {id:'p4', title:'Increase Y by X%', a:'Percent (X)', b:'Amount (Y)',
       run:function(a,b){ var r = b * (1 + a / 100); return {main:fmtN(r), text:b+' + '+a+'% = '+fmtN(r)}; }},
      {id:'p5', title:'Decrease Y by X%', a:'Percent (X)', b:'Amount (Y)',
       run:function(a,b){ var r = b * (1 - a / 100); return {main:fmtN(r), text:b+' − '+a+'% = '+fmtN(r)}; }},
      {id:'p6', title:'Y is X% of what?', a:'Percent (X)', b:'Value (Y)',
       run:function(a,b){ if(a === 0) return null; var r = b / (a / 100); return {main:fmtN(r), text:b+' is '+a+'% of '+fmtN(r)}; }},
    ];
    function fmtN(n){ return String(Math.round(n * 1e8) / 1e8); }
    body.innerHTML = '<div class="tool-grid">'+CARDS.map(function(c){
      return '<div class="result-card" style="margin:0"><div class="field-label" style="margin-bottom:10px">'+c.title+'</div>'+
        '<div class="tool-grid two" style="margin-bottom:10px"><div class="field"><label for="'+c.id+'a">'+c.a+'</label><input id="'+c.id+'a" inputmode="decimal" autocomplete="off"></div>'+
        '<div class="field"><label for="'+c.id+'b">'+c.b+'</label><input id="'+c.id+'b" inputmode="decimal" autocomplete="off"></div></div>'+
        '<div class="result-big" id="'+c.id+'r" style="font-size:26px">—</div></div>';
    }).join('')+'</div>';

    var hist = toolHistory('percentage-calculator', {same:function(a,b){ return a.text === b.text; }});
    function calc(c, save){
      var a = parseFloat(body.querySelector('#'+c.id+'a').value), b = parseFloat(body.querySelector('#'+c.id+'b').value);
      var out = body.querySelector('#'+c.id+'r');
      if(isNaN(a) || isNaN(b)){ out.textContent = '—'; return; }
      var r = c.run(a, b);
      if(!r){ out.textContent = 'n/a'; return; }
      out.textContent = r.main;
      if(save) hist.add({text:r.text, main:r.main});
    }
    CARDS.forEach(function(c){
      ['a','b'].forEach(function(k){
        var el = body.querySelector('#'+c.id+k);
        el.addEventListener('input', function(){ calc(c, false); });
        el.addEventListener('change', function(){ calc(c, true); });
      });
      calc(c, false);
    });
    hist.mount(body, {title:'History', format:function(e){ return {main:e.text}; }});
  });
}
PLAYABLES['percentage-calculator'] = mountPercentCalc;

/* ==================================================================
   tools / pomodoro
   ================================================================== */
/* ---------------- Pomodoro ---------------- */
function mountPomodoro(container){
  mountEmbed(container, 'TOOL / POMODORO', function(body){
    body.innerHTML =
      '<div class="tl-split"><div class="tl-main"><div class="tool-output big-readout" id="pom-display">25:00</div>'+
      '<div class="tool-msg tl-phase" id="pom-phase">Focus</div>'+
      '<div class="tool-row tl-btns" style="justify-content:center"><button class="game-btn" id="pom-toggle">Start</button><button class="game-btn secondary" id="pom-reset">Reset</button></div></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('settings',{size:14})+' Session lengths</h3><div class="tool-grid">'+
      '<div class="field"><label for="pom-focus">Focus (minutes)</label><input type="number" id="pom-focus" value="25" min="1" max="90"></div>'+
      '<div class="field"><label for="pom-break">Break (minutes)</label><input type="number" id="pom-break" value="5" min="1" max="30"></div></div></div></div>';
    var seconds=25*60, timer=null, running=false, phase='focus';
    function update(){
      var m=Math.floor(seconds/60), s=seconds%60;
      body.querySelector('#pom-display').textContent = m+':'+String(s).padStart(2,'0');
    }
    function lengthFor(ph){
      var el = body.querySelector(ph==='focus' ? '#pom-focus' : '#pom-break'), v = parseInt(el.value,10);
      return v>0 ? Math.min(v, ph==='focus' ? 90 : 30) : (ph==='focus' ? 25 : 5);
    }
    /* Changing a length while the timer is idle (or paused at the start of that phase) updates the clock straight away. */
    ['#pom-focus','#pom-break'].forEach(function(sel){
      body.querySelector(sel).addEventListener('input', function(){
        if(!running && (sel==='#pom-focus') === (phase==='focus')){ seconds = lengthFor(phase)*60; update(); }
      });
    });
    function tick(){
      seconds--;
      if(seconds<=0){
        phase = phase==='focus' ? 'break' : 'focus';
        seconds = lengthFor(phase)*60;
        body.querySelector('#pom-phase').textContent = phase==='focus' ? 'Focus' : 'Break';
      }
      update();
    }
    body.querySelector('#pom-toggle').addEventListener('click', function(){
      if(running){ running=false; clearInterval(timer); this.textContent='Resume'; }
      else { running=true; this.textContent='Pause'; timer=setInterval(tick,1000); }
    });
    body.querySelector('#pom-reset').addEventListener('click', function(){
      running=false; clearInterval(timer); phase='focus';
      seconds = lengthFor('focus')*60;
      body.querySelector('#pom-phase').textContent='Focus';
      body.querySelector('#pom-toggle').textContent='Start';
      update();
    });
    update();
  });
}
PLAYABLES['pomodoro'] = mountPomodoro;

/* ==================================================================
   tools / qr-generator
   ================================================================== */
/* ---------------- QR Code Generator ----------------
   QR encoding: "qrcode-generator" by Kazuhiko Arase (MIT licence), minified below.
   Everything else (styles, shapes, logo, SVG/PNG export) is this site's own code.
   "QR Code" is a registered trademark of DENSO WAVE INCORPORATED. */
var QR = (function(){ var module = {exports: {}}, exports = module.exports, define;
var qrcode=function(){var t=function(t,r){var e=t,n=g[r],o=null,i=0,a=null,u=[],f={},c=function(t,r){o=function(t){for(var r=new Array(t),e=0;e<t;e+=1){r[e]=new Array(t);for(var n=0;n<t;n+=1)r[e][n]=null}return r}(i=4*e+17),l(0,0),l(i-7,0),l(0,i-7),s(),h(),d(t,r),e>=7&&v(t),null==a&&(a=p(e,n,u)),w(a,r)},l=function(t,r){for(var e=-1;e<=7;e+=1)if(!(t+e<=-1||i<=t+e))for(var n=-1;n<=7;n+=1)r+n<=-1||i<=r+n||(o[t+e][r+n]=0<=e&&e<=6&&(0==n||6==n)||0<=n&&n<=6&&(0==e||6==e)||2<=e&&e<=4&&2<=n&&n<=4)},h=function(){for(var t=8;t<i-8;t+=1)null==o[t][6]&&(o[t][6]=t%2==0);for(var r=8;r<i-8;r+=1)null==o[6][r]&&(o[6][r]=r%2==0)},s=function(){for(var t=B.getPatternPosition(e),r=0;r<t.length;r+=1)for(var n=0;n<t.length;n+=1){var i=t[r],a=t[n];if(null==o[i][a])for(var u=-2;u<=2;u+=1)for(var f=-2;f<=2;f+=1)o[i+u][a+f]=-2==u||2==u||-2==f||2==f||0==u&&0==f}},v=function(t){for(var r=B.getBCHTypeNumber(e),n=0;n<18;n+=1){var a=!t&&1==(r>>n&1);o[Math.floor(n/3)][n%3+i-8-3]=a}for(n=0;n<18;n+=1){a=!t&&1==(r>>n&1);o[n%3+i-8-3][Math.floor(n/3)]=a}},d=function(t,r){for(var e=n<<3|r,a=B.getBCHTypeInfo(e),u=0;u<15;u+=1){var f=!t&&1==(a>>u&1);u<6?o[u][8]=f:u<8?o[u+1][8]=f:o[i-15+u][8]=f}for(u=0;u<15;u+=1){f=!t&&1==(a>>u&1);u<8?o[8][i-u-1]=f:u<9?o[8][15-u-1+1]=f:o[8][15-u-1]=f}o[i-8][8]=!t},w=function(t,r){for(var e=-1,n=i-1,a=7,u=0,f=B.getMaskFunction(r),c=i-1;c>0;c-=2)for(6==c&&(c-=1);;){for(var g=0;g<2;g+=1)if(null==o[n][c-g]){var l=!1;u<t.length&&(l=1==(t[u]>>>a&1)),f(n,c-g)&&(l=!l),o[n][c-g]=l,-1==(a-=1)&&(u+=1,a=7)}if((n+=e)<0||i<=n){n-=e,e=-e;break}}},p=function(t,r,e){for(var n=A.getRSBlocks(t,r),o=b(),i=0;i<e.length;i+=1){var a=e[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var u=0;for(i=0;i<n.length;i+=1)u+=n[i].dataCount;if(o.getLengthInBits()>8*u)throw"code length overflow. ("+o.getLengthInBits()+">"+8*u+")";for(o.getLengthInBits()+4<=8*u&&o.put(0,4);o.getLengthInBits()%8!=0;)o.putBit(!1);for(;!(o.getLengthInBits()>=8*u||(o.put(236,8),o.getLengthInBits()>=8*u));)o.put(17,8);return function(t,r){for(var e=0,n=0,o=0,i=new Array(r.length),a=new Array(r.length),u=0;u<r.length;u+=1){var f=r[u].dataCount,c=r[u].totalCount-f;n=Math.max(n,f),o=Math.max(o,c),i[u]=new Array(f);for(var g=0;g<i[u].length;g+=1)i[u][g]=255&t.getBuffer()[g+e];e+=f;var l=B.getErrorCorrectPolynomial(c),h=k(i[u],l.getLength()-1).mod(l);for(a[u]=new Array(l.getLength()-1),g=0;g<a[u].length;g+=1){var s=g+h.getLength()-a[u].length;a[u][g]=s>=0?h.getAt(s):0}}var v=0;for(g=0;g<r.length;g+=1)v+=r[g].totalCount;var d=new Array(v),w=0;for(g=0;g<n;g+=1)for(u=0;u<r.length;u+=1)g<i[u].length&&(d[w]=i[u][g],w+=1);for(g=0;g<o;g+=1)for(u=0;u<r.length;u+=1)g<a[u].length&&(d[w]=a[u][g],w+=1);return d}(o,n)};f.addData=function(t,r){var e=null;switch(r=r||"Byte"){case"Numeric":e=M(t);break;case"Alphanumeric":e=x(t);break;case"Byte":e=m(t);break;case"Kanji":e=L(t);break;default:throw"mode:"+r}u.push(e),a=null},f.isDark=function(t,r){if(t<0||i<=t||r<0||i<=r)throw t+","+r;return o[t][r]},f.getModuleCount=function(){return i},f.make=function(){if(e<1){for(var t=1;t<40;t++){for(var r=A.getRSBlocks(t,n),o=b(),i=0;i<u.length;i++){var a=u[i];o.put(a.getMode(),4),o.put(a.getLength(),B.getLengthInBits(a.getMode(),t)),a.write(o)}var g=0;for(i=0;i<r.length;i++)g+=r[i].dataCount;if(o.getLengthInBits()<=8*g)break}e=t}c(!1,function(){for(var t=0,r=0,e=0;e<8;e+=1){c(!0,e);var n=B.getLostPoint(f);(0==e||t>n)&&(t=n,r=e)}return r}())},f.createTableTag=function(t,r){t=t||2;var e="";e+='<table style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: "+(r=void 0===r?4*t:r)+"px;",e+='">',e+="<tbody>";for(var n=0;n<f.getModuleCount();n+=1){e+="<tr>";for(var o=0;o<f.getModuleCount();o+=1)e+='<td style="',e+=" border-width: 0px; border-style: none;",e+=" border-collapse: collapse;",e+=" padding: 0px; margin: 0px;",e+=" width: "+t+"px;",e+=" height: "+t+"px;",e+=" background-color: ",e+=f.isDark(n,o)?"#000000":"#ffffff",e+=";",e+='"/>';e+="</tr>"}return e+="</tbody>",e+="</table>"},f.createSvgTag=function(t,r,e,n){var o={};"object"==typeof arguments[0]&&(t=(o=arguments[0]).cellSize,r=o.margin,e=o.alt,n=o.title),t=t||2,r=void 0===r?4*t:r,(e="string"==typeof e?{text:e}:e||{}).text=e.text||null,e.id=e.text?e.id||"qrcode-description":null,(n="string"==typeof n?{text:n}:n||{}).text=n.text||null,n.id=n.text?n.id||"qrcode-title":null;var i,a,u,c,g=f.getModuleCount()*t+2*r,l="";for(c="l"+t+",0 0,"+t+" -"+t+",0 0,-"+t+"z ",l+='<svg version="1.1" xmlns="http://www.w3.org/2000/svg"',l+=o.scalable?"":' width="'+g+'px" height="'+g+'px"',l+=' viewBox="0 0 '+g+" "+g+'" ',l+=' preserveAspectRatio="xMinYMin meet"',l+=n.text||e.text?' role="img" aria-labelledby="'+y([n.id,e.id].join(" ").trim())+'"':"",l+=">",l+=n.text?'<title id="'+y(n.id)+'">'+y(n.text)+"</title>":"",l+=e.text?'<description id="'+y(e.id)+'">'+y(e.text)+"</description>":"",l+='<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>',l+='<path d="',a=0;a<f.getModuleCount();a+=1)for(u=a*t+r,i=0;i<f.getModuleCount();i+=1)f.isDark(a,i)&&(l+="M"+(i*t+r)+","+u+c);return l+='" stroke="transparent" fill="black"/>',l+="</svg>"},f.createDataURL=function(t,r){t=t||2,r=void 0===r?4*t:r;var e=f.getModuleCount()*t+2*r,n=r,o=e-r;return I(e,e,function(r,e){if(n<=r&&r<o&&n<=e&&e<o){var i=Math.floor((r-n)/t),a=Math.floor((e-n)/t);return f.isDark(a,i)?0:1}return 1})},f.createImgTag=function(t,r,e){t=t||2,r=void 0===r?4*t:r;var n=f.getModuleCount()*t+2*r,o="";return o+="<img",o+=' src="',o+=f.createDataURL(t,r),o+='"',o+=' width="',o+=n,o+='"',o+=' height="',o+=n,o+='"',e&&(o+=' alt="',o+=y(e),o+='"'),o+="/>"};var y=function(t){for(var r="",e=0;e<t.length;e+=1){var n=t.charAt(e);switch(n){case"<":r+="&lt;";break;case">":r+="&gt;";break;case"&":r+="&amp;";break;case'"':r+="&quot;";break;default:r+=n}}return r};return f.createASCII=function(t,r){if((t=t||1)<2)return function(t){t=void 0===t?2:t;var r,e,n,o,i,a=1*f.getModuleCount()+2*t,u=t,c=a-t,g={"██":"█","█ ":"▀"," █":"▄","  ":" "},l={"██":"▀","█ ":"▀"," █":" ","  ":" "},h="";for(r=0;r<a;r+=2){for(n=Math.floor((r-u)/1),o=Math.floor((r+1-u)/1),e=0;e<a;e+=1)i="█",u<=e&&e<c&&u<=r&&r<c&&f.isDark(n,Math.floor((e-u)/1))&&(i=" "),u<=e&&e<c&&u<=r+1&&r+1<c&&f.isDark(o,Math.floor((e-u)/1))?i+=" ":i+="█",h+=t<1&&r+1>=c?l[i]:g[i];h+="\n"}return a%2&&t>0?h.substring(0,h.length-a-1)+Array(a+1).join("▀"):h.substring(0,h.length-1)}(r);t-=1,r=void 0===r?2*t:r;var e,n,o,i,a=f.getModuleCount()*t+2*r,u=r,c=a-r,g=Array(t+1).join("██"),l=Array(t+1).join("  "),h="",s="";for(e=0;e<a;e+=1){for(o=Math.floor((e-u)/t),s="",n=0;n<a;n+=1)i=1,u<=n&&n<c&&u<=e&&e<c&&f.isDark(o,Math.floor((n-u)/t))&&(i=0),s+=i?g:l;for(o=0;o<t;o+=1)h+=s+"\n"}return h.substring(0,h.length-1)},f.renderTo2dContext=function(t,r){r=r||2;for(var e=f.getModuleCount(),n=0;n<e;n++)for(var o=0;o<e;o++)t.fillStyle=f.isDark(n,o)?"black":"white",t.fillRect(o*r,n*r,r,r)},f};t.stringToBytes=(t.stringToBytesFuncs={default:function(t){for(var r=[],e=0;e<t.length;e+=1){var n=t.charCodeAt(e);r.push(255&n)}return r}}).default,t.createStringToBytes=function(t,r){var e=function(){for(var e=S(t),n=function(){var t=e.read();if(-1==t)throw"eof";return t},o=0,i={};;){var a=e.read();if(-1==a)break;var u=n(),f=n()<<8|n();i[String.fromCharCode(a<<8|u)]=f,o+=1}if(o!=r)throw o+" != "+r;return i}(),n="?".charCodeAt(0);return function(t){for(var r=[],o=0;o<t.length;o+=1){var i=t.charCodeAt(o);if(i<128)r.push(i);else{var a=e[t.charAt(o)];"number"==typeof a?(255&a)==a?r.push(a):(r.push(a>>>8),r.push(255&a)):r.push(n)}}return r}};var r,e,n,o,i,a=1,u=2,f=4,c=8,g={L:1,M:0,Q:3,H:2},l=0,h=1,s=2,v=3,d=4,w=5,p=6,y=7,B=(r=[[],[6,18],[6,22],[6,26],[6,30],[6,34],[6,22,38],[6,24,42],[6,26,46],[6,28,50],[6,30,54],[6,32,58],[6,34,62],[6,26,46,66],[6,26,48,70],[6,26,50,74],[6,30,54,78],[6,30,56,82],[6,30,58,86],[6,34,62,90],[6,28,50,72,94],[6,26,50,74,98],[6,30,54,78,102],[6,28,54,80,106],[6,32,58,84,110],[6,30,58,86,114],[6,34,62,90,118],[6,26,50,74,98,122],[6,30,54,78,102,126],[6,26,52,78,104,130],[6,30,56,82,108,134],[6,34,60,86,112,138],[6,30,58,86,114,142],[6,34,62,90,118,146],[6,30,54,78,102,126,150],[6,24,50,76,102,128,154],[6,28,54,80,106,132,158],[6,32,58,84,110,136,162],[6,26,54,82,110,138,166],[6,30,58,86,114,142,170]],e=1335,n=7973,i=function(t){for(var r=0;0!=t;)r+=1,t>>>=1;return r},(o={}).getBCHTypeInfo=function(t){for(var r=t<<10;i(r)-i(e)>=0;)r^=e<<i(r)-i(e);return 21522^(t<<10|r)},o.getBCHTypeNumber=function(t){for(var r=t<<12;i(r)-i(n)>=0;)r^=n<<i(r)-i(n);return t<<12|r},o.getPatternPosition=function(t){return r[t-1]},o.getMaskFunction=function(t){switch(t){case l:return function(t,r){return(t+r)%2==0};case h:return function(t,r){return t%2==0};case s:return function(t,r){return r%3==0};case v:return function(t,r){return(t+r)%3==0};case d:return function(t,r){return(Math.floor(t/2)+Math.floor(r/3))%2==0};case w:return function(t,r){return t*r%2+t*r%3==0};case p:return function(t,r){return(t*r%2+t*r%3)%2==0};case y:return function(t,r){return(t*r%3+(t+r)%2)%2==0};default:throw"bad maskPattern:"+t}},o.getErrorCorrectPolynomial=function(t){for(var r=k([1],0),e=0;e<t;e+=1)r=r.multiply(k([1,C.gexp(e)],0));return r},o.getLengthInBits=function(t,r){if(1<=r&&r<10)switch(t){case a:return 10;case u:return 9;case f:case c:return 8;default:throw"mode:"+t}else if(r<27)switch(t){case a:return 12;case u:return 11;case f:return 16;case c:return 10;default:throw"mode:"+t}else{if(!(r<41))throw"type:"+r;switch(t){case a:return 14;case u:return 13;case f:return 16;case c:return 12;default:throw"mode:"+t}}},o.getLostPoint=function(t){for(var r=t.getModuleCount(),e=0,n=0;n<r;n+=1)for(var o=0;o<r;o+=1){for(var i=0,a=t.isDark(n,o),u=-1;u<=1;u+=1)if(!(n+u<0||r<=n+u))for(var f=-1;f<=1;f+=1)o+f<0||r<=o+f||0==u&&0==f||a==t.isDark(n+u,o+f)&&(i+=1);i>5&&(e+=3+i-5)}for(n=0;n<r-1;n+=1)for(o=0;o<r-1;o+=1){var c=0;t.isDark(n,o)&&(c+=1),t.isDark(n+1,o)&&(c+=1),t.isDark(n,o+1)&&(c+=1),t.isDark(n+1,o+1)&&(c+=1),0!=c&&4!=c||(e+=3)}for(n=0;n<r;n+=1)for(o=0;o<r-6;o+=1)t.isDark(n,o)&&!t.isDark(n,o+1)&&t.isDark(n,o+2)&&t.isDark(n,o+3)&&t.isDark(n,o+4)&&!t.isDark(n,o+5)&&t.isDark(n,o+6)&&(e+=40);for(o=0;o<r;o+=1)for(n=0;n<r-6;n+=1)t.isDark(n,o)&&!t.isDark(n+1,o)&&t.isDark(n+2,o)&&t.isDark(n+3,o)&&t.isDark(n+4,o)&&!t.isDark(n+5,o)&&t.isDark(n+6,o)&&(e+=40);var g=0;for(o=0;o<r;o+=1)for(n=0;n<r;n+=1)t.isDark(n,o)&&(g+=1);return e+=Math.abs(100*g/r/r-50)/5*10},o),C=function(){for(var t=new Array(256),r=new Array(256),e=0;e<8;e+=1)t[e]=1<<e;for(e=8;e<256;e+=1)t[e]=t[e-4]^t[e-5]^t[e-6]^t[e-8];for(e=0;e<255;e+=1)r[t[e]]=e;var n={glog:function(t){if(t<1)throw"glog("+t+")";return r[t]},gexp:function(r){for(;r<0;)r+=255;for(;r>=256;)r-=255;return t[r]}};return n}();function k(t,r){if(void 0===t.length)throw t.length+"/"+r;var e=function(){for(var e=0;e<t.length&&0==t[e];)e+=1;for(var n=new Array(t.length-e+r),o=0;o<t.length-e;o+=1)n[o]=t[o+e];return n}(),n={getAt:function(t){return e[t]},getLength:function(){return e.length},multiply:function(t){for(var r=new Array(n.getLength()+t.getLength()-1),e=0;e<n.getLength();e+=1)for(var o=0;o<t.getLength();o+=1)r[e+o]^=C.gexp(C.glog(n.getAt(e))+C.glog(t.getAt(o)));return k(r,0)},mod:function(t){if(n.getLength()-t.getLength()<0)return n;for(var r=C.glog(n.getAt(0))-C.glog(t.getAt(0)),e=new Array(n.getLength()),o=0;o<n.getLength();o+=1)e[o]=n.getAt(o);for(o=0;o<t.getLength();o+=1)e[o]^=C.gexp(C.glog(t.getAt(o))+r);return k(e,0).mod(t)}};return n}var A=function(){var t=[[1,26,19],[1,26,16],[1,26,13],[1,26,9],[1,44,34],[1,44,28],[1,44,22],[1,44,16],[1,70,55],[1,70,44],[2,35,17],[2,35,13],[1,100,80],[2,50,32],[2,50,24],[4,25,9],[1,134,108],[2,67,43],[2,33,15,2,34,16],[2,33,11,2,34,12],[2,86,68],[4,43,27],[4,43,19],[4,43,15],[2,98,78],[4,49,31],[2,32,14,4,33,15],[4,39,13,1,40,14],[2,121,97],[2,60,38,2,61,39],[4,40,18,2,41,19],[4,40,14,2,41,15],[2,146,116],[3,58,36,2,59,37],[4,36,16,4,37,17],[4,36,12,4,37,13],[2,86,68,2,87,69],[4,69,43,1,70,44],[6,43,19,2,44,20],[6,43,15,2,44,16],[4,101,81],[1,80,50,4,81,51],[4,50,22,4,51,23],[3,36,12,8,37,13],[2,116,92,2,117,93],[6,58,36,2,59,37],[4,46,20,6,47,21],[7,42,14,4,43,15],[4,133,107],[8,59,37,1,60,38],[8,44,20,4,45,21],[12,33,11,4,34,12],[3,145,115,1,146,116],[4,64,40,5,65,41],[11,36,16,5,37,17],[11,36,12,5,37,13],[5,109,87,1,110,88],[5,65,41,5,66,42],[5,54,24,7,55,25],[11,36,12,7,37,13],[5,122,98,1,123,99],[7,73,45,3,74,46],[15,43,19,2,44,20],[3,45,15,13,46,16],[1,135,107,5,136,108],[10,74,46,1,75,47],[1,50,22,15,51,23],[2,42,14,17,43,15],[5,150,120,1,151,121],[9,69,43,4,70,44],[17,50,22,1,51,23],[2,42,14,19,43,15],[3,141,113,4,142,114],[3,70,44,11,71,45],[17,47,21,4,48,22],[9,39,13,16,40,14],[3,135,107,5,136,108],[3,67,41,13,68,42],[15,54,24,5,55,25],[15,43,15,10,44,16],[4,144,116,4,145,117],[17,68,42],[17,50,22,6,51,23],[19,46,16,6,47,17],[2,139,111,7,140,112],[17,74,46],[7,54,24,16,55,25],[34,37,13],[4,151,121,5,152,122],[4,75,47,14,76,48],[11,54,24,14,55,25],[16,45,15,14,46,16],[6,147,117,4,148,118],[6,73,45,14,74,46],[11,54,24,16,55,25],[30,46,16,2,47,17],[8,132,106,4,133,107],[8,75,47,13,76,48],[7,54,24,22,55,25],[22,45,15,13,46,16],[10,142,114,2,143,115],[19,74,46,4,75,47],[28,50,22,6,51,23],[33,46,16,4,47,17],[8,152,122,4,153,123],[22,73,45,3,74,46],[8,53,23,26,54,24],[12,45,15,28,46,16],[3,147,117,10,148,118],[3,73,45,23,74,46],[4,54,24,31,55,25],[11,45,15,31,46,16],[7,146,116,7,147,117],[21,73,45,7,74,46],[1,53,23,37,54,24],[19,45,15,26,46,16],[5,145,115,10,146,116],[19,75,47,10,76,48],[15,54,24,25,55,25],[23,45,15,25,46,16],[13,145,115,3,146,116],[2,74,46,29,75,47],[42,54,24,1,55,25],[23,45,15,28,46,16],[17,145,115],[10,74,46,23,75,47],[10,54,24,35,55,25],[19,45,15,35,46,16],[17,145,115,1,146,116],[14,74,46,21,75,47],[29,54,24,19,55,25],[11,45,15,46,46,16],[13,145,115,6,146,116],[14,74,46,23,75,47],[44,54,24,7,55,25],[59,46,16,1,47,17],[12,151,121,7,152,122],[12,75,47,26,76,48],[39,54,24,14,55,25],[22,45,15,41,46,16],[6,151,121,14,152,122],[6,75,47,34,76,48],[46,54,24,10,55,25],[2,45,15,64,46,16],[17,152,122,4,153,123],[29,74,46,14,75,47],[49,54,24,10,55,25],[24,45,15,46,46,16],[4,152,122,18,153,123],[13,74,46,32,75,47],[48,54,24,14,55,25],[42,45,15,32,46,16],[20,147,117,4,148,118],[40,75,47,7,76,48],[43,54,24,22,55,25],[10,45,15,67,46,16],[19,148,118,6,149,119],[18,75,47,31,76,48],[34,54,24,34,55,25],[20,45,15,61,46,16]],r=function(t,r){var e={};return e.totalCount=t,e.dataCount=r,e},e={};return e.getRSBlocks=function(e,n){var o=function(r,e){switch(e){case g.L:return t[4*(r-1)+0];case g.M:return t[4*(r-1)+1];case g.Q:return t[4*(r-1)+2];case g.H:return t[4*(r-1)+3];default:return}}(e,n);if(void 0===o)throw"bad rs block @ typeNumber:"+e+"/errorCorrectionLevel:"+n;for(var i=o.length/3,a=[],u=0;u<i;u+=1)for(var f=o[3*u+0],c=o[3*u+1],l=o[3*u+2],h=0;h<f;h+=1)a.push(r(c,l));return a},e}(),b=function(){var t=[],r=0,e={getBuffer:function(){return t},getAt:function(r){var e=Math.floor(r/8);return 1==(t[e]>>>7-r%8&1)},put:function(t,r){for(var n=0;n<r;n+=1)e.putBit(1==(t>>>r-n-1&1))},getLengthInBits:function(){return r},putBit:function(e){var n=Math.floor(r/8);t.length<=n&&t.push(0),e&&(t[n]|=128>>>r%8),r+=1}};return e},M=function(t){var r=a,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+2<r.length;)t.put(o(r.substring(n,n+3)),10),n+=3;n<r.length&&(r.length-n==1?t.put(o(r.substring(n,n+1)),4):r.length-n==2&&t.put(o(r.substring(n,n+2)),7))}},o=function(t){for(var r=0,e=0;e<t.length;e+=1)r=10*r+i(t.charAt(e));return r},i=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);throw"illegal char :"+t};return n},x=function(t){var r=u,e=t,n={getMode:function(){return r},getLength:function(t){return e.length},write:function(t){for(var r=e,n=0;n+1<r.length;)t.put(45*o(r.charAt(n))+o(r.charAt(n+1)),11),n+=2;n<r.length&&t.put(o(r.charAt(n)),6)}},o=function(t){if("0"<=t&&t<="9")return t.charCodeAt(0)-"0".charCodeAt(0);if("A"<=t&&t<="Z")return t.charCodeAt(0)-"A".charCodeAt(0)+10;switch(t){case" ":return 36;case"$":return 37;case"%":return 38;case"*":return 39;case"+":return 40;case"-":return 41;case".":return 42;case"/":return 43;case":":return 44;default:throw"illegal char :"+t}};return n},m=function(r){var e=f,n=t.stringToBytes(r),o={getMode:function(){return e},getLength:function(t){return n.length},write:function(t){for(var r=0;r<n.length;r+=1)t.put(n[r],8)}};return o},L=function(r){var e=c,n=t.stringToBytesFuncs.SJIS;if(!n)throw"sjis not supported.";!function(){var t=n("友");if(2!=t.length||38726!=(t[0]<<8|t[1]))throw"sjis not supported."}();var o=n(r),i={getMode:function(){return e},getLength:function(t){return~~(o.length/2)},write:function(t){for(var r=o,e=0;e+1<r.length;){var n=(255&r[e])<<8|255&r[e+1];if(33088<=n&&n<=40956)n-=33088;else{if(!(57408<=n&&n<=60351))throw"illegal char at "+(e+1)+"/"+n;n-=49472}n=192*(n>>>8&255)+(255&n),t.put(n,13),e+=2}if(e<r.length)throw"illegal char at "+(e+1)}};return i},D=function(){var t=[],r={writeByte:function(r){t.push(255&r)},writeShort:function(t){r.writeByte(t),r.writeByte(t>>>8)},writeBytes:function(t,e,n){e=e||0,n=n||t.length;for(var o=0;o<n;o+=1)r.writeByte(t[o+e])},writeString:function(t){for(var e=0;e<t.length;e+=1)r.writeByte(t.charCodeAt(e))},toByteArray:function(){return t},toString:function(){var r="";r+="[";for(var e=0;e<t.length;e+=1)e>0&&(r+=","),r+=t[e];return r+="]"}};return r},S=function(t){var r=t,e=0,n=0,o=0,i={read:function(){for(;o<8;){if(e>=r.length){if(0==o)return-1;throw"unexpected end of file./"+o}var t=r.charAt(e);if(e+=1,"="==t)return o=0,-1;t.match(/^\s$/)||(n=n<<6|a(t.charCodeAt(0)),o+=6)}var i=n>>>o-8&255;return o-=8,i}},a=function(t){if(65<=t&&t<=90)return t-65;if(97<=t&&t<=122)return t-97+26;if(48<=t&&t<=57)return t-48+52;if(43==t)return 62;if(47==t)return 63;throw"c:"+t};return i},I=function(t,r,e){for(var n=function(t,r){var e=t,n=r,o=new Array(t*r),i={setPixel:function(t,r,n){o[r*e+t]=n},write:function(t){t.writeString("GIF87a"),t.writeShort(e),t.writeShort(n),t.writeByte(128),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(0),t.writeByte(255),t.writeByte(255),t.writeByte(255),t.writeString(","),t.writeShort(0),t.writeShort(0),t.writeShort(e),t.writeShort(n),t.writeByte(0);var r=a(2);t.writeByte(2);for(var o=0;r.length-o>255;)t.writeByte(255),t.writeBytes(r,o,255),o+=255;t.writeByte(r.length-o),t.writeBytes(r,o,r.length-o),t.writeByte(0),t.writeString(";")}},a=function(t){for(var r=1<<t,e=1+(1<<t),n=t+1,i=u(),a=0;a<r;a+=1)i.add(String.fromCharCode(a));i.add(String.fromCharCode(r)),i.add(String.fromCharCode(e));var f,c,g,l=D(),h=(f=l,c=0,g=0,{write:function(t,r){if(t>>>r!=0)throw"length over";for(;c+r>=8;)f.writeByte(255&(t<<c|g)),r-=8-c,t>>>=8-c,g=0,c=0;g|=t<<c,c+=r},flush:function(){c>0&&f.writeByte(g)}});h.write(r,n);var s=0,v=String.fromCharCode(o[s]);for(s+=1;s<o.length;){var d=String.fromCharCode(o[s]);s+=1,i.contains(v+d)?v+=d:(h.write(i.indexOf(v),n),i.size()<4095&&(i.size()==1<<n&&(n+=1),i.add(v+d)),v=d)}return h.write(i.indexOf(v),n),h.write(e,n),h.flush(),l.toByteArray()},u=function(){var t={},r=0,e={add:function(n){if(e.contains(n))throw"dup key:"+n;t[n]=r,r+=1},size:function(){return r},indexOf:function(r){return t[r]},contains:function(r){return void 0!==t[r]}};return e};return i}(t,r),o=0;o<r;o+=1)for(var i=0;i<t;i+=1)n.setPixel(i,o,e(i,o));var a=D();n.write(a);for(var u=function(){var t=0,r=0,e=0,n="",o={},i=function(t){n+=String.fromCharCode(a(63&t))},a=function(t){if(t<0);else{if(t<26)return 65+t;if(t<52)return t-26+97;if(t<62)return t-52+48;if(62==t)return 43;if(63==t)return 47}throw"n:"+t};return o.writeByte=function(n){for(t=t<<8|255&n,r+=8,e+=1;r>=6;)i(t>>>r-6),r-=6},o.flush=function(){if(r>0&&(i(t<<6-r),t=0,r=0),e%3!=0)for(var o=3-e%3,a=0;a<o;a+=1)n+="="},o.toString=function(){return n},o}(),f=a.toByteArray(),c=0;c<f.length;c+=1)u.writeByte(f[c]);return u.flush(),"data:image/gif;base64,"+u};return t}();qrcode.stringToBytesFuncs["UTF-8"]=function(t){return function(t){for(var r=[],e=0;e<t.length;e++){var n=t.charCodeAt(e);n<128?r.push(n):n<2048?r.push(192|n>>6,128|63&n):n<55296||n>=57344?r.push(224|n>>12,128|n>>6&63,128|63&n):(e++,n=65536+((1023&n)<<10|1023&t.charCodeAt(e)),r.push(240|n>>18,128|n>>12&63,128|n>>6&63,128|63&n))}return r}(t)},function(t){"function"==typeof define&&define.amd?define([],t):"object"==typeof exports&&(module.exports=t())}(function(){return qrcode});
return module.exports; })();
QR.stringToBytes = QR.stringToBytesFuncs['UTF-8'] || QR.stringToBytes;

function mountQRGenerator(container){
  mountEmbed(container, 'TOOL / QR CODE GENERATOR', function(body){
    var TYPES = {text:'Text or link', wifi:'Wi-Fi network', email:'Email', sms:'SMS message', phone:'Phone number', vcard:'Contact card'};
    body.innerHTML =
      '<div class="qr-layout">'+
        '<div class="qr-form">'+
          '<div class="field"><label for="qr-type">What is it for?</label><select id="qr-type">'+Object.keys(TYPES).map(function(k){ return '<option value="'+k+'">'+TYPES[k]+'</option>'; }).join('')+'</select></div>'+
          '<div id="qr-fields"></div>'+
          '<div class="qr-opts">'+
            '<div class="tool-grid two"><div class="field"><label for="qr-fg">Colour</label><input id="qr-fg" type="color" class="big" value="#111111"></div>'+
              '<div class="field"><label for="qr-bg">Background</label><input id="qr-bg" type="color" class="big" value="#ffffff"></div></div>'+
            '<div class="tool-row"><label><input type="checkbox" id="qr-grad"> Gradient to</label><input id="qr-fg2" type="color" value="#3b82f6" style="width:56px;height:34px"><label><input type="checkbox" id="qr-trans"> Transparent background</label></div>'+
            '<div class="tool-grid two"><div class="field"><label for="qr-shape">Dots</label><select id="qr-shape"><option value="square">Square</option><option value="rounded">Rounded</option><option value="dots">Round dots</option><option value="diamond">Diamonds</option></select></div>'+
              '<div class="field"><label for="qr-eye">Corner markers</label><select id="qr-eye"><option value="square">Square</option><option value="rounded">Rounded</option></select></div>'+
              '<div class="field"><label for="qr-ecc">Error correction</label><select id="qr-ecc"><option value="L">Low (7%)</option><option value="M" selected>Medium (15%)</option><option value="Q">Quartile (25%)</option><option value="H">High (30%)</option></select></div>'+
              '<div class="field"><label for="qr-margin">Margin <span id="qr-mv">3</span></label><input id="qr-margin" type="range" min="0" max="10" value="3"></div></div>'+
            '<div class="field"><label for="qr-size">Download size <span id="qr-sv">768</span> px</label><input id="qr-size" type="range" min="256" max="2048" step="64" value="768"></div>'+
            '<div class="field"><span class="field-label">Logo in the centre (optional)</span><input type="file" id="qr-logo" accept="image/*,.svg,.avif,.ico,.bmp" data-nopersist></div>'+
            '<div class="tool-row" id="qr-logorow" hidden><div class="field" style="flex:1;min-width:180px"><label for="qr-logosz">Logo size <span id="qr-lv">22</span>%</label><input id="qr-logosz" type="range" min="10" max="30" value="22"></div><button class="game-btn secondary" id="qr-logoclear" type="button">Remove logo</button></div>'+
          '</div>'+
        '</div>'+
        '<div class="qr-out"><div class="qr-preview" id="qr-preview"><canvas id="qr-canvas" aria-label="QR code preview"></canvas></div>'+
          '<p class="err-text" id="qr-err" role="alert"></p><p class="hint" id="qr-info"></p>'+
          '<div class="tool-row" style="justify-content:center"><button class="game-btn" id="qr-png">Download PNG</button><button class="game-btn secondary" id="qr-svg">Download SVG</button><button class="game-btn secondary" id="qr-copy">Copy image</button></div>'+
          '<div class="qr-save"><div class="field"><label for="qr-name">Save to your library</label><input id="qr-name" maxlength="60" placeholder="Name it, e.g. Café Wi-Fi" autocomplete="off" data-nopersist></div>'+
            '<div class="tool-row" style="justify-content:center"><button class="game-btn" id="qr-savebtn" type="button">Save to library</button><button class="game-btn secondary" id="qr-saveas" type="button" hidden>Save as new</button><button class="game-btn secondary" id="qr-stopedit" type="button" hidden>Stop editing</button></div>'+
            '<p class="hint" id="qr-editing" role="status"></p></div></div>'+
      '</div>'+
      '<section class="qr-lib" aria-labelledby="qr-lib-h"><div class="qr-lib-head"><h3 id="qr-lib-h">Saved QR codes <span id="qr-libcount"></span></h3><span class="hint">Stored in this browser only. Wi-Fi passwords are saved as typed.</span></div><div class="qr-grid" id="qr-grid"></div></section>';
    var $ = function(s){ return body.querySelector(s); };
    var logo = null;

    var FORMS = {
      text: '<div class="field"><label for="qr-text">Text or web address</label><textarea id="qr-text" rows="4" placeholder="https://example.com">https://example.com</textarea></div>',
      wifi: '<div class="tool-grid two"><div class="field"><label for="qr-ssid">Network name</label><input id="qr-ssid" autocomplete="off"></div><div class="field"><label for="qr-wpass">Password</label><input id="qr-wpass" autocomplete="off" data-nopersist></div>'+
            '<div class="field"><label for="qr-wsec">Security</label><select id="qr-wsec"><option value="WPA">WPA / WPA2 / WPA3</option><option value="WEP">WEP</option><option value="nopass">None</option></select></div><div class="field"><span class="field-label">&nbsp;</span><label><input type="checkbox" id="qr-whid"> Hidden network</label></div></div>',
      email:'<div class="field"><label for="qr-eto">To</label><input id="qr-eto" type="email" placeholder="name@example.com"></div><div class="field"><label for="qr-esub">Subject</label><input id="qr-esub"></div><div class="field"><label for="qr-ebody">Message</label><textarea id="qr-ebody" rows="3"></textarea></div>',
      sms:  '<div class="field"><label for="qr-snum">Phone number</label><input id="qr-snum" inputmode="tel" placeholder="+61 400 000 000"></div><div class="field"><label for="qr-smsg">Message</label><textarea id="qr-smsg" rows="3"></textarea></div>',
      phone:'<div class="field"><label for="qr-pnum">Phone number</label><input id="qr-pnum" inputmode="tel" placeholder="+61 400 000 000"></div>',
      vcard:'<div class="tool-grid two"><div class="field"><label for="qr-vn">Full name</label><input id="qr-vn"></div><div class="field"><label for="qr-vo">Organisation</label><input id="qr-vo"></div>'+
            '<div class="field"><label for="qr-vp">Phone</label><input id="qr-vp" inputmode="tel"></div><div class="field"><label for="qr-ve">Email</label><input id="qr-ve" type="email"></div></div><div class="field"><label for="qr-vu">Website</label><input id="qr-vu"></div>',
    };
    function v(id){ var e = $('#'+id); return e ? e.value.trim() : ''; }
    function wifiEsc(s){ return s.replace(/([\\;,:"])/g, '\\$1'); }
    function payload(){
      switch($('#qr-type').value){
        case 'wifi': return v('qr-ssid') ? 'WIFI:T:'+($('#qr-wsec') ? $('#qr-wsec').value : 'WPA')+';S:'+wifiEsc(v('qr-ssid'))+';P:'+wifiEsc($('#qr-wpass').value)+';H:'+($('#qr-whid').checked ? 'true' : 'false')+';;' : '';
        case 'email': return v('qr-eto') ? 'mailto:'+v('qr-eto')+(v('qr-esub') || v('qr-ebody') ? '?subject='+encodeURIComponent(v('qr-esub'))+'&body='+encodeURIComponent($('#qr-ebody').value) : '') : '';
        case 'sms': return v('qr-snum') ? 'SMSTO:'+v('qr-snum').replace(/\s/g, '')+':'+$('#qr-smsg').value : '';
        case 'phone': return v('qr-pnum') ? 'tel:'+v('qr-pnum').replace(/\s/g, '') : '';
        case 'vcard': return v('qr-vn') ? 'BEGIN:VCARD\nVERSION:3.0\nFN:'+v('qr-vn')+(v('qr-vo') ? '\nORG:'+v('qr-vo') : '')+(v('qr-vp') ? '\nTEL:'+v('qr-vp') : '')+(v('qr-ve') ? '\nEMAIL:'+v('qr-ve') : '')+(v('qr-vu') ? '\nURL:'+v('qr-vu') : '')+'\nEND:VCARD' : '';
        default: var t = $('#qr-text'); return t ? t.value : '';
      }
    }

    /* ---- the matrix and the drawing, shared by canvas and SVG ---- */
    function matrix(text, ecc){
      var q = QR(0, ecc); q.addData(text, 'Byte'); q.make();
      var n = q.getModuleCount(), m = [];
      for(var r = 0; r < n; r++){ m.push([]); for(var c = 0; c < n; c++) m[r].push(q.isDark(r, c)); }
      return m;
    }
    function inEye(r, c, n){ return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7); }
    function opts(){
      return {fg: $('#qr-fg').value, fg2: $('#qr-grad').checked ? $('#qr-fg2').value : null, bg: $('#qr-bg').value, trans: $('#qr-trans').checked,
        shape: $('#qr-shape').value, eye: $('#qr-eye').value, margin: +$('#qr-margin').value, logoPct: +$('#qr-logosz').value / 100};
    }
    /* Calls shape callbacks in module units so canvas and SVG can share the layout. */
    function layout(m, o, cb){
      var n = m.length;
      for(var r = 0; r < n; r++) for(var c = 0; c < n; c++){
        if(!m[r][c] || inEye(r, c, n)) continue;
        if(logo && centre(r, c, n, o)) continue;
        cb.module(c + o.margin, r + o.margin, o.shape);
      }
      [[0, 0], [n - 7, 0], [0, n - 7]].forEach(function(p){ cb.eye(p[0] + o.margin, p[1] + o.margin, o.eye); });
    }
    function centre(r, c, n, o){
      var half = n * o.logoPct * .5 + 1, mid = n / 2;
      return Math.abs(c + .5 - mid) < half && Math.abs(r + .5 - mid) < half;
    }
    function rr(x, y, w, h, r){ var p = new Path2D(); p.roundRect ? p.roundRect(x, y, w, h, r) : p.rect(x, y, w, h); return p; }

    function renderCanvas(cv, m, o, px){
      var n = m.length, total = n + o.margin * 2, s = px / total, c = cv.getContext('2d');
      cv.width = cv.height = px;
      if(!o.trans){ c.fillStyle = o.bg; c.fillRect(0, 0, px, px); } else c.clearRect(0, 0, px, px);
      var fill = o.fg; if(o.fg2){ var g = c.createLinearGradient(0, 0, px, px); g.addColorStop(0, o.fg); g.addColorStop(1, o.fg2); fill = g; }
      c.fillStyle = fill;
      layout(m, o, {
        module: function(x, y, shape){
          var X = x * s, Y = y * s;
          if(shape === 'dots'){ c.beginPath(); c.arc(X + s / 2, Y + s / 2, s * .44, 0, Math.PI * 2); c.fill(); }
          else if(shape === 'rounded'){ c.fill(rr(X + s * .04, Y + s * .04, s * .92, s * .92, s * .32)); }
          else if(shape === 'diamond'){ c.beginPath(); c.moveTo(X + s / 2, Y); c.lineTo(X + s, Y + s / 2); c.lineTo(X + s / 2, Y + s); c.lineTo(X, Y + s / 2); c.closePath(); c.fill(); }
          else c.fillRect(X, Y, s + .6, s + .6);
        },
        eye: function(x, y, style){
          var X = x * s, Y = y * s, S = 7 * s, rad = style === 'soft' ? s * 2.2 : style === 'rounded' ? s * 1.6 : 0;
          var ring = new Path2D(); ring.addPath(rr(X, Y, S, S, rad)); ring.addPath(rr(X + s, Y + s, S - 2 * s, S - 2 * s, Math.max(0, rad - s)));
          c.fill(ring, 'evenodd');
          c.fill(rr(X + 2 * s, Y + 2 * s, 3 * s, 3 * s, style === 'soft' ? s * 1.1 : style === 'rounded' ? s * .8 : 0));
        }
      });
      if(logo){
        var L = n * s * o.logoPct, ratio = logo.width / logo.height, w = ratio >= 1 ? L : L * ratio, h = ratio >= 1 ? L / ratio : L, pad = s * .6, cx = px / 2, cy = px / 2;
        c.fillStyle = o.trans ? '#ffffff' : o.bg; c.fill(rr(cx - L / 2 - pad, cy - L / 2 - pad, L + 2 * pad, L + 2 * pad, s));
        c.drawImage(logo, cx - w / 2, cy - h / 2, w, h);
      }
    }
    function renderSvg(m, o, px){
      var n = m.length, total = n + o.margin * 2, d = '', defs = '', fill = o.fg;
      if(o.fg2){ defs = '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+o.fg+'"/><stop offset="1" stop-color="'+o.fg2+'"/></linearGradient></defs>'; fill = 'url(#g)'; }
      function rrp(x, y, w, h, r){ r = Math.min(r, w / 2, h / 2); return 'M'+(x + r)+' '+y+'h'+(w - 2 * r)+'a'+r+' '+r+' 0 0 1 '+r+' '+r+'v'+(h - 2 * r)+'a'+r+' '+r+' 0 0 1 -'+r+' '+r+'h-'+(w - 2 * r)+'a'+r+' '+r+' 0 0 1 -'+r+' -'+r+'v-'+(h - 2 * r)+'a'+r+' '+r+' 0 0 1 '+r+' -'+r+'z'; }
      layout(m, o, {
        module: function(x, y, shape){
          if(shape === 'dots') d += 'M'+(x + .06)+' '+(y + .5)+'a.44 .44 0 1 0 .88 0a.44 .44 0 1 0 -.88 0z';
          else if(shape === 'rounded') d += rrp(x + .04, y + .04, .92, .92, .32);
          else if(shape === 'diamond') d += 'M'+(x + .5)+' '+y+'l.5 .5l-.5 .5l-.5 -.5z';
          else d += 'M'+x+' '+y+'h1v1h-1z';
        },
        eye: function(x, y, style){
          var rad = style === 'soft' ? 2.2 : style === 'rounded' ? 1.6 : 0;
          d += rrp(x, y, 7, 7, rad) + rrp(x + 1, y + 1, 5, 5, Math.max(0, rad - 1)) + rrp(x + 2, y + 2, 3, 3, style === 'soft' ? 1.1 : style === 'rounded' ? .8 : 0);
        }
      });
      var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+total+' '+total+'" width="'+px+'" height="'+px+'" shape-rendering="geometricPrecision">'+defs+
        (o.trans ? '' : '<rect width="'+total+'" height="'+total+'" fill="'+o.bg+'"/>')+'<path fill="'+fill+'" fill-rule="evenodd" d="'+d+'"/>';
      if(logo){
        var L = n * o.logoPct, ratio = logo.width / logo.height, w = ratio >= 1 ? L : L * ratio, h = ratio >= 1 ? L / ratio : L, pad = .6, cv = document.createElement('canvas');
        cv.width = logo.width; cv.height = logo.height; cv.getContext('2d').drawImage(logo, 0, 0);
        out += '<rect x="'+(total / 2 - L / 2 - pad)+'" y="'+(total / 2 - L / 2 - pad)+'" width="'+(L + 2 * pad)+'" height="'+(L + 2 * pad)+'" rx="1" fill="'+(o.trans ? '#ffffff' : o.bg)+'"/>'+
          '<image x="'+(total / 2 - w / 2)+'" y="'+(total / 2 - h / 2)+'" width="'+w+'" height="'+h+'" href="'+cv.toDataURL('image/png')+'"/>';
      }
      return out + '</svg>';
    }

    var cur = null;
    function update(){
      var text = payload(), err = $('#qr-err');
      err.textContent = '';
      $('#qr-mv').textContent = $('#qr-margin').value; $('#qr-sv').textContent = $('#qr-size').value; $('#qr-lv').textContent = $('#qr-logosz').value;
      $('#qr-logorow').hidden = !logo;
      var ecc = logo ? 'H' : $('#qr-ecc').value;
      if(!text){ cur = null; var cv0 = $('#qr-canvas'); cv0.width = cv0.height = 8; cv0.getContext('2d').clearRect(0, 0, 8, 8); $('#qr-info').textContent = 'Fill in the details to see your code.'; return; }
      try { cur = {m: matrix(text, ecc), o: opts()}; }
      catch(e){ cur = null; err.textContent = 'That’s too much for one QR code. Shorten it or lower the error correction.'; return; }
      var prev = $('#qr-canvas'), px = Math.min(520, Math.max(240, ($('#qr-preview').clientWidth || 360) - 24)) * Math.min(window.devicePixelRatio || 1, 2);
      renderCanvas(prev, cur.m, cur.o, Math.round(px)); prev.style.width = Math.round(px / Math.min(window.devicePixelRatio || 1, 2)) + 'px';
      var contrast = lumRatio(cur.o.fg, cur.o.trans ? '#ffffff' : cur.o.bg);
      $('#qr-info').textContent = cur.m.length + ' × ' + cur.m.length + ' modules · error correction ' + ecc + (logo ? ' (forced by the logo)' : '') + (contrast < 3 ? ' · ⚠ low contrast, it may not scan' : '');
    }
    function lumRatio(a, b){
      function L(h){ var c = [1, 3, 5].map(function(i){ var x = parseInt(h.substr(i, 2), 16) / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
      var x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
    }
    function setType(){ $('#qr-fields').innerHTML = FORMS[$('#qr-type').value]; enhanceFileInputs($('#qr-fields')); update(); }

    $('#qr-type').addEventListener('change', setType);
    body.addEventListener('input', update); body.addEventListener('change', update);
    $('#qr-logo').addEventListener('change', function(){
      var f = this.files && this.files[0]; if(!f){ return; }
      var url = URL.createObjectURL(f), im = new Image();
      im.onload = function(){
        logo = im;
        try{ var k = Math.min(1, 256 / Math.max(im.width, im.height)), lc = document.createElement('canvas'); lc.width = Math.max(1, Math.round(im.width * k)); lc.height = Math.max(1, Math.round(im.height * k)); lc.getContext('2d').drawImage(im, 0, 0, lc.width, lc.height); logoData = lc.toDataURL('image/png'); }catch(e){ logoData = null; }
        update();
      };
      im.onerror = function(){ notify('That image couldn’t be read', 'err'); URL.revokeObjectURL(url); };
      im.src = url;
    });
    $('#qr-logoclear').addEventListener('click', function(){ logo = null; logoData = null; $('#qr-logo').value = ''; var nm = body.querySelector('.file-name'); if(nm) nm.textContent = 'or drop a file here'; update(); });
    function big(){ var cv = document.createElement('canvas'); renderCanvas(cv, cur.m, cur.o, +$('#qr-size').value); return cv; }
    $('#qr-png').addEventListener('click', function(){ if(!cur) return; big().toBlob(function(b){ saveBlob('qr-code.png', b); }, 'image/png'); });
    $('#qr-svg').addEventListener('click', function(){ if(!cur) return; saveBlob('qr-code.svg', new Blob([renderSvg(cur.m, cur.o, +$('#qr-size').value)], {type: 'image/svg+xml'})); });
    $('#qr-copy').addEventListener('click', function(){
      if(!cur) return;
      if(!(navigator.clipboard && window.ClipboardItem)){ notify('Copying images isn’t supported here. Use Download PNG.', 'warn'); return; }
      big().toBlob(function(b){ navigator.clipboard.write([new ClipboardItem({'image/png': b})]).then(function(){ notify('QR code copied', 'ok'); }, function(){ notify('Couldn’t copy. Use Download PNG.', 'err'); }); }, 'image/png');
    });
    /* ---- saved QR codes: stored in IndexedDB on this device, editable later ---- */
    var logoData = null, editingId = null, library = [], dbq = null;
    function qdb(){
      if(dbq) return dbq;
      dbq = new Promise(function(res, rej){
        if(!window.indexedDB){ rej(new Error('Browser storage is not available')); return; }
        var r = indexedDB.open('vs-qr-library', 1);
        r.onupgradeneeded = function(){ r.result.createObjectStore('codes', {keyPath:'id'}); };
        r.onsuccess = function(){ res(r.result); }; r.onerror = function(){ rej(r.error); };
      });
      return dbq;
    }
    function qtx(mode, fn){
      return qdb().then(function(d){ return new Promise(function(res, rej){
        var tx = d.transaction('codes', mode), out; tx.oncomplete = function(){ res(out); }; tx.onerror = tx.onabort = function(){ rej(tx.error || new Error('Storage write failed')); };
        fn(tx.objectStore('codes'), function(v){ out = v; });
      }); });
    }
    function qAll(){ return qtx('readonly', function(s, set){ var r = s.getAll(); r.onsuccess = function(){ set(r.result); }; }); }
    function qPut(rec){ return qtx('readwrite', function(s){ s.put(rec); }); }
    function qDel(id){ return qtx('readwrite', function(s){ s.delete(id); }); }
    function capture(){
      var f = {};
      body.querySelectorAll('#qr-fields input, #qr-fields textarea, #qr-fields select, .qr-opts input, .qr-opts select').forEach(function(e){
        if(!e.id || e.type === 'file') return;
        f[e.id] = e.type === 'checkbox' ? e.checked : e.value;
      });
      return f;
    }
    function subtitle(){
      switch($('#qr-type').value){
        case 'wifi': return v('qr-ssid'); case 'email': return v('qr-eto'); case 'sms': return v('qr-snum'); case 'phone': return v('qr-pnum'); case 'vcard': return v('qr-vn');
        default: return (($('#qr-text') && $('#qr-text').value) || '').trim().slice(0, 60);
      }
    }
    function dataUrlOf(cv){ try{ return cv.toDataURL('image/png'); }catch(e){ return ''; } }
    function thumbOf(){ var cv = document.createElement('canvas'); renderCanvas(cv, cur.m, cur.o, 192); return dataUrlOf(cv); }
    function fmtDate(t){ try{ return new Date(t).toLocaleDateString(undefined, {day:'numeric', month:'short', year:'numeric'}); }catch(e){ return ''; } }
    function setEditing(id, name){
      editingId = id;
      $('#qr-savebtn').textContent = id ? 'Save changes' : 'Save to library';
      $('#qr-saveas').hidden = $('#qr-stopedit').hidden = !id;
      $('#qr-editing').textContent = id ? 'Editing “' + name + '”. Change anything above, then save.' : '';
    }
    function saveCode(asNew){
      if(!cur){ notify('Fill in the QR code first.', 'warn'); return; }
      var name = $('#qr-name').value.trim() || subtitle().slice(0, 40) || 'Untitled QR code', now = Date.now(), old = !asNew && editingId ? library.filter(function(r){ return r.id === editingId; })[0] : null;
      var rec = {id: old ? old.id : 'qr-' + now.toString(36) + Math.random().toString(36).slice(2, 6), name: name, type: $('#qr-type').value, sub: subtitle(), fields: capture(), logo: logoData || null,
        thumb: thumbOf(), png: dataUrlOf(big()), created: old ? old.created : now, updated: now};
      qPut(rec).then(function(){ setEditing(rec.id, name); $('#qr-name').value = name; notify(old ? 'Changes saved' : 'Saved to your library', 'ok'); return loadLib(); })
        .catch(function(e){ notify('Couldn’t save: ' + (e && e.name === 'QuotaExceededError' ? 'browser storage is full.' : 'browser storage is unavailable.'), 'err'); });
    }
    function loadLib(){
      return qAll().then(function(rs){ library = (rs || []).sort(function(a, b){ return b.updated - a.updated; }); drawLib(); }).catch(function(){ library = []; drawLib(true); });
    }
    function drawLib(failed){
      var g = $('#qr-grid'); g.textContent = '';
      $('#qr-libcount').textContent = library.length ? '(' + library.length + ')' : '';
      if(!library.length){ var e = document.createElement('p'); e.className = 'hint'; e.textContent = failed ? 'Saving isn’t available here (browser storage is blocked).' : 'Nothing saved yet. Design a QR code, name it and press “Save to library”.'; g.appendChild(e); return; }
      library.forEach(function(r){
        var card = document.createElement('div'); card.className = 'qr-card' + (r.id === editingId ? ' is-editing' : '');
        var im = document.createElement('img'); im.src = r.thumb; im.alt = 'QR code: ' + r.name; im.width = im.height = 96;
        var nm = document.createElement('b'); nm.textContent = r.name; nm.title = r.name;
        var sub = document.createElement('small'); sub.textContent = (TYPES[r.type] || 'QR code') + (r.sub ? ' · ' + r.sub : ''); sub.title = sub.textContent;
        var dt = document.createElement('small'); dt.textContent = 'Updated ' + fmtDate(r.updated);
        var row = document.createElement('div'); row.className = 'qr-card-actions';
        function btn(label, cls, fn, aria){ var b = document.createElement('button'); b.type = 'button'; b.className = 'game-btn ' + cls; b.textContent = label; b.setAttribute('aria-label', aria || label + ' ' + r.name); b.addEventListener('click', fn); row.appendChild(b); }
        btn('Edit', '', function(){ editCode(r); });
        btn('PNG', 'secondary', function(){ fetch(r.png).then(function(x){ return x.blob(); }).then(function(b){ saveBlob(safeName(r.name) + '.png', b); }); }, 'Download PNG of ' + r.name);
        btn('Delete', 'secondary', function(){ if(!window.confirm('Delete “' + r.name + '” from your library?')) return; qDel(r.id).then(function(){ if(editingId === r.id) setEditing(null); return loadLib(); }); });
        card.appendChild(im); card.appendChild(nm); card.appendChild(sub); card.appendChild(dt); card.appendChild(row); g.appendChild(card);
      });
    }
    function safeName(n){ return String(n).replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').trim() || 'qr-code'; }
    function setField(id, val){
      var e = $('#' + id); if(!e || e.type === 'file') return;
      if(e.type === 'checkbox') e.checked = !!val; else e.value = val;
      e.dispatchEvent(new Event('input', {bubbles:true}));
    }
    function editCode(r){
      $('#qr-type').value = r.type; $('#qr-type').dispatchEvent(new Event('input', {bubbles:true}));
      $('#qr-fields').innerHTML = FORMS[r.type]; enhanceFileInputs($('#qr-fields'));
      Object.keys(r.fields || {}).forEach(function(id){ setField(id, r.fields[id]); });
      $('#qr-name').value = r.name; setEditing(r.id, r.name);
      logoData = r.logo || null;
      if(logoData){ var im = new Image(); im.onload = function(){ logo = im; update(); }; im.src = logoData; } else { logo = null; update(); }
      update(); drawLib();
      $('#qr-preview').scrollIntoView({block:'nearest', behavior:'smooth'});
      notify('Loaded “' + r.name + '” for editing', 'ok');
    }
    $('#qr-savebtn').addEventListener('click', function(){ saveCode(false); });
    $('#qr-saveas').addEventListener('click', function(){ saveCode(true); });
    $('#qr-stopedit').addEventListener('click', function(){ setEditing(null); $('#qr-name').value = ''; drawLib(); });
    loadLib();
    window.addEventListener('resize', update);
    setType();
    setTimeout(update, 40);   // restored field values have landed by now
  });
}
PLAYABLES['qr-generator'] = mountQRGenerator;

/* ---------------- Barcode generator: encoders (pure functions, no DOM) ----------------
   Every encoder returns {mods: '1011…' (1 = bar module, 0 = space), quiet: modules of quiet zone, …layout hints}
   or throws an Error whose message is safe to show to people. */
var BARCODE = (function(){
  function fail(m){ var e = new Error(m); e.user = true; throw e; }
  function rep(ch, n){ var s = ''; for(var i = 0; i < n; i++) s += ch; return s; }
  /* '212222' → bars/spaces of those module widths, starting with a bar */
  function runs(widths){ var out = '', bar = true; for(var i = 0; i < widths.length; i++){ out += rep(bar ? '1' : '0', +widths[i]); bar = !bar; } return out; }
  /* 'nnwwn…' → same, with narrow/wide module widths, starting with a bar */
  function nw(pattern, n, w){ var out = '', bar = true; for(var i = 0; i < pattern.length; i++){ out += rep(bar ? '1' : '0', pattern[i] === 'w' ? w : n); bar = !bar; } return out; }
  function digitsOnly(s, label){ if(!/^\d+$/.test(s)) fail(label + ' can only contain the digits 0–9.'); return s; }

  /* ---- Code 128 ---- */
  var C128 = ['212222','222122','222221','121223','121322','131222','122213','122312','132212','221213','221312','231212','112232','122132','122231','113222','123122','123221','223211','221132','221231','213212','223112','312131','311222','321122','321221','312212','322112','322211','212123','212321','232121','111323','131123','131321','112313','132113','132311','211313','231113','231311','112133','112331','132131','113123','113321','133121','313121','211331','231131','213113','213311','213131','311123','311321','331121','312113','312311','332111','314111','221411','431111','111224','111422','121124','121421','141122','141221','112214','112412','122114','122411','142112','142211','241211','221114','413111','241112','134111','111242','121142','121241','114212','124112','124211','411212','421112','421211','212141','214121','412121','111143','111341','131141','114113','114311','411113','411311','113141','114131','311141','411131','211412','211214','211232','2331112'];
  function code128(text, mode){
    if(!text) fail('Enter some text to encode.');
    var i, c, len = text.length;
    for(i = 0; i < len; i++){ if(text.charCodeAt(i) > 127) fail('Code 128 supports plain ASCII only. “' + text[i] + '” is not allowed.'); }
    var isD = function(p){ return p < len && text[p] >= '0' && text[p] <= '9'; };
    var run = function(p){ var n = 0; while(isD(p + n)) n++; return n; };
    var codes = [], set = null, pos = 0;
    mode = mode || 'auto';
    if(mode === 'C'){
      if(!/^\d+$/.test(text) || len % 2) fail('Code 128 subset C needs an even number of digits.');
      codes.push(105); for(pos = 0; pos < len; pos += 2) codes.push(+text.substr(pos, 2));
    } else {
      if(mode === 'A'){ for(i = 0; i < len; i++) if(text.charCodeAt(i) > 95) fail('Subset A has no lowercase letters. Use Auto or B.'); }
      if(mode === 'B'){ for(i = 0; i < len; i++) if(text.charCodeAt(i) < 32) fail('Subset B has no control characters. Use Auto or A.'); }
      var forced = mode === 'A' || mode === 'B' ? mode : null;
      while(pos < len){
        var r = run(pos);
        if(!forced){
          var wantC = set === 'C' ? r >= 2 : (r >= 4 || (pos === 0 && r === len && r >= 2));
          if(wantC && set !== 'C'){ codes.push(set === null ? 105 : 99); set = 'C'; }
          if(set === 'C' && r < 2){ set = text.charCodeAt(pos) < 32 ? 'A' : 'B'; codes.push(set === 'A' ? 101 : 100); }
        }
        if(set === null){ set = forced || (text.charCodeAt(pos) < 32 ? 'A' : 'B'); codes.push(set === 'A' ? 103 : 104); }
        if(set === 'C'){ codes.push(+text.substr(pos, 2)); pos += 2; continue; }
        c = text.charCodeAt(pos);
        if(!forced){
          if(set === 'B' && c < 32){ set = 'A'; codes.push(101); }
          else if(set === 'A' && c > 95){ set = 'B'; codes.push(100); }
        }
        codes.push(set === 'A' ? (c < 32 ? c + 64 : c - 32) : c - 32); pos++;
      }
    }
    var sum = codes[0];
    for(i = 1; i < codes.length; i++) sum += codes[i] * i;
    codes.push(sum % 103, 106);
    var mods = ''; codes.forEach(function(k){ mods += runs(C128[k]); });
    return {mods:mods, quiet:10, text:text, kind:'plain'};
  }

  /* ---- Code 39 (+ extended ASCII, optional mod-43 check digit) ---- */
  var C39 = {'0':'nnnwwnwnn','1':'wnnwnnnnw','2':'nnwwnnnnw','3':'wnwwnnnnn','4':'nnnwwnnnw','5':'wnnwwnnnn','6':'nnwwwnnnn','7':'nnnwnnwnw','8':'wnnwnnwnn','9':'nnwwnnwnn','A':'wnnnnwnnw','B':'nnwnnwnnw','C':'wnwnnwnnn','D':'nnnnwwnnw','E':'wnnnwwnnn','F':'nnwnwwnnn','G':'nnnnnwwnw','H':'wnnnnwwnn','I':'nnwnnwwnn','J':'nnnnwwwnn','K':'wnnnnnnww','L':'nnwnnnnww','M':'wnwnnnnwn','N':'nnnnwnnww','O':'wnnnwnnwn','P':'nnwnwnnwn','Q':'nnnnnnwww','R':'wnnnnnwwn','S':'nnwnnnwwn','T':'nnnnwnwwn','U':'wwnnnnnnw','V':'nwwnnnnnw','W':'wwwnnnnnn','X':'nwnnwnnnw','Y':'wwnnwnnnn','Z':'nwwnwnnnn','-':'nwnnnnwnw','.':'wwnnnnwnn',' ':'nwwnnnwnn','*':'nwnnwnwnn','$':'nwnwnwnnn','/':'nwnwnnnwn','+':'nwnnnwnwn','%':'nnnwnwnwn'};
  var C39SET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
  function c39ext(ch){
    var c = ch.charCodeAt(0), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if(c === 0) return '%U';
    if(c <= 26) return '$' + A[c - 1];
    if(c <= 31) return '%' + 'ABCDE'[c - 27];
    var map = {'!':'/A','"':'/B','#':'/C','&':'/F','\'':'/G','(':'/H',')':'/I','*':'/J',',':'/L',':':'/Z',';':'%F','<':'%G','=':'%H','>':'%I','?':'%J','@':'%V','[':'%K','\\':'%L',']':'%M','^':'%N','_':'%O','`':'%W','{':'%P','|':'%Q','}':'%R','~':'%S'};
    if(map[ch]) return map[ch];
    if(c === 127) return '%T';
    if(c >= 97 && c <= 122) return '+' + A[c - 97];
    return ch;
  }
  function code39(text, o){
    o = o || {};
    if(!text) fail('Enter some text to encode.');
    var data = '', i;
    if(o.extended){
      for(i = 0; i < text.length; i++){ if(text.charCodeAt(i) > 127) fail('Full ASCII mode cannot encode “' + text[i] + '”.'); data += c39ext(text[i]); }
    } else {
      data = text.toUpperCase();
      for(i = 0; i < data.length; i++) if(C39SET.indexOf(data[i]) < 0) fail('Code 39 supports 0–9, A–Z, space and - . $ / + %. “' + text[i] + '” is not allowed (tick “Full ASCII” to allow lowercase and symbols).');
    }
    var shown = text, full = data;
    if(o.check){ var s = 0; for(i = 0; i < data.length; i++) s += C39SET.indexOf(data[i]); var cd = C39SET[s % 43]; full += cd; shown += (o.extended ? '' : '') + cd; }
    var mods = '', all = '*' + full + '*';
    for(i = 0; i < all.length; i++){ mods += nw(C39[all[i]], 1, 3); if(i < all.length - 1) mods += '0'; }
    return {mods:mods, quiet:10, text:o.check ? text + ' [' + full.slice(-1) + ']' : text, kind:'plain'};
  }

  /* ---- Codabar ---- */
  var CBAR = {'0':'nnnnnww','1':'nnnnwwn','2':'nnnwnnw','3':'wwnnnnn','4':'nnwnnwn','5':'wnnnnwn','6':'nwnnnnw','7':'nwnnwnn','8':'nwwnnnn','9':'wnnwnnn','-':'nnnwwnn','$':'nnwwnnn',':':'wnnnwnw','/':'wnwnnnw','.':'wnwnwnn','+':'nnwnwnw','A':'nnwwnwn','B':'nwnwnnw','C':'nnnwnww','D':'nnnwwwn'};
  function codabar(text, o){
    o = o || {};
    if(!text) fail('Enter some digits to encode.');
    for(var i = 0; i < text.length; i++) if('0123456789-$:/.+'.indexOf(text[i]) < 0) fail('Codabar supports 0–9 and - $ : / . + only. “' + text[i] + '” is not allowed.');
    var st = o.start || 'A', sp = o.stop || st, all = st + text + sp, mods = '';
    for(i = 0; i < all.length; i++){ mods += nw(CBAR[all[i]], 1, 3); if(i < all.length - 1) mods += '0'; }
    return {mods:mods, quiet:10, text:st + text + sp, kind:'plain'};
  }

  /* ---- Interleaved 2 of 5 and ITF-14 ---- */
  var ITF = ['nnwwn','wnnnw','nwnnw','wwnnn','nnwnw','wnwnn','nwwnn','nnnww','wnnwn','nwnwn'];
  function itfBody(digits){
    var mods = '1010';
    for(var i = 0; i < digits.length; i += 2){
      var a = ITF[+digits[i]], b = ITF[+digits[i + 1]];
      for(var k = 0; k < 5; k++){ mods += rep('1', a[k] === 'w' ? 3 : 1) + rep('0', b[k] === 'w' ? 3 : 1); }
    }
    return mods + '11101';
  }
  function itf(text, o){
    o = o || {};
    digitsOnly(text, 'Interleaved 2 of 5');
    if(text.length % 2){ if(o.pad) text = '0' + text; else fail('Interleaved 2 of 5 needs an even number of digits (' + text.length + ' entered). Add a leading 0, or tick “Pad with a leading zero”.'); }
    return {mods:itfBody(text), quiet:10, text:text, kind:'plain'};
  }
  function gtinCheck(d13){ var s = 0; for(var i = 0; i < d13.length; i++) s += +d13[i] * (((d13.length - i) % 2) ? 3 : 1); return (10 - s % 10) % 10; }
  function itf14(text){
    digitsOnly(text, 'ITF-14');
    if(text.length === 13) text += gtinCheck(text);
    else if(text.length === 14){ var cd = gtinCheck(text.slice(0, 13)); if(+text[13] !== cd) fail('Check digit mismatch: the last digit should be ' + cd + ' for these 13 digits.'); }
    else fail('ITF-14 needs 13 digits (the check digit is added for you) or 14 digits. You entered ' + text.length + '.');
    return {mods:itfBody(text), quiet:10, text:text, kind:'itf14', bearer:true};
  }

  /* ---- EAN / UPC family ---- */
  var L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
  var R = L.map(function(s){ return s.replace(/[01]/g, function(b){ return b === '1' ? '0' : '1'; }); });
  var G = R.map(function(s){ return s.split('').reverse().join(''); });
  var EAN_PAR = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  var UPCE_PAR = ['EEEOOO','EEOEOO','EEOOEO','EEOOOE','EOEEOO','EOOEEO','EOOOEE','EOEOEO','EOEOOE','EOOEOE'];
  function checkFor(d, firstWeight3){ var s = 0; for(var i = 0; i < d.length; i++){ var w3 = firstWeight3 ? i % 2 === 0 : i % 2 === 1; s += +d[i] * (w3 ? 3 : 1); } return (10 - s % 10) % 10; }
  function fixCheck(text, bodyLen, firstWeight3, name){
    digitsOnly(text, name);
    if(text.length === bodyLen) return text + checkFor(text, firstWeight3);
    if(text.length === bodyLen + 1){ var cd = checkFor(text.slice(0, bodyLen), firstWeight3); if(+text[bodyLen] !== cd) fail('Check digit mismatch: the last digit should be ' + cd + '. Enter just the first ' + bodyLen + ' digits and it is added for you.'); return text; }
    fail(name + ' needs ' + bodyLen + ' digits (the check digit is added for you) or ' + (bodyLen + 1) + ' with the check digit. You entered ' + text.length + '.');
  }
  function addon(text){
    digitsOnly(text, 'The add-on');
    var mods = '1011', i, par, pat;
    if(text.length === 2){ par = ['LL','LG','GL','GG'][+text % 4]; }
    else if(text.length === 5){
      var s = 3 * (+text[0] + +text[2] + +text[4]) + 9 * (+text[1] + +text[3]);
      par = ['GGLLL','GLGLL','GLLGL','GLLLG','LGGLL','LLGGL','LLLGG','LGLGL','LGLLG','LLGLG'][s % 10];
    } else fail('The add-on must be 2 or 5 digits (e.g. a 5-digit price code on books).');
    for(i = 0; i < text.length; i++){ pat = par[i] === 'L' ? L[+text[i]] : G[+text[i]]; mods += pat + (i < text.length - 1 ? '01' : ''); }
    return mods;
  }
  function withAddon(res, add){
    if(!add) return res;
    res.addon = add; res.addonMods = addon(add); return res;
  }
  function ean13(text, addOn){
    var d = fixCheck(text, 12, false, 'EAN-13'), par = EAN_PAR[+d[0]], mods = '101', i;
    for(i = 1; i <= 6; i++) mods += (par[i - 1] === 'L' ? L : G)[+d[i]];
    mods += '01010';
    for(i = 7; i <= 12; i++) mods += R[+d[i]];
    mods += '101';
    return withAddon({mods:mods, quiet:11, text:d, kind:'ean13', digits:d}, addOn);
  }
  function ean8(text){
    var d = fixCheck(text, 7, true, 'EAN-8'), mods = '101', i;
    for(i = 0; i < 4; i++) mods += L[+d[i]];
    mods += '01010';
    for(i = 4; i < 8; i++) mods += R[+d[i]];
    return {mods:mods + '101', quiet:7, text:d, kind:'ean8', digits:d};
  }
  function upcA(text, addOn){
    var d = fixCheck(text, 11, true, 'UPC-A'), mods = '101', i;
    for(i = 0; i < 6; i++) mods += L[+d[i]];
    mods += '01010';
    for(i = 6; i < 12; i++) mods += R[+d[i]];
    return withAddon({mods:mods + '101', quiet:9, text:d, kind:'upca', digits:d}, addOn);
  }
  function upcEExpand(e6, ns){
    var d = e6.split(''), last = +d[5], a;
    if(last <= 2) a = d[0] + d[1] + d[5] + '0000' + d[2] + d[3] + d[4];
    else if(last === 3) a = d[0] + d[1] + d[2] + '00000' + d[3] + d[4];
    else if(last === 4) a = d[0] + d[1] + d[2] + d[3] + '00000' + d[4];
    else a = d[0] + d[1] + d[2] + d[3] + d[4] + '0000' + d[5];
    return String(ns) + a;
  }
  function upcECompress(a11){
    var m = a11.slice(1, 6), p = a11.slice(6, 11), ns = a11[0];
    if(ns !== '0' && ns !== '1') return null;
    if(/^[012]00$/.test(m.slice(2)) && p.slice(0, 2) === '00') return m.slice(0, 2) + p.slice(2) + m[2];
    if(m.slice(3) === '00' && p.slice(0, 3) === '000') return m.slice(0, 3) + p.slice(3) + '3';
    if(m[4] === '0' && p.slice(0, 4) === '0000') return m.slice(0, 4) + p[4] + '4';
    if(p.slice(0, 4) === '0000' && +p[4] >= 5) return m + p[4];
    return null;
  }
  function upcE(text){
    digitsOnly(text, 'UPC-E');
    var ns = 0, e6, cd;
    if(text.length === 11 || text.length === 12){
      var a11 = text.slice(0, 11), e = upcECompress(a11);
      if(!e) fail('That UPC-A number cannot be compressed to UPC-E (only manufacturer codes ending in 000, 100, 200, 00 or 0 with matching zero runs can).');
      ns = +a11[0]; e6 = e; cd = checkFor(a11, true);
      if(text.length === 12 && +text[11] !== cd) fail('Check digit mismatch: the last digit should be ' + cd + '.');
    } else if(text.length === 6){ e6 = text; cd = checkFor(upcEExpand(e6, 0), true); }
    else if(text.length === 7 || text.length === 8){
      if(text[0] !== '0' && text[0] !== '1') fail('UPC-E numbers start with 0 or 1.');
      ns = +text[0]; e6 = text.slice(1, 7); cd = checkFor(upcEExpand(e6, ns), true);
      if(text.length === 8 && +text[7] !== cd) fail('Check digit mismatch: the last digit should be ' + cd + '.');
    } else fail('UPC-E needs 6, 7 or 8 digits (or a compressible 11/12-digit UPC-A). You entered ' + text.length + '.');
    var par = UPCE_PAR[cd], mods = '101', i;
    if(ns === 1) par = par.replace(/[EO]/g, function(c){ return c === 'E' ? 'O' : 'E'; });
    for(i = 0; i < 6; i++) mods += (par[i] === 'O' ? L : G)[+e6[i]];
    return {mods:mods + '010101', quiet:9, text:ns + e6 + cd, kind:'upce', digits:ns + e6 + cd};
  }
  function isbn(text, addOn){
    var t = text.replace(/[\s-]/g, '').toUpperCase();
    if(/^\d{9}[\dX]$/.test(t)){
      var s = 0; for(var i = 0; i < 9; i++) s += (10 - i) * +t[i];
      s += t[9] === 'X' ? 10 : +t[9];
      if(s % 11) fail('That ISBN-10 has an invalid check digit.');
      t = '978' + t.slice(0, 9);
    } else if(/^97[89]\d{10}$/.test(t)) { /* ok */ }
    else if(/^97[89]\d{9}$/.test(t)) { /* 12 digits, check added */ }
    else fail('Enter an ISBN-10 or ISBN-13 (hyphens are fine), e.g. 978-0-306-40615-7.');
    var r = ean13(t, addOn); r.text = r.digits; return r;
  }

  /* ---- MSI Plessey ---- */
  function msi(text, o){
    o = o || {};
    digitsOnly(text, 'MSI');
    var d = text;
    if(o.check !== false){
      var odd = '', even = 0, i, k = 0;
      for(i = d.length - 1; i >= 0; i--, k++){ if(k % 2 === 0) odd = d[i] + odd; else even += +d[i]; }
      var dbl = String(+odd * 2), s = even; for(i = 0; i < dbl.length; i++) s += +dbl[i];
      d += (10 - s % 10) % 10;
    }
    var mods = '110';
    for(var j = 0; j < d.length; j++){ var bits = ('0000' + (+d[j]).toString(2)).slice(-4); for(var b = 0; b < 4; b++) mods += bits[b] === '1' ? '110' : '100'; }
    return {mods:mods + '1001', quiet:12, text:d, kind:'plain'};
  }

  /* ---- Pharmacode ---- */
  function pharmacode(text){
    digitsOnly(text, 'Pharmacode');
    var n = +text;
    if(n < 3 || n > 131070) fail('Pharmacode numbers run from 3 to 131070.');
    var bars = [];
    while(n > 0){ if(n % 2){ bars.push(1); n = (n - 1) / 2; } else { bars.push(3); n = (n - 2) / 2; } }
    bars.reverse();
    return {mods:bars.map(function(w){ return rep('1', w); }).join('00'), quiet:6, text:text, kind:'plain'};
  }

  var FORMATS = {
    code128:  {label:'Code 128',          group:'General purpose', sample:'Hello-2025', hint:'Any ASCII text. The most compact general-purpose barcode; picks the best of subsets A/B/C automatically.'},
    code39:   {label:'Code 39',           group:'General purpose', sample:'CODE-39', hint:'Capital letters, digits, space and - . $ / + %. Tick Full ASCII for lowercase and symbols.'},
    ean13:    {label:'EAN-13',            group:'Retail', sample:'590123412345', hint:'12 digits; the 13th (check) digit is added for you. Used on products worldwide.'},
    ean8:     {label:'EAN-8',             group:'Retail', sample:'9638507', hint:'7 digits plus an automatic check digit. For small packages.'},
    upca:     {label:'UPC-A',             group:'Retail', sample:'03600029145', hint:'11 digits plus an automatic check digit. Used on products in the US and Canada.'},
    upce:     {label:'UPC-E',             group:'Retail', sample:'0123456', hint:'6–8 digits, or an 11/12-digit UPC-A that can be shortened. Compact UPC for small packages.'},
    isbn:     {label:'ISBN-13 (books)',   group:'Retail', sample:'978-0-306-40615-7', hint:'ISBN-10 or ISBN-13, hyphens allowed. Add a 5-digit price add-on if you need one.'},
    itf14:    {label:'ITF-14 (cartons)',  group:'Logistics', sample:'1234567890123', hint:'13 digits plus an automatic check digit, with the standard bearer frame, for shipping cartons.'},
    itf:      {label:'Interleaved 2 of 5',group:'Logistics', sample:'12345670', hint:'Digits only, in pairs. Dense and common in warehouses.'},
    codabar:  {label:'Codabar',           group:'Logistics', sample:'123456', hint:'Digits and - $ : / . + with start/stop letters A–D. Libraries, blood banks, couriers.'},
    msi:      {label:'MSI Plessey',       group:'Logistics', sample:'123456', hint:'Digits with an optional Mod-10 check digit. Shelf labels and inventory.'},
    pharma:   {label:'Pharmacode',        group:'Logistics', sample:'1234', hint:'A number from 3 to 131070. Used on pharmaceutical packaging.'}
  };
  function encode(format, text, o){
    o = o || {}; text = String(text == null ? '' : text);
    switch(format){
      case 'code128': return code128(text, o.sub);
      case 'code39': return code39(text, o);
      case 'ean13': return ean13(text.replace(/\s/g, ''), o.addon);
      case 'ean8': return ean8(text.replace(/\s/g, ''));
      case 'upca': return upcA(text.replace(/\s/g, ''), o.addon);
      case 'upce': return upcE(text.replace(/\s/g, ''));
      case 'isbn': return isbn(text, o.addon);
      case 'itf14': return itf14(text.replace(/\s/g, ''));
      case 'itf': return itf(text.replace(/\s/g, ''), o);
      case 'codabar': return codabar(text, o);
      case 'msi': return msi(text.replace(/\s/g, ''), o);
      case 'pharma': return pharmacode(text.replace(/\s/g, ''));
    }
    fail('Unknown barcode format.');
  }
  return {encode:encode, FORMATS:FORMATS};
})();

/* ---------------- Barcode generator ---------------- */
function mountBarcodeGenerator(container){
  mountEmbed(container, 'TOOL / BARCODE GENERATOR', function(body){
    var FMT = BARCODE.FORMATS, groups = {};
    Object.keys(FMT).forEach(function(k){ (groups[FMT[k].group] = groups[FMT[k].group] || []).push(k); });
    var FONTS = {sans:"Geist, system-ui, Arial, sans-serif", mono:"ui-monospace, SFMono-Regular, Menlo, Consolas, monospace", serif:"Georgia, 'Times New Roman', serif", narrow:"'Arial Narrow', 'Roboto Condensed', Arial, sans-serif"};
    var RANDOM_LEN = {ean13:12, ean8:7, upca:11, upce:6, isbn:12, itf14:13, itf:10, codabar:8, msi:8, pharma:4};
    function opt(v, l, sel){ return '<option value="' + v + '"' + (sel ? ' selected' : '') + '>' + l + '</option>'; }
    body.innerHTML =
      '<div class="qr-layout bc">' +
        '<div class="qr-form">' +
          '<div class="field"><label for="bc-format">Barcode type</label><select id="bc-format">' + Object.keys(groups).map(function(g){ return '<optgroup label="' + g + '">' + groups[g].map(function(k){ return opt(k, FMT[k].label, k === 'code128'); }).join('') + '</optgroup>'; }).join('') + '</select><p class="hint" id="bc-hint"></p></div>' +
          '<div class="field"><div class="bc-labelrow"><label for="bc-value" id="bc-vlabel">Value</label><label class="bc-inline"><input type="checkbox" id="bc-batch"> Batch (one per line)</label></div>' +
            '<textarea id="bc-value" rows="1" spellcheck="false" autocomplete="off" placeholder="Type or paste the value"></textarea>' +
            '<div class="tool-row"><button class="game-btn secondary" type="button" id="bc-sample">Sample</button><button class="game-btn secondary" type="button" id="bc-random">Random</button><span class="hint" id="bc-check"></span></div></div>' +
          '<div class="tool-grid two" id="bc-specific">' +
            '<div class="field" data-f="code128"><label for="bc-sub">Character set</label><select id="bc-sub">' + opt('auto', 'Auto (smallest)', true) + opt('A', 'Set A (capitals, control)') + opt('B', 'Set B (upper and lower case)') + opt('C', 'Set C (digit pairs)') + '</select></div>' +
            '<div class="field" data-f="code39"><label>Code 39 options</label><label class="bc-inline"><input type="checkbox" id="bc-c39ext"> Full ASCII</label><label class="bc-inline"><input type="checkbox" id="bc-c39chk"> Add check character</label></div>' +
            '<div class="field" data-f="codabar"><label for="bc-cbs">Start / stop letters</label><div class="tool-row"><select id="bc-cbs">' + opt('A', 'A', true) + opt('B', 'B') + opt('C', 'C') + opt('D', 'D') + '</select><select id="bc-cbe" aria-label="Stop letter">' + opt('A', 'A', true) + opt('B', 'B') + opt('C', 'C') + opt('D', 'D') + '</select></div></div>' +
            '<div class="field" data-f="itf"><label>Interleaved 2 of 5</label><label class="bc-inline"><input type="checkbox" id="bc-itfpad" checked> Pad with a leading zero if odd</label></div>' +
            '<div class="field" data-f="msi"><label>MSI options</label><label class="bc-inline"><input type="checkbox" id="bc-msichk" checked> Add Mod-10 check digit</label></div>' +
            '<div class="field" data-f="itf14"><label>ITF-14</label><label class="bc-inline"><input type="checkbox" id="bc-bearer" checked> Bearer frame</label></div>' +
            '<div class="field" data-f="ean13 upca isbn"><label for="bc-addon">Add-on digits (optional)</label><input id="bc-addon" inputmode="numeric" maxlength="5" placeholder="2 or 5 digits" autocomplete="off"></div>' +
          '</div>' +
          '<div class="qr-opts">' +
            '<div class="tool-grid two"><div class="field"><label for="bc-fg">Bars</label><input id="bc-fg" type="color" class="big" value="#000000"></div><div class="field"><label for="bc-bg">Background</label><input id="bc-bg" type="color" class="big" value="#ffffff"></div></div>' +
            '<div class="tool-row"><label class="bc-inline"><input type="checkbox" id="bc-trans"> Transparent background</label><label class="bc-inline"><input type="checkbox" id="bc-text" checked> Show text under bars</label></div>' +
            '<div class="tool-grid two">' +
              '<div class="field"><label for="bc-mw">Bar width <span id="bc-mwv">2</span> px</label><input id="bc-mw" type="range" min="1" max="8" step="0.5" value="2"></div>' +
              '<div class="field"><label for="bc-h">Bar height <span id="bc-hv">100</span> px</label><input id="bc-h" type="range" min="30" max="300" step="5" value="100"></div>' +
              '<div class="field"><label for="bc-margin">Margin <span id="bc-mv">12</span> px</label><input id="bc-margin" type="range" min="0" max="60" value="12"></div>' +
              '<div class="field"><label for="bc-fs">Text size <span id="bc-fv">14</span> px</label><input id="bc-fs" type="range" min="8" max="36" value="14"></div>' +
              '<div class="field"><label for="bc-font">Text font</label><select id="bc-font">' + opt('sans', 'Sans-serif', true) + opt('mono', 'Monospace') + opt('serif', 'Serif') + opt('narrow', 'Condensed') + '</select></div>' +
              '<div class="field"><label for="bc-rot">Rotation</label><select id="bc-rot">' + opt('0', 'None', true) + opt('90', '90°') + opt('180', '180°') + opt('270', '270°') + '</select></div>' +
            '</div>' +
            '<div class="field"><label for="bc-label">Custom text under the bars (optional)</label><input id="bc-label" placeholder="Leave empty to show the encoded value" autocomplete="off"></div>' +
            '<div class="field"><label for="bc-scale">PNG download size</label><select id="bc-scale">' + opt('1', '1× (as shown)') + opt('2', '2×') + opt('3', '3× (print quality)', true) + opt('4', '4×') + opt('6', '6×') + '</select></div>' +
          '</div>' +
        '</div>' +
        '<div class="qr-out">' +
          '<div class="qr-preview bc-preview" id="bc-preview"><canvas id="bc-canvas" aria-label="Barcode preview"></canvas></div>' +
          '<div class="bc-batchgrid" id="bc-grid" hidden></div>' +
          '<p class="err-text" id="bc-err" role="alert"></p><p class="hint" id="bc-info"></p><p class="hint" id="bc-warn"></p>' +
          '<div class="tool-row" style="justify-content:center"><button class="game-btn" id="bc-png" type="button">Download PNG</button><button class="game-btn secondary" id="bc-svg" type="button">Download SVG</button><button class="game-btn secondary" id="bc-copy" type="button">Copy image</button></div>' +
          '<div class="tool-row" style="justify-content:center" id="bc-batchbtns" hidden><button class="game-btn secondary" id="bc-zip" type="button">All as ZIP (PNG)</button><button class="game-btn secondary" id="bc-zipsvg" type="button">All as ZIP (SVG)</button><button class="game-btn secondary" id="bc-sheet" type="button">Contact sheet (PNG)</button></div>' +
          '<div class="qr-save"><div class="field"><label for="bc-name">Save to your library</label><input id="bc-name" maxlength="60" placeholder="Name it, e.g. Shelf label A12" autocomplete="off" data-nopersist></div>' +
            '<div class="tool-row" style="justify-content:center"><button class="game-btn" id="bc-savebtn" type="button">Save to library</button><button class="game-btn secondary" id="bc-saveas" type="button" hidden>Save as new</button><button class="game-btn secondary" id="bc-stopedit" type="button" hidden>Stop editing</button></div>' +
            '<p class="hint" id="bc-editing" role="status"></p></div>' +
        '</div>' +
      '</div>' +
      '<section class="qr-lib" aria-labelledby="bc-lib-h"><div class="qr-lib-head"><h3 id="bc-lib-h">Saved barcodes <span id="bc-libcount"></span></h3><span class="hint">Stored in this browser only.</span></div><div class="qr-grid" id="bc-libgrid"></div></section>';
    var $ = function(s){ return body.querySelector(s); }, V = function(id){ return $('#' + id).value; }, C = function(id){ return $('#' + id).checked; };
    var cur = null, items = [];

    function options(){
      var f = V('bc-format'), o = {};
      if(f === 'code128') o.sub = V('bc-sub');
      if(f === 'code39'){ o.extended = C('bc-c39ext'); o.check = C('bc-c39chk'); }
      if(f === 'codabar'){ o.start = V('bc-cbs'); o.stop = V('bc-cbe'); }
      if(f === 'itf') o.pad = C('bc-itfpad');
      if(f === 'msi') o.check = C('bc-msichk');
      if(f === 'ean13' || f === 'upca' || f === 'isbn') o.addon = V('bc-addon').replace(/\s/g, '');
      return o;
    }
    function style(){
      return {mw:+V('bc-mw'), h:+V('bc-h'), margin:+V('bc-margin'), fs:+V('bc-fs'), text:C('bc-text'), font:FONTS[V('bc-font')], fg:V('bc-fg'), bg:V('bc-bg'), trans:C('bc-trans'), rot:+V('bc-rot'), bearer:C('bc-bearer'), label:V('bc-label').trim()};
    }
    var C2 = document.createElement('canvas').getContext('2d');
    function textW(s, size, font){ C2.font = size + 'px ' + font; return C2.measureText(s).width; }

    /* geometry in CSS px: bars, text and (for rotation) the final size */
    function layout(res, st){
      var mw = st.mw, M = st.margin, kind = res.kind, retail = /^(ean13|ean8|upca|upce)$/.test(kind), fs = st.fs;
      var tb = st.text ? Math.ceil(fs * 1.2) + (retail ? 2 : 6) : 0, bearer = (res.bearer && st.bearer) ? Math.max(2, Math.round(mw * 4)) : 0;
      var topPad = (res.addon && st.text) ? fs + 6 : 0, quiet = res.quiet * mw;
      var mainW = res.mods.length * mw, gap = res.addon ? Math.max(9 * mw, fs * 0.9 + 6) : 0, addW = res.addon ? res.addonMods.length * mw : 0;
      var W = M * 2 + bearer * 2 + quiet * 2 + mainW + (res.addon ? gap + addW : 0);
      var x0 = M + bearer + quiet, y0 = M + bearer + topPad, H = st.h;
      var barH = retail ? H : H, totalH = M * 2 + bearer * 2 + topPad + (retail ? H : H + tb);
      var guards = {}, i;
      function mark(a, b){ for(i = a; i < b; i++) guards[i] = 1; }
      if(retail && st.text){
        if(kind === 'ean13'){ mark(0, 3); mark(45, 50); mark(92, 95); }
        else if(kind === 'ean8'){ mark(0, 3); mark(31, 36); mark(64, 67); }
        else if(kind === 'upca'){ mark(0, 10); mark(45, 50); mark(85, 95); }
        else if(kind === 'upce'){ mark(0, 3); mark(45, 51); }
      }
      var rects = [], r = res.mods, k = 0, textRect = null;
      while(k < r.length){
        if(r[k] === '1'){
          var j = k, g = false; while(j < r.length && r[j] === '1'){ if(guards[j]) g = true; j++; }
          var bh = (retail && st.text && !g) ? H - tb : H;
          // a run can mix guard and normal modules only at the edges; split by module for exactness
          if(retail && st.text){ for(var m = k; m < j; m++){ var gh = guards[m] ? H : H - tb; if(rects.length && rects[rects.length - 1].m === m - 1 && rects[rects.length - 1].h === gh){ rects[rects.length - 1].w += mw; rects[rects.length - 1].m = m; } else rects.push({x:x0 + m * mw, y:y0, w:mw, h:gh, m:m}); } }
          else rects.push({x:x0 + k * mw, y:y0, w:(j - k) * mw, h:bh});
          k = j;
        } else k++;
      }
      if(res.addon){
        var ax = x0 + mainW + gap, ar = res.addonMods; k = 0;
        while(k < ar.length){ if(ar[k] === '1'){ var j2 = k; while(j2 < ar.length && ar[j2] === '1') j2++; rects.push({x:ax + k * mw, y:y0, w:(j2 - k) * mw, h:retail ? H - tb : H}); k = j2; } else k++; }
      }
      var texts = [];
      if(st.text){
        var by = y0 + (retail ? H : H + tb) - (retail ? 2 : 5);                 // text baseline
        var label = st.label;
        function spread(str, from, to){ var n = str.length, span = (to - from) / n; for(var q = 0; q < n; q++) texts.push({s:str[q], x:from + (q + 0.5) * span, y:by, a:'middle'}); }
        if(label){ texts.push({s:label, x:x0 + mainW / 2, y:by, a:'middle', fit:mainW + quiet}); }
        else if(retail){
          var d = res.digits;
          if(kind === 'ean13'){ texts.push({s:d[0], x:x0 - 2 * mw, y:by, a:'end'}); spread(d.slice(1, 7), x0 + 3 * mw, x0 + 45 * mw); spread(d.slice(7), x0 + 50 * mw, x0 + 92 * mw); }
          else if(kind === 'ean8'){ spread(d.slice(0, 4), x0 + 3 * mw, x0 + 31 * mw); spread(d.slice(4), x0 + 36 * mw, x0 + 64 * mw); }
          else if(kind === 'upca'){ texts.push({s:d[0], x:x0 - 2 * mw, y:by, a:'end'}); spread(d.slice(1, 6), x0 + 10 * mw, x0 + 45 * mw); spread(d.slice(6, 11), x0 + 50 * mw, x0 + 85 * mw); texts.push({s:d[11], x:x0 + mainW + 2 * mw, y:by, a:'start'}); }
          else if(kind === 'upce'){ texts.push({s:d[0], x:x0 - 2 * mw, y:by, a:'end'}); spread(d.slice(1, 7), x0 + 3 * mw, x0 + 45 * mw); texts.push({s:d[7], x:x0 + mainW + 2 * mw, y:by, a:'start'}); }
        } else texts.push({s:res.text, x:x0 + mainW / 2, y:by, a:'middle', fit:mainW + quiet * 1.6});
        if(res.addon) { var ax2 = x0 + mainW + gap; texts.push({s:res.addon, x:ax2 + addW / 2, y:y0 - 4, a:'middle'}); }
      }
      var frame = null;
      if(bearer) frame = {x:M, y:M, w:W - 2 * M, h:totalH - 2 * M, t:bearer};
      return {W:W, H:totalH, rects:rects, texts:texts, frame:frame, st:st};
    }
    function fitSize(t, st){ if(t.fit){ var w = textW(t.s, st.fs, st.font); if(w > t.fit) return Math.max(6, st.fs * t.fit / w); } return st.fs; }
    function rotDims(L){ return (L.st.rot % 180) ? {W:L.H, H:L.W} : {W:L.W, H:L.H}; }

    function drawLayout(cv, L, scale){
      var rd = rotDims(L), st = L.st, s = scale || 1;
      cv.width = Math.round(rd.W * s); cv.height = Math.round(rd.H * s);
      var g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
      if(!st.trans){ g.fillStyle = st.bg; g.fillRect(0, 0, cv.width, cv.height); }
      g.save();
      if(st.rot === 90){ g.translate(cv.width, 0); g.rotate(Math.PI / 2); } else if(st.rot === 180){ g.translate(cv.width, cv.height); g.rotate(Math.PI); } else if(st.rot === 270){ g.translate(0, cv.height); g.rotate(-Math.PI / 2); }
      g.fillStyle = st.fg;
      L.rects.forEach(function(r){ var x1 = Math.round(r.x * s), x2 = Math.round((r.x + r.w) * s), y1 = Math.round(r.y * s), y2 = Math.round((r.y + r.h) * s); g.fillRect(x1, y1, Math.max(1, x2 - x1), y2 - y1); });
      if(L.frame){ var f = L.frame, t = f.t * s; g.fillRect(f.x * s, f.y * s, f.w * s, t); g.fillRect(f.x * s, (f.y + f.h) * s - t, f.w * s, t); g.fillRect(f.x * s, f.y * s, t, f.h * s); g.fillRect((f.x + f.w) * s - t, f.y * s, t, f.h * s); }
      g.textBaseline = 'alphabetic';
      L.texts.forEach(function(t){ var size = fitSize(t, st); g.font = (size * s) + 'px ' + st.font; g.textAlign = t.a === 'middle' ? 'center' : t.a; g.fillText(t.s, t.x * s, t.y * s); });
      g.restore();
    }
    function xmlEsc(x){ return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function layoutSvg(L){
      var st = L.st, rd = rotDims(L), n = function(v){ return +v.toFixed(3); };
      var d = L.rects.map(function(r){ return 'M' + n(r.x) + ' ' + n(r.y) + 'h' + n(r.w) + 'v' + n(r.h) + 'h' + n(-r.w) + 'z'; }).join('');
      if(L.frame){ var f = L.frame; d += 'M' + n(f.x) + ' ' + n(f.y) + 'h' + n(f.w) + 'v' + n(f.t) + 'h' + n(-f.w) + 'zM' + n(f.x) + ' ' + n(f.y + f.h - f.t) + 'h' + n(f.w) + 'v' + n(f.t) + 'h' + n(-f.w) + 'zM' + n(f.x) + ' ' + n(f.y) + 'h' + n(f.t) + 'v' + n(f.h) + 'h' + n(-f.t) + 'zM' + n(f.x + f.w - f.t) + ' ' + n(f.y) + 'h' + n(f.t) + 'v' + n(f.h) + 'h' + n(-f.t) + 'z'; }
      var tr = st.rot === 90 ? ' transform="translate(' + n(rd.W) + ' 0) rotate(90)"' : st.rot === 180 ? ' transform="translate(' + n(rd.W) + ' ' + n(rd.H) + ') rotate(180)"' : st.rot === 270 ? ' transform="translate(0 ' + n(rd.H) + ') rotate(270)"' : '';
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + n(rd.W) + '" height="' + n(rd.H) + '" viewBox="0 0 ' + n(rd.W) + ' ' + n(rd.H) + '">';
      if(!st.trans) svg += '<rect width="100%" height="100%" fill="' + xmlEsc(st.bg) + '"/>';
      svg += '<g' + tr + '><path d="' + d + '" fill="' + xmlEsc(st.fg) + '"/>';
      L.texts.forEach(function(t){ svg += '<text x="' + n(t.x) + '" y="' + n(t.y) + '" font-size="' + n(fitSize(t, st)) + '" font-family="' + xmlEsc(st.font) + '" text-anchor="' + t.a + '" fill="' + xmlEsc(st.fg) + '">' + xmlEsc(t.s) + '</text>'; });
      return svg + '</g></svg>';
    }
    function lum(hex){ var c = [1, 3, 5].map(function(i){ var v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
    function contrast(a, b){ var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

    function update(){
      var f = V('bc-format'), st = style(), batch = C('bc-batch');
      $('#bc-hint').textContent = FMT[f].hint;
      body.querySelectorAll('#bc-specific [data-f]').forEach(function(e){ e.hidden = e.getAttribute('data-f').split(' ').indexOf(f) < 0; });
      $('#bc-mwv').textContent = V('bc-mw'); $('#bc-hv').textContent = V('bc-h'); $('#bc-mv').textContent = V('bc-margin'); $('#bc-fv').textContent = V('bc-fs');
      $('#bc-value').rows = batch ? 6 : 1;
      $('#bc-vlabel').textContent = batch ? 'Values (one barcode per line, up to 100)' : 'Value';
      $('#bc-bg').disabled = st.trans;
      var lines = (batch ? V('bc-value').split(/\r?\n/) : [V('bc-value')]).map(function(s){ return s.trim(); }).filter(function(s, i, a){ return s || (!batch && i === 0); }).slice(0, 100);
      var o = options(), errs = [];
      items = [];
      lines.forEach(function(t, idx){
        try{ var res = BARCODE.encode(f, t, o); items.push({value:t, res:res, L:layout(res, st)}); }
        catch(e){ if(e.user) errs.push(batch ? 'Line ' + (idx + 1) + ': ' + e.message : e.message); else throw e; }
      });
      cur = items[0] || null;
      $('#bc-err').textContent = errs.slice(0, 3).join('  ') + (errs.length > 3 ? '  (+' + (errs.length - 3) + ' more)' : '');
      var cv = $('#bc-canvas');
      $('#bc-grid').hidden = !batch; $('#bc-batchbtns').hidden = !batch || !items.length; $('#bc-preview').hidden = batch && items.length > 1;
      if(cur){
        drawLayout(cv, cur.L, Math.min(2, Math.max(1, 520 / Math.max(cur.L.W, cur.L.H))) * (window.devicePixelRatio > 1 ? 1 : 1));
        cv.style.width = Math.min(rotDims(cur.L).W, 520) + 'px'; cv.style.height = 'auto';
        var rd = rotDims(cur.L), mmw = rd.W / 96 * 25.4;
        $('#bc-info').textContent = (batch && items.length > 1 ? items.length + ' barcodes · first: ' : '') + (cur.res.text !== cur.value && !batch ? 'Encodes ' + cur.res.text + ' · ' : '') + Math.round(rd.W) + ' × ' + Math.round(rd.H) + ' px (≈ ' + mmw.toFixed(0) + ' × ' + (rd.H / 96 * 25.4).toFixed(0) + ' mm at 96 dpi)';
        var ci = $('#bc-check'); ci.textContent = /^(ean13|ean8|upca|isbn|itf14)$/.test(f) && cur.res.digits ? 'Check digit: ' + cur.res.digits.slice(-1) : (f === 'itf14' ? 'Check digit: ' + cur.res.text.slice(-1) : '');
      } else {
        cv.width = 2; cv.height = 2; cv.style.width = '0px'; $('#bc-info').textContent = ''; $('#bc-check').textContent = '';
      }
      var warn = [], cr = st.trans ? 21 : contrast(st.fg, st.bg);
      if(cr < 3) warn.push('Low contrast: this may not scan. Use dark bars on a light background.');
      else if(!st.trans && lum(st.fg) > lum(st.bg)) warn.push('Light bars on a dark background are unreliable for many scanners.');
      if(cur && st.mw < 1.5) warn.push('Very thin bars; use at least 2 px per bar if you will print this small.');
      $('#bc-warn').textContent = warn.join(' ');
      if(batch){
        var grid = $('#bc-grid'); grid.textContent = '';
        items.slice(0, 48).forEach(function(it){
          var cell = document.createElement('figure'), c = document.createElement('canvas'); drawLayout(c, it.L, 1);
          c.style.width = '100%'; c.style.height = 'auto';
          var cap = document.createElement('figcaption'); cap.textContent = it.value; cell.appendChild(c); cell.appendChild(cap); grid.appendChild(cell);
        });
        if(items.length > 48){ var more = document.createElement('p'); more.className = 'hint'; more.textContent = 'Showing 48 of ' + items.length + '. Downloads include all of them.'; grid.appendChild(more); }
      }
    }
    function fileBase(it){ return (it.value || 'barcode').replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').slice(0, 40) || 'barcode'; }
    function pngBlob(it, scale, cb){ var c = document.createElement('canvas'); drawLayout(c, it.L, scale); c.toBlob(cb, 'image/png'); }
    function scaleNow(){ return +V('bc-scale') || 3; }
    $('#bc-png').addEventListener('click', function(){ if(!cur){ notify('Fix the value first.', 'warn'); return; } pngBlob(cur, scaleNow(), function(b){ saveBlob(fileBase(cur) + '.png', b); }); });
    $('#bc-svg').addEventListener('click', function(){ if(!cur){ notify('Fix the value first.', 'warn'); return; } saveBlob(fileBase(cur) + '.svg', new Blob([layoutSvg(cur.L)], {type:'image/svg+xml'})); });
    $('#bc-copy').addEventListener('click', function(){
      if(!cur){ notify('Fix the value first.', 'warn'); return; }
      pngBlob(cur, scaleNow(), function(b){
        if(!navigator.clipboard || !window.ClipboardItem){ notify('Copying images isn’t supported in this browser. Use Download PNG.', 'warn'); return; }
        navigator.clipboard.write([new ClipboardItem({'image/png':b})]).then(function(){ notify('Image copied', 'ok'); }, function(){ notify('Copy was blocked. Use Download PNG.', 'warn'); });
      });
    });
    function zipAll(kind){
      var done = 0, files = [], used = {}, enc = new TextEncoder();
      items.forEach(function(it, i){
        var name = fileBase(it), n = used[name] = (used[name] || 0) + 1; if(n > 1) name += '-' + n;
        if(kind === 'svg'){ files.push({name:name + '.svg', data:enc.encode(layoutSvg(it.L))}); if(++done === items.length) finish(); }
        else pngBlob(it, scaleNow(), function(b){ b.arrayBuffer().then(function(ab){ files[i] = {name:name + '.png', data:new Uint8Array(ab)}; if(++done === items.length) finish(); }); });
      });
      function finish(){ saveBlob('barcodes-' + V('bc-format') + '.zip', makeZip(files.filter(Boolean))); }
    }
    $('#bc-zip').addEventListener('click', function(){ if(items.length) zipAll('png'); });
    $('#bc-zipsvg').addEventListener('click', function(){ if(items.length) zipAll('svg'); });
    $('#bc-sheet').addEventListener('click', function(){
      if(!items.length) return;
      var s = 2, cols = Math.min(items.length, 3), pad = 24, cw = 0, ch = 0;
      items.forEach(function(it){ var d = rotDims(it.L); cw = Math.max(cw, d.W); ch = Math.max(ch, d.H); });
      var rows = Math.ceil(items.length / cols), c = document.createElement('canvas'); c.width = (cols * (cw + pad) + pad) * s; c.height = (rows * (ch + pad) + pad) * s;
      var g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
      items.forEach(function(it, i){ var t = document.createElement('canvas'); drawLayout(t, it.L, s); g.drawImage(t, (pad + (i % cols) * (cw + pad)) * s, (pad + Math.floor(i / cols) * (ch + pad)) * s); });
      c.toBlob(function(b){ saveBlob('barcode-sheet.png', b); }, 'image/png');
    });
    $('#bc-sample').addEventListener('click', function(){ $('#bc-value').value = FMT[V('bc-format')].sample; fire(); });
    $('#bc-random').addEventListener('click', function(){
      var f = V('bc-format'), n = RANDOM_LEN[f], s = '', i;
      if(n){ for(i = 0; i < n; i++) s += Math.floor(Math.random() * 10); if(f === 'isbn') s = '978' + s.slice(3); if(f === 'upce') s = '0' + s.slice(1); if(f === 'pharma') s = String(3 + Math.floor(Math.random() * 99990)); }
      else { var ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for(i = 0; i < 10; i++) s += ch[Math.floor(Math.random() * ch.length)]; }
      $('#bc-value').value = s; fire();
    });
    function fire(){ $('#bc-value').dispatchEvent(new Event('input', {bubbles:true})); }
    $('#bc-format').addEventListener('change', function(){ if(!V('bc-value').trim()) $('#bc-value').value = FMT[V('bc-format')].sample; });
    body.addEventListener('input', update); body.addEventListener('change', update);

    /* ---- saved barcodes (IndexedDB on this device, editable later) ---- */
    var editingId = null, library = [], dbq = null;
    function qdb(){
      if(dbq) return dbq;
      dbq = new Promise(function(res, rej){
        if(!window.indexedDB){ rej(new Error('Browser storage is not available')); return; }
        var r = indexedDB.open('vs-barcode-library', 1);
        r.onupgradeneeded = function(){ r.result.createObjectStore('codes', {keyPath:'id'}); };
        r.onsuccess = function(){ res(r.result); }; r.onerror = function(){ rej(r.error); };
      });
      return dbq;
    }
    function qtx(mode, fn){ return qdb().then(function(d){ return new Promise(function(res, rej){ var tx = d.transaction('codes', mode), out; tx.oncomplete = function(){ res(out); }; tx.onerror = tx.onabort = function(){ rej(tx.error || new Error('Storage write failed')); }; fn(tx.objectStore('codes'), function(v){ out = v; }); }); }); }
    function qAll(){ return qtx('readonly', function(s, set){ var r = s.getAll(); r.onsuccess = function(){ set(r.result); }; }); }
    function qPut(rec){ return qtx('readwrite', function(s){ s.put(rec); }); }
    function qDel(id){ return qtx('readwrite', function(s){ s.delete(id); }); }
    function capture(){ var f = {}; body.querySelectorAll('.qr-form input, .qr-form select, .qr-form textarea').forEach(function(e){ if(!e.id) return; f[e.id] = e.type === 'checkbox' ? e.checked : e.value; }); return f; }
    function setEditing(id, name){
      editingId = id; $('#bc-savebtn').textContent = id ? 'Save changes' : 'Save to library'; $('#bc-saveas').hidden = $('#bc-stopedit').hidden = !id;
      $('#bc-editing').textContent = id ? 'Editing “' + name + '”. Change anything, then save.' : '';
    }
    function thumbOf(){ var c = document.createElement('canvas'); drawLayout(c, cur.L, Math.min(1, 220 / cur.L.W)); try{ return c.toDataURL('image/png'); }catch(e){ return ''; } }
    function saveCode(asNew){
      if(!cur){ notify('Fix the value first.', 'warn'); return; }
      var now = Date.now(), name = V('bc-name').trim() || cur.value.slice(0, 40) || 'Untitled barcode', old = !asNew && editingId ? library.filter(function(r){ return r.id === editingId; })[0] : null;
      var rec = {id:old ? old.id : 'bc-' + now.toString(36) + Math.random().toString(36).slice(2, 6), name:name, format:V('bc-format'), sub:cur.value.split(/\r?\n/)[0].slice(0, 40), fields:capture(), thumb:thumbOf(), created:old ? old.created : now, updated:now};
      qPut(rec).then(function(){ setEditing(rec.id, name); $('#bc-name').value = name; notify(old ? 'Changes saved' : 'Saved to your library', 'ok'); return loadLib(); })
        .catch(function(e){ notify('Couldn’t save: ' + (e && e.name === 'QuotaExceededError' ? 'browser storage is full.' : 'browser storage is unavailable.'), 'err'); });
    }
    function loadLib(){ return qAll().then(function(rs){ library = (rs || []).sort(function(a, b){ return b.updated - a.updated; }); drawLib(); }).catch(function(){ library = []; drawLib(true); }); }
    function drawLib(failed){
      var g = $('#bc-libgrid'); g.textContent = ''; $('#bc-libcount').textContent = library.length ? '(' + library.length + ')' : '';
      if(!library.length){ var e = document.createElement('p'); e.className = 'hint'; e.textContent = failed ? 'Saving isn’t available here (browser storage is blocked).' : 'Nothing saved yet. Make a barcode, name it and press “Save to library”.'; g.appendChild(e); return; }
      library.forEach(function(r){
        var card = document.createElement('div'); card.className = 'qr-card' + (r.id === editingId ? ' is-editing' : '');
        var im = document.createElement('img'); im.src = r.thumb; im.alt = 'Barcode: ' + r.name; im.className = 'bc-thumb';
        var nm = document.createElement('b'); nm.textContent = r.name; nm.title = r.name;
        var sub = document.createElement('small'); sub.textContent = (FMT[r.format] ? FMT[r.format].label : 'Barcode') + (r.sub ? ' · ' + r.sub : ''); sub.title = sub.textContent;
        var dt = document.createElement('small'); dt.textContent = 'Updated ' + (function(){ try{ return new Date(r.updated).toLocaleDateString(undefined, {day:'numeric', month:'short', year:'numeric'}); }catch(x){ return ''; } })();
        var row = document.createElement('div'); row.className = 'qr-card-actions';
        function btn(label, cls, fn){ var b = document.createElement('button'); b.type = 'button'; b.className = 'game-btn ' + cls; b.textContent = label; b.setAttribute('aria-label', label + ' ' + r.name); b.addEventListener('click', fn); row.appendChild(b); }
        btn('Edit', '', function(){ editCode(r); });
        btn('Delete', 'secondary', function(){ if(!window.confirm('Delete “' + r.name + '” from your library?')) return; qDel(r.id).then(function(){ if(editingId === r.id) setEditing(null); return loadLib(); }); });
        card.appendChild(im); card.appendChild(nm); card.appendChild(sub); card.appendChild(dt); card.appendChild(row); g.appendChild(card);
      });
    }
    function editCode(r){
      Object.keys(r.fields || {}).forEach(function(id){ var e = $('#' + id); if(!e) return; if(e.type === 'checkbox') e.checked = !!r.fields[id]; else e.value = r.fields[id]; e.dispatchEvent(new Event('input', {bubbles:true})); });
      $('#bc-name').value = r.name; setEditing(r.id, r.name); update(); drawLib();
      $('#bc-preview').scrollIntoView({block:'nearest', behavior:'smooth'}); notify('Loaded “' + r.name + '” for editing', 'ok');
    }
    $('#bc-savebtn').addEventListener('click', function(){ saveCode(false); });
    $('#bc-saveas').addEventListener('click', function(){ saveCode(true); });
    $('#bc-stopedit').addEventListener('click', function(){ setEditing(null); $('#bc-name').value = ''; drawLib(); });
    if(!V('bc-value')) $('#bc-value').value = FMT[V('bc-format')].sample;
    loadLib();
    window.addEventListener('resize', update);
    setTimeout(update, 40);   // restored field values have landed by now
    update();
  });
}
PLAYABLES['barcode-generator'] = mountBarcodeGenerator;


/* ==================================================================
   tools / reaction-timer
   ================================================================== */
/* ---------------- Reaction Timer (rebuilt) ---------------- */
function mountReactionTimer(container){
  mountEmbed(container, 'TOOL / REACTION TIMER', function(body){
    body.innerHTML =
      '<div class="snake-wrap">'+
        '<div class="snake-hud">'+
          '<span id="rt-last">LAST —</span><span id="rt-best">BEST —</span>'+
          '<span id="rt-avg">AVG —</span><span id="rt-count">ROUNDS 0</span>'+
        '</div>'+
        '<div id="rt-target" class="rt-target" role="button" tabindex="0" style="background:var(--surface-2);border:2px solid var(--line);border-radius:var(--rad);cursor:pointer;user-select:none;text-align:center;padding:16px">'+
          '<div id="rt-msg" class="rt-msg">Click to begin</div>'+
          '<div id="rt-sub" class="tool-msg">Wait for green, then click as fast as you can</div>'+
        '</div>'+
        '<div class="tool-row" style="justify-content:center">'+
          '<label>Min delay <input type="number" id="rt-min" value="1.5" step="0.5" min="0.5" max="10">s</label>'+
          '<label>Max delay <input type="number" id="rt-max" value="4" step="0.5" min="1" max="15">s</label>'+
          '<button class="game-btn secondary" id="rt-reset">Reset stats</button>'+
        '</div>'+
        '<div id="rt-hist" class="tool-output" style="width:100%;max-width:520px;display:none"></div>'+
      '</div>';

    var target = body.querySelector('#rt-target');
    var saved = toolHistory('reaction-timer', {max:50});
    var state='idle', timer=null, startAt=0, results=[], best=lsGet('vs-reaction-best', null);
    if(best!==null) body.querySelector('#rt-best').textContent='BEST '+best+'ms';

    function setState(s, msg, sub, bg, border){
      state=s;
      body.querySelector('#rt-msg').textContent=msg;
      body.querySelector('#rt-sub').textContent=sub||'';
      target.style.background=bg||'var(--surface-2)';
      target.style.borderColor=border||'var(--line)';
    }
    function refresh(){
      if(!results.length) return;
      var last=results[results.length-1];
      var avg=Math.round(results.reduce(function(a,b){return a+b;},0)/results.length);
      body.querySelector('#rt-last').textContent='LAST '+last+'ms';
      body.querySelector('#rt-avg').textContent='AVG '+avg+'ms';
      body.querySelector('#rt-count').textContent='ROUNDS '+results.length;
      if(best===null||last<best){ best=last; lsSet('vs-reaction-best',best); }
      body.querySelector('#rt-best').textContent='BEST '+best+'ms';
      var hist=body.querySelector('#rt-hist');
      hist.style.display='block';
      hist.innerHTML = results.slice(-12).reverse().map(function(ms,i){
        var label = ms<200?'Excellent':ms<260?'Good':ms<350?'Average':'Slow';
        return '<div style="display:flex;justify-content:space-between;padding:3px 0"><span>Round '+(results.length-i)+' · '+label+'</span><b>'+ms+'ms</b></div>';
      }).join('');
    }
    function arm(){
      var mn=parseFloat(body.querySelector('#rt-min').value)||1.5;
      var mx=parseFloat(body.querySelector('#rt-max').value)||4;
      if(mx<mn) mx=mn+1;
      setState('waiting','Wait…','Click the moment it turns green','rgba(255,83,94,.12)','rgba(255,83,94,.45)');
      timer=setTimeout(function(){
        startAt=Date.now();
        setState('go','CLICK NOW','','rgba(54,201,121,.18)','rgba(54,201,121,.55)');
      }, (mn + Math.random()*(mx-mn))*1000);
    }
    function handle(){
      if(state==='idle'||state==='result'){ arm(); return; }
      if(state==='waiting'){
        clearTimeout(timer);
        setState('early','Too soon!','You clicked before it turned green — click to retry','rgba(251,191,36,.14)','rgba(251,191,36,.5)');
        state='result';
        return;
      }
      if(state==='early'){ arm(); return; }
      if(state==='go'){
        var ms=Date.now()-startAt;
        results.push(ms); saved.add({ms:ms}); refresh();
        setState('result', ms+'ms', 'Click to go again','var(--surface-2)','var(--line)');
        return;
      }
    }
    target.addEventListener('click', handle);
    target.addEventListener('keydown', function(e){ if(e.key===' '||e.key==='Enter'){ e.preventDefault(); handle(); } });
    body.querySelector('#rt-reset').addEventListener('click', function(){
      clearTimeout(timer); results=[]; best=null; lsSet('vs-reaction-best',null);
      ['rt-last','rt-best','rt-avg'].forEach(function(id){ body.querySelector('#'+id).textContent=id.split('-')[1].toUpperCase()+' —'; });
      body.querySelector('#rt-count').textContent='ROUNDS 0';
      body.querySelector('#rt-hist').style.display='none';
      setState('idle','Click to begin','Wait for green, then click as fast as you can');
    });
    onUnmount(target, function(){ clearTimeout(timer); });
    saved.mount(body, {title:'All attempts', format:function(e){ return {main:e.ms+' ms', sub:e.ms<200?'Excellent':e.ms<260?'Good':e.ms<350?'Average':'Slow'}; }});
  });
}
PLAYABLES['reaction-timer'] = mountReactionTimer;

/* ==================================================================
   tools / regex-tester
   ================================================================== */
function mountRegexTester(container){
  mountEmbed(container, 'TOOL / REGEX TESTER', function(body){
    body.innerHTML =
      '<div class="tool-row"><div class="field" style="flex:1;min-width:240px"><label for="rx-pat">Pattern</label><input id="rx-pat" spellcheck="false" autocomplete="off" placeholder="(\\w+)@(\\w+)\\.com"></div>'+
        '<div class="field"><span class="field-label">Flags</span><div class="tool-row" style="margin:0;gap:12px">'+
        ['g','i','m','s','u'].map(function(f){ return '<label><input type="checkbox" id="rx-f-'+f+'"'+(f === 'g' ? ' checked' : '')+'> '+f+'</label>'; }).join('')+'</div></div></div>'+
      '<div class="field"><label for="rx-text">Test text</label><textarea id="rx-text" spellcheck="false" style="min-height:120px" placeholder="Paste text to test against"></textarea></div>'+
      '<div class="err-text" id="rx-err" role="alert"></div>'+
      '<div class="field-label" style="margin:6px 0">Highlighted <span id="rx-count" style="color:var(--accent)"></span></div><div class="rx-out" id="rx-hl"></div>'+
      '<div id="rx-groups" style="margin-top:12px"></div>';
    var $ = function(s){ return body.querySelector(s); };
    function run(){
      var pat = $('#rx-pat').value, text = $('#rx-text').value, err = $('#rx-err');
      err.textContent = ''; $('#rx-groups').innerHTML = ''; $('#rx-count').textContent = '';
      if(!pat){ $('#rx-hl').textContent = text; return; }
      var flags = ['g','i','m','s','u'].filter(function(f){ return $('#rx-f-'+f).checked; }).join('');
      if(flags.indexOf('g') < 0) flags += 'g';   // always scan the whole text for display
      var re;
      try { re = new RegExp(pat, flags); } catch(e){ err.textContent = e.message; $('#rx-hl').textContent = text; return; }
      var html = '', last = 0, n = 0, rows = [], m;
      re.lastIndex = 0;
      while((m = re.exec(text)) !== null && n < 500){
        n++;
        html += esc(text.slice(last, m.index)) + '<mark class="rx-hit">' + esc(m[0]) + '</mark>';
        last = m.index + m[0].length;
        rows.push({i:m.index, m:m});
        if(m[0] === '') re.lastIndex++;
      }
      html += esc(text.slice(last));
      $('#rx-hl').innerHTML = html;
      $('#rx-count').textContent = '· ' + n + (n >= 500 ? '+' : '') + ' match' + (n === 1 ? '' : 'es');
      if(rows.length){
        $('#rx-groups').innerHTML = '<div class="field-label" style="margin-bottom:6px">Matches</div><div class="rx-out" style="min-height:0;max-height:240px;overflow:auto">'+
          rows.slice(0, 60).map(function(r, i){
            var g = Array.prototype.slice.call(r.m, 1).map(function(x, k){ return '  $'+(k+1)+' = '+(x === undefined ? 'undefined' : JSON.stringify(x)); }).join('\n');
            return '#'+(i+1)+' @'+r.i+'  '+JSON.stringify(r.m[0]) + (g ? '\n'+g : '');
          }).map(esc).join('\n\n') + '</div>';
      }
    }
    body.addEventListener('input', run); body.addEventListener('change', run);
    run();
  });
}
PLAYABLES['regex-tester'] = mountRegexTester;

/* ==================================================================
   tools / screen-capture
   ================================================================== */
/* ---------------- Screen Capture ---------------- */
function mountScreenshot(container){
  mountEmbed(container, 'TOOL / SCREEN CAPTURE', function(body){
    body.innerHTML =
      '<div class="tool-row"><button class="game-btn" id="sc-start">Start capture</button></div>'+
      '<canvas id="sc-canvas" style="max-width:100%;border:1px solid var(--line);display:none"></canvas>'+
      '<div class="tool-row"><button class="game-btn secondary" id="sc-download" style="display:none">Download PNG</button></div>'+
      '<div class="tool-msg">Requires browser permission to share your screen. Nothing is uploaded — the image stays in this tab.</div>';
    var canvas = body.querySelector('#sc-canvas'), ctx = canvas.getContext('2d');
    body.querySelector('#sc-start').addEventListener('click', function(){
      if(!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia){
        body.querySelector('.tool-msg').textContent = 'Screen capture is not supported in this browser.';
        return;
      }
      navigator.mediaDevices.getDisplayMedia({video:true}).then(function(stream){
        var video = document.createElement('video');
        video.srcObject = stream;
        video.play();
        video.addEventListener('loadedmetadata', function(){
          setTimeout(function(){
            canvas.width = video.videoWidth; canvas.height = video.videoHeight;
            ctx.drawImage(video,0,0);
            stream.getTracks().forEach(function(t){ t.stop(); });
            canvas.style.display = 'block';
            body.querySelector('#sc-download').style.display = 'inline-block';
          }, 200);
        });
      }).catch(function(){ body.querySelector('.tool-msg').textContent = 'Capture cancelled or denied.'; });
    });
    body.querySelector('#sc-download').addEventListener('click', function(){
      var a = document.createElement('a'); a.download='screenshot.png'; a.href = canvas.toDataURL('image/png'); a.click();
    });
  });
}
PLAYABLES['screen-capture'] = mountScreenshot;

/* ==================================================================
   tools / split-bill
   ================================================================== */
function mountSplitBill(container){
  mountEmbed(container, 'TOOL / TIP & SPLIT', function(body){
    body.innerHTML =
      '<div class="tool-grid">'+
        '<div class="field"><label for="sb-bill">Bill total</label><input id="sb-bill" inputmode="decimal" placeholder="0.00" autocomplete="off"></div>'+
        '<div class="field"><label for="sb-tip">Tip %</label><input id="sb-tip" inputmode="decimal" value="10" autocomplete="off"></div>'+
        '<div class="field"><label for="sb-people">People</label><input id="sb-people" type="number" min="1" max="100" value="2"></div>'+
      '</div>'+
      '<div class="tool-row"><span class="seg" id="sb-presets">'+[0,5,10,15,20].map(function(p){ return '<button type="button" data-tip="'+p+'">'+p+'%</button>'; }).join('')+'</span>'+
        '<label><input type="checkbox" id="sb-round"> Round each share up to the next dollar</label></div>'+
      '<div class="result-card" id="sb-out"></div>';
    var $ = function(s){ return body.querySelector(s); };
    function money(n){ return n.toLocaleString(undefined, {style:'currency', currency:'AUD'}); }
    function calc(){
      var bill = parseFloat($('#sb-bill').value), tip = parseFloat($('#sb-tip').value) || 0;
      var n = Math.max(1, Math.min(100, parseInt($('#sb-people').value, 10) || 1));
      Array.prototype.forEach.call(body.querySelectorAll('[data-tip]'), function(b){ b.classList.toggle('on', parseFloat(b.getAttribute('data-tip')) === tip); });
      if(isNaN(bill) || bill < 0){ $('#sb-out').innerHTML = '<div class="result-sub">Enter the bill total to see each person’s share.</div>'; return; }
      var tipAmt = bill * tip / 100, total = bill + tipAmt, share = total / n;
      if($('#sb-round').checked) share = Math.ceil(share);
      var paid = share * n;
      $('#sb-out').innerHTML = '<div class="result-sub">Each person pays</div><div class="result-big">'+money(share)+'</div>'+
        '<dl class="kv" style="margin-top:12px"><dt>Tip</dt><dd>'+money(tipAmt)+'</dd><dt>Total</dt><dd>'+money(total)+'</dd><dt>Collected</dt><dd>'+money(paid)+(paid > total + .005 ? ' (+'+money(paid - total)+' extra)' : '')+'</dd></dl>';
    }
    $('#sb-presets').addEventListener('click', function(e){
      var b = e.target.closest('[data-tip]'); if(!b) return;
      $('#sb-tip').value = b.getAttribute('data-tip'); $('#sb-tip').dispatchEvent(new Event('input', {bubbles:true}));
    });
    body.addEventListener('input', calc); body.addEventListener('change', calc);
    calc();
  });
}
PLAYABLES['split-bill'] = mountSplitBill;

/* ==================================================================
   tools / stopwatch
   ================================================================== */
/* ---------------- Stopwatch ---------------- */
function mountStopwatch(container){
  mountEmbed(container, 'TOOL / STOPWATCH', function(body){
    body.innerHTML =
      '<div class="tl-split"><div class="tl-main"><div class="tool-output big-readout" id="sw-time">00:00.000</div>'+
      '<div class="tool-row tl-btns"><button class="game-btn" id="sw-toggle">Start</button><button class="game-btn secondary" id="sw-lap" disabled>Lap</button><button class="game-btn secondary" id="sw-reset">Reset</button></div></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('flag',{size:14})+' Laps</h3><div id="sw-laps" class="sw-laps"></div></div></div>';
    var running=false, startTime=0, offset=0, laps=[], raf;
    var timeEl = body.querySelector('#sw-time');
    function fmt(ms){
      var m=Math.floor(ms/60000), s=Math.floor((ms%60000)/1000), cs=Math.floor(ms%1000);
      return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(cs).padStart(3,'0');
    }
    function tick(){
      if(!running) return;
      timeEl.textContent = fmt(offset + (Date.now()-startTime));
      raf = requestAnimationFrame(tick);
    }
    body.querySelector('#sw-toggle').addEventListener('click', function(){
      if(running){ running=false; offset += Date.now()-startTime; cancelAnimationFrame(raf); this.textContent='Resume'; body.querySelector('#sw-lap').disabled=true; }
      else { running=true; startTime=Date.now(); this.textContent='Stop'; body.querySelector('#sw-lap').disabled=false; tick(); }
    });
    body.querySelector('#sw-lap').addEventListener('click', function(){
      if(!running) return;
      var total = offset + (Date.now()-startTime);
      laps.push(total);
      body.querySelector('#sw-laps').innerHTML = laps.slice().reverse().map(function(l,i){ return '<div>Lap '+(laps.length-i)+' — '+fmt(l)+'</div>'; }).join('');
    });
    body.querySelector('#sw-reset').addEventListener('click', function(){
      running=false; cancelAnimationFrame(raf); offset=0; laps=[];
      timeEl.textContent='00:00.000';
      body.querySelector('#sw-toggle').textContent='Start';
      body.querySelector('#sw-lap').disabled=true;
      body.querySelector('#sw-laps').innerHTML='';
    });
  });
}
PLAYABLES['stopwatch'] = mountStopwatch;

/* ==================================================================
   tools / text-encoder
   ================================================================== */
/* ---------------- Base64 / Text Encoder ---------------- */
function mountBase64(container){
  mountEmbed(container, 'TOOL / TEXT ENCODER', function(body){
    var MODES = {
      base64: {encode:function(v){try{return btoa(unescape(encodeURIComponent(v)));}catch(e){return 'Error: invalid input';}}, decode:function(v){try{return decodeURIComponent(escape(atob(v)));}catch(e){return 'Error: invalid Base64';}}},
      url: {encode:function(v){return encodeURIComponent(v);}, decode:function(v){try{return decodeURIComponent(v);}catch(e){return 'Error: invalid URL encoding';}}},
      html: {encode:function(v){return v.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}, decode:function(v){return v.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"');}},
      hex: {encode:function(v){return Array.prototype.map.call(v,function(c){return c.charCodeAt(0).toString(16).padStart(2,'0');}).join(' ');}, decode:function(v){try{return v.split(/\s+/).filter(Boolean).map(function(h){return String.fromCharCode(parseInt(h,16));}).join('');}catch(e){return 'Error: invalid hex';}}},
      rot13: {encode:function(v){return v.replace(/[a-zA-Z]/g,function(c){var b=c<='Z'?65:97;return String.fromCharCode((c.charCodeAt(0)-b+13)%26+b);});}, decode:function(v){return MODES.rot13.encode(v);}},
    };
    body.innerHTML =
      '<div class="tool-row" id="b64-tabs"></div>'+
      '<div class="diff-columns">'+
        '<div><div class="tool-msg">Input</div><textarea class="tool-textarea" id="b64-in"></textarea></div>'+
        '<div><div class="tool-msg">Output</div><textarea class="tool-textarea" id="b64-out"></textarea></div>'+
      '</div>'+
      '<div class="tool-row"><button class="game-btn" id="b64-swap">Swap</button><button class="game-btn secondary" id="b64-copy">Copy output</button></div>';
    var mode = 'base64';
    var tabs = body.querySelector('#b64-tabs'), input = body.querySelector('#b64-in'), output = body.querySelector('#b64-out');
    function renderTabs(){
      tabs.innerHTML = Object.keys(MODES).map(function(m){ return '<button class="game-btn'+(m===mode?'':' secondary')+'" data-mode="'+m+'">'+m.toUpperCase()+'</button>'; }).join('');
      Array.prototype.slice.call(tabs.querySelectorAll('[data-mode]')).forEach(function(b){ b.addEventListener('click', function(){ mode = b.getAttribute('data-mode'); renderTabs(); encodeNow(); }); });
    }
    function encodeNow(){ output.value = MODES[mode].encode(input.value); }
    input.addEventListener('input', encodeNow);
    output.addEventListener('input', function(){ input.value = MODES[mode].decode(output.value); });
    body.querySelector('#b64-swap').addEventListener('click', function(){ var t=input.value; input.value=output.value; output.value=t; encodeNow(); });
    body.querySelector('#b64-copy').addEventListener('click', function(){ navigator.clipboard.writeText(output.value); });
    renderTabs();
  });
}
PLAYABLES['text-encoder'] = mountBase64;

/* ==================================================================
   tools / text-to-speech
   ================================================================== */
/* ---------------- Text to Speech ---------------- */
function mountTTS(container){
  mountEmbed(container, 'TOOL / TEXT TO SPEECH', function(body){
    if(!window.speechSynthesis){ body.innerHTML = '<div class="tool-msg err">Your browser does not support the Web Speech API.</div>'; return; }
    body.innerHTML =
      '<div class="tl-split"><div class="tl-main"><textarea class="tool-textarea" id="tts-in" aria-label="Text to read aloud">Welcome to Velocity Systems.</textarea></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('volume',{size:14})+' Voice</h3>'+
      '<div class="field"><label for="tts-voice">Voice</label><select id="tts-voice"></select></div>'+
      '<div class="field"><label for="tts-rate">Speed</label><input type="range" id="tts-rate" min="0.5" max="2" step="0.1" value="1"></div>'+
      '<div class="tool-row tl-btns"><button class="game-btn" id="tts-speak">'+icon('play',{size:14})+' Speak</button><button class="game-btn secondary" id="tts-stop">Stop</button></div></div></div>';
    var synth = window.speechSynthesis;
    function loadVoices(){
      var voices = synth.getVoices();
      body.querySelector('#tts-voice').innerHTML = voices.map(function(v,i){ return '<option value="'+i+'">'+v.name+' ('+v.lang+')</option>'; }).join('');
    }
    loadVoices();
    synth.onvoiceschanged = loadVoices;
    body.querySelector('#tts-speak').addEventListener('click', function(){
      synth.cancel();
      var text = body.querySelector('#tts-in').value;
      if(!text.trim()) return;
      var u = new SpeechSynthesisUtterance(text);
      var voices = synth.getVoices();
      var idx = parseInt(body.querySelector('#tts-voice').value,10);
      if(voices[idx]) u.voice = voices[idx];
      u.rate = parseFloat(body.querySelector('#tts-rate').value);
      synth.speak(u);
    });
    body.querySelector('#tts-stop').addEventListener('click', function(){ synth.cancel(); });
  });
}
PLAYABLES['text-to-speech'] = mountTTS;

/* ==================================================================
   tools / timestamp-converter
   ================================================================== */
function mountTimestamp(container){
  mountEmbed(container, 'TOOL / TIMESTAMP CONVERTER', function(body){
    body.innerHTML =
      '<div class="result-card"><div class="field-label">Now</div><div class="result-big" id="ts-now"></div><div class="result-sub" id="ts-now-ms"></div>'+
        '<div class="tool-row"><button class="game-btn secondary" id="ts-use">Use current time</button></div></div>'+
      '<div class="tool-grid two">'+
        '<div class="field"><label for="ts-in">Unix timestamp (seconds or milliseconds)</label><input id="ts-in" inputmode="numeric" autocomplete="off" placeholder="1700000000"></div>'+
        '<div class="field"><label for="ts-dt">Date &amp; time (your timezone)</label><input id="ts-dt" type="datetime-local" step="1"></div></div>'+
      '<div class="err-text" id="ts-err" role="alert"></div><div class="result-card" id="ts-out"><div class="result-sub">Enter a timestamp or pick a date.</div></div>';
    var $ = function(s){ return body.querySelector(s); };
    function pad(n){ return String(n).padStart(2, '0'); }
    function localInput(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())+':'+pad(d.getSeconds()); }
    function rel(ms){
      var s = Math.round((ms - Date.now()) / 1000), a = Math.abs(s), u = [['year',31536000],['month',2592000],['day',86400],['hour',3600],['minute',60],['second',1]];
      for(var i = 0; i < u.length; i++) if(a >= u[i][1]){ var v = Math.floor(a / u[i][1]); return s < 0 ? v+' '+u[i][0]+(v > 1 ? 's' : '')+' ago' : 'in '+v+' '+u[i][0]+(v > 1 ? 's' : ''); }
      return 'now';
    }
    function show(ms){
      var d = new Date(ms);
      if(isNaN(d)){ $('#ts-err').textContent = 'That doesn’t look like a valid time.'; return; }
      $('#ts-err').textContent = '';
      $('#ts-out').innerHTML = '<dl class="kv"><dt>Local</dt><dd>'+esc(d.toString())+'</dd><dt>UTC</dt><dd>'+esc(d.toUTCString())+'</dd><dt>ISO 8601</dt><dd>'+esc(d.toISOString())+'</dd>'+
        '<dt>Seconds</dt><dd>'+Math.floor(ms/1000)+'</dd><dt>Milliseconds</dt><dd>'+ms+'</dd><dt>Relative</dt><dd>'+esc(rel(ms))+'</dd></dl>';
    }
    $('#ts-in').addEventListener('input', function(){
      var v = this.value.trim(); if(!v){ $('#ts-err').textContent = ''; return; }
      if(!/^-?\d+$/.test(v)){ $('#ts-err').textContent = 'Use digits only.'; return; }
      var n = Number(v), ms = Math.abs(n) >= 1e11 ? n : n * 1000;
      show(ms); if(!isNaN(new Date(ms))) $('#ts-dt').value = localInput(new Date(ms));
    });
    $('#ts-dt').addEventListener('input', function(){
      if(!this.value) return; var ms = new Date(this.value).getTime();
      $('#ts-in').value = Math.floor(ms / 1000); show(ms);
    });
    $('#ts-use').addEventListener('click', function(){
      var ms = Date.now(); $('#ts-in').value = Math.floor(ms / 1000); $('#ts-dt').value = localInput(new Date(ms)); show(ms);
    });
    function tick(){ var n = Date.now(); $('#ts-now').textContent = Math.floor(n / 1000); $('#ts-now-ms').textContent = n + ' ms · ' + new Date(n).toISOString(); }
    tick(); var iv = setInterval(tick, 1000); onUnmount(body, function(){ clearInterval(iv); });
    if($('#ts-in').value) $('#ts-in').dispatchEvent(new Event('input'));
  });
}
PLAYABLES['timestamp-converter'] = mountTimestamp;

/* ==================================================================
   tools / todo-list
   ================================================================== */
// tools/todo-list.js
function mountTodo(container){
  mountEmbed(container, 'TOOL / TO-DO LIST', function(body){
    body.innerHTML =
      '<div class="tool-row"><div class="field" style="flex:1;min-width:220px"><label for="td-in">New task</label><input id="td-in" autocomplete="off" placeholder="What needs doing? Press Enter to add"></div>'+
        '<button class="game-btn" id="td-add">Add</button></div>'+
      '<div class="tool-row"><span class="seg" id="td-filter"><button type="button" data-f="all" class="on">All</button><button type="button" data-f="open">To do</button><button type="button" data-f="done">Done</button></span>'+
        '<button class="game-btn secondary" id="td-clear">Clear completed</button><span class="hint" id="td-count" style="margin:0"></span></div>'+
      '<div id="td-list" class="gd-list"></div>';
    var $ = function(s){ return body.querySelector(s); };
    var tasks = lsGet('vs-todo', []), filter = lsGet('vs-todo-filter', 'all');
    function save(){ lsSet('vs-todo', tasks); }
    function draw(){
      var shown = tasks.filter(function(t){ return filter === 'all' || (filter === 'done') === t.done; });
      Array.prototype.forEach.call(body.querySelectorAll('#td-filter button'), function(b){ b.classList.toggle('on', b.getAttribute('data-f') === filter); });
      var open = tasks.filter(function(t){ return !t.done; }).length;
      $('#td-count').textContent = open + ' to do · ' + (tasks.length - open) + ' done';
      $('#td-list').innerHTML = shown.length ? shown.map(function(t){
        return '<div class="td-row' + (t.done ? ' done' : '') + '"><label class="td-check"><input type="checkbox" data-id="' + t.id + '"' + (t.done ? ' checked' : '') + ' data-nopersist><span>' + esc(t.text) + '</span></label>'+
          '<button type="button" class="hist-clear" data-del="' + t.id + '" aria-label="Delete task">✕</button></div>';
      }).join('') : '<div class="empty-state" style="border:0">' + (tasks.length ? 'Nothing here.' : 'No tasks yet. Add one above.') + '</div>';
    }
    function add(){
      var v = $('#td-in').value.trim(); if(!v) return;
      tasks.unshift({id: Date.now() + Math.random().toString(36).slice(2, 6), text: v, done: false});
      $('#td-in').value = ''; save(); draw();
    }
    $('#td-add').addEventListener('click', add);
    $('#td-in').addEventListener('keydown', function(e){ if(e.key === 'Enter') add(); });
    $('#td-list').addEventListener('change', function(e){
      var id = e.target.getAttribute('data-id'); if(!id) return;
      tasks.forEach(function(t){ if(t.id === id) t.done = e.target.checked; }); save(); draw();
    });
    $('#td-list').addEventListener('click', function(e){
      var d = e.target.closest('[data-del]'); if(!d) return;
      var id = d.getAttribute('data-del'), gone = tasks.filter(function(t){ return t.id === id; })[0];
      tasks = tasks.filter(function(t){ return t.id !== id; }); save(); draw();
      notify('Task deleted', 'info', {action: {label: 'Undo', run: function(){ tasks.unshift(gone); save(); draw(); }}});
    });
    $('#td-filter').addEventListener('click', function(e){ var b = e.target.closest('[data-f]'); if(b){ filter = b.getAttribute('data-f'); lsSet('vs-todo-filter', filter); draw(); } });
    $('#td-clear').addEventListener('click', function(){
      var done = tasks.filter(function(t){ return t.done; }); if(!done.length) return;
      tasks = tasks.filter(function(t){ return !t.done; }); save(); draw();
      notify('Cleared ' + done.length + ' completed task' + (done.length > 1 ? 's' : ''), 'ok', {action: {label: 'Undo', run: function(){ tasks = tasks.concat(done); save(); draw(); }}});
    });
    draw();
  });
}
PLAYABLES['todo-list'] = mountTodo;

/* ==================================================================
   tools / unit-converter
   ================================================================== */
/* ---------------- Advanced Unit Converter (replaces basic one) ---------------- */
function mountAdvancedConverter(container){
  mountEmbed(container, 'TOOL / UNIT CONVERTER', function(body){
    var CATS = {
      Length: {units:['mm','cm','m','km','in','ft','yd','mi'], toBase:[0.001,0.01,1,1000,0.0254,0.3048,0.9144,1609.344]},
      Weight: {units:['mg','g','kg','t','oz','lb'], toBase:[0.000001,0.001,1,1000,0.0283495,0.453592]},
      Storage: {units:['b','B','KB','MB','GB','TB'], toBase:[1/8,1,1024,1048576,1073741824,1099511627776]},
      Temperature: {units:['°C','°F','K'], special:true},
      Speed: {units:['m/s','km/h','mph','knot'], toBase:[1,0.277778,0.44704,0.514444]},
      Time: {units:['ms','s','min','hr','day'], toBase:[0.001,1,60,3600,86400]},
    };
    body.innerHTML =
      '<div class="tool-row" id="conv-tabs"></div>'+
      '<div id="conv-grid" class="conv-grid"></div>';
    var currentCat = lsGet('vs-converter-cat', 'Length');
    if(!CATS[currentCat]) currentCat = 'Length';
    var tabs = body.querySelector('#conv-tabs'), grid = body.querySelector('#conv-grid');
    var lock = false;
    function renderTabs(){
      tabs.innerHTML = Object.keys(CATS).map(function(c){ return '<button class="game-btn'+(c===currentCat?'':' secondary')+'" data-cat="'+c+'">'+c+'</button>'; }).join('');
      Array.prototype.slice.call(tabs.querySelectorAll('[data-cat]')).forEach(function(b){ b.addEventListener('click', function(){ currentCat = b.getAttribute('data-cat'); lsSet('vs-converter-cat', currentCat); renderTabs(); buildGrid(); }); });
    }
    function buildGrid(){
      var cat = CATS[currentCat];
      grid.innerHTML = cat.units.map(function(u,i){
        return '<div><div class="tool-msg">'+u+'</div><input type="number" class="tool-textarea conv-in" data-idx="'+i+'" placeholder="0"></div>';
      }).join('');
      Array.prototype.slice.call(grid.querySelectorAll('[data-idx]')).forEach(function(inp){
        inp.addEventListener('input', function(){ convertFrom(parseInt(this.getAttribute('data-idx'),10), this.value); });
      });
    }
    function convertFrom(fromIdx, val){
      if(lock) return;
      lock = true;
      var cat = CATS[currentCat];
      var v = parseFloat(val);
      if(isNaN(v)){ lock=false; return; }
      var base;
      if(cat.special){
        base = fromIdx===0 ? v : fromIdx===1 ? (v-32)*5/9 : v-273.15;
      } else { base = v * cat.toBase[fromIdx]; }
      Array.prototype.slice.call(grid.querySelectorAll('[data-idx]')).forEach(function(inp,i){
        if(i===fromIdx) return;
        var result;
        if(cat.special){ result = i===0?base : i===1?base*9/5+32 : base+273.15; }
        else { result = base / cat.toBase[i]; }
        inp.value = isFinite(result) ? parseFloat(result.toPrecision(8)) : '';
      });
      lock = false;
    }
    renderTabs(); buildGrid();
  });
}
PLAYABLES['unit-converter'] = mountAdvancedConverter;

/* ==================================================================
   tools / uuid-generator
   ================================================================== */
function mountUuid(container){
  mountEmbed(container, 'TOOL / UUID GENERATOR', function(body){
    body.innerHTML =
      '<div class="tool-row"><div class="field" style="width:120px"><label for="uu-count">How many</label><input id="uu-count" type="number" min="1" max="500" value="5"></div>'+
        '<label><input type="checkbox" id="uu-upper"> Uppercase</label><label><input type="checkbox" id="uu-nodash"> No dashes</label>'+
        '<button class="game-btn" id="uu-go">Generate</button><button class="game-btn secondary" id="uu-copy">Copy all</button></div>'+
      '<textarea class="tool-textarea" id="uu-out" readonly style="min-height:200px" aria-label="Generated UUIDs"></textarea>';
    var $ = function(s){ return body.querySelector(s); };
    function uuid(){
      if(window.crypto && crypto.randomUUID) return crypto.randomUUID();
      var b = new Uint8Array(16); crypto.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
      var h = Array.prototype.map.call(b, function(x){ return x.toString(16).padStart(2, '0'); }).join('');
      return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
    }
    function gen(){
      var n = Math.max(1, Math.min(500, parseInt($('#uu-count').value, 10) || 1)), out = [];
      for(var i = 0; i < n; i++){
        var u = uuid();
        if($('#uu-nodash').checked) u = u.replace(/-/g, '');
        out.push($('#uu-upper').checked ? u.toUpperCase() : u);
      }
      $('#uu-out').value = out.join('\n');
    }
    $('#uu-go').addEventListener('click', gen);
    $('#uu-copy').addEventListener('click', function(){ copyText($('#uu-out').value, 'UUIDs'); });
    gen();
  });
}
PLAYABLES['uuid-generator'] = mountUuid;

/* ==================================================================
   tools / watermark-tool
   ================================================================== */
/* ---------------- Watermark Tool ---------------- */
function mountWatermark(container){
  mountEmbed(container, 'TOOL / WATERMARK', function(body){
    body.innerHTML =
      '<div class="wm-layout"><div class="wm-controls">'+
        '<input type="file" accept="image/*,.heic,.heif,.avif,.ico,.bmp,.tif,.tiff,.svg,.gif,.webp,.jfif" id="wm-file" aria-label="Choose image">'+
        '<div class="wm-list-head"><strong>Watermarks</strong><button type="button" class="game-btn secondary" id="wm-add">+ Add watermark</button></div><div id="wm-items"></div>'+
        '<p class="hint">Choose a preset or drag a watermark directly on the preview. Duplicate a watermark to create another copy. Processing stays in your browser.</p>'+
        '<div class="tool-row"><button type="button" class="game-btn" id="wm-download" disabled>Download PNG</button></div></div>'+
        '<div class="wm-preview"><canvas id="wm-canvas" aria-label="Image preview with draggable watermarks"></canvas><div class="hint">Tip: drag text to reposition it.</div></div></div>';
    var $=function(s){return body.querySelector(s);};
    var canvas=$('#wm-canvas'),ctx=canvas.getContext('2d'),img=null,watermarks=[],nextId=1,dragging=null,dragMoved=false;
    var positions=[['tl','Top left'],['tc','Top centre'],['tr','Top right'],['ml','Middle left'],['mc','Centre'],['mr','Middle right'],['bl','Bottom left'],['bc','Bottom centre'],['br','Bottom right'],['custom','Custom / drag']];
    function makeWatermark(copy){
      var w=copy?Object.assign({},copy,{id:nextId++,text:copy.text+' copy'}):{id:nextId++,text:'© Velocity Systems',color:'#ffffff',opacity:70,size:4,position:'br',x:0.97,y:0.96};
      watermarks.push(w);renderControls();render();
    }
    function preset(w){var p=w.position; if(p==='custom')return; var x=p.endsWith('l')?.03:p.endsWith('r')?.97:.5; var y=p.startsWith('t')?.05:p.startsWith('b')?.96:.5; if(p==='ml'||p==='mc'||p==='mr')y=.5; w.x=x;w.y=y;}
    function renderControls(){
      $('#wm-items').innerHTML=watermarks.map(function(w,i){return '<section class="wm-item" data-wm-item="'+w.id+'"><div class="wm-item-head"><strong>Watermark '+(i+1)+'</strong><div><button type="button" class="game-btn secondary" data-wm-copy="'+w.id+'">Duplicate</button> <button type="button" class="game-btn secondary" data-wm-remove="'+w.id+'" '+(watermarks.length===1?'disabled':'')+'>Remove</button></div></div><div class="field"><label>Text</label><input type="text" data-wm-field="text" value="'+esc(w.text)+'" maxlength="180"></div><div class="wm-control-grid"><div class="field"><label>Position</label><select data-wm-field="position">'+positions.map(function(p){return '<option value="'+p[0]+'" '+(w.position===p[0]?'selected':'')+'>'+p[1]+'</option>';}).join('')+'</select></div><div class="field"><label>Colour</label><input type="color" data-wm-field="color" value="'+w.color+'"></div><div class="field"><label>Opacity <span data-wm-opacity>'+w.opacity+'%</span></label><input type="range" min="5" max="100" value="'+w.opacity+'" data-wm-field="opacity"></div><div class="field"><label>Size <span data-wm-size>'+w.size+'%</span></label><input type="range" min="1" max="12" value="'+w.size+'" data-wm-field="size"></div><div class="field"><label>Horizontal position</label><input type="range" min="0" max="100" value="'+Math.round(w.x*100)+'" data-wm-field="x"></div><div class="field"><label>Vertical position</label><input type="range" min="0" max="100" value="'+Math.round(w.y*100)+'" data-wm-field="y"></div></div></section>';}).join('');
    }
    function drawWatermark(w){if(!w.text.trim())return;var size=Math.max(10,img.width*w.size/100);ctx.font='700 '+size+'px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign=w.x<.34?'left':w.x>.66?'right':'center';ctx.fillStyle=w.color;ctx.globalAlpha=w.opacity/100;var x=w.x*img.width,y=w.y*img.height;ctx.shadowColor='rgba(0,0,0,.35)';ctx.shadowBlur=Math.max(1,size*.08);ctx.fillText(w.text,x,y,Math.max(1,img.width-24));ctx.shadowBlur=0;ctx.globalAlpha=1;}
    function render(){if(!img)return;canvas.width=img.naturalWidth||img.width;canvas.height=img.naturalHeight||img.height;ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0);watermarks.forEach(drawWatermark);$('#wm-download').disabled=false;}
    function pointerPoint(e){var r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))};}
    function hitWatermark(pt){if(!img)return null;for(var i=watermarks.length-1;i>=0;i--){var w=watermarks[i],size=Math.max(10,img.width*w.size/100);ctx.font='700 '+size+'px system-ui,sans-serif';var width=ctx.measureText(w.text).width/ img.width; if(Math.abs(pt.y-w.y)<Math.max(.025,size/img.height*.8)&&Math.abs(pt.x-w.x)<Math.max(.04,width*.55))return w;}return null;}
    $('#wm-file').addEventListener('change',function(e){var file=e.target.files[0];if(!file)return;var reader=new FileReader();reader.onload=function(ev){var candidate=new Image();candidate.onload=function(){img=candidate;render();};candidate.onerror=function(){notify('This image format could not be previewed in your browser.','warn');};candidate.src=ev.target.result;};reader.readAsDataURL(file);});
    $('#wm-add').addEventListener('click',function(){makeWatermark();});
    $('#wm-items').addEventListener('input',function(e){var field=e.target.getAttribute('data-wm-field');if(!field)return;var item=e.target.closest('[data-wm-item]'),w=watermarks.find(function(x){return String(x.id)===item.getAttribute('data-wm-item');});if(!w)return;if(field==='x'||field==='y')w[field]=Number(e.target.value)/100;else if(field==='opacity'||field==='size')w[field]=Number(e.target.value);else w[field]=e.target.value;if(field==='position')preset(w);var o=item.querySelector('[data-wm-opacity]'),z=item.querySelector('[data-wm-size]');if(o)o.textContent=w.opacity+'%';if(z)z.textContent=w.size+'%';if(field==='position'){item.querySelector('[data-wm-field="x"]').value=Math.round(w.x*100);item.querySelector('[data-wm-field="y"]').value=Math.round(w.y*100);}render();});
    $('#wm-items').addEventListener('change',function(e){if(e.target.matches('select[data-wm-field="position"]'))e.target.dispatchEvent(new Event('input',{bubbles:true}));});
    $('#wm-items').addEventListener('click',function(e){var copy=e.target.closest('[data-wm-copy]'),remove=e.target.closest('[data-wm-remove]');if(copy){var w=watermarks.find(function(x){return String(x.id)===copy.getAttribute('data-wm-copy');});if(w)makeWatermark(w);}if(remove){watermarks=watermarks.filter(function(x){return String(x.id)!==remove.getAttribute('data-wm-remove');});renderControls();render();}});
    canvas.addEventListener('pointerdown',function(e){var pt=pointerPoint(e);dragging=hitWatermark(pt);if(dragging){dragMoved=true;canvas.setPointerCapture(e.pointerId);}});
    canvas.addEventListener('pointermove',function(e){if(!dragging)return;var pt=pointerPoint(e);dragging.x=pt.x;dragging.y=pt.y;dragging.position='custom';render();});
    canvas.addEventListener('pointerup',function(){if(!dragging)return;dragging=null;renderControls();});canvas.addEventListener('pointercancel',function(){dragging=null;});
    $('#wm-download').addEventListener('click',function(){if(!img)return;var a=document.createElement('a');a.download='watermarked.png';a.href=canvas.toDataURL('image/png');a.click();});
    makeWatermark();
  });
}
PLAYABLES['watermark-tool'] = mountWatermark;

/* ==================================================================
   tools / wheel-spinner
   ================================================================== */
/* ---------------- Wheel Spinner ---------------- */
function mountSpinner(container){
  mountEmbed(container, 'TOOL / WHEEL SPINNER', function(body){
    body.innerHTML =
      '<div class="sp-layout">'+
        '<div class="sp-stage" id="sp-stage"><canvas id="sp-canvas" aria-label="Wheel"></canvas><div class="sp-pointer" aria-hidden="true"></div>'+
          '<button type="button" class="sp-hub" id="sp-hub" aria-label="Spin the wheel"><span id="sp-result" class="sp-result">SPIN</span></button></div>'+
        '<div class="sp-panel">'+
          '<div class="field"><label for="sp-options">Options — one per line</label><textarea id="sp-options" spellcheck="false" rows="10">Pizza\nBurgers\nSushi\nTacos\nCurry\nPasta</textarea></div>'+
          '<div class="tool-row"><button class="game-btn" id="sp-spin">Spin</button><button class="game-btn secondary" id="sp-shuffle">Shuffle</button></div>'+
          '<label><input type="checkbox" id="sp-elim"> Remove the winner after each spin</label>'+
          '<p class="hint" id="sp-count"></p>'+
        '</div>'+
      '</div>';
    var $ = function(s){ return body.querySelector(s); };
    var canvas = $('#sp-canvas'), ctx = canvas.getContext('2d'), stage = $('#sp-stage'), resultEl = $('#sp-result'), hub = $('#sp-hub');
    var COLORS = ['#3b82f6','#36c979','#ff535e','#fbbf24','#9b7bff','#22d3ee','#f97316','#ec4899','#84cc16','#14b8a6'];
    var segs = [], angle = 0, spinning = false, size = 400, dpr = Math.min(window.devicePixelRatio || 1, 3), raf = null, winIdx = -1;
    var hist = toolHistory('wheel-spinner');
    function css(v, fb){ return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || fb; }

    function readSegs(){
      segs = $('#sp-options').value.split('\n').map(function(s){ return s.trim(); }).filter(Boolean).slice(0, 60);
      if(segs.length < 2) segs = segs.length ? segs.concat(['—']) : ['Add options', '—'];
      $('#sp-count').textContent = segs.length + ' options';
    }
    function fit(){
      size = Math.max(240, Math.min(stage.clientWidth || 400, 640));
      canvas.width = size * dpr; canvas.height = size * dpr; canvas.style.width = canvas.style.height = size + 'px';
      draw();
    }
    function fitText(el, text, maxPx){
      el.textContent = text;
      var fs = maxPx;
      el.style.fontSize = fs + 'px';
      var box = hub, max = box.clientWidth - 24, maxH = box.clientHeight - 16, guard = 0;
      while((el.scrollWidth > max || el.scrollHeight > maxH) && fs > 11 && guard++ < 40){ fs -= 2; el.style.fontSize = fs + 'px'; }
    }
    function draw(){
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var c = size / 2, r = c - 6, n = segs.length, arc = Math.PI * 2 / n;
      ctx.clearRect(0, 0, size, size);
      segs.forEach(function(seg, i){
        var a0 = angle + i * arc - Math.PI / 2, a1 = a0 + arc;
        ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, r, a0, a1); ctx.closePath();
        ctx.fillStyle = COLORS[i % COLORS.length]; ctx.fill();
        if(i === winIdx && !spinning){ ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.fill(); }
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.save(); ctx.translate(c, c); ctx.rotate(a0 + arc / 2); ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        var fs = Math.max(11, Math.min(26, Math.floor(r * Math.sin(Math.min(arc / 2, 1.2)) * .8), Math.floor(r / 10)));
        ctx.font = '700 ' + fs + 'px ' + css('--font-ui', 'sans-serif'); ctx.fillStyle = '#0b0c0f';
        var label = seg, maxW = r * .62; while(label.length > 2 && ctx.measureText(label).width > maxW) label = label.slice(0, -2);
        if(label !== seg) label += '…';
        ctx.fillText(label, r - 14, 0); ctx.restore();
      });
      ctx.beginPath(); ctx.arc(c, c, r, 0, Math.PI * 2); ctx.strokeStyle = css('--text', '#fff'); ctx.lineWidth = 4; ctx.globalAlpha = .85; ctx.stroke(); ctx.globalAlpha = 1;
    }
    function under(a){ var arc = Math.PI * 2 / segs.length, x = ((-a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return Math.floor(x / arc) % segs.length; }
    function spin(){
      if(spinning) return;
      readSegs(); winIdx = -1; hub.classList.remove('win'); spinning = true;
      var from = angle, turns = 5 + Math.random() * 3, to = from + turns * Math.PI * 2 + Math.random() * Math.PI * 2, dur = 3800 + Math.random() * 1600, t0 = performance.now(), shown = -1;
      function frame(now){
        var t = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - t, 3.2);
        angle = from + (to - from) * e; draw();
        var i = under(angle); if(i !== shown){ shown = i; fitText(resultEl, segs[i], 34); }
        if(t < 1){ raf = requestAnimationFrame(frame); return; }
        spinning = false; winIdx = under(angle); draw();
        hub.classList.add('win'); fitText(resultEl, segs[winIdx], 44);
        hist.add({text: segs[winIdx]});
        if($('#sp-elim').checked && segs.length > 2){
          var rest = $('#sp-options').value.split('\n').map(function(s){ return s.trim(); }).filter(Boolean), k = rest.indexOf(segs[winIdx]);
          if(k > -1){ rest.splice(k, 1); setTimeout(function(){ $('#sp-options').value = rest.join('\n'); $('#sp-options').dispatchEvent(new Event('input', {bubbles: true})); }, 1200); }
        }
      }
      raf = requestAnimationFrame(frame);
    }
    $('#sp-options').addEventListener('input', function(){ if(spinning) return; readSegs(); winIdx = -1; hub.classList.remove('win'); fitText(resultEl, 'SPIN', 34); draw(); });
    $('#sp-spin').addEventListener('click', spin); hub.addEventListener('click', spin);
    $('#sp-shuffle').addEventListener('click', function(){
      var a = $('#sp-options').value.split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
      for(var i = a.length - 1; i > 0; i--){ var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
      $('#sp-options').value = a.join('\n'); $('#sp-options').dispatchEvent(new Event('input', {bubbles: true}));
    });
    window.addEventListener('resize', fit);
    onUnmount(canvas, function(){ if(raf) cancelAnimationFrame(raf); });
    hist.mount($('.sp-panel'), {title: 'Past results', format: function(e){ return {main: e.text}; }});
    readSegs(); fit(); fitText(resultEl, 'SPIN', 34);
    setTimeout(function(){ readSegs(); draw(); }, 60);   // pick up options restored from the last visit
  });
}
PLAYABLES['wheel-spinner'] = mountSpinner;

/* ==================================================================
   tools / word-counter
   ================================================================== */
/* ---------------- Word Counter ---------------- */
function mountWordCounter(container){
  mountEmbed(container, 'TOOL / WORD COUNTER', function(body){
    body.innerHTML =
      '<div class="tl-split wc-split"><div class="tl-main"><textarea class="tool-textarea" id="wc-in" placeholder="Paste or type text..."></textarea></div>'+
      '<div class="tl-side"><h3 class="tl-h">'+icon('hash',{size:14})+' Stats</h3><div class="stat-cards">'+
        '<div class="stat-card"><span>Words</span><b id="wc-words">0</b></div><div class="stat-card"><span>Characters</span><b id="wc-chars">0</b></div><div class="stat-card"><span>Sentences</span><b id="wc-sent">0</b></div>'+
        '<div class="stat-card"><span>Paragraphs</span><b id="wc-para">0</b></div><div class="stat-card"><span>Reading time</span><b id="wc-read">0s</b></div><div class="stat-card"><span>Avg word length</span><b id="wc-avg">—</b></div>'+
      '</div></div></div>';
    var input = body.querySelector('#wc-in');
    function analyze(){
      var text = input.value;
      var words = text.trim() ? text.trim().split(/\s+/).filter(Boolean) : [];
      var sentences = text.split(/[.!?]+/).filter(function(s){return s.trim();}).length;
      var paras = text.split(/\n\s*\n/).filter(function(p){return p.trim();}).length;
      var avg = words.length ? (words.join('').length/words.length).toFixed(1) : '—';
      body.querySelector('#wc-words').textContent = words.length;
      body.querySelector('#wc-chars').textContent = text.length;
      body.querySelector('#wc-sent').textContent = sentences;
      body.querySelector('#wc-para').textContent = paras;
      body.querySelector('#wc-avg').textContent = avg;
      body.querySelector('#wc-read').textContent = Math.round(words.length/200*60)+'s';
    }
    input.addEventListener('input', analyze);
    analyze();
  });
}
PLAYABLES['word-counter'] = mountWordCounter;

/* ==================================================================
   tools / world-clock
   ================================================================== */
// tools/world-clock.js
function mountWorldClock(container){
  mountEmbed(container, 'TOOL / WORLD CLOCK', function(body){
    var local = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    var zones = [];
    try { zones = Intl.supportedValuesOf('timeZone'); } catch(e){}
    if(zones.length < 10) zones = ['UTC','Australia/Brisbane','Australia/Sydney','Pacific/Auckland','Asia/Tokyo','Asia/Singapore','Asia/Kolkata','Asia/Dubai','Europe/London','Europe/Paris','America/New_York','America/Chicago','America/Los_Angeles'];
    if(zones.indexOf('UTC') < 0) zones.unshift('UTC');
    var picked = lsGet('vs-clocks', null) || [local, 'UTC', 'Europe/London', 'America/New_York'];
    var opts = zones.map(function(z){ return '<option value="' + z + '"></option>'; }).join('');
    body.innerHTML =
      '<div class="tool-row"><div class="field" style="flex:1;min-width:220px"><label for="wc-add">Add a place (type a city or timezone)</label><input id="wc-add" list="wc-zones" autocomplete="off" data-nopersist placeholder="e.g. Tokyo or America/Denver"><datalist id="wc-zones">' + opts + '</datalist></div>'+
        '<button class="game-btn" id="wc-addbtn">Add</button></div>'+
      '<div id="wc-grid" class="tool-grid"></div>'+
      '<div class="result-card"><div class="field-label" style="margin-bottom:10px">Plan a meeting</div>'+
        '<div class="tool-grid"><div class="field"><label for="wc-dt">Date &amp; time</label><input id="wc-dt" type="datetime-local"></div>'+
        '<div class="field"><label for="wc-from">In this timezone</label><select id="wc-from"></select></div></div><dl class="kv" id="wc-plan"></dl></div>';
    var $ = function(s){ return body.querySelector(s); };
    function label(z){ return z === 'UTC' ? 'UTC' : z.split('/').pop().replace(/_/g, ' '); }
    function parts(date, tz){
      var o = {}; new Intl.DateTimeFormat('en-GB', {timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'})
        .formatToParts(date).forEach(function(p){ o[p.type] = p.value; });
      if(o.hour === '24') o.hour = '00';
      return o;
    }
    function offsetMin(date, tz){
      var p = parts(date, tz);
      return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(date.getTime() / 1000) * 1000) / 60000);
    }
    function fmtOff(m){ var s = m < 0 ? '-' : '+', a = Math.abs(m); return 'UTC' + s + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''); }
    function draw(){
      var now = new Date(), lo = offsetMin(now, local);
      $('#wc-grid').innerHTML = picked.map(function(z){
        var p = parts(now, z), off = offsetMin(now, z), diff = (off - lo) / 60, h = +p.hour;
        return '<div class="result-card" style="margin:0"><div class="tool-row" style="justify-content:space-between;margin:0 0 6px"><span class="field-label">' + esc(label(z)) + (z === local ? ' · you' : '') + '</span>'+
          '<button type="button" class="hist-clear" data-rm="' + esc(z) + '" aria-label="Remove ' + esc(label(z)) + '">✕</button></div>'+
          '<div class="result-big" style="font-size:32px">' + p.hour + ':' + p.minute + '<span style="font-size:16px;color:var(--muted)">:' + p.second + '</span></div>'+
          '<div class="result-sub">' + p.day + '/' + p.month + '/' + p.year + ' · ' + fmtOff(off) + (z === local ? '' : ' · ' + (diff === 0 ? 'same time' : (diff > 0 ? '+' : '') + diff + 'h from you')) + ' · ' + (h >= 7 && h < 19 ? 'day' : 'night') + '</div></div>';
      }).join('') || '<div class="empty-state">Add a place to start.</div>';
    }
    function utcFrom(dtLocal, tz){
      var m = /^(\d+)-(\d+)-(\d+)T(\d+):(\d+)/.exec(dtLocal); if(!m) return null;
      var guess = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]);
      var d1 = new Date(guess - offsetMin(new Date(guess), tz) * 60000);
      return new Date(guess - offsetMin(d1, tz) * 60000);   // second pass settles daylight-saving edges
    }
    function plan(){
      var v = $('#wc-dt').value;
      if(!v){ $('#wc-plan').innerHTML = ''; return; }
      var at = utcFrom(v, $('#wc-from').value);
      if(!at || isNaN(at)){ $('#wc-plan').innerHTML = ''; return; }
      $('#wc-plan').innerHTML = picked.map(function(z){
        var p = parts(at, z);
        return '<dt>' + esc(label(z)) + '</dt><dd>' + p.day + '/' + p.month + '/' + p.year + ' ' + p.hour + ':' + p.minute + '</dd>';
      }).join('');
    }
    function save(){ lsSet('vs-clocks', picked); fillFrom(); draw(); plan(); }
    function fillFrom(){
      var keep = $('#wc-from').value || local;
      $('#wc-from').innerHTML = [local].concat(picked.filter(function(z){ return z !== local; })).map(function(z){ return '<option value="' + esc(z) + '">' + esc(label(z)) + '</option>'; }).join('');
      $('#wc-from').value = keep; if(!$('#wc-from').value) $('#wc-from').selectedIndex = 0;
    }
    function add(){
      var v = $('#wc-add').value.trim(); if(!v) return;
      var hit = zones.filter(function(z){ return z.toLowerCase() === v.toLowerCase(); })[0] ||
                zones.filter(function(z){ return label(z).toLowerCase() === v.toLowerCase(); })[0] ||
                zones.filter(function(z){ return z.toLowerCase().indexOf(v.toLowerCase().replace(/ /g, '_')) > -1; })[0];
      if(!hit){ notify('No timezone found for “' + v + '”', 'warn'); return; }
      if(picked.indexOf(hit) > -1){ notify(label(hit) + ' is already on the list', 'info'); return; }
      picked.push(hit); $('#wc-add').value = ''; save();
    }
    $('#wc-addbtn').addEventListener('click', add);
    $('#wc-add').addEventListener('keydown', function(e){ if(e.key === 'Enter') add(); });
    $('#wc-grid').addEventListener('click', function(e){
      var b = e.target.closest('[data-rm]'); if(!b) return;
      picked = picked.filter(function(z){ return z !== b.getAttribute('data-rm'); }); save();
    });
    body.addEventListener('input', function(e){ if(e.target.id === 'wc-dt') plan(); });
    body.addEventListener('change', function(e){ if(e.target.id === 'wc-from' || e.target.id === 'wc-dt') plan(); });
    var iv = setInterval(draw, 1000); onUnmount(body, function(){ clearInterval(iv); });
    fillFrom(); draw();
  });
}
PLAYABLES['world-clock'] = mountWorldClock;

/* ==================================================================
   tools / typing-test
   ================================================================== */
function mountTypingTest(container){
  mountEmbed(container, 'TOOL / TYPING SPEED TEST', function(body){
    var WORDS = ('the of and to in is you that it he was for on are as with his they at be this from I have or by one had not but what all were when we there can an your which their said if do will each about how up out them then she many some so these would other into has more her two like him see time could no make than first been its who now people my made over did down only way find use may water long little very after words called just where most know get through back much before go good new write our used me man too any day same right look think also around another came come work three word must because does part even place well such here take why things help put years different away again off went old number great tell men say small every found still between name should home big give air line set own under read last never us left end along while might next sound below saw something thought both few those always looked show large often together asked house don\'t world going want school important until form food keep children feet land side without boy once animals life enough took sometimes four head above kind began almost live page got earth need far hand high year mother light country father let night picture being study second soon story since white ever paper hard near sentence better best across during today however sure knew try told young sun thing whole hear example heard several change answer room sea against top turned learn point city play toward five using himself usually').replace(/don\\'t/g, 'don\'t').split(' ');
    body.innerHTML =
      '<div class="tool-row"><div class="field" style="width:150px"><label for="ty-time">Duration</label><select id="ty-time"><option value="15">15 seconds</option><option value="30" selected>30 seconds</option><option value="60">60 seconds</option><option value="120">2 minutes</option></select></div>'+
        '<label><input type="checkbox" id="ty-punct"> Capitals &amp; punctuation</label><button class="game-btn secondary" id="ty-new">New text (Esc)</button></div>'+
      '<div class="snake-hud"><span id="ty-wpm">WPM 0</span><span id="ty-acc">ACC 100%</span><span id="ty-left">30s</span><span id="ty-best">BEST 0</span></div>'+
      '<div class="ty-box" id="ty-box" tabindex="-1"><div class="ty-text" id="ty-text" aria-label="Text to type"></div>'+
        '<input id="ty-input" class="ty-input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" data-nopersist aria-label="Type here"></div>'+
      '<p class="hint" id="ty-msg">Click the text and start typing. The clock starts on your first key.</p>'+
      '<div class="result-card" id="ty-result" hidden></div>';
    var $ = function(s){ return body.querySelector(s); };
    var hist = toolHistory('typing-test');
    var target = '', startT = 0, timer = null, secs = 30, done = false;
    function rnd(n){ return Math.floor(Math.random() * n); }
    function gen(n){
      var out = [], punct = $('#ty-punct').checked;
      for(var i = 0; i < n; i++){
        var w = WORDS[rnd(WORDS.length)];
        if(punct){ if(i === 0 || /[.!?]$/.test(out[i - 1])) w = w[0].toUpperCase() + w.slice(1); if(Math.random() < .12) w += [',', '.', '.', '?', '!'][rnd(5)]; }
        out.push(w);
      }
      return out.join(' ');
    }
    function bestKey(){ return 'vs-typing-best-' + secs; }
    function render(){
      var typed = $('#ty-input').value, html = '';
      for(var i = 0; i < target.length; i++){
        var c = target[i], cls = i < typed.length ? (typed[i] === c ? 'ok' : 'bad') : (i === typed.length ? 'cur' : '');
        html += '<span class="' + cls + '">' + (c === ' ' ? '&nbsp;' : esc(c)) + '</span>';
      }
      $('#ty-text').innerHTML = html;
      var cur = $('#ty-text .cur'); if(cur){ var top = cur.offsetTop; $('#ty-text').scrollTop = Math.max(0, top - 40); }
    }
    function stats(){
      var typed = $('#ty-input').value, ok = 0;
      for(var i = 0; i < typed.length; i++) if(typed[i] === target[i]) ok++;
      var mins = Math.max((Date.now() - startT) / 60000, .0001);
      return {wpm: Math.round(ok / 5 / mins), raw: Math.round(typed.length / 5 / mins), acc: typed.length ? Math.round(ok / typed.length * 100) : 100, chars: typed.length, wrong: typed.length - ok};
    }
    function tick(){
      var left = Math.max(0, secs - (Date.now() - startT) / 1000), s = stats();
      $('#ty-left').textContent = Math.ceil(left) + 's'; $('#ty-wpm').textContent = 'WPM ' + s.wpm; $('#ty-acc').textContent = 'ACC ' + s.acc + '%';
      if(left <= 0) finish();
    }
    function finish(){
      if(done) return; done = true; clearInterval(timer); timer = null;
      var s = stats(); $('#ty-input').disabled = true;
      var best = lsGet(bestKey(), 0), newBest = s.wpm > best; if(newBest){ lsSet(bestKey(), s.wpm); $('#ty-best').textContent = 'BEST ' + s.wpm; }
      $('#ty-result').hidden = false;
      $('#ty-result').innerHTML = '<div class="result-big">' + s.wpm + ' WPM</div><div class="result-sub">' + s.acc + '% accuracy · ' + s.raw + ' raw WPM · ' + s.wrong + ' mistakes · ' + secs + ' seconds' + (newBest ? ' · new best!' : '') + '</div>'+
        '<div class="tool-row"><button class="game-btn" id="ty-again">Try again</button></div>';
      hist.add({wpm: s.wpm, acc: s.acc, secs: secs});
    }
    function reset(){
      clearInterval(timer); timer = null; done = false; startT = 0; secs = +$('#ty-time').value;
      target = gen(Math.max(60, secs * 3)); $('#ty-input').value = ''; $('#ty-input').disabled = false;
      $('#ty-result').hidden = true; $('#ty-left').textContent = secs + 's'; $('#ty-wpm').textContent = 'WPM 0'; $('#ty-acc').textContent = 'ACC 100%';
      $('#ty-best').textContent = 'BEST ' + lsGet(bestKey(), 0); $('#ty-msg').textContent = 'Click the text and start typing. The clock starts on your first key.';
      render(); $('#ty-input').focus({preventScroll: true});
    }
    $('#ty-input').addEventListener('input', function(){
      if(done) return;
      if(!startT){ startT = Date.now(); timer = setInterval(tick, 100); $('#ty-msg').textContent = 'Go!'; }
      if(this.value.length >= target.length - 20) target += ' ' + gen(40);
      render(); tick();
    });
    $('#ty-input').addEventListener('keydown', function(e){ if(e.key === 'Escape'){ e.preventDefault(); reset(); } });
    $('#ty-box').addEventListener('click', function(){ $('#ty-input').focus(); });
    body.addEventListener('click', function(e){ if(e.target.id === 'ty-again') reset(); });
    $('#ty-new').addEventListener('click', reset);
    $('#ty-time').addEventListener('change', reset); $('#ty-punct').addEventListener('change', reset);
    onUnmount(body, function(){ clearInterval(timer); });
    hist.mount(body, {title: 'Past runs', format: function(e){ return {main: e.wpm + ' WPM · ' + e.acc + '%', sub: e.secs + ' seconds'}; }});
    reset();
  });
}
PLAYABLES['typing-test'] = mountTypingTest;

/* ==================================================================
   tools / image-editor
   ================================================================== */
function mountImageEditor(container){
  mountEmbed(container, 'TOOL / IMAGE EDITOR', function(body){
    body.innerHTML =
      '<input type="file" id="ie-file" accept="image/*,.heic,.heif,.avif,.ico,.bmp,.tif,.tiff,.svg,.gif,.webp,.jfif">'+
      '<div class="ie-layout"><div class="ie-stage"><canvas id="ie-canvas"></canvas><p class="hint" id="ie-info">Choose an image to start.</p></div>'+
      '<div class="ie-panel">'+
        '<div class="tool-row"><button class="game-btn secondary" data-op="rl">⟲ Rotate</button><button class="game-btn secondary" data-op="rr">⟳ Rotate</button><button class="game-btn secondary" data-op="fh">⇋ Flip</button><button class="game-btn secondary" data-op="fv">⇅ Flip</button></div>'+
        ['brightness:Brightness:-100:100:0','contrast:Contrast:-100:100:0','saturation:Saturation:-100:100:0','blur:Blur:0:12:0'].map(function(a){ a = a.split(':'); return '<div class="field"><label for="ie-'+a[0]+'">'+a[1]+' <span id="ie-'+a[0]+'-v">'+a[4]+'</span></label><input id="ie-'+a[0]+'" type="range" min="'+a[2]+'" max="'+a[3]+'" value="'+a[4]+'"></div>'; }).join('')+
        '<div class="tool-row"><label><input type="checkbox" id="ie-gray"> Greyscale</label><label><input type="checkbox" id="ie-sepia"> Sepia</label><label><input type="checkbox" id="ie-invert"> Invert</label></div>'+
        '<div class="field"><span class="field-label">Crop (% removed from each side)</span><div class="tool-grid two">'+['top:Top','bottom:Bottom','left:Left','right:Right'].map(function(a){ a = a.split(':'); return '<div class="field"><label for="ie-c'+a[0]+'">'+a[1]+' <span id="ie-c'+a[0]+'-v">0</span></label><input id="ie-c'+a[0]+'" type="range" min="0" max="45" value="0"></div>'; }).join('')+'</div></div>'+
        '<div class="tool-row"><select id="ie-fmt"><option value="image/png">PNG</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select>'+
          '<button class="game-btn" id="ie-save" disabled>Download</button><button class="game-btn secondary" id="ie-reset">Reset edits</button></div>'+
      '</div></div>';
    var $ = function(s){ return body.querySelector(s); };
    var im = null, name = 'image', rot = 0, fh = false, fv = false, canBlur = (function(){ try { return 'filter' in document.createElement('canvas').getContext('2d'); } catch(e){ return false; } })();
    if(!canBlur) $('#ie-blur').closest('.field').hidden = true;
    function val(id){ return +$('#ie-' + id).value; }
    function render(cv, maxDim){
      var cl = val('cleft') / 100, cr = val('cright') / 100, ct = val('ctop') / 100, cb = val('cbottom') / 100;
      var sx = im.naturalWidth * cl, sy = im.naturalHeight * ct, sw = Math.max(2, im.naturalWidth * (1 - cl - cr)), sh = Math.max(2, im.naturalHeight * (1 - ct - cb));
      var swap = rot % 2 === 1, ow = swap ? sh : sw, oh = swap ? sw : sh, k = maxDim ? Math.min(1, maxDim / Math.max(ow, oh)) : 1;
      cv.width = Math.max(1, Math.round(ow * k)); cv.height = Math.max(1, Math.round(oh * k));
      var c = cv.getContext('2d', {willReadFrequently: true});
      c.save(); c.translate(cv.width / 2, cv.height / 2); c.rotate(rot * Math.PI / 2); c.scale(fh ? -1 : 1, fv ? -1 : 1);
      if(canBlur && val('blur')) c.filter = 'blur(' + (val('blur') * k) + 'px)';
      c.drawImage(im, sx, sy, sw, sh, -sw * k / 2, -sh * k / 2, sw * k, sh * k); c.restore();
      var b = val('brightness') * 2.55, ct2 = val('contrast') / 100 * 255, f = 259 * (ct2 + 255) / (255 * (259 - ct2)), sat = 1 + val('saturation') / 100;
      var gray = $('#ie-gray').checked, sepia = $('#ie-sepia').checked, inv = $('#ie-invert').checked;
      if(b || ct2 || sat !== 1 || gray || sepia || inv){
        var d = c.getImageData(0, 0, cv.width, cv.height), p = d.data;
        for(var i = 0; i < p.length; i += 4){
          var r = p[i], g = p[i + 1], bl = p[i + 2];
          r = f * (r + b - 128) + 128; g = f * (g + b - 128) + 128; bl = f * (bl + b - 128) + 128;
          var l = .299 * r + .587 * g + .114 * bl; r = l + (r - l) * sat; g = l + (g - l) * sat; bl = l + (bl - l) * sat;
          if(gray){ r = g = bl = .299 * r + .587 * g + .114 * bl; }
          if(sepia){ var tr = .393 * r + .769 * g + .189 * bl, tg = .349 * r + .686 * g + .168 * bl, tb = .272 * r + .534 * g + .131 * bl; r = tr; g = tg; bl = tb; }
          if(inv){ r = 255 - r; g = 255 - g; bl = 255 - bl; }
          p[i] = r < 0 ? 0 : r > 255 ? 255 : r; p[i + 1] = g < 0 ? 0 : g > 255 ? 255 : g; p[i + 2] = bl < 0 ? 0 : bl > 255 ? 255 : bl;
        }
        c.putImageData(d, 0, 0);
      }
    }
    function update(){
      ['brightness', 'contrast', 'saturation', 'blur', 'ctop', 'cbottom', 'cleft', 'cright'].forEach(function(k){ $('#ie-' + k + '-v').textContent = $('#ie-' + k).value; });
      if(!im) return;
      render($('#ie-canvas'), 1000);
      var sw = Math.round(im.naturalWidth * (1 - val('cleft') / 100 - val('cright') / 100)), sh = Math.round(im.naturalHeight * (1 - val('ctop') / 100 - val('cbottom') / 100));
      $('#ie-info').textContent = (rot % 2 ? sh + ' × ' + sw : sw + ' × ' + sh) + ' px output';
    }
    $('#ie-file').addEventListener('change', function(){
      var f = this.files && this.files[0]; if(!f) return;
      var url = URL.createObjectURL(f), img = new Image();
      img.onload = function(){ im = img; name = f.name.replace(/\.[^.]+$/, ''); $('#ie-save').disabled = false; reset(); };
      img.onerror = function(){ notify('This browser can’t read that image format', 'err'); URL.revokeObjectURL(url); };
      img.src = url;
    });
    function reset(){
      rot = 0; fh = fv = false;
      body.querySelectorAll('.ie-panel input[type=range]').forEach(function(r){ r.value = r.id.indexOf('ie-c') === 0 ? 0 : 0; });
      ['gray', 'sepia', 'invert'].forEach(function(k){ $('#ie-' + k).checked = false; });
      update();
    }
    $('.ie-panel').addEventListener('input', update); $('.ie-panel').addEventListener('change', update);
    $('.ie-panel').addEventListener('click', function(e){
      var b = e.target.closest('[data-op]'); if(!b || !im) return;
      var op = b.getAttribute('data-op'); if(op === 'rl') rot = (rot + 3) % 4; else if(op === 'rr') rot = (rot + 1) % 4; else if(op === 'fh') fh = !fh; else fv = !fv; update();
    });
    $('#ie-reset').addEventListener('click', reset);
    $('#ie-save').addEventListener('click', function(){
      if(!im) return; var cv = document.createElement('canvas'), t = $('#ie-fmt').value; render(cv, 0);
      var ext = t === 'image/jpeg' ? 'jpg' : t === 'image/webp' ? 'webp' : 'png';
      cv.toBlob(function(b){ saveBlob(name + '-edited.' + ext, b); }, t, .92);
    });
  });
}
PLAYABLES['image-editor'] = mountImageEditor;


/* ==================================================================
   tools / speed-test
   Browser-only throughput check using Cloudflare's public speed-test endpoints.
   ================================================================== */
function mountSpeedTest(container){
  mountEmbed(container, 'TOOL / INTERNET SPEED TEST', function(body){
    body.innerHTML = '<div class="st-wrap"><div class="st-metrics"><div class="st-metric"><span>LATENCY</span><b id="st-ping">—</b><small>ms</small></div><div class="st-metric"><span>DOWNLOAD</span><b id="st-down">—</b><small>Mbps</small></div><div class="st-metric"><span>UPLOAD</span><b id="st-up">—</b><small>Mbps</small></div></div><div class="tool-row"><button class="game-btn" id="st-run">Run speed test</button></div><p class="tool-msg" id="st-msg">Uses a small amount of data. Results vary with Wi-Fi, other traffic and your connection.</p></div>';
    var $ = function(s){return body.querySelector(s);}, running=false;
    async function timedFetch(url, opts, timeout){
      var ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = setTimeout(function(){if(ctl)ctl.abort();}, timeout || 15000);
      var start = performance.now();
      try { var r = await fetch(url, Object.assign({}, opts || {}, ctl ? {signal:ctl.signal} : {})); if(!r.ok) throw new Error('HTTP '+r.status); return {response:r,ms:performance.now()-start}; }
      finally { clearTimeout(timer); }
    }
    $('#st-run').addEventListener('click', async function(){
      if(running)return; running=true; $('#st-run').disabled=true;
      ['#st-ping','#st-down','#st-up'].forEach(function(s){$(s).textContent='…';});
      $('#st-msg').textContent='Checking latency…';
      try{
        var pings=[];
        for(var i=0;i<3;i++){var p=await timedFetch('https://speed.cloudflare.com/__down?bytes=1000&cache='+Date.now()+'-'+i, {cache:'no-store'}, 10000); await p.response.arrayBuffer(); pings.push(p.ms);}
        pings.sort(function(a,b){return a-b;}); $('#st-ping').textContent=Math.round(pings[1]);
        $('#st-msg').textContent='Measuring download…';
        var downBytes=5000000, d=await timedFetch('https://speed.cloudflare.com/__down?bytes='+downBytes+'&cache='+Date.now(), {cache:'no-store'}, 20000);
        var data=await d.response.arrayBuffer(); var down=data.byteLength*8/(d.ms/1000)/1000000;
        $('#st-down').textContent=down.toFixed(1);
        $('#st-msg').textContent='Measuring upload…';
        var upBytes=1000000, payload=new Uint8Array(upBytes);
        if(window.crypto && crypto.getRandomValues){ for(var off=0;off<payload.length;off+=65536) crypto.getRandomValues(payload.subarray(off,Math.min(off+65536,payload.length))); }
        var u=await timedFetch('https://speed.cloudflare.com/__up', {method:'POST',body:payload,headers:{'Content-Type':'application/octet-stream'},cache:'no-store'}, 20000);
        await u.response.arrayBuffer(); var up=upBytes*8/(u.ms/1000)/1000000;
        $('#st-up').textContent=up.toFixed(1);
        $('#st-msg').textContent='Test complete. Approximate browser measurements, not a certified ISP speed test.';
      }catch(e){
        ['#st-ping','#st-down','#st-up'].forEach(function(s){if($(s).textContent==='…')$(s).textContent='—';});
        $('#st-msg').textContent='The test could not reach the measurement service. Check your connection, disable blocking extensions for this page, or try again later.';
      }finally{running=false;$('#st-run').disabled=false;}
    });
  });
}
PLAYABLES['speed-test'] = mountSpeedTest;

/* ==================================================================
   tools / qr-scanner
   Camera scanning when supported, plus local image upload fallback.
   ================================================================== */
function mountQrScanner(container){
  mountEmbed(container, 'TOOL / QR CODE SCANNER', function(body){
    body.innerHTML = '<div class="qrscan-layout"><div><div class="tool-row"><button type="button" class="game-btn" id="qr-camera">Start camera</button><button type="button" class="game-btn secondary" id="qr-stop" disabled>Stop camera</button></div><video id="qr-video" playsinline muted hidden></video><canvas id="qr-canvas" hidden></canvas><p class="tool-msg" id="qr-status">Use the camera or choose a picture containing a QR code.</p></div><div><label class="field"><span class="field-label">Scan an image</span><input type="file" id="qr-file" accept="image/*"></label><label class="field"><span class="field-label">Decoded content</span><textarea id="qr-result" class="tool-textarea" rows="4" readonly placeholder="Scanned text or link appears here"></textarea></label><div class="tool-row"><button type="button" class="game-btn secondary" id="qr-copy" disabled>Copy result</button></div></div></div>';
    var $=function(s){return body.querySelector(s);}, stream=null, scanTimer=null, detector=null, useJsQr=false, fallbackLoading=null;
    function stop(){if(scanTimer){clearTimeout(scanTimer);scanTimer=null;}if(stream){stream.getTracks().forEach(function(t){t.stop();});stream=null;}$('#qr-video').srcObject=null;$('#qr-video').hidden=true;$('#qr-stop').disabled=true;$('#qr-camera').disabled=false;}
    function result(value){if(!value)return;$('#qr-result').value=value;$('#qr-copy').disabled=false;$('#qr-status').textContent='QR code detected.';}
    function ensureScanner(){
      if('BarcodeDetector' in window){try{detector=new BarcodeDetector({formats:['qr_code']});return Promise.resolve();}catch(e){}}
      useJsQr=true;
      if(window.jsQR)return Promise.resolve();
      if(fallbackLoading)return fallbackLoading;
      fallbackLoading=new Promise(function(resolve,reject){var s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';s.onload=function(){window.jsQR?resolve():reject(new Error('QR fallback library did not load.'));};s.onerror=function(){reject(new Error('Native QR detection is unavailable and the fallback library could not load. Check your connection.'));};document.head.appendChild(s);});
      return fallbackLoading;
    }
    async function decodeImageSource(source,w,h){
      if(detector){var found=await detector.detect(source);return found&&found.length?found[0].rawValue:null;}
      var canvas=$('#qr-canvas'),ctx=canvas.getContext('2d');canvas.width=w;canvas.height=h;ctx.drawImage(source,0,0,w,h);
      var pixels=ctx.getImageData(0,0,w,h);var hit=window.jsQR(pixels.data,w,h,{inversionAttempts:'attemptBoth'});return hit?hit.data:null;
    }
    async function scanVideo(){
      if(!stream)return;
      try{var video=$('#qr-video'),value=await decodeImageSource(video,video.videoWidth,video.videoHeight);if(value){result(value);stop();return;}}
      catch(e){}
      if(stream)scanTimer=setTimeout(scanVideo,250);
    }
    $('#qr-camera').addEventListener('click',async function(){
      try{
        await ensureScanner();
        if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('Camera access is unavailable. Open this page on HTTPS or localhost, or upload an image instead.');
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        $('#qr-video').srcObject=stream;$('#qr-video').hidden=false;$('#qr-video').style.width='100%';$('#qr-video').style.maxWidth='480px';
        await $('#qr-video').play();$('#qr-stop').disabled=false;$('#qr-camera').disabled=true;$('#qr-status').textContent='Point the camera at a QR code…';scanVideo();
      }catch(e){stop();$('#qr-status').textContent=e.message||'Could not start camera. Upload an image containing the QR code instead.';}
    });
    $('#qr-stop').addEventListener('click',stop);
    $('#qr-file').addEventListener('change',async function(){
      var f=this.files&&this.files[0];if(!f)return;
      try{
        await ensureScanner();
        var bitmap=await createImageBitmap(f);
        var value=await decodeImageSource(bitmap,bitmap.width,bitmap.height);bitmap.close&&bitmap.close();
        if(value)result(value);else $('#qr-status').textContent='No QR code found in that image.';
      }catch(e){$('#qr-status').textContent=e.message||'Could not decode this image in the current browser.';}
      this.value='';
    });
    $('#qr-copy').addEventListener('click',function(){copyText($('#qr-result').value);});
    onUnmount(body,function(){stop();});
  });
}
PLAYABLES['qr-scanner'] = mountQrScanner;

/* ==================================================================
   tools / pdf-tools
   PDF merge and page-range extraction using pdf-lib in the browser.
   ================================================================== */
function mountPdfTools(container){
  mountEmbed(container, 'TOOL / PDF TOOLKIT', function(body){
    body.innerHTML = '<p class="tool-msg">Files are processed in your browser. The open-source pdf-lib library loads from a CDN when first used. Merge, split, reorder and rotate are supported. Structural optimisation does not re-encode embedded images, so a smaller file is not guaranteed.</p><div class="tool-row"><label class="field"><span class="field-label">Mode</span><select id="pdf-mode"><option value="merge">Merge PDFs</option><option value="split">Extract page range</option><option value="reorder">Reorder pages</option><option value="rotate">Rotate pages</option><option value="optimise">Optimise PDF structure</option></select></label><label class="field"><span class="field-label">PDF files</span><input type="file" id="pdf-files" accept="application/pdf,.pdf" multiple></label></div><div id="pdf-file-list" class="tool-output">Choose PDF files.</div><div class="tool-row" id="pdf-range-wrap" hidden><label class="field"><span class="field-label">Pages (e.g. 1-3, 5, 8-10)</span><input type="text" id="pdf-range" placeholder="1-3, 5"></label></div><div class="tool-row" id="pdf-order-wrap" hidden><label class="field"><span class="field-label">New page order (comma-separated, e.g. 3,1,2)</span><input type="text" id="pdf-order" placeholder="3,1,2"></label></div><div class="tool-row" id="pdf-rotate-wrap" hidden><label class="field"><span class="field-label">Rotation</span><select id="pdf-rotation"><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">270° clockwise</option></select></label><label class="field"><span class="field-label">Pages to rotate (blank = all)</span><input type="text" id="pdf-rotate-pages" placeholder="1-3, 5"></label></div><div class="tool-row"><button type="button" class="game-btn" id="pdf-run">Create PDF</button></div><p class="tool-msg" id="pdf-status" role="status" aria-live="polite"></p>';
    var $=function(s){return body.querySelector(s);},files=[];
    function updateMode(){var m=$('#pdf-mode').value;$('#pdf-range-wrap').hidden=m!=='split';$('#pdf-order-wrap').hidden=m!=='reorder';$('#pdf-rotate-wrap').hidden=m!=='rotate';$('#pdf-files').multiple=m==='merge';}
    $('#pdf-mode').addEventListener('change',updateMode);updateMode();
    $('#pdf-files').addEventListener('change',function(){files=Array.from(this.files||[]);$('#pdf-file-list').textContent=files.length?files.map(function(f,i){return (i+1)+'. '+f.name+' ('+fmtSize(f.size)+')';}).join('\n'):'Choose PDF files.';});
    function loadLib(){if(window.PDFLib)return Promise.resolve(window.PDFLib);return new Promise(function(resolve,reject){var sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';sc.onload=function(){window.PDFLib?resolve(window.PDFLib):reject(new Error('PDF library did not initialise.'));};sc.onerror=function(){reject(new Error('Could not load pdf-lib. Check your connection or content blocker.'));};document.head.appendChild(sc);});}
    function parsePages(value,count,allIfBlank){var set=new Set();if(!value.trim()&&allIfBlank){for(var i=1;i<=count;i++)set.add(i-1);return Array.from(set);}if(!value.trim())throw new Error('Enter at least one page number.');value.split(',').forEach(function(part){var m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);if(!m)throw new Error('Use page numbers and ranges such as 1-3, 5.');var a=Number(m[1]),b=Number(m[2]||m[1]);if(a<1||b<a||b>count)throw new Error('Page range is outside this PDF (1–'+count+').');for(var n=a;n<=b;n++)set.add(n-1);});return Array.from(set).sort(function(a,b){return a-b;});}
    $('#pdf-run').addEventListener('click',async function(){if(!files.length){$('#pdf-status').textContent='Choose at least one PDF first.';return;}var mode=$('#pdf-mode').value,btn=this;btn.disabled=true;$('#pdf-status').textContent='Processing…';try{var lib=await loadLib(),out=await lib.PDFDocument.create();if(mode==='merge'){for(var f of files){var src=await lib.PDFDocument.load(await f.arrayBuffer());(await out.copyPages(src,src.getPageIndices())).forEach(function(pg){out.addPage(pg);});}}else{if(files.length!==1)throw new Error('Choose exactly one PDF for this operation.');var src2=await lib.PDFDocument.load(await files[0].arrayBuffer()),count=src2.getPageCount();if(mode==='split'){var selected=parsePages($('#pdf-range').value,count,false);(await out.copyPages(src2,selected)).forEach(function(pg){out.addPage(pg);});}else if(mode==='reorder'){var order=$('#pdf-order').value.split(',').map(function(v){return Number(v.trim());});if(!order.length||order.some(function(v){return !Number.isInteger(v)||v<1||v>count;})||new Set(order).size!==order.length)throw new Error('Enter a valid page order without duplicates, e.g. 3,1,2. Pages may be omitted.');(await out.copyPages(src2,order.map(function(v){return v-1;}))).forEach(function(pg){out.addPage(pg);});}else if(mode==='rotate'){var pages=src2.getPages(),degrees=Number($('#pdf-rotation').value),targets=parsePages($('#pdf-rotate-pages').value,count,true);targets.forEach(function(i){var pg=pages[i];pg.setRotation(lib.degrees((pg.getRotation().angle+degrees)%360));});(await out.copyPages(src2,src2.getPageIndices())).forEach(function(pg){out.addPage(pg);});}else if(mode==='optimise'){(await out.copyPages(src2,src2.getPageIndices())).forEach(function(pg){out.addPage(pg);});}}
      if(!out.getPageCount())throw new Error('No pages were selected.');var bytes=await out.save({useObjectStreams:true}),base=mode==='merge'?'merged.pdf':files[0].name.replace(/\.pdf$/i,'')+'-'+mode+'.pdf';saveBlob(base,new Blob([bytes],{type:'application/pdf'}));$('#pdf-status').textContent='Created '+base+' · '+out.getPageCount()+' page(s) · '+fmtSize(bytes.length)+'.';}catch(e){$('#pdf-status').textContent=e.message||'Could not process these PDFs.';}finally{btn.disabled=false;}});
  });
}
PLAYABLES['pdf-tools'] = mountPdfTools;

/* ==================================================================
   tools / text-to-image
   Render text at exact pixel dimensions to a downloadable PNG.
   ================================================================== */
function mountTextToImage(container){
  mountEmbed(container, 'TOOL / TEXT TO IMAGE SIZE', function(body){
    body.innerHTML = '<div class="tl-split"><div class="tl-main"><label class="field"><span class="field-label">Text</span><textarea id="ti-text" class="tool-textarea" rows="5" placeholder="Type or paste text to render…">Velocity Systems</textarea></label><div class="tool-row"><label class="field"><span class="field-label">Width (px)</span><input type="number" id="ti-w" min="1" max="6000" value="1200"></label><label class="field"><span class="field-label">Height (px)</span><input type="number" id="ti-h" min="1" max="6000" value="630"></label></div><div class="tool-row"><label class="field"><span class="field-label">Font size (px)</span><input type="number" id="ti-size" min="1" max="500" value="64"></label><label class="field"><span class="field-label">Alignment</span><select id="ti-align"><option value="center">Center</option><option value="left">Left</option><option value="right">Right</option></select></label></div><div class="tool-row"><label class="field"><span class="field-label">Text colour</span><input type="color" id="ti-color" value="#ffffff"></label><label class="field"><span class="field-label">Background</span><input type="color" id="ti-bg" value="#17191f"></label></div><label class="field"><span class="field-label">Font family</span><select id="ti-font"><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="monospace">Monospace</option><option value="sans-serif">Sans serif</option></select></label><div class="tool-row"><button type="button" class="game-btn" id="ti-download">Download PNG</button></div></div><div class="tl-side"><h3 class="tl-h">Preview</h3><canvas id="ti-canvas" style="width:100%;height:auto;border:1px solid var(--line);border-radius:var(--rad)"></canvas><p class="tool-msg" id="ti-meta"></p></div></div>';
    var $=function(s){return body.querySelector(s);}, canvas=$('#ti-canvas'),ctx=canvas.getContext('2d');
    function draw(){
      var w=Math.max(1,Math.min(6000,parseInt($('#ti-w').value,10)||1)),h=Math.max(1,Math.min(6000,parseInt($('#ti-h').value,10)||1)),size=Math.max(1,Math.min(500,parseInt($('#ti-size').value,10)||1));
      canvas.width=w;canvas.height=h;ctx.fillStyle=$('#ti-bg').value;ctx.fillRect(0,0,w,h);ctx.fillStyle=$('#ti-color').value;ctx.font=size+'px "'+$('#ti-font').value+'"';ctx.textBaseline='middle';ctx.textAlign=$('#ti-align').value;
      var x=ctx.textAlign==='left'?Math.min(w-1,Math.round(size*.35)):ctx.textAlign==='right'?Math.max(1,w-Math.round(size*.35)):w/2;
      var lines=$('#ti-text').value.split('\n'),lineH=size*1.25,total=lineH*lines.length,y=(h-total)/2+lineH/2;
      lines.forEach(function(line,i){ctx.fillText(line,x,y+i*lineH,Math.max(1,w-size*.7));});
      $('#ti-meta').textContent=w+' × '+h+' px · PNG';
    }
    ['#ti-text','#ti-w','#ti-h','#ti-size','#ti-align','#ti-color','#ti-bg','#ti-font'].forEach(function(s){$(s).addEventListener('input',draw);$(s).addEventListener('change',draw);});
    $('#ti-download').addEventListener('click',function(){canvas.toBlob(function(b){if(b)saveBlob('text-image.png',b);},'image/png');});
    draw();
  });
}
PLAYABLES['text-to-image'] = mountTextToImage;

/* ==================================================================
   tools / URL encoder and decoder
   ================================================================== */
function mountUrlEncoder(container){
  mountEmbed(container, 'TOOL / URL ENCODER & DECODER', function(body){
    body.innerHTML='<div class="tool-row"><label class="field"><span class="field-label">Operation</span><select id="ue-mode"><option value="component-encode">Encode component</option><option value="component-decode">Decode component</option><option value="url-encode">Encode full URL</option><option value="url-decode">Decode full URL</option></select></label></div><div class="tool-grid"><label class="field"><span class="field-label">Input</span><textarea id="ue-in" class="tool-textarea" rows="7" placeholder="Paste a URL or query parameter…"></textarea></label><label class="field"><span class="field-label">Output</span><textarea id="ue-out" class="tool-textarea" rows="7" readonly placeholder="Encoded or decoded result appears here"></textarea></label></div><div class="tool-row"><button type="button" class="game-btn" id="ue-run">Convert</button><button type="button" class="game-btn secondary" id="ue-copy">Copy output</button><button type="button" class="game-btn secondary" id="ue-clear">Clear</button><span class="hint" id="ue-status" aria-live="polite"></span></div><p class="tool-msg">Use <b>Encode component</b> for individual query values. Use <b>Encode full URL</b> when you need to preserve URL separators such as <code>https://</code>, <code>/</code> and <code>&amp;</code>.</p>';
    var $=function(s){return body.querySelector(s);};
    function run(){try{var v=$('#ue-in').value,m=$('#ue-mode').value;$('#ue-out').value=m==='component-encode'?encodeURIComponent(v):m==='component-decode'?decodeURIComponent(v):m==='url-encode'?encodeURI(v):decodeURI(v);$('#ue-status').textContent='Converted';}catch(e){$('#ue-out').value='';$('#ue-status').textContent='Invalid encoded input: '+(e.message||'decode failed');}}
    $('#ue-run').addEventListener('click',run);$('#ue-in').addEventListener('input',run);$('#ue-mode').addEventListener('change',run);
    $('#ue-copy').addEventListener('click',function(){copyText($('#ue-out').value);$('#ue-status').textContent='Copied output';});
    $('#ue-clear').addEventListener('click',function(){$('#ue-in').value='';$('#ue-out').value='';$('#ue-status').textContent='';$('#ue-in').focus();});
  });
}
PLAYABLES['url-encoder'] = mountUrlEncoder;

/* ==================================================================
   tools / file checksum verifier
   ================================================================== */
function mountChecksumVerifier(container){
  mountEmbed(container, 'TOOL / FILE CHECKSUM VERIFIER', function(body){
    body.innerHTML='<div class="field"><span class="field-label">Choose file</span><input id="cv-file" type="file" data-nopersist></div><div class="tool-row"><label class="field"><span class="field-label">Algorithm</span><select id="cv-algo"><option>SHA-256</option><option>SHA-384</option><option>SHA-512</option><option>SHA-1</option></select></label></div><label class="field"><span class="field-label">Expected checksum (optional)</span><input id="cv-expected" spellcheck="false" autocomplete="off" placeholder="Paste a checksum to verify against"></label><div class="tool-row"><button type="button" class="game-btn" id="cv-run">Calculate checksum</button><button type="button" class="game-btn secondary" id="cv-copy" disabled>Copy checksum</button></div><div class="tool-output" id="cv-out" aria-live="polite">Select a file to calculate its checksum.</div><p class="tool-msg">The file is read locally in your browser. SHA-1 is provided for compatibility, not for security-sensitive use. Large files may use significant memory.</p>';
    var $=function(s){return body.querySelector(s);}, digest='';
    $('#cv-run').addEventListener('click',async function(){var f=$('#cv-file').files[0];if(!f){$('#cv-out').textContent='Choose a file first.';return;}if(!window.crypto||!crypto.subtle){$('#cv-out').textContent='Web Crypto is unavailable. Open this page over HTTPS or localhost and try again.';return;}var btn=$('#cv-run');btn.disabled=true;btn.textContent='Calculating…';$('#cv-copy').disabled=true;try{var buf=await f.arrayBuffer(),hash=await crypto.subtle.digest($('#cv-algo').value,buf);digest=Array.from(new Uint8Array(hash)).map(function(b){return b.toString(16).padStart(2,'0');}).join('');var expected=$('#cv-expected').value.trim().replace(/\s+/g,'').toLowerCase();var verdict=expected?(expected===digest?'MATCH — checksum verified':'NO MATCH — checksums differ'):'No expected checksum supplied.';$('#cv-out').innerHTML='<div class="tool-msg">'+esc(f.name)+' · '+fmtSize(f.size)+' · '+esc($('#cv-algo').value)+'</div><code class="checksum-value">'+digest+'</code><div class="checksum-verdict '+(expected?(expected===digest?'ok':'bad'):'')+'">'+esc(verdict)+'</div>';$('#cv-copy').disabled=false;}catch(e){$('#cv-out').textContent='Could not read or hash this file: '+(e.message||'unknown error');}finally{btn.disabled=false;btn.textContent='Calculate checksum';}});
    $('#cv-copy').addEventListener('click',function(){if(digest)copyText(digest);});
  });
}
PLAYABLES['checksum-verifier'] = mountChecksumVerifier;

/* ==================================================================
   tools / batch filename cleaner
   ================================================================== */
function mountFilenameCleaner(container){
  mountEmbed(container, 'TOOL / BATCH FILENAME CLEANER', function(body){
    body.innerHTML='<div class="field"><span class="field-label">Choose files</span><input id="fn-files" type="file" multiple data-nopersist></div><div class="tool-grid"><label class="field"><span class="field-label">Replace spaces with</span><select id="fn-spaces"><option value="-">Hyphen (-)</option><option value="_">Underscore (_)</option><option value="">Remove spaces</option><option value=" ">Keep spaces</option></select></label><label class="field"><span class="field-label">Letter case</span><select id="fn-case"><option value="keep">Keep original</option><option value="lower">lowercase</option><option value="upper">UPPERCASE</option></select></label><label class="field"><span class="field-label">Prefix</span><input id="fn-prefix" placeholder="e.g. project-"></label><label class="field"><span class="field-label">Suffix (before extension)</span><input id="fn-suffix" placeholder="e.g. -final"></label></div><div class="tool-row"><label><input type="checkbox" id="fn-safe" checked> Remove unsupported filename characters</label><label><input type="checkbox" id="fn-number"> Add sequence numbers</label></div><div class="tool-row"><button type="button" class="game-btn" id="fn-preview">Preview names</button><button type="button" class="game-btn secondary" id="fn-download" disabled>Download renamed files (.zip)</button></div><div id="fn-status" class="tool-msg">Choose files to preview the new names. Files stay on your device.</div><div id="fn-list" class="gd-list"></div>';
    var $=function(s){return body.querySelector(s);}, selected=[];
    function cleanedName(name,i){var dot=name.lastIndexOf('.'),base=dot>0?name.slice(0,dot):name,ext=dot>0?name.slice(dot):'';var sp=$('#fn-spaces').value;base=base.replace(/\s+/g,sp);if($('#fn-safe').checked)base=base.replace(/[<>:"/\\|?*\x00-\x1F]/g,'').replace(/[. ]+$/g,'').replace(/^\.+/g,'');var cs=$('#fn-case').value;if(cs==='lower'){base=base.toLowerCase();ext=ext.toLowerCase();}if(cs==='upper'){base=base.toUpperCase();ext=ext.toUpperCase();}base=$('#fn-prefix').value+base+$('#fn-suffix').value;if($('#fn-number').checked)base=String(i+1).padStart(2,'0')+'-'+base;if(!base)base='file-'+(i+1);return base+ext;}
    function preview(){selected=Array.from($('#fn-files').files||[]);if(!selected.length){$('#fn-status').textContent='Choose at least one file first.';$('#fn-list').innerHTML='';$('#fn-download').disabled=true;return;}var seen={};var entries=selected.map(function(f,i){var name=cleanedName(f.name,i),unique=name,n=2;while(seen[unique.toLowerCase()]){var dot=name.lastIndexOf('.');unique=(dot>0?name.slice(0,dot):name)+'-'+n+(dot>0?name.slice(dot):'');n++;}seen[unique.toLowerCase()]=true;return {file:f,name:unique};});selected=entries;$('#fn-list').innerHTML=entries.map(function(it){return '<div class="gd-row"><div class="gd-main"><div class="gd-title">'+esc(it.name)+'</div><div class="gd-sub">'+esc(it.file.name)+' · '+fmtSize(it.file.size)+'</div></div></div>';}).join('');$('#fn-status').textContent=entries.length+' file'+(entries.length===1?'':'s')+' ready. Duplicate output names have been made unique.';$('#fn-download').disabled=false;}
    $('#fn-preview').addEventListener('click',preview);['#fn-spaces','#fn-case','#fn-prefix','#fn-suffix','#fn-safe','#fn-number'].forEach(function(sel){$(sel).addEventListener('change',function(){if($('#fn-files').files.length)preview();});});$('#fn-files').addEventListener('change',preview);
    $('#fn-download').addEventListener('click',async function(){if(!selected.length)return;var btn=$('#fn-download');btn.disabled=true;btn.textContent='Preparing ZIP…';try{var files=[];for(var i=0;i<selected.length;i++){files.push({name:selected[i].name,data:new Uint8Array(await selected[i].file.arrayBuffer())});}saveBlob('cleaned-filenames.zip',makeZip(files));$('#fn-status').textContent='ZIP ready with '+files.length+' renamed files.';}catch(e){$('#fn-status').textContent='Could not package files: '+(e.message||'unknown error');}finally{btn.disabled=false;btn.textContent='Download renamed files (.zip)';}});
  });
}
PLAYABLES['filename-cleaner'] = mountFilenameCleaner;

/* ==================================================================
   tools / file name getter
   ================================================================== */
function mountFileNameGetter(container){
  mountEmbed(container, 'TOOL / FILE NAME GETTER', function(body){
    body.innerHTML =
      '<div class="fng-drop" id="fng-drop" tabindex="0" role="button" aria-label="Drop files or a folder here, or press Enter to choose files">' +
        '<b>Drop files or a whole folder here</b><span>or choose them below. Nothing is uploaded; names are read in your browser.</span>' +
        '<div class="tool-row fng-pick"><button type="button" class="game-btn" id="fng-pick-files">Choose files</button><button type="button" class="game-btn secondary" id="fng-pick-folder">Choose folder</button><button type="button" class="game-btn secondary" id="fng-clear">Clear</button></div>' +
        '<input type="file" id="fng-files" multiple hidden data-nopersist><input type="file" id="fng-folder" webkitdirectory directory multiple hidden data-nopersist>' +
      '</div>' +
      '<div class="tool-grid">' +
        '<label class="field"><span class="field-label">Show</span><select id="fng-show"><option value="name">File name + extension</option><option value="base">Name without extension</option><option value="ext">Extension only</option><option value="path">Relative path</option></select></label>' +
        '<label class="field"><span class="field-label">Sort</span><select id="fng-sort"><option value="none">Original order</option><option value="az">A to Z</option><option value="za">Z to A</option><option value="natural">Natural (file2 before file10)</option><option value="size">Size, largest first</option></select></label>' +
        '<label class="field"><span class="field-label">Quotes</span><select id="fng-quote"><option value="none">None</option><option value="single">Single \' \'</option><option value="double">Double " "</option><option value="backtick">Backtick ` `</option></select></label>' +
        '<label class="field"><span class="field-label">Separator</span><select id="fng-sep"><option value=",">Comma</option><option value=", ">Comma + space</option><option value=";">Semicolon</option><option value="|">Pipe</option><option value="\\t">Tab</option><option value=" ">Space</option><option value="custom">Custom…</option></select></label>' +
        '<label class="field" id="fng-custom-wrap" hidden><span class="field-label">Custom separator</span><input id="fng-custom" placeholder="e.g. , OR "></label>' +
        '<label class="field"><span class="field-label">Filter by extension</span><input id="fng-filter" placeholder="e.g. jpg, png (blank = all)"></label>' +
      '</div>' +
      '<div class="tool-row fng-opts">' +
        '<label><input type="checkbox" id="fng-dedupe"> Remove duplicates</label>' +
        '<label><input type="checkbox" id="fng-case"> Ignore case when comparing</label>' +
        '<label><input type="checkbox" id="fng-hidden"> Include hidden files</label>' +
        '<label><input type="checkbox" id="fng-wrap"> Wrap joined text in ( )</label>' +
      '</div>' +
      '<div id="fng-status" class="tool-msg" role="status">No files yet. Drop some above.</div>' +
      '<div class="fng-cols">' +
        '<div class="field"><span class="field-label">One per row <span id="fng-count1" class="fng-count"></span></span><textarea id="fng-list" class="tool-textarea" rows="12" readonly spellcheck="false" aria-label="File names, one per row"></textarea>' +
          '<div class="tool-row"><button type="button" class="game-btn" id="fng-copy-list" disabled>Copy list</button><button type="button" class="game-btn secondary" id="fng-dl" disabled>Download .txt</button></div></div>' +
        '<div class="field"><span class="field-label">Joined <span id="fng-count2" class="fng-count"></span></span><textarea id="fng-joined" class="tool-textarea" rows="12" readonly spellcheck="false" aria-label="File names joined with a separator"></textarea>' +
          '<div class="tool-row"><button type="button" class="game-btn" id="fng-copy-joined" disabled>Copy joined</button></div></div>' +
      '</div>';

    var $ = function(s){ return body.querySelector(s); };
    var records = []; // {name, path, size}

    function splitName(n){ var d = n.lastIndexOf('.'); return d > 0 ? {base: n.slice(0, d), ext: n.slice(d + 1)} : {base: n, ext: ''}; }
    function addRecord(name, path, size){ records.push({name: name, path: path || name, size: size || 0}); }

    /* Walk a dropped directory entry tree (readEntries returns batches, so loop until empty). */
    function readAllEntries(reader){
      return new Promise(function(resolve, reject){
        var all = [];
        (function next(){ reader.readEntries(function(batch){ if(!batch.length) return resolve(all); all = all.concat(Array.prototype.slice.call(batch)); next(); }, reject); })();
      });
    }
    async function walk(entry, prefix){
      if(entry.isFile){
        await new Promise(function(res){ entry.file(function(f){ addRecord(f.name, prefix + f.name, f.size); res(); }, function(){ res(); }); });
      } else if(entry.isDirectory){
        var kids = await readAllEntries(entry.createReader());
        for(var i = 0; i < kids.length; i++) await walk(kids[i], prefix + entry.name + '/');
      }
    }
    function addFileList(list){
      Array.prototype.forEach.call(list || [], function(f){ addRecord(f.name, f.webkitRelativePath || f.name, f.size); });
    }

    function naturalCmp(a, b){ return a.localeCompare(b, undefined, {numeric: true, sensitivity: 'base'}); }
    function sepValue(){ var v = $('#fng-sep').value; if(v === 'custom') return $('#fng-custom').value; return v === '\\t' ? '\t' : v; }
    function quote(s){ var q = $('#fng-quote').value; return q === 'single' ? "'" + s.replace(/'/g, "''") + "'" : q === 'double' ? '"' + s.replace(/"/g, '""') + '"' : q === 'backtick' ? '`' + s + '`' : s; }

    function compute(){
      var show = $('#fng-show').value, sort = $('#fng-sort').value, dedupe = $('#fng-dedupe').checked, ic = $('#fng-case').checked, hidden = $('#fng-hidden').checked;
      var exts = $('#fng-filter').value.toLowerCase().split(/[\s,;]+/).map(function(e){ return e.replace(/^\./, ''); }).filter(Boolean);
      var rows = records.filter(function(r){
        if(!hidden && /(^|\/)\./.test(r.path)) return false;
        if(exts.length && exts.indexOf(splitName(r.name).ext.toLowerCase()) < 0) return false;
        return true;
      }).map(function(r){
        var p = splitName(r.name);
        var text = show === 'base' ? p.base : show === 'ext' ? p.ext : show === 'path' ? r.path : r.name;
        return {text: text, size: r.size};
      }).filter(function(r){ return r.text !== ''; });
      if(sort === 'az') rows.sort(function(a, b){ return a.text.localeCompare(b.text, undefined, {sensitivity: 'base'}); });
      else if(sort === 'za') rows.sort(function(a, b){ return b.text.localeCompare(a.text, undefined, {sensitivity: 'base'}); });
      else if(sort === 'natural') rows.sort(function(a, b){ return naturalCmp(a.text, b.text); });
      else if(sort === 'size') rows.sort(function(a, b){ return b.size - a.size; });
      var removed = 0;
      if(dedupe){
        var seen = {};
        rows = rows.filter(function(r){ var k = ic ? r.text.toLowerCase() : r.text; if(seen[k]) { removed++; return false; } seen[k] = true; return true; });
      }
      return {names: rows.map(function(r){ return r.text; }), removed: removed};
    }

    function render(){
      var out = compute(), names = out.names;
      var list = names.join('\n');
      var joined = names.map(quote).join(sepValue());
      if($('#fng-wrap').checked && joined) joined = '(' + joined + ')';
      $('#fng-list').value = list;
      $('#fng-joined').value = joined;
      $('#fng-count1').textContent = names.length ? '(' + names.length + ')' : '';
      $('#fng-count2').textContent = names.length ? '(' + names.length + ')' : '';
      ['#fng-copy-list', '#fng-dl', '#fng-copy-joined'].forEach(function(s){ $(s).disabled = !names.length; });
      $('#fng-status').textContent = !records.length ? 'No files yet. Drop some above.'
        : names.length + ' name' + (names.length === 1 ? '' : 's') + ' from ' + records.length + ' file' + (records.length === 1 ? '' : 's') + (out.removed ? ' · ' + out.removed + ' duplicate' + (out.removed === 1 ? '' : 's') + ' removed' : '') + '.';
    }

    var drop = $('#fng-drop');
    ['dragenter', 'dragover'].forEach(function(t){ drop.addEventListener(t, function(e){ e.preventDefault(); drop.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function(t){ drop.addEventListener(t, function(e){ e.preventDefault(); drop.classList.remove('over'); }); });
    drop.addEventListener('drop', async function(e){
      var dt = e.dataTransfer; if(!dt) return;
      $('#fng-status').textContent = 'Reading…';
      try{
        var items = dt.items ? Array.prototype.slice.call(dt.items) : [];
        var entries = items.map(function(it){ return it.webkitGetAsEntry ? it.webkitGetAsEntry() : null; }).filter(Boolean);
        if(entries.length){ for(var i = 0; i < entries.length; i++) await walk(entries[i], ''); }
        else addFileList(dt.files);
      }catch(err){ $('#fng-status').textContent = 'Could not read everything that was dropped: ' + (err && err.message || 'unknown error'); }
      render();
    });
    drop.addEventListener('keydown', function(e){ if((e.key === 'Enter' || e.key === ' ') && e.target === drop){ e.preventDefault(); $('#fng-files').click(); } });
    $('#fng-pick-files').addEventListener('click', function(){ $('#fng-files').click(); });
    $('#fng-pick-folder').addEventListener('click', function(){ $('#fng-folder').click(); });
    $('#fng-files').addEventListener('change', function(){ addFileList(this.files); this.value = ''; render(); });
    $('#fng-folder').addEventListener('change', function(){ addFileList(this.files); this.value = ''; render(); });
    $('#fng-clear').addEventListener('click', function(){ records = []; render(); });
    ['#fng-show', '#fng-sort', '#fng-quote', '#fng-sep', '#fng-custom', '#fng-filter', '#fng-dedupe', '#fng-case', '#fng-hidden', '#fng-wrap'].forEach(function(s){
      $(s).addEventListener('input', function(){ if(s === '#fng-sep') $('#fng-custom-wrap').hidden = this.value !== 'custom'; render(); });
    });
    $('#fng-copy-list').addEventListener('click', function(){ copyText($('#fng-list').value, 'List'); });
    $('#fng-copy-joined').addEventListener('click', function(){ copyText($('#fng-joined').value, 'Joined text'); });
    $('#fng-dl').addEventListener('click', function(){ saveBlob('file-names.txt', new Blob([$('#fng-list').value + '\n'], {type: 'text/plain'})); });
    render();
  });
}
PLAYABLES['file-name-getter'] = mountFileNameGetter;

/* ==================================================================
   tools / image metadata viewer and remover
   ================================================================== */
function mountImageMetadata(container){
  mountEmbed(container, 'TOOL / IMAGE METADATA', function(body){
    body.innerHTML='<div class="field"><span class="field-label">Choose an image</span><input type="file" id="im-file" accept="image/*" data-nopersist></div><div class="tool-row"><label class="field"><span class="field-label">Clean export format</span><select id="im-format"><option value="image/png">PNG (lossless)</option><option value="image/jpeg">JPEG</option><option value="image/webp">WebP</option></select></label><label class="field"><span class="field-label">Quality (JPEG / WebP)</span><input type="range" id="im-quality" min="40" max="100" value="92"><span id="im-qv" class="hint">92%</span></label></div><div class="tool-row"><button type="button" class="game-btn" id="im-inspect">Inspect image</button><button type="button" class="game-btn secondary" id="im-clean" disabled>Export without embedded metadata</button></div><div id="im-status" class="tool-output" aria-live="polite">Choose an image to inspect its dimensions and basic file metadata.</div><canvas id="im-canvas" hidden></canvas><p class="tool-msg">Everything runs locally. Clean export redraws the image through a canvas, which strips embedded EXIF/IPTC/XMP metadata supported by the browser decoder. Supported camera, lens, timestamp and GPS EXIF tags are shown when available; browser image decoding does not expose every metadata field.</p>';
    var $=function(s){return body.querySelector(s);}, file=null, image=null;
    $('#im-quality').addEventListener('input',function(){$('#im-qv').textContent=this.value+'%';});
    function load(){file=$('#im-file').files[0]||null;image=null;$('#im-clean').disabled=true;if(!file){$('#im-status').textContent='Choose an image first.';return;}if(!file.type.startsWith('image/')){$('#im-status').textContent='That file is not recognised as an image.';return;}var url=URL.createObjectURL(file),img=new Image();img.onload=function(){image=img;$('#im-clean').disabled=false;$('#im-status').innerHTML='<dl class="metadata-list"><dt>File name</dt><dd>'+esc(file.name)+'</dd><dt>Format</dt><dd>'+esc(file.type||'Unknown')+'</dd><dt>File size</dt><dd>'+esc(fmtSize(file.size))+'</dd><dt>Dimensions</dt><dd>'+img.naturalWidth+' × '+img.naturalHeight+' px</dd><dt>Last modified</dt><dd>'+esc(file.lastModified?new Date(file.lastModified).toLocaleString():'Not available')+'</dd><dt>Embedded metadata</dt><dd id="im-exif">Reading camera and GPS metadata when supported…</dd></dl>';URL.revokeObjectURL(url);readExif(file);};img.onerror=function(){URL.revokeObjectURL(url);$('#im-status').textContent='The browser could not decode this image format.';};img.src=url;}
    async function readExif(f){var target=$('#im-exif');try{if(!window.ExifReader){await new Promise(function(resolve,reject){var sc=document.createElement('script');sc.src='https://cdn.jsdelivr.net/npm/exifreader@4.25.0/dist/exif-reader.js';sc.onload=resolve;sc.onerror=function(){reject(new Error('Metadata reader could not be loaded.'));};document.head.appendChild(sc);});}var tags=window.ExifReader.load(await f.arrayBuffer()),pairs=[['Camera make',tags.Make],['Camera model',tags.Model],['Lens',tags.LensModel],['Captured',tags.DateTimeOriginal||tags.DateTimeDigitized],['Software',tags.Software],['GPS latitude',tags.GPSLatitude],['GPS longitude',tags.GPSLongitude]];var present=pairs.filter(function(p){return p[1]&&p[1].description;});target.innerHTML=present.length?present.map(function(p){return esc(p[0])+': '+esc(p[1].description);}).join('<br>'):'No readable EXIF camera, timestamp or GPS tags found. Some formats do not expose metadata to browsers.';}catch(e){target.textContent='EXIF reader unavailable or metadata unsupported. Basic file metadata is still shown.';}}
    $('#im-file').addEventListener('change',load);$('#im-inspect').addEventListener('click',load);
    $('#im-clean').addEventListener('click',function(){if(!image||!file)return;var canvas=$('#im-canvas'),ctx=canvas.getContext('2d'),type=$('#im-format').value;canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);}ctx.drawImage(image,0,0);canvas.toBlob(function(blob){if(!blob){$('#im-status').textContent='Could not export this image in the selected format.';return;}var ext=type==='image/jpeg'?'jpg':type==='image/webp'?'webp':'png',base=file.name.replace(/\.[^.]+$/,'');saveBlob(base+'-clean.'+ext,blob);$('#im-status').insertAdjacentHTML('beforeend','<p class="tool-msg">Clean copy exported as '+esc(ext.toUpperCase())+'. The original file was not changed.</p>');},type,Number($('#im-quality').value)/100);});
  });
}
PLAYABLES['image-metadata'] = mountImageMetadata;

/* ==================================================================
   tools / network diagnostics
   ================================================================== */
function mountNetworkDiagnostics(container){
  mountEmbed(container, 'TOOL / NETWORK DIAGNOSTICS', function(body){
    body.innerHTML='<div class="tool-row"><label class="field"><span class="field-label">Domain for DNS lookup</span><input id="nd-domain" placeholder="example.com" autocomplete="url" spellcheck="false"></label><button type="button" class="game-btn" id="nd-run">Run checks</button></div><div class="tool-grid" id="nd-cards"><div class="tool-output"><strong>Public IP</strong><p>Not checked</p></div><div class="tool-output"><strong>DNS lookup</strong><p>Not checked</p></div><div class="tool-output"><strong>Connectivity</strong><p>Not checked</p></div></div><p class="tool-msg" id="nd-note" aria-live="polite">Checks use public HTTPS endpoints (ipify for public IP, Cloudflare DNS for lookups and CheapShark for connectivity). A browser cannot perform raw ping/ICMP; latency here is an HTTPS round-trip estimate.</p>';
    var $=function(s){return body.querySelector(s);};
    if(location.protocol==='file:') $('#nd-note').textContent='Opened as file://. Some browser policies block these API requests; use the hosted HTTPS page or localhost. Checks contact ipify (public IP), Cloudflare DNS (entered domain) and CheapShark (connectivity).';
    function safeDomain(v){v=String(v||'').trim().replace(/^https?:\/\//i,'').split(/[/?#]/)[0];return /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(v)?v:'';}
    function card(title,content,state){return '<div class="tool-output nd-result '+(state||'')+'"><strong>'+esc(title)+'</strong><div>'+content+'</div></div>';}
    async function timed(url,opts){var start=performance.now(),ctl=typeof AbortController==='function'?new AbortController():null,t=setTimeout(function(){if(ctl)ctl.abort();},8000);try{var r=await fetch(url,Object.assign({},opts||{},ctl?{signal:ctl.signal}:{}));if(!r.ok)throw new Error('HTTP '+r.status);return {response:r,ms:Math.round(performance.now()-start)};}finally{clearTimeout(t);}}
    $('#nd-run').addEventListener('click',async function(){var btn=$('#nd-run'),domain=safeDomain($('#nd-domain').value);if($('#nd-domain').value.trim()&&!domain){$('#nd-note').textContent='Enter a valid domain such as example.com.';$('#nd-domain').focus();return;}btn.disabled=true;btn.textContent='Checking…';$('#nd-cards').innerHTML=card('Public IP','Checking…')+card('DNS lookup','Checking…')+card('Connectivity','Checking…');var results=[];
      var jobs=[(async function(){try{var x=await timed('https://api.ipify.org?format=json');var d=await x.response.json();return card('Public IP','<code>'+esc(d.ip||'Unavailable')+'</code><p>'+x.ms+' ms HTTPS response</p>','ok');}catch(e){return card('Public IP','Unavailable. The request may be blocked by a network, extension or browser origin policy.','bad');}})(),
      (async function(){if(!domain)return card('DNS lookup','Enter a domain to run this check.');try{var x=await timed('https://cloudflare-dns.com/dns-query?name='+encodeURIComponent(domain)+'&type=A',{headers:{accept:'application/dns-json'}}),d=await x.response.json(),answers=(d.Answer||[]).filter(function(a){return a.type===1||a.type===5;});if(!answers.length)return card('DNS lookup','No A/alias answer found for '+esc(domain)+'. This can be valid for some domains.','bad');return card('DNS lookup','<p>'+esc(domain)+'</p><ul>'+answers.map(function(a){return '<li><code>'+esc(a.data)+'</code></li>';}).join('')+'</ul><p>'+x.ms+' ms HTTPS response</p>','ok');}catch(e){return card('DNS lookup','Could not query DNS-over-HTTPS. Check the domain, connection or browser restrictions.','bad');}})(),
      (async function(){try{var x=await timed('https://www.cheapshark.com/api/1.0/stores');var d=await x.response.json();return card('Connectivity','CheapShark API reachable · '+(Array.isArray(d)?d.length:0)+' stores returned · '+x.ms+' ms','ok');}catch(e){return card('Connectivity','Could not reach the CheapShark API from this browser. A VPN, DNS filter, extension, file:// origin or network policy may block it.','bad');}})()];
      results=await Promise.all(jobs);$('#nd-cards').innerHTML=results.join('');$('#nd-note').textContent=location.protocol==='file:'?'You opened this page as file://. Browser origin restrictions can block API requests; use the hosted HTTPS page or localhost for testing.':'Results are approximate HTTPS checks, not ICMP ping or a complete network diagnosis.';btn.disabled=false;btn.textContent='Run checks';
    });
  });
}
PLAYABLES['network-diagnostics'] = mountNetworkDiagnostics;

/* ==================================================================
   tools / IPv4 subnet calculator
   ================================================================== */
function mountSubnetCalculator(container){
  mountEmbed(container, 'TOOL / IPV4 SUBNET CALCULATOR', function(body){
    body.innerHTML='<div class="tool-row"><label class="field"><span class="field-label">IPv4 address / CIDR</span><input id="sc-cidr" value="192.168.1.10/24" placeholder="192.168.1.10/24" spellcheck="false" autocomplete="off"></label><button type="button" class="game-btn" id="sc-calc">Calculate subnet</button></div><div id="sc-output" class="tool-output" aria-live="polite">Enter an IPv4 address and prefix, for example 192.168.1.10/24.</div><p class="tool-msg">Calculates IPv4 subnet values locally in your browser. /31 subnets are treated as point-to-point links; /32 represents a single address.</p>';
    var $=function(s){return body.querySelector(s);};
    function ipNum(parts){return (((parts[0]<<24)>>>0)+(parts[1]<<16)+(parts[2]<<8)+parts[3])>>>0;}
    function ipText(n){n=n>>>0;return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255].join('.');}
    function calc(){
      var raw=$('#sc-cidr').value.trim(),m=/^\s*(\d{1,3}(?:\.\d{1,3}){3})(?:\/(\d{1,2}))?\s*$/.exec(raw);
      if(!m){$('#sc-output').textContent='Enter an IPv4 address such as 192.168.1.10/24.';return;}
      var parts=m[1].split('.').map(Number),prefix=m[2]===undefined?24:Number(m[2]);
      if(parts.some(function(x){return x<0||x>255;})||prefix<0||prefix>32){$('#sc-output').textContent='Invalid IPv4 address or prefix. Each octet must be 0–255 and the prefix must be /0 to /32.';return;}
      var ip=ipNum(parts),mask=prefix===0?0:(0xffffffff << (32-prefix))>>>0,network=(ip&mask)>>>0,broadcast=(network|(~mask))>>>0,wildcard=(~mask)>>>0,total=Math.pow(2,32-prefix),first,last,usable;
      if(prefix<=30){first=network+1;last=broadcast-1;usable=total-2;}
      else if(prefix===31){first=network;last=broadcast;usable=2;}
      else{first=network;last=network;usable=1;}
      var rows=[['IP address',ipText(ip)],['CIDR prefix','/'+prefix],['Subnet mask',ipText(mask)],['Wildcard mask',ipText(wildcard)],['Network address',ipText(network)],['Broadcast address',ipText(broadcast)],['Usable address range',prefix===32?ipText(ip):ipText(first)+' – '+ipText(last)],['Total addresses',total.toLocaleString()],['Usable addresses',usable.toLocaleString()]];
      $('#sc-output').innerHTML='<dl class="metadata-list">'+rows.map(function(r){return '<dt>'+esc(r[0])+'</dt><dd><code>'+esc(r[1])+'</code></dd>';}).join('')+'</dl>';
    }
    $('#sc-calc').addEventListener('click',calc);$('#sc-cidr').addEventListener('keydown',function(e){if(e.key==='Enter')calc();});calc();
  });
}
PLAYABLES['subnet-calculator'] = mountSubnetCalculator;

/* ---------- start the one this page is for ---------- */
/* ---------------- Video Trimmer & Compressor ----------------
   Runs fully in the browser: the clip is decoded by a <video>, cropped/rotated/scaled on a canvas and re-encoded
   with MediaRecorder at the bitrate you choose. Encoding runs in real time (a 60 s clip takes 60 s).
   The source video is kept in IndexedDB (never uploaded) so a refresh does not lose it. Audio-only export uses
   either MediaRecorder (Opus/AAC, real time) or a decoded PCM WAV (fast). */
function mountVideoTrimmer(container){
  mountEmbed(container, 'TOOL / VIDEO TRIMMER &amp; COMPRESSOR', function(body){
    var PRESETS = {
      original: {label:'Original quality', bpp:0, abr:128},
      high:     {label:'High',     bpp:0.120, abr:192},
      balanced: {label:'Balanced', bpp:0.070, abr:128},
      small:    {label:'Small',    bpp:0.040, abr:96},
      tiny:     {label:'Tiny',     bpp:0.022, abr:64}
    };
    var OVERHEAD = 1.03;           // container + encoder slack on top of the raw bitrate
    var MIN_CLIP = 0.1;
    var MIN_VBR = 50, MAX_VBR = 20000;
    var PAD = 10;                  // horizontal padding inside the scrolling timeline (room for the handles)
    var MAX_HIST = 100;            // undo steps kept
    var EXPORT_CAP = 300 * 1048576, MAX_RECORDS = 40;   // stored exports: total bytes / records
    var WAVE_LIMIT = 600 * 1048576;                      // largest file we will decode into memory
    var DEF_NAME = 'trimmed-video';
    var ACCEPT = 'video/*,.mkv,.mov,.mp4,.webm,.m4v,.avi,.ogv';
    var BUILTIN = [
      {id:'b-default', name:'Default (keep original quality)', s:{mode:'preset', preset:'original', res:'0',   fps:'0',  audio:'keep', abr:'128'}},
      {id:'b-balanced',name:'Balanced (smaller file)',      s:{mode:'preset', preset:'balanced', res:'0',   fps:'0',  audio:'keep', abr:'128'}},
      {id:'b-high',    name:'High quality (source size)',   s:{mode:'preset', preset:'high',     res:'0',   fps:'0',  audio:'keep', abr:'192'}},
      {id:'b-small',   name:'Small file (720p, 30 fps)',    s:{mode:'preset', preset:'small',    res:'720', fps:'30', audio:'keep', abr:'96'}},
      {id:'b-10mb',    name:'Fit under 10 MB (720p)',       s:{mode:'target', target:'10',        res:'720', fps:'30', audio:'keep', abr:'96'}},
      {id:'b-tiny',    name:'Tiny preview (360p, 15 fps)',  s:{mode:'preset', preset:'tiny',     res:'360', fps:'15', audio:'keep', abr:'64'}}
    ];

    function svg(d, fill){ return '<svg class="vt-i" width="16" height="16" viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="' + (fill ? 'none' : 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
    var I = {
      play:  svg('<path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/>', true),
      pause: svg('<rect x="6" y="4" width="4.5" height="16" rx="1"/><rect x="13.5" y="4" width="4.5" height="16" rx="1"/>', true),
      left:  svg('<path d="m15 18-6-6 6-6"/>'), right: svg('<path d="m9 18 6-6-6-6"/>'),
      plus:  svg('<path d="M12 5v14M5 12h14"/>'), minus: svg('<path d="M5 12h14"/>'),
      undo:  svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'), redo: svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>'),
      help:  svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>'),
      swap:  svg('<path d="M3 7h13l-3-3"/><path d="M21 17H8l3 3"/>'), trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m6 6 1 14h10l1-14"/>'),
      x:     svg('<path d="M18 6 6 18M6 6l12 12"/>'),
      inpoint:  svg('<path d="M5 4v16"/><path d="M9 12h11"/><path d="m16 8 4 4-4 4"/>'), outpoint: svg('<path d="M19 4v16"/><path d="M15 12H4"/><path d="m8 8-4 4 4 4"/>'),
      selplay:  svg('<path d="M4 5v14"/><path d="M20 5v14"/><path d="M9 7.5v9a.8.8 0 0 0 1.2.7l6-4.5a.8.8 0 0 0 0-1.4l-6-4.5A.8.8 0 0 0 9 7.5z" />')
    };
    function setPlayBtn(btn, playing){ btn.innerHTML = (playing ? I.pause : I.play) + '<span>' + (playing ? 'Pause' : 'Play') + '</span>'; btn.setAttribute('data-state', playing ? 'playing' : 'paused'); }

    body.innerHTML = `
<div class="vt">
  <div class="vt-top"><span class="vt-hint">Trim, crop and compress video on your device. Nothing is uploaded.</span>
    <button type="button" class="game-btn secondary vt-help-btn" id="vt-help" aria-haspopup="dialog" title="Open the quick guide and keyboard shortcuts">${I.help}<span>Help</span></button></div>
  <div class="file-wrap" id="vt-drop"><input type="file" id="vt-file" accept="${ACCEPT}" aria-label="Choose a video file"></div>
  <input type="file" id="vt-pick" class="vt-sr" tabindex="-1" aria-hidden="true" data-plain accept="${ACCEPT}">
  <div class="vt-empty" id="vt-empty">Choose or drop a video. Nothing is uploaded; trimming and compression happen on your device.</div>
  <div class="vt-main" id="vt-main" hidden>
    <div class="vt-filebar" id="vt-filebar">
      <div class="vt-fileinfo">
        <b id="vt-fname"></b><small id="vt-fmeta"></small>
        <span class="vt-chip" id="vt-fstatus" role="status" aria-live="polite"></span>
      </div>
      <div class="vt-fileactions">
        <button type="button" class="game-btn secondary vt-edit" id="vt-replace" title="Pick another video to edit instead of this one">${I.swap}<span>Choose a different video</span></button>
        <button type="button" class="game-btn danger vt-edit" id="vt-delete" title="Remove this video from the editor and delete its saved recovery copy from this device">${I.trash}<span>Delete video</span></button>
      </div>
    </div>
    <div class="vt-stats" aria-live="polite">
      <div class="vt-stat"><span>Original</span><b id="vt-s-orig">–</b><small id="vt-s-orig-sub"></small></div>
      <div class="vt-stat"><span>Selected clip</span><b id="vt-s-clip">–</b><small id="vt-s-clip-sub"></small></div>
      <div class="vt-stat vt-accent"><span id="vt-s-est-label">Output</span><b id="vt-s-est">–</b><small id="vt-s-est-sub"></small></div>
      <div class="vt-stat"><span id="vt-s-save-label">Saved</span><b id="vt-s-save">–</b><small id="vt-s-save-sub"></small></div>
    </div>
    <div class="vt-bars"><div class="vt-bar-row"><span>Original</span><i><u id="vt-bar-o" style="width:100%"></u></i></div>
      <div class="vt-bar-row"><span id="vt-bar-lab">Output</span><i><u id="vt-bar-e"></u></i></div></div>
    <div class="vt-warn" id="vt-warn" hidden></div>
    <div class="vt-stage" id="vt-stage"><div class="vt-view" id="vt-view">
      <video id="vt-video" playsinline preload="auto"></video>
      <div class="vt-crop" id="vt-crop" hidden>
        <div class="vt-cbox" id="vt-cbox" tabindex="0" role="group" aria-label="Crop area. Arrow keys move it, Shift+arrows move it faster.">
          <i class="vt-ch" data-h="nw"></i><i class="vt-ch" data-h="n"></i><i class="vt-ch" data-h="ne"></i><i class="vt-ch" data-h="e"></i>
          <i class="vt-ch" data-h="se"></i><i class="vt-ch" data-h="s"></i><i class="vt-ch" data-h="sw"></i><i class="vt-ch" data-h="w"></i>
          <b class="vt-cgrid"></b>
        </div>
      </div>
    </div></div>
    <div class="vt-transport">
      <button type="button" class="game-btn vt-play" id="vt-play" aria-label="Play or pause"></button>
      <div class="vt-seg" role="group" aria-label="Step the preview by one frame">
        <button type="button" id="vt-prev" title="Back one frame (←)" aria-label="Back one frame">${I.left}</button><span>1 frame</span><button type="button" id="vt-next" title="Forward one frame (→)" aria-label="Forward one frame">${I.right}</button>
      </div>
      <button type="button" class="game-btn secondary vt-edit" id="vt-set-in" title="Set the start at the playhead (I)">${I.inpoint}<span>Set start</span></button>
      <button type="button" class="game-btn secondary vt-edit" id="vt-set-out" title="Set the end at the playhead (O). The frame at the end time is not included.">${I.outpoint}<span>Set end</span></button>
      <button type="button" class="game-btn secondary" id="vt-sel" title="Play only the selected range">${I.selplay}<span>Play selection</span></button>
      <div class="vt-opts">
        <label class="vt-check"><input type="checkbox" id="vt-loop"><span>Loop</span></label>
        <label class="vt-check"><input type="checkbox" id="vt-vol" checked><span>Sound</span></label>
        <label class="vt-speed" title="Preview speed only. The exported video always plays at normal speed."><span>Speed</span>
          <select id="vt-speed" aria-label="Preview playback speed (preview only)"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label>
      </div>
      <span class="vt-time" id="vt-now">0:00.00</span>
    </div>
    <div class="vt-frameinfo" id="vt-frameinfo" aria-live="off"></div>
    <div class="vt-toolbar vt-edit" role="toolbar" aria-label="Timeline tools">
      <div class="vt-seg" role="group" aria-label="Undo and redo">
        <button type="button" id="vt-undo" title="Undo (Ctrl+Z / ⌘Z)" aria-label="Undo">${I.undo}<span>Undo</span></button><button type="button" id="vt-redo" title="Redo (Ctrl+Y / ⌘⇧Z)" aria-label="Redo">${I.redo}<span>Redo</span></button>
      </div>
      <div class="vt-seg" role="group" aria-label="Timeline zoom">
        <button type="button" id="vt-zoom-out" title="Zoom timeline out (Ctrl+scroll)" aria-label="Zoom timeline out">${I.minus}</button><span id="vt-zoom-lab" aria-live="polite">1×</span><button type="button" id="vt-zoom-in" title="Zoom timeline in (Ctrl+scroll)" aria-label="Zoom timeline in">${I.plus}</button><button type="button" id="vt-zoom-fit" title="Fit the whole video in view" aria-label="Fit whole video"><span>Fit</span></button>
      </div>
      <label class="vt-check" title="Show the audio waveform under the timeline"><input type="checkbox" id="vt-wave-on"><span>Waveform</span></label>
      <label class="vt-check" title="Snap start/end to frame boundaries (needs a detected frame rate)"><input type="checkbox" id="vt-snap" checked><span>Snap to frames</span></label>
    </div>
    <canvas class="vt-ruler" id="vt-ruler" aria-hidden="true" title="Click to move the playhead. Drag to pan when zoomed."></canvas>
    <div class="vt-tlwrap" id="vt-tlwrap"><div class="vt-tlsizer" id="vt-sizer">
      <div class="vt-tl" id="vt-tl" tabindex="-1">
        <div class="vt-thumbs" id="vt-thumbs"></div>
        <div class="vt-dim" id="vt-dim-l"></div><div class="vt-dim" id="vt-dim-r"></div>
        <div class="vt-sel" id="vt-selbox"></div>
        <div class="vt-handle" id="vt-h-s" role="slider" tabindex="0" aria-label="Trim start"></div>
        <div class="vt-handle" id="vt-h-e" role="slider" tabindex="0" aria-label="Trim end"></div>
        <div class="vt-head" id="vt-head"></div>
      </div>
    </div></div>
    <canvas class="vt-wave" id="vt-wave" hidden aria-hidden="true" title="Audio waveform. Drag to pan when zoomed."></canvas>
    <div class="vt-wavemsg" id="vt-wavemsg" role="status" hidden></div>
    <div class="vt-times vt-edit">
      <div class="vt-timefield"><label class="vt-tlabel" for="vt-t-s">Start</label>
        <input id="vt-t-s" class="vt-tin" value="0:00.00" spellcheck="false" inputmode="decimal" autocomplete="off" title="Type a time, or scroll / press ↑↓ to nudge (Shift = 1 s, Alt = 0.1 s)">
        <div class="vt-seg vt-seg-sm" role="group" aria-label="Nudge the start by one frame"><button type="button" id="vt-s-m" title="Move the start one frame earlier" aria-label="Start one frame earlier">${I.left}</button><span>1 frame</span><button type="button" id="vt-s-p" title="Move the start one frame later" aria-label="Start one frame later">${I.right}</button></div></div>
      <div class="vt-timefield"><label class="vt-tlabel" for="vt-t-e">End</label>
        <input id="vt-t-e" class="vt-tin" value="0:00.00" spellcheck="false" inputmode="decimal" autocomplete="off" title="Type a time, or scroll / press ↑↓ to nudge (Shift = 1 s, Alt = 0.1 s)">
        <div class="vt-seg vt-seg-sm" role="group" aria-label="Nudge the end by one frame"><button type="button" id="vt-e-m" title="Move the end one frame earlier" aria-label="End one frame earlier">${I.left}</button><span>1 frame</span><button type="button" id="vt-e-p" title="Move the end one frame later" aria-label="End one frame later">${I.right}</button></div></div>
      <div class="vt-timefield"><label class="vt-tlabel" for="vt-t-d">Length</label>
        <input id="vt-t-d" class="vt-tin" value="0:00.00" spellcheck="false" inputmode="decimal" autocomplete="off" title="Type a length, or scroll / press ↑↓ to change it (Shift = 1 s, Alt = 0.1 s)"></div>
      <div class="vt-timebtns"><button type="button" class="game-btn secondary" id="vt-reset-trim">Reset trim</button>
      <button type="button" class="game-btn secondary" id="vt-reset-all" title="Return every trim, crop and export setting to its default">Reset all edits</button></div>
    </div>

    <details class="vt-sec vt-edit" id="vt-sec-frame"><summary>Crop &amp; rotate <em id="vt-frame-sum"></em></summary>
      <div class="vt-secbody">
        <div class="vt-rrow">
          <button type="button" class="game-btn secondary" id="vt-rot-l" title="Rotate 90° counter-clockwise" aria-label="Rotate 90 degrees left">↺ Left</button>
          <button type="button" class="game-btn secondary" id="vt-rot-r" title="Rotate 90° clockwise" aria-label="Rotate 90 degrees right">↻ Right</button>
          <span class="vt-hint" id="vt-rot-lab">0°</span>
          <button type="button" class="game-btn secondary" id="vt-crop-reset">Reset crop &amp; rotation</button>
        </div>
        <div class="vt-chips2" id="vt-ratios" role="group" aria-label="Crop aspect ratio">
          <span>Crop:</span>
          <button type="button" data-r="orig" class="on" title="No crop">Original</button><button type="button" data-r="free" title="Drag the box edges freely">Free</button>
          <button type="button" data-r="16:9">16:9</button><button type="button" data-r="9:16">9:16</button><button type="button" data-r="1:1">1:1</button><button type="button" data-r="4:3">4:3</button>
        </div>
        <div class="vt-out-info" id="vt-crop-info"></div>
      </div>
    </details>

    <details class="vt-sec vt-edit" id="vt-sec-export" open><summary>Export settings</summary>
      <div class="vt-secbody">
        <div class="vt-mode" id="vt-kind" role="group" aria-label="Export type">
          <button type="button" data-kind="video" class="on">Video</button>
          <button type="button" data-kind="audio" title="Export only the audio of the selected range">Audio only</button>
        </div>
        <div class="vt-panel" id="vt-panel-video">
          <div class="vt-mode" role="group" aria-label="Compression mode" id="vt-modes">
            <button type="button" data-mode="preset" class="on">Preset</button>
            <button type="button" data-mode="custom">Custom bitrate</button>
            <button type="button" data-mode="target">Target file size</button>
          </div>
          <div class="vt-grid">
            <label class="vt-f" data-for="preset">Quality<select id="vt-preset" aria-label="Quality preset">${Object.keys(PRESETS).map(function(k){ return '<option value="'+k+'"'+(k==='original'?' selected':'')+'>'+PRESETS[k].label+'</option>'; }).join('')}</select></label>
            <label class="vt-f" data-for="target">Target size (MB)<input type="number" id="vt-target" min="0.1" step="0.1" value="25" aria-label="Target size in megabytes"></label>
            <label class="vt-f">Resolution<select id="vt-res" aria-label="Output resolution"><option value="0">Source</option><option value="1080">1080p</option><option value="720">720p</option><option value="480">480p</option><option value="360">360p</option><option value="240">240p</option></select></label>
            <label class="vt-f">Frame rate<select id="vt-fps" aria-label="Frame rate cap"><option value="0">Source</option><option value="60">60 fps</option><option value="30">30 fps</option><option value="24">24 fps</option><option value="15">15 fps</option><option value="10">10 fps</option></select></label>
            <label class="vt-f">Audio<select id="vt-audio" aria-label="Audio"><option value="keep">Keep</option><option value="mute">Remove</option></select></label>
            <label class="vt-f">Audio bitrate<select id="vt-abr" aria-label="Audio bitrate">${[32,64,96,128,160,192,256].map(function(n){ return '<option value="'+n+'"'+(n===128?' selected':'')+'>'+n+' kbps</option>'; }).join('')}</select></label>
            <label class="vt-f">Format<select id="vt-fmt" aria-label="Output format"></select></label>
          </div>
          <div class="vt-chips" id="vt-chips"><span>Fit to:</span>${[8,10,25,50,100,500].map(function(n){ return '<button type="button" data-mb="'+n+'">'+n+' MB</button>'; }).join('')}</div>
          <div class="vt-vbr"><label for="vt-vbr-r">Video bitrate</label>
            <input type="range" id="vt-vbr-r" min="0" max="1000" step="1" value="500" aria-label="Video bitrate slider">
            <span><input type="number" id="vt-vbr-n" min="${MIN_VBR}" max="${MAX_VBR}" step="10" aria-label="Video bitrate in kbps"> kbps</span>
            <em id="vt-q"></em></div>
          <div class="vt-out-info" id="vt-out-info"></div>
        </div>
        <div class="vt-panel" id="vt-panel-audio" hidden>
          <div class="vt-grid">
            <label class="vt-f">Audio format<select id="vt-afmt" aria-label="Audio output format"></select></label>
            <label class="vt-f" id="vt-aabr-wrap">Audio bitrate<select id="vt-aabr" aria-label="Audio output bitrate">${[64,96,128,160,192,256,320].map(function(n){ return '<option value="'+n+'"'+(n===128?' selected':'')+'>'+n+' kbps</option>'; }).join('')}</select></label>
          </div>
          <div class="vt-out-info" id="vt-audio-note"></div>
        </div>
      </div>
    </details>

    <details class="vt-sec vt-edit" id="vt-sec-presets"><summary>Export presets</summary>
      <div class="vt-secbody">
        <div class="vt-prow">
          <label class="vt-f vt-grow">Saved settings<select id="vt-preset-sel" aria-label="Choose an export preset"></select></label>
          <button type="button" class="game-btn secondary" id="vt-preset-apply" title="Apply the selected preset's export settings">Apply</button>
          <button type="button" class="game-btn secondary" id="vt-preset-save" title="Save the current export settings as a new preset">Save current as…</button>
          <button type="button" class="game-btn secondary" id="vt-preset-rename" title="Rename the selected preset">Rename</button>
          <button type="button" class="game-btn secondary" id="vt-preset-delete" title="Delete the selected preset">Delete</button>
        </div>
        <div class="vt-prow" id="vt-preset-form" hidden>
          <label class="vt-f vt-grow">Preset name<input type="text" id="vt-preset-name" maxlength="40" aria-label="Preset name"></label>
          <button type="button" class="game-btn" id="vt-preset-ok">Save</button>
          <button type="button" class="game-btn secondary" id="vt-preset-cancel">Cancel</button>
        </div>
        <div class="vt-hint" id="vt-preset-msg" role="status"></div>
        <div class="vt-hint">Presets store quality, bitrate, resolution, frame rate and audio settings on this device. They do not include trim, crop or the video itself.</div>
      </div>
    </details>

    <div class="vt-run">
      <label class="field vt-filename vt-edit"><span class="field-label">Output filename</span><input id="vt-filename" type="text" value="" placeholder="Same as the original" maxlength="100" title="Leave empty to keep the original file name"></label>
      <button type="button" class="game-btn vt-go" id="vt-go">Trim &amp; compress</button>
      <button type="button" class="game-btn secondary" id="vt-cancel" hidden>Cancel</button>
      <span class="vt-hint" id="vt-run-hint">Encodes in real time. Keep this tab visible while it runs.</span>
    </div>
    <div class="vt-progress" id="vt-progress" hidden>
      <div class="vt-pbar"><u id="vt-pfill"></u></div>
      <div class="vt-ptext" id="vt-ptext" role="status"></div>
    </div>
    <div class="vt-result" id="vt-result" hidden>
      <div class="vt-result-head"><b>Done</b><span id="vt-r-sum"></span></div>
      <div class="vt-compare" id="vt-compare">
        <div class="vt-cmp-bar" id="vt-cmp-bar" role="group" aria-label="Which version to preview">
          <button type="button" data-v="orig" title="Preview the original source for the same time range">Original</button>
          <button type="button" data-v="out" class="on" title="Preview the exported result">Exported</button>
        </div>
        <div class="vt-cmp-stage"><video id="vt-c-orig" playsinline preload="metadata" hidden></video><video id="vt-r-video" playsinline></video><span class="vt-badge" id="vt-c-badge"></span></div>
        <div class="vt-cmp-ctl">
          <button type="button" class="game-btn secondary vt-play" id="vt-c-play" aria-label="Play or pause the comparison"></button>
          <input type="range" id="vt-c-seek" min="0" max="1000" value="0" step="1" aria-label="Seek the comparison preview">
          <span class="vt-time2" id="vt-c-time">0:00.00</span>
        </div>
      </div>
      <audio id="vt-r-audio" controls hidden></audio>
      <div class="vt-result-actions">
        <a class="game-btn vt-dl" id="vt-dl" download>Download</a>
        <button type="button" class="game-btn secondary" id="vt-reedit">${I.swap}<span>Edit this result</span></button>
      </div>
    </div>
  </div>
  <div class="tool-msg" id="vt-msg" role="status"></div>
  <details class="vt-sec" id="vt-hist"><summary>Export history <em id="vt-hist-count"></em></summary>
    <div class="vt-secbody">
      <div id="vt-hist-list"></div>
      <div class="vt-hist-foot"><span class="vt-hint" id="vt-hist-note"></span>
        <button type="button" class="game-btn secondary vt-danger-soft" id="vt-hist-clear">${I.trash}<span>Clear history</span></button></div>
    </div>
  </details>
  <div class="vt-modal" id="vt-helpm" hidden role="dialog" aria-modal="true" aria-labelledby="vt-help-title">
    <div class="vt-modal-card" tabindex="-1">
      <div class="vt-modal-head"><h3 id="vt-help-title">Video editor guide</h3><button type="button" class="game-btn secondary vt-x" id="vt-help-close" aria-label="Close the guide">${I.x}</button></div>
      <div class="vt-modal-body">
        <h4>Basics</h4>
        <p>Pick a video and it opens in the editor. Everything runs in your browser; the video is never uploaded. A copy is kept on this device so a refresh does not lose it. “Delete video” removes that copy.</p>
        <h4>Trim</h4>
        <p>Drag the two handles on the timeline, or type times in <b>Start</b>, <b>End</b> and <b>Length</b>. Scroll over a time box (or press ↑ ↓) to nudge it by one frame; hold <kbd>Shift</kbd> for 1 s or <kbd>Alt</kbd> for 0.1 s. The <b>‹ 1 frame ›</b> buttons move a boundary by exactly one frame. The frame at the end time is not included.</p>
        <h4>Timeline</h4>
        <p>Use − / + (or <kbd>Ctrl</kbd>+scroll) to zoom, <b>Fit</b> to see everything, and drag the ruler to pan. Turn on <b>Waveform</b> to see the audio.</p>
        <h4>Crop &amp; rotate</h4>
        <p>Open “Crop &amp; rotate”, choose a ratio and drag the box. Rotate in 90° steps. The preview shows exactly what will be exported.</p>
        <h4>Export</h4>
        <p>By default the video is re-encoded at its <b>original quality</b> (same resolution, frame rate and bitrate-per-pixel). Pick a smaller preset, a bitrate or a target file size only if you want it smaller. Exports run in real time, so keep this tab visible. Choose <b>Audio only</b> to extract sound. Leave the file name empty to keep the original name.</p>
        <h4>Keyboard shortcuts</h4>
        <ul class="vt-keys">
          <li><kbd>Space</kbd> play / pause</li><li><kbd>←</kbd> <kbd>→</kbd> one frame back / forward</li>
          <li><kbd>Shift</kbd>+<kbd>←</kbd> <kbd>→</kbd> one second</li><li><kbd>I</kbd> / <kbd>O</kbd> set start / end at the playhead</li>
          <li><kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Z</kbd> undo</li><li><kbd>Ctrl</kbd>+<kbd>Y</kbd> or <kbd>⌘</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> redo</li>
          <li><kbd>Ctrl</kbd>+scroll zoom the timeline</li><li><kbd>Esc</kbd> close this guide</li>
        </ul>
        <h4>Good to know</h4>
        <p>Cut points are accurate to about a frame but not guaranteed frame-exact, because the browser records the clip while it plays. Speed in the preview does not change the export.</p>
      </div>
    </div>
  </div>
</div>`;

    var $ = function(s){ return body.querySelector(s); };
    var el = {};
    ('help helpm helpClose file pick drop empty main filebar fname fmeta fstatus replace delete stage view video crop cbox ratios rotL rotR rotLab cropInfo cropReset frameSum secFrame secExport ' +
     'play prev next setIn setOut sel loop vol speed now frameinfo undo redo zoomOut zoomIn zoomFit zoomLab waveOn snap ruler tlwrap sizer tl thumbs dimL dimR selbox hS hE head wave wavemsg ' +
     'tS tE tD sM sP eM eP resetTrim resetAll kind panelVideo panelAudio modes preset target res fps audio abr fmt chips vbrR vbrN q outInfo warn afmt aabr aabrWrap audioNote ' +
     'presetSel presetApply presetSave presetRename presetDelete presetForm presetName presetOk presetCancel presetMsg filename go cancel runHint progress pfill ptext ' +
     'result rSum cmpBar cOrig rVideo cBadge cPlay cSeek cTime rAudio dl reedit hist histList histCount histNote histClear msg ' +
     'sOrig sOrigSub sClip sClipSub sEst sEstLabel sEstSub sSave sSaveLabel sSaveSub barO barE barLab').split(' ').forEach(function(k){
      el[k] = $('#vt-' + k.replace(/[A-Z]/g, function(m){ return '-' + m.toLowerCase(); }));
    });
    el.compare = $('#vt-compare');
    var LOCKSEL = '.vt-edit button:not(.vs-select-trigger):not(.vs-select-option), .vt-edit input, .vt-edit select, button.vt-edit, input.vt-edit, select.vt-edit, #vt-file, #vt-pick';

    /* ---------- helpers ---------- */
    function clamp(n, a, b){ return Math.min(b, Math.max(a, n)); }
    function even(n){ n = Math.round(n); return Math.max(2, n - (n % 2)); }
    function r4(n){ return Math.round(n * 10000) / 10000; }
    function fmtBytes(n){
      if(!isFinite(n) || n < 0) return '–';
      if(n < 1024) return Math.round(n) + ' B';
      if(n < 1048576) return (n / 1024).toFixed(n < 10240 ? 2 : 1) + ' KB';
      if(n < 1073741824) return (n / 1048576).toFixed(n < 104857600 ? 2 : 1) + ' MB';
      return (n / 1073741824).toFixed(2) + ' GB';
    }
    function fmtTime(s, short){
      if(!isFinite(s) || s < 0) s = 0;
      var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
      var ss = (sec < 10 ? '0' : '') + sec.toFixed(2);
      if(short) return h ? h + ':' + String(m).padStart(2, '0') + ':' + String(Math.floor(sec)).padStart(2, '0') : m + ':' + String(Math.floor(sec)).padStart(2, '0');
      return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
    }
    function parseTime(str){
      str = String(str).trim();
      if(!str) return NaN;
      var parts = str.split(':');
      if(parts.length > 3) return NaN;
      var total = 0;
      for(var i = 0; i < parts.length; i++){
        if(!/^\d*\.?\d*$/.test(parts[i]) || parts[i] === '' || parts[i] === '.') return NaN;
        total = total * 60 + parseFloat(parts[i]);
      }
      return total;
    }
    function setMsg(text, kind){ el.msg.textContent = text || ''; el.msg.className = 'tool-msg' + (kind ? ' ' + kind : ''); }
    function sliderToKbps(v){ return MIN_VBR * Math.pow(MAX_VBR / MIN_VBR, v / 1000); }
    function kbpsToSlider(k){ return Math.round(1000 * Math.log(clamp(k, MIN_VBR, MAX_VBR) / MIN_VBR) / Math.log(MAX_VBR / MIN_VBR)); }
    /* Native <select> is the source of truth; the site's custom dropdown only re-reads it on an input event. */
    function setSel(sel, v){
      v = String(v);
      if(!sel.querySelector('option[value="' + v + '"]')) return false;
      sel.value = v; sel.dispatchEvent(new Event('input', {bubbles:true})); return true;
    }
    function dlBlob(blob, name){
      var u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function(){ URL.revokeObjectURL(u); }, 30000);
    }
    function safeBase(name, fallback){ return (String(name || '').trim().replace(/[<>:"/\\|?*\x00-\x1F]/g, '-').replace(/\.[^.]+$/, '') || fallback); }
    function origBase(){ return S.file ? safeBase(S.file.name, DEF_NAME) : DEF_NAME; }
    function nextTick(){ return new Promise(function(r){ setTimeout(r, 0); }); }

    /* ---------- state ---------- */
    function blank(){
      return {file:null, url:null, dur:0, w:0, h:0, fps:30, fpsKnown:false, start:0, end:0, hasAudio:true, mode:'preset', kind:'video',
              crop:null, rot:0, ratio:'orig', saved:'none', playSel:false};
    }
    var S = blank();
    var enc = null;            // active export job
    var resultUrl = null, lastResult = null;
    var thumbJob = 0, waveJob = 0, loadSeq = 0, raf = 0, applying = false;
    var Z = {z:1};             // timeline zoom
    var hist = {a:[], js:[], i:-1, key:'', t:0};
    var W = {peaks:null, bps:0, state:'idle'};
    var buAttached = false;

    /* ---------- supported output formats ---------- */
    var FORMATS = [
      {id:'mp4-h264', label:'MP4 (H.264)', mime:'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext:'mp4'},
      {id:'webm-vp9', label:'WebM (VP9)', mime:'video/webm;codecs=vp9,opus', ext:'webm'},
      {id:'webm-vp8', label:'WebM (VP8)', mime:'video/webm;codecs=vp8,opus', ext:'webm'},
      {id:'webm', label:'WebM', mime:'video/webm', ext:'webm'}
    ].filter(function(f){ return window.MediaRecorder && MediaRecorder.isTypeSupported(f.mime); });
    var HAS_AC = !!(window.OfflineAudioContext || window.webkitOfflineAudioContext);
    var AFORMATS = [
      {id:'opus-webm', label:'Opus (WebM)', mime:'audio/webm;codecs=opus', ext:'webm'},
      {id:'opus-ogg', label:'Opus (Ogg)', mime:'audio/ogg;codecs=opus', ext:'ogg'},
      {id:'aac-m4a', label:'AAC (M4A)', mime:'audio/mp4;codecs=mp4a.40.2', ext:'m4a'},
      {id:'wav', label:'WAV (uncompressed)', mime:'audio/wav', ext:'wav', wav:true}
    ].filter(function(f){ return f.wav ? HAS_AC : (window.MediaRecorder && MediaRecorder.isTypeSupported(f.mime)); });
    el.fmt.innerHTML = FORMATS.map(function(f){ return '<option value="'+f.id+'">'+f.label+'</option>'; }).join('');
    el.afmt.innerHTML = AFORMATS.map(function(f){ return '<option value="'+f.id+'">'+f.label+'</option>'; }).join('');
    if(!FORMATS.length){
      el.go.disabled = true;
      setMsg('This browser cannot record video (MediaRecorder is unavailable). Use a current Chrome, Edge, Firefox or Safari.', 'err');
    }
    if(!AFORMATS.length){ var ab0 = el.kind.querySelector('[data-kind="audio"]'); ab0.disabled = true; ab0.title = 'This browser cannot produce any audio export format'; }
    function curFormat(){ return FORMATS.filter(function(f){ return f.id === el.fmt.value; })[0] || FORMATS[0]; }
    function curAFormat(){ return AFORMATS.filter(function(f){ return f.id === el.afmt.value; })[0] || AFORMATS[0]; }

    /* ---------- IndexedDB (source video, export history). Everything stays on this device. ---------- */
    var dbp = null;
    function dbOpen(){
      if(dbp) return dbp;
      dbp = new Promise(function(res, rej){
        if(!window.indexedDB){ rej(new Error('IndexedDB is not available in this browser')); return; }
        var r; try{ r = indexedDB.open('vs-video-trimmer', 1); }catch(e){ rej(e); return; }
        r.onupgradeneeded = function(){ var d = r.result; ['kv', 'exports', 'blobs'].forEach(function(n){ if(!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
        r.onsuccess = function(){ var d = r.result; d.onversionchange = function(){ d.close(); dbp = null; }; res(d); };
        r.onerror = function(){ rej(r.error || new Error('Could not open browser storage')); };
        r.onblocked = function(){ rej(new Error('Browser storage is blocked by another tab')); };
      });
      return dbp;
    }
    function dbTx(store, mode, fn){
      return dbOpen().then(function(d){ return new Promise(function(res, rej){
        var tx, out;
        try{ tx = d.transaction(store, mode); }catch(e){ rej(e); return; }
        tx.oncomplete = function(){ res(out); };
        tx.onerror = function(){ rej(tx.error); };
        tx.onabort = function(){ rej(tx.error || new Error('Storage write was cancelled')); };
        try{ fn(tx.objectStore(store), function(v){ out = v; }); }catch(e){ try{ tx.abort(); }catch(_){} rej(e); }
      }); });
    }
    function dbGet(store, key){ return dbTx(store, 'readonly', function(s, set){ var r = s.get(key); r.onsuccess = function(){ set(r.result); }; }); }
    function dbPut(store, val, key){ return dbTx(store, 'readwrite', function(s){ s.put(val, key); }); }
    function dbDel(store, key){ return dbTx(store, 'readwrite', function(s){ s.delete(key); }); }
    function dbClear(store){ return dbTx(store, 'readwrite', function(s){ s.clear(); }); }
    function dbAll(store){ return dbTx(store, 'readonly', function(s, set){ var r = s.getAll(); r.onsuccess = function(){ set(r.result); }; }); }
    function storageReason(e){
      var n = (e && e.name) || '', m = (e && e.message) || '';
      if(n === 'QuotaExceededError' || /quota|full/i.test(m)) return 'browser storage is full';
      if(n === 'SecurityError' || n === 'InvalidStateError' || /not available|blocked/i.test(m)) return 'this browser blocks local storage here (private mode or a storage setting)';
      return m ? m.slice(0, 90) : 'the browser refused the write';
    }

    /* ---------- recovery copy of the source video ---------- */
    var saveSeq = 0, projTimer = 0;
    function setStatus(kind, text){
      S.saved = kind;
      el.fstatus.textContent = text;
      el.fstatus.className = 'vt-chip ' + kind;
      el.fstatus.title = kind === 'saved' ? 'A copy of the original video is stored in this browser (IndexedDB). It never leaves your device. Delete video removes it.' : '';
    }
    function persistSource(file){
      var seq = ++saveSeq;
      setStatus('saving', 'Saving a recovery copy…');
      var pre = (navigator.storage && navigator.storage.estimate) ? navigator.storage.estimate().catch(function(){ return null; }) : Promise.resolve(null);
      return pre.then(function(est){
        if(est && est.quota && est.usage != null && est.quota - est.usage < file.size * 1.05){ var q = new Error('quota'); q.name = 'QuotaExceededError'; throw q; }
        return dbDel('kv', 'project');
      }).then(function(){
        return dbPut('kv', {name:file.name, type:file.type, size:file.size, lastModified:file.lastModified, savedAt:Date.now(), blob:file}, 'source');
      }).then(function(){
        if(seq === saveSeq && S.file === file) setStatus('saved', 'Saved for recovery on this device');
      }).catch(function(e){
        if(seq !== saveSeq || S.file !== file) return;
        dbDel('kv', 'source').catch(function(){});
        setStatus('failed', 'Not saved for recovery: ' + storageReason(e) + '. A refresh would lose this video.');
      });
    }
    function saveProject(){
      clearTimeout(projTimer);
      if(!S.file || S.saved !== 'saved') return;
      var f = S.file;
      projTimer = setTimeout(function(){
        if(S.file !== f || S.saved !== 'saved') return;
        dbPut('kv', {v:1, name:f.name, size:f.size, snap:snap(), at:Date.now()}, 'project').catch(function(){});
      }, 400);
    }

    /* ---------- crop / rotate geometry ---------- */
    function Rdisp(){ var o = S.rot % 180; return {w:o ? S.h : S.w, h:o ? S.w : S.h}; }      // rotated frame size in source px
    function toDisp(c, rot){
      if(rot === 90)  return {x:1 - c.y - c.h, y:c.x, w:c.h, h:c.w};
      if(rot === 180) return {x:1 - c.x - c.w, y:1 - c.y - c.h, w:c.w, h:c.h};
      if(rot === 270) return {x:c.y, y:1 - c.x - c.w, w:c.h, h:c.w};
      return {x:c.x, y:c.y, w:c.w, h:c.h};
    }
    function fromDisp(d, rot){
      if(rot === 90)  return {x:d.y, y:1 - d.x - d.w, w:d.h, h:d.w};
      if(rot === 180) return {x:1 - d.x - d.w, y:1 - d.y - d.h, w:d.w, h:d.h};
      if(rot === 270) return {x:1 - d.y - d.h, y:d.x, w:d.h, h:d.w};
      return {x:d.x, y:d.y, w:d.w, h:d.h};
    }
    function dispRect(){ return toDisp(S.crop || {x:0, y:0, w:1, h:1}, S.rot); }
    /* Source-pixel crop rectangle and the frame size it produces after rotation (before resolution scaling). */
    function geom(){
      var sx = 0, sy = 0, sw = S.w, sh = S.h;
      if(S.crop){
        sw = Math.max(2, Math.round(S.crop.w * S.w)); sh = Math.max(2, Math.round(S.crop.h * S.h));
        sw = Math.min(sw - sw % 2, S.w - S.w % 2); sh = Math.min(sh - sh % 2, S.h - S.h % 2);
        sx = clamp(Math.round(S.crop.x * S.w), 0, S.w - sw); sy = clamp(Math.round(S.crop.y * S.h), 0, S.h - sh);
      }
      var odd = S.rot % 180;
      return {sx:sx, sy:sy, sw:sw, sh:sh, fw:odd ? sh : sw, fh:odd ? sw : sh};
    }

    /* ---------- estimates ---------- */
    function calc(){
      var clip = Math.max(MIN_CLIP, S.end - S.start), g = geom();
      var ref = Math.min(g.fw, g.fh), r = +el.res.value, scale = (r && ref > r) ? r / ref : 1;
      var ow = even(g.fw * scale), oh = even(g.fh * scale);
      var fsel = +el.fps.value, ofps = fsel ? Math.min(fsel, S.fps) : S.fps;
      var mute = el.audio.value === 'mute' || !S.hasAudio, abr = mute ? 0 : +el.abr.value;
      var vbr, short = false;
      if(S.mode === 'target'){
        var tb = Math.max(0.1, +el.target.value || 0) * 1048576;
        vbr = tb / OVERHEAD * 8 / clip / 1000 - abr;
        if(vbr < MIN_VBR) short = true;
      } else if(S.mode === 'custom'){
        vbr = +el.vbrN.value || MIN_VBR;
      } else if(el.preset.value === 'original'){
        // Same bits per pixel and per frame as the source, so resolution, frame rate and crop keep the quality you started with.
        var srcKbps = Math.max(MIN_VBR, S.file.size * 8 / S.dur / 1000 - (S.hasAudio ? 128 : 0));
        vbr = srcKbps * (ow * oh) / (S.w * S.h) * (ofps / Math.max(1, S.fps));
      } else {
        vbr = ow * oh * ofps * PRESETS[el.preset.value].bpp / 1000;
      }
      var capped = vbr > MAX_VBR;
      vbr = clamp(Math.round(vbr / 10) * 10, MIN_VBR, MAX_VBR);
      var bytes = (vbr + abr) * 1000 / 8 * clip * OVERHEAD;
      var bpp = vbr * 1000 / (ow * oh * ofps);
      return {kind:'video', clip:clip, w:ow, h:oh, fps:ofps, mute:mute, abr:abr, vbr:vbr, bytes:bytes, bpp:bpp, short:short, capped:capped, g:g,
              trimOnly:S.file.size * clip / S.dur};
    }
    function calcAudio(){
      var clip = Math.max(MIN_CLIP, S.end - S.start), f = curAFormat(), wav = !!(f && f.wav), kb = wav ? 0 : +el.aabr.value;
      return {kind:'audio', clip:clip, wav:wav, abr:kb, bytes:wav ? 44 + clip * 44100 * 2 * 2 : kb * 1000 / 8 * clip * OVERHEAD, w:0, h:0, trimOnly:S.file.size * clip / S.dur};
    }
    function qualityLabel(bpp){ if(el.preset.value === 'original' && S.mode === 'preset') return 'Same as source'; return bpp < 0.02 ? 'Very low quality' : bpp < 0.04 ? 'Low quality' : bpp < 0.07 ? 'Medium quality' : bpp < 0.11 ? 'Good quality' : 'High quality'; }

    /* ---------- snapshots, "has anything changed?" and undo/redo ---------- */
    function snap(){
      return {s:r4(S.start), e:r4(S.end), kind:S.kind, mode:S.mode, preset:el.preset.value, target:el.target.value, res:el.res.value, fps:el.fps.value,
        audio:el.audio.value, abr:el.abr.value, fmt:el.fmt.value, vbr:S.mode === 'custom' ? el.vbrN.value : null, afmt:el.afmt.value, aabr:el.aabr.value,
        crop:S.crop ? [r4(S.crop.x), r4(S.crop.y), r4(S.crop.w), r4(S.crop.h)] : null, rot:S.rot, ratio:S.ratio};
    }
    /* Strips settings that cannot affect the output (e.g. the target size while in Preset mode). */
    function norm(sn){
      var n = {s:sn.s, e:sn.e, kind:sn.kind, crop:sn.crop, rot:sn.rot};
      if(sn.kind === 'audio'){ n.afmt = sn.afmt; n.aabr = sn.afmt === 'wav' ? null : sn.aabr; return n; }
      n.mode = sn.mode; n.preset = sn.mode === 'preset' ? sn.preset : null; n.target = sn.mode === 'target' ? sn.target : null; n.vbr = sn.mode === 'custom' ? sn.vbr : null;
      n.res = sn.res; n.fps = sn.fps; n.fmt = sn.fmt;
      n.audio = S.hasAudio ? sn.audio : 'mute'; n.abr = n.audio === 'mute' ? null : sn.abr;
      return n;
    }
    function defaultSnap(){
      return {s:0, e:r4(S.dur), kind:'video', mode:'preset', preset:'original', target:'25', res:'0', fps:'0', audio:'keep', abr:'128', fmt:FORMATS[0] ? FORMATS[0].id : '',
        vbr:null, afmt:AFORMATS[0] ? AFORMATS[0].id : '', aabr:'128', crop:null, rot:0, ratio:'orig'};
    }
    function normJs(sn){ return JSON.stringify(norm(sn)); }
    function isDirty(){ return normJs(snap()) !== normJs(defaultSnap()); }

    var COALESCE = ['vbr', 'target', 'nudge-s', 'nudge-e', 'crop-key', 'trim-key'];   // continuous edits merge into one undo step; discrete ones never do
    function pushHist(key){
      if(applying || !S.file) return;
      var sn = snap(), js = JSON.stringify(sn), now = Date.now();
      if(hist.i >= 0 && hist.js[hist.i] === js){ afterEdit(); return; }
      if(key && COALESCE.indexOf(key) >= 0 && key === hist.key && now - hist.t < 800 && hist.i === hist.a.length - 1 && hist.i > 0){
        hist.a[hist.i] = sn; hist.js[hist.i] = js;
        if(hist.i > 0 && hist.js[hist.i - 1] === js){ hist.a.pop(); hist.js.pop(); hist.i--; }    // dragged back to where it started
      } else {
        hist.a.length = hist.js.length = hist.i + 1;           // drop the redo branch
        hist.a.push(sn); hist.js.push(js); hist.i++;
        if(hist.a.length > MAX_HIST){ hist.a.shift(); hist.js.shift(); hist.i--; }
      }
      hist.key = key || ''; hist.t = now;
      afterEdit();
    }
    function afterEdit(){ refreshControls(); update(); saveProject(); }
    function resetHist(){ hist = {a:[snap()], js:[JSON.stringify(snap())], i:0, key:'', t:0}; }
    function undo(){ if(enc || hist.i <= 0) return; hist.i--; hist.key = ''; applySnap(hist.a[hist.i]); saveProject(); }
    function redo(){ if(enc || hist.i >= hist.a.length - 1) return; hist.i++; hist.key = ''; applySnap(hist.a[hist.i]); saveProject(); }

    function applySnap(sn){
      applying = true;
      S.start = clamp(+sn.s || 0, 0, S.dur); S.end = clamp(+sn.e || S.dur, S.start + MIN_CLIP > S.dur ? S.start : S.start + MIN_CLIP, S.dur);
      S.kind = sn.kind === 'audio' && AFORMATS.length ? 'audio' : 'video';
      S.rot = [0, 90, 180, 270].indexOf(sn.rot) >= 0 ? sn.rot : 0;
      var c = sn.crop;
      S.crop = (c && c.length === 4 && c.every(function(n){ return isFinite(n); }) && c[2] > 0.01 && c[3] > 0.01 && c[0] >= 0 && c[1] >= 0 && c[0] + c[2] <= 1.0001 && c[1] + c[3] <= 1.0001) ? {x:c[0], y:c[1], w:c[2], h:c[3]} : null;
      S.ratio = ['orig', 'free', '16:9', '9:16', '1:1', '4:3'].indexOf(sn.ratio) >= 0 ? sn.ratio : 'orig';
      ['preset', 'res', 'fps', 'audio', 'abr', 'fmt', 'afmt', 'aabr'].forEach(function(k){ if(sn[k] != null) setSel(el[k], sn[k]); });
      if(sn.target != null) el.target.value = sn.target;
      var m = ['preset', 'custom', 'target'].indexOf(sn.mode) >= 0 ? sn.mode : 'preset';
      if(m === 'custom' && sn.vbr){ el.vbrN.value = sn.vbr; el.vbrR.value = kbpsToSlider(+sn.vbr); }
      setMode(m);
      applying = false;
      layoutView(); markRatios(); refreshControls(); update();
    }
    function markRatios(){
      qsa2(el.ratios, 'button').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-r') === S.ratio); });
      el.rotLab.textContent = S.rot + '°';
      var bits = []; if(S.rot) bits.push('rotated ' + S.rot + '°'); if(S.crop) bits.push('cropped');
      el.frameSum.textContent = bits.length ? '· ' + bits.join(', ') : '';
    }

    /* ---------- stats, estimates and warnings ---------- */
    function update(){
      if(!S.file || !S.dur) return;
      var audio = S.kind === 'audio', c = audio ? calcAudio() : calc(), orig = S.file.size;
      var key = normJs(snap()), dirty = isDirty(), actual = !!(lastResult && lastResult.key === key);
      if(!audio && S.mode !== 'custom'){ el.vbrN.value = c.vbr; el.vbrR.value = kbpsToSlider(c.vbr); }
      el.sOrig.textContent = fmtBytes(orig);
      el.sOrigSub.textContent = S.w + '×' + S.h + ' · ' + fmtTime(S.dur, true) + ' · ' + (orig * 8 / S.dur / 1e6).toFixed(2) + ' Mbps';
      el.sClip.textContent = fmtTime(c.clip, true);
      el.sClipSub.textContent = Math.round(c.clip / S.dur * 100) + '% of video' + (S.end - S.start < S.dur - 0.01 ? ' · trim only ≈ ' + fmtBytes(c.trimOnly) : '');
      var bar = 0, over = false;
      if(actual){
        var out = lastResult.blob.size, d = orig - out, p = orig ? Math.round(d / orig * 100) : 0;
        el.sEstLabel.textContent = 'Output (actual)'; el.sEst.textContent = fmtBytes(out);
        el.sEstSub.textContent = lastResult.desc;
        el.sSaveLabel.textContent = 'Saved (actual)';
        el.sSave.textContent = d >= 0 ? p + '%' : '+' + (-p) + '%';
        el.sSaveSub.textContent = d >= 0 ? fmtBytes(d) + ' smaller than the original' : fmtBytes(-d) + ' larger than the original';
        bar = out / orig * 100; over = out > orig; el.barLab.textContent = 'Actual';
      } else if(!dirty){
        el.sEstLabel.textContent = 'Output'; el.sEst.textContent = 'No changes';
        el.sEstSub.textContent = 'Trim or change a setting to see an estimate';
        el.sSaveLabel.textContent = 'Saved'; el.sSave.textContent = '–'; el.sSaveSub.textContent = 'Nothing to compare yet';
        el.barLab.textContent = 'Output';
      } else {
        var diff = orig - c.bytes, pc = orig ? Math.round(diff / orig * 100) : 0;
        el.sEstLabel.textContent = 'Estimated output'; el.sEst.textContent = '≈ ' + fmtBytes(c.bytes);
        el.sEstSub.textContent = audio ? (c.wav ? 'WAV · 44.1 kHz stereo' : curAFormat().label + ' · ' + c.abr + ' kbps') + ' · estimate'
          : c.w + '×' + c.h + ' · ' + Math.round(c.fps) + ' fps · ' + (c.vbr + c.abr) + ' kbps · estimate';
        el.sSaveLabel.textContent = 'Estimated saving';
        el.sSave.textContent = diff >= 0 ? '≈ ' + pc + '%' : '≈ +' + (-pc) + '%';
        el.sSaveSub.textContent = (diff >= 0 ? fmtBytes(diff) + ' smaller' : fmtBytes(-diff) + ' larger') + ' · estimate';
        bar = c.bytes / orig * 100; over = c.bytes > orig; el.barLab.textContent = 'Estimate';
      }
      el.barE.style.width = (bar ? clamp(bar, 1, 100) : 0) + '%';
      el.barE.className = over ? 'over' : '';
      el.go.innerHTML = audio ? 'Extract audio' : 'Trim &amp; compress';
      var w = [];
      if(!audio){
        el.q.textContent = qualityLabel(c.bpp);
        el.outInfo.textContent = 'Output: ' + c.w + '×' + c.h + ', ' + Math.round(c.fps) + ' fps, video ' + c.vbr + ' kbps' + (c.mute ? ', no audio' : ', audio ' + c.abr + ' kbps') +
          (dirty ? ' · estimates are a guide: simple footage often encodes smaller, busy footage can run slightly over' : '');
        if(c.short) w.push('Target is too small for this clip length. Shorten the clip, lower the resolution or raise the target. Using the minimum bitrate.');
        else if(c.capped && S.mode === 'target') w.push('Target is larger than needed at the highest bitrate; the output will be smaller than the target.');
        if(dirty && !actual && c.bytes > orig) w.push('Estimated output is larger than the original. Lower the quality, resolution or frame rate.');
        el.cropInfo.textContent = 'Output frame: ' + c.g.fw + '×' + c.g.fh + ' px' + (S.crop ? ' (cropped from ' + S.w + '×' + S.h + ')' : '') + (S.rot ? ', rotated ' + S.rot + '°' : '') + '. The outline in the preview is exactly what is exported.';
      } else {
        el.audioNote.textContent = (c.wav ? 'WAV is decoded from the video\'s audio and written as 16-bit PCM, which is quick, but it is not a copy of the original audio stream. Needs enough memory to decode the whole file.'
          : curAFormat().label + ' is re-encoded in real time from the video\'s audio (not a lossless copy of the original stream), so extraction takes as long as the selected range.');
      }
      if(!S.hasAudio) w.push('No audio track detected in this video.' + (audio ? ' Audio extraction will fail.' : ''));
      el.warn.hidden = !w.length; el.warn.textContent = w.join(' ');
      el.runHint.textContent = audio && c.wav ? 'WAV is written directly from decoded audio; no real-time playback needed.' : 'Encodes in real time. Keep this tab visible while it runs.';
      drawTimeline();
      drawFrameInfo();
    }
    function refreshControls(){
      var locked = !!enc;
      qsa2(body, LOCKSEL).forEach(function(x){ x.disabled = locked; });
      el.tl.classList.toggle('locked', locked);
      if(locked) return;
      var audio = S.kind === 'audio', wav = audio && curAFormat() && curAFormat().wav;
      el.undo.disabled = hist.i <= 0; el.redo.disabled = hist.i >= hist.a.length - 1;
      el.zoomOut.disabled = Z.z <= 1.001; el.zoomIn.disabled = Z.z >= maxZoom() - 0.001; el.zoomFit.disabled = Z.z <= 1.001;
      el.audio.disabled = !S.hasAudio; el.abr.disabled = el.audio.value === 'mute' || !S.hasAudio;
      el.vbrR.disabled = el.vbrN.disabled = S.mode !== 'custom';
      el.snap.disabled = !S.fpsKnown;
      el.go.disabled = audio ? !AFORMATS.length : !FORMATS.length;
      el.panelVideo.hidden = audio; el.panelAudio.hidden = !audio;
      el.aabrWrap.hidden = !!wav;
      qsa2(el.kind, 'button').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-kind') === S.kind); });
      qsa2(el.modes, 'button').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-mode') === S.mode); });
      el.cropReset.disabled = !S.crop && !S.rot && S.ratio === 'orig';
      var p = selPreset(); el.presetApply.disabled = !p; el.presetRename.disabled = el.presetDelete.disabled = !p || p.builtin;
    }

    /* ---------- timeline: zoom, ruler, thumbnails ---------- */
    function pct(t){ return S.dur ? clamp(t / S.dur * 100, 0, 100) : 0; }
    function trackW(){ return Math.max(1, el.sizer.clientWidth - 2 * PAD); }
    function t2x(t){ return PAD + t / S.dur * trackW() - el.tlwrap.scrollLeft; }
    function x2t(x){ return clamp((x + el.tlwrap.scrollLeft - PAD) / trackW(), 0, 1) * S.dur; }
    function maxZoom(){ return S.dur ? clamp(S.dur / 0.5, 1, 400) : 1; }
    var thumbTimer = 0;
    function setZoom(z, anchorT, anchorX){
      if(!S.dur) return;
      z = clamp(z, 1, maxZoom());
      if(anchorT == null){
        var ph = el.video.currentTime || 0, px = t2x(ph);
        if(px >= 0 && px <= el.tlwrap.clientWidth){ anchorT = ph; anchorX = px; }
        else { anchorX = el.tlwrap.clientWidth / 2; anchorT = x2t(anchorX); }
      }
      Z.z = z;
      el.sizer.style.width = (z * 100) + '%';
      el.tlwrap.scrollLeft = PAD + anchorT / S.dur * trackW() - anchorX;
      el.zoomLab.textContent = (z < 10 ? (Math.round(z * 10) / 10) : Math.round(z)) + '×';
      refreshControls(); drawOverlays();
      clearTimeout(thumbTimer);
      var want = clamp(Math.round(12 * z), 12, 48);
      if(want !== thumbCount) thumbTimer = setTimeout(function(){ if(S.file) makeThumbs(S.url, ++thumbJob, want, true); }, 450);
    }
    function niceStep(minSec){
      var c = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600, 7200];
      for(var i = 0; i < c.length; i++) if(c[i] >= minSec) return c[i];
      return c[c.length - 1];
    }
    function rulerLabel(t, dec){
      var k = Math.pow(10, dec); t = Math.round(t * k) / k;
      var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t - h * 3600 - m * 60, ss = (sec < 10 ? '0' : '') + sec.toFixed(dec);
      return h ? h + ':' + String(m).padStart(2, '0') + ':' + ss : m + ':' + ss;
    }
    function cssVar(n, f){ return (getComputedStyle(body).getPropertyValue(n) || '').trim() || f; }
    function sizeCanvas(cv, h){
      var dpr = window.devicePixelRatio || 1, w = Math.max(1, el.tlwrap.clientWidth);
      if(cv._w !== w || cv._dpr !== dpr || cv._h !== h){ cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); cv.style.width = w + 'px'; cv.style.height = h + 'px'; cv._w = w; cv._dpr = dpr; cv._h = h; }
      var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      return {g:g, w:w, h:h};
    }
    var ovPending = false;
    function scheduleOverlay(){ if(ovPending) return; ovPending = true; requestAnimationFrame(function(){ ovPending = false; drawOverlays(); }); }
    function drawOverlays(){
      if(!S.dur || el.main.hidden) return;
      var muted = cssVar('--muted', '#888'), line = cssVar('--line', '#333'), accent = cssVar('--accent', '#6b98e6');
      /* ruler */
      var R = sizeCanvas(el.ruler, 24), g = R.g, tw = trackW(), pps = tw / S.dur, step = niceStep(56 / pps), dec = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
      g.fillStyle = muted; g.strokeStyle = line; g.font = '10px ui-monospace, Menlo, monospace'; g.textBaseline = 'top'; g.lineWidth = 1;
      var t0 = x2t(0), t1 = x2t(R.w), minor = step / 5;
      g.beginPath();
      if(S.fpsKnown && pps / S.fps >= 5){
        var f0 = Math.max(0, Math.floor(t0 * S.fps)), f1 = Math.min(Math.ceil(S.dur * S.fps), Math.ceil(t1 * S.fps));
        for(var f = f0; f <= f1; f++){ var fx = Math.round(t2x(f / S.fps)) + 0.5; g.moveTo(fx, 21); g.lineTo(fx, 24); }
      }
      if(minor * pps >= 6){
        for(var k = Math.floor(t0 / minor); k * minor <= t1 + 1e-9 && k * minor <= S.dur + 1e-9; k++){
          if(k % 5 === 0 || k < 0) continue;
          var mx = Math.round(t2x(k * minor)) + 0.5; g.moveTo(mx, 17); g.lineTo(mx, 24);
        }
      }
      for(var t = Math.ceil(t0 / step - 1e-9) * step; t <= t1 + 1e-9 && t <= S.dur + 1e-9; t += step){
        var x = Math.round(t2x(t)) + 0.5; g.moveTo(x, 11); g.lineTo(x, 24);
      }
      g.stroke();
      g.fillStyle = muted;
      for(var t2 = Math.ceil(t0 / step - 1e-9) * step; t2 <= t1 + 1e-9 && t2 <= S.dur + 1e-9; t2 += step) g.fillText(rulerLabel(t2, dec), Math.round(t2x(t2)) + 4, 0);
      /* waveform */
      if(!el.waveOn.checked || el.wave.hidden) return;
      var V = sizeCanvas(el.wave, 46), gv = V.g;
      if(!W.peaks) return;
      var pw = S.dur / tw, mid = V.h / 2, data = W.peaks, bps = W.bps;
      for(var cx = 0; cx < V.w; cx++){
        var tt = (cx + el.tlwrap.scrollLeft - PAD) / tw * S.dur;
        if(tt < 0 || tt > S.dur) continue;
        var i0 = Math.floor(tt * bps), i1 = Math.max(i0 + 1, Math.ceil((tt + pw) * bps)), m = 0;
        i1 = Math.min(i1, data.length);
        for(var i = i0; i < i1; i++) if(data[i] > m) m = data[i];
        var a = Math.pow(m / 255, 0.65) * (mid - 1);
        gv.globalAlpha = (tt >= S.start && tt <= S.end) ? 0.9 : 0.3;
        gv.fillStyle = accent; gv.fillRect(cx, mid - a, 1, Math.max(1, a * 2));
      }
      gv.globalAlpha = 1;
    }
    function drawTimeline(){
      var a = pct(S.start), b = pct(S.end);
      el.dimL.style.width = a + '%';
      el.dimR.style.left = b + '%'; el.dimR.style.width = (100 - b) + '%';
      el.selbox.style.left = a + '%'; el.selbox.style.width = (b - a) + '%';
      el.hS.style.left = a + '%'; el.hE.style.left = b + '%';
      el.hS.setAttribute('aria-valuenow', S.start.toFixed(2)); el.hS.setAttribute('aria-valuetext', fmtTime(S.start));
      el.hE.setAttribute('aria-valuenow', S.end.toFixed(2)); el.hE.setAttribute('aria-valuetext', fmtTime(S.end));
      [el.hS, el.hE].forEach(function(h){ h.setAttribute('aria-valuemin', 0); h.setAttribute('aria-valuemax', S.dur.toFixed(2)); });
      if(document.activeElement !== el.tS) el.tS.value = fmtTime(S.start);
      if(document.activeElement !== el.tE) el.tE.value = fmtTime(S.end);
      if(document.activeElement !== el.tD) el.tD.value = fmtTime(S.end - S.start);
      drawHead();
      if(W.peaks && el.waveOn.checked) scheduleOverlay();
    }
    var lastFI = '';
    function drawFrameInfo(){
      if(!S.dur) return;
      var t = el.video.currentTime || 0, fr = Math.floor(t * S.fps + 0.001), total = Math.round(S.dur * S.fps);
      var s = 'Frame ' + fr + ' of ≈' + total + ' · ' + (Math.round(S.fps * 100) / 100) + ' fps ' + (S.fpsKnown ? '(detected)' : '(assumed; frame stepping and snapping may be slightly off)') +
        ' · start ' + fmtTime(S.start) + ' (frame ' + Math.round(S.start * S.fps) + ') · end ' + fmtTime(S.end) + ' (frame ' + Math.round(S.end * S.fps) + ', not included)';
      if(s !== lastFI){ lastFI = s; el.frameinfo.textContent = s; }
    }
    function drawHead(){
      var t = el.video.currentTime || 0;
      el.head.style.left = pct(t) + '%';
      el.now.textContent = fmtTime(t) + ' / ' + fmtTime(S.dur, true);
    }
    function followHead(){
      if(Z.z <= 1.001 || drag) return;
      var x = t2x(el.video.currentTime || 0), w = el.tlwrap.clientWidth;
      if(x < 20 || x > w - 20) el.tlwrap.scrollLeft += x - w * 0.25;
    }
    var thumbCount = 0;
    function makeThumbs(url, job, n, replace){
      if(!url) return;
      var t = document.createElement('video'), i = 0, c = document.createElement('canvas'), tiles = [];
      t.muted = true; t.preload = 'auto'; t.src = url;
      var cw = 96, ch = Math.max(2, Math.round(96 * S.h / S.w));
      c.width = cw; c.height = ch;
      var g = c.getContext('2d');
      if(!replace) el.thumbs.innerHTML = '';
      function finish(){
        t.onseeked = t.onloadeddata = t.onerror = null; t.removeAttribute('src'); try{ t.load(); }catch(e){}
        if(job === thumbJob && replace && tiles.length){ el.thumbs.innerHTML = ''; tiles.forEach(function(d){ el.thumbs.appendChild(d); }); thumbCount = tiles.length; }
      }
      function next(){
        if(job !== thumbJob || !S.file){ finish(); return; }
        if(i >= n){ if(!replace) thumbCount = n; finish(); return; }
        var guard = setTimeout(function(){ i++; next(); }, 2500);
        t.onseeked = function(){
          clearTimeout(guard);
          try{
            g.drawImage(t, 0, 0, cw, ch);
            var d = document.createElement('i'); d.style.backgroundImage = 'url(' + c.toDataURL('image/jpeg', 0.6) + ')';
            if(replace) tiles.push(d); else el.thumbs.appendChild(d);
          }catch(e){}
          i++; next();
        };
        t.currentTime = Math.min(S.dur - 0.05, (i + 0.5) / n * S.dur);
      }
      t.onloadeddata = next;
      t.onerror = function(){ finish(); };
    }

    /* ---------- trim handles, scrubbing, panning ---------- */
    function snapT(t){ return (el.snap.checked && S.fpsKnown) ? Math.round(t * S.fps) / S.fps : t; }
    function snapEnd(t){ return (t >= S.dur - 0.5 / S.fps) ? S.dur : snapT(t); }
    function setStart(t, keepPlayhead){
      S.start = clamp(snapT(t), 0, S.end - MIN_CLIP);
      if(!keepPlayhead && el.video.currentTime < S.start) el.video.currentTime = S.start;
      update();
    }
    function setEnd(t){
      S.end = clamp(snapEnd(t), S.start + MIN_CLIP, S.dur);
      update();
    }
    function seek(t){ el.video.currentTime = clamp(t, 0, S.dur); drawHead(); drawFrameInfo(); }
    var drag = null;
    function timeAt(ev){ var r = el.tl.getBoundingClientRect(); return clamp((ev.clientX - r.left) / r.width, 0, 1) * S.dur; }
    function edgeScroll(ev){
      if(Z.z <= 1.001) return;
      var r = el.tlwrap.getBoundingClientRect();
      if(ev.clientX < r.left + 28) el.tlwrap.scrollLeft -= 14; else if(ev.clientX > r.right - 28) el.tlwrap.scrollLeft += 14;
    }
    el.tl.addEventListener('pointerdown', function(ev){
      if(!S.dur || enc) return;
      var t = timeAt(ev);
      if(ev.target === el.hS) drag = 'start'; else if(ev.target === el.hE) drag = 'end'; else drag = 'head';
      el.tl.setPointerCapture(ev.pointerId);
      if(drag === 'head'){ pausePreview(); seek(t); }
      ev.preventDefault();
    });
    el.tl.addEventListener('pointermove', function(ev){
      if(!drag) return;
      edgeScroll(ev);
      var t = timeAt(ev);
      if(drag === 'start'){ S.start = clamp(snapT(t), 0, S.end - MIN_CLIP); seek(S.start); update(); }
      else if(drag === 'end'){ S.end = clamp(snapEnd(t), S.start + MIN_CLIP, S.dur); seek(S.end); update(); }
      else seek(t);
    });
    function endDrag(){ var d = drag; drag = null; if(d === 'start' || d === 'end') pushHist('trim-drag'); }
    el.tl.addEventListener('pointerup', endDrag);
    el.tl.addEventListener('pointercancel', endDrag);
    [el.hS, el.hE].forEach(function(h, i){
      h.addEventListener('keydown', function(ev){
        var step = ev.shiftKey ? 1 : 1 / S.fps, d = ev.key === 'ArrowLeft' ? -step : ev.key === 'ArrowRight' ? step : 0;
        if(!d) return;
        ev.preventDefault();
        if(i === 0){ setStart(S.start + d, true); seek(S.start); } else { setEnd(S.end + d); seek(S.end); }
        pushHist('trim-key');
      });
    });
    /* The ruler and waveform sit outside the scroller so they stay put: a click seeks, a drag pans. */
    function panDrag(cv, seekOnClick){
      var d = null;
      cv.addEventListener('pointerdown', function(ev){ if(!S.dur) return; d = {x:ev.clientX, s:el.tlwrap.scrollLeft, moved:false}; cv.setPointerCapture(ev.pointerId); ev.preventDefault(); });
      cv.addEventListener('pointermove', function(ev){ if(!d) return; var dx = ev.clientX - d.x; if(Math.abs(dx) > 3) d.moved = true; if(d.moved) el.tlwrap.scrollLeft = d.s - dx; });
      function up(ev){ if(d && !d.moved && seekOnClick){ pausePreview(); seek(x2t(ev.clientX - cv.getBoundingClientRect().left)); } d = null; }
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', function(){ d = null; });
    }
    panDrag(el.ruler, true); panDrag(el.wave, false);
    el.tlwrap.addEventListener('scroll', scheduleOverlay);
    el.tlwrap.addEventListener('wheel', function(ev){
      if(!(ev.ctrlKey || ev.metaKey) || !S.dur) return;
      ev.preventDefault();
      var r = el.tlwrap.getBoundingClientRect(), x = ev.clientX - r.left;
      setZoom(Z.z * (ev.deltaY < 0 ? 1.25 : 0.8), x2t(x), x);
    }, {passive:false});
    el.zoomIn.addEventListener('click', function(){ setZoom(Z.z * 2); });
    el.zoomOut.addEventListener('click', function(){ setZoom(Z.z / 2); });
    el.zoomFit.addEventListener('click', function(){ setZoom(1); });

    /* time text boxes and frame nudges */
    function commitTime(inp, apply){
      var t = parseTime(inp.value);
      if(isNaN(t)){ setMsg('Time format is m:ss.ms, h:mm:ss or plain seconds.', 'err'); drawTimeline(); return; }
      setMsg('');
      apply(t);
      drawTimeline();
      pushHist('trim-text');
    }
    [[el.tS, function(t){ setStart(t); seek(S.start); }],
     [el.tE, function(t){ setEnd(t); seek(S.end); }],
     [el.tD, function(t){ setEnd(S.start + t); }]].forEach(function(p){
      p[0].addEventListener('change', function(){ commitTime(p[0], p[1]); });
      p[0].addEventListener('keydown', function(e){ if(e.key === 'Enter'){ p[0].blur(); } });
      p[0].addEventListener('blur', drawTimeline);
    });
    function wireTimeField(inp, which){
      var acc = 0;
      function bump(dir, ev){
        var st = ev && ev.shiftKey ? 1 : (ev && ev.altKey ? 0.1 : 1 / S.fps);
        if(which === 's'){ setStart(S.start + dir * st, true); seek(S.start); }
        else if(which === 'e'){ setEnd(S.end + dir * st); seek(Math.max(0, S.end - 1 / S.fps)); }
        else setEnd(S.end + dir * st);
        pushHist('trim-key');
      }
      inp.addEventListener('wheel', function(e){
        if(enc || !S.dur) return;
        e.preventDefault();
        var d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
        if(!d) return;
        if(Math.abs(d) >= 50){ acc = 0; bump(d < 0 ? 1 : -1, e); }                      // a mouse-wheel notch is one step
        else { acc += d; if(Math.abs(acc) >= 30){ bump(acc < 0 ? 1 : -1, e); acc = 0; } }   // trackpads send many small deltas
      }, {passive:false});
      inp.addEventListener('keydown', function(e){ if(e.key === 'ArrowUp' || e.key === 'ArrowDown'){ e.preventDefault(); bump(e.key === 'ArrowUp' ? 1 : -1, e); } });
    }
    wireTimeField(el.tS, 's'); wireTimeField(el.tE, 'e'); wireTimeField(el.tD, 'd');
    function nudge(which, dir){
      var f = 1 / S.fps;
      if(which === 's'){ setStart(Math.round(S.start * S.fps) / S.fps + dir * f, true); seek(S.start); }
      else { setEnd(Math.round(S.end * S.fps) / S.fps + dir * f); seek(Math.max(0, S.end - f)); }
      pushHist('nudge-' + which);
    }
    el.sM.addEventListener('click', function(){ nudge('s', -1); }); el.sP.addEventListener('click', function(){ nudge('s', 1); });
    el.eM.addEventListener('click', function(){ nudge('e', -1); }); el.eP.addEventListener('click', function(){ nudge('e', 1); });
    el.resetTrim.addEventListener('click', function(){ S.start = 0; S.end = S.dur; update(); seek(0); pushHist('trim-reset'); });
    el.resetAll.addEventListener('click', function(){
      if(enc){ setMsg('Cancel the active export before resetting edits.', 'err'); return; }
      if(isDirty() && !window.confirm('Reset all trim, crop and export edits to their defaults? Your source video stays loaded. You can undo this.')) return;
      pausePreview(); el.loop.checked = false; el.vol.checked = true; el.video.muted = false; setSpeed(1);
      applying = true; applyDefaults(); applying = false;
      layoutView(); markRatios(); pushHist('reset'); seek(0);
      el.filename.value = '';
      setMsg('All edits reset. Your source video is still loaded.', 'ok');
    });
    function applyDefaults(){
      var d = defaultSnap();
      S.start = 0; S.end = S.dur; S.kind = 'video'; S.crop = null; S.rot = 0; S.ratio = 'orig'; S.playSel = false;
      ['preset', 'res', 'fps', 'audio', 'abr', 'fmt', 'afmt', 'aabr'].forEach(function(k){ setSel(el[k], d[k]); });
      el.target.value = d.target; el.vbrR.value = '500'; el.vbrN.value = Math.round(sliderToKbps(500));
      setMode('preset');
    }

    /* ---------- waveform (decoded off the main thread, reduced to peaks in small chunks) ---------- */
    var BPS = 125;
    function showWaveMsg(t){ W.msg = t || ''; el.wavemsg.textContent = t || ''; el.wavemsg.hidden = !t; }
    function decodeAudio(ab, rate){
      var OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx;
      try{ ctx = new OC(1, 1, rate); }catch(e){ ctx = new OC(1, 1, 44100); }
      return new Promise(function(res, rej){ var p = ctx.decodeAudioData(ab, res, rej); if(p && p.catch) p.catch(rej); });
    }
    function peaksFrom(buf, job){
      return new Promise(function(res){
        var rate = buf.sampleRate, bs = Math.max(1, Math.round(rate / BPS)), n = Math.ceil(buf.length / bs), out = new Uint8Array(n), chs = [], i = 0;
        for(var c = 0; c < buf.numberOfChannels; c++) chs.push(buf.getChannelData(c));
        var CH = Math.max(1, Math.floor(1500000 / bs / chs.length));
        function step(){
          if(job !== waveJob){ res(null); return; }
          var end = Math.min(n, i + CH);
          for(; i < end; i++){
            var a = i * bs, b = Math.min(buf.length, a + bs), m = 0;
            for(var c2 = 0; c2 < chs.length; c2++){ var d = chs[c2]; for(var k = a; k < b; k++){ var v = d[k]; if(v < 0) v = -v; if(v > m) m = v; } }
            out[i] = Math.min(255, Math.round(m * 255));
          }
          if(i < n) setTimeout(step, 0); else res({data:out, bps:rate / bs});
        }
        step();
      });
    }
    function genWave(){
      var job = ++waveJob, f = S.file;
      W = {peaks:null, bps:0, state:'loading', msg:''}; el.wave.hidden = false;
      if(!f) return;
      if(S.hasAudio === false){ W.state = 'none'; showWaveMsg('No audio track in this video, so there is no waveform.'); drawOverlays(); return; }
      if(!HAS_AC){ W.state = 'error'; showWaveMsg('This browser cannot decode audio for a waveform.'); return; }
      if(f.size > WAVE_LIMIT){ W.state = 'skipped'; showWaveMsg('Waveform skipped: this file is too large to decode in browser memory (' + fmtBytes(f.size) + ').'); return; }
      showWaveMsg('Generating waveform…');
      f.arrayBuffer().then(function(ab){ if(job !== waveJob) return null; return decodeAudio(ab, 8000); })
        .then(function(buf){ if(job !== waveJob || !buf) return null; return peaksFrom(buf, job); })
        .then(function(p){
          if(job !== waveJob || !p) return;
          W = {peaks:p.data, bps:p.bps, state:'ready', msg:''}; showWaveMsg(''); drawOverlays();
        }).catch(function(e){
          if(job !== waveJob) return;
          W = {peaks:null, bps:0, state:'error', msg:''};
          showWaveMsg(S.hasAudio === false ? 'No audio track in this video.' : 'No waveform: this video has no audio track, or the browser could not decode its audio.');
        });
    }
    function wavePref(){ lsSet('vt-wave', el.waveOn.checked); }
    el.waveOn.addEventListener('change', function(){
      wavePref();
      if(!S.file) return;
      if(el.waveOn.checked){
        el.wave.hidden = false;
        if(W.state === 'idle') genWave(); else showWaveMsg(W.msg || '');
        drawOverlays();
      } else { el.wave.hidden = true; showWaveMsg(''); }
    });

    /* ---------- crop & rotate preview ---------- */
    function layoutView(){
      if(!S.dur || el.main.hidden) return;
      var d = Rdisp(), availW = Math.max(60, el.stage.clientWidth - 2), maxH = Math.min(Math.max(window.innerHeight * 0.46, 160), 420);
      var sc = Math.min(1, availW / d.w, maxH / d.h);
      el.view.style.width = Math.round(d.w * sc) + 'px'; el.view.style.height = Math.round(d.h * sc) + 'px';
      el.video.style.width = Math.round(S.w * sc) + 'px'; el.video.style.height = Math.round(S.h * sc) + 'px';
      el.video.style.transform = 'translate(-50%,-50%) rotate(' + S.rot + 'deg)';
      drawCrop();
    }
    function drawCrop(){
      var open = el.secFrame.open;
      el.crop.hidden = !(S.crop || open);
      el.crop.classList.toggle('ro', !open);
      var d = dispRect(), locked = S.ratio !== 'orig' && S.ratio !== 'free';
      el.cbox.style.left = (d.x * 100) + '%'; el.cbox.style.top = (d.y * 100) + '%'; el.cbox.style.width = (d.w * 100) + '%'; el.cbox.style.height = (d.h * 100) + '%';
      el.cbox.classList.toggle('lockratio', locked);
    }
    function ratioVal(){ if(S.ratio === 'orig' || S.ratio === 'free') return 0; var p = S.ratio.split(':'); return +p[0] / +p[1]; }
    function setDispRect(r){
      var near = r.x < 0.002 && r.y < 0.002 && r.w > 0.996 && r.h > 0.996;
      S.crop = (near && (S.ratio === 'free' || S.ratio === 'orig')) ? null : fromDisp(r, S.rot);
    }
    function resizeRect(r0, h, dx, dy, a){
      var MIN = 0.04, x1 = r0.x, y1 = r0.y, x2 = r0.x + r0.w, y2 = r0.y + r0.h, D = Rdisp();
      if(!a){
        if(h.indexOf('w') >= 0) x1 = clamp(x1 + dx, 0, x2 - MIN);
        if(h.indexOf('e') >= 0) x2 = clamp(x2 + dx, x1 + MIN, 1);
        if(h.indexOf('n') >= 0) y1 = clamp(y1 + dy, 0, y2 - MIN);
        if(h.indexOf('s') >= 0) y2 = clamp(y2 + dy, y1 + MIN, 1);
        return {x:x1, y:y1, w:x2 - x1, h:y2 - y1};
      }
      var west = h.indexOf('w') >= 0, north = h.indexOf('n') >= 0;
      var ax = west ? x2 : x1, ay = north ? y2 : y1, sx = west ? -1 : 1, sy = north ? -1 : 1;
      var cx = (west ? x1 : x2) + dx, cy = (north ? y1 : y2) + dy;
      var wpx = Math.max(0, (cx - ax) * sx) * D.w, hpx = Math.max(0, (cy - ay) * sy) * D.h;
      var wp = Math.max(wpx, hpx * a), wn = wp / D.w, hn = wp / a / D.h;
      if(wn < MIN){ wn = MIN; hn = wn * D.w / a / D.h; }
      if(hn < MIN){ hn = MIN; wn = hn * D.h * a / D.w; }
      var f = Math.min(1, (sx > 0 ? 1 - ax : ax) / wn, (sy > 0 ? 1 - ay : ay) / hn); wn *= f; hn *= f;
      return {x:sx > 0 ? ax : ax - wn, y:sy > 0 ? ay : ay - hn, w:wn, h:hn};
    }
    var cdrag = null;
    el.cbox.addEventListener('pointerdown', function(ev){
      if(enc || ev.button > 0 || el.crop.classList.contains('ro')) return;
      ev.preventDefault(); ev.stopPropagation();
      if(S.ratio === 'orig'){ S.ratio = 'free'; markRatios(); }
      var h = ev.target.getAttribute && ev.target.getAttribute('data-h');
      cdrag = {h:h || 'move', r:dispRect(), x0:ev.clientX, y0:ev.clientY, vb:el.view.getBoundingClientRect()};
      el.cbox.setPointerCapture(ev.pointerId); el.cbox.focus();
    });
    el.cbox.addEventListener('pointermove', function(ev){
      if(!cdrag) return;
      var dx = (ev.clientX - cdrag.x0) / cdrag.vb.width, dy = (ev.clientY - cdrag.y0) / cdrag.vb.height, r = cdrag.r, n;
      if(cdrag.h === 'move') n = {x:clamp(r.x + dx, 0, 1 - r.w), y:clamp(r.y + dy, 0, 1 - r.h), w:r.w, h:r.h};
      else n = resizeRect(r, cdrag.h, dx, dy, ratioVal());
      setDispRect(n); drawCrop(); update();
    });
    function cropUp(){ if(!cdrag) return; cdrag = null; markRatios(); pushHist('crop'); }
    el.cbox.addEventListener('pointerup', cropUp); el.cbox.addEventListener('pointercancel', cropUp);
    el.cbox.addEventListener('keydown', function(ev){
      var k = ev.key, st = ev.shiftKey ? 10 : 1, D = Rdisp(), dx = 0, dy = 0;
      if(k === 'ArrowLeft') dx = -st / D.w; else if(k === 'ArrowRight') dx = st / D.w; else if(k === 'ArrowUp') dy = -st / D.h; else if(k === 'ArrowDown') dy = st / D.h; else return;
      ev.preventDefault(); ev.stopPropagation();
      if(S.ratio === 'orig'){ S.ratio = 'free'; markRatios(); }
      var r = dispRect(); setDispRect({x:clamp(r.x + dx, 0, 1 - r.w), y:clamp(r.y + dy, 0, 1 - r.h), w:r.w, h:r.h}); drawCrop(); update(); pushHist('crop-key');
    });
    el.secFrame.addEventListener('toggle', drawCrop);
    function setRatio(r){
      S.ratio = r;
      if(r === 'orig') S.crop = null;
      else if(r !== 'free'){
        var p = r.split(':'), a = +p[0] / +p[1], D = Rdisp(), w, h;
        if(D.w / D.h > a){ h = 1; w = a * D.h / D.w; } else { w = 1; h = D.w / (a * D.h); }
        setDispRect({x:(1 - w) / 2, y:(1 - h) / 2, w:w, h:h});
      }
      markRatios(); drawCrop(); update(); pushHist('ratio');
    }
    qsa2(el.ratios, 'button').forEach(function(b){ b.addEventListener('click', function(){ setRatio(b.getAttribute('data-r')); }); });
    function rotate(dir){
      S.rot = (S.rot + dir * 90 + 360) % 360;
      if(S.ratio !== 'orig' && S.ratio !== 'free') S.ratio = 'free';      // a locked ratio is relative to what you see, so keep the box and unlock
      layoutView(); markRatios(); update(); pushHist('rot');
    }
    el.rotL.addEventListener('click', function(){ rotate(-1); });
    el.rotR.addEventListener('click', function(){ rotate(1); });
    el.cropReset.addEventListener('click', function(){ S.crop = null; S.rot = 0; S.ratio = 'orig'; layoutView(); markRatios(); update(); pushHist('crop-reset'); });

    /* ---------- preview playback ---------- */
    function pausePreview(){ el.video.pause(); }
    function setSpeed(v){ el.video.playbackRate = el.video.defaultPlaybackRate = +v; setSel(el.speed, v); }
    el.speed.addEventListener('change', function(){ el.video.playbackRate = el.video.defaultPlaybackRate = +el.speed.value; });
    function tick(){
      var v = el.video;
      if(!v.paused && S.dur){
        if(v.currentTime >= S.end - 0.02){
          if(el.loop.checked){ v.currentTime = S.start; }
          else { v.pause(); v.currentTime = S.end; }
        }
        followHead();
      }
      drawHead();
      if(!v.paused || v.seeking) drawFrameInfo();
      raf = requestAnimationFrame(tick);
    }
    setPlayBtn(el.play, false); setPlayBtn(el.cPlay, false);
    el.video.addEventListener('play', function(){ setPlayBtn(el.play, true); });
    el.video.addEventListener('pause', function(){ setPlayBtn(el.play, false); drawFrameInfo(); });
    el.video.addEventListener('ended', function(){ setPlayBtn(el.play, false); });
    el.video.addEventListener('seeked', drawFrameInfo);
    function togglePlay(fromStart){
      var v = el.video;
      if(fromStart){ v.currentTime = S.start; v.play(); return; }
      if(!v.paused){ v.pause(); return; }
      if(v.currentTime < S.start || v.currentTime >= S.end - 0.05) v.currentTime = S.start;
      v.play();
    }
    el.play.addEventListener('click', function(){ togglePlay(false); });
    el.sel.addEventListener('click', function(){ togglePlay(true); });
    el.video.addEventListener('click', function(){ togglePlay(false); });
    function stepFrame(dir){
      pausePreview();
      var n = Math.floor((el.video.currentTime || 0) * S.fps + 0.001) + dir, maxN = Math.max(0, Math.ceil(S.dur * S.fps) - 1);
      seek(Math.min(S.dur, clamp(n, 0, maxN) / S.fps + 0.0005));
    }
    el.prev.addEventListener('click', function(){ stepFrame(-1); });
    el.next.addEventListener('click', function(){ stepFrame(1); });
    el.setIn.addEventListener('click', function(){ setStart(Math.min(el.video.currentTime, S.end - MIN_CLIP), true); pushHist('set-in'); });
    el.setOut.addEventListener('click', function(){ setEnd(Math.max(el.video.currentTime, S.start + MIN_CLIP)); pushHist('set-out'); });
    el.vol.addEventListener('change', function(){ el.video.muted = !el.vol.checked; });

    container.addEventListener('keydown', function(e){
      if(!S.dur || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.getAttribute('role') === 'slider' || e.target === el.cbox) return;
      if(e.ctrlKey || e.metaKey || e.altKey) return;
      if(e.target.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return;
      var k = e.key;
      if(k === ' '){ e.preventDefault(); togglePlay(false); }
      else if(k === 'i' || k === 'I') el.setIn.click();
      else if(k === 'o' || k === 'O') el.setOut.click();
      else if(k === 'ArrowLeft'){ e.preventDefault(); if(e.shiftKey){ pausePreview(); seek(el.video.currentTime - 1); } else stepFrame(-1); }
      else if(k === 'ArrowRight'){ e.preventDefault(); if(e.shiftKey){ pausePreview(); seek(el.video.currentTime + 1); } else stepFrame(1); }
    });
    function onDocKey(e){
      if(!S.file || !(e.ctrlKey || e.metaKey) || e.altKey) return;
      var t = e.target, tag = t.tagName, typ = (t.type || 'text');
      if((tag === 'INPUT' && /^(text|number|search|email|url|tel|password)$/.test(typ)) || tag === 'TEXTAREA' || t.isContentEditable) return;
      var k = (e.key || '').toLowerCase();
      if(k === 'z' && !e.shiftKey){ e.preventDefault(); undo(); }
      else if(k === 'y' || (k === 'z' && e.shiftKey)){ e.preventDefault(); redo(); }
    }
    document.addEventListener('keydown', onDocKey);
    el.undo.addEventListener('click', undo); el.redo.addEventListener('click', redo);

    /* ---------- settings wiring ---------- */
    function setMode(m){
      S.mode = m;
      qsa2(body, '#vt-modes button').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-mode') === m); });
      qsa2(body, '.vt-f[data-for]').forEach(function(f){ f.hidden = f.getAttribute('data-for') !== m; });
      el.chips.hidden = m !== 'target';
      el.vbrR.disabled = el.vbrN.disabled = (m !== 'custom');
      if(m === 'custom' && S.file && !applying){ /* keep what the user typed */ }
      if(S.file) update();
    }
    qsa2(body, '#vt-modes button').forEach(function(b){
      b.addEventListener('click', function(){
        var m = b.getAttribute('data-mode');
        if(m === 'custom' && S.file){ var c = calc(); el.vbrN.value = c.vbr; el.vbrR.value = kbpsToSlider(c.vbr); }   // start from what the current setting would use
        setMode(m); pushHist('mode');
      });
    });
    qsa2(el.chips, 'button').forEach(function(b){ b.addEventListener('click', function(){ el.target.value = b.getAttribute('data-mb'); pushHist('target-chip'); }); });
    el.preset.addEventListener('change', function(){ setSel(el.abr, PRESETS[el.preset.value].abr); pushHist('preset'); });
    ['res', 'fps', 'audio', 'abr', 'fmt', 'afmt', 'aabr'].forEach(function(k){ el[k].addEventListener('change', function(){ pushHist('sel-' + k); }); });
    el.target.addEventListener('input', function(){ pushHist('target'); });
    el.vbrR.addEventListener('input', function(){ el.vbrN.value = Math.round(sliderToKbps(+el.vbrR.value) / 10) * 10; pushHist('vbr'); });
    el.vbrN.addEventListener('input', function(){ el.vbrR.value = kbpsToSlider(+el.vbrN.value); pushHist('vbr'); });
    el.vbrN.addEventListener('change', function(){ el.vbrN.value = clamp(Math.round((+el.vbrN.value || MIN_VBR) / 10) * 10, MIN_VBR, MAX_VBR); pushHist('vbr'); });
    qsa2(el.kind, 'button').forEach(function(b){
      b.addEventListener('click', function(){
        var k = b.getAttribute('data-kind');
        if(k === S.kind || (k === 'audio' && !AFORMATS.length)) return;
        S.kind = k;
        pushHist('kind');
      });
    });

    /* ---------- presets (export settings only) ---------- */
    var PKEYS = ['mode', 'preset', 'target', 'res', 'fps', 'audio', 'abr', 'fmt', 'vbr', 'afmt', 'aabr'];
    var presetMode = '';      // '' | 'new' | 'rename'
    function userPresets(){ var a = lsGet('vt-presets', []); return Array.isArray(a) ? a.filter(function(p){ return p && p.id && p.name && p.s; }) : []; }
    function allPresets(){ return BUILTIN.map(function(p){ return {id:p.id, name:p.name, s:p.s, builtin:true}; }).concat(userPresets()); }
    function selPreset(){ var id = el.presetSel.value; return allPresets().filter(function(p){ return p.id === id; })[0] || null; }
    function renderPresets(sel){
      var cur = sel || el.presetSel.value, u = userPresets();
      el.presetSel.innerHTML = '<optgroup label="Built-in">' + BUILTIN.map(function(p){ return '<option value="' + p.id + '">' + p.name + '</option>'; }).join('') + '</optgroup>' +
        (u.length ? '<optgroup label="Saved on this device">' + u.map(function(p){ return '<option value="' + p.id + '">' + p.name.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</option>'; }).join('') + '</optgroup>' : '');
      if(!setSel(el.presetSel, cur)) el.presetSel.value = BUILTIN[0].id;
      el.presetSel.dispatchEvent(new Event('input', {bubbles:true}));
      if(S.file) refreshControls();
    }
    function presetMsg(t, kind){ el.presetMsg.textContent = t || ''; el.presetMsg.className = 'vt-hint' + (kind ? ' ' + kind : ''); }
    function capturePreset(){ var sn = snap(), o = {}; PKEYS.forEach(function(k){ o[k] = sn[k]; }); return o; }
    function applyPreset(s){
      applying = true;
      ['preset', 'res', 'fps', 'audio', 'abr', 'fmt', 'afmt', 'aabr'].forEach(function(k){ if(s[k] != null) setSel(el[k], s[k]); });
      if(s.target != null) el.target.value = s.target;
      var m = ['preset', 'custom', 'target'].indexOf(s.mode) >= 0 ? s.mode : 'preset';
      if(m === 'custom' && s.vbr){ el.vbrN.value = s.vbr; el.vbrR.value = kbpsToSlider(+s.vbr); }
      setMode(m);
      applying = false;
      pushHist('preset-apply');
    }
    el.presetApply.addEventListener('click', function(){ var p = selPreset(); if(!p) return; applyPreset(p.s); presetMsg('Applied “' + p.name + '”.', 'ok'); });
    function openPresetForm(mode, name){ presetMode = mode; el.presetForm.hidden = false; el.presetName.value = name || ''; el.presetName.focus(); presetMsg(''); }
    function closePresetForm(){ presetMode = ''; el.presetForm.hidden = true; }
    el.presetSave.addEventListener('click', function(){ openPresetForm('new', ''); });
    el.presetRename.addEventListener('click', function(){ var p = selPreset(); if(p && !p.builtin) openPresetForm('rename', p.name); });
    el.presetCancel.addEventListener('click', closePresetForm);
    el.presetName.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ e.preventDefault(); el.presetOk.click(); } else if(e.key === 'Escape'){ closePresetForm(); } });
    el.presetOk.addEventListener('click', function(){
      var name = el.presetName.value.trim().slice(0, 40), list = userPresets();
      if(!name){ presetMsg('Enter a name for the preset.', 'err'); return; }
      var lower = name.toLowerCase(), cur = presetMode === 'rename' ? selPreset() : null;
      if(allPresets().some(function(p){ return p.name.toLowerCase() === lower && (!cur || p.id !== cur.id); })){ presetMsg('A preset with that name already exists.', 'err'); return; }
      var id;
      if(presetMode === 'rename' && cur){ list.forEach(function(p){ if(p.id === cur.id) p.name = name; }); id = cur.id; }
      else { id = 'u-' + Date.now().toString(36); list.push({id:id, name:name, s:capturePreset()}); }
      if(!lsSet('vt-presets', list)){ presetMsg('Could not save: browser storage is unavailable or full.', 'err'); return; }
      closePresetForm(); renderPresets(id); presetMsg(presetMode === 'rename' ? 'Renamed.' : 'Saved “' + name + '”.', 'ok');
    });
    el.presetDelete.addEventListener('click', function(){
      var p = selPreset(); if(!p || p.builtin) return;
      if(!window.confirm('Delete the preset “' + p.name + '”?')) return;
      lsSet('vt-presets', userPresets().filter(function(x){ return x.id !== p.id; }));
      renderPresets(BUILTIN[0].id); presetMsg('Deleted.', 'ok');
    });
    el.presetSel.addEventListener('change', function(){ closePresetForm(); presetMsg(''); refreshControls(); });

    /* ---------- loading, replacing, deleting ---------- */
    function onBeforeUnload(e){ if(!S.file) return; e.preventDefault(); e.returnValue = ''; return ''; }
    function attachBU(){ if(!buAttached){ window.addEventListener('beforeunload', onBeforeUnload); buAttached = true; } }
    function detachBU(){ if(buAttached){ window.removeEventListener('beforeunload', onBeforeUnload); buAttached = false; } }
    function freeUrls(){
      if(S.url){ URL.revokeObjectURL(S.url); S.url = null; }
      if(resultUrl){ URL.revokeObjectURL(resultUrl); resultUrl = null; }
    }
    function releaseCompare(){
      cmpPauseAll(); cancelAnimationFrame(cmp.raf);
      [el.cOrig, el.rVideo, el.rAudio].forEach(function(v){ try{ v.pause(); }catch(e){} v.removeAttribute('src'); try{ v.load(); }catch(e){} });
      el.rAudio.hidden = true;
    }
    /* Releases everything tied to the current video and returns the editor to its empty state. */
    function unloadVideo(opts){
      opts = opts || {};
      thumbJob++; waveJob++; saveSeq++; clearTimeout(thumbTimer); clearTimeout(projTimer); cancelAnimationFrame(raf);
      releaseCompare(); lastResult = null; el.result.hidden = true; el.progress.hidden = true;
      try{ el.video.pause(); }catch(e){}
      el.video.removeAttribute('src'); try{ el.video.load(); }catch(e){}
      freeUrls();
      el.thumbs.innerHTML = ''; thumbCount = 0;
      W = {peaks:null, bps:0, state:'idle', msg:''}; showWaveMsg(''); el.wave.hidden = true;
      Z.z = 1; el.sizer.style.width = '100%'; el.tlwrap.scrollLeft = 0; el.zoomLab.textContent = '1×';
      S = blank(); lastFI = '';
      if(!opts.keepUi){
        el.main.hidden = true; el.empty.hidden = false; el.drop.hidden = false;
        detachBU(); setMsg('');
      }
      if(opts.deleteStored){
        saveSeq++;
        return Promise.all([dbDel('kv', 'source'), dbDel('kv', 'project')]).then(function(){ return true; }, function(){ return false; });
      }
      return Promise.resolve(true);
    }
    function setDefaultsUi(){
      applying = true;
      var d = defaultSnap();
      ['preset', 'res', 'fps', 'audio', 'abr', 'fmt', 'afmt', 'aabr'].forEach(function(k){ setSel(el[k], d[k]); });
      el.target.value = d.target; el.vbrR.value = '500'; el.vbrN.value = Math.round(sliderToKbps(500));
      el.loop.checked = false; setSpeed(1);
      el.filename.value = ''; el.filename.placeholder = origBase();
      S.mode = 'preset'; S.kind = 'video';
      applying = false;
    }
    function looksLikeVideo(f){ return !f.type || /^video\//.test(f.type) || /\.(mkv|mov|mp4|webm|m4v|avi|ogv)$/i.test(f.name); }
    function loadFile(file, opts){
      opts = opts || {};
      if(enc){ setMsg('Finish or cancel the current export first.', 'err'); return; }
      if(!file) return;
      if(!looksLikeVideo(file)){ setMsg('“' + file.name + '” does not look like a video (' + (file.type || 'unknown type') + '). Choose an MP4, WebM or MOV file.', 'err'); return; }
      if(!file.size){ setMsg('That file is empty.', 'err'); return; }
      var seq = ++loadSeq, url = URL.createObjectURL(file), t = document.createElement('video'), done = false, timer = 0;
      t.muted = true; t.playsInline = true; t.preload = 'metadata';
      setMsg('Reading video…');
      function detach(){ t.onloadedmetadata = t.onerror = t.ontimeupdate = null; t.removeAttribute('src'); try{ t.load(); }catch(e){} }
      function fail(msg){
        if(done) return; done = true; clearTimeout(timer); detach(); URL.revokeObjectURL(url);
        if(seq !== loadSeq) return;
        setMsg(msg || 'This browser cannot decode that file. Try MP4 (H.264), WebM or MOV. For MKV/AVI, convert it first.', 'err');
        if(!S.file){ el.main.hidden = true; el.empty.hidden = false; }
        if(opts.onFail) opts.onFail();
      }
      function ok(){
        if(done) return;
        if(!isFinite(t.duration) || t.duration <= 0 || !t.videoWidth){ fail(t.duration > 0 && !t.videoWidth ? 'That file has no video track, so it cannot be edited here.' : null); return; }
        done = true; clearTimeout(timer);
        var info = {dur:t.duration, w:t.videoWidth, h:t.videoHeight}; detach();
        if(seq !== loadSeq){ URL.revokeObjectURL(url); return; }
        commitLoad(file, url, info, opts);
      }
      t.onloadedmetadata = function(){
        if(!isFinite(t.duration)){ t.currentTime = 1e101; t.ontimeupdate = function(){ t.ontimeupdate = null; ok(); }; return; }   // MediaRecorder WebM reports Infinity until the end is reached
        ok();
      };
      t.onerror = function(){ fail(); };
      timer = setTimeout(function(){ fail('Timed out reading that file. It may be corrupt or too large for this browser.'); }, 20000);
      t.src = url; t.load();
    }
    function commitLoad(file, url, info, opts){
      unloadVideo({keepUi:true});
      S.file = file; S.url = url; S.dur = info.dur; S.w = info.w; S.h = info.h; S.end = S.dur;
      setDefaultsUi();
      var v = el.video;
      v.muted = !el.vol.checked;
      v.onloadedmetadata = function(){
        v.onloadedmetadata = null;
        if(!isFinite(v.duration)){ v.currentTime = 1e101; v.ontimeupdate = function(){ v.ontimeupdate = null; v.currentTime = 0; }; }
      };
      v.src = url; v.load();
      el.empty.hidden = true; el.drop.hidden = true; el.main.hidden = false;
      el.fname.textContent = file.name; el.fname.title = file.name; el.fmeta.textContent = fmtBytes(file.size) + ' · ' + S.w + '×' + S.h;
      el.waveOn.checked = !!lsGet('vt-wave', false);
      markRatios(); layoutView();
      resetHist(); setMode('preset'); refreshControls(); update(); lastFI = ''; drawFrameInfo();
      setMsg(opts.restored ? 'Restored your previously loaded video from this device.' : '', opts.restored ? 'ok' : '');
      attachBU();
      var seq = loadSeq;
      probe(file, url, function(info2){
        if(S.file !== file) return;
        if(info2.fps){ S.fps = info2.fps; S.fpsKnown = true; }
        if(info2.hasAudio === false){ S.hasAudio = false; setSel(el.audio, 'mute'); }
        else setSel(el.audio, 'keep');
        if(hist.i === 0) resetHist();
        refreshControls(); update(); drawOverlays();
        if(el.waveOn.checked && (W.state === 'idle' || (!S.hasAudio && W.state !== 'none'))) genWave();
        if(opts.project) applyProject(opts.project);
      });
      thumbCount = 0; makeThumbs(url, ++thumbJob, 12, false);
      cancelAnimationFrame(raf); tick();
      if(opts.persisted) setStatus('saved', 'Saved for recovery on this device'); else persistSource(file);
      setTimeout(layoutView, 50);
    }
    function applyProject(p){
      try{
        if(!p || !p.snap) return;
        applySnap(p.snap);
        pushHist('restore');
      }catch(e){}
    }
    el.file.addEventListener('change', function(e){ var f = e.target.files[0]; e.target.value = ''; if(f) loadFile(f); });
    el.pick.addEventListener('change', function(e){ var f = e.target.files[0]; e.target.value = ''; if(f) loadFile(f); });
    el.replace.addEventListener('click', function(){ if(enc){ setMsg('Cancel the active export before choosing another video.', 'err'); return; } el.pick.click(); });
    el.delete.addEventListener('click', function(){
      if(enc){ setMsg('Cancel the active export before deleting the video.', 'err'); return; }
      if(!S.file) return;
      if(!window.confirm('Delete this video from the editor and remove its recovery copy from this device? Your original file on disk is not touched.')) return;
      unloadVideo({deleteStored:true}).then(function(okDel){ setMsg(okDel ? 'Video deleted. The recovery copy was removed from this device.' : 'Video removed from the editor, but the stored copy could not be deleted. Clear this site\'s data in your browser settings.', okDel ? 'ok' : 'err'); });
    });
    /* Frame rate and audio track detection by playing a muted copy for a moment. */
    function probe(file, url, done){
      var p = document.createElement('video'), out = {}, times = [], pfs = [], finished = false;
      p.muted = true; p.playsInline = true; p.preload = 'auto'; p.src = url;
      function finish(){
        if(finished) return; finished = true;
        try{ p.pause(); }catch(e){}
        if(times.length > 6){
          // Use only consecutive callbacks that are exactly one presented frame apart, so missed callbacks cannot skew the rate.
          var cnt = 0, sum = 0, all = [];
          for(var i = 1; i < times.length; i++){
            var dt = times[i] - times[i - 1]; if(dt <= 0.001) continue;
            all.push(dt);
            if(pfs[i] != null && pfs[i - 1] != null && pfs[i] - pfs[i - 1] === 1){ cnt++; sum += dt; }
          }
          if(cnt < 6 && all.length){ all.sort(function(x, y){ return x - y; }); var med = all[Math.floor(all.length / 2)]; cnt = 0; sum = 0; all.forEach(function(d){ if(d < med * 1.6){ cnt++; sum += d; } }); }
          var f = sum > 0 ? cnt / sum : 0, known = [10, 12, 15, 20, 23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 120];
          var best = 0, bd = 1; known.forEach(function(k){ var d = Math.abs(f - k) / k; if(d < bd){ bd = d; best = k; } }); if(bd < 0.004) f = best;      // nearest standard rate (29.97 and 30 are only 0.1% apart)
          if(f >= 5 && f <= 240) out.fps = Math.round(f * 1000) / 1000;
        }
        if(p.mozHasAudio !== undefined) out.hasAudio = p.mozHasAudio;
        else if(p.audioTracks && p.audioTracks.length !== undefined) out.hasAudio = p.audioTracks.length > 0;
        else if(p.webkitAudioDecodedByteCount !== undefined && p.currentTime > 0.3) out.hasAudio = p.webkitAudioDecodedByteCount > 0;
        p.removeAttribute('src'); p.load();
        done(out);
      }
      if(!p.requestVideoFrameCallback){ done(out); return; }
      function cb(now, md){ times.push(md.mediaTime); pfs.push(md.presentedFrames); if(times.length >= 40 || p.currentTime > 1.5) finish(); else p.requestVideoFrameCallback(cb); }
      var go = p.play();
      if(go && go.then) go.then(function(){ p.requestVideoFrameCallback(cb); }).catch(function(){ finish(); });
      setTimeout(finish, 3000);
    }

    /* ---------- exporting ---------- */
    function patchWebmDuration(blob, seconds){
      // MediaRecorder writes WebM without a Duration field, so many players cannot show length or seek.
      return blob.slice(0, 8192).arrayBuffer().then(function(ab){
        var b = new Uint8Array(ab);
        function vint(pos, keepMarker){
          var first = b[pos], len = 1, mask = 0x80;
          while(len <= 8 && !(first & mask)){ len++; mask >>= 1; }
          if(len > 8) return null;
          var val = keepMarker ? first : (first & (mask - 1)), allOnes = (first & (mask - 1)) === mask - 1;
          for(var i = 1; i < len; i++){ val = val * 256 + b[pos + i]; if(b[pos + i] !== 0xFF) allOnes = false; }
          return {val:val, len:len, unknown:allOnes};
        }
        var pos = 0, id = vint(pos, true);
        if(!id || id.val !== 0x1A45DFA3) return blob;
        var sz = vint(pos + id.len); pos += id.len + sz.len + sz.val;                 // skip EBML header
        id = vint(pos, true);
        if(!id || id.val !== 0x18538067) return blob;                                  // Segment
        sz = vint(pos + id.len);
        if(!sz.unknown) return blob;                                                   // known size: leave untouched
        pos += id.len + sz.len;
        for(var guard = 0; guard < 40 && pos < b.length - 12; guard++){
          id = vint(pos, true); if(!id) return blob;
          sz = vint(pos + id.len); if(!sz || sz.unknown) return blob;
          if(id.val === 0x1549A966){                                                   // Info
            var bodyStart = pos + id.len + sz.len, bodyEnd = bodyStart + sz.val, scale = 1000000, q = bodyStart;
            if(bodyEnd > b.length) return blob;
            while(q < bodyEnd){
              var cid = vint(q, true), csz = vint(q + cid.len);
              if(cid.val === 0x4489) return blob;                                      // already has Duration
              if(cid.val === 0x2AD7B1){ scale = 0; for(var k = 0; k < csz.val; k++) scale = scale * 256 + b[q + cid.len + csz.len + k]; }
              q += cid.len + csz.len + csz.val;
            }
            var dur = new Uint8Array(11); dur[0] = 0x44; dur[1] = 0x89; dur[2] = 0x88;
            new DataView(dur.buffer).setFloat64(3, seconds * 1e9 / scale, false);
            var newSize = sz.val + 11, sizeBytes = new Uint8Array(8);                  // always write an 8-byte size
            sizeBytes[0] = 0x01; for(var j = 7; j >= 1; j--){ sizeBytes[j] = newSize % 256; newSize = Math.floor(newSize / 256); }
            return new Blob([b.slice(0, pos + id.len), sizeBytes, b.slice(bodyStart, bodyEnd), dur, blob.slice(bodyEnd)], {type:blob.type});
          }
          pos += id.len + sz.len + sz.val;
        }
        return blob;
      }).catch(function(){ return blob; });
    }
    /* The level in the H.264 codec string tells hardware encoders how big a frame to expect, so match it to the output size. */
    function mimeFor(fmt, w, h){
      if(fmt.id !== 'mp4-h264') return fmt.mime;
      var px = w * h, lv = px <= 921600 ? '1f' : px <= 2097152 ? '28' : px <= 9437184 ? '33' : '34', cands = ['avc1.6400' + lv, 'avc1.4d00' + lv, 'avc1.42E0' + lv];
      for(var i = 0; i < cands.length; i++){ var m = 'video/mp4;codecs=' + cands[i] + ',mp4a.40.2'; try{ if(MediaRecorder.isTypeSupported(m)) return m; }catch(e){} }
      return fmt.mime;
    }
    function lumaOf(v){
      var c = document.createElement('canvas'); c.width = c.height = 24;
      var g = c.getContext('2d', {willReadFrequently:true}); g.drawImage(v, 0, 0, 24, 24);
      var d = g.getImageData(0, 0, 24, 24).data, t = 0;
      for(var i = 0; i < d.length; i += 4) t += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      return t / (d.length / 4);
    }
    function frameLuma(url, time){
      return new Promise(function(res){
        var v = document.createElement('video'), done = false, tm = 0;
        function fin(x){ if(done) return; done = true; clearTimeout(tm); v.onseeked = v.onloadeddata = v.onerror = null; v.removeAttribute('src'); try{ v.load(); }catch(e){} res(x); }
        v.muted = true; v.preload = 'auto'; v.playsInline = true;
        tm = setTimeout(function(){ fin(null); }, 8000);
        v.onerror = function(){ fin(null); };
        v.onloadeddata = function(){ var d = v.duration; v.currentTime = isFinite(d) ? Math.min(time, Math.max(0, d - 0.1)) : time; };
        v.onseeked = function(){ try{ fin(lumaOf(v)); }catch(e){ fin(null); } };
        v.src = url;
      });
    }
    /* true = looks fine, false = the export is black although the source frame is not, null = could not tell */
    function verifyOutput(blob, ref){
      var u = URL.createObjectURL(blob), mid = ref.clip * 0.5;
      return Promise.all([frameLuma(u, mid), frameLuma(S.url, ref.start + mid)]).then(function(r){
        URL.revokeObjectURL(u);
        if(window.__vtForceBlack){ window.__vtForceBlack = false; r[0] = 0; }      // test hook
        if(r[0] == null || r[1] == null) return null;
        return !(r[0] < 2.5 && r[1] > 10);
      });
    }
    var KEEP_MSG = 'Keep this tab open and in front while encoding. If you switch tabs or minimise the window, the export pauses automatically and continues when you come back.';
    function encUiStart(job){
      enc = job;
      pausePreview(); el.result.hidden = true; releaseCompare();
      el.go.disabled = true; el.cancel.hidden = false; el.progress.hidden = false;
      el.pfill.style.width = '0%'; el.ptext.textContent = 'Preparing…';
      if(job && job.rt === false) setMsg(''); else setMsg(KEEP_MSG, 'err');
      refreshControls();
    }
    function encUiEnd(){ enc = null; el.cancel.hidden = true; refreshControls(); update(); }
    function progressUi(frac, t0, bytes){
      var es = (Date.now() - t0) / 1000;
      el.pfill.style.width = (frac * 100).toFixed(1) + '%';
      var left = frac > 0.02 ? es * (1 - frac) / frac : NaN;
      el.ptext.textContent = Math.round(frac * 100) + '% · ' + fmtTime(es, true) + ' elapsed' + (isFinite(left) ? ' · ~' + fmtTime(left, true) + ' left' : '') +
        (bytes != null ? ' · ' + fmtBytes(bytes) + ' so far' + (frac > 0.1 ? ' (projected ' + fmtBytes(bytes / frac) + ')' : '') : '');
    }
    function startEncode(fb){
      fb = fb || 0;                    // 1 = safer retry after a black result: WebM, sizes in multiples of 16
      if(enc || !S.file) return;
      if(S.kind === 'audio'){ var af = curAFormat(); if(!af){ setMsg('No audio export format is supported here.', 'err'); return; } return af.wav ? exportWav(af) : exportAudioRT(af); }
      var c = calc(), fmt = curFormat();
      if(!fmt){ setMsg('No supported output format.', 'err'); return; }
      if(fb){
        fmt = FORMATS.filter(function(f){ return f.ext === 'webm'; })[0] || fmt;
        c.w = Math.max(16, Math.round(c.w / 16) * 16); c.h = Math.max(16, Math.round(c.h / 16) * 16);
      }
      var mime = mimeFor(fmt, c.w, c.h);
      var g = c.g, rot = S.rot, plain = !S.crop && !rot;
      var v = document.createElement('video');
      v.playsInline = true; v.preload = 'auto'; v.src = S.url;
      var canvas = document.createElement('canvas'); canvas.width = c.w; canvas.height = c.h;
      var ctx = canvas.getContext('2d', {alpha:false});
      var actx = null, rec = null, chunks = [], bytes = 0, stopped = false, aborted = false, timer = 0, lastT = -1, lastMove = Date.now();
      var t0 = 0, lastDraw = -1, gap = +el.fps.value ? (1 / c.fps) * 0.92 : 0, seekedOnce = false;   // throttle only when a cap was chosen; 'Source' never drops frames
      var spec = {start:S.start, end:S.end, snapKey:normJs(snap()), desc:c.w + '×' + c.h + ' · ' + Math.round(c.fps) + ' fps · ' + fmt.ext.toUpperCase()};
      function drawFrame(){
        if(plain){ ctx.drawImage(v, 0, 0, c.w, c.h); return; }
        ctx.save();
        ctx.translate(c.w / 2, c.h / 2); ctx.rotate(rot * Math.PI / 180);
        var dw = rot % 180 ? c.h : c.w, dh = rot % 180 ? c.w : c.h;
        ctx.drawImage(v, g.sx, g.sy, g.sw, g.sh, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
      function cleanup(){
        clearInterval(timer);
        try{ v.pause(); }catch(e){}
        if(actx){ try{ actx.close(); }catch(e){} }
        v.removeAttribute('src'); try{ v.load(); }catch(e){}
        document.removeEventListener('visibilitychange', onVis);
        encUiEnd();
      }
      var pausedByVis = false;
      function onVis(){
        if(stopped || !t0) return;
        if(document.hidden){
          if(pausedByVis) return; pausedByVis = true;
          try{ v.pause(); }catch(e){}
          try{ if(rec && rec.state === 'recording') rec.pause(); }catch(e){}
          el.ptext.textContent = 'Paused: return to this tab to continue';
          setMsg('Encoding is paused because you left this tab. Come back to continue where it stopped.', 'err');
        } else if(pausedByVis){
          pausedByVis = false; lastMove = Date.now();
          try{ if(rec && rec.state === 'paused') rec.resume(); }catch(e){}
          var pr = v.play(); if(pr && pr.catch) pr.catch(function(){ failEnc('The browser blocked playback after you returned. Click Trim & compress again.'); });
          setMsg(KEEP_MSG, 'err');
        }
      }
      document.addEventListener('visibilitychange', onVis);
      encUiStart({abort:function(silent){
        if(stopped) return; aborted = true; stopped = true;
        try{ if(rec && rec.state !== 'inactive') rec.stop(); }catch(e){}
        cleanup(); el.progress.hidden = true;
        if(!silent) setMsg('Export cancelled.');
      }});
      function failEnc(msg){
        if(stopped) return; stopped = true; aborted = true;
        try{ if(rec && rec.state !== 'inactive') rec.stop(); }catch(e){}
        cleanup(); el.progress.hidden = true; setMsg(msg, 'err');
      }
      v.onerror = function(){ failEnc('The browser could not decode this video for encoding.'); };
      v.onloadedmetadata = function(){
        v.currentTime = Math.min(S.dur, S.start + 0.001);
        setTimeout(function(){ if(!seekedOnce && !stopped){ seekedOnce = true; begin(); } }, 800);   // some browsers skip 'seeked' when already at the start
      };
      v.onseeked = function(){ if(seekedOnce || stopped) return; seekedOnce = true; begin(); };
      function begin(){
        try{
          drawFrame();
          var stream = gap ? canvas.captureStream(c.fps) : canvas.captureStream();
          if(!c.mute){
            var AC = window.AudioContext || window.webkitAudioContext;
            actx = new AC();
            var src = actx.createMediaElementSource(v), dest = actx.createMediaStreamDestination();
            src.connect(dest);                                   // not connected to speakers: silent while encoding
            dest.stream.getAudioTracks().forEach(function(t){ stream.addTrack(t); });
            if(actx.state === 'suspended') actx.resume();
          }
          var opts = {mimeType:mime, videoBitsPerSecond:c.vbr * 1000};
          if(!c.mute) opts.audioBitsPerSecond = c.abr * 1000;
          rec = new MediaRecorder(stream, opts);
        }catch(err){ failEnc('Could not start the encoder: ' + (err && err.message || err)); return; }
        rec.ondataavailable = function(e){ if(e.data && e.data.size){ chunks.push(e.data); bytes += e.data.size; } };
        rec.onerror = function(e){ failEnc('Encoder error: ' + ((e.error && e.error.message) || 'unknown')); };
        rec.onstop = function(){
          if(aborted) return;
          if(!bytes){ failEnc('The encoder produced no data. Try another format or a shorter range.'); return; }
          var raw = new Blob(chunks, {type:mime.split(';')[0]});
          var p = fmt.ext === 'webm' ? patchWebmDuration(raw, c.clip) : Promise.resolve(raw);
          el.ptext.textContent = 'Checking the result…';
          p.then(function(blob){
            return verifyOutput(blob, {start:S.start, clip:c.clip}).then(function(good){
              cleanup(); el.progress.hidden = true;
              if(good === false && !fb){ setMsg('The first export came out black in this browser, so it is being re-encoded with safer settings (WebM, adjusted size)…', 'err'); setTimeout(function(){ startEncode(1); }, 60); return; }
              showResult(blob, {ext:fmt.ext, kind:'video', c:c, spec:spec});
              if(good === false) setMsg('This export still looks black. Try another format, or use Reset crop & rotation and export again.', 'err');
            });
          });
        };
        t0 = Date.now();
        rec.start(400);
        var playing = v.play();
        if(playing && playing.catch) playing.catch(function(){ failEnc('The browser blocked playback. Click Trim & compress again.'); });
        if(v.requestVideoFrameCallback) v.requestVideoFrameCallback(onFrame);
        else (function loop(){ if(stopped) return; onFrame(0, {mediaTime:v.currentTime}); requestAnimationFrame(loop); })();
        timer = setInterval(function(){
          if(stopped || pausedByVis) return;
          var t = v.currentTime;
          if(t >= S.end - 0.005 || v.ended){ return finishEnc(); }
          if(t !== lastT){ lastT = t; lastMove = Date.now(); }
          else if(Date.now() - lastMove > 10000){ return failEnc('Playback stalled. Keep this tab in the foreground and try again.'); }
          progressUi(clamp((t - S.start) / Math.max(0.001, S.end - S.start), 0, 1), t0, bytes);
        }, 200);
      }
      function onFrame(now, md){
        if(stopped) return;
        var mt = md ? md.mediaTime : v.currentTime;
        if(mt >= S.end - 0.0005){ return finishEnc(); }      // the frame at the end time is not part of the clip
        if(lastDraw < 0 || !gap || mt - lastDraw >= gap){ drawFrame(); lastDraw = mt; }
        if(v.requestVideoFrameCallback) v.requestVideoFrameCallback(onFrame);
      }
      function finishEnc(){
        if(stopped) return; stopped = true;
        clearInterval(timer);
        try{ v.pause(); }catch(e){}
        el.pfill.style.width = '100%'; el.ptext.textContent = 'Finalising…';
        setTimeout(function(){ try{ rec.stop(); }catch(e){ failEnc('Encoder stopped unexpectedly.'); } }, Math.max(60, 1500 / c.fps));
      }
    }
    /* Audio-only, real time: the same hidden <video> routed into a MediaRecorder (no canvas). */
    function exportAudioRT(af){
      var c = calcAudio(), v = document.createElement('video'), actx = null, rec = null, chunks = [], bytes = 0, stopped = false, aborted = false, timer = 0, t0 = 0, seekedOnce = false;
      v.playsInline = true; v.preload = 'auto'; v.src = S.url;
      var spec = {start:S.start, end:S.end, snapKey:normJs(snap()), desc:af.label + ' · ' + c.abr + ' kbps'};
      var pausedByVis = false;
      function onVisA(){
        if(stopped || !t0) return;
        if(document.hidden){
          if(pausedByVis) return; pausedByVis = true;
          try{ v.pause(); }catch(e){} try{ if(rec && rec.state === 'recording') rec.pause(); }catch(e){}
          el.ptext.textContent = 'Paused: return to this tab to continue';
          setMsg('Extraction is paused because you left this tab. Come back to continue where it stopped.', 'err');
        } else if(pausedByVis){
          pausedByVis = false;
          try{ if(rec && rec.state === 'paused') rec.resume(); }catch(e){}
          var pr = v.play(); if(pr && pr.catch) pr.catch(function(){ failEnc('The browser blocked playback after you returned. Click Extract audio again.'); });
          setMsg(KEEP_MSG, 'err');
        }
      }
      document.addEventListener('visibilitychange', onVisA);
      function cleanup(){ clearInterval(timer); document.removeEventListener('visibilitychange', onVisA); try{ v.pause(); }catch(e){} if(actx){ try{ actx.close(); }catch(e){} } v.removeAttribute('src'); try{ v.load(); }catch(e){} encUiEnd(); }
      encUiStart({abort:function(silent){ if(stopped) return; aborted = stopped = true; try{ if(rec && rec.state !== 'inactive') rec.stop(); }catch(e){} cleanup(); el.progress.hidden = true; if(!silent) setMsg('Export cancelled.'); }});
      function failEnc(msg){ if(stopped) return; aborted = stopped = true; try{ if(rec && rec.state !== 'inactive') rec.stop(); }catch(e){} cleanup(); el.progress.hidden = true; setMsg(msg, 'err'); }
      v.onerror = function(){ failEnc('The browser could not decode this video for audio extraction.'); };
      v.onloadedmetadata = function(){ v.currentTime = Math.min(S.dur, S.start + 0.001); setTimeout(function(){ if(!seekedOnce && !stopped){ seekedOnce = true; begin(); } }, 800); };
      v.onseeked = function(){ if(seekedOnce || stopped) return; seekedOnce = true; begin(); };
      function begin(){
        try{
          var AC = window.AudioContext || window.webkitAudioContext; actx = new AC();
          var src = actx.createMediaElementSource(v), dest = actx.createMediaStreamDestination();
          src.connect(dest);
          if(!dest.stream.getAudioTracks().length) throw new Error('no audio track');
          if(actx.state === 'suspended') actx.resume();
          rec = new MediaRecorder(dest.stream, {mimeType:af.mime, audioBitsPerSecond:c.abr * 1000});
        }catch(err){ failEnc('Could not start audio extraction: ' + (err && err.message || err)); return; }
        rec.ondataavailable = function(e){ if(e.data && e.data.size){ chunks.push(e.data); bytes += e.data.size; } };
        rec.onerror = function(e){ failEnc('Encoder error: ' + ((e.error && e.error.message) || 'unknown')); };
        rec.onstop = function(){
          if(aborted) return;
          if(!bytes){ failEnc('No audio was captured. This video may have no audio track.'); return; }
          var raw = new Blob(chunks, {type:af.mime.split(';')[0]});
          var p = af.ext === 'webm' ? patchWebmDuration(raw, c.clip) : Promise.resolve(raw);
          p.then(function(blob){ cleanup(); el.progress.hidden = true; showResult(blob, {ext:af.ext, kind:'audio', c:c, spec:spec}); });
        };
        t0 = Date.now(); rec.start(400);
        var pl = v.play(); if(pl && pl.catch) pl.catch(function(){ failEnc('The browser blocked playback. Click Extract audio again.'); });
        timer = setInterval(function(){
          if(stopped || pausedByVis) return;
          var t = v.currentTime;
          if(t >= S.end - 0.005 || v.ended){
            stopped = true; clearInterval(timer); try{ v.pause(); }catch(e){}
            el.pfill.style.width = '100%'; el.ptext.textContent = 'Finalising…';
            setTimeout(function(){ try{ rec.stop(); }catch(e){ failEnc('Encoder stopped unexpectedly.'); } }, 150); return;
          }
          progressUi(clamp((t - S.start) / Math.max(0.001, S.end - S.start), 0, 1), t0, bytes);
        }, 100);
      }
    }
    /* Audio-only WAV: decode the file, cut the range, write 16-bit PCM. Not real time. */
    function exportWav(af){
      var c = calcAudio(), f = S.file, aborted = false, t0 = Date.now(), start = S.start, end = S.end;
      var spec = {start:start, end:end, snapKey:normJs(snap()), desc:'WAV · 44.1 kHz · 16-bit'};
      encUiStart({rt:false, abort:function(silent){ aborted = true; encUiEnd(); el.progress.hidden = true; if(!silent) setMsg('Export cancelled.'); }});
      function fail(m){ if(aborted) return; aborted = true; encUiEnd(); el.progress.hidden = true; setMsg(m, 'err'); }
      if(f.size > WAVE_LIMIT){ fail('This file is too large to decode in browser memory for WAV. Choose Opus or AAC instead (they stream in real time).'); return; }
      el.ptext.textContent = 'Reading and decoding audio…';
      f.arrayBuffer().then(function(ab){ if(aborted) return null; return decodeAudio(ab, 44100); }).then(function(buf){
        if(aborted || !buf) return;
        var sr = buf.sampleRate, ch = Math.min(2, buf.numberOfChannels), a = Math.max(0, Math.round(start * sr)), b = Math.min(buf.length, Math.round(end * sr)), n = b - a;
        if(n <= 0){ fail('The selected range contains no audio.'); return; }
        var out = new ArrayBuffer(44 + n * ch * 2), dv = new DataView(out), i = 0, data = [];
        function ws(o, s){ for(var k = 0; k < s.length; k++) dv.setUint8(o + k, s.charCodeAt(k)); }
        ws(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
        dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); ws(36, 'data'); dv.setUint32(40, n * ch * 2, true);
        for(var k = 0; k < ch; k++) data.push(buf.getChannelData(k));
        (function step(){
          if(aborted) return;
          var lim = Math.min(n, i + 250000);
          for(; i < lim; i++) for(var k = 0; k < ch; k++){ var s = Math.max(-1, Math.min(1, data[k][a + i])); dv.setInt16(44 + (i * ch + k) * 2, s < 0 ? s * 0x8000 : s * 0x7FFF, true); }
          progressUi(i / n, t0, null);
          if(i < n){ setTimeout(step, 0); return; }
          spec.desc = 'WAV · ' + Math.round(sr / 100) / 10 + ' kHz · ' + (ch === 1 ? 'mono' : 'stereo') + ' · 16-bit';
          var blob = new Blob([out], {type:'audio/wav'}); el.progress.hidden = true; encUiEnd();
          showResult(blob, {ext:'wav', kind:'audio', c:c, spec:spec});
        })();
      }).catch(function(e){ fail('This browser could not decode the audio of this video (it may have no audio track or use an unsupported codec).'); });
    }
    /* Confirmation before a real-time export, with a "don't show again" option. */
    var SKIP_KEY = 'vt-skip-encode-warn';
    function askStart(go){
      if(lsGet(SKIP_KEY, false) === true){ go(); return; }
      var audio = S.kind === 'audio', wav = audio && curAFormat() && curAFormat().wav;
      if(wav){ go(); return; }                       // WAV is not real time, nothing to warn about
      var prev = document.activeElement, m = document.createElement('div');
      m.className = 'vt-modal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'vt-confirm-title');
      var clip = Math.max(0, S.end - S.start);
      m.innerHTML = '<div class="vt-modal-card" tabindex="-1" style="max-width:460px">' +
        '<div class="vt-modal-head"><h3 id="vt-confirm-title">' + (audio ? 'Extract audio' : 'Trim &amp; compress') + ' this video?</h3></div>' +
        '<div class="vt-modal-body"><p>This exports <b>' + fmtTime(clip, true) + '</b> in real time, so it takes about as long as the clip itself.</p>' +
        '<p style="margin-top:8px"><b>Do not leave this tab.</b> If you switch tabs or minimise the window the export pauses until you come back. Nothing is uploaded.</p>' +
        '<label style="display:flex;gap:8px;align-items:center;margin-top:14px;font-size:12px;cursor:pointer"><input type="checkbox" id="vt-confirm-skip"> Don\'t show this again</label>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button type="button" class="game-btn secondary" id="vt-confirm-no">Cancel</button><button type="button" class="game-btn" id="vt-confirm-yes">Start</button></div></div></div>';
      document.body.appendChild(m);
      var yes = m.querySelector('#vt-confirm-yes'), no = m.querySelector('#vt-confirm-no'), skip = m.querySelector('#vt-confirm-skip');
      function close(){ document.removeEventListener('keydown', key, true); m.remove(); if(prev && prev.focus) prev.focus(); }
      function key(e){
        if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(); }
        else if(e.key === 'Tab'){ var f = [skip, no, yes]; var i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
      }
      document.addEventListener('keydown', key, true);
      no.addEventListener('click', close);
      m.addEventListener('mousedown', function(e){ if(e.target === m) close(); });
      yes.addEventListener('click', function(){ if(skip.checked) lsSet(SKIP_KEY, true); close(); go(); });
      yes.focus();
    }
    el.go.addEventListener('click', function(){ askStart(function(){ startEncode(0); }); });
    el.cancel.addEventListener('click', function(){ if(enc) enc.abort(); });
    qsa2(body, 'input, select').forEach(function(x){ x.addEventListener('keydown', function(e){ if(e.key === 'Enter' && x.id === 'vt-filename'){ e.preventDefault(); } }); });

    /* ---------- result + original/exported comparison ---------- */
    var cmp = {v:'out', start:0, outDur:0, raf:0};
    function cmpActive(){ return cmp.v === 'orig' ? el.cOrig : el.rVideo; }
    function cmpPauseAll(){ try{ el.cOrig.pause(); el.rVideo.pause(); }catch(e){} setPlayBtn(el.cPlay, false); }
    function cmpT(){ var a = cmpActive(); return clamp(cmp.v === 'orig' ? a.currentTime - cmp.start : a.currentTime, 0, cmp.outDur); }
    function cmpSeek(ct){
      ct = clamp(ct, 0, cmp.outDur);
      var a = cmpActive(); a.currentTime = cmp.v === 'orig' ? cmp.start + ct : ct;
      cmpDraw(ct);
    }
    function cmpDraw(ct){
      if(ct == null) ct = cmpT();
      el.cSeek.value = cmp.outDur ? Math.round(ct / cmp.outDur * 1000) : 0;
      el.cTime.textContent = fmtTime(ct) + ' / ' + fmtTime(cmp.outDur, true);
    }
    function cmpBadge(){
      var r = lastResult;
      el.cBadge.textContent = cmp.v === 'orig' ? 'ORIGINAL · ' + S.w + '×' + S.h + ' · ' + fmtBytes(S.file.size) + ' · uncropped source'
        : 'EXPORTED · ' + r.c.w + '×' + r.c.h + ' · ' + fmtBytes(r.blob.size);
      el.cBadge.className = 'vt-badge ' + cmp.v;
      qsa2(el.cmpBar, 'button').forEach(function(b){ var on = b.getAttribute('data-v') === cmp.v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    }
    function setCmpView(v){
      if(!lastResult) return;
      var was = !cmpActive().paused, ct = cmpT();
      cmpPauseAll(); cmp.v = v;
      el.cOrig.hidden = v !== 'orig'; el.rVideo.hidden = v === 'orig';
      el.cOrig.muted = v !== 'orig'; el.rVideo.muted = v === 'orig';
      cmpSeek(ct); cmpBadge();
      if(was) cmpPlay();
    }
    function cmpPlay(){
      var a = cmpActive();
      if(cmpT() >= cmp.outDur - 0.03) cmpSeek(0);
      var p = a.play(); if(p && p.catch) p.catch(function(){});
      setPlayBtn(el.cPlay, true); cancelAnimationFrame(cmp.raf);
      (function loop(){
        var t = cmpT(); cmpDraw(t);
        if(t >= cmp.outDur - 0.01 || a.ended){ a.pause(); setPlayBtn(el.cPlay, false); return; }
        if(a.paused) return;
        cmp.raf = requestAnimationFrame(loop);
      })();
    }
    el.cPlay.addEventListener('click', function(){ if(!lastResult) return; if(cmpActive().paused) cmpPlay(); else { cmpPauseAll(); } });
    el.cSeek.addEventListener('input', function(){ cmpSeek(+el.cSeek.value / 1000 * cmp.outDur); });
    qsa2(el.cmpBar, 'button').forEach(function(b){ b.addEventListener('click', function(){ setCmpView(b.getAttribute('data-v')); }); });
    [el.cOrig, el.rVideo].forEach(function(v){ v.addEventListener('click', function(){ el.cPlay.click(); }); v.addEventListener('ended', function(){ setPlayBtn(el.cPlay, false); }); });
    el.rVideo.addEventListener('loadedmetadata', function(){
      var v = el.rVideo;
      if(v.duration === Infinity){ v.currentTime = 1e101; v.ontimeupdate = function(){ v.ontimeupdate = null; v.currentTime = 0; }; }
    });

    function showResult(blob, info){
      if(resultUrl) URL.revokeObjectURL(resultUrl);
      resultUrl = URL.createObjectURL(blob);
      var c = info.c, audio = info.kind === 'audio';
      var base = safeBase(el.filename.value, origBase()), name = base + '.' + info.ext;
      lastResult = {blob:blob, ext:info.ext, kind:info.kind, c:c, name:name, key:info.spec.snapKey, desc:info.spec.desc, start:info.spec.start, end:info.spec.end, mime:blob.type};
      var orig = S.file.size, d = orig - blob.size, p = Math.round(d / orig * 100);
      el.rSum.textContent = 'Actual size ' + fmtBytes(blob.size) + ' (' + (d >= 0 ? p + '% smaller than' : (-p) + '% larger than') + ' the original ' + fmtBytes(orig) + ') · estimate was ≈ ' + fmtBytes(c.bytes) +
        (audio ? '' : ' · ' + c.w + '×' + c.h) + ' · ' + fmtTime(c.clip, true);
      el.dl.href = resultUrl; el.dl.setAttribute('download', name);
      el.dl.textContent = 'Download ' + fmtBytes(blob.size) + ' (' + info.ext.toUpperCase() + ')';
      el.compare.hidden = audio; el.rAudio.hidden = !audio; el.reedit.hidden = audio;
      if(audio){ el.rAudio.src = resultUrl; }
      else { cmp.v = 'out'; cmp.start = info.spec.start; cmp.outDur = c.clip; el.cOrig.src = S.url; el.rVideo.src = resultUrl; el.cOrig.hidden = true; el.rVideo.hidden = false; el.cOrig.muted = true; el.rVideo.muted = false; cmpBadge(); cmpDraw(0); setPlayBtn(el.cPlay, false); }
      el.result.hidden = false;
      var good = d >= 0;
      setMsg(good ? 'Finished. File is ' + fmtBytes(blob.size) + '.' : 'Finished, but the file is larger than the original. Lower the quality and run again.', good ? 'ok' : 'err');
      update();
      el.result.scrollIntoView({block:'nearest', behavior:'smooth'});
      histAdd(lastResult, blob);
    }
    el.reedit.addEventListener('click', function(){
      if(!lastResult || enc) return;
      if(!window.confirm('Use the exported result as the new source? This replaces the loaded original (your original file on disk is not changed).')) return;
      var f = new File([lastResult.blob], lastResult.name, {type:lastResult.blob.type});
      loadFile(f);
      el.main.scrollIntoView({block:'start', behavior:'smooth'});
    });

    /* ---------- export history (metadata always; files only while they fit in storage) ---------- */
    var HX = {recs:[], mem:{}};
    function histBlob(rec){ if(HX.mem[rec.id]) return Promise.resolve(HX.mem[rec.id]); return dbGet('blobs', rec.id).catch(function(){ return null; }); }
    function histLoad(){ return dbAll('exports').then(function(rs){ HX.recs = (rs || []).sort(function(a, b){ return b.date - a.date; }); renderHist(); }).catch(function(){ renderHist(); }); }
    async function histEnforce(){
      var total = 0;
      for(var i = 0; i < HX.recs.length; i++){
        var r = HX.recs[i];
        if(i >= MAX_RECORDS){ await dbDel('exports', r.id).catch(function(){}); await dbDel('blobs', r.id).catch(function(){}); delete HX.mem[r.id]; continue; }
        if(r.hasBlob){
          total += r.size;
          if(total > EXPORT_CAP){ r.hasBlob = false; delete HX.mem[r.id]; await dbDel('blobs', r.id).catch(function(){}); await dbPut('exports', recMeta(r), r.id).catch(function(){}); }
        }
      }
      HX.recs = HX.recs.slice(0, MAX_RECORDS);
    }
    function recMeta(r){ var o = {}; Object.keys(r).forEach(function(k){ o[k] = r[k]; }); return o; }
    async function histAdd(res, blob){
      var rec = {id:Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name:res.name, ext:res.ext, kind:res.kind, mime:res.mime,
        w:res.c.w, h:res.c.h, dur:res.c.clip, size:blob.size, date:Date.now(), src:S.file ? S.file.name : '', desc:res.desc, hasBlob:false};
      HX.recs.unshift(rec);
      if(blob.size <= EXPORT_CAP){
        try{ await dbPut('blobs', blob, rec.id); rec.hasBlob = true; }
        catch(e){ HX.mem[rec.id] = blob; rec.hasBlob = true; rec.memOnly = true; }     // storage refused: keep for this session only
      }
      try{ await histEnforce(); }catch(e){}
      await dbPut('exports', recMeta(rec), rec.id).catch(function(){});
      renderHist();
    }
    function renderHist(){
      var n = HX.recs.length, list = el.histList;
      el.histCount.textContent = n ? '(' + n + ')' : '';
      el.histClear.hidden = !n;
      list.textContent = '';
      if(!n){ var e = document.createElement('div'); e.className = 'vt-hist-empty'; e.textContent = 'No exports yet. Finished exports are listed here.'; list.appendChild(e); }
      HX.recs.forEach(function(r){
        var row = document.createElement('div'); row.className = 'vt-hrow';
        var main = document.createElement('div'); main.className = 'vt-hmain';
        var nm = document.createElement('b'); nm.textContent = r.name; nm.title = r.name;
        var meta = document.createElement('small');
        meta.textContent = [r.kind === 'audio' ? 'Audio' : 'Video', r.ext.toUpperCase(), r.kind === 'audio' ? '' : r.w + '×' + r.h, fmtTime(r.dur, true), fmtBytes(r.size), new Date(r.date).toLocaleString()].filter(Boolean).join(' · ');
        main.appendChild(nm); main.appendChild(meta); row.appendChild(main);
        if(r.hasBlob){
          var b = document.createElement('button'); b.type = 'button'; b.className = 'game-btn secondary'; b.textContent = 'Download'; b.setAttribute('aria-label', 'Download ' + r.name);
          b.addEventListener('click', function(){ histBlob(r).then(function(bl){ if(bl) dlBlob(bl, r.name); else { r.hasBlob = false; renderHist(); } }); });
          row.appendChild(b);
        } else {
          var ch = document.createElement('span'); ch.className = 'vt-chip'; ch.textContent = 'File no longer stored'; ch.title = 'Only the record is kept. Older exports are removed to stay within ' + fmtBytes(EXPORT_CAP) + ' of storage.'; row.appendChild(ch);
        }
        list.appendChild(row);
      });
      var mem = HX.recs.some(function(r){ return r.memOnly; });
      el.histNote.textContent = 'Stored in this browser only. The newest exports stay downloadable (up to ' + fmtBytes(EXPORT_CAP) + ' total); older ones keep just their record.' + (mem ? ' Some files are held for this session only because browser storage refused them.' : '');
    }
    el.histClear.addEventListener('click', function(){
      if(!HX.recs.length || !window.confirm('Clear the export history and delete any stored export files from this device?')) return;
      HX = {recs:[], mem:{}};
      Promise.all([dbClear('exports'), dbClear('blobs')]).catch(function(){}).then(renderHist);
    });

    /* ---------- smooth open/close for the collapsible sections ---------- */
    function slideDetails(d){
      var sum = d.querySelector(':scope > summary'), anim = null;
      d.classList.toggle('is-open', d.open);
      d.addEventListener('toggle', function(){ d.classList.toggle('is-open', d.open); });
      sum.addEventListener('click', function(e){
        e.preventDefault();
        var motion = document.documentElement.dataset.motion !== 'off' && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) && d.animate;
        if(anim){ anim.cancel(); anim = null; }
        if(!motion){ d.open = !d.open; return; }
        var from = d.offsetHeight, opening = !d.open;
        if(opening){ d.open = true; d.classList.add('is-open'); } else d.classList.remove('is-open');
        var border = d.offsetHeight - d.clientHeight, to = opening ? d.offsetHeight : sum.offsetHeight + border;
        d.style.overflow = 'hidden';
        anim = d.animate({height:[from + 'px', to + 'px']}, {duration:260, easing:'cubic-bezier(.2,.75,.25,1)'});
        anim.onfinish = anim.oncancel = function(){ d.style.overflow = ''; if(!opening) d.open = false; anim = null; };
      });
    }
    qsa2(body, 'details.vt-sec').forEach(slideDetails);

    /* ---------- help dialog ---------- */
    var helpPrev = null;
    function helpKey(e){
      if(e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); closeHelp(); return; }
      if(e.key !== 'Tab') return;
      var f = qsa2(el.helpm, 'button, [href], input, select, [tabindex]:not([tabindex="-1"])').filter(function(x){ return !x.disabled; });
      if(!f.length){ e.preventDefault(); return; }
      var first = f[0], last = f[f.length - 1];
      if(e.shiftKey && (document.activeElement === first || document.activeElement === el.helpm.firstElementChild)){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    }
    function openHelp(){ helpPrev = document.activeElement; el.helpm.hidden = false; el.helpm.firstElementChild.focus(); document.addEventListener('keydown', helpKey, true); }
    function closeHelp(){ el.helpm.hidden = true; document.removeEventListener('keydown', helpKey, true); if(helpPrev && helpPrev.focus) helpPrev.focus(); }
    el.help.addEventListener('click', openHelp); el.helpClose.addEventListener('click', closeHelp);
    el.helpm.addEventListener('mousedown', function(e){ if(e.target === el.helpm) closeHelp(); });

    /* ---------- start ---------- */
    function onResize(){ if(!S.file) return; layoutView(); drawOverlays(); }
    window.addEventListener('resize', onResize);
    function onPageShow(e){ if(e.persisted) location.reload(); }
    window.addEventListener('pageshow', onPageShow);
    onUnmount('video-trimmer', function(){
      if(enc) enc.abort(true);
      detachBU(); document.removeEventListener('keydown', onDocKey); document.removeEventListener('keydown', helpKey, true); window.removeEventListener('resize', onResize); window.removeEventListener('pageshow', onPageShow);
      unloadVideo({keepUi:true});
    });

    renderPresets(BUILTIN[0].id);
    el.waveOn.checked = !!lsGet('vt-wave', false);
    el.snap.checked = lsGet('vt-snap', true) !== false;
    el.snap.addEventListener('change', function(){ lsSet('vt-snap', el.snap.checked); });
    setMode('preset');
    renderHist(); histLoad();
    // Bring back a video saved for recovery (refresh, or reopening the tool later).
    var restoreSeq = loadSeq;
    dbGet('kv', 'source').then(function(rec){
      if(!rec || !rec.blob || S.file || loadSeq !== restoreSeq) return;
      var f = new File([rec.blob], rec.name || 'video', {type:rec.type || rec.blob.type || '', lastModified:rec.lastModified || Date.now()});
      return dbGet('kv', 'project').catch(function(){ return null; }).then(function(p){
        if(S.file || loadSeq !== restoreSeq) return;
        loadFile(f, {persisted:true, restored:true, project:(p && p.name === rec.name && p.size === rec.size) ? p : null,
          onFail:function(){ unloadVideo({deleteStored:true}); setMsg('The saved video could not be reopened by this browser, so its recovery copy was removed.', 'err'); }});
      });
    }).catch(function(){ /* storage unavailable: the editor still works, it just cannot recover after a refresh */ });
  }, {persist:false});
}
PLAYABLES['video-trimmer'] = mountVideoTrimmer;



/* ==================================================================
   tools / ip-lookup
   ================================================================== */
function mountIpLookup(container){
  mountEmbed(container, 'TOOL / IP ADDRESS LOOKUP', function(body){
    body.innerHTML='<div class="tool-grid two"><div class="field"><label for="ipl-address">IP address (leave blank for your current public IP)</label><input id="ipl-address" placeholder="203.0.113.10" autocomplete="off"></div><div class="field" style="align-self:end"><button class="game-btn" id="ipl-run" type="button">Look up IP</button></div></div><div id="ipl-status" class="tool-msg" role="status"></div><dl id="ipl-results" class="kv"></dl><section class="ip-map-section"><div class="section-title"><span>APPROXIMATE LOCATION</span><h3>IP location map</h3></div><div id="ipl-map" class="ip-map" aria-label="Map showing approximate IP geolocation" hidden></div><div id="ipl-map-fallback" class="ip-map-fallback" hidden></div><p class="hint">The map uses OpenStreetMap tiles. IP geolocation is an estimate, not a precise device location; VPNs, mobile carriers and proxy networks can place it far from the actual user.</p></section>';
    var input=body.querySelector('#ipl-address'),run=body.querySelector('#ipl-run'),status=body.querySelector('#ipl-status'),out=body.querySelector('#ipl-results'),mapBox=body.querySelector('#ipl-map'),fallback=body.querySelector('#ipl-map-fallback');
    var map=null,marker=null;
    function loadLeaflet(){
      if(window.L)return Promise.resolve(window.L);
      if(window.__vsLeafletLoading)return window.__vsLeafletLoading;
      window.__vsLeafletLoading=new Promise(function(resolve,reject){
        if(!document.querySelector('link[data-vs-leaflet]')){var link=document.createElement('link');link.rel='stylesheet';link.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';link.setAttribute('data-vs-leaflet','');document.head.appendChild(link);}
        var script=document.createElement('script');script.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';script.onload=function(){resolve(window.L);};script.onerror=function(){reject(new Error('The map library could not be loaded.'));};document.head.appendChild(script);
      });
      return window.__vsLeafletLoading;
    }
    function showMap(data){
      var lat=Number(data.latitude),lon=Number(data.longitude);
      if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180){mapBox.hidden=true;fallback.hidden=false;fallback.textContent='The lookup provider did not return usable coordinates for this address.';return;}
      mapBox.hidden=false;fallback.hidden=true;
      loadLeaflet().then(function(L){
        if(!map){map=L.map(mapBox,{scrollWheelZoom:false}).setView([lat,lon],9);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>'}).addTo(map);marker=L.marker([lat,lon]).addTo(map);}
        else{map.setView([lat,lon],9);marker.setLatLng([lat,lon]);}
        marker.bindPopup('<b>'+esc(data.city||data.region||data.country_name||'Approximate IP location')+'</b><br>'+lat.toFixed(4)+', '+lon.toFixed(4)).openPopup();
        setTimeout(function(){map.invalidateSize();},80);
      }).catch(function(){
        mapBox.hidden=true;fallback.hidden=false;
        var href='https://www.openstreetmap.org/?mlat='+encodeURIComponent(lat)+'&mlon='+encodeURIComponent(lon)+'#map=9/'+encodeURIComponent(lat)+'/'+encodeURIComponent(lon);
        fallback.innerHTML='Map preview could not load. <a href="'+href+'" target="_blank" rel="noreferrer">Open approximate coordinates in OpenStreetMap</a>.';
      });
    }
    function show(data){
      var fields=[['IP address',data.ip],['Version',data.version],['City',data.city],['Region',data.region],['Country',data.country_name],['Postal code',data.postal],['Latitude',data.latitude],['Longitude',data.longitude],['Timezone',data.timezone],['Organisation',data.org],['ASN',data.asn],['Network',data.network],['Calling code',data.country_calling_code],['Currency',data.currency]];
      out.innerHTML=fields.filter(function(x){return x[1]!==null&&x[1]!==undefined&&x[1]!=='';}).map(function(x){return '<dt>'+esc(x[0])+'</dt><dd>'+esc(String(x[1]))+'</dd>';}).join('');
      showMap(data);
    }
    function lookup(){
      var ip=input.value.trim();
      if(ip&&!/^[0-9a-f:.]+$/i.test(ip)){status.textContent='Enter a valid IPv4 or IPv6 address.';return;}
      status.textContent='Contacting IP lookup provider…';out.innerHTML='';mapBox.hidden=true;fallback.hidden=true;run.disabled=true;
      fetch('https://ipapi.co/'+(ip?encodeURIComponent(ip)+'/':'')+'json/').then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();}).then(function(d){
        if(d.error)throw new Error(d.reason||'The provider rejected this address.');
        show(d);status.textContent='Lookup complete. Data supplied by ipapi.co; geolocation is approximate.';
      }).catch(function(e){toolError(out,'IP lookup failed',e.message||'The request was blocked or the provider is unavailable.','Check the address and connection, disable content blockers for this request, or try again later.');status.textContent='';}).finally(function(){run.disabled=false;});
    }
    run.addEventListener('click',lookup);input.addEventListener('keydown',function(e){if(e.key==='Enter')lookup();});
    lookup();
    onUnmount(body,function(){if(map){map.remove();map=null;}});
  });
}
PLAYABLES['ip-lookup']=mountIpLookup;

/* ==================================================================
   tools / microphone-tester
   ================================================================== */
function mountMicrophoneTester(container){
  mountEmbed(container, 'TOOL / MICROPHONE TESTER', function(body){
    var DEF_DELAY=500;
    function ls(k,d){try{var v=localStorage.getItem('vs-mic-'+k);return v===null?d:JSON.parse(v);}catch(e){return d;}}
    function lw(k,v){try{localStorage.setItem('vs-mic-'+k,JSON.stringify(v));}catch(e){}}
    function sw(id,label,on){return '<div class="setting-row"><label for="'+id+'">'+label+'</label><button type="button" class="switch'+(on?' on':'')+'" id="'+id+'" role="switch" aria-checked="'+!!on+'" aria-label="'+label+'"><i></i></button></div>';}
    body.innerHTML=
      '<div class="tool-grid two"><div class="field"><label for="mic-device">Input device</label><select id="mic-device"><option value="">Default microphone</option></select></div>'+
      '<div class="field"><label for="mic-gain">Input gain <span id="mic-gain-label">100%</span></label><input id="mic-gain" type="range" min="0" max="300" step="5" value="100"></div></div>'+
      '<div class="result-card"><div class="field-label">Monitoring</div>'+sw('mic-monitor','Hear my microphone (monitor)',ls('monitor',false))+
      '<div class="field"><label for="mic-delay">Monitor delay <span id="mic-delay-label">'+DEF_DELAY+' ms</span></label><div class="tool-row" style="align-items:center;flex-wrap:nowrap"><input id="mic-delay" type="range" min="0" max="2000" step="50" value="'+DEF_DELAY+'" style="flex:1"><button type="button" class="game-btn secondary" id="mic-delay-reset" title="Reset monitor delay to '+DEF_DELAY+' ms">Reset to '+DEF_DELAY+' ms</button></div></div>'+
      '<p class="hint">Use headphones while monitoring, otherwise the speakers feed back into the microphone.</p></div>'+
      '<div class="result-card"><div class="field-label">Processing (applies when the microphone restarts)</div>'+
      sw('mic-ns','Noise suppression',ls('ns',true))+sw('mic-ec','Echo cancellation',ls('ec',true))+sw('mic-agc','Automatic gain control',ls('agc',true))+'</div>'+
      '<div class="tool-row"><button class="game-btn" id="mic-start">Start microphone</button><button class="game-btn secondary" id="mic-stop" disabled>Stop</button><button class="game-btn secondary" id="mic-mute" disabled>Mute</button><button class="game-btn secondary" id="mic-record" disabled>Start recording</button><button class="game-btn secondary" id="mic-play" disabled>Play recording</button><a class="game-btn secondary" id="mic-download" hidden download="microphone-test.webm">Download recording</a></div>'+
      '<div class="result-card"><div class="field-label">Input level <span id="mic-db" style="float:right;font-family:var(--font-mono)">−∞ dB</span></div>'+
      '<div style="position:relative;height:12px;background:var(--surface-2);border:1px solid var(--line);border-radius:20px;overflow:hidden"><div id="mic-level" style="height:100%;width:0%;background:var(--accent);transition:width .08s"></div><div id="mic-peak" style="position:absolute;top:0;bottom:0;left:0;width:2px;background:var(--text)"></div></div>'+
      '<canvas id="mic-scope" height="64" style="width:100%;height:64px;margin-top:10px;background:var(--surface-2);border:1px solid var(--line);border-radius:6px"></canvas>'+
      '<p class="hint" id="mic-info"></p><p class="hint" id="mic-clip" style="color:#ff6b6b" hidden>Clipping detected: the input is too loud. Lower the gain or move back from the microphone.</p>'+
      '<p class="hint" id="mic-status" role="status">Microphone is off. Audio stays in this browser unless you choose to download it.</p></div>'+
      '<div class="result-card" id="mic-rec-card" hidden><div class="field-label">Recording <span id="mic-rec-time" style="float:right;font-family:var(--font-mono)">0:00</span></div><audio id="mic-audio" controls style="width:100%"></audio></div>'+
      '<div class="result-card" id="mic-hist-card" hidden><div class="field-label">Recording history <span id="mic-hist-count" style="font-family:var(--font-mono)"></span><button type="button" class="game-btn secondary" id="mic-hist-clear" style="float:right;padding:4px 10px;font-size:11px">Clear all</button></div><p class="hint" style="margin:4px 0 0">Kept in this tab only. Closing or reloading the page removes them, so download any you want to keep.</p><div id="mic-hist"></div></div>';
    var q=function(s){return body.querySelector(s);};
    var device=q('#mic-device'),delay=q('#mic-delay'),label=q('#mic-delay-label'),reset=q('#mic-delay-reset'),gain=q('#mic-gain'),gainLabel=q('#mic-gain-label'),monitorSw=q('#mic-monitor'),
        start=q('#mic-start'),stop=q('#mic-stop'),mute=q('#mic-mute'),record=q('#mic-record'),play=q('#mic-play'),download=q('#mic-download'),status=q('#mic-status'),
        level=q('#mic-level'),peak=q('#mic-peak'),db=q('#mic-db'),scope=q('#mic-scope'),info=q('#mic-info'),clip=q('#mic-clip'),audio=q('#mic-audio'),recCard=q('#mic-rec-card'),recTime=q('#mic-rec-time'),histCard=q('#mic-hist-card'),histList=q('#mic-hist'),histCount=q('#mic-hist-count'),histClear=q('#mic-hist-clear');
    var stream=null,ctx=null,source=null,analyser=null,gainNode=null,delayNode=null,monGain=null,raf=0,recorder=null,chunks=[],recordUrl=null,peakHold=0,peakAt=0,clipAt=0,recT0=0,recTimer=0,muted=false,starting=false;
    function setSw(el,on){el.classList.toggle('on',on);el.setAttribute('aria-checked',on);}
    function isOn(el){return el.classList.contains('on');}
    function applyMonitor(){
      var on=isOn(monitorSw);delay.disabled=!on;reset.disabled=!on||+delay.value===DEF_DELAY;
      if(monGain)monGain.gain.setTargetAtTime(on?1:0,ctx.currentTime,.02);
    }
    function applyDelay(){label.textContent=delay.value+' ms';reset.disabled=!isOn(monitorSw)||+delay.value===DEF_DELAY;if(delayNode)delayNode.delayTime.setTargetAtTime(+delay.value/1000,ctx.currentTime,.02);lw('delay',+delay.value);}
    function stopMic(){
      if(raf)cancelAnimationFrame(raf);raf=0;
      if(recorder&&recorder.state==='recording')recorder.stop();
      clearInterval(recTimer);
      if(stream)stream.getTracks().forEach(function(t){t.stop();});stream=null;
      if(ctx){ctx.close().catch(function(){});ctx=null;}
      source=analyser=gainNode=delayNode=monGain=null;muted=false;mute.textContent='Mute';
      level.style.width='0%';peak.style.left='0';db.textContent='−∞ dB';clip.hidden=true;info.textContent='';
      var g=scope.getContext('2d');g.clearRect(0,0,scope.width,scope.height);
      start.disabled=false;stop.disabled=true;mute.disabled=true;record.disabled=true;record.textContent='Start recording';
      status.textContent='Microphone stopped.';
    }
    function devices(){
      if(!navigator.mediaDevices||!navigator.mediaDevices.enumerateDevices)return;
      navigator.mediaDevices.enumerateDevices().then(function(ds){
        var selected=device.value;device.innerHTML='<option value="">Default microphone</option>';
        ds.filter(function(d){return d.kind==='audioinput';}).forEach(function(d,i){var o=document.createElement('option');o.value=d.deviceId;o.textContent=d.label||('Microphone '+(i+1));device.appendChild(o);});
        if(selected)device.value=selected;
        device.dispatchEvent(new Event('input',{bubbles:true}));
      }).catch(function(){});
    }
    function draw(){
      if(!analyser)return;
      var n=analyser.fftSize,data=new Float32Array(n);analyser.getFloatTimeDomainData(data);
      var sum=0,pk=0;for(var i=0;i<n;i++){var v=data[i],a=v<0?-v:v;sum+=v*v;if(a>pk)pk=a;}
      var rms=Math.sqrt(sum/n),dB=rms>0?20*Math.log10(rms):-Infinity,now=performance.now();
      var pct=Math.max(0,Math.min(100,(dB+60)/60*100));
      level.style.width=pct+'%';level.style.background=pk>=.98?'#ff6b6b':'var(--accent)';
      db.textContent=isFinite(dB)?dB.toFixed(1)+' dB':'−∞ dB';
      if(pk>=.98)clipAt=now;clip.hidden=now-clipAt>3000;
      if(pct>=peakHold||now-peakAt>1200){peakHold=pct;peakAt=now;}peak.style.left='calc('+peakHold+'% - 1px)';
      var cw=scope.clientWidth,dpr=window.devicePixelRatio||1;if(scope.width!==Math.round(cw*dpr)){scope.width=Math.round(cw*dpr);scope.height=Math.round(64*dpr);}
      var g=scope.getContext('2d'),W=scope.width,H=scope.height;g.clearRect(0,0,W,H);g.strokeStyle=getComputedStyle(body).getPropertyValue('--accent').trim()||'#6b98e6';g.lineWidth=Math.max(1,dpr);g.beginPath();
      for(var x=0;x<W;x++){var s=data[Math.floor(x/W*n)]||0,y=H/2-s*H/2*.95;if(x)g.lineTo(x,y);else g.moveTo(x,y);}g.stroke();
      raf=requestAnimationFrame(draw);
    }
    function begin(){
      if(starting)return;
      if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){toolError(status,'Microphone API unavailable','This browser does not expose microphone capture.','Use a current browser over HTTPS or localhost.');return;}
      starting=true;
      var audioC={noiseSuppression:isOn(q('#mic-ns')),echoCancellation:isOn(q('#mic-ec')),autoGainControl:isOn(q('#mic-agc'))};
      if(device.value)audioC.deviceId={exact:device.value};
      navigator.mediaDevices.getUserMedia({audio:audioC}).then(function(st){
        starting=false;stream=st;ctx=new (window.AudioContext||window.webkitAudioContext)();source=ctx.createMediaStreamSource(stream);
        gainNode=ctx.createGain();gainNode.gain.value=+gain.value/100;
        analyser=ctx.createAnalyser();analyser.fftSize=1024;
        delayNode=ctx.createDelay(2);delayNode.delayTime.value=+delay.value/1000;
        monGain=ctx.createGain();monGain.gain.value=isOn(monitorSw)?1:0;
        source.connect(gainNode);gainNode.connect(analyser);gainNode.connect(delayNode);delayNode.connect(monGain);monGain.connect(ctx.destination);
        var ts=stream.getAudioTracks()[0],set=ts&&ts.getSettings?ts.getSettings():{};
        info.textContent=(ts&&ts.label?ts.label+' · ':'')+Math.round(ctx.sampleRate/100)/10+' kHz'+(set.channelCount?' · '+set.channelCount+' ch':'')+(ctx.baseLatency?' · base latency '+Math.round(ctx.baseLatency*1000)+' ms':'');
        start.disabled=true;stop.disabled=false;mute.disabled=false;record.disabled=!window.MediaRecorder;
        status.textContent=isOn(monitorSw)?'Microphone active. Monitoring is on; use headphones to avoid feedback.':'Microphone active. Monitoring is off, so you will not hear yourself.';
        devices();draw();
      }).catch(function(e){
        starting=false;
        var msg=e.name==='NotAllowedError'?'Microphone permission was denied. Allow microphone access in the browser address bar and try again.':e.name==='NotFoundError'?'No microphone was found. Connect one and retry.':e.message;
        toolError(status,'Could not access microphone',msg,'Check browser permissions, select a connected input device, and ensure the page is served over HTTPS or localhost.');
      });
    }
    start.addEventListener('click',begin);
    stop.addEventListener('click',stopMic);
    mute.addEventListener('click',function(){
      if(!stream)return;muted=!muted;stream.getAudioTracks().forEach(function(t){t.enabled=!muted;});
      mute.textContent=muted?'Unmute':'Mute';status.textContent=muted?'Microphone muted. Nothing is monitored or recorded.':'Microphone live again.';
    });
    monitorSw.addEventListener('click',function(){var on=!isOn(monitorSw);setSw(monitorSw,on);lw('monitor',on);applyMonitor();if(stream)status.textContent=on?'Monitoring is on; use headphones to avoid feedback.':'Monitoring is off.';});
    delay.addEventListener('input',applyDelay);
    reset.addEventListener('click',function(){delay.value=DEF_DELAY;applyDelay();});
    gain.addEventListener('input',function(){gainLabel.textContent=gain.value+'%';if(gainNode)gainNode.gain.setTargetAtTime(+gain.value/100,ctx.currentTime,.02);});
    [['#mic-ns','ns'],['#mic-ec','ec'],['#mic-agc','agc']].forEach(function(p){var el=q(p[0]);el.addEventListener('click',function(){var on=!isOn(el);setSw(el,on);lw(p[1],on);if(stream){stopMic();begin();}});});
    device.addEventListener('change',function(){if(stream){stopMic();begin();}});
    function fmt(s){s=Math.floor(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
    var hist=[],hseq=0;
    function histSync(){histCard.hidden=!hist.length;histCount.textContent=hist.length?'('+hist.length+')':'';}
    function histAdd(url,ext,dur,size){
      var n=++hseq,row=document.createElement('div');
      row.style.cssText='display:flex;flex-direction:column;gap:6px;padding:10px 0;border-top:1px solid var(--line);margin-top:10px';
      var meta=document.createElement('div');meta.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font:11px var(--font-mono);color:var(--muted)';
      var txt=document.createElement('span');txt.textContent='#'+n+' · '+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'})+' · '+fmt(dur)+' · '+Math.round(size/1024)+' KB';
      var act=document.createElement('span');act.style.cssText='display:flex;gap:6px';
      var dl=document.createElement('a');dl.className='game-btn secondary';dl.textContent='Download';dl.href=url;dl.download='microphone-test-'+n+'.'+ext;
      var del=document.createElement('button');del.type='button';del.className='game-btn secondary';del.textContent='Delete';
      var au=document.createElement('audio');au.controls=true;au.preload='metadata';au.src=url;au.style.width='100%';
      act.appendChild(dl);act.appendChild(del);meta.appendChild(txt);meta.appendChild(act);row.appendChild(meta);row.appendChild(au);
      var entry={url:url,row:row};hist.unshift(entry);histList.insertBefore(row,histList.firstChild);
      del.addEventListener('click',function(){au.pause();hist.splice(hist.indexOf(entry),1);row.remove();URL.revokeObjectURL(url);histSync();});
      histSync();
    }
    histClear.addEventListener('click',function(){hist.forEach(function(h){URL.revokeObjectURL(h.url);});hist=[];histList.innerHTML='';histSync();});
    record.addEventListener('click',function(){
      if(!stream||!window.MediaRecorder)return;
      if(recorder&&recorder.state==='recording'){recorder.stop();return;}
      chunks=[];
      /* Record the processed (gain-adjusted) signal so the file matches what the meter shows. */
      var dest=ctx.createMediaStreamDestination();gainNode.connect(dest);
      try{recorder=new MediaRecorder(dest.stream);}catch(e){toolError(status,'Recording is not supported',e.message,'Try a browser that supports MediaRecorder.');return;}
      recorder.ondataavailable=function(e){if(e.data&&e.data.size)chunks.push(e.data);};
      recorder.onstop=function(){
        clearInterval(recTimer);record.textContent='Start recording';
        var blob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'});recordUrl=URL.createObjectURL(blob);histAdd(URL.createObjectURL(blob),/ogg/.test(blob.type)?'ogg':/mp4/.test(blob.type)?'m4a':'webm',(Date.now()-recT0)/1000,blob.size);
        audio.src=recordUrl;recCard.hidden=false;download.href=recordUrl;download.setAttribute('download','microphone-test.'+(/ogg/.test(blob.type)?'ogg':/mp4/.test(blob.type)?'m4a':'webm'));download.hidden=false;play.disabled=false;
        status.textContent='Recording ready ('+fmt((Date.now()-recT0)/1000)+', '+Math.round(blob.size/1024)+' KB). Play it back or download the file.';
      };
      recorder.start();recT0=Date.now();recTime.textContent='0:00';recCard.hidden=false;
      recTimer=setInterval(function(){recTime.textContent=fmt((Date.now()-recT0)/1000);},250);
      record.textContent='Stop recording';status.textContent='Recording microphone input…';
    });
    play.addEventListener('click',function(){audio.play().catch(function(){status.textContent='Playback was blocked. Use the audio player controls.';});});
    onUnmount('microphone-tester',function(){stopMic();if(recordUrl)URL.revokeObjectURL(recordUrl);hist.forEach(function(h){URL.revokeObjectURL(h.url);});});
    var sd=+ls('delay',DEF_DELAY);delay.value=isFinite(sd)?sd:DEF_DELAY;applyDelay();applyMonitor();
    devices();
  },{persist:false});
}
PLAYABLES['microphone-tester']=mountMicrophoneTester;

/* Website-to-EXE project generator */
function mountWebsiteToExe(container){
  mountEmbed(container,'TOOL / WEBSITE TO EXE BUILDER',function(body){
    body.innerHTML=
      '<div class="w2e-mode" role="tablist" aria-label="Website source"><button type="button" class="game-btn" data-w2e-mode="github" aria-selected="true">GitHub repository</button><button type="button" class="game-btn secondary" data-w2e-mode="local" aria-selected="false">Select local folder</button></div>'+
      '<section id="w2e-github">'+
        '<p class="tool-msg">Build a real Windows portable EXE in a Windows GitHub Actions runner. The finished .exe is provided as a downloadable workflow artifact.</p>'+
        '<div class="tool-grid two">'+
          '<div class="field"><label for="w2e-repo">Public GitHub repository</label><input id="w2e-repo" placeholder="https://github.com/owner/repository" spellcheck="false"></div>'+
          '<div class="field"><label for="w2e-branch">Branch or tag</label><input id="w2e-branch" value="main"></div>'+
          '<div class="field"><label for="w2e-folder">Website folder inside repository</label><input id="w2e-folder" placeholder="Leave blank for repository root"></div>'+
          '<div class="field"><label for="w2e-name">Application name</label><input id="w2e-name" value="My Website App" maxlength="60"></div>'+
          '<div class="field"><label for="w2e-width">Window width</label><input id="w2e-width" type="number" min="640" max="3840" value="1280"></div>'+
          '<div class="field"><label for="w2e-height">Window height</label><input id="w2e-height" type="number" min="480" max="2160" value="800"></div>'+
          '<div class="field"><label for="w2e-icon-url">Application icon URL (optional .ico)</label><input id="w2e-icon-url" type="url" placeholder="https://example.com/icon.ico"></div>'+
          '<div class="field"><label for="w2e-token">GitHub fine-grained token</label><input id="w2e-token" type="password" autocomplete="off" data-nopersist placeholder="Token with Actions: read/write"></div>'+
        '</div>'+
        '<div class="tool-row"><button class="game-btn" id="w2e-cloud-build" type="button">Build Windows EXE</button></div>'+
        '<p class="hint">The token is used only in this page session and is not saved. Give it Actions read/write access to the Velocity Systems repository. The build clones the public source repository; it does not modify it.</p>'+
      '</section>'+
      '<section id="w2e-local" hidden>'+
        '<p class="tool-msg">Choose the website folder on your computer. The tool packages its files with an Electron build script. Run Build-EXE.bat on Windows to create the actual .exe locally; your source files are not uploaded. You will need <a href="https://nodejs.org/en/download/" target="_blank" rel="noopener noreferrer">Node.js 20 or later</a> installed.</p>'+
        '<div class="field"><label for="w2e-local-folder">Select website folder (must contain index.html)</label><input id="w2e-local-folder" type="file" webkitdirectory directory multiple></div>'+
        '<div class="tool-grid two">'+
          '<div class="field"><label for="w2e-local-name">Application name</label><input id="w2e-local-name" value="My Website App" maxlength="60"></div>'+
          '<div class="field"><label for="w2e-local-icon">Windows icon (.ico, optional)</label><input id="w2e-local-icon" type="file" accept=".ico,image/x-icon"></div>'+
          '<div class="field"><label for="w2e-local-width">Window width</label><input id="w2e-local-width" type="number" min="640" max="3840" value="1280"></div>'+
          '<div class="field"><label for="w2e-local-height">Window height</label><input id="w2e-local-height" type="number" min="480" max="2160" value="800"></div>'+
        '</div>'+
        '<div class="tool-row"><button class="game-btn" id="w2e-local-build" type="button">Download local EXE build kit</button></div>'+
        '<p class="hint">Requires Windows and Node.js 20 or later. <a href="https://nodejs.org/en/download/" target="_blank" rel="noopener noreferrer">Download Node.js (official website)</a>. The ZIP contains your selected site and a one-click batch file that builds the portable EXE into the dist folder.</p>'+
      '</section>'+
      '<div id="w2e-status" class="tool-output" role="status" aria-live="polite">Choose a source type to begin.</div>';
    var $=function(id){return body.querySelector('#'+id);};
    body.querySelectorAll('[data-w2e-mode]').forEach(function(btn){btn.addEventListener('click',function(){
      var mode=btn.getAttribute('data-w2e-mode');
      $('w2e-github').hidden=mode!=='github';$('w2e-local').hidden=mode!=='local';
      body.querySelectorAll('[data-w2e-mode]').forEach(function(b){var active=b===btn;b.classList.toggle('secondary',!active);b.setAttribute('aria-selected',String(active));});
      $('w2e-status').textContent=mode==='github'?'Enter a public repository and GitHub token to build the EXE in the cloud.':'Select a local website folder to package a Windows build kit.';
    });});
    function safeName(v){return String(v||'Website App').trim().slice(0,60).replace(/[<>:"/\\|?*\x00-\x1f]/g,'').replace(/[. ]+$/,'')||'Website App';}
    function validDims(w,h){return Number.isInteger(w)&&w>=640&&w<=3840&&Number.isInteger(h)&&h>=480&&h<=2160;}
    $('w2e-cloud-build').addEventListener('click',async function(){
      var raw=$('w2e-repo').value.trim(),branch=$('w2e-branch').value.trim()||'main',folder=$('w2e-folder').value.trim().replace(/^\/+|\/+$/g,''),name=safeName($('w2e-name').value),width=Number($('w2e-width').value),height=Number($('w2e-height').value),iconUrl=$('w2e-icon-url').value.trim(),token=$('w2e-token').value.trim();
      var match=raw.match(/^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)\/?$/);
      if(!match){$('w2e-status').textContent='Enter a public GitHub repository URL in https://github.com/owner/repository format.';return;}
      if(!/^[A-Za-z0-9._/-]+$/.test(branch)||branch.charAt(0)==='-'||branch.indexOf('..')!==-1){$('w2e-status').textContent='Enter a valid branch or tag name.';return;}
      if(folder&&(!/^[A-Za-z0-9._/-]+$/.test(folder)||folder.split('/').some(function(p){return !p||p==='..'||p==='.';}))){$('w2e-status').textContent='Enter a valid repository-relative folder path.';return;}
      if(!validDims(width,height)){$('w2e-status').textContent='Window dimensions must be within the displayed limits.';return;}
      if(iconUrl&&!/^https:\/\/[^ ]+\.ico(?:[?#].*)?$/i.test(iconUrl)){$('w2e-status').textContent='The optional icon must be a direct HTTPS .ico URL.';return;}
      if(!token){$('w2e-status').textContent='A GitHub token is required to start the Windows build. Create a fine-grained token with Actions read/write access to TomCodes-sys/velocity-systems.';return;}
      var repo=match[1]+'/'+match[2].replace(/\.git$/,'');
      this.disabled=true;this.textContent='Starting Windows build…';$('w2e-status').textContent='Sending the build request to GitHub Actions…';
      try{
        var response=await fetch('https://api.github.com/repos/TomCodes-sys/velocity-systems/actions/workflows/build-website-exe.yml/dispatches',{method:'POST',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'},body:JSON.stringify({ref:'main',inputs:{source_repo:repo,source_branch:branch,source_folder:folder,app_name:name,window_width:String(width),window_height:String(height),icon_url:iconUrl}})});
        if(response.status===204){
          var link='https://github.com/TomCodes-sys/velocity-systems/actions/workflows/build-website-exe.yml';
          $('w2e-status').innerHTML='Build queued successfully for <b>'+esc(name)+'</b>.<br><a href="'+link+'" target="_blank" rel="noreferrer">Open Windows build workflow</a> and download the <code>windows-portable-exe</code> artifact when it finishes.';
          notify('Windows EXE build queued','ok');
        }else{
          var detail='GitHub rejected the build request (HTTP '+response.status+').';
          try{var payload=await response.json();if(payload.message)detail+=' '+payload.message;}catch(e){}
          toolError($('w2e-status'),'Could not start the EXE build',detail,'Check that the token belongs to an account with Actions write permission on TomCodes-sys/velocity-systems, and that the workflow is available on main.');
        }
      }catch(e){toolError($('w2e-status'),'Could not contact GitHub',e.message||'The request was blocked.','Check your connection and allow requests to api.github.com.');}
      finally{this.disabled=false;this.textContent='Build Windows EXE';$('w2e-token').value='';}
    });
    $('w2e-local-build').addEventListener('click',async function(){
      var files=Array.from($('w2e-local-folder').files||[]),name=safeName($('w2e-local-name').value),width=Number($('w2e-local-width').value),height=Number($('w2e-local-height').value),iconFile=$('w2e-local-icon').files[0]||null;
      if(!files.length){$('w2e-status').textContent='Select a website folder first.';return;}
      if(!validDims(width,height)){$('w2e-status').textContent='Window dimensions must be within the displayed limits.';return;}
      if(iconFile&&iconFile.size>2*1024*1024){$('w2e-status').textContent='The icon file must be smaller than 2 MB.';return;}
      var siteFiles=files.filter(function(f){var rel=(f.webkitRelativePath||f.name).split('/').slice(1).join('/');return rel.length>0&&!/(^|\/)(node_modules|\.git|\.wrangler|\.cache)(\/|$)/i.test(rel);});
      var index=siteFiles.some(function(f){return (f.webkitRelativePath||f.name).split('/').slice(1).join('/')==='index.html';});
      if(!index){$('w2e-status').textContent='The selected folder must contain index.html at its top level. If the website is inside a subfolder, select that subfolder instead.';return;}
      if(siteFiles.length>3000){$('w2e-status').textContent='This folder contains more than 3,000 files. Remove build caches and node_modules, then try again.';return;}
      var total=siteFiles.reduce(function(sum,f){return sum+f.size;},0);
      if(total>400*1024*1024){$('w2e-status').textContent='This folder is larger than the 400 MB browser packaging limit.';return;}
      var btn=this;btn.disabled=true;btn.textContent='Packaging website…';$('w2e-status').textContent='Reading '+siteFiles.length+' files…';
      try{
        var enc=new TextEncoder(),zipFiles=[],slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'website-app';
        var mainJs=[
          "const {app,BrowserWindow}=require('electron');",
          "const path=require('path');",
          "function createWindow(){const win=new BrowserWindow({width:"+width+",height:"+height+",minWidth:640,minHeight:480,autoHideMenuBar:true,webPreferences:{contextIsolation:true,nodeIntegration:false}});win.loadFile(path.join(__dirname,'site','index.html'));}",
          "app.whenReady().then(()=>{createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow();});});",
          "app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit();});"
        ].join('\n')+'\n';
        var pkg={name:slug,version:'1.0.0',description:'Desktop wrapper for '+name,main:'main.js',scripts:{dist:'electron-builder --win portable --x64'},devDependencies:{electron:'^33.0.0','electron-builder':'^25.1.8'},build:{appId:'com.velocitysystems.'+slug,productName:name,files:['main.js','site/**/*','package.json','build/icon.ico'],directories:{output:'dist'},win:{target:['portable']},portable:{artifactName:slug+'-portable.exe'}}};
        if(iconFile)pkg.build.win.icon='build/icon.ico';
        var bat=['@echo off','cd /d "%~dp0"','where node >nul 2>nul || (echo Install Node.js 20 or later first.& pause & exit /b 1)','echo Installing Electron build dependencies...','npm install','if errorlevel 1 (echo Dependency installation failed.& pause & exit /b 1)','echo Building portable Windows EXE...','npm run dist','if errorlevel 1 (echo Build failed. Check the error above.& pause & exit /b 1)','echo.','echo Finished. Your EXE is in the dist folder.','pause'].join('\r\n')+'\r\n';
        zipFiles.push({name:'package.json',data:enc.encode(JSON.stringify(pkg,null,2))},{name:'main.js',data:enc.encode(mainJs)},{name:'Build-EXE.bat',data:enc.encode(bat)},{name:'README.txt',data:enc.encode('1. Extract this ZIP to a normal folder.\\r\\n2. Install Node.js 20 or later from https://nodejs.org/en/download/.\\r\\n3. Double-click Build-EXE.bat.\\r\\n4. The portable Windows executable will be created in dist.\\r\\n\\r\\nThe website files are stored in site/. The original folder is not modified.\\r\\n')});
        if(iconFile)zipFiles.push({name:'build/icon.ico',data:new Uint8Array(await iconFile.arrayBuffer())});
        for(var i=0;i<siteFiles.length;i++){
          var f=siteFiles[i],rel=(f.webkitRelativePath||f.name).split('/').slice(1).join('/');
          zipFiles.push({name:'site/'+rel,data:new Uint8Array(await f.arrayBuffer())});
          if(i%100===0)$('w2e-status').textContent='Packaging files… '+(i+1)+' / '+siteFiles.length;
        }
        saveBlob(slug+'-windows-exe-build-kit.zip',makeZip(zipFiles));
        $('w2e-status').textContent='Build kit downloaded. Extract it, install Node.js 20+, then run Build-EXE.bat. The actual EXE will appear in the dist folder.';
        notify('Local EXE build kit downloaded','ok');
      }catch(e){toolError($('w2e-status'),'Could not package this folder',e.message||'A file could not be read or the ZIP could not be created.','Try a smaller folder and make sure the browser has permission to read the selected files.');}
      finally{btn.disabled=false;btn.textContent='Download local EXE build kit';}
    });
  },{persist:false});
}
PLAYABLES['website-to-exe']=mountWebsiteToExe;


(function(){
  var id = document.body.getAttribute('data-id'), slot = document.getElementById('embed-slot');
  if(slot && PLAYABLES[id]) PLAYABLES[id](slot);
})();
