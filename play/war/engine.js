/* War Table engine: the rules of chess, and a brain that thinks in a Web Worker.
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
// where each unit likes to stand
var PST={p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
 n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
 b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
 r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
 q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
 k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20],
 e:[-50,-40,-30,-20,-20,-30,-40,-50,-30,-20,-10,0,0,-10,-20,-30,-30,-10,20,30,30,20,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,30,40,40,30,-10,-30,-30,-10,20,30,30,20,-10,-30,-30,-30,0,0,0,0,-30,-30,-50,-30,-30,-30,-30,-30,-30,-50]};
/* The brain. A second, much faster board (0x88, one byte a square) only for thinking: hash table, principal variation search,
   null move, late move reductions, killers and history, exchange counting, and an evaluation with mobility, pawns and king safety. */
var Fast=(function(){
  var bd=new Uint8Array(128),side=0,cas=0,ep=0,half=0,ks=new Uint8Array(16),h1=0,h2=0,mg=0,eg=0,ph=0,sp=0,gp=0,nodes=0,stop=false,dead=0;
  var U=new Int32Array(12*600),R1=new Int32Array(1400),R2=new Int32Array(1400),MV=new Int32Array(130*256),SC=new Int32Array(130*256),MATE=30000;
  var MGV=new Int16Array(2048),EGV=new Int16Array(2048),Z1=new Int32Array(2048),Z2=new Int32Array(2048),C1=new Int32Array(16),C2=new Int32Array(16),E1=new Int32Array(128),E2=new Int32Array(128),S1,S2;
  var VM=[0,88,325,340,480,980,0],VE=[0,108,300,322,525,955,0],SV=[0,100,320,335,500,950,20000],PH=[0,0,1,1,2,4,0],CM=new Uint8Array(128).fill(15);
  CM[0]=13;CM[4]=12;CM[7]=14;CM[112]=7;CM[116]=3;CM[119]=11;
  var KN=[14,18,31,33,-14,-18,-31,-33],KI=[1,-1,16,-16,15,17,-15,-17],DI=[15,17,-15,-17],RO=[1,-1,16,-16],LET=' pnbrqk';
  (function(){var x=0x9E3779B9|0,i,t,r,f;function rnd(){x^=x<<13;x^=x>>>17;x^=x<<5;return x|0}
    for(i=0;i<2048;i++){Z1[i]=rnd();Z2[i]=rnd()}for(i=0;i<16;i++){C1[i]=rnd();C2[i]=rnd()}for(i=0;i<128;i++){E1[i]=rnd();E2[i]=rnd()}E1[0]=E2[0]=0;S1=rnd();S2=rnd();
    var up=[0,0,6,14,28,52,90,0];for(t=1;t<7;t++)for(r=0;r<8;r++)for(f=0;f<8;f++){var k=LET[t],w=(7-r)*8+f,q=r<<4|f,m=VM[t]+PST[k][w],e=VE[t]+(t===1?up[r]:t===6?PST.e[w]:t===4?0:PST[k][w]*.8|0);
      MGV[t<<7|q]=m;EGV[t<<7|q]=e;q=(7-r)<<4|f;MGV[(t|8)<<7|q]=-m;EGV[(t|8)<<7|q]=-e}})();
  var BITS=19,MASK=(1<<BITS)-1,T1=new Int32Array(1<<BITS),T2=new Int32Array(1<<BITS),TM=new Int32Array(1<<BITS),TS=new Int16Array(1<<BITS),TD=new Int8Array(1<<BITS),TF=new Uint8Array(1<<BITS);
  var K1=new Int32Array(130),K2=new Int32Array(130),H=new Int32Array(2048),LMR=[];(function(){for(var d=0;d<64;d++){LMR[d]=new Uint8Array(256);for(var m=1;m<256;m++)LMR[d][m]=d?.6+Math.log(d)*Math.log(m)/2.1:0}})();
  function put(q,p){var i=p<<7|q;bd[q]=p;h1^=Z1[i];h2^=Z2[i];mg+=MGV[i];eg+=EGV[i];ph+=PH[p&7]}
  function lift(q){var p=bd[q],i=p<<7|q;bd[q]=0;h1^=Z1[i];h2^=Z2[i];mg-=MGV[i];eg-=EGV[i];ph-=PH[p&7];return p}
  function setup(f){bd.fill(0);h1=h2=mg=eg=ph=sp=0;var a=f.split(' '),r=7,c=0,i;for(i=0;i<a[0].length;i++){var x=a[0][i];if(x==='/'){r--;c=0}else if(x>='1'&&x<='8')c+=+x;else{var l=x.toLowerCase(),p=LET.indexOf(l)|(x===l?8:0),q=r<<4|c;put(q,p);if((p&7)===6)ks[p&8]=q;c++}}
    side=a[1]==='b'?8:0;if(side){h1^=S1;h2^=S2}cas=0;if(a[2])for(i=0;i<a[2].length;i++)cas|={K:1,Q:2,k:4,q:8}[a[2][i]]||0;h1^=C1[cas];h2^=C2[cas];
    ep=0;if(a[3]&&a[3]!=='-'){var e=a[3].charCodeAt(0)-97|(a[3].charCodeAt(1)-49)<<4,b=side?e+16:e-16,me=1|side;if(!(b+1&0x88)&&bd[b+1]===me||!(b-1&0x88)&&bd[b-1]===me)ep=e}h1^=E1[ep];h2^=E2[ep];half=+a[4]||0}
  function hit(q,by){var i,t,d,p,x=by?16:-16;if(!(q+x+1&0x88)&&bd[q+x+1]===(1|by))return true;if(!(q+x-1&0x88)&&bd[q+x-1]===(1|by))return true;
    for(i=0;i<8;i++){t=q+KN[i];if(!(t&0x88)&&bd[t]===(2|by))return true;t=q+KI[i];if(!(t&0x88)&&bd[t]===(6|by))return true}
    for(i=0;i<4;i++){d=DI[i];t=q+d;while(!(t&0x88)){p=bd[t];if(p){if(p===(3|by)||p===(5|by))return true;break}t+=d}d=RO[i];t=q+d;while(!(t&0x88)){p=bd[t];if(p){if(p===(4|by)||p===(5|by))return true;break}t+=d}}return false}
  /* move = from | to<<7 | promotion<<14 | kind<<17 (1 en passant, 2 castling, 3 double step) */
  function make(m){var a=m&127,b=m>>7&127,pr=m>>14&7,k=m>>17,p=bd[a],c=0;U[sp]=m;U[sp+2]=cas;U[sp+3]=ep;U[sp+4]=half;U[sp+5]=h1;U[sp+6]=h2;U[sp+7]=mg;U[sp+8]=eg;U[sp+9]=ph;U[sp+10]=p;R1[gp]=h1;R2[gp++]=h2;
    h1^=E1[ep]^C1[cas]^S1;h2^=E2[ep]^C2[cas]^S2;ep=0;half++;lift(a);if(k===1){c=lift(side?b+16:b-16)}else if(bd[b])c=lift(b);if(c||(p&7)===1)half=0;put(b,pr?pr|side:p);
    if((p&7)===6)ks[side]=b;if(k===2){if(b>a)put(b-1,lift(b+1));else put(b+1,lift(b-2))}
    if(k===3){var e=1|(side^8);if(!(b+1&0x88)&&bd[b+1]===e||!(b-1&0x88)&&bd[b-1]===e)ep=(a+b)>>1}
    cas&=CM[a]&CM[b];h1^=E1[ep]^C1[cas];h2^=E2[ep]^C2[cas];U[sp+1]=c;sp+=12;side^=8}
  function back(){sp-=12;gp--;side^=8;var m=U[sp],a=m&127,b=m>>7&127,k=m>>17,c=U[sp+1];bd[a]=U[sp+10];bd[b]=0;if(k===1)bd[side?b+16:b-16]=c;else bd[b]=c;if((bd[a]&7)===6)ks[side]=a;
    if(k===2){if(b>a){bd[b+1]=bd[b-1];bd[b-1]=0}else{bd[b-2]=bd[b+1];bd[b+1]=0}}cas=U[sp+2];ep=U[sp+3];half=U[sp+4];h1=U[sp+5];h2=U[sp+6];mg=U[sp+7];eg=U[sp+8];ph=U[sp+9]}
  function pass(){U[sp+3]=ep;U[sp+4]=half;U[sp+5]=h1;U[sp+6]=h2;R1[gp]=h1;R2[gp++]=h2;h1^=E1[ep]^S1;h2^=E2[ep]^S2;ep=0;half=0;side^=8;sp+=12}
  function unpass(){sp-=12;gp--;side^=8;ep=U[sp+3];half=U[sp+4];h1=U[sp+5];h2=U[sp+6]}
  function gen(o,caps){var n=o,q,p,t,i,d,x,me=side,fo=me?-16:16,last=me?0:7,home=me?6:1;
    for(q=0;q<120;q++){if(q&8){q+=7;continue}p=bd[q];if(!p||(p&8)!==me)continue;p&=7;
      if(p===1){t=q+fo;if(!bd[t]){if(t>>4===last){MV[n++]=q|t<<7|5<<14;if(!caps){MV[n++]=q|t<<7|2<<14;MV[n++]=q|t<<7|4<<14;MV[n++]=q|t<<7|3<<14}}else if(!caps){MV[n++]=q|t<<7;if(q>>4===home&&!bd[t+fo])MV[n++]=q|t+fo<<7|3<<17}}
        for(i=-1;i<2;i+=2){d=t+i;if(d&0x88)continue;x=bd[d];if(x&&(x&8)!==me){if(d>>4===last){MV[n++]=q|d<<7|5<<14;if(!caps){MV[n++]=q|d<<7|2<<14;MV[n++]=q|d<<7|4<<14;MV[n++]=q|d<<7|3<<14}}else MV[n++]=q|d<<7}else if(ep&&d===ep)MV[n++]=q|d<<7|1<<17}}
      else if(p===2||p===6){var S=p===2?KN:KI;for(i=0;i<8;i++){t=q+S[i];if(t&0x88)continue;x=bd[t];if(x?(x&8)!==me:!caps)MV[n++]=q|t<<7}
        if(p===6&&!caps){var c=me?cas>>2:cas;if(c&&!hit(q,me^8)){if(c&1&&!bd[q+1]&&!bd[q+2]&&!hit(q+1,me^8))MV[n++]=q|q+2<<7|2<<17;if(c&2&&!bd[q-1]&&!bd[q-2]&&!bd[q-3]&&!hit(q-1,me^8))MV[n++]=q|q-2<<7|2<<17}}}
      else{if(p!==4)for(i=0;i<4;i++){d=DI[i];t=q+d;while(!(t&0x88)){x=bd[t];if(x){if((x&8)!==me)MV[n++]=q|t<<7;break}if(!caps)MV[n++]=q|t<<7;t+=d}}if(p!==3)for(i=0;i<4;i++){d=RO[i];t=q+d;while(!(t&0x88)){x=bd[t];if(x){if((x&8)!==me)MV[n++]=q|t<<7;break}if(!caps)MV[n++]=q|t<<7;t+=d}}}}
    return n}
  /* who wins the exchange on one square */
  var G=new Int32Array(34),LQ=new Int32Array(34),LP=new Int32Array(34);
  function least(q,by){var i,t,d,p,x=by?16:-16,b=-1,v=9;if(!(q+x+1&0x88)&&bd[q+x+1]===(1|by))return q+x+1;if(!(q+x-1&0x88)&&bd[q+x-1]===(1|by))return q+x-1;for(i=0;i<8;i++){t=q+KN[i];if(!(t&0x88)&&bd[t]===(2|by))return t}
    for(i=0;i<8;i++){d=KI[i];t=q+d;var one=true;while(!(t&0x88)){p=bd[t];if(p){if((p&8)===by){p&=7;if(p===5||p===(i<4?4:3)||p===6&&one)if(p<v){v=p;b=t}}break}one=false;t+=d}}return b}
  function trade(m){var to=m>>7&127,s=m&127,d=0,n=0,by=side^8,a=bd[s];G[0]=m>>17===1?100:SV[bd[to]&7];LQ[0]=s;LP[0]=a;n=1;bd[s]=0;for(;;){s=least(to,by);if(s<0)break;d++;G[d]=SV[a&7]-G[d-1];if(G[d]<0&&-G[d-1]<0)break;a=bd[s];LQ[n]=s;LP[n++]=a;bd[s]=0;by^=8}
    while(d>0){G[d-1]=-Math.max(-G[d-1],G[d]);d--}while(n>0){n--;bd[LQ[n]]=LP[n]}return G[0]}
  /* how good is this position for the side to move */
  var PF=new Uint8Array(32),LO=new Int8Array(32),HI=new Int8Array(32),PAS=[0,4,8,18,38,70,115,0],MOB=[0,0,4,4,2,1,0],OFF=[0,0,4,6,7,14,0],ZONE=[0,0,2,2,3,5,0];
  function judge(al,be){var P=ph>24?24:ph,s=(mg*P+eg*(24-P))/24|0,v=side?-s:s;if(v-260>=be||v+260<=al)return v;var q,p,t,i,d,x,c,n,f,r,m=0,e=0,at0=0,at8=0,n0=0,n8=0,b0=0,b8=0;PF.fill(0);LO.fill(9);HI.fill(-1);
    for(q=16;q<112;q++){if(q&8){q+=7;continue}p=bd[q];if((p&7)!==1)continue;i=(p&8)*2+(q&7)+1;r=q>>4;PF[i]++;if(r<LO[i])LO[i]=r;if(r>HI[i])HI[i]=r}
    for(q=0;q<120;q++){if(q&8){q+=7;continue}p=bd[q];if(!p)continue;c=p&8;p&=7;f=(q&7)+1;r=q>>4;var g=c?-1:1,o=c*2,w=16-o,M=0,E=0;
      if(p===1){if(PF[o+f]>1){M-=5;E-=11}if(!PF[o+f-1]&&!PF[o+f+1]){M-=9;E-=11}var ad=c?7-r:r,free=c?LO[w+f]>=r&&LO[w+f-1]>=r&&LO[w+f+1]>=r:HI[w+f]<=r&&HI[w+f-1]<=r&&HI[w+f+1]<=r;
        if(free){M+=PAS[ad]*.4;E+=PAS[ad];t=q+(c?-16:16);if(!bd[t])E+=ad*4;x=ks[c^8];d=ks[c];E+=ad*(Math.max(Math.abs((x&7)-(t&7)),Math.abs((x>>4)-(t>>4)))*2-Math.max(Math.abs((d&7)-(t&7)),Math.abs((d>>4)-(t>>4))))}}
      else if(p===6){var fr=c?-16:16,sh=0;if(c?r>5:r<2)for(i=-1;i<2;i++){t=q+fr+i;if(t&0x88)continue;if(bd[t]===(1|c))sh+=11;else if(!(t+fr&0x88)&&bd[t+fr]===(1|c))sh+=6;else if(!PF[o+f+i])sh-=9}M+=sh}
      else{n=0;var kq=ks[c^8],z=0;if(p===2){for(i=0;i<8;i++){t=q+KN[i];if(t&0x88)continue;x=bd[t];if(!x||(x&8)!==c)n++;d=t-kq;if(d<18&&d>-18&&Math.abs((t&7)-(kq&7))<2)z++}}
        else for(i=p===3?4:0;i<(p===4?4:8);i++){d=KI[i];t=q+d;while(!(t&0x88)){x=bd[t];if(!x||(x&8)!==c)n++;var u=t-kq;if(u<18&&u>-18&&Math.abs((t&7)-(kq&7))<2)z++;if(x)break;t+=d}}
        M+=(n-OFF[p])*MOB[p];E+=(n-OFF[p])*(MOB[p]+1);if(z){if(c){at8+=ZONE[p]*z;n8++}else{at0+=ZONE[p]*z;n0++}}
        if(p===3){if(c)b8++;else b0++}else if(p===4){if(!PF[o+f]){M+=PF[w+f]?9:20;E+=7}if((c?7-r:r)===6){M+=10;E+=18}}else if(p===2&&r>2&&r<6){t=c?16:-16;if(!(q+t+1&0x88)&&bd[q+t+1]===(1|c)||!(q+t-1&0x88)&&bd[q+t-1]===(1|c)){M+=9;E+=5}}}
      m+=g*M;e+=g*E}
    if(b0>1){m+=26;e+=44}if(b8>1){m-=26;e-=44}if(n0>1)m+=Math.min(260,at0*at0*.55);if(n8>1)m-=Math.min(260,at8*at8*.55);
    s+=(m*P+e*(24-P))/24|0;if(P<5&&Math.abs(s)<420){var pawns=0;for(i=1;i<9;i++)pawns+=PF[s>0?i:16+i];if(!pawns)s=s/6|0}else if(half>40)s=s*(140-half)/100|0;return(side?-s:s)+10}
  function same(){for(var i=gp-2,n=half;n>=2&&i>=0;i-=2,n-=2)if(R1[i]===h1&&R2[i]===h2)return true;return false}
  function pick(i,n){var b=i,t;for(var j=i+1;j<n;j++)if(SC[j]>SC[b])b=j;if(b!==i){t=MV[i];MV[i]=MV[b];MV[b]=t;t=SC[i];SC[i]=SC[b];SC[b]=t}return MV[i]}
  function calm(al,be,ply){nodes++;var ev=judge(al,be),best=ev;if(ev>=be||ply>120)return ev;if(ev>al)al=ev;var o=ply<<8,n=gen(o,true),i,m,v,s;for(i=o;i<n;i++){m=MV[i];v=m>>17===1?1:bd[m>>7&127]&7;SC[i]=SV[v]*16+(m>>14&7?9000:0)-(bd[m&127]&7)}
    for(i=o;i<n;i++){m=pick(i,n);v=m>>17===1?1:bd[m>>7&127]&7;if(!(m>>14&7)){if(ev+SV[v]+170<al)continue;if(SV[bd[m&127]&7]>SV[v]&&trade(m)<0)continue}make(m);if(hit(ks[side^8],side)){back();continue}s=-calm(-be,-al,ply+1);back();if(s>best){best=s;if(s>al){al=s;if(s>=be)break}}}return best}
  function seek(dp,al,be,ply,nul){if(stop)return 0;if((++nodes&1023)===0&&Date.now()>dead){stop=true;return 0}if(ply){if(half>=100||same())return 0;if(al<ply-MATE)al=ply-MATE;if(be>MATE-ply-1)be=MATE-ply-1;if(al>=be)return al}
    var chk=hit(ks[side],side^8);if(chk)dp++;if(dp<=0||ply>110)return calm(al,be,ply);var pv=be-al>1,ix=h1&MASK,tm=0,s,ev=-MATE,a0=al,big=Math.abs(be)>MATE-300;
    if(T1[ix]===h1&&T2[ix]===h2){tm=TM[ix];if(!pv&&ply&&TD[ix]>=dp){s=TS[ix];if(s>MATE-300)s-=ply;else if(s<300-MATE)s+=ply;var tf=TF[ix];if(tf===1||tf===2&&s>=be||tf===3&&s<=al)return s}}
    if(!chk){ev=judge(-MATE,MATE);if(!pv&&!big){if(dp<7&&ev-80*dp>=be)return ev;if(dp<3&&ev+190*dp<al){s=calm(al,be,ply);if(s<al)return s}
      if(nul&&dp>2&&ev>=be&&(side?eg<0||ph>2:eg>0||ph>2)&&ph>0){pass();s=-seek(dp-3-(dp/4|0)-(ev-be>180?1:0),-be,1-be,ply+1,false);unpass();if(stop)return 0;if(s>=be)return s>MATE-300?be:s}}}
    if(!tm&&dp>4)dp--;var o=ply<<8,n=gen(o,false),i,m,c,q,best=-MATE,bm=0,legal=0,k1=K1[ply],k2=K2[ply];
    for(i=o;i<n;i++){m=MV[i];c=m>>17===1?1:bd[m>>7&127]&7;SC[i]=m===tm?1e9:c||m>>14&7?(c&&SV[bd[m&127]&7]>SV[c]&&trade(m)<0?-1e6:1e7)+SV[c]*16+(m>>14&7)*900-(bd[m&127]&7):m===k1?9e6:m===k2?8e6:H[bd[m&127]<<7|m>>7&127]}
    for(i=o;i<n;i++){m=pick(i,n);q=!(m>>14&7)&&!bd[m>>7&127]&&m>>17!==1;var sc=SC[i],pc=bd[m&127];make(m);if(hit(ks[side^8],side)){back();continue}legal++;var gives=hit(ks[side],side^8);
      if(!pv&&!chk&&!gives&&best>300-MATE&&ply){if(q&&dp<5&&(legal>4+dp*dp*1.6||ev+110+95*dp<=al)){back();continue}if(sc<0&&!q&&dp<4){back();continue}}
      if(legal===1)s=-seek(dp-1,-be,-al,ply+1,true);else{var r=0;if(dp>2&&legal>3&&(q||sc<0)&&!chk){r=LMR[Math.min(63,dp)][legal];if(pv)r--;if(gives)r--;if(sc>=8e6)r--;else if(q&&sc>1500)r--;else if(q&&sc<-400)r++;if(r>dp-2)r=dp-2;if(r<0)r=0}
        s=-seek(dp-1-r,-al-1,-al,ply+1,true);if(s>al&&r)s=-seek(dp-1,-al-1,-al,ply+1,true);if(s>al&&s<be)s=-seek(dp-1,-be,-al,ply+1,true)}
      back();if(stop)return 0;if(s>best){best=s;bm=m;if(s>al){al=s;if(s>=be){if(q){if(K1[ply]!==m){K2[ply]=K1[ply];K1[ply]=m}var w=Math.min(dp*dp,400);H[pc<<7|m>>7&127]+=w-H[pc<<7|m>>7&127]*w/16384;for(var j=o;j<i;j++){var x=MV[j];if(!bd[x>>7&127]&&x>>17!==1&&!(x>>14&7)){var hx=bd[x&127]<<7|x>>7&127;H[hx]-=w+H[hx]*w/16384}}}break}}}}
    if(!legal)return chk?ply-MATE:0;s=best>MATE-300?best+ply:best<300-MATE?best-ply:best;if(T1[ix]!==h1||T2[ix]!==h2||dp>=TD[ix]-3||best>a0&&best<be){T1[ix]=h1;T2[ix]=h2;TM[ix]=bm||tm;TS[ix]=s;TD[ix]=dp;TF[ix]=best>=be?2:best>a0?1:3}return best}
  function name(m){return FILES[m&7]+((m>>4&7)+1)+FILES[m>>7&7]+((m>>11&7)+1)+(m>>14&7?LET[m>>14&7]:'')}
  function load(fen,keys){var a=[],i;keys=keys||[];for(i=Math.max(0,keys.length-120);i<keys.length-1;i++){setup(keys[i]);a.push(h1,h2)}setup(fen);for(i=0;i<a.length;i+=2){R1[i>>1]=a[i];R2[i>>1]=a[i+1]}gp=a.length>>1}
  function line(max){var out=[],n=0;while(n<max){var ix=h1&MASK,m=T1[ix]===h1&&T2[ix]===h2?TM[ix]:0,i,ok=false,e;if(!m)break;e=gen(32000,false);for(i=32000;i<e;i++)if(MV[i]===m)ok=true;if(!ok)break;make(m);if(hit(ks[side^8],side)){back();break}out.push(name(m));n++;if(same())break}while(n-->0)back();return out}
  /* o.time in ms, o.depth; o.all scores every root move exactly (for the weaker levels, which then choose badly on purpose) */
  function run(fen,keys,o){load(fen,keys);nodes=0;stop=false;var t0=Date.now(),t=o.time||1000;dead=t0+t;K1.fill(0);K2.fill(0);for(var i=0;i<2048;i++)H[i]=H[i]/8|0;var res={uci:null,score:0,depth:0,scores:null,pv:[],nodes:0},max=Math.min(o.depth||64,64),d,s,al,be,w;
    if(o.all){var n=gen(33000-1000,false),list=[];for(i=32000;i<n;i++){make(MV[i]);if(!hit(ks[side^8],side))list.push({m:MV[i],s:0});back()}for(d=1;d<=max&&list.length;d++){for(i=0;i<list.length;i++){make(list[i].m);s=-seek(d-1,-MATE,MATE,1,true);back();if(stop)break;list[i].t=s}if(stop&&d>1)break;list.forEach(function(x){x.s=x.t||0});list.sort(function(a,b){return b.s-a.s});res.depth=d;stop=false}
      if(list.length){res.uci=name(list[0].m);res.score=list[0].s;res.scores=list.map(function(x){return[name(x.m),x.s]})}res.nodes=nodes;return res}
    for(d=1;d<=max;d++){w=18;al=d>4?res.score-w:-MATE;be=d>4?res.score+w:MATE;for(;;){s=seek(d,al,be,0,false);if(stop)break;if(s<=al&&al>-MATE){al=Math.max(-MATE,al-w);w*=3}else if(s>=be&&be<MATE){be=Math.min(MATE,be+w);w*=3}else break;if(w>500){al=-MATE;be=MATE}}
      if(stop)break;var pv=line(12);if(pv.length){res.uci=pv[0];res.pv=pv}res.score=s;res.depth=d;if(Math.abs(s)>MATE-300&&d>MATE-Math.abs(s)+1)break;if(Date.now()-t0>t*.6)break}
    if(!res.uci){stop=false;dead=Infinity;var r=run(fen,keys,{all:1,depth:1,time:1e4});res.uci=r.uci;res.score=r.score;res.depth=1}res.nodes=nodes;return res}
  function perft(d){if(!d)return 1;var o=d<<8,n=gen(o,false),c=0,i;for(i=o;i<n;i++){make(MV[i]);if(!hit(ks[side^8],side))c+=perft(d-1);back()}return c}
  return{run:run,perft:function(f,d){load(f);return perft(d)},judge:function(f){load(f);return judge(-MATE,MATE)},forget:function(){T1.fill(0);T2.fill(0);H.fill(0)}}})();
