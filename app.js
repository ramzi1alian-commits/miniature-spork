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

  var RF=['sans-serif','Noto Naskh Arabic','Amiri','Cairo','Scheherazade New'];
  var FL=RF;
  var cv=document.createElement('canvas').getContext('2d');
  function mwF(t,f){ cv.font='100px '+(f==='sans-serif'?'sans-serif':'"'+f+'"'); return cv.measureText(t).width; }
  var RSP=[' ','\u200A','\u2006','\u2009','\u2005','\u2004','\u2002',' \u200A',' \u2006',' \u2009','\u2009\u200A','\u2002\u200A'];
  // قياس سريع: عرض الشطر = مجموع عروض كلماته + عروض المسافات (الكلمات العربية لا تتصل عبر المسافة)
  var WC={}, SPW=null;
  function wW(w,fi){ var k=fi+'|'+w, v=WC[k]; if(v===undefined) v=WC[k]=mwF(w,FL[fi]); return v; }
  function hemiW(h,fi){ var ws=h.split(' '), t=0; for(var i=0;i<ws.length;i++) t+=wW(ws[i],fi); return t+(ws.length-1)*SPW[fi][0]; }
  function wordStr(w,c){ var s=''; for(var i=0;i<w.length;i++){ if(c[i]) s+='ـ'.repeat(c[i]); s+=w[i]; } return s; }
  function robustFit(text,T){
    var words=text.split(' '), gaps=words.length-1, F=FL.length;
    var cs=words.map(cands), cnt=words.map(function(){return {}}), ptr=words.map(function(){return 0});
    var order=words.map(function(_,i){return i}).filter(function(i){return cs[i].length})
      .sort(function(a,b){return words[b].length-words[a].length});
    var ww=words.map(function(w){ var r=[]; for(var f=0;f<F;f++) r.push(wW(w,f)); return r; });
    // الزيادة تُرى أكثر من النقص، فتُحسب أثقل قليلًا
    function score(tot){
      var m=0, real=0, over=true;
      for(var f=0;f<F;f++){ var e=(tot[f]-T[f])/T[f], a=Math.abs(e), w=e>0?a*1.5:a; if(w>m) m=w; if(a>real) real=a; if(e<0) over=false; }
      return {m:m,real:real,over:over};
    }
    function wordTot(){ var t=[]; for(var f=0;f<F;f++){ var x=0; for(var i=0;i<words.length;i++) x+=ww[i][f]; t.push(x); } return t; }
    function withSeps(wt,seps){ var t=[]; for(var f=0;f<F;f++){ var x=wt[f]; for(var g=0;g<gaps;g++) x+=SPW[f][seps[g]]; t.push(x); } return t; }
    var plain=[]; for(var g=0;g<gaps;g++) plain.push(0);
    function snap(){ return {cnt:cnt.map(function(o){ var r={}; for(var k in o) r[k]=o[k]; return r; }), wt:wordTot()}; }
    var st=snap(), sc=score(withSeps(st.wt,plain)); st.m=sc.m; var states=[st], n=0;
    while(order.length && !sc.over && n<150){
      var i=order[n%order.length], c=cs[i][ptr[i]++ % cs[i].length];
      cnt[i][c.j]=(cnt[i][c.j]||0)+1;
      var s1=wordStr(words[i],cnt[i]); for(var f=0;f<F;f++) ww[i][f]=wW(s1,f);
      st=snap(); sc=score(withSeps(st.wt,plain)); st.m=sc.m; states.push(st); n++;
    }
    states.sort(function(a,b){return a.m-b.m});
    var best=null;
    states.slice(0,HP?3:1).forEach(function(st){
      var seps=plain.slice(), s0=score(withSeps(st.wt,seps));
      if(HP){
        for(var pass=0;pass<4;pass++){
          var improved=false;
          for(var g2=0;g2<gaps;g2++){
            for(var q=0;q<RSP.length;q++){
              if(q===seps[g2]) continue;
              var old=seps[g2]; seps[g2]=q;
              var s2=score(withSeps(st.wt,seps));
              if(s2.m<s0.m-1e-6){ s0=s2; improved=true; } else seps[g2]=old;
            }
          }
          if(!improved) break;
        }
      }
      if(!best || s0.m<best.m) best={st:st,seps:seps.slice(),m:s0.m,err:s0.real};
    });
    var out=words.map(function(w,k){ return wordStr(w,best.st.cnt[k]); })
      .reduce(function(a,x,k){ return k? a+RSP[best.seps[k-1]]+x : x; },'');
    return {text:out,err:best.err,tot:withSeps(best.st.wt,best.seps)};
  }

  // محاذاة: يُقسم الشطر عند حدّ كلمة بحيث يكون عرض الجزء الأول = Dp تمامًا
  // في الصدر: Dp = الإزاحة − مسافة (فتبدأ الكلمة التالية فوق بداية العجز)
  // في العجز: Dp = عرض الشطر − الإزاحة (فتنتهي كلمة تحت نهاية الصدر)
  // sepIn: الفاصل داخل الحدّ (في الصدر) أو بعده (في العجز)
  function alignFit(text,T,Dp,sepIn){
    var words=text.split(' '), F=FL.length, nq=HP?RSP.length:1, all=[];
    function nat(ws){ var t=0; for(var i=0;i<ws.length;i++) t+=wW(ws[i],0); return t+(ws.length-1)*SPW[0][0]; }
    for(var k=1;k<words.length;k++){
      var ok=true;
      for(var f=0;f<F;f++) if(Dp[f]<=0) ok=false;
      if(!ok) continue;
      var r1=robustFit(words.slice(0,k).join(' '),Dp), suf=words.slice(k).join(' ');
      // نسبة المدّ في كل مستطيل: كم زاد عرضه عن عرضه الطبيعي
      var n1=nat(words.slice(0,k)), n2=nat(words.slice(k));
      // الجزء الأخير «مستطيل مستقل»: يُضبط على ما بقي فعلًا، ويُختار الفاصل عند الحدّ بدقة لتبقى نهاية الشطر مضبوطة
      for(var q=0;q<nq;q++){
        var S=[], ok2=true;
        for(var f1=0;f1<F;f1++){ S.push(T[f1]-r1.tot[f1]-SPW[f1][q]); if(S[f1]<=0) ok2=false; }
        if(!ok2) continue;
        var r2=robustFit(suf,S), m=0, real=0;
        for(var f2=0;f2<F;f2++){
          var bnd=sepIn? r1.tot[f2]+SPW[f2][q]-(Dp[f2]+SPW[f2][0]) : r1.tot[f2]-Dp[f2];
          var eB=bnd/T[f2], eE=(r1.tot[f2]+SPW[f2][q]+r2.tot[f2]-T[f2])/T[f2];
          var aB=Math.abs(eB), aE=Math.abs(eE);
          m=Math.max(m, eB>0?aB*1.5:aB, 2*(eE>0?aE*1.5:aE));
          real=Math.max(real,aB,aE);
        }
        var st1=(r1.tot[0]-n1)/n1, st2=(r2.tot[0]-n2)/n2;
        all.push({text:r1.text+RSP[q]+r2.text,err:real,w:m,imb:Math.abs(st1-st2)+(st1<0?1:0)+(st2<0?1:0)});
      }
    }
    if(!all.length){ var r=robustFit(text,T); return {text:r.text,err:r.err,w:1}; }
    var minW=Math.min.apply(null,all.map(function(c){return c.w}));
    // من بين الحلول الدقيقة تقريبًا، يُختار الأعدل توزيعًا للمدّ (تنتقل الكلمة إلى المستطيل الأنسب)
    var pool=all.filter(function(c){ return c.w<=minW+(BAL?0.0025:0); });
    pool.sort(function(a,b){ return (a.imb-b.imb)||(a.w-b.w); });
    return pool[0];
  }

  var RT=null, maxErr=0, ADS=null, ADA=null, BAL=true;
  function half(txt,target,fine,al){
    var el=document.createElement('span'); el.className='half'; el.style.width=target+'px';
    if(!txt){ return {el:el,text:''}; }
    if(RT){ var nt=txt.split(/\s+/).filter(Boolean).join(' '), rr=al?alignFit(nt,RT,al,al===ADS):robustFit(nt,RT); el.textContent=rr.text; if(rr.err>maxErr) maxErr=rr.err; return {el:el,text:rr.text}; }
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
    var sys=fam==='sans-serif';
    if(!sys){ try{ await document.fonts.load(size+'px "'+fam+'"','بسم الله'); }catch(e){} }
    var robust=$('#robust').checked, lay=$('#layout').value, align=$('#align').checked&&lay==='stag', useModel=robust||align;
    $('#align').disabled=lay!=='stag';
    FL=robust?RF:[fam];
    if(robust){ try{ await Promise.all(RF.filter(function(f){return f!=='sans-serif'}).map(function(f){return document.fonts.load('100px "'+f+'"','بسم الله')})); }catch(e){} }
    if(my!==seq) return;
    $('#cal').disabled=robust; $('#fine').disabled=robust;
    var font=size+'px '+(sys?'sans-serif':'"'+fam+'", serif');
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
    maxErr=0;
    if(useModel){
      WC={}; SPW=FL.map(function(f){ return RSP.map(function(x){ return mwF(x,f); }); });
      RT=FL.map(function(f,fi){ var m=0; lines.forEach(function(p){ p.forEach(function(h){ if(h){ var w=hemiW(norm(h),fi); if(w>m) m=w; } }); }); return m; });
    } else RT=null;
    var target=Math.max.apply(null,widths), maxStretch=0, fine=$('#fine').checked, outLines=[];
    var stag=lay!=='side', off=lay==='below'?0:$('#off').value;
    $('#off').disabled=lay!=='stag';
    $('#offV').textContent=off; poemEl.style.setProperty('--off',off+'em');
    var gap=$('#gap').value, hg=gap==='h'&&stag, every=gap==='h'?1:+gap;
    poemEl.classList.toggle('hgap',hg);
    var indent=Math.max(0,Math.round(off*size/(measure(' ')||1)));
    ADS=ADA=null; BAL=$('#bal').checked; $('#bal').disabled=!align;
    if(align){
      // اختيار إزاحة قريبة مما اخترته تسمح بأفضل محاذاة لكل الأبيات
      var keepHP=HP; HP=false; var bestN=indent, bestS=Infinity;
      var sample=lines.filter(function(p){return p[0]&&p[1]}).slice(0,40);
      for(var nn=Math.max(2,indent-3);nn<=indent+3;nn++){
        var Ds=SPW.map(function(r){return (nn-1)*r[0]}), Da=SPW.map(function(r,f){return RT[f]-nn*r[0]}), tot=0;
        sample.forEach(function(p){ tot+=alignFit(norm(p[0]),RT,Ds,true).w+alignFit(norm(p[1]),RT,Da,false).w; });
        if(tot<bestS){ bestS=tot; bestN=nn; }
      }
      HP=keepHP; indent=bestN;
      ADS=SPW.map(function(r){return (indent-1)*r[0]}); ADA=SPW.map(function(r,f){return RT[f]-indent*r[0]});
      poemEl.style.setProperty('--off',(indent*measure(' '))+'px');
    }
    poemEl.classList.toggle('guides',align);
    poemEl.style.setProperty('--gD',(indent*measure(' '))+'px'); poemEl.style.setProperty('--gT',target+'px');
    for(var li=0;li<lines.length;li++){
      if(li && li%8===0){
        $('#stats').textContent='جارٍ الضبط… '+Math.round(li*100/lines.length)+'٪';
        await new Promise(function(r){ setTimeout(r,0); });
        if(my!==seq) return;
      }
      var p=lines[li];
      var row=document.createElement('div'); row.className='bayt'+(stag?' stag':'');
      var a=half(p[0],target,fine,p[1]?ADS:null), b=half(p[1],target,fine,p[0]?ADA:null);
      p.forEach(function(h){ if(h){ var s=(target-measure(norm(h)))/target; if(s>maxStretch) maxStretch=s; } });
      row.appendChild(a.el); row.appendChild(b.el); poemEl.appendChild(row);
      if(stag){ outLines.push(a.text); if(b.text){ if(hg) outLines.push(''); outLines.push(' '.repeat(indent)+b.text); } }
      else outLines.push(a.text+(b.text?'    '+b.text:''));
      if(every && (li+1)%every===0 && li<lines.length-1){ outLines.push(''); row.classList.add('gap'); }
    }
    outEl.value=outLines.join('\n');
    $('#stats').textContent='عدد الأبيات: '+lines.length+'  •  أكبر مدّ أُضيف إلى شطر: '+Math.round(maxStretch*100)+'٪ من عرضه'
      +(useModel?(robust?'  •  أكبر فرق متوقع بين الخطوط: ':'  •  أكبر انحراف: ')+(Math.round(maxErr*1000)/10)+'٪':'')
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
  $('#robust').addEventListener('change',run);
  $('#gap').addEventListener('change',run);
  $('#align').addEventListener('change',run);
  $('#bal').addEventListener('change',run);
  $('#off').addEventListener('input',later);
  $('#rails').addEventListener('change',function(){ poemEl.classList.toggle('rails',this.checked); });
  // لصق ومسح بأزرار، لأن قائمة اللصق في أندرويد قد لا تظهر بعد «تحديد الكل» والمسح
  var undoText=null, undoTimer=null;
  function setSrc(v){ src.value=v; run(); }
  $('#paste').addEventListener('click',async function(){
    var t='';
    if(window.AndroidBridge && AndroidBridge.paste){ try{ t=AndroidBridge.paste()||''; }catch(e){} }
    else if(navigator.clipboard && navigator.clipboard.readText){ try{ t=await navigator.clipboard.readText(); }catch(e){} }
    if(!t){ src.focus(); $('#stats').textContent='الحافظة فارغة، أو لم يُسمح بقراءتها. اضغط مطولًا داخل الخانة واختر «لصق».'; return; }
    undoText=src.value; setSrc(t);
  });
  $('#clear').addEventListener('click',function(){
    var b=$('#clear');
    if(undoText!==null && b.dataset.undo){ setSrc(undoText); undoText=null; delete b.dataset.undo; b.textContent='🗑️ مسح'; clearTimeout(undoTimer); return; }
    if(!src.value) return;
    undoText=src.value; setSrc(''); b.dataset.undo='1'; b.textContent='↩️ تراجع';
    clearTimeout(undoTimer); undoTimer=setTimeout(function(){ delete b.dataset.undo; b.textContent='🗑️ مسح'; },6000);
  });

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

(function(){
  var root=document.documentElement, sws=document.querySelectorAll('.sw');
  function set(t){ root.dataset.theme=t; try{ localStorage.setItem('kp-theme',t); }catch(e){}
    sws.forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.t===t); }); }
  var t='night'; try{ t=localStorage.getItem('kp-theme')||t; }catch(e){}
  set(t); sws.forEach(function(b){ b.addEventListener('click',function(){ set(b.dataset.t); }); });
})();
