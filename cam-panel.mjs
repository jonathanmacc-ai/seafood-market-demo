import {cameraUI} from './cam-shared.mjs?v=33z-poc1250';

const tools=`
<div id="pView">
 <canvas id="pImage" aria-label="取景窗"></canvas>
 <div id="pInfo"></div><output id="shotNote" hidden></output>
 <div id="pStick" aria-label="移動"><i></i></div>
 <div id="pLift"><button id="pUp">＋</button><button id="pDown">−</button></div>
 <div id="pPeople" class="pocBar" hidden></div>
 ${cameraUI.air}
</div>`;
const style=`
#studio{position:fixed;top:0;left:0;transform-origin:0 0;overflow:hidden;overscroll-behavior:none;touch-action:manipulation;-webkit-text-size-adjust:100%;text-size-adjust:100%;z-index:1000;display:flex;flex-direction:column;min-height:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);background:#081516;color:#ebf5ef;font:14px system-ui,sans-serif;color-scheme:dark}
#studio [hidden]{display:none!important}
#studio .pocBar{flex:none}
#studio button,#studio input,#studio select,#studio a{font:inherit;color:inherit;letter-spacing:normal;border:1px solid #49605e;background:#223a3b;border-radius:8px;padding:8px;min-height:36px;cursor:pointer}
#studio button:hover{border-color:#91b9b1}
#studio button:disabled{opacity:.45}
#studio button.hot,#studio button[aria-pressed=true],#studio a{color:#142425;background:#ffda85;text-decoration:none;font-weight:650}
#studio #pTake,#studio #pRec{background:#ac392e;color:white}
#pView{min-height:0;flex:1;overflow:hidden;position:relative;display:flex;align-items:center;justify-content:center;touch-action:none;background:#030a0b}
#pImage{display:block;width:auto;height:auto;max-width:100%;max-height:100%;object-fit:contain}
#pInfo,#shotNote{position:absolute;pointer-events:none;padding:5px 9px;border-radius:7px;color:#ffedbf;background:#0a1c1de0;font:12px ui-monospace,monospace;font-variant-numeric:tabular-nums;max-width:93%}
#pInfo{left:8px;top:7px}
#shotNote{left:50%;transform:translateX(-50%);bottom:8px;z-index:40;text-align:center;color:#fff;font:600 14px system-ui}
#studio #pPeople{position:absolute;bottom:4px;z-index:23;max-width:99%;flex-wrap:wrap;border-radius:8px;justify-content:center}
#pPeople button,#pLift{display:flex;align-items:center;gap:5px}
#pStick,#pLift{position:absolute;bottom:12px;touch-action:none}
#pStick{left:14px;width:clamp(64px,11vh,112px);aspect-ratio:1;display:grid;place-items:center;border:1px solid #def7e780;background:#0b222685;border-radius:50%}
#pStick i{width:43%;aspect-ratio:1;border-radius:50%;background:#ffd878cf;border:1px solid #fff6dc}
#pLift{right:12px;flex-direction:column}
#studio #pLift button{width:44px;height:43px;background:#112525b8;border:1px solid #b1e0d690;font-size:20px;touch-action:none;padding:0}
#studio #pGrid{--sep:16.6667%;cursor:crosshair}
#studio #pMarks i{box-sizing:border-box;cursor:grab}
#studio #pMenu select{max-width:110px}
#studio #pInfo{white-space:nowrap}
#studio:has(#pAir:not([hidden])) #pInfo{top:auto;left:50%;bottom:7px;transform:translateX(-50%)}
#studio #pDock{position:absolute;right:12px;top:54px;z-index:30;background:#0b2124f5;box-shadow:0 10px 42px #0007;border:1px solid #506b69;border-radius:12px;width:min(330px,96%);max-height:calc(100% - 66px);overflow:auto;overscroll-behavior:contain;padding:12px;touch-action:pan-y}
#pDock .row,#pDock label,#pShelf .row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:5px 0}
#pDock label{justify-content:space-between}
#studio input[type=range]{width:58%;padding:0;accent-color:#ffd878;touch-action:pan-y}
#studio input[type=number]{width:68px}
#pDock h3,#pShelf h3{font-size:16px;margin:4px 0;color:#ffda85;flex:1}
#studio dialog{width:min(530px,96vw);max-height:88dvh;background:#10282b;color:#e6f2ed;border:1px solid #54716f;border-radius:14px;padding:15px;overflow:auto}
#studio dialog::backdrop{background:#0009}
#studio dialog p{font-size:13px;line-height:1.5;margin:8px 0;color:#b6d0ce}
#studio dialog input[type=text]{min-width:100px;flex:1}
#studio dialog .line{padding:6px 0;border-bottom:1px solid #385453}
#studio dialog strong{flex:1;min-width:100px;overflow-wrap:anywhere}
#studio .right{margin-left:auto}
#studio #pProgress{width:100%;accent-color:#ffd878}
#studio.big #pView{flex:1}
#studio :focus-visible{outline:2px solid #ffda85}
@media(max-height:510px){#pStick,#pLift{bottom:4px}#studio #pLift button{height:34px;min-height:32px}#studio #pInfo{font-size:10px}#studio #pDock{top:39px;max-height:calc(100% - 45px)}}
@media(max-width:560px){#studio #pDock{top:auto;bottom:0;right:0;width:100%;max-height:44dvh;border-radius:12px 12px 0 0}#studio #pInfo{font-size:11px}}
`;

