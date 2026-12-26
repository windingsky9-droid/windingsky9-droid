/* War Table engine. The same rules and search as the Arena (play/chess.html), so both boards play the same chess.
   Loaded twice: once by the page for the rules, once inside a Web Worker for thinking. */
var START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
var FILES='abcdefgh';
function sqName(i){return FILES[i&7]+((i>>3)+1)}
function sqIdx(s){return (s.charCodeAt(0)-97)+(s.charCodeAt(1)-49)*8}
function colorOf(p){return p?(p===p.toUpperCase()?'w':'b'):null}
var N_OFF=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]],K_OFF=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
var B_DIR=[[1,1],[1,-1],[-1,1],[-1,-1]],R_DIR=[[1,0],[-1,0],[0,1],[0,-1]],Q_DIR=B_DIR.concat(R_DIR);
var VALS={p:100,n:320,b:330,r:500,q:900,k:0};
function Chess(fen){this.load(fen||START)}
Chess.prototype.load=function(fen){var a=fen.trim().split(/\s+/);this.b=new Array(64).fill(null);var r=7,f=0;
  for(var i=0;i<a[0].length;i++){var c=a[0][i];if(c==='/'){r--;f=0}else if(c>='1'&&c<='8')f+=+c;else{this.b[r*8+f]=c;f++}}
  this.turn=a[1]||'w';this.cast=(a[2]&&a[2]!=='-')?a[2]:'';this.ep=(a[3]&&a[3]!=='-')?sqIdx(a[3]):-1;this.half=+a[4]||0;this.full=+a[5]||1;this.hist=[];this.keys=[this.key()]};
Chess.prototype.fen=function(){var s='';for(var r=7;r>=0;r--){var e=0;for(var f=0;f<8;f++){var p=this.b[r*8+f];if(!p)e++;else{if(e){s+=e;e=0}s+=p}}if(e)s+=e;if(r)s+='/'}
  return s+' '+this.turn+' '+(this.cast||'-')+' '+(this.ep>=0?sqName(this.ep):'-')+' '+this.half+' '+this.full};
Chess.prototype.key=function(){var f=this.fen().split(' '),ep=f[3];
  if(ep!=='-'){var ok=false,ms=this.moves();for(var i=0;i<ms.length;i++)if(ms[i].flag==='e'){ok=true;break}if(!ok)ep='-'}  // FIDE: same position means same possible moves
  return f[0]+' '+f[1]+' '+f[2]+' '+ep};
Chess.prototype.clone=function(){var c=new Chess(this.fen());c.keys=this.keys.slice();return c};
Chess.prototype.attacked=function(sq,by){var b=this.b,f=sq&7,r=sq>>3,i,ff,rr,p;
  var pr=by==='w'?r-1:r+1,pp=by==='w'?'P':'p';
  if(pr>=0&&pr<8){if(f>0&&b[pr*8+f-1]===pp)return true;if(f<7&&b[pr*8+f+1]===pp)return true}
  var nn=by==='w'?'N':'n',kk=by==='w'?'K':'k';
  for(i=0;i<8;i++){ff=f+N_OFF[i][0];rr=r+N_OFF[i][1];if(ff>=0&&ff<8&&rr>=0&&rr<8&&b[rr*8+ff]===nn)return true}
  for(i=0;i<8;i++){ff=f+K_OFF[i][0];rr=r+K_OFF[i][1];if(ff>=0&&ff<8&&rr>=0&&rr<8&&b[rr*8+ff]===kk)return true}
  var bq=by==='w'?'BQ':'bq',rq=by==='w'?'RQ':'rq';
  for(i=0;i<4;i++){ff=f+B_DIR[i][0];rr=r+B_DIR[i][1];while(ff>=0&&ff<8&&rr>=0&&rr<8){p=b[rr*8+ff];if(p){if(p===bq[0]||p===bq[1])return true;break}ff+=B_DIR[i][0];rr+=B_DIR[i][1]}}
  for(i=0;i<4;i++){ff=f+R_DIR[i][0];rr=r+R_DIR[i][1];while(ff>=0&&ff<8&&rr>=0&&rr<8){p=b[rr*8+ff];if(p){if(p===rq[0]||p===rq[1])return true;break}ff+=R_DIR[i][0];rr+=R_DIR[i][1]}}
  return false};
