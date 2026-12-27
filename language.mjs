// The game keeps its original Hong Kong labels as message keys. Localize
// only the view, never product IDs, quantities, character codes or actions.
const english={
  '放上枱面':'Set on counter','放上四轆車':'Load trolley','放上直立車':'Load hand truck','放上木卡板':'Load pallet',
  '拿起貨物…':'Lifting…','慢慢放低…':'Setting down…','蹲低放低…':'Lowering to floor…','放低':'Set down',
  '拎白膠板':'Take cover','蓋上白膠板':'Fit cover','揭起白膠板':'Lift cover','放返板架':'Return cover',
  '行近未封嘅冰檯':'Walk to an uncovered section','先搬開枱面嘅貨':'Clear this section first',
  '開燈':'Lights on','熄燈':'Lights off','封檯 {0} / {1} · {2}':'Covers {0} / {1} · {2}',
  '去右邊板架':'Rack on the right','去冰檯':'Go to the ice counter','去板架旁邊熄燈':'Switch off at the rack',
  '先揭板再賣魚':'Uncover the display to serve','開關燈':'Light switch','撳開關…':'Switching…',
  '收檔':'Close up','去板架':'Go to rack','去封檯':'Go to counter','去熄燈':'Go to switch','搬貨':'Move stock',
  '封好冰檯':'Counter covered','封檯中…':'Fitting cover…','搬膠板…':'Moving cover…',
  '魚部開檔｜試玩版':'Fish Market | Playtest','魚部':'Fish ','開檔':'Market','0 / 3 單':'0 / 3 orders','營業額':'Sales',
  '設定':'Settings','遊戲設定':'Game settings','語言':'Language','關閉設定':'Close settings',
  '手機':'Phone','手機 (P)':'Phone (P)','環境聲':'Ambient sound','聲音開':'Sound on','靜音':'Muted','無聲音':'No audio',
  '入工作區':'Staff area','返出嚟':'Exit area','睇角色':'Character','返去行路':'Walk','全螢幕':'Fullscreen','退出全螢幕':'Exit fullscreen',
  '收起手機':'Put phone away','收起':'Put away','行住睇':'Read while walking','錄低第三身畫面':'Record gameplay','下載影片 ↓':'Download video ↓',
  '角色碼（唔分大小楷）':'Character code (case insensitive)','原角色':'Original','紅衫':'Red jacket','黃衫':'Yellow shirt',
  '輸入角色碼':'Enter code','切換':'Switch','錄影只會儲存喺呢部裝置。':'Videos are saved on this device only.',
  '瀏覽器未支援錄影':'Recording unavailable','設定已儲存':'Settings saved','角色碼無效，請核對串法。':'Invalid character code. Check the spelling.',
  '載入角色中…':'Loading character…','已切換至 {0}':'Playing as {0}','載入失敗，請再試。':'Could not load. Try again.',
  '錄影完成，請下載儲存。':'Download your video to save it.','未能錄影，請再試。':'Could not record. Try again.',
  '■  停止  {0}':'■  Stop  {0}','瀏覽器未能啟動錄影。':'Recording could not start in this browser.',
  '準備開檔…':'Opening the market…','載入魚檔場景…':'Loading market…','載入魚檔場景… {0} / {1}':'Loading market… {0} / {1}',
  '載入失敗，請重新整理。{0}':'Could not load the game. Refresh the page.{0}','載入角色…':'Loading character…',
  '可探索的魚部三維場景':'3D fish market','跑':'Run','跳':'Jump','移動搖桿':'Movement joystick','推車控制':'Trolley controls',
  '推拉速度':'Travel speed','轉軚':'Steering','推':'Push','拉':'Pull','右轉':'Right','左轉':'Left','停':'Stop','直行':'Straight',
  'WASD 行路':'WASD Walk','Shift 跑':'Shift Run','空白鍵跳':'Space Jump','E 互動':'E Interact','I 帶路':'I Guide','P 手機':'P Phone',
  'P 收起手機':'P Put away','左掣拖鏡':'Drag to look','Esc 自由轉鏡':'Esc Free look','Esc 左掣拖鏡':'Esc Drag to look',
  '三文魚頭':'Salmon head','三文魚腩':'Salmon belly','三文魚扒':'Salmon steak','三文魚柳':'Salmon fillet','三文魚尾':'Salmon tail',
  '灰馬頭扒':'Grey tilefish steak','吞拿魚扒':'Tuna steak','馬交魚扒':'Spanish mackerel steak','金馬頭扒':'Golden tilefish steak','Tilapia 魚柳':'Tilapia fillet',
  '短冰檯':'Short counter','長冰檯磅':'Long counter scale','短冰檯磅':'Short counter scale','交貨位':'Pickup counter','交貨':'Hand over order',
  '陳太':'Mrs. Chan','何先生':'Mr. Ho','林小姐':'Ms. Lam','{0} / {1} 單':'{0} / {1} orders','客單 {0}':'Order {0}',
  '要 {0} · {1}/kg':'{0} · {1}/kg','已包好 {0} × {1}':'Packed · {0} × {1}','手上有 {0} × {1}':'Holding · {0} × {1}',
  '揀魚':'Choose fish','磅重':'Weigh','電子磅貨品掣':'Scale product keys','減一件':'Remove one','加一件':'Add one',
  '返回':'Back','拎返袋魚':'Take bag','確認':'Confirm','收檔喇！':'Shift complete','再開一檔':'New shift',
  '揀魚　{0}　{1}':'Choose fish · {0} · {1}','{0}　客單　{1}　{2}':'{0} · Order · {1} · {2}',
  '撳冰檯上嘅魚，或者揀下面嘅魚名':'Select fish on the counter or choose a name below.',
  '{0} · 每件約 {1} g':'{0} · About {1} g each','請選擇貨品':'Select product','{0} 件':'Qty {0}',
  '撳貨品掣或數字鍵 1–9、0':'Select a product or press 1–9 or 0.','撳咗{0}，請改揀{1}':'You selected {0}. Choose {1}.',
  '貨品同重量都啱，撳 E 貼標籤':'Product and weight match. Apply the label.','仲差 {0} g':'{0} g short','多咗 {0} g':'{0} g over',
  '返去揀魚':'Choose again','拎魚入袋':'Bag fish','貼標籤':'Apply label','收錢交貨':'Take payment',
  '有車擋住，請先騰空去掛袋位同電子磅嘅通道':'Move the trolley blocking the bags or scale.',
  '伸手拎{0}':'Picking up {0}','攞袋裝魚':'Bagging fish','拎去電子磅':'Taking fish to the scale',
  '呢款係{0}，客人要{1}。再揀過。':'That’s {0}. The customer ordered {1}. Try again.',
  '請撳「{0}」':'Select {0}.','要 {0}，請加減件數。':'Adjust the quantity to reach {0}.',
  '完成 {0} 張客單 · 營業額 {1} · 換桶超時 {2} 次':'Orders filled · {0}   Sales · {1}   Late bucket changes · {2}',
  '木卡板':'Pallet','四轆車':'Flatbed trolley','綠色直立車':'Hand truck','唧車':'Pallet jack',
  '前面有嘢擋住，行近少少再試':'Path blocked. Move closer and try again.',
  '呢度擺唔落紅籃，行開少少再試':'No room for the red basket. Move over and try again.',
  '附近有嘢擋住，移開少少再放':'Blocked. Move over before setting it down.','行近有空位嘅檯邊':'Find a free counter edge.',
  '行近水桶或黑色去水位':'Move closer to a bucket or black drain.','行近鐵鈎或藍籃':'Move closer to the hook or blue basket.',
  '將藍籃拖到製冰櫃前，掛好鐵鈎':'Pull the blue basket to the ice machine and hang up the hook.',
  '去電子磅條路有嘢擋住':'The path to the scale is blocked.','條路唔通，試吓推開架車':'Path blocked. Move the trolley.',
  '呢度唔夠位，行開少少再試':'No room here. Move over and try again.',
  '黃車頂住咗，退半步再轉彎':'Mop cart blocked. Step back before turning.','藍籃頂住咗，退半步再轉彎':'Basket blocked. Step back before turning.',
  '放地下':'Put on floor','攞地拖':'Take mop','拖黃車':'Pull mop cart','拎紅籃':'Take red basket','拎水桶':'Take bucket',
  '攞鐵鈎':'Take hook','攞冰鏟':'Take scoop','鬆鈎':'Unhook','勾藍籃':'Hook blue basket','鏟冰落籃':'Scoop ice into basket',
  '掛鈎':'Hang hook','放鏟':'Return scoop','搬起紙箱':'Pick up box','放手':'Release','E 放低紅籃':'E Set down basket','R 放地下':'R Put on floor',
  '連貨一齊拎':'Take the basket and its contents','WASD 拖車':'WASD Pull cart','M 停車攞地拖':'M Park and take mop',
  '地拖濕透':'Mop soaked','返黃車撳 E 扭乾':'Return to the cart and press E to wring it out',
  'E 來回拖地':'E Mop back and forth','行近積水撳 E 吸水':'Move to a puddle and press E to mop',
  'E 拖黃車':'E Pull mop cart','M 攞地拖':'M Take mop','向前倒入去水位':'Pour forward into the drain',
  '對準滴水位':'Line up under the drip','搵空位放低水桶':'Find space to put the bucket down',
  '冰已裝好，放低冰鏟':'Basket full. Put the scoop down.','喺製冰櫃前鏟冰入藍籃':'Fill the blue basket at the ice machine',
  '拖緊滿籃冰':'Pulling a full basket of ice','掛好鐵鈎，再攞綠色冰鏟':'Hang the hook, then take the green scoop',
  '拖緊藍籃':'Pulling blue basket','用鐵鈎勾住籃嘅手抽窿':'Hook the basket through its handle',
  'E 放上去':'E Place on top','E 蹲低放箱':'E Set down box','叉已插好，可以升起':'Forks seated. Ready to lift.',
  '對準木卡板向前推，插到底':'Push the forks all the way into the pallet','頂住咗，試吓退後轉軚':'Blocked. Back up and turn.',
  '上推下拉':'Up to push, down to pull','左右轉軚':'Slide to steer','W 推':'W Push','S 拉':'S Pull','A / D 轉軚':'A / D Steer',
  '行去車側可以搬箱':'Pick up boxes from the side','地下紙箱':'Box on floor','行近扶手可以推車':'Move to the handle to push',
  '後備桶':'Spare bucket','已到{0}':'At {0}','左撥右轉':'Slide left to turn right','右撥左轉':'Slide right to turn left',
  'A 右轉':'A Right','D 左轉':'D Left','反方向回軚':'Steer back to centre','滑返中間回軚':'Slide to centre to straighten',
  '對準卡板推到底':'Push forks fully into pallet','紅籃冰兜':'Red basket counter','外側冰兜':'Outer counter','魚腩角':'Salmon belly corner',
  '缺桶':'No bucket','滿瀉':'Overflow','超時！快換桶':'Overdue! Replace bucket',
  '吸水中…':'Mopping…','扭乾中…':'Wringing…','停車放手':'Park cart','扭乾地拖':'Wring out mop','返黃車扭乾':'Wring at cart',
  '吸水':'Mop up','放回地拖':'Return mop','返黃車':'Return to cart','升緊卡板':'Lifting pallet','降緊卡板':'Lowering pallet',
  '降下卡板':'Lower pallet','升起卡板':'Lift pallet','放返紅籃原位':'Return red basket','放低紅籃':'Set down basket',
  '倒水中…':'Pouring…','鏟冰中…':'Scooping ice…','向前倒水':'Pour into drain','放低水桶':'Set down bucket',
  '放到紅籃冰兜接水':'Catch drips at red baskets','放到外側冰兜接水':'Catch drips at outer counter','放到魚腩角接水':'Catch drips at salmon corner',
  '放低冰鏟':'Put down scoop','鬆鈎並掛好':'Unhook and hang up','掛好鐵鈎':'Hang up hook','去藍籃':'Go to blue basket','去製冰櫃':'Go to ice machine',
  '蹲低拎箱…':'Picking up box…','蹲低放箱…':'Setting down box…','放上四轆車':'Place on trolley','放上直立車':'Load hand truck',
  '放上木卡板':'Place on pallet','放喺地下':'Set on floor','拎空桶':'Take empty bucket','蹲低拎箱':'Pick up box',
  '握住四轆車':'Grab trolley','握住直立車':'Grab hand truck','握住唧車':'Grab pallet jack','攞綠色冰鏟':'Take green scoop','去攞鐵鈎':'Go to hook'
};