function analyse(pos,o){var r=Fast.run(pos.fen(),pos.keys,o);return{move:r.uci?pos.fromUci(r.uci):null,score:r.score,depth:r.depth,scores:r.scores,pv:r.pv,nodes:r.nodes}}
/* opening book: whole lines, so it knows where it is going */
var BOOK=(function(){var L='e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7 f1e1 b7b5 a4b3 d7d6 c2c3 e8g8|e2e4 e7e5 g1f3 b8c6 f1b5 g8f6 e1g1 f6e4 d2d4 e4d6|e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6 e1g1 e8g8|e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 c2c3 d7d6|e2e4 e7e5 g1f3 b8c6 d2d4 e5d4 f3d4 g8f6 d4c6 b7c6|e2e4 e7e5 g1f3 g8f6 f3e5 d7d6 e5f3 f6e4 d2d4 d6d5 f1d3|e2e4 e7e5 b1c3 g8f6 f2f4 d7d5|e2e4 e7e5 f2f4 e5f4 g1f3 g7g5|e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6 c1e3 e7e5 d4b3|e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 g7g6 c1e3 f8g7 f2f3 e8g8|e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5 d4b5 d7d6|e2e4 c7c5 g1f3 e7e6 d2d4 c5d4 f3d4 a7a6 f1d3|e2e4 c7c5 c2c3 d7d5 e4d5 d8d5 d2d4 g8f6|e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7 e4e5 f6d7|e2e4 e7e6 d2d4 d7d5 b1c3 f8b4 e4e5 c7c5 a2a3 b4c3 b2c3 g8e7|e2e4 e7e6 d2d4 d7d5 e4e5 c7c5 c2c3 b8c6 g1f3 d8b6|e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 h2h4 h7h6|e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2|e2e4 d7d5 e4d5 d8d5 b1c3 d5a5 d2d4 g8f6 g1f3|e2e4 g7g6 d2d4 f8g7 b1c3 d7d6 c1e3|d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7 e2e3 e8g8 g1f3|d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5 e2e3 e7e6|d2d4 d7d5 c2c4 c7c6 g1f3 g8f6 e2e3 e7e6|d2d4 d7d5 c2c4 d5c4 g1f3 g8f6 e2e3 e7e6 f1c4 c7c5|d2d4 d7d5 c1f4 g8f6 e2e3 c7c5 c2c3 b8c6 b1d2 e7e6 g1f3 f8d6 f4g3|d2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8 f1e2 e7e5 e1g1 b8c6|d2d4 g8f6 c2c4 g7g6 b1c3 d7d5 c4d5 f6d5 e2e4 d5c3 b2c3 f8g7|d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8 f1d3 d7d5 g1f3 c7c5|d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 d1c2 e8g8 a2a3 b4c3 c2c3|d2d4 g8f6 c2c4 e7e6 g1f3 b7b6 g2g3 c8a6 b2b3|d2d4 g8f6 c2c4 c7c5 d4d5 e7e6 b1c3 e6d5 c4d5 d7d6|d2d4 g8f6 g1f3 g7g6 c1f4 f8g7 e2e3 e8g8 f1e2 d7d6|d2d4 f7f5 g2g3 g8f6 f1g2 e7e6|c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5 c4d5 f6d5|c2c4 c7c5 g1f3 g8f6 b1c3 d7d5 c4d5 f6d5|c2c4 g8f6 b1c3 e7e6 g1f3 d7d5 d2d4|g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7 d2d3|g1f3 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 d2d4 e8g8',B={};
  L.split('|').forEach(function(l){var m=l.split(' ');for(var i=0;i<m.length;i++){var k=m.slice(0,i).join(' ');(B[k]=B[k]||[]).push(m[i])}});return B})();