Chess.prototype.kingSq=function(c){return this.b.indexOf(c==='w'?'K':'k')};
Chess.prototype.inCheck=function(c){c=c||this.turn;var k=this.kingSq(c);return k>=0&&this.attacked(k,c==='w'?'b':'w')};
Chess.prototype.pseudo=function(capsOnly){var b=this.b,us=this.turn,them=us==='w'?'b':'w',out=[],self=this;
  function add(from,to,flag,promo){out.push({from:from,to:to,piece:b[from],cap:flag==='e'?(us==='w'?'p':'P'):b[to],flag:flag,promo:promo||null})}
  for(var s=0;s<64;s++){var p=b[s];if(!p||colorOf(p)!==us)continue;var t=p.toLowerCase(),f=s&7,r=s>>3,i,ff,rr,t2,q;
    if(t==='p'){var dir=us==='w'?1:-1,start=us==='w'?1:6,last=us==='w'?7:0,r1=r+dir;
      if(r1>=0&&r1<8){var one=r1*8+f;
        if(!capsOnly&&!b[one]){if(r1===last){add(s,one,'p','q');add(s,one,'p','r');add(s,one,'p','b');add(s,one,'p','n')}else{add(s,one,'n');var r2=r+2*dir;if(r===start&&!b[r2*8+f])add(s,r2*8+f,'b')}}
        else if(capsOnly&&!b[one]&&r1===last)add(s,one,'p','q');
        for(var df=-1;df<=1;df+=2){ff=f+df;if(ff<0||ff>7)continue;t2=r1*8+ff;
          if(b[t2]&&colorOf(b[t2])===them){if(r1===last){add(s,t2,'c','q');if(!capsOnly){add(s,t2,'c','r');add(s,t2,'c','b');add(s,t2,'c','n')}}else add(s,t2,'c')}
          else if(t2===this.ep)add(s,t2,'e')}}}
    else if(t==='n'||t==='k'){var offs=t==='n'?N_OFF:K_OFF;for(i=0;i<8;i++){ff=f+offs[i][0];rr=r+offs[i][1];if(ff<0||ff>7||rr<0||rr>7)continue;t2=rr*8+ff;q=b[t2];if(!q){if(!capsOnly)add(s,t2,'n')}else if(colorOf(q)===them)add(s,t2,'c')}
      if(t==='k'&&!capsOnly){var rank=us==='w'?0:7,K=us==='w'?'K':'k',Qc=us==='w'?'Q':'q',R=us==='w'?'R':'r';
        if(s===rank*8+4&&!self.inCheck(us)){
          if(self.cast.indexOf(K)>=0&&!b[rank*8+5]&&!b[rank*8+6]&&b[rank*8+7]===R&&!self.attacked(rank*8+5,them)&&!self.attacked(rank*8+6,them))add(s,rank*8+6,'k');
          if(self.cast.indexOf(Qc)>=0&&!b[rank*8+3]&&!b[rank*8+2]&&!b[rank*8+1]&&b[rank*8]===R&&!self.attacked(rank*8+3,them)&&!self.attacked(rank*8+2,them))add(s,rank*8+2,'q')}}}
    else{var dirs=t==='b'?B_DIR:t==='r'?R_DIR:Q_DIR;for(i=0;i<dirs.length;i++){ff=f+dirs[i][0];rr=r+dirs[i][1];while(ff>=0&&ff<8&&rr>=0&&rr<8){t2=rr*8+ff;q=b[t2];if(!q){if(!capsOnly)add(s,t2,'n')}else{if(colorOf(q)===them)add(s,t2,'c');break}ff+=dirs[i][0];rr+=dirs[i][1]}}}}
  return out};
Chess.prototype.make=function(m){var b=this.b,us=this.turn;this.hist.push({m:m,cast:this.cast,ep:this.ep,half:this.half,full:this.full});
  b[m.to]=m.promo?(us==='w'?m.promo.toUpperCase():m.promo):m.piece;b[m.from]=null;
  if(m.flag==='e')b[m.to+(us==='w'?-8:8)]=null;
  if(m.flag==='k'){var r=m.from>>3;b[r*8+5]=b[r*8+7];b[r*8+7]=null}
  if(m.flag==='q'){var r2=m.from>>3;b[r2*8+3]=b[r2*8];b[r2*8]=null}
  var c=this.cast;if(c){if(m.piece==='K')c=c.replace('K','').replace('Q','');if(m.piece==='k')c=c.replace('k','').replace('q','');
    if(m.from===0||m.to===0)c=c.replace('Q','');if(m.from===7||m.to===7)c=c.replace('K','');if(m.from===56||m.to===56)c=c.replace('q','');if(m.from===63||m.to===63)c=c.replace('k','');this.cast=c}
  this.ep=m.flag==='b'?(m.from+m.to)/2:-1;this.half=(m.piece==='P'||m.piece==='p'||m.cap)?0:this.half+1;if(us==='b')this.full++;this.turn=us==='w'?'b':'w'};
