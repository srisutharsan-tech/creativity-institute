(() => {
  const boardEl = document.getElementById('chessboard');
  if (!boardEl) return;

  function showLoadError(message) {
    boardEl.innerHTML = '';
    const notice = document.createElement('div');
    notice.className = 'board-error';
    notice.textContent = message;
    boardEl.appendChild(notice);
  }

  function loadEngine(urls) {
    return new Promise((resolve, reject) => {
      if (typeof window.Chess === 'function') return resolve();
      const tryNext = () => {
        const url = urls.shift();
        if (!url) return reject(new Error('Chess engine could not be loaded.'));
        const script = document.createElement('script');
        script.src = url;
        script.onload = () => typeof window.Chess === 'function'
          ? resolve()
          : tryNext();
        script.onerror = tryNext;
        document.head.appendChild(script);
      };
      tryNext();
    });
  }

  loadEngine([
    'https://cdnjs.cloudflare.com/ajax/libs/chess.js/0.13.4/chess.min.js',
    'https://cdn.jsdelivr.net/npm/chess.js@0.13.4/chess.min.js'
  ]).then(startChessApp).catch(() => {
    showLoadError('The chess engine could not load. Please check your internet connection and refresh this page.');
  });

  function startChessApp() {
  const game = new Chess();
  const pieces = { w:{k:'♔',q:'♕',r:'♖',b:'♗',n:'♘',p:'♙'}, b:{k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'} };
  const files = 'abcdefgh';
  let selected = null, legalTargets = [], flipped = false, humanColor = 'w', mode = 'bot', lastMove = null;
  const $ = id => document.getElementById(id);

  function render() {
    boardEl.innerHTML = '';
    const rows = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    const cols = flipped ? [7,6,5,4,3,2,1,0] : [0,1,2,3,4,5,6,7];
    rows.forEach(r => cols.forEach(c => {
      const square = files[c] + (8-r);
      const piece = game.get(square);
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'square ' + ((r+c)%2===0?'light':'dark');
      el.setAttribute('role','gridcell'); el.setAttribute('aria-label', square + (piece ? ' ' + (piece.color==='w'?'white ':'black ') + piece.type : ''));
      if (selected === square) el.classList.add('selected');
      if (legalTargets.includes(square)) el.classList.add(piece ? 'capture' : 'legal');
      if (lastMove && (lastMove.from===square || lastMove.to===square)) el.classList.add('last');
      if (piece) { const span=document.createElement('span'); span.className='piece'; span.textContent=pieces[piece.color][piece.type]; el.appendChild(span); }
      el.addEventListener('click', () => onSquare(square));
      boardEl.appendChild(el);
    }));
    updateInfo();
  }
  function updateInfo() {
    const side = game.turn()==='w'?'White':'Black';
    $('turnLabel').textContent = game.game_over() ? 'Game finished' : side + ' to move';
    $('moveCount').textContent = game.history().length;
    const hist = game.history({verbose:true});
    $('moveList').innerHTML = '';
    if (!hist.length) { const li=document.createElement('li'); li.className='empty-moves'; li.textContent='Moves will appear here.'; $('moveList').appendChild(li); }
    for(let i=0;i<hist.length;i+=2){
      const li=document.createElement('li');
      li.textContent = `${Math.floor(i/2)+1}. ${hist[i].san}${hist[i+1]?'   '+hist[i+1].san:''}`;
      $('moveList').appendChild(li);
    }
    let title='Game in progress', text=side+' to move.';
    if(game.in_checkmate()){title='Checkmate';text=(game.turn()==='w'?'Black':'White')+' wins by checkmate.';}
    else if(game.in_draw()){title='Draw';text='The game has ended in a draw.';}
    else if(game.in_check()){title='Check!';text=side+' is in check.';}
    $('statusTitle').textContent=title; $('statusText').textContent=text;
  }
  function onSquare(square) {
    if (game.game_over()) return;
    if (mode==='bot' && game.turn()!==humanColor) return;
    const piece=game.get(square);
    if (selected && legalTargets.includes(square)) {
      const move=game.move({from:selected,to:square,promotion:'q'});
      if(move){lastMove={from:move.from,to:move.to};selected=null;legalTargets=[];render();if(mode==='bot'&&!game.game_over())setTimeout(botMove,220);return;}
    }
    if(piece && piece.color===game.turn()){
      selected=square; legalTargets=game.moves({square, verbose:true}).map(m=>m.to);
    } else { selected=null; legalTargets=[]; }
    render();
  }
  function botMove(){
    if(game.game_over()||game.turn()===humanColor)return;
    const moves=game.moves({verbose:true}); if(!moves.length)return;
    const level=$('difficulty').value;
    let chosen;
    if(level==='beginner') chosen=moves[Math.floor(Math.random()*moves.length)];
    else {
      const scored=moves.map(m=>({m,score:(m.captured?({p:1,n:3,b:3,r:5,q:9}[m.captured]||0):0)+(m.san.includes('#')?1000:0)+(m.san.includes('+')?1.2:0)+(Math.random()*(level==='advanced'?0.25:2.5))}));
      scored.sort((a,b)=>b.score-a.score);
      chosen=level==='advanced'?scored[0].m:scored[Math.floor(Math.random()*Math.min(4,scored.length))].m;
    }
    const move=game.move(chosen); if(move)lastMove={from:move.from,to:move.to};selected=null;legalTargets=[];render();
  }
  function startGame(){
    game.reset(); selected=null;legalTargets=[];lastMove=null;flipped=false;
    mode=$('mode').value;humanColor=$('side').value;
    if(mode==='bot'&&humanColor==='b')setTimeout(botMove,250);
    render();
  }
  $('newGame').addEventListener('click',startGame);
  $('flipBoard').addEventListener('click',()=>{flipped=!flipped;render();});
  $('undoMove').addEventListener('click',()=>{
    if(!game.history().length)return;
    game.undo(); if(mode==='bot'&&game.history().length&&game.turn()!==humanColor)game.undo();
    selected=null;legalTargets=[];const h=game.history({verbose:true});lastMove=h.length?{from:h[h.length-1].from,to:h[h.length-1].to}:null;render();
  });
  $('mode').addEventListener('change',()=>{$('difficulty').disabled=$('mode').value==='local';$('side').disabled=$('mode').value==='local';});
  $('difficulty').disabled=false;
  startGame();
  }
})();