/* Recruit, Soldier, Captain, Champion, General. The first three see less and slip on purpose; the General uses everything it has. */
var RANK=[null,{d:1,t:300,all:1,noise:200,rand:.28,book:2},{d:2,t:500,all:1,noise:75,rand:.05,book:4},{d:4,t:1000,all:1,noise:24,rand:0,book:8},{d:9,t:1200,noise:0,rand:0,book:20},{d:64,t:2600,noise:0,rand:0,book:20}];
function think(pos,level,line){var L=RANK[level||3]||RANK[3];
  if(line!==undefined&&BOOK[line]&&(line?line.split(' ').length:0)<L.book&&Math.random()<.92){var opts=BOOK[line].map(function(u){return pos.fromUci(u)}).filter(Boolean);if(opts.length){var bm=opts[Math.floor(Math.random()*opts.length)];return{move:bm,score:0,depth:0,book:true}}}
  var ms=pos.moves();if(!ms.length)return{move:null,score:0,depth:0};if(ms.length===1)return{move:ms[0],score:0,depth:0};if(L.rand&&Math.random()<L.rand)return{move:ms[Math.floor(Math.random()*ms.length)],score:0,depth:0};
  var r=analyse(pos,{depth:L.d,time:L.t,all:L.all});if(L.noise&&r.scores&&r.scores.length>1){var best=null,bs=-1e9;r.scores.forEach(function(x){var v=x[1]+(Math.random()*2-1)*L.noise;if(v>bs){bs=v;best=x[0]}});var mv=pos.fromUci(best);if(mv)r.move=mv}
  return r}
var WarEngine={Chess:Chess,sqName:sqName,sqIdx:sqIdx,colorOf:colorOf,toUci:toUci,analyse:analyse,think:think,Fast:Fast,BOOK:BOOK,VALS:VALS,START:START};
if(typeof document==='undefined'&&typeof postMessage==='function'&&typeof module==='undefined'){
  self.onmessage=function(e){var d=e.data,p=new Chess(d.fen);if(d.keys)p.keys=d.keys;
    if(d.kind==='think'){var r=think(p,d.level,d.line);self.postMessage({id:d.id,uci:r.move?toUci(r.move):null,score:r.score,depth:r.depth,book:!!r.book})}
    else{var a=analyse(p,{depth:d.depth||3,time:d.time||500});self.postMessage({id:d.id,uci:a.move?toUci(a.move):null,score:p.turn==='w'?a.score:-a.score,depth:a.depth})}}}
if(typeof module!=='undefined')module.exports=WarEngine;