Chess.prototype.unmake=function(){var h=this.hist.pop(),m=h.m,b=this.b,us=this.turn==='w'?'b':'w';
  b[m.from]=m.piece;b[m.to]=m.flag==='e'?null:m.cap;if(m.flag==='e')b[m.to+(us==='w'?-8:8)]=m.cap;
  if(m.flag==='k'){var r=m.from>>3;b[r*8+7]=b[r*8+5];b[r*8+5]=null}
  if(m.flag==='q'){var r2=m.from>>3;b[r2*8]=b[r2*8+3];b[r2*8+3]=null}
  this.cast=h.cast;this.ep=h.ep;this.half=h.half;this.full=h.full;this.turn=us};
Chess.prototype.moves=function(capsOnly){var us=this.turn,out=[],ps=this.pseudo(capsOnly);for(var i=0;i<ps.length;i++){this.make(ps[i]);if(!this.inCheck(us))out.push(ps[i]);this.unmake()}return out};
Chess.prototype.suffix=function(m){this.make(m);var s='';if(this.inCheck())s=this.moves().length?'+':'#';this.unmake();return s};
Chess.prototype.san=function(m){if(m.flag==='k')return 'O-O'+this.suffix(m);if(m.flag==='q')return 'O-O-O'+this.suffix(m);
  var t=m.piece.toLowerCase(),s='';
  if(t==='p'){if(m.cap)s=FILES[m.from&7]+'x';s+=sqName(m.to);if(m.promo)s+='='+m.promo.toUpperCase()}
  else{s=t.toUpperCase();var o=this.moves().filter(function(x){return x.piece===m.piece&&x.to===m.to&&x.from!==m.from});
    if(o.length){var sf=o.some(function(x){return (x.from&7)===(m.from&7)}),sr=o.some(function(x){return (x.from>>3)===(m.from>>3)});s+=!sf?FILES[m.from&7]:(!sr?String((m.from>>3)+1):sqName(m.from))}
    if(m.cap)s+='x';s+=sqName(m.to)}
  return s+this.suffix(m)};
Chess.prototype.play=function(m){m.san=this.san(m);this.make(m);this.keys.push(this.key());return m};
Chess.prototype.undo=function(){if(!this.hist.length)return null;this.keys.pop();var m=this.hist[this.hist.length-1].m;this.unmake();return m};
Chess.prototype.insufficient=function(){var ps=[],bs=[];for(var i=0;i<64;i++){var p=this.b[i];if(p&&p!=='K'&&p!=='k'){ps.push(p);if(p==='b'||p==='B')bs.push(((i&7)+(i>>3))&1)}}
  if(!ps.length)return true;if(ps.length===1&&'nNbB'.indexOf(ps[0])>=0)return true;if(ps.length===bs.length){return bs.every(function(c){return c===bs[0]})}return false};
Chess.prototype.status=function(){if(!this.moves().length)return this.inCheck()?'checkmate':'stalemate';if(this.half>=100)return 'fifty';if(this.insufficient())return 'insufficient';
  var k=this.keys[this.keys.length-1],n=0;for(var i=0;i<this.keys.length;i++)if(this.keys[i]===k)n++;return n>=3?'repetition':null};
Chess.prototype.fromUci=function(u){var f=sqIdx(u.slice(0,2)),t=sqIdx(u.slice(2,4)),pr=u[4]||null,ms=this.moves();for(var i=0;i<ms.length;i++){var m=ms[i];if(m.from===f&&m.to===t&&(m.promo||null)===(pr||(m.promo?'q':null)))return m}return null};
function toUci(m){return sqName(m.from)+sqName(m.to)+(m.promo||'')}
// --- search: alpha-beta + quiescence + piece-square tables ---
var PST={p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
 n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
 b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
 r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
 q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
 k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20],
 e:[-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50]};
function evaluate(pos){var b=pos.b,s=0,mat=0,i,p,t;for(i=0;i<64;i++){p=b[i];if(p&&p!=='K'&&p!=='k'&&p!=='P'&&p!=='p')mat+=VALS[p.toLowerCase()]}
  var end=mat<=2600;for(i=0;i<64;i++){p=b[i];if(!p)continue;t=p.toLowerCase();var w=p!==t,r=i>>3,f=i&7,idx=w?(7-r)*8+f:r*8+f,tb=t==='k'&&end?PST.e:PST[t];var v=VALS[t]+tb[idx];s+=w?v:-v}
  return pos.turn==='w'?s:-s}
function orderMoves(ms,best){for(var i=0;i<ms.length;i++){var m=ms[i];m._o=(best&&m.from===best.from&&m.to===best.to?1e6:0)+(m.cap?1e4+10*VALS[m.cap.toLowerCase()]-VALS[m.piece.toLowerCase()]/10:0)+(m.promo?8e3:0)}ms.sort(function(a,b){return b._o-a._o})}
function quiesce(pos,a,b,ctx,d){ctx.nodes++;var sp=evaluate(pos);if(sp>=b)return b;if(sp>a)a=sp;if(d>6)return a;var ms=pos.moves(true);orderMoves(ms);
  for(var i=0;i<ms.length;i++){pos.make(ms[i]);var sc=-quiesce(pos,-b,-a,ctx,d+1);pos.unmake();if(sc>=b)return b;if(sc>a)a=sc}return a}
