
(()=> {
const $=id=>document.getElementById(id);
if(!window.Chess){$('engineStatus').textContent='OFFLINE';$('engineDesc').textContent='Could not load chess rules library';$('board').innerHTML='<div style="padding:30px;color:var(--text)">Chess rules library could not load. Check your internet connection and refresh.</div>';return}
let game=new Chess(),human='w',orientation='w',selected=null,legal=[],lastMove=null,tool='move',marks=[],drag=null,history=[],gameStarted=false,thinking=false,clocks={w:600,b:600},increment=0,clockMode='600',timer=null,lastTick=Date.now(),positionNotes='',moveIndex=-1;
const pieceFallback={wk:'♔',wq:'♕',wr:'♖',wb:'♗',wn:'♘',wp:'♙',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟'};
const pieceFiles={k:'king',q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
let soundEnabled=true,audioContext=null;
let boardLight='#e8e8d8',boardDark='#7d9875';
function applyBoardColors(){document.documentElement.style.setProperty('--light',boardLight);document.documentElement.style.setProperty('--dark',boardDark);const l=$('boardLightColor'),d=$('boardDarkColor');if(l)l.value=boardLight;if(d)d.value=boardDark;}
function audio(){if(!soundEnabled)return null;try{const C=window.AudioContext||window.webkitAudioContext;if(!C){console.warn('Quiet Square: Web Audio API is unavailable in this browser.');return null}if(!audioContext)audioContext=new C();return audioContext}catch(err){console.warn('Quiet Square: could not create audio context.',err);return null}}
function tone(ctx,freq,start,duration,type='sine',volume=.085,endFreq=null){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(freq,start);if(endFreq)o.frequency.exponentialRampToValueAtTime(Math.max(1,endFreq),start+duration);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(volume,start+.012);g.gain.exponentialRampToValueAtTime(.0001,start+duration);o.connect(g);g.connect(ctx.destination);o.start(start);o.stop(start+duration+.025)}
function playSound(kind){
 if(!soundEnabled)return;const ctx=audio();if(!ctx)return;
 // Short, restrained wood-like taps: low pitched resonant body plus a tiny broadband attack.
 const presets={start:[[185,0,.075,.045],[245,.095,.075,.04]],move:[[205,0,.052,.052]],capture:[[155,0,.075,.06],[225,.028,.045,.022]],illegal:[[105,0,.07,.045]],check:[[285,0,.065,.045],[235,.075,.065,.035]],mate:[[235,0,.065,.04],[175,.08,.075,.04],[125,.18,.12,.045]],timeover:[[160,0,.075,.04],[130,.12,.075,.04],[100,.24,.12,.04]]};
 const play=()=>{if(!soundEnabled)return;const t=ctx.currentTime+.012;for(const [freq,offset,dur,vol] of (presets[kind]||presets.move)){const o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();o.type='triangle';o.frequency.setValueAtTime(freq,t+offset);o.frequency.exponentialRampToValueAtTime(Math.max(55,freq*.62),t+offset+dur);f.type='lowpass';f.frequency.setValueAtTime(1050,t+offset);g.gain.setValueAtTime(.0001,t+offset);g.gain.exponentialRampToValueAtTime(Math.min(.95,vol*2.15),t+offset+.004);g.gain.exponentialRampToValueAtTime(.0001,t+offset+dur);o.connect(f);f.connect(g);g.connect(ctx.destination);o.start(t+offset);o.stop(t+offset+dur+.01)}};
 if(ctx.state==='suspended')ctx.resume().then(play).catch(err=>console.warn('Quiet Square audio resume failed',err));else play();
}
function playMoveSound(m){if(game.game_over()&&game.in_checkmate()){playSound('mate');return}if(game.in_check()){playSound('check');return}playSound(m.captured?'capture':'move')}
const sqName=(r,c)=>String.fromCharCode(97+c)+(8-r);
function parseSq(s){return {r:8-Number(s[1]),c:s.charCodeAt(0)-97}}
function boardCoords(r,c){if(orientation==='b'){r=7-r;c=7-c}return {x:c*100+50,y:r*100+50}}
function squareAt(x,y){let c=Math.floor(x/100),r=Math.floor(y/100);if(orientation==='b'){r=7-r;c=7-c}return r>=0&&r<8&&c>=0&&c<8?sqName(r,c):null}
let endReason='',viewPly=0,reviewMode=false,stockfish=null,analysisEngine=null,engineReady=false,analysisReady=false,searching=false,analysisToken=0,analysisSide='w',latestEval=0,latestDepth=0,gameResult='*',clockArmed=false,premove=null,markColor='#ff786d',dragSource=null,suppressClick=false,engineTimer=null;
function liveMoves(){return game.history({verbose:true})}
function displayGame(){if(!reviewMode)return game;let g=new Chess(),moves=liveMoves();for(let i=0;i<Math.min(viewPly,moves.length);i++)g.move(moves[i]);return g}
function updateEval(score,depth,mate=false){latestEval=score;latestDepth=depth;let clamped=Math.max(-800,Math.min(800,score));$('evalFill').style.height=(50+clamped/16)+'%';$('evalScore').textContent=mate?((score>0?'+':'−')+'M'+Math.max(1,Math.abs(Math.round(score/100000)))):((score>0?'+':'')+(score/100).toFixed(1));if($('evalDesc'))$('evalDesc').textContent=Math.abs(score)<35?'Evaluation · equal position':score>0?'Evaluation · White is better':'Evaluation · Black is better';$('evalDepth').textContent=depth?'D'+depth:'MATERIAL'}
function renderMarks(){
 const svg=$('annotations');if(!svg)return;svg.innerHTML='';
 for(const m of marks){
  if(m.type==='highlight'){const q=parseSq(m.sq),p=boardCoords(q.r,q.c),r=document.createElementNS(svg.namespaceURI,'rect');r.setAttribute('x',p.x-49);r.setAttribute('y',p.y-49);r.setAttribute('width',98);r.setAttribute('height',98);r.setAttribute('rx',5);r.setAttribute('fill',m.color||markColor);r.setAttribute('fill-opacity','.42');svg.appendChild(r)}
  else if(m.type==='arrow'){const a=parseSq(m.from),b=parseSq(m.to),p1=boardCoords(a.r,a.c),p2=boardCoords(b.r,b.c),dx=p2.x-p1.x,dy=p2.y-p1.y,len=Math.hypot(dx,dy);if(len<1)continue;const ux=dx/len,uy=dy/len,col=m.color||markColor,l=document.createElementNS(svg.namespaceURI,'line');for(const [k,v] of Object.entries({x1:p1.x,y1:p1.y,x2:p2.x-ux*19,y2:p2.y-uy*19,stroke:col,'stroke-width':10,'stroke-linecap':'round','stroke-opacity':'.9'}))l.setAttribute(k,v);svg.appendChild(l);const h=document.createElementNS(svg.namespaceURI,'polygon');h.setAttribute('points',`${p2.x},${p2.y} ${p2.x-ux*30-uy*14},${p2.y-uy*30+ux*14} ${p2.x-ux*30+uy*14},${p2.y-uy*30-ux*14}`);h.setAttribute('fill',col);svg.appendChild(h)}
  else if(m.type==='draw'&&m.points&&m.points.length>1){const l=document.createElementNS(svg.namespaceURI,'polyline');l.setAttribute('points',m.points.map(p=>`${p.x},${p.y}`).join(' '));l.setAttribute('fill','none');l.setAttribute('stroke',m.color||markColor);l.setAttribute('stroke-width',8);l.setAttribute('stroke-linecap','round');l.setAttribute('stroke-linejoin','round');l.setAttribute('stroke-opacity','.92');svg.appendChild(l)}
 }
}
function pointerPoint(e){const r=$('annotations').getBoundingClientRect();return{x:(e.clientX-r.left)/r.width*800,y:(e.clientY-r.top)/r.height*800}}
function pointSquare(p){let c=Math.floor(p.x/100),r=Math.floor(p.y/100);if(c<0||c>7||r<0||r>7)return null;if(orientation==='b'){r=7-r;c=7-c}return sqName(r,c)}
const ann=$('annotations');
ann.addEventListener('pointerdown',e=>{if(tool==='move')return;e.preventDefault();try{ann.setPointerCapture(e.pointerId)}catch(_){}const p=pointerPoint(e),sq=pointSquare(p);if(tool==='highlight'){if(!sq)return;const i=marks.findIndex(m=>m.type==='highlight'&&m.sq===sq);if(i>=0)marks.splice(i,1);else marks.push({type:'highlight',sq,color:markColor});renderMarks();return}drag={sq,points:[p],pointerId:e.pointerId}});
ann.addEventListener('pointermove',e=>{if(!drag||drag.pointerId!==e.pointerId)return;const p=pointerPoint(e);if(tool==='draw'){const prev=drag.points[drag.points.length-1];if(Math.hypot(p.x-prev.x,p.y-prev.y)>2)drag.points.push(p);renderMarks();const l=document.createElementNS(ann.namespaceURI,'polyline');l.setAttribute('points',drag.points.map(p=>`${p.x},${p.y}`).join(' '));l.setAttribute('fill','none');l.setAttribute('stroke',markColor);l.setAttribute('stroke-width',8);l.setAttribute('stroke-linecap','round');l.setAttribute('stroke-linejoin','round');ann.appendChild(l)}});
ann.addEventListener('pointerup',e=>{if(!drag||drag.pointerId!==e.pointerId)return;const to=pointSquare(pointerPoint(e));if(tool==='arrow'&&drag.sq&&to&&drag.sq!==to)marks.push({type:'arrow',from:drag.sq,to,color:markColor});if(tool==='draw'&&drag.points.length>1)marks.push({type:'draw',points:drag.points,color:markColor});drag=null;renderMarks()});ann.addEventListener('pointercancel',()=>{drag=null;renderMarks()});
let boardDrag=null;const boardEl=$('board');
boardEl.addEventListener('pointerdown',e=>{if(tool!=='move'||reviewMode)return;const sq=e.target.closest('.sq')?.dataset.sq;if(!sq)return;boardDrag={from:sq,id:e.pointerId}});
document.addEventListener('pointerup',e=>{if(!boardDrag||boardDrag.id!==e.pointerId)return;const from=boardDrag.from,rect=boardEl.getBoundingClientRect(),c=Math.floor((e.clientX-rect.left)/(rect.width/8)),r=Math.floor((e.clientY-rect.top)/(rect.height/8));let to=null;if(c>=0&&c<8&&r>=0&&r<8){let rr=r,cc=c;if(orientation==='b'){rr=7-r;cc=7-c}to=sqName(rr,cc)}boardDrag=null;if(to&&from!==to){suppressClick=true;onSquare(from);onSquare(to);setTimeout(()=>suppressClick=false,250)}});boardEl.addEventListener('pointercancel',()=>{boardDrag=null});

function renderBoard(){const b=$('board'),dg=displayGame();b.innerHTML='';const arr=dg.board();for(let vr=0;vr<8;vr++)for(let vc=0;vc<8;vc++){let r=orientation==='w'?vr:7-vr,c=orientation==='w'?vc:7-vc,s=sqName(r,c),p=arr[r][c],el=document.createElement('button');el.className='sq '+((r+c)%2===0?'light':'dark');el.dataset.sq=s;el.setAttribute('role','gridcell');el.setAttribute('aria-label',s+(p?' '+(p.color==='w'?'white ':'black ')+p.type:''));if(lastMove&&(lastMove.from===s||lastMove.to===s)&&!reviewMode)el.classList.add('last');if(selected===s&&!reviewMode)el.classList.add('selected');if(legal.includes(s)&&!reviewMode)el.classList.add('legal');if(premove&&(premove.from===s||premove.to===s))el.classList.add('premove');if(p){let piece=document.createElement('img');piece.className='piece-icon '+(p.color==='w'?'white-piece':'black-piece');piece.alt=(p.color==='w'?'White ':'Black ')+p.type;piece.draggable=false;piece.src=new URL('icons/'+pieceFiles[p.type]+'-'+p.color+'.svg',document.baseURI).href;piece.onerror=()=>{console.warn('Quiet Square: piece SVG failed to load:',piece.src);const fallback=document.createElement('span');fallback.className='piece '+(p.color==='w'?'white-piece':'black-piece');fallback.textContent=pieceFallback[p.color+p.type];piece.replaceWith(fallback)};el.appendChild(piece)}if(vc===0){let co=document.createElement('span');co.className='coords coord-rank';co.textContent=String(8-r);el.appendChild(co)}if(vr===7){let co=document.createElement('span');co.className='coords coord-file';co.textContent=String.fromCharCode(97+c);el.appendChild(co)}el.addEventListener('click',()=>{if(suppressClick)return;onSquare(s)});b.appendChild(el)}renderMarks();renderInfo()}
function pseudoTargets(from){const p=game.get(from);if(!p)return[];const {r,c}=parseSq(from),out=[],add=(rr,cc)=>{if(rr<0||rr>7||cc<0||cc>7)return false;const q=game.get(sqName(rr,cc));if(q&&q.color===p.color)return false;out.push(sqName(rr,cc));return !q};if(p.type==='n'){for(const [dr,dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]])add(r+dr,c+dc)}else if(p.type==='k'){for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if(dr||dc)add(r+dr,c+dc)}else{let dirs=[];if(p.type==='b'||p.type==='q')dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);if(p.type==='r'||p.type==='q')dirs.push([-1,0],[1,0],[0,-1],[0,1]);for(const [dr,dc] of dirs){let rr=r+dr,cc=c+dc;while(rr>=0&&rr<8&&cc>=0&&cc<8){let q=game.get(sqName(rr,cc));if(q&&q.color===p.color)break;out.push(sqName(rr,cc));if(q)break;rr+=dr;cc+=dc}}if(p.type==='p'){let d=p.color==='w'?-1:1,start=p.color==='w'?6:1;if(!game.get(sqName(r+d,c))){out.push(sqName(r+d,c));if(r===start&&!game.get(sqName(r+2*d,c)))out.push(sqName(r+2*d,c))}for(let dc of [-1,1]){let rr=r+d,cc=c+dc;if(rr>=0&&rr<8&&cc>=0&&cc<8){let q=game.get(sqName(rr,cc));if(q&&q.color!==p.color)out.push(sqName(rr,cc));if(game.ep_square&&game.ep_square===sqName(rr,cc))out.push(sqName(rr,cc))}}}}return [...new Set(out)]}
function onSquare(s){if(reviewMode){return}if(!gameStarted||game.game_over())return;if(tool!=='move')return;const p=game.get(s),myTurn=game.turn()===human;if(!myTurn){if(selected&&legal.includes(s)){premove={from:selected,to:s};selected=null;legal=[];renderBoard();$('boardHint').textContent='Premove queued · dashed squares mark it';return}if(p&&p.color===human){selected=s;legal=pseudoTargets(s);premove=null;renderBoard();return}selected=null;legal=[];renderBoard();return}if(thinking)return;if(selected&&legal.includes(s)){makeMove(selected,s);return}if(selected&&s!==selected&&!(p&&p.color===human))playSound('illegal');if(p&&p.color===human){selected=s;legal=game.moves({square:s,verbose:true}).map(m=>m.to);renderBoard()}else{selected=null;legal=[];renderBoard()}}
function makeMove(from,to){let options={from,to};const piece=game.get(from);if(piece&&piece.type==='p'&&(to[1]==='8'||to[1]==='1')){let choice=prompt('Promote to: queen, rook, bishop, or knight','queen');options.promotion=({r:'r',b:'b',n:'n',rook:'r',bishop:'b',knight:'n'})[String(choice||'queen').toLowerCase()]||'q'}let m=game.move(options);if(!m){playSound('illegal');return}playMoveSound(m);history=liveMoves();lastMove={from:m.from,to:m.to};selected=null;legal=[];viewPly=history.length;reviewMode=false;clocks[m.color]+=increment;armClock();renderBoard();renderMoves();refreshAnalysis();if(game.game_over()){finishGame();return}if(game.turn()!==human)setTimeout(computerMove,140)}
function updateMaterialIndicators(){
 const values={p:1,n:3,b:3,r:5,q:9,k:0};let totals={w:0,b:0};
 const pos=displayGame().board();for(const row of pos)for(const p of row)if(p)totals[p.color]+=values[p.type]||0;
 const diff=totals.w-totals.b;const captured={w:0,b:0};for(const m of liveMoves())if(m.captured)captured[m.color]+=(values[m.captured]||0);
 const set=(id,side)=>{const el=$(id);if(!el)return;el.innerHTML='';
   // Show the actual types of pieces this player captured, using small SVGs.
   const taken={};for(const m of liveMoves())if(m.captured&&m.color===side){const type=m.captured;taken[type]=(taken[type]||0)+1}
   const cap=document.createElement('span');cap.className='mat-captured';cap.setAttribute('aria-label','Captured pieces');
   const order=['q','r','b','n','p'];const names={q:'queen',r:'rook',b:'bishop',n:'knight',p:'pawn'};
   for(const type of order){for(let i=0;i<(taken[type]||0);i++){const img=document.createElement('img');img.className='mat-piece';img.alt=names[type]+' captured';img.title=names[type]+' captured';img.src='icons/'+names[type]+'-'+(side==='w'?'b':'w')+'.svg';img.onerror=()=>{img.replaceWith(document.createTextNode(({q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'})[type]))};cap.appendChild(img)}}
   if(cap.childNodes.length)el.appendChild(cap);
   const edge=side==='w'?diff:-diff;if(edge!==0){const strong=document.createElement('strong');strong.className='mat-edge';strong.textContent=(edge>0?'+':'−')+Math.abs(edge);strong.title=(edge>0?'This player':'Opponent')+' is ahead by '+Math.abs(edge)+' material points';el.appendChild(strong)}
 };
 set('topMaterial',orientation==='w'?'b':'w');set('bottomMaterial',orientation==='w'?'w':'b');
}
function renderInfo(){let dg=displayGame(),turn=dg.turn(),check=dg.in_check();$('turnLabel').textContent=endReason|| (dg.game_over()?'Game over':(turn==='w'?'White':'Black')+' to move'+(check?' · Check!':''));if(reviewMode&&!endReason)$('turnLabel').textContent='Review · '+(viewPly===0?'Starting position':'After ply '+viewPly);$('boardHint').textContent=tool==='move'?'Tap a piece, then a square':tool==='arrow'?'Drag between squares to draw an arrow':tool==='draw'?'Drag freely to sketch a line':'Tap a square to highlight';$('topName').textContent=human==='w'?'Computer · Black':'Computer · White';$('topDetail').textContent='Stockfish · '+$('elo').value+' Elo target';$('topAvatar').textContent=human==='w'?'♚':'♔';$('bottomAvatar').textContent=human==='w'?'♙':'♟';$('bottomName').textContent=human==='w'?'You · White':'You · Black';$('bottomDetail').textContent='Your side';updateMaterialIndicators();$('engineStatus').textContent=searching?'THINKING':game.game_over()?'FINISHED':engineReady?'STOCKFISH':'FALLBACK';$('navState').textContent=reviewMode?`Reviewing ply ${viewPly} of ${liveMoves().length} · live game is preserved`:'Live position · move navigation preserves the current game';$('firstMove').disabled=viewPly===0&&!reviewMode;$('prevMove').disabled=viewPly===0&&!reviewMode;$('nextMove').disabled=!reviewMode||viewPly>=liveMoves().length;$('lastMove').disabled=!reviewMode}
function navigateTo(ply){viewPly=Math.max(0,Math.min(liveMoves().length,ply));reviewMode=viewPly!==liveMoves().length;selected=null;legal=[];let moves=liveMoves();lastMove=viewPly?{from:moves[viewPly-1].from,to:moves[viewPly-1].to}:null;renderBoard();renderMoves()}
function renderMoves(){let el=$('moves'),hist=game.history();el.innerHTML='';if(!hist.length){el.innerHTML='<div class="empty">Your opening story starts here.</div>';$('moveCount').textContent='Your game, move by move.';return}for(let i=0;i<hist.length;i+=2){let row=document.createElement('div');row.className='movegrid';let n=document.createElement('span');n.className='move-num';n.textContent=(i/2+1)+'.';row.appendChild(n);for(let j=i;j<Math.min(i+2,hist.length);j++){let m=document.createElement('button');m.className='move'+(viewPly===j+1?' active':'');m.textContent=hist[j];m.title='Review after move '+(j+1);m.addEventListener('click',()=>navigateTo(j+1));row.appendChild(m)}if(row.children.length===2){let blank=document.createElement('span');row.appendChild(blank)}el.appendChild(row)}$('moveCount').textContent=hist.length+' ply · '+Math.ceil(hist.length/2)+' moves'}
function evaluate(g){let vals={p:100,n:320,b:335,r:500,q:900,k:0},score=0;for(let r=0;r<8;r++)for(let c=0;c<8;c++){let p=g.board()[r][c];if(!p)continue;let v=vals[p.type];let center=3.5-(Math.abs(3.5-r)+Math.abs(3.5-c))/2;v+=center*(p.type==='n'||p.type==='b'?8:p.type==='p'?4:1);if(p.type==='p')v+=(p.color==='w'?(6-r):(r-1))*3;score+=(p.color==='w'?v:-v)}return score}
function minimax(g,depth,alpha,beta,maximizing){if(g.game_over())return g.in_check()?(maximizing?-99999:99999):0;if(depth===0)return evaluate(g);let moves=g.moves({verbose:true});moves.sort((a,b)=>((b.captured?1:0)-(a.captured?1:0))+(b.promotion?3:0));if(maximizing){let best=-Infinity;for(let m of moves){g.move(m);best=Math.max(best,minimax(g,depth-1,alpha,beta,false));g.undo();alpha=Math.max(alpha,best);if(beta<=alpha)break}return best}else{let best=Infinity;for(let m of moves){g.move(m);best=Math.min(best,minimax(g,depth-1,alpha,beta,true));g.undo();beta=Math.min(beta,best);if(beta<=alpha)break}return best}}
function createEngine(pathOverride){
 try {
  const path = pathOverride || ((window.QUIET_ENGINE_CONFIG && window.QUIET_ENGINE_CONFIG.workerPath) || './engine/stockfish-19-single.js');
  const w = new Worker(path);
  w._quietLocalEngine = true;
  return w;
 } catch (e) {
  console.error('Could not start local Stockfish worker:', e);
  return null;
 }
}
function initEngine(){
 $('engineTitle').textContent='Stockfish 19 Full';
 stockfish=createEngine('./engine/stockfish-19-single.js');
 if(!stockfish){$('engineDesc').textContent='Full Stockfish unavailable · run the full-engine installer';$('engineStatus').textContent='ENGINE MISSING';return}
 let gotUci=false;
 const readyTimer=setTimeout(()=>{if(!engineReady){$('engineDesc').textContent='Full Stockfish did not become ready. Check the full engine files and reload.';$('engineStatus').textContent='ENGINE ERROR';try{stockfish.terminate()}catch(_){}stockfish=null}},45000);
 stockfish.onmessage=e=>{
  const line=String(e.data||'').trim();
  if(line.startsWith('info ')&&line.includes(' score cp ')&&!searching){const cp=line.match(/ score cp (-?\d+)/),dep=line.match(/ depth (\d+)/);if(cp)updateEval(Number(cp[1])*(game.turn()==='w'?1:-1),dep?Number(dep[1]):0)}
  else if(line.startsWith('info ')&&line.includes(' score mate ')&&!searching){const mt=line.match(/ score mate (-?\d+)/),dep=line.match(/ depth (\d+)/);if(mt)updateEval((Number(mt[1])>0?100000:-100000)*(game.turn()==='w'?1:-1),dep?Number(dep[1]):0,true)}
  if(line==='uciok'&&!gotUci){gotUci=true;stockfish.postMessage('setoption name Hash value 64');stockfish.postMessage('isready')}
  if(line==='readyok'){engineReady=true;clearTimeout(readyTimer);$('engineTitle').textContent='Stockfish 19 Full';$('engineDesc').textContent='Full NNUE · single-threaded WASM · strength-limited';$('engineStatus').textContent='READY';refreshAnalysis()}
  if(line.startsWith('bestmove ')){
   searching=false;thinking=false;
   const uci=line.split(/\s+/)[1];
   if(uci&&uci!=='(none)'&&gameStarted&&!game.game_over()&&game.turn()!==human){
    const m=game.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci.slice(4,5)||'q'});
    if(m){playMoveSound(m);history=liveMoves();lastMove={from:m.from,to:m.to};viewPly=history.length;reviewMode=false;clocks[m.color]+=increment;armClock();renderBoard();renderMoves();if(game.game_over())finishGame();if(premove){const pm=premove;premove=null;if(game.turn()===human&&gameStarted&&game.moves({square:pm.from,verbose:true}).some(x=>x.to===pm.to))setTimeout(()=>makeMove(pm.from,pm.to),80); }refreshAnalysis()}
   }
   renderInfo();renderClocks();
  }
 };
 stockfish.onerror=err=>{engineReady=false;clearTimeout(readyTimer);console.error('Stockfish worker error:',err);$('engineDesc').textContent='Full Stockfish worker failed. Verify both stockfish-19-single files.';$('engineStatus').textContent='ENGINE ERROR';try{stockfish.terminate()}catch(_){}stockfish=null};
 stockfish.postMessage('uci');
}
// Stockfish 19's built-in UCI_Elo limiter starts at 1320 Elo. Below that, use
// its Skill Level weakness model plus a short search; values remain estimates, not a rated Elo guarantee.
function configureStrength(elo){
 if(!stockfish||!engineReady)return;
 if(elo>=1320){
  stockfish.postMessage('setoption name UCI_LimitStrength value true');
  stockfish.postMessage('setoption name UCI_Elo value '+Math.max(1320,Math.min(3190,Math.round(elo))));
  stockfish.postMessage('setoption name Skill Level value 20');
 }else{
  stockfish.postMessage('setoption name UCI_LimitStrength value false');
  const skill=Math.max(0,Math.min(10,Math.round((elo-400)/(1320-400)*10)));
  stockfish.postMessage('setoption name Skill Level value '+skill);
 }
}
function moveBudgetForElo(elo){
 if(elo<600)return 180;
 if(elo<800)return 240;
 if(elo<1000)return 320;
 if(elo<1200)return 420;
 if(elo<1320)return 520;
 if(elo<1600)return 700;
 if(elo<1900)return 900;
 return 1200;
}
function computerMove(){
 if(game.game_over()||game.turn()===human||thinking||!gameStarted)return;
 thinking=true;searching=true;renderInfo();
 if(engineReady&&stockfish){
  const elo=Number($('elo').value);
  configureStrength(elo);
  stockfish.postMessage('position fen '+game.fen());
  stockfish.postMessage('go movetime '+moveBudgetForElo(elo));
  return;
 }
 // Clearly marked fallback if the full engine was not installed; never claim it is Stockfish.
 setTimeout(()=>{
  if(!gameStarted||game.game_over()){thinking=false;searching=false;return}
  let elo=Number($('elo').value),depth=elo<600?1:elo<1100?2:elo<1700?2:3;
  let moves=game.moves({verbose:true});if(!moves.length){thinking=false;searching=false;finishGame();return}
  let scored=[];for(let m of moves){game.move(m);let score=minimax(game,depth-1,-Infinity,Infinity,game.turn()==='w');game.undo();if(human==='w')score=-score;scored.push({m,score:score+(Math.random()-.5)*(elo<1000?220:elo<1500?80:18)})}
  scored.sort((a,b)=>b.score-a.score);let choice=scored[0].m;if(elo<700&&Math.random()<.35)choice=scored[Math.floor(Math.random()*Math.min(5,scored.length))].m;
  let m=game.move({from:choice.from,to:choice.to,promotion:choice.promotion});if(m){playMoveSound(m);history=liveMoves();lastMove={from:m.from,to:m.to};viewPly=history.length;reviewMode=false;clocks[m.color]+=increment;armClock()}
  thinking=false;searching=false;renderBoard();renderMoves();refreshAnalysis();if(game.game_over())finishGame();if(premove){let pm=premove;premove=null;if(game.turn()===human&&gameStarted){let valid=game.moves({square:pm.from,verbose:true}).some(x=>x.to===pm.to);if(valid)setTimeout(()=>makeMove(pm.from,pm.to),80)}}renderInfo();renderClocks();
 },50)
}
function finishGame(){stopClock();gameStarted=false;let result=game.in_checkmate()?(game.turn()==='w'?'0-1':'1-0'):game.in_draw()?'1/2-1/2':'*';gameResult=result;endReason='';let msg=game.in_checkmate()?'Checkmate — '+(game.turn()==='w'?'Black':'White')+' wins.':game.in_draw()?'Draw.':'Game over.';$('turnLabel').textContent=msg;$('engineStatus').textContent='FINISHED';renderInfo()}
function setTool(t){tool=t;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===t));$('annotations').classList.toggle('active',t!=='move');renderBoard()}
function refreshAnalysis(){if(!game||game.game_over()){updateEval(game&&game.in_checkmate()?(game.turn()==='w'?-1000:1000):0,latestDepth);return}if(analysisEngine&&analysisReady){analysisSide=game.turn();analysisEngine.postMessage('stop');analysisEngine.postMessage('position fen '+game.fen());analysisEngine.postMessage('go depth 10')}else updateEval(evaluate(game),0)}
function initAnalysis(){analysisEngine=createEngine('./engine/stockfish-19-lite-single.js');if(!analysisEngine){analysisReady=false;return}let readyTimer=setTimeout(()=>{if(!analysisReady){try{analysisEngine.terminate()}catch(_){}analysisEngine=null}},18000);analysisEngine.onmessage=e=>{const line=String(e.data||'');if(line==='uciok')analysisEngine.postMessage('isready');if(line==='readyok'){analysisReady=true;clearTimeout(readyTimer);refreshAnalysis()}if(line.startsWith('info ')&&line.includes(' score cp ')){const m=line.match(/ score cp (-?\d+)/),d=line.match(/ depth (\d+)/);if(m)updateEval(Number(m[1])*(analysisSide==='w'?1:-1),d?Number(d[1]):0)}else if(line.startsWith('info ')&&line.includes(' score mate ')){const m=line.match(/ score mate (-?\d+)/),d=line.match(/ depth (\d+)/);if(m)updateEval((Number(m[1])>0?100000:-100000)*(analysisSide==='w'?1:-1),d?Number(d[1]):0,true)}};analysisEngine.onerror=()=>{analysisReady=false;try{analysisEngine.terminate()}catch(_){}analysisEngine=null};analysisEngine.postMessage('uci')}
$('evalToggle').onclick=()=>{const w=$('evalWrap'),show=w.style.display==='none';w.style.display=show?'':'none';$('evalToggle').textContent=show?'▥ Hide evaluation':'▥ Show evaluation';$('evalToggle').setAttribute('aria-pressed',String(show))};
$('themeBtn').onclick=()=>{let root=document.documentElement;root.dataset.theme=root.dataset.theme==='light'?'dark':'light';$('themeBtn').textContent=root.dataset.theme==='light'?'☾':'☼'};
$('soundBtn').onclick=()=>{soundEnabled=!soundEnabled;$('soundBtn').textContent=soundEnabled?'♫':'♩';$('soundBtn').setAttribute('aria-pressed',String(soundEnabled));$('soundBtn').title=soundEnabled?'Mute sound effects':'Enable sound effects';if(soundEnabled){playSound('move');audio()}};
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('annotateBtn').onclick=()=>{$('annotationDrawer').classList.add('open');$('annotationDrawer').setAttribute('aria-hidden','false');setTool('arrow')};$('closeAnnotations').onclick=()=>{$('annotationDrawer').classList.remove('open');$('annotationDrawer').setAttribute('aria-hidden','true');marks=[];renderMarks();setTool('move')};$('clearMarksDrawer').onclick=()=>{marks=[];renderMarks()};document.querySelectorAll('.colorpick').forEach(b=>{b.style.setProperty('--mark-color',b.dataset.color);b.onclick=()=>{markColor=b.dataset.color;const custom=$('markColorCustom');if(custom)custom.value=markColor;document.querySelectorAll('.colorpick').forEach(x=>x.classList.toggle('active',x===b))}});
const markCustom=$('markColorCustom');if(markCustom)markCustom.addEventListener('input',()=>{markColor=markCustom.value;document.querySelectorAll('.colorpick').forEach(x=>x.classList.remove('active'));renderMarks()});
const lightPicker=$('boardLightColor'),darkPicker=$('boardDarkColor');if(lightPicker)lightPicker.addEventListener('input',()=>{boardLight=lightPicker.value;applyBoardColors()});if(darkPicker)darkPicker.addEventListener('input',()=>{boardDark=darkPicker.value;applyBoardColors()});const resetBoardColors=$('resetBoardColors');if(resetBoardColors)resetBoardColors.onclick=()=>{boardLight='#e8e8d8';boardDark='#7d9875';applyBoardColors()};applyBoardColors();
$('elo').onchange=()=>{function showCopyResult(btn,ok,label){const old=btn.textContent;btn.textContent=ok?'Copied!':'Copy failed';btn.title=ok?label+' copied to clipboard':'Clipboard unavailable; allow clipboard access and retry';btn.style.borderColor=ok?'var(--accent)':'#d97979';setTimeout(()=>{btn.textContent=old;btn.style.borderColor='';btn.title=label},1600)}
$('fenBtn').onclick=async()=>{const target=displayGame();const ok=await copyText(target.fen());showCopyResult($('fenBtn'),ok,'Copy FEN')};
$('pgnBtn').onclick=async()=>{const ok=await copyText(makeStandardPGN());showCopyResult($('pgnBtn'),ok,'Copy PGN')};
$('resignBtn').onclick=()=>{if(!gameStarted||gameResult!=='*'||game.game_over())return;if(!confirm('Resign this game?'))return;gameResult=human==='w'?'0-1':'1-0';endReason='RESIGNED — '+(human==='w'?'Black':'White')+' wins by resignation';gameStarted=false;thinking=false;searching=false;clockArmed=false;stopClock();if(engineTimer){clearTimeout(engineTimer);engineTimer=null}if(stockfish)try{stockfish.postMessage('stop')}catch(_){}if(analysisEngine)try{analysisEngine.postMessage('stop')}catch(_){}$('engineStatus').textContent='RESIGNED';$('resignBtn').disabled=true;$('resignBtn').textContent='⚑ Resigned';renderInfo();renderClocks();};
$('eloLabel').textContent=$('elo').value+' Elo';renderInfo()};
$('sideSeg').querySelectorAll('button').forEach(b=>b.onclick=()=>{document.querySelectorAll('#sideSeg button').forEach(x=>x.classList.toggle('active',x===b));});
function setupGame(side){playSound('start');human=side==='random'?(Math.random()<.5?'w':'b'):side==='white'?'w':'b';orientation=human;game=new Chess();history=[];marks=[];selected=null;legal=[];lastMove=null;viewPly=0;reviewMode=false;gameStarted=true;thinking=false;searching=false;gameResult='*';endReason='';$('resignBtn').disabled=false;$('resignBtn').textContent='⚑ Resign';clockArmed=false;premove=null;clockMode=$('time').value;let parts=clockMode.split('+');clocks={w:parts[0]==='none'?0:Number(parts[0]),b:parts[0]==='none'?0:Number(parts[0])};increment=Number(parts[1]||0);stopClock();renderClocks();renderBoard();renderMoves();$('engineStatus').textContent=engineReady?'READY':stockfish?'LOADING':'FALLBACK';$('notes').value='';refreshAnalysis();if(human==='b')setTimeout(computerMove,250)}
$('startBtn').onclick=()=>setupGame(document.querySelector('#sideSeg button.active').dataset.value);
$('newBtn').onclick=()=>setupGame(document.querySelector('#sideSeg button.active').dataset.value);
function stopClock(){if(timer)clearInterval(timer);timer=null}
function startClock(){lastTick=Date.now();renderClocks();if(clockMode==='none'||!clockArmed)return;timer=setInterval(()=>{if(!gameStarted||game.game_over()||!clockArmed){lastTick=Date.now();return}let now=Date.now(),dt=(now-lastTick)/1000;lastTick=now;let side=game.turn();clocks[side]=Math.max(0,clocks[side]-dt);renderClocks();if(clocks[side]<=0){playSound('timeover');gameStarted=false;stopClock();$('turnLabel').textContent=(side==='w'?'White':'Black')+' ran out of time';gameResult=side==='w'?'0-1':'1-0';$('engineStatus').textContent='TIME';renderInfo()}},100)}
function armClock(){if(clockMode==='none'||clockArmed)return;clockArmed=true;lastTick=Date.now();if(!timer)startClock();renderClocks()}
function renderClocks(){let w=$('topClock'),b=$('bottomClock');let topSide=orientation==='w'?'b':'w',bottomSide=orientation==='w'?'w':'b';w.textContent=formatTime(clocks[topSide]);b.textContent=formatTime(clocks[bottomSide]);w.classList.toggle('active',game.turn()===topSide&&gameStarted);b.classList.toggle('active',game.turn()===bottomSide&&gameStarted&&clockArmed)}
function formatTime(t){if(clockMode==='none')return '∞';t=Math.ceil(t);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
$('undoBtn').onclick=()=>{if(thinking||!gameStarted)return;if(game.history().length){game.undo();if(game.turn()!==human&&game.history().length)game.undo();history=liveMoves();viewPly=history.length;reviewMode=false;lastMove=history.length?{from:history[history.length-1].from,to:history[history.length-1].to}:null;selected=null;legal=[];marks=[];renderBoard();renderMoves();refreshAnalysis();renderClocks();renderInfo()}};
$('firstMove').onclick=()=>navigateTo(0);$('prevMove').onclick=()=>navigateTo((reviewMode?viewPly:liveMoves().length)-1);$('nextMove').onclick=()=>navigateTo((reviewMode?viewPly:liveMoves().length)+1);$('lastMove').onclick=()=>navigateTo(liveMoves().length);
// Clear marks is wired to the existing clearMarksDrawer button above.
$('clearNotes').onclick=()=>{$('notes').value=''};
async function copyText(text){
 try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);return true}}catch(e){console.warn('Clipboard API failed; trying selection fallback',e)}
 const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';ta.style.left='-9999px';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,ta.value.length);let ok=false;try{ok=document.execCommand('copy')}catch(e){console.warn('Clipboard fallback failed',e)}ta.remove();return ok;
}
function makeStandardPGN(){
 const moves=liveMoves();
 let result=gameResult||'*';
 if(game.in_checkmate())result=game.turn()==='w'?'0-1':'1-0';
 else if(game.is_draw&&game.is_draw())result='1/2-1/2';
 else if(game.in_draw())result='1/2-1/2';
 const now=new Date();
 const dateTag=[now.getUTCFullYear(),String(now.getUTCMonth()+1).padStart(2,'0'),String(now.getUTCDate()).padStart(2,'0')].join('.');
 const timeTag=[now.getUTCHours(),now.getUTCMinutes(),now.getUTCSeconds()].map((v)=>String(v).padStart(2,'0')).join(':');
 const esc=v=>String(v??'').replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/[\r\n]/g,' ');
 const termination=endReason.includes('resignation')?(human==='w'?'White resigned':'Black resigned'):game.in_checkmate()?(result==='1-0'?'White won by checkmate':'Black won by checkmate'):(game.in_draw()?'Draw':result!=='*'?'Game ended':'Unterminated');
 const whiteName=human==='w'?'Human':'Stockfish 19';
 const blackName=human==='b'?'Human':'Stockfish 19';
 const tags=[
  ['Event','Live Chess'],['Site','Quiet Square Chess Studio'],['Date',dateTag],['Round','-'],
  ['White',whiteName],['Black',blackName],['Result',result],['CurrentPosition',game.fen()],
  ['Timezone','UTC'],['UTCDate',dateTag],['UTCTime',timeTag],['WhiteElo',human==='w'?'?':String($('elo').value)],
  ['BlackElo',human==='b'?'?':String($('elo').value)],['TimeControl',String(clockMode||600)],
  ['Termination',termination],['StartTime',timeTag],['EndDate',dateTag],['EndTime',timeTag]
 ];
 let out=tags.map(([k,v])=>`[${k} "${esc(v)}"]`).join('\n')+'\n\n';
 const san=moves.map(m=>m.san);let tokens=[];
 for(let i=0;i<san.length;i+=2){tokens.push((Math.floor(i/2)+1)+'.',san[i]);if(san[i+1])tokens.push(san[i+1]);}
 tokens.push(result);
 // PGN movetext wrapped at 80 columns for broad compatibility with analysis sites.
 let lines=[],line='';for(const token of tokens){if(line && (line+' '+token).length>80){lines.push(line);line=token}else line+=(line?' ':'')+token}if(line)lines.push(line);
 const note=$('notes').value.trim();if(note)lines.push('', '{ Notes: '+note.replace(/[{}]/g,'').replace(/[\r\n]+/g,' ')+' }');
 return out+lines.join('\n')+'\n';
}
function showCopyResult(btn,ok,label){const old=btn.textContent;btn.textContent=ok?'Copied!':'Copy failed';btn.title=ok?label+' copied to clipboard':'Clipboard unavailable; allow clipboard access and retry';btn.style.borderColor=ok?'var(--accent)':'#d97979';setTimeout(()=>{btn.textContent=old;btn.style.borderColor='';btn.title=label},1600)}
$('fenBtn').onclick=async()=>{const target=displayGame();const ok=await copyText(target.fen());showCopyResult($('fenBtn'),ok,'Copy FEN')};
$('pgnBtn').onclick=async()=>{const ok=await copyText(makeStandardPGN());showCopyResult($('pgnBtn'),ok,'Copy PGN')};
$('resignBtn').onclick=()=>{if(!gameStarted||gameResult!=='*'||game.game_over())return;if(!confirm('Resign this game?'))return;gameResult=human==='w'?'0-1':'1-0';endReason='RESIGNED — '+(human==='w'?'Black':'White')+' wins by resignation';gameStarted=false;thinking=false;searching=false;clockArmed=false;stopClock();if(engineTimer){clearTimeout(engineTimer);engineTimer=null}if(stockfish)try{stockfish.postMessage('stop')}catch(_){}if(analysisEngine)try{analysisEngine.postMessage('stop')}catch(_){}$('engineStatus').textContent='RESIGNED';$('resignBtn').disabled=true;$('resignBtn').textContent='⚑ Resigned';renderInfo();renderClocks();};
$('eloLabel').textContent=$('elo').value+' Elo';
renderBoard();renderMoves();$('topClock').textContent='10:00';$('bottomClock').textContent='10:00';initEngine();initAnalysis();updateEval(0,0);$('engineDesc').textContent='Loading full Stockfish 19 single-threaded engine…';
})();
