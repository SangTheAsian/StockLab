/* StockLab simulation engine. No real trading or financial data. */
export const ASSETS = [
  { ticker:'NVRA', name:'Novera Systems', sector:'Technology', price:184.25, vol:.025, beta:1.35, growth:.0008, color:'#53b9ff', about:'Cloud infrastructure and enterprise software.' },
  { ticker:'AURM', name:'Aurum Holdings', sector:'Financials', price:112.80, vol:.014, beta:1.0, growth:.00035, color:'#f1b860', about:'Diversified banking and asset management.' },
  { ticker:'SOLR', name:'Solaris Energy', sector:'Energy', price:76.40, vol:.027, beta:1.1, growth:.0004, color:'#f1d46b', about:'Renewable generation and energy storage.' },
  { ticker:'HARB', name:'Harbor Health', sector:'Healthcare', price:248.60, vol:.012, beta:.55, growth:.00032, color:'#be9cff', about:'Medical devices and healthcare services.' },
  { ticker:'ATLS', name:'Atlas Dynamics', sector:'Industrials', price:146.30, vol:.017, beta:1.1, growth:.00045, color:'#82d9c5', about:'Industrial automation and logistics.' },
  { ticker:'VYNE', name:'Vyne Consumer', sector:'Consumer', price:89.50, vol:.019, beta:1.15, growth:.00042, color:'#f6a0bd', about:'Global consumer brands and retail.' },
  { ticker:'CLDN', name:'CloudNine Labs', sector:'Technology', price:138.70, vol:.036, beta:1.65, growth:.001, color:'#8b9dff', about:'AI compute tools and emerging cloud software.' },
  { ticker:'GRDN', name:'Gardenia Foods', sector:'Consumer', price:63.20, vol:.009, beta:.45, growth:.0002, color:'#8add83', about:'Staple foods and grocery distribution.' },
  { ticker:'FRNT', name:'Frontier Mobility', sector:'Industrials', price:55.60, vol:.029, beta:1.55, growth:.00045, color:'#e5976d', about:'Electric transportation and manufacturing.' },
  { ticker:'BFIT', name:'BrightFit Health', sector:'Healthcare', price:94.10, vol:.021, beta:.8, growth:.00048, color:'#e8a4f6', about:'Digital health and preventative care technology.' },
  { ticker:'KSTL', name:'Kestrel Capital', sector:'Financials', price:142.75, vol:.021, beta:1.3, growth:.0004, color:'#c7d77f', about:'Capital markets and investment services.' },
  { ticker:'TIDE', name:'Tidewater Utilities', sector:'Energy', price:51.35, vol:.008, beta:.4, growth:.00015, color:'#70b9b6', about:'Regulated electric and water utilities.' }
];
export const SCENARIOS = {
 balanced:{name:'Balanced market',drift:.0004,marketVol:.008,scale:1, description:'Moderate daily moves and mixed sector performance.'},
 bull:{name:'Bull market',drift:.0032,marketVol:.009,scale:1,description:'Positive market drift with ordinary volatility.'},
 bear:{name:'Bear market',drift:-.0035,marketVol:.014,scale:1.25,description:'Negative market drift and higher downside risk.'},
 volatile:{name:'High volatility',drift:0,marketVol:.027,scale:1.8,description:'Larger market swings in both directions.'}
};
export const FEE = .001;
export const VERSION = 3;
export const cents = n => Math.round((n + Number.EPSILON) * 100) / 100;
export function rand(s){ s.rng=(1664525*s.rng+1013904223)>>>0;return (s.rng+.5)/4294967296;}
function normal(s){return Math.sqrt(-2*Math.log(rand(s)))*Math.cos(2*Math.PI*rand(s));}
export function current(s,ticker){return s.market[ticker]?.at(-1)?.close??0;}
export function position(s,ticker){return s.positions[ticker]||{qty:0,cost:0};}
export function equity(s){return cents(s.cash+Object.entries(s.positions).reduce((sum,[t,p])=>sum+p.qty*current(s,t),0));}
export function reservedCash(s){return cents(s.orders.filter(o=>o.status==='Open'&&o.side==='Buy').reduce((a,o)=>a+o.qty*o.limit+cents(o.qty*o.limit*FEE),0));}
export function buyingPower(s){return Math.max(0,cents(s.cash-reservedCash(s)));}
export function availableShares(s,ticker){return position(s,ticker).qty-s.orders.filter(o=>o.status==='Open'&&o.side==='Sell'&&o.ticker===ticker).reduce((a,o)=>a+o.qty,0);}
export function newState(initial=100000,seed=1934167){
  const s={version:VERSION,initial,cash:initial,positions:{},orders:[],trades:[],equityHistory:[],indexHistory:[],market:{},day:0,rng:seed>>>0,scenario:'balanced',watchlist:['NVRA','AURM','SOLR','HARB','CLDN'],news:[],notes:{},selected:'NVRA',nextId:1,realized:0};
  for(const a of ASSETS) s.market[a.ticker]=[{day:-119,open:a.price,high:a.price*1.006,low:a.price*.994,close:a.price,volume:Math.round(600000+rand(s)*3500000)}];
  for(let d=-118;d<=0;d++) evolve(s,d,'balanced',false);
  s.indexHistory=[{day:0,value:100}];s.equityHistory=[{day:0,value:initial}];
  s.news=[{day:0,ticker:'MARKET',title:'Simulation session ready',text:'The fictional market includes 12 companies across six sectors. Advance a day to generate fresh prices and simulated news.',impact:'Neutral'}];
  return s;
}
const templates={
 pos:['Reports stronger-than-expected simulated results','Announces an expansion in the simulated market','Receives a positive fictional sector outlook'],
 neg:['Faces a fictional supply disruption','Reports weaker-than-expected simulated results','Experiences increased simulated operating costs']
};
function evolve(s,day,scenario,allowNews){
  const config=SCENARIOS[scenario]||SCENARIOS.balanced;
  const marketMove=config.drift+normal(s)*config.marketVol;
  let event=null;
  if(allowNews&&rand(s)<.35){
    const a=ASSETS[Math.floor(rand(s)*ASSETS.length)], positive=rand(s)>.46;
    const direction=positive?1:-1;const impact=direction*(.018+rand(s)*.045);
    event={day,ticker:a.ticker,title:a.name+' '+templates[positive?'pos':'neg'][Math.floor(rand(s)*3)].toLowerCase(),text:'A generated scenario event influenced '+a.ticker+' during this session. This is fictional news, not a real company announcement.',impact:positive?'Positive':'Negative',move:impact};
    s.news.unshift(event);s.news=s.news.slice(0,70);
  }
  let average=0;
  for(const a of ASSETS){
    const prev=current(s,a.ticker), impact=event?.ticker===a.ticker?event.move:0;
    const aug=Math.max(-.27,Math.min(.27,a.growth+marketMove*a.beta+normal(s)*a.vol*config.scale+impact));
    const open=cents(Math.max(1,prev*(1+normal(s)*a.vol*.22)));
    const close=cents(Math.max(1,prev*(1+aug)));
    const high=cents(Math.max(open,close)*(1+Math.abs(normal(s))*a.vol*.25));
    const low=cents(Math.max(.5,Math.min(open,close)*(1-Math.abs(normal(s))*a.vol*.25)));
    const volume=Math.round((380000+rand(s)*2600000)*(1+Math.abs(aug)*8));
    const history=s.market[a.ticker]; history.push({day,open,high,low,close,volume});if(history.length>1200)history.shift();
    average+=close/prev-1;
  }
  return average/ASSETS.length;
}
function recordEquity(s){
 const point={day:s.day,value:equity(s)},last=s.equityHistory.at(-1);
 if(last&&last.day===s.day)s.equityHistory[s.equityHistory.length-1]=point;else s.equityHistory.push(point);
}
function fill(s,o,price){
  const qty=o.qty;const amount=qty*price,fee=cents(amount*FEE);const p=position(s,o.ticker);
  if(o.side==='Buy'){
    if(amount+fee>s.cash+.0001)return false;
    s.cash=cents(s.cash-amount-fee);
    const nextQty=p.qty+qty;
    s.positions[o.ticker]={qty:nextQty,cost:(p.qty*p.cost+amount+fee)/nextQty};
  }else{
    if(qty>p.qty)return false;
    s.cash=cents(s.cash+amount-fee);
    s.realized=cents(s.realized+amount-fee-qty*p.cost);
    if(p.qty===qty)delete s.positions[o.ticker];else s.positions[o.ticker]={qty:p.qty-qty,cost:p.cost};
  }
  o.status='Filled';o.fillPrice=price;o.filledDay=s.day;o.fee=fee;
  s.trades.unshift({id:o.id,day:s.day,ticker:o.ticker,side:o.side,qty,price,fee,amount:cents(amount),type:o.type});
  recordEquity(s);return true;
}
export function submitOrder(s,{ticker,side,type,qty,limit}){
  qty=Number(qty);limit=cents(Number(limit));const price=current(s,ticker);
  if(!price||!ASSETS.some(a=>a.ticker===ticker))return {ok:false,error:'Choose a valid stock.'};
  if(!['Buy','Sell'].includes(side)||!['Market','Limit'].includes(type))return {ok:false,error:'Invalid order.'};
  if(!Number.isSafeInteger(qty)||qty<1)return {ok:false,error:'Enter a positive whole number of shares.'};
  if(type==='Limit'&&(!Number.isFinite(limit)||limit<=0))return {ok:false,error:'Enter a valid limit price above $0.'};
  const basis=type==='Limit'?limit:price;
  if(side==='Buy'&&cents(basis*qty+cents(basis*qty*FEE))>buyingPower(s)+.0001)return {ok:false,error:'Not enough available buying power for this order.'};
  if(side==='Sell'&&qty>availableShares(s,ticker))return {ok:false,error:'You do not have that many available shares.'};
  const o={id:s.nextId++,day:s.day,ticker,side,type,qty,limit:type==='Limit'?limit:null,status:'Open'};
  s.orders.unshift(o);
  const eligible=type==='Market'||(side==='Buy'?price<=limit:price>=limit);
  if(eligible&&!fill(s,o,price)){o.status='Rejected';return {ok:false,error:'The order could not be filled.'};}
  return {ok:true,order:o};
}
export function cancelOrder(s,id){const o=s.orders.find(x=>x.id===id&&x.status==='Open');if(!o)return false;o.status='Canceled';o.canceledDay=s.day;return true;}
export function advance(s,count=1){
  count=Math.max(1,Math.min(30,Math.floor(count)));
  for(let i=0;i<count;i++){
    s.day++;
    const rate=evolve(s,s.day,s.scenario,true);
    s.indexHistory.push({day:s.day,value:s.indexHistory.at(-1).value*(1+rate)});
    for(const o of [...s.orders].reverse()){
      if(o.status!=='Open')continue;const price=current(s,o.ticker);
      if((o.side==='Buy'&&price<=o.limit)||(o.side==='Sell'&&price>=o.limit)){
        if(!fill(s,o,price))o.status='Rejected';
      }
    }
    recordEquity(s);
  }
}
export function metrics(s,ticker){
 const h=s.market[ticker], p=h.at(-1).close, prev=h.at(-2).close, recent=h.slice(-21);
 const ret=recent.slice(1).map((v,i)=>v.close/recent[i].close-1), mean=ret.reduce((a,v)=>a+v,0)/ret.length;
 const volatility=Math.sqrt(ret.reduce((a,v)=>a+(v-mean)**2,0)/ret.length)*Math.sqrt(252)*100;
 const changes=h.slice(-15).slice(1).map((x,i)=>x.close-h.slice(-15)[i].close);
 const gain=changes.reduce((a,v)=>a+Math.max(0,v),0),loss=changes.reduce((a,v)=>a+Math.max(0,-v),0);
 const rsi=loss===0?(gain>0?100:50):100-100/(1+gain/loss);
 const avg=n=>h.slice(-n).reduce((sum,x)=>sum+x.close,0)/Math.min(n,h.length);
 return {price:p,change:(p/prev-1)*100,month:(p/h.at(-21).close-1)*100,volatility,rsi,ma20:avg(20),ma50:avg(50),volume:h.at(-1).volume,high:Math.max(...h.slice(-60).map(x=>x.high)),low:Math.min(...h.slice(-60).map(x=>x.low))};
}
export function strategy(s,ticker,fast,slow,initial=10000){
 const h=s.market[ticker];fast=Number(fast);slow=Number(slow);
 if(!Number.isInteger(fast)||!Number.isInteger(slow)||fast<2||slow<=fast||slow>=h.length-1)throw Error('Use a fast average of at least 2 days and a longer slow average within the available history.');
 let cash=initial,qty=0,transactions=0,peak=initial,maxDrawdown=0;const points=[],baseline=[];
 const avg=(i,n)=>h.slice(i-n+1,i+1).reduce((a,x)=>a+x.close,0)/n;
 const first=h[slow].close;
 for(let i=slow;i<h.length;i++){
   const price=h[i].close;
   // Signal at previous close, execute at the following close.
   const bullish=avg(i-1,fast)>avg(i-1,slow);
   if(bullish&&qty===0){const buy=Math.floor(cash/(price*(1+FEE)));if(buy>0){qty=buy;cash-=buy*price+cents(buy*price*FEE);transactions++;}}
   if(!bullish&&qty>0){cash+=qty*price-cents(qty*price*FEE);qty=0;transactions++;}
   const value=cash+qty*price;peak=Math.max(peak,value);maxDrawdown=Math.max(maxDrawdown,(peak-value)/peak);
   points.push({day:h[i].day,value});baseline.push({day:h[i].day,value:initial*price/first});
 }
 return {points,baseline,returnPct:(points.at(-1).value/initial-1)*100,holdPct:(baseline.at(-1).value/initial-1)*100,maxDrawdown:maxDrawdown*100,transactions,days:points.length};
}
