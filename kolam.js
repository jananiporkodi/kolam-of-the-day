/* Kolam of the Day: shared kolam generator.
   A sikku kolam is drawn as a "mirror curve": dots sit in the centre of grid cells,
   the line runs diagonally between dots, bounces off the outer edge of the shape and
   off "mirrors" placed between some dots. Different dot shapes + symmetric mirror
   patterns give a different kolam every day. */
(function(root){
'use strict';
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}

/* ---- dot shapes (M x M grid, returns Set of "i,j") ---- */
const SHAPES={
  square:(M)=>cellsWhere(M,()=>true),
  diamond:(M)=>{const c=(M-1)/2;return cellsWhere(M,(i,j)=>Math.abs(i-c)+Math.abs(j-c)<=c)},
  octagon:(M)=>{const c=(M-1)/2;return cellsWhere(M,(i,j)=>Math.abs(i-c)+Math.abs(j-c)<=c*1.5)},
  star:(M)=>{const c=(M-1)/2,k=Math.floor(c/2);return cellsWhere(M,(i,j)=>Math.abs(i-c)+Math.abs(j-c)<=c||(Math.abs(i-c)<=k&&Math.abs(j-c)<=k)||(Math.abs(i-c)<=c-k&&Math.abs(j-c)<=c-k&&Math.abs(i-c)+Math.abs(j-c)<=c+1))},
  cross:(M)=>{const c=(M-1)/2,a=Math.max(1,Math.floor(M/6));return cellsWhere(M,(i,j)=>(Math.abs(i-c)<=a||Math.abs(j-c)<=a||Math.abs(i-c)+Math.abs(j-c)<=c-0.5))},
  flower:(M)=>{const c=(M-1)/2;return cellsWhere(M,(i,j)=>{const di=Math.abs(i-c),dj=Math.abs(j-c);return di+dj<=c-1||(di<=1&&dj<=c)||(dj<=1&&di<=c)})},
};
function cellsWhere(M,f){const s=new Set();for(let j=0;j<M;j++)for(let i=0;i<M;i++)if(f(i,j))s.add(i+','+j);return s}

/* ---- trace the mirror curve ---- */
function trace(M,cells,mir){
  const inC=(i,j)=>cells.has(i+','+j);
  const sides=(x,y)=>x%2===0?[[x/2-1,(y-1)/2],[x/2,(y-1)/2]]:[[(x-1)/2,y/2-1],[(x-1)/2,y/2]];
  const kind=(x,y)=>{const [a,b]=sides(x,y),A=inC(a[0],a[1]),B=inC(b[0],b[1]);if(!A&&!B)return 0;if(A!==B)return 2;return mir.has(x+','+y)?2:1};
  const segCell=(x,y,dx,dy)=>inC(Math.floor((x+dx/2)/2),Math.floor((y+dy/2)/2));
  const seen=new Set(),loops=[],K=(x,y,dx,dy)=>x+','+y+','+dx+','+dy;
  for(let y=0;y<=2*M;y++)for(let x=0;x<=2*M;x++){ if((x+y)%2!==1||!kind(x,y))continue;
    for(const [dx,dy] of [[1,1],[1,-1],[-1,1],[-1,-1]]){
      if(seen.has(K(x,y,dx,dy))||!segCell(x,y,dx,dy))continue;
      let px=x,py=y,ddx=dx,ddy=dy,g=0;const pts=[];
      while(true){ seen.add(K(px,py,ddx,ddy)); seen.add(K(px+ddx,py+ddy,-ddx,-ddy)); pts.push([px,py]);
        px+=ddx;py+=ddy;
        if(kind(px,py)===2){ if(px%2===1)ddy=-ddy; else ddx=-ddx; }
        if(px===x&&py===y&&ddx===dx&&ddy===dy)break; if(++g>50000)break; }
      loops.push(pts);
    }}
  return loops;
}
/* interior edges between two dots of the shape */
function interior(M,cells){const out=[];const inC=(i,j)=>cells.has(i+','+j);
  for(let y=1;y<2*M;y++)for(let x=1;x<2*M;x++){ if((x+y)%2!==1)continue;
    const a=x%2===0?[x/2-1,(y-1)/2]:[(x-1)/2,y/2-1], b=x%2===0?[x/2,(y-1)/2]:[(x-1)/2,y/2];
    if(inC(a[0],a[1])&&inC(b[0],b[1]))out.push([x,y]);}
  return out;}
function symMir(M,edges,rng,p,mode){
  const s=new Set(),E=2*M,ok=new Set(edges.map(e=>e+''));
  const orbit=(x,y)=>{let P=[[x,y],[E-x,E-y]];
    if(mode==='c4'||mode==='d4')P=P.concat([[E-y,x],[y,E-x]]);
    if(mode==='d2'||mode==='d4')P=P.concat(P.map(([a,b])=>[E-a,b]));
    if(mode==='d4')P=P.concat(P.map(([a,b])=>[b,a]));
    return P;};
  const done=new Set();
  for(const [x,y] of edges){ const k=x+','+y; if(done.has(k))continue; const O=orbit(x,y); O.forEach(([a,b])=>done.add(a+','+b));
    if(rng()<p) O.forEach(([a,b])=>{if(ok.has(a+','+b))s.add(a+','+b)}); }
  return s;}

/* pick the nicest mirror pattern for a shape: few lines, no lonely circles, curvy */
function design(spec,seed){
  const {shape,M}=spec, cells=SHAPES[shape](M), edges=interior(M,cells), rng=mulberry(hashStr(seed));
  const maxLoops=spec.lines||1; let best=null,bestScore=-1e9;
  const tries=spec.tries||900;
  const target=spec.density!=null?spec.density:0.3;
  const man=(a,b)=>Math.abs(a)+Math.abs(b), che=(a,b)=>Math.max(Math.abs(a),Math.abs(b));
  const fams=[(a,b,r)=>man(a,b)===r,(a,b,r)=>che(a,b)===r,(a,b,r)=>(a===0||b===0)&&man(a,b)>=r,(a,b,r)=>Math.abs(Math.abs(a)-Math.abs(b))===1&&man(a,b)>=r,(a,b,r)=>man(a,b)===r||man(a,b)===r+2];
  for(let t=0;t<tries;t++){
    const mode=['d4','d4','c4','c4','d2'][t%5];
    const p=Math.max(0.03,Math.min(0.75,target+(rng()-0.5)*0.3));
    let mir;
    if(t%3===0){ // a designed pattern: one or two structured families plus a light sprinkle
      mir=symMir(M,edges,rng,p*0.35,mode);
      const nf=1+(rng()<0.5?1:0);
      for(let f=0;f<nf;f++){const F=fams[Math.floor(rng()*fams.length)],r=1+Math.floor(rng()*M);edges.forEach(([x,y])=>{if(F(x-M,y-M,r))mir.add(x+','+y)})}
    } else mir=symMir(M,edges,rng,p,mode);
    const loops=trace(M,cells,mir);
    const tiny=loops.filter(l=>l.length<=4).length;
    const dens=mir.size/Math.max(1,edges.length);
    let sc=0;
    sc-=Math.max(0,loops.length-maxLoops)*9;
    sc-=tiny*7;
    sc-=Math.abs(dens-target)*40;
    if(mode==='d4')sc+=5; else if(mode==='c4')sc+=3;
    sc+=rng()*2;
    if(sc>bestScore){bestScore=sc;best={mir,loops,mode}}
  }
  const loops=best.loops.map(L=>{let bi=0;L.forEach((p,i)=>{const q=L[bi];if(p[1]<q[1]||(p[1]===q[1]&&p[0]<q[0]))bi=i});return L.slice(bi).concat(L.slice(0,bi))})
    .sort((a,b)=>b.length-a.length);
  const dots=[...cells].map(s=>s.split(',').map(Number)).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
  const inC=(i,j)=>cells.has(i+','+j);
  const wall=(x,y)=>{const a=x%2===0?[x/2-1,(y-1)/2]:[(x-1)/2,y/2-1],b=x%2===0?[x/2,(y-1)/2]:[(x-1)/2,y/2];return inC(a[0],a[1])!==inC(b[0],b[1])};
  const curves=loops.map(L=>smooth(L,0.5,0.6,22,0.42,wall));
  return {M,shape,cells,dots,loops,curves,wall,mir:best.mir,mode:best.mode,spec};
}

/* ---- Margazhi 30: Dec 16 2026 to Jan 14 2027, then Thai Pongal on Jan 15 ---- */
const MARGAZHI_START='2026-12-16';
const MARGAZHI=[
  // week 1: small and friendly
  {shape:'diamond',M:5,density:.35,lines:1,name:'Little diamond'},
  {shape:'square',M:3,density:.5,lines:1,name:'First square'},
  {shape:'octagon',M:5,density:.3,lines:1,name:'Temple lamp'},
  {shape:'cross',M:5,density:.35,lines:2,name:'Four paths'},
  {shape:'octagon',M:4,density:.45,lines:1,name:'Jasmine bud'},
  {shape:'square',M:4,density:.4,lines:2,name:'Courtyard'},
  {shape:'flower',M:7,density:.3,lines:2,name:'Lotus'},
  // week 2: growing
  {shape:'diamond',M:7,density:.3,lines:1,name:'Big diamond'},
  {shape:'octagon',M:6,density:.35,lines:2,name:'Rangoli wheel'},
  {shape:'star',M:7,density:.3,lines:2,name:'Star of the street'},
  {shape:'square',M:5,density:.35,lines:1,name:'Weaver\'s knot'},
  {shape:'cross',M:7,density:.3,lines:2,name:'Crossroads'},
  {shape:'diamond',M:7,density:.5,lines:1,name:'Mango leaf'},
  {shape:'flower',M:7,density:.45,lines:2,name:'Pumpkin flower'},
  // week 3: proper sikku
  {shape:'octagon',M:7,density:.3,lines:1,name:'Peacock eye'},
  {shape:'star',M:9,density:.28,lines:2,name:'Margazhi star'},
  {shape:'square',M:6,density:.32,lines:2,name:'Chariot'},
  {shape:'diamond',M:9,density:.3,lines:1,name:'Grand diamond'},
  {shape:'cross',M:9,density:.28,lines:2,name:'Temple gopuram'},
  {shape:'flower',M:9,density:.3,lines:2,name:'Thamarai'},
  {shape:'octagon',M:8,density:.33,lines:2,name:'Ghee lamp'},
  // week 4: the big ones
  {shape:'square',M:7,density:.3,lines:1,name:'Sikku square'},
  {shape:'star',M:9,density:.4,lines:2,name:'Festival star'},
  {shape:'diamond',M:9,density:.45,lines:1,name:'Silk border'},
  {shape:'octagon',M:9,density:.28,lines:1,name:'Full moon'},
  {shape:'flower',M:11,density:.28,lines:2,name:'Andal\'s garland'},
  {shape:'cross',M:11,density:.3,lines:2,name:'Four streets'},
  {shape:'star',M:11,density:.3,lines:2,name:'Vaikunta Ekadasi'},
  {shape:'diamond',M:11,density:.3,lines:1,name:'Bhogi eve'},
  {shape:'octagon',M:11,density:.3,lines:2,name:'Pongal pot'},
];
const PRACTICE=[
  {shape:'diamond',M:5,density:.4,lines:1,name:'Practice diamond'},
  {shape:'square',M:3,density:.5,lines:1,name:'Practice square'},
  {shape:'octagon',M:5,density:.35,lines:1,name:'Practice lamp'},
  {shape:'flower',M:7,density:.3,lines:2,name:'Practice lotus'},
];
const dayDiff=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
function specFor(ymd){
  const d=dayDiff(MARGAZHI_START,ymd);
  if(d>=0&&d<30)return {day:d+1,label:'Margazhi · day '+(d+1)+' of 30',spec:MARGAZHI[d],seed:'margazhi|'+(d+1)};
  if(d<0)return {day:0,label:'Practice · Margazhi starts in '+(-d)+' day'+(-d===1?'':'s'),spec:PRACTICE[(-d)%PRACTICE.length],seed:'practice|'+ymd};
  const all=MARGAZHI.slice(7);return {day:0,label:'Kolam of the day',spec:all[hashStr(ymd)%all.length],seed:'day|'+ymd};
}
function forDate(ymd){const i=specFor(ymd);i.k=design({...i.spec,tries:900},i.seed);return i}
/* smooth the corner path into a curve (units: doubled grid coords) */
function smooth(pts,B=0.5,h=0.6,steps=22,g=0.42,wall=null){
  const n=pts.length,T=[],V=[];
  for(let k=0;k<n;k++){
    const pv=pts[(k-1+n)%n],c=pts[k],nx=pts[(k+1)%n];
    const di=[c[0]-pv[0],c[1]-pv[1]],dout=[nx[0]-c[0],nx[1]-c[1]];
    const hor=c[0]%2===1; let t;
    if(di[0]===dout[0]&&di[1]===dout[1]) t=hor?[dout[0]*(1+B),dout[1]]:[dout[0],dout[1]*(1+B)];
    else t=hor?[dout[0],0]:[0,dout[1]];
    const l=Math.hypot(t[0],t[1]); T.push([t[0]/l,t[1]/l]);
    const refl=!(di[0]===dout[0]&&di[1]===dout[1]);
    const gg=refl&&wall&&wall(c[0],c[1])?0.12:g;
    V.push(refl?(hor?[c[0],c[1]-di[1]*gg]:[c[0]-di[0]*gg,c[1]]):c);
  }
  const out=[];
  for(let k=0;k<n;k++){
    const a=V[k],b=V[(k+1)%n],ta=T[k],tb=T[(k+1)%n];
    const c1=[a[0]+ta[0]*h,a[1]+ta[1]*h],c2=[b[0]-tb[0]*h,b[1]-tb[1]*h];
    for(let i=0;i<steps;i++){const t=i/steps,u=1-t;
      out.push([u*u*u*a[0]+3*u*u*t*c1[0]+3*u*t*t*c2[0]+t*t*t*b[0], u*u*u*a[1]+3*u*u*t*c1[1]+3*u*t*t*c2[1]+t*t*t*b[1]]);}
  }
  out.push(V[0].slice());
  return out;
}
root.Kolam={smooth,specFor,mulberry,hashStr,SHAPES,trace,design,MARGAZHI,MARGAZHI_START,PRACTICE,forDate,dayDiff};
})(typeof window!=='undefined'?window:globalThis);
