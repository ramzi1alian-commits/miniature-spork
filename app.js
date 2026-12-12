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
  var WC={}, SPW=null, PROP=true, CAP=Infinity, capBreak=0;
  function wW(w,fi){ var k=fi+'|'+w, v=WC[k]; if(v===undefined) v=WC[k]=mwF(w,FL[fi]); return v; }
  function hemiW(h,fi){ var ws=h.split(' '), t=0; for(var i=0;i<ws.length;i++) t+=wW(ws[i],fi); return t+(ws.length-1)*SPW[fi][0]; }
  function wordStr(w,c){ var s=''; for(var i=0;i<w.length;i++){ if(c[i]) s+='ـ'.repeat(c[i]); s+=w[i]; } return s; }
  function robustFit(text,T){
    var words=text.split(' '), gaps=words.length-1, F=FL.length;
    var cs=words.map(cands), cnt=words.map(function(){return {}}), ptr=words.map(function(){return 0});
    var order=words.map(function(_,i){return i}).filter(function(i){return cs[i].length})
      .sort(function(a,b){return words[b].length-words[a].length});
    var nat0=words.map(function(w){ return wW(w,0); });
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
      var i=order[n%order.length];
      if(PROP){
        // الكلمة الأضيق تُمدّ أولًا، ولا تُمدّ كلمة إن كانت ستتجاوز عرض أطول كلمة في الشطر
        var kw=wW('ـ',0), bR=Infinity, bI=-1, bA=Infinity, bAI=i;
        for(var oi=0;oi<order.length;oi++){ var ix=order[oi], cw=ww[ix][0];
          if(cw<bA-1e-6){ bA=cw; bAI=ix; }
          if(cw+kw<=CAP+kw*0.5 && cw<bR-1e-6){ bR=cw; bI=ix; } }
        i=bI>=0?bI:bAI;   // إن لم يبقَ إلا التجاوز فتُمدّ الأضيق (حاجة اضطرارية)
      }
      var c=cs[i][ptr[i]++ % cs[i].length];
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

  // محاذاة متعددة المستطيلات: cuts = [{c:[عرض تراكمي لكل خط], inc:هل تدخل المسافة في الحدّ}]
  // inc=true: تبدأ كلمة عند الحدّ. inc=false: تنتهي كلمة عند الحدّ (آخر حدّ في العجز).
  function alignCore(text,T,cuts){
    var words=text.split(' '), n=words.length, M=cuts.length, F=FL.length, nq=HP?RSP.length:1, all=[];
    if(!M||n<M+1){ var r0=robustFit(text,T); return {text:r0.text,err:r0.err,w:1}; }
    var pre=[0]; for(var a=0;a<n;a++) pre.push(pre[a]+wW(words[a],0));
    function nat(x,y){ return pre[y]-pre[x]+(y-x-1)*SPW[0][0]; }
    function wt(e){ var q=Math.abs(e); return e>0?q*1.5:q; }
    function rec(ci,st,used,parts,m0,real0,strs){
      var cut=cuts[ci], last=ci===M-1;
      for(var k=st+1;k<=n-(M-ci);k++){
        var tgt=[], ok=true;
        for(var f=0;f<F;f++){ tgt.push(cut.c[f]-used[f]-(cut.inc?SPW[f][0]:0)); if(tgt[f]<=0) ok=false; }
        if(!ok) continue;
        var nt=nat(st,k); if(nt>tgt[0]*1.03||nt<tgt[0]*0.55) continue;
        var r=robustFit(words.slice(st,k).join(' '),tgt), u1=[], sg=(r.tot[0]-nt)/nt;
        for(var f1=0;f1<F;f1++) u1.push(used[f1]+r.tot[f1]);
        var eB=0, rl=real0, u2=u1, sep='';
        if(cut.inc){
          var bq=0, bv=Infinity;
          for(var q=0;q<nq;q++){ var v=0; for(var f2=0;f2<F;f2++) v=Math.max(v,wt((u1[f2]+SPW[f2][q]-cut.c[f2])/T[f2])); if(v<bv){bv=v;bq=q;} }
          eB=bv; sep=RSP[bq]; u2=u1.map(function(x,f3){return x+SPW[f3][bq]});
          rl=Math.max(rl,bv);
        } else { for(var f4=0;f4<F;f4++){ eB=Math.max(eB,wt((u1[f4]-cut.c[f4])/T[f4])); rl=Math.max(rl,Math.abs(u1[f4]-cut.c[f4])/T[f4]); } }
        var mm=Math.max(m0,eB), st2=strs.concat([sg]);
        if(!last){ rec(ci+1,k,u2,parts.concat([r.text+sep]),mm,rl,st2); continue; }
        var tail=words.slice(k).join(' '), tn=nat(k,n), qs=cut.inc?[-1]:null, bestC=null;
        if(!qs){ qs=[]; for(var z=0;z<nq;z++) qs.push(z); }
        for(var zi=0;zi<qs.length;zi++){
          var zq=qs[zi], S=[], ok2=true, base=cut.inc?u2:u1.map(function(x,f5){return x+SPW[f5][zq]});
          for(var f6=0;f6<F;f6++){ S.push(T[f6]-base[f6]); if(S[f6]<=0) ok2=false; }
          if(!ok2) continue;
          var rt=robustFit(tail,S), eE=0, rr=rl;
          for(var f7=0;f7<F;f7++){ var e=(base[f7]+rt.tot[f7]-T[f7])/T[f7]; eE=Math.max(eE,2*wt(e)); rr=Math.max(rr,Math.abs(e)); }
          var sg2=(rt.tot[0]-tn)/tn, all2=st2.concat([sg2]);
          var imb=Math.max.apply(null,all2)-Math.min.apply(null,all2)+(Math.min.apply(null,all2)<0?1:0);
          var c={text:parts.join('')+r.text+sep+(cut.inc?'':RSP[zq])+rt.text,err:rr,w:Math.max(mm,eE),imb:imb};
          if(!bestC||c.w<bestC.w) bestC=c;
        }
        if(bestC) all.push(bestC);
      }
    }
    rec(0,0,T.map(function(){return 0}),[],0,0,[]);
    if(!all.length){ var r1=robustFit(text,T); return {text:r1.text,err:r1.err,w:1}; }
    var minW=Math.min.apply(null,all.map(function(c){return c.w}));
    var pool=all.filter(function(c){ return c.w<=minW+(BAL?0.0025:0); });
    pool.sort(function(x,y){ return (x.imb-y.imb)||(x.w-y.w); });
    return pool[0];
  }

  var BELOW=false, TH=0.02, partial=0;
  // نقبل المحاذاة فقط إن بقيت نهاية الشطر دقيقة (أقل من 2٪). وفي وضع الأعمدة نُسقط بعض الحدود (يندمج عمودان)
  // قبل أن نتخلى عن المحاذاة، فنحافظ دائمًا على نهاية الشطر مستقيمة.
  function alignMulti(text,T,cuts){
    var r=alignCore(text,T,cuts), M=cuts.length;
    if(r.w<TH) return r;
    if(BELOW&&M>=2){
      for(var drop=1;drop<=Math.min(3,M-1);drop++){
        var best=null;
        (function pick(start,chosen){
          if(chosen.length===drop){ var sub=cuts.filter(function(_,k){return chosen.indexOf(k)<0}), c=alignCore(text,T,sub); if(c.w<TH&&(!best||c.w<best.w)) best=c; return; }
          for(var k=start;k<M;k++) pick(k+1,chosen.concat([k]));
        })(0,[]);
        if(best){ best.partial=true; return best; }
      }
    }
    var p=robustFit(text,T); return {text:p.text,err:p.err,w:1};
  }
  var RT=null, maxErr=0, miss=0, ADS=null, ADA=null, BAL=true;
  function half(txt,target,fine,al){
    var el=document.createElement('span'); el.className='half'; el.style.width=target+'px';
    if(!txt){ return {el:el,text:''}; }
    if(RT){ var nt=txt.split(/\s+/).filter(Boolean).join(' ');
      CAP=Math.max.apply(null,nt.split(' ').map(function(w){return wW(w,0)}));
      var rr=(al&&al.length)?alignMulti(nt,RT,al):robustFit(nt,RT); el.textContent=rr.text; if(rr.err>maxErr) maxErr=rr.err;
      if(PROP){ var kw2=wW('ـ',0); rr.text.split(/[ \u2000-\u200A]+/).forEach(function(w){ if(w&&wW(w,0)>CAP+kw2*0.5) capBreak++; }); } if(al&&al.length){ if(rr.w>=1) miss++; else if(rr.partial) partial++; } return {el:el,text:rr.text}; }
    var r=fit(txt,target); el.textContent=r.text;
    if(fine && r.gaps>0 && r.width<target) el.style.wordSpacing=((target-r.width)/r.gaps)+'px';
    return {el:el,text:r.text};
  }

  var seq=0, KW=0, CAL=1, HP=true, SPS=[' ','\u2006','\u2009','\u200A','\u2005','\u2004','\u2002'];
  function mw(t){ var k=(t.match(/ـ/g)||[]).length; return measure(t)+k*KW*(CAL-1); }
  function syncNm(lay){
    var sel=$('#nm'), want=lay==='below'?'b':'s'; if(sel.dataset.m===want) return;
    var prev=+sel.value||1, names=['','مستطيل واحد','مستطيلان','ثلاثة مستطيلات','4 مستطيلات','5 مستطيلات','6 مستطيلات'], cols=['','','عمودان','3 أعمدة','4 أعمدة','5 أعمدة','6 أعمدة'];
    var lo=want==='b'?2:1, hi=want==='b'?6:3, h='';
    for(var v=lo;v<=hi;v++) h+='<option value="'+v+'">'+(want==='b'?cols[v]:names[v])+'</option>';
    sel.innerHTML=h; sel.dataset.m=want; sel.value=String(Math.max(lo,Math.min(hi,prev)));
    $('#nmL').textContent=want==='b'?'عدد الأعمدة (حتى 6)':'عدد المستطيلات في المنتصف';
  }
  async function run(){
    var my=++seq;
    var fam=$('#font').value, size=+$('#size').value;
    $('#sizeV').textContent=size;
    var sys=fam==='sans-serif';
    if(!sys){ try{ await document.fonts.load(size+'px "'+fam+'"','بسم الله'); }catch(e){} }
    var robust=$('#robust').checked, lay=$('#layout').value, align=$('#align').checked&&lay!=='side', useModel=robust||align;
    $('#align').disabled=lay==='side';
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
    maxErr=0; miss=0; capBreak=0; partial=0;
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
    BELOW=lay==='below'; syncNm(lay); PROP=$('#prop').checked;
    var NM=+$('#nm').value||1; $('#nm').disabled=!align;
    var guides=[], FR=[]; for(var fi=1;fi<NM;fi++) FR.push(fi/NM);
    function cutsFor(kind,nn,fr){
      var out=[], below=lay==='below', P=[0].concat(fr);
      var Dv=below?RT.map(function(){return 0}):SPW.map(function(r){return nn*r[0]}), mid=RT.map(function(t,f){return t-Dv[f]});
      if(kind==='S'){ for(var j=below?1:0;j<P.length;j++) out.push({c:Dv.map(function(d,f){return d+mid[f]*P[j]}),inc:true}); }
      else if(below){ return cutsFor('S',nn,fr); }
      else { for(var j2=1;j2<P.length;j2++) out.push({c:mid.map(function(m){return m*P[j2]}),inc:true}); out.push({c:mid.slice(),inc:false}); }
      return out;
    }
    if(align){
      var keepHP=HP; HP=false;
      var step=Math.max(1,Math.ceil(lines.length/10)), sample=lines.filter(function(p){return p[0]&&p[1]}).filter(function(_,ix){return ix%step===0}).slice(0,NM>3?5:10);
      function cost(nn,fr){ var cs=cutsFor('S',nn,fr), ca=cutsFor('A',nn,fr), t=0; sample.forEach(function(p){ t+=alignMulti(norm(p[0]),RT,cs).w+alignMulti(norm(p[1]),RT,ca).w; }); return t; }
      if(lay==='stag'){
        // اختيار إزاحة قريبة مما اخترته تسمح بأفضل محاذاة لكل الأبيات
        var bestN=indent, bestS=Infinity;
        for(var nn=Math.max(2,indent-2);nn<=indent+2;nn++){ var c0=cost(nn,FR); if(c0<bestS){ bestS=c0; bestN=nn; } }
        indent=bestN; poemEl.style.setProperty('--off',(indent*measure(' '))+'px');
      }
      // «متساوية تمامًا»: الحدود الداخلية على مسافات متساوية. وإلا تُختار مواضع تناسب الأبيات أكثر
      for(var jj=0;!$('#eq').checked&&NM<=3&&jj<FR.length;jj++){
        var lo=(jj?FR[jj-1]:0)+0.12, hi=(jj<FR.length-1?FR[jj+1]:1)-0.12, bv=Infinity, bf=FR[jj], base=FR[jj];
        for(var d=-0.16;d<=0.161;d+=0.04){ var cand=base+d; if(cand<lo||cand>hi) continue; FR[jj]=cand; var cc=cost(indent,FR)+Math.abs(d)*0.2; if(cc<bv){ bv=cc; bf=cand; } }
        FR[jj]=bf;
      }
      HP=keepHP;
      ADS=cutsFor('S',indent,FR); ADA=cutsFor('A',indent,FR);
      var spd=measure(' '), Dpx=lay==='stag'?indent*spd:0;
      if(lay==='stag') guides.push(Dpx);
      FR.forEach(function(x){ guides.push(Dpx+(target-Dpx)*x); });
      if(lay==='stag') guides.push(target);
    }
    poemEl.classList.toggle('guides',align);
    poemEl.style.setProperty('--guides',guides.map(function(x){ return 'linear-gradient(var(--paper-line),var(--paper-line)) no-repeat right '+x.toFixed(1)+'px top/1.5px 100%'; }).join(',')||'none');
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
      +(PROP&&capBreak?'  •  '+capBreak+' كلمة تجاوزت عرض أطول كلمة اضطرارًا':'')
      +(align&&partial?'  •  اندمجت أعمدة في '+partial+' شطرًا':'')
      +(align&&miss?'  •  تعذّرت محاذاة '+miss+' شطرًا'+(NM>1?' (جرّب عددًا أقل من المستطيلات)':' (كلمة قصيرة لا تمتد بجمال)'):'')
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
  $('#nm').addEventListener('change',run);
  $('#eq').addEventListener('change',run);
  $('#prop').addEventListener('change',run);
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