let locale='en';
const storageKey='seafood-language';
try{if(localStorage.getItem(storageKey)==='zh-HK')locale='zh-HK';}catch{}
export function t(key){
  if(locale!=='en'||typeof key!=='string')return key;
  return english[key]??key.split(' · ').map(part=>english[part]??part).join(' · ');
}

// Keep the source for each living label so an open order, error message or
// interaction can be relabelled without restarting or replaying the action.
const labels=new WeakMap(),attributes=new WeakMap();
function render(node){
  const [key,...args]=labels.get(node);
  node.data=t(key).replace(/\{(\d+)\}/g,(_,i)=>t(args[i]));
}
export function ui(el,key,...args){
  const node=document.createTextNode('');
  labels.set(node,[key,...args]);
  render(node);
  el.replaceChildren(node);
}
export function attribute(el,name,key){
  if(!attributes.has(el))attributes.set(el,{});
  attributes.get(el)[name]=key;
  el.setAttribute(name,t(key));
}
export function localize(root){
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
    const node=walker.currentNode;
    if(node.parentElement?.tagName==='SCRIPT')continue;
    if(!labels.has(node)){
      const key=node.data.trim();
      if(Object.hasOwn(english,key))labels.set(node,[key]);
    }
    if(labels.has(node))render(node);
  }
}
export function setupLanguage(){
  const panel=document.getElementById('settings');
  const choices=panel.querySelectorAll('[data-language]');
  for(const el of document.querySelectorAll('[title],[aria-label],[placeholder]')){
    for(const name of ['title','aria-label','placeholder']){
      const value=el.getAttribute(name);
      if(value&&english[value])attribute(el,name,value);
    }
  }
  function apply(){
    document.documentElement.lang=locale;
    document.title=t('魚部開檔｜試玩版');
    localize(document.body);
    for(const el of document.querySelectorAll('[title],[aria-label],[placeholder]')){
      for(const [name,key] of Object.entries(attributes.get(el)??{}))el.setAttribute(name,t(key));
    }
    for(const option of choices)option.setAttribute('aria-pressed',String(option.dataset.language===locale));
  }
  ui(document.getElementById('status'),'準備開檔…');
  apply();
  document.documentElement.removeAttribute('data-localizing');
  document.getElementById('settingsButton').onclick=()=>panel.showModal();
  for(const choice of choices)choice.onclick=()=>{
    locale=choice.dataset.language;
    try{localStorage.setItem(storageKey,locale);}catch{}
    apply();panel.close();
  };
  return panel;
}