function negamax(pos,depth,a,b,ply,ctx){if(ctx.stop)return 0;if((++ctx.nodes&1023)===0&&Date.now()>ctx.deadline){ctx.stop=true;return 0}
  if(depth<=0)return ctx.q?quiesce(pos,a,b,ctx,0):evaluate(pos);var ms=pos.moves();if(!ms.length)return pos.inCheck()?-30000+ply:0;if(ply&&pos.half>=100)return 0;
  orderMoves(ms,ply===0?ctx.best:null);var best=-1e9;for(var i=0;i<ms.length;i++){pos.make(ms[i]);var sc=-negamax(pos,depth-1+(pos.inCheck()&&depth<2?1:0),-b,-a,ply+1,ctx);pos.unmake();if(ctx.stop)return 0;
    if(ply===0){ms[i]._s=sc}if(sc>best){best=sc;if(ply===0){ctx.cur=ms[i]}}if(sc>a)a=sc;if(a>=b)break}if(ply===0)ctx.rootMoves=ms;return best}
function analyse(pos,o){var ctx={nodes:0,deadline:Date.now()+(o.time||1000),stop:false,best:null,q:o.q!==false},res={move:null,score:0,depth:0,scores:null};
  for(var d=1;d<=(o.depth||4);d++){ctx.stop=false;ctx.cur=null;var sc=negamax(pos,d,-1e9,1e9,0,ctx);if(ctx.stop&&d>1)break;if(ctx.cur){res.move=ctx.cur;res.score=sc;res.depth=d;ctx.best=ctx.cur;res.scores=(ctx.rootMoves||[]).map(function(m){return [toUci(m),m._s]})}}
  return res}
var BOOK={'':['e2e4','d2d4','c2c4','g1f3','e2e4','d2d4'],'e2e4':['e7e5','c7c5','e7e6','c7c6','e7e5'],'d2d4':['d7d5','g8f6','d7d5'],'c2c4':['e7e5','g8f6'],'g1f3':['d7d5','g8f6'],
 'e2e4 e7e5':['g1f3','f1c4','b1c3'],'e2e4 c7c5':['g1f3','b1c3'],'d2d4 d7d5':['c2c4','g1f3','c1f4'],'d2d4 g8f6':['c2c4','g1f3'],'e2e4 e7e6':['d2d4'],'e2e4 c7c6':['d2d4'],'e2e4 e7e5 g1f3':['b8c6','g8f6'],'e2e4 e7e5 f1c4':['g8f6','b8c6']};
function think(pos,level,line){var L=[null,{d:1,t:300,noise:220,rand:.3},{d:2,t:500,noise:70,rand:.06},{d:3,t:1200,noise:18,rand:0},{d:4,t:2200,noise:0,rand:0},{d:6,t:3800,noise:0,rand:0}][level||3];
  if(line!==undefined&&BOOK[line]&&Math.random()<.85){var opts=BOOK[line].map(function(u){return pos.fromUci(u)}).filter(Boolean);if(opts.length){var bm=opts[Math.floor(Math.random()*opts.length)];return {move:bm,score:0,depth:0,book:true}}}
  var ms=pos.moves();if(!ms.length)return {move:null,score:0,depth:0};if(L.rand&&Math.random()<L.rand)return {move:ms[Math.floor(Math.random()*ms.length)],score:0,depth:0};
  var r=analyse(pos,{depth:L.d,time:L.t,q:level>=3});if(L.noise&&r.scores&&r.scores.length>1){var best=null,bs=-1e9;r.scores.forEach(function(x){var v=x[1]+(Math.random()*2-1)*L.noise;if(v>bs){bs=v;best=x[0]}});var mv=pos.fromUci(best);if(mv)r.move=mv}
  return r}
var WarEngine={Chess:Chess,sqName:sqName,sqIdx:sqIdx,colorOf:colorOf,toUci:toUci,analyse:analyse,think:think,VALS:VALS,START:START};
if(typeof document==='undefined'&&typeof postMessage==='function'&&typeof module==='undefined'){
  self.onmessage=function(e){var d=e.data,p=new Chess(d.fen);if(d.keys)p.keys=d.keys;
    if(d.kind==='think'){var r=think(p,d.level,d.line);self.postMessage({id:d.id,uci:r.move?toUci(r.move):null,score:r.score,depth:r.depth,book:!!r.book})}
    else{var a=analyse(p,{depth:d.depth||3,time:d.time||500});self.postMessage({id:d.id,uci:a.move?toUci(a.move):null,score:p.turn==='w'?a.score:-a.score,depth:a.depth})}}}
if(typeof module!=='undefined')module.exports=WarEngine;
