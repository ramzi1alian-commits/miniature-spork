(function(){
  var $ = function(s){return document.querySelector(s)};
  var poemEl=$('#poem'), src=$('#src'), outEl=$('#out');
  var probe=document.createElement('span');
  probe.dir='rtl';
  probe.style.cssText='position:absolute;visibility:hidden;white-space:pre;top:-999px;right:0;';
  document.body.appendChild(probe);
  function measure(t){probe.textContent=t;return probe.getBoundingClientRect().width;}

  var SCORE={'س':5,'ش':5,'ص':5,'ض':5,'ب':4,'ت':4,'ث':4,'ن':4,'ي':4,'ئ':4,'ح':3,'ج':3,'خ':3,'ط':3,'ظ':3,'ك':3,'ل':2,'ع':2,'غ':2,'ف':2,'ق':2,'م':1,'ه':1};
  var LETTER=/[\u0622-\u063A\u0641-\u064A\u0671]/;
  var MARK=/[\u064B-\u065F\u0670\u06D6-\u06ED]/;

  function parse(t){
    var out=[],pend=null;
    t.split(/\n/).forEach(function(raw){
      var l=raw.replace(/\u0640/g,'').trim(); if(!l) return;
      var parts=l.split(/\s*(?:\*+|…+|\.{3,}|\t+|\s{3,})\s*/).filter(Boolean);
      if(parts.length>=2){ if(pend!==null){out.push([pend,'']);pend=null;} out.push([parts[0],parts.slice(1).join(' ')]); }
      else if(pend===null) pend=parts[0];
      else {out.push([pend,parts[0]]);pend=null;}
    });
    if(pend!==null) out.push([pend,'']);
    return out;
  }

  function cands(w){
    var r=[];
    for(var i=0;i<w.length;i++){
      var c=w[i]; if(!SCORE.hasOwnProperty(c)) continue;
      var j=i+1; while(j<w.length&&MARK.test(w[j])) j++;
      if(j>=w.length||!LETTER.test(w[j])) continue;
      if(c==='ل'&&'اأإآٱ'.indexOf(w[j])>-1) continue;
      r.push({j:j,s:SCORE[c]-(i===0?2:0)-Math.abs(i-w.length/2)*0.05});
    }
    return r.sort(function(a,b){return b.s-a.s});
  }

  function build(words,cnt,seps){
    return words.map(function(w,wi){
      var s='';
      for(var i=0;i<w.length;i++){ if(cnt[wi][i]) s+='ـ'.repeat(cnt[wi][i]); s+=w[i]; }
      return s;
    }).reduce(function(a,s,i){return i?a+((seps&&seps[i-1])||' ')+s:s;},'');
  }

  function fit(text,target){
    var words=text.split(/\s+/).filter(Boolean);
    var cs=words.map(cands), cnt=words.map(function(){return {}}), ptr=words.map(function(){return 0});
    var order=words.map(function(_,i){return i}).filter(function(i){return cs[i].length})
      .sort(function(a,b){return words[b].length-words[a].length});
    var cur=build(words,cnt), w=mw(cur), n=0, stop=!order.length;
    while(!stop && w<target-0.5 && n<90){
      for(var k=0;k<order.length;k++){
        var i=order[k], c=cs[i][ptr[i]++ % cs[i].length];
        cnt[i][c.j]=(cnt[i][c.j]||0)+1;
        var t=build(words,cnt), nw=mw(t);
        if(HP?nw<=target+0.01:Math.abs(nw-target)<Math.abs(w-target)){ cur=t; w=nw; n++; if(w>=target-0.5) break; }
        else { cnt[i][c.j]--; stop=true; break; }
      }
    }
    var gaps=Math.max(words.length-1,0);
    if(HP && gaps>0 && Math.abs(w-target)>0.05){
      var seps=[]; for(var g=0;g<gaps;g++) seps.push(' ');
      for(var pass=0;pass<4;pass++){
        var improved=false;
        for(var g2=0;g2<gaps;g2++){
          for(var q=0;q<SPS.length;q++){
            if(SPS[q]===seps[g2]) continue;
            var old=seps[g2]; seps[g2]=SPS[q];
            var t2=build(words,cnt,seps), w2=mw(t2);
            if(Math.abs(w2-target)<Math.abs(w-target)-0.01){ w=w2; cur=t2; improved=true; } else seps[g2]=old;
          }
        }
        if(!improved) break;
      }
    }
    return {text:cur,width:w,gaps:gaps};
  }

  function half(txt,target,fine){
    var el=document.createElement('span'); el.className='half'; el.style.width=target+'px';
    if(!txt){ return {el:el,text:''}; }
    var r=fit(txt,target); el.textContent=r.text;
    if(fine && r.gaps>0 && r.width<target) el.style.wordSpacing=((target-r.width)/r.gaps)+'px';
    return {el:el,text:r.text};
  }

  var seq=0, KW=0, CAL=1, HP=true, SPS=[' ','\u2006','\u2009','\u200A','\u2005','\u2004','\u2002'];
  function mw(t){ var k=(t.match(/ـ/g)||[]).length; return measure(t)+k*KW*(CAL-1); }
  async function run(){
    var my=++seq;
    var fam=$('#font').value, size=+$('#size').value;
    $('#sizeV').textContent=size;
    try{ await document.fonts.load(size+'px "'+fam+'"','بسم الله'); }catch(e){}
    if(my!==seq) return;
    var font=size+'px "'+fam+'", serif';
    poemEl.style.font=font; poemEl.style.lineHeight='2.15'; probe.style.font=font;
    KW=measure('\u0640'); HP=$('#hp').checked; CAL=(+$('#cal').value)/100; $('#calV').textContent=$('#cal').value;
    var lines=parse(src.value);
    poemEl.textContent=''; outEl.value='';
    if(!lines.length){
      var e=document.createElement('div'); e.className='empty'; e.textContent='الصق أبياتًا في الأعلى لتظهر هنا.';
      poemEl.appendChild(e); $('#stats').textContent=''; return;
    }
    var norm=function(h){return h.split(/\s+/).filter(Boolean).join(' ')};
    var widths=[]; lines.forEach(function(p){ p.forEach(function(h){ if(h) widths.push(measure(norm(h))); }); });
    var target=Math.max.apply(null,widths), maxStretch=0, fine=$('#fine').checked, outLines=[];
    var lay=$('#layout').value, stag=lay!=='side', off=lay==='below'?0:$('#off').value;
    $('#off').disabled=lay!=='stag';
    $('#offV').textContent=off; poemEl.style.setProperty('--off',off+'em');
    var indent=Math.max(0,Math.round(off*size/(measure(' ')||1)));
    lines.forEach(function(p){
      var row=document.createElement('div'); row.className='bayt'+(stag?' stag':'');
      var a=half(p[0],target,fine), b=half(p[1],target,fine);
      p.forEach(function(h){ if(h){ var s=(target-measure(norm(h)))/target; if(s>maxStretch) maxStretch=s; } });
      row.appendChild(a.el); row.appendChild(b.el); poemEl.appendChild(row);
      if(stag){ outLines.push(a.text); if(b.text) outLines.push(' '.repeat(indent)+b.text); }
      else outLines.push(a.text+(b.text?'    '+b.text:''));
    });
    outEl.value=outLines.join('\n');
    $('#stats').textContent='عدد الأبيات: '+lines.length+'  •  أكبر مدّ أُضيف إلى شطر: '+Math.round(maxStretch*100)+'٪ من عرضه'
      +(maxStretch>0.35?'  •  تفاوت كبير بين الأشطر، وقد يبدو المدّ ظاهرًا':'');
  }

  var timer;
  function later(){ clearTimeout(timer); timer=setTimeout(run,200); }
  src.addEventListener('input',later);
  $('#font').addEventListener('change',run);
  $('#size').addEventListener('input',later);
  $('#fine').addEventListener('change',run);
  $('#layout').addEventListener('change',run);
  $('#cal').addEventListener('input',later);
  $('#hp').addEventListener('change',run);
  $('#off').addEventListener('input',later);
  $('#rails').addEventListener('change',function(){ poemEl.classList.toggle('rails',this.checked); });
  $('#copy').addEventListener('click',function(){
    var btn=this, v=outEl.value;
    function done(){ btn.textContent='تم النسخ'; setTimeout(function(){btn.textContent='نسخ النص'},1500); }
    function fallback(){ try{ outEl.select(); document.execCommand('copy'); done(); }catch(e){} }
    if(window.AndroidBridge){ try{ AndroidBridge.copy(v); done(); return; }catch(e){} }
    try{ navigator.clipboard.writeText(v).then(done,fallback); }catch(e){ fallback(); }
  });
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(run);
  run();
})();