const fitStyle=`
#studio :is(#pTop,#pMenu,#pBar,#pView){min-width:0;max-width:100%}
#studio #pTop #pFit{color:#ffda85}
#studio #pTop #pExit{position:sticky;right:0;box-shadow:4px 0 #112224}
#studio #pShelf{max-width:calc(var(--span) - 12px);max-height:calc(var(--available) - 12px)}
#studio.short #pTracks{height:46px}
#studio.tiny :is(#pTracks,#pMenu){display:none}
#studio.tiny #pStick{width:48px}
#studio #pDock{max-height:calc(100% - 52px)}
@media(max-width:560px){#studio #pDock{max-height:48%}}
@media(max-width:610px){#studio #pTop b{display:none}}
@media(max-width:390px){#studio #pTop{gap:3px;padding-inline:3px}#studio #pTop button{min-width:30px;padding-inline:5px}}
@media(pointer:coarse),(max-width:950px){
 #studio input:not([type=range]),#studio select{font-size:16px!important}
 #studio #pTop #pRatio{max-width:87px}
}
`;

export function buildPanel(){
  const root=document.createElement('section');
  root.id='studio';root.lang='zh-HK';root.hidden=true;
  root.innerHTML=`<style>${style}${cameraUI.style}${fitStyle}</style>${cameraUI.top}${tools}${cameraUI.bar}${cameraUI.deck}
    <aside id="pDock" hidden></aside><dialog id="pShelf"></dialog>`;
  const fit=document.createElement('button');
  fit.id='pFit';fit.textContent='復位';fit.title='回到入鏡時嘅視野';
  root.querySelector('#pExit').before(fit);
  document.body.append(root);
  root.querySelector('#pExtra').innerHTML=`
    <button id="pNew">＋ 新板</button><button id="pLoad">載入</button><button id="pAdd">＋ 加入鏡頭</button>
    <button id="pRec">● 錄鏡頭</button><button id="pPrev">−1 格</button><button id="pNext">＋1 格</button>
    <button id="pFocus">對焦</button><button id="pLens" aria-label="鏡頭參數" aria-expanded="false">光學</button>`;
  return root;
}

// The visual viewport can move independently of the layout viewport in a
// mobile webview. Keep both ends of the editor inside the visible rectangle.
export function fitStudio(root){
  const viewport=window.visualViewport;
  function fit(){
    if(root.hidden)return;
    const {width,height,offsetLeft,offsetTop,scale}=viewport??{
      width:innerWidth,height:innerHeight,offsetLeft:0,offsetTop:0,scale:1};
    if(!(width>0&&height>0&&scale>0))return;
    const w=width*scale,h=height*scale;
    Object.assign(root.style,{width:w+'px',height:h+'px',
      transform:scale===1&&!offsetLeft&&!offsetTop?'none':
        'translate('+offsetLeft+'px,'+offsetTop+'px) scale('+1/scale+')'});
    root.classList.toggle('short',h<330);
    root.classList.toggle('tiny',h<245);
    root.style.setProperty('--available',height+'px');
    root.style.setProperty('--span',width+'px');
  }
  viewport?.addEventListener('resize',fit);
  viewport?.addEventListener('scroll',fit);
  window.addEventListener('resize',fit);
  window.addEventListener('pageshow',fit);
  return fit;
}
