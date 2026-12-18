import {ASSETS,SCENARIOS,FEE,VERSION,newState,current,position,equity,buyingPower,reservedCash,availableShares,submitOrder,cancelOrder,advance,metrics,strategy,cents} from './engine.js';
const KEY='stocklab-simulator-v3';
const $=id=>document.getElementById(id);
const asset=t=>ASSETS.find(a=>a.ticker===t)||ASSETS[0];
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2});
const money=n=>usd.format(n), pct=n=>`${n>=0?'+':''}${n.toFixed(2)}%`;
const signedMoney=n=>(n>=0?'+':'−')+money(Math.abs(n));
const sign=n=>n>0?'pos':n<0?'neg':'neutral-text';
const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const compact=n=>new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(n);
const dateLabel=d=>d>=0?'Day '+(d+1):'Pre '+Math.abs(d);
let storageAvailable=true;
let state;
try{const raw=localStorage.getItem(KEY); const saved=raw?JSON.parse(raw):null;if(saved?.version===VERSION&&Object.keys(saved.market||{}).length===ASSETS.length&&Number.isFinite(saved.cash))state=saved;}catch(e){storageAvailable=false;}
if(!state)state=newState();
let page='trade', chartRange=30, chartMode='line', chartMA=false, playing=false, timer=null, toastTimer=null, marketSort='change', marketSector='All', marketQuery='', marketWatch=false, orderView='orders', fast=5, slow=20, testTicker=state.selected, strategyResult=null;
let tradeForm={side:'Buy',type:'Market',qty:10,limit:current(state,state.selected).toFixed(2)};
let activeCharts=[];
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));storageAvailable=true;}catch(e){storageAvailable=false;}}
function toast(text,bad=false){const el=$('toast');el.textContent=text;el.className='toast show'+(bad?' bad':'');clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.className='toast';},3300);}
function showDialog(html){pause();$('dialogContent').innerHTML=html;$('dialog').showModal();}
function closeDialog(){if($('dialog').open)$('dialog').close();}
function selectStock(ticker,go=true){if(!ASSETS.some(a=>a.ticker===ticker))return;state.selected=ticker;tradeForm.limit=current(state,ticker).toFixed(2);if(go)page='trade';save();render();window.scrollTo({top:0,behavior:'smooth'});}
function setPage(p){page=p;render();window.scrollTo({top:0,behavior:'smooth'});}
function step(n=1){advance(state,n);save();render();}
function pause(){playing=false;clearInterval(timer);timer=null;if($('playBtn'))$('playBtn').innerHTML='▶ <span>Auto</span>';if($('playBtn'))$('playBtn').setAttribute('aria-pressed','false');}
function togglePlay(){if(playing){pause();toast('Auto simulation paused.');return;}playing=true;$('playBtn').innerHTML='Ⅱ <span>Pause</span>';$('playBtn').setAttribute('aria-pressed','true');timer=setInterval(()=>{if(!$('dialog').open&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))step();},2000);}
function svgFreeLogo(a,small=false){return `<span class="ticker-logo" aria-hidden="true" style="color:${a.color};background:${a.color}16;border-color:${a.color}40">${small?a.ticker.slice(0,2):a.ticker[0]}</span>`;}
function stockCell(a){return `<div class="stock-cell">${svgFreeLogo(a,true)}<div><button class="ticker-button" data-stock="${a.ticker}">${a.ticker}</button><small>${a.name}</small></div></div>`;}
function title(h,sub,extra=''){return `<div class="page-title"><div><h1>${h}</h1><p>${sub}</p></div>${extra}</div><div class="mobile-controls"><select aria-label="Market scenario" id="mobileScenario">${Object.entries(SCENARIOS).map(([k,v])=>`<option value="${k}" ${state.scenario===k?'selected':''}>${v.name}</option>`).join('')}</select><button class="btn subtle small" data-action="help">Help</button><button class="btn subtle small" data-action="reset">Reset</button></div>`;}
function stats(){
 const value=equity(state), net=value-state.initial, daily=value-(state.equityHistory.length>1?state.equityHistory.at(-2).value:state.initial);
 const realized=state.realized, invested=Object.entries(state.positions).reduce((n,[t,p])=>n+p.qty*current(state,t),0);
 return `<section class="stats" aria-label="Account summary">
 <div class="stat"><div class="stat-label">Portfolio value<span class="symbol">◉</span></div><div class="stat-value">${money(value)}</div><div class="stat-sub ${sign(daily)}">${signedMoney(daily)} today</div></div>
 <div class="stat"><div class="stat-label">Buying power<span class="symbol">▣</span></div><div class="stat-value">${money(buyingPower(state))}</div><div class="stat-sub">${reservedCash(state)>0?money(reservedCash(state))+' reserved':'Available virtual cash'}</div></div>
 <div class="stat"><div class="stat-label">Total profit / loss<span class="symbol">↗</span></div><div class="stat-value ${sign(net)}">${signedMoney(net)}</div><div class="stat-sub ${sign(net)}">${pct(net/state.initial*100)} overall return</div></div>
 <div class="stat"><div class="stat-label">Invested capital<span class="symbol">◫</span></div><div class="stat-value">${money(invested)}</div><div class="stat-sub">${Object.keys(state.positions).length} open positions · ${signedMoney(realized)} realized</div></div>
 </section>`;
}
function chartCard(){
 const a=asset(state.selected),m=metrics(state,a.ticker), watched=state.watchlist.includes(a.ticker);
 return `<section class="card chart-card" aria-label="${a.name} stock chart">
 <div class="chart-heading"><div class="company-title">${svgFreeLogo(a)}<div><h2>${a.ticker} <span style="color:var(--muted);font-weight:550">· ${a.name}</span></h2><p>${a.sector} · Fictional company</p></div></div><button class="icon-btn ${watched?'on':''}" data-watch="${a.ticker}" aria-label="${watched?'Remove from':'Add to'} watchlist" title="${watched?'Remove from':'Add to'} watchlist">${watched?'★':'☆'}</button></div>
 <div class="price-row"><span class="price-main">${money(m.price)}</span><span class="price-change ${sign(m.change)}">${pct(m.change)}</span><span class="price-context">latest simulated close</span></div>
 <div class="chart-toolbar"><div class="segment" role="group" aria-label="Chart timeframe">${[[5,'1W'],[21,'1M'],[63,'3M'],[120,'6M'],[9999,'ALL']].map(([n,label])=>`<button data-range="${n}" class="${chartRange===n||(chartRange===30&&n===21)?'active':''}" aria-pressed="${chartRange===n||(chartRange===30&&n===21)}">${label}</button>`).join('')}</div><div class="segment" aria-label="Chart mode"><button data-chartmode="line" class="${chartMode==='line'?'active':''}">Line</button><button data-chartmode="candle" class="${chartMode==='candle'?'active':''}">Candles</button><button data-action="ma" class="${chartMA?'active':''}" aria-pressed="${chartMA}">MA20</button></div></div>
 <div class="chart-wrap" id="stockChartWrap"><canvas id="stockChart" role="img" aria-label="${a.ticker} simulated price chart over ${chartRange===9999?'all available':chartRange} sessions"></canvas><div class="chart-tooltip hidden" id="stockTooltip"></div></div>
 <div class="chart-legend"><span><i class="legend-key" style="background:var(--green)"></i>Simulated price</span>${chartMA?'<span><i class="legend-key" style="background:#a9a0ff"></i>20-session moving average</span>':''}<span>Hover / tap to inspect a session</span></div>
 <div class="chart-metrics"><div>Today's range<strong>${money(state.market[a.ticker].at(-1).low)} – ${money(state.market[a.ticker].at(-1).high)}</strong></div><div>20-day return<strong class="${sign(m.month)}">${pct(m.month)}</strong></div><div>Volume<strong>${compact(m.volume)}</strong></div><div>RSI (14)<strong>${m.rsi.toFixed(1)}</strong></div></div></section>`;
}
function tradeCard(){
 const a=asset(state.selected),p=position(state,a.ticker);
 return `<section class="card trade-card"><div class="card-header"><div><h2>Trade ${a.ticker}</h2><p>${p.qty} shares owned</p></div><span class="tag neutral">VIRTUAL</span></div><div class="card-body">
 <div class="trade-toggle" aria-label="Transaction side"><button class="buy ${tradeForm.side==='Buy'?'active':''}" data-side="Buy" aria-pressed="${tradeForm.side==='Buy'}">Buy</button><button class="sell ${tradeForm.side==='Sell'?'active':''}" data-side="Sell" aria-pressed="${tradeForm.side==='Sell'}">Sell</button></div>
 <form id="orderForm"><div class="form-group"><label for="orderType">Order type</label><select id="orderType"><option ${tradeForm.type==='Market'?'selected':''}>Market</option><option ${tradeForm.type==='Limit'?'selected':''}>Limit</option></select></div>
 <div class="form-group"><label for="qty">Shares <button type="button" class="ticker-button" data-action="max">Max</button></label><input id="qty" type="number" min="1" step="1" value="${escapeHtml(tradeForm.qty)}" required inputmode="numeric"></div>
 <div class="form-group ${tradeForm.type==='Limit'?'':'hidden'}" id="limitGroup"><label for="limit">Limit price (USD)</label><input id="limit" type="number" min=".01" step=".01" value="${escapeHtml(tradeForm.limit)}" inputmode="decimal" ${tradeForm.type==='Limit'?'required':''}></div>
 <div class="summary-lines" id="orderSummary"></div><div id="orderError" class="error" role="alert"></div>
 <button type="submit" class="btn full ${tradeForm.side==='Buy'?'green':'red'}">${tradeForm.side} ${a.ticker}</button>
 </form><p class="hint">${tradeForm.type==='Market'?'Market orders fill at the current simulated close.':'Limit orders reserve cash or shares until filled at a qualifying simulated close or canceled.'} Fee: 0.1%. No margin or short selling.</p>
 </div></section>`;
}
function updateOrderSummary(){
 const el=$('orderSummary');if(!el)return;
 const qty=Number(tradeForm.qty),price=tradeForm.type==='Limit'?Number(tradeForm.limit):current(state,state.selected);
 const amount=qty>=0&&Number.isFinite(qty)&&price>=0&&Number.isFinite(price)?qty*price:0;
 const fee=cents(amount*FEE),total=tradeForm.side==='Buy'?amount+fee:amount-fee;
 el.innerHTML=`<div class="summary-line"><span>Quote</span><strong>${money(current(state,state.selected))}</strong></div><div class="summary-line"><span>${tradeForm.side==='Buy'?'Buying power':'Available shares'}</span><strong>${tradeForm.side==='Buy'?money(buyingPower(state)):availableShares(state,state.selected)}</strong></div><div class="summary-line"><span>Estimated fee</span><strong>${money(fee)}</strong></div><div class="summary-line total"><span>${tradeForm.side==='Buy'?'Estimated cost':'Estimated proceeds'}</span><strong>${money(total)}</strong></div>`;
}
function stockTable(assets,explorer=false){
 if(!assets.length)return '<div class="empty"><strong>No matching stocks</strong>Try another search or filter.</div>';
 return `<div class="table-wrap"><table><thead><tr><th>Company</th>${explorer?'<th>Sector</th>':''}<th class="right">Price</th><th class="right">Day %</th>${explorer?'<th class="right">20-day %</th><th class="right">RSI</th><th class="right">Risk*</th>':'<th class="right">Trend</th>'}<th class="right">Watch</th></tr></thead><tbody>
 ${assets.map(a=>{let m=metrics(state,a.ticker);return `<tr class="clickable" data-stock="${a.ticker}"><td>${stockCell(a)}</td>${explorer?`<td><span class="pill">${a.sector}</span></td>`:''}<td class="right">${money(m.price)}</td><td class="right ${sign(m.change)}">${pct(m.change)}</td>${explorer?`<td class="right ${sign(m.month)}">${pct(m.month)}</td><td class="right">${m.rsi.toFixed(0)}</td><td class="right">${m.volatility.toFixed(1)}%</td>`:`<td class="right"><canvas class="spark" data-spark="${a.ticker}" role="img" aria-label="${a.ticker} recent price trend"></canvas></td>`}<td class="right"><button class="icon-btn ${state.watchlist.includes(a.ticker)?'on':''}" data-watch="${a.ticker}" title="${state.watchlist.includes(a.ticker)?'Remove from':'Add to'} watchlist" aria-label="${state.watchlist.includes(a.ticker)?'Remove from':'Add to'} watchlist">${state.watchlist.includes(a.ticker)?'★':'☆'}</button></td></tr>`;}).join('')}</tbody></table></div>`;
}
function newsCard(limit=3){
 return `<section class="card"><header class="card-header"><div><h2>Market brief</h2><p>Generated scenario events</p></div><span class="tag neutral">SIM</span></header><div class="news-list">${state.news.slice(0,limit).map(n=>`<article class="news-item"><div class="news-kicker"><span class="tag ${n.impact==='Positive'?'':n.impact==='Negative'?'red':'neutral'}">${n.impact}</span><span>${n.ticker}</span> · <span>${dateLabel(n.day)}</span></div><h3>${escapeHtml(n.title)}</h3><p>${escapeHtml(n.text)}</p></article>`).join('')}</div></section>`;
}
function tradePage(){
 const watched=state.watchlist.map(t=>asset(t));
 return title('Trading desk','Practice trading in a market you control.',`<span class="tag neutral">${SCENARIOS[state.scenario].name}</span>`)+stats()+`<div class="grid-trade">${chartCard()}${tradeCard()}</div><div class="lower-grid"><section class="card"><header class="card-header"><div><h2>Watchlist</h2><p>${watched.length} tracked companies</p></div><button class="btn subtle small" data-nav="market">Explore market</button></header>${watched.length?stockTable(watched):'<div class="empty">Star companies in Market Explorer to build your watchlist.</div>'}</section>${newsCard()}</div>`;
}
function marketPage(){
 const sorted=ASSETS.filter(a=>(marketSector==='All'||a.sector===marketSector)&&(!marketWatch||state.watchlist.includes(a.ticker))&&(!marketQuery||[a.ticker,a.name,a.sector].join(' ').toLowerCase().includes(marketQuery.toLowerCase()))).sort((a,b)=>{
  if(marketSort==='name')return a.ticker.localeCompare(b.ticker);
  let x=metrics(state,a.ticker),y=metrics(state,b.ticker);return marketSort==='risk'?x.volatility-y.volatility:y[marketSort]-x[marketSort];
 });
 const moves=ASSETS.map(a=>({a,m:metrics(state,a.ticker)})).sort((a,b)=>b.m.change-a.m.change);
 const leaders=moves.filter(x=>x.m.change>0).length;
 return title('Market explorer','Screen fictional companies, compare price trends, and discover opportunities to research.',`<span class="tag neutral">${ASSETS.length} companies</span>`)+`<div class="stats">
 <div class="stat"><div class="stat-label">Market index</div><div class="stat-value">${state.indexHistory.at(-1).value.toFixed(2)}</div><div class="stat-sub">Equal-weight index · starts at 100</div></div>
 <div class="stat"><div class="stat-label">Market breadth</div><div class="stat-value ${leaders>=ASSETS.length/2?'pos':'neg'}">${leaders}/${ASSETS.length}</div><div class="stat-sub">Stocks up today</div></div>
 <div class="stat"><div class="stat-label">Top mover</div><div class="stat-value">${moves[0].a.ticker}</div><div class="stat-sub ${sign(moves[0].m.change)}">${pct(moves[0].m.change)} today</div></div>
 <div class="stat"><div class="stat-label">Bottom mover</div><div class="stat-value">${moves.at(-1).a.ticker}</div><div class="stat-sub ${sign(moves.at(-1).m.change)}">${pct(moves.at(-1).m.change)} today</div></div></div>
 <section class="card" style="margin-bottom:17px"><header class="card-header"><h2>Market screener</h2><span class="tag neutral" id="marketCount">${sorted.length} results</span></header><div class="filter-row"><div class="form-group"><label for="marketSearch">Find company</label><input id="marketSearch" placeholder="Ticker or company" value="${escapeHtml(marketQuery)}"></div><div class="form-group"><label for="marketSector">Sector</label><select id="marketSector"><option>All</option>${[...new Set(ASSETS.map(a=>a.sector))].map(x=>`<option ${marketSector===x?'selected':''}>${x}</option>`).join('')}</select></div><div class="form-group"><label for="marketSort">Sort by</label><select id="marketSort">${[['change','Daily change'],['month','20-day return'],['price','Price (high to low)'],['risk','Volatility (low to high)'],['name','Ticker']].map(([k,v])=>`<option value="${k}" ${marketSort===k?'selected':''}>${v}</option>`).join('')}</select></div><button class="btn ${marketWatch?'green':'subtle'}" data-action="watchfilter" aria-pressed="${marketWatch}">${marketWatch?'★ Watchlist':'☆ All stocks'}</button></div><div id="screenerTable">${stockTable(sorted,true)}</div><div style="padding:12px 16px;color:var(--muted);font-size:12px">* Annualized volatility estimated from 20 simulated daily returns; not a prediction.</div></section>${newsCard(7)}`;
}
function portfolioPage(){
 const value=equity(state), list=Object.entries(state.positions).map(([ticker,p])=>{const a=asset(ticker),price=current(state,ticker),market=p.qty*price,pnl=market-p.qty*p.cost;return{a,p,price,market,pnl};}).sort((a,b)=>b.market-a.market);
 const alloc=[{name:'Cash',value:state.cash,color:'#8192a6'},...list.map(x=>({name:x.a.ticker,value:x.market,color:x.a.color}))];
 const totalUn=list.reduce((a,x)=>a+x.pnl,0),indexReturn=(state.indexHistory.at(-1).value/100-1)*100,portReturn=(value/state.initial-1)*100;
 return title('Portfolio','Track your virtual account, investment allocation and performance.',`<button class="btn subtle small" data-action="export">Export account</button>`)+stats()+`<div class="portfolio-grid"><section class="card"><header class="card-header"><div><h2>Account performance</h2><p>Portfolio versus simulated equal-weight market index</p></div><span class="tag ${portReturn>=indexReturn?'':'red'}">${pct(portReturn-indexReturn)} vs index</span></header><div class="card-body"><div class="chart-wrap" style="height:265px"><canvas id="portfolioChart" role="img" aria-label="Portfolio and benchmark history"></canvas></div><div class="chart-legend"><span><i class="legend-key" style="background:#4ee3a0"></i>Portfolio ${pct(portReturn)}</span><span><i class="legend-key" style="background:#72b9ff"></i>Market index ${pct(indexReturn)}</span></div></div></section>
 <section class="card"><header class="card-header"><div><h2>Allocation</h2><p>Mark-to-market account breakdown</p></div></header><div class="card-body"><div class="allocation-bar" aria-label="Portfolio asset allocation">${alloc.map(x=>`<span title="${x.name}: ${(x.value/value*100).toFixed(1)}%" style="width:${(x.value/value*100)}%;background:${x.color}"></span>`).join('')}</div><div class="allocation">${alloc.map(x=>`<div class="allocation-row"><span><i class="legend-key" style="background:${x.color}"></i>${x.name}</span><strong>${money(x.value)} · ${(x.value/value*100).toFixed(1)}%</strong></div>`).join('')}</div></div></section></div>
 <section class="card" style="margin-bottom:17px"><header class="card-header"><div><h2>Positions</h2><p>Unrealized P/L: <span class="${sign(totalUn)}">${signedMoney(totalUn)}</span> · Realized P/L: <span class="${sign(state.realized)}">${signedMoney(state.realized)}</span></p></div><button class="btn small subtle" data-nav="trade">Trade stocks</button></header>${list.length?`<div class="table-wrap"><table><thead><tr><th>Company</th><th class="right">Shares</th><th class="right">Average cost*</th><th class="right">Price</th><th class="right">Market value</th><th class="right">Unrealized P/L</th><th class="right">Action</th></tr></thead><tbody>${list.map(x=>`<tr><td>${stockCell(x.a)}</td><td class="right">${x.p.qty}</td><td class="right">${money(x.p.cost)}</td><td class="right">${money(x.price)}</td><td class="right">${money(x.market)}</td><td class="right ${sign(x.pnl)}">${signedMoney(x.pnl)} (${pct(x.pnl/(x.p.qty*x.p.cost)*100)})</td><td class="right"><button class="btn small subtle" data-sell="${x.a.ticker}">Sell</button></td></tr>`).join('')}</tbody></table></div><div class="hint" style="padding:0 16px 14px">* Includes buy-side simulated fees. Unrealized P/L excludes hypothetical selling fees.</div>`:'<div class="empty"><strong>No positions yet</strong>Place a virtual buy order on the trading desk to build your portfolio.</div>'}</section>
 <section class="card"><header class="card-header"><h2>Recent fills</h2><button class="btn subtle small" data-nav="orders">All orders</button></header>${tradesTable(state.trades.slice(0,5))}</section>`;
}
function tradesTable(list){
 if(!list.length)return '<div class="empty">No completed trades yet.</div>';
 return `<div class="table-wrap"><table><thead><tr><th>Session</th><th>Ticker</th><th>Side</th><th class="right">Shares</th><th class="right">Fill price</th><th class="right">Fee</th><th class="right">Gross total</th></tr></thead><tbody>${list.map(t=>`<tr><td>${dateLabel(t.day)}</td><td><button class="ticker-button" data-stock="${t.ticker}">${t.ticker}</button></td><td><span class="${t.side==='Buy'?'pos':'neg'}">${t.side}</span></td><td class="right">${t.qty}</td><td class="right">${money(t.price)}</td><td class="right">${money(t.fee)}</td><td class="right">${money(t.amount)}</td></tr>`).join('')}</tbody></table></div>`;
}
function ordersPage(){
 const open=state.orders.filter(o=>o.status==='Open'), list=orderView==='open'?open:state.orders;
 return title('Order history','Review submitted orders, manage your open limits, and export your trade journal.',`<button class="btn subtle small" data-action="exportTrades">Export trades CSV</button>`)+`<section class="stats"><div class="stat"><div class="stat-label">Open orders</div><div class="stat-value">${open.length}</div><div class="stat-sub">Waiting for a qualifying close</div></div><div class="stat"><div class="stat-label">Reserved cash</div><div class="stat-value">${money(reservedCash(state))}</div><div class="stat-sub">Open buy limit orders</div></div><div class="stat"><div class="stat-label">Filled orders</div><div class="stat-value">${state.trades.length}</div><div class="stat-sub">Virtual executions</div></div><div class="stat"><div class="stat-label">Total fees paid</div><div class="stat-value">${money(state.trades.reduce((a,t)=>a+t.fee,0))}</div><div class="stat-sub">Simulated transaction costs</div></div></section>
 <section class="card" style="margin-bottom:17px"><header class="card-header"><h2>Orders</h2><div class="segment"><button class="${orderView==='orders'?'active':''}" data-orderview="orders">All</button><button class="${orderView==='open'?'active':''}" data-orderview="open">Open</button></div></header>${list.length?`<div class="table-wrap"><table><thead><tr><th>Session</th><th>Stock</th><th>Side / Type</th><th class="right">Shares</th><th class="right">Limit</th><th class="right">Filled at</th><th>Status</th><th class="right">Action</th></tr></thead><tbody>${list.map(o=>`<tr><td>${dateLabel(o.day)}</td><td><button class="ticker-button" data-stock="${o.ticker}">${o.ticker}</button></td><td><span class="${o.side==='Buy'?'pos':'neg'}">${o.side}</span> ${o.type}</td><td class="right">${o.qty}</td><td class="right">${o.limit?money(o.limit):'—'}</td><td class="right">${o.fillPrice?money(o.fillPrice):'—'}</td><td><span class="tag ${o.status==='Filled'?'':o.status==='Rejected'?'red':'neutral'}">${o.status}</span></td><td class="right">${o.status==='Open'?`<button class="btn small subtle" data-cancel="${o.id}">Cancel</button>`:'—'}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty"><strong>No orders to display</strong>Market and limit orders will appear here as soon as you submit them.</div>'}</section>
 <section class="card"><header class="card-header"><h2>Trade journal</h2><span class="tag neutral">${state.trades.length} fills</span></header>${tradesTable(state.trades)}</section>`;
}
function labPage(){
 const a=asset(testTicker), m=metrics(state,a.ticker);let result=strategyResult&&strategyResult.ticker===testTicker?strategyResult.result:null;
 return title('Research lab','Study technical indicators and backtest a simple trading rule on simulated price history.',`<span class="tag neutral">NO REAL DATA</span>`)+`<div class="lab-grid"><section class="card"><header class="card-header"><div><h2>Company research</h2><p>Fictional company profile</p></div><button data-stock="${a.ticker}" class="btn subtle small">Trade ${a.ticker}</button></header><div class="card-body"><div class="form-group"><label for="labTicker">Research company</label><select id="labTicker">${ASSETS.map(z=>`<option value="${z.ticker}" ${z.ticker===testTicker?'selected':''}>${z.ticker} · ${z.name}</option>`).join('')}</select></div><div class="company-title" style="margin:18px 0 12px">${svgFreeLogo(a)}<div><h2>${a.name}</h2><p>${a.sector} · ${a.ticker}</p></div></div><p class="section-text">${a.about} All companies, prices and events in this lab are fictional.</p><div class="feature-grid"><div class="feature-stat"><span>Latest close</span><strong>${money(m.price)}</strong></div><div class="feature-stat"><span>20-day return</span><strong class="${sign(m.month)}">${pct(m.month)}</strong></div><div class="feature-stat"><span>20-day MA</span><strong>${money(m.ma20)}</strong></div><div class="feature-stat"><span>50-day MA</span><strong>${money(m.ma50)}</strong></div><div class="feature-stat"><span>RSI (14)</span><strong>${m.rsi.toFixed(1)}</strong></div><div class="feature-stat"><span>20-day annualized risk</span><strong>${m.volatility.toFixed(1)}%</strong></div></div><p class="hint">Moving averages smooth price changes; RSI measures recent price momentum, and annualized volatility estimates historical variation. These indicators are not guarantees.</p></div></section>
 <section class="card"><header class="card-header"><div><h2>Research notebook</h2><p>Saved for ${a.ticker} on this browser</p></div></header><div class="card-body"><p class="section-text">Record a thesis before trading. Consider what could go wrong and what information would change your view.</p><label for="notes" class="sr-only">Company research notes</label><textarea id="notes" placeholder="My thesis, risks, entry plan, exit criteria…">${escapeHtml(state.notes[a.ticker]||'')}</textarea><button class="btn green full" style="margin-top:12px" data-action="saveNote">Save research note</button><p class="hint">Notes are saved locally; they are not financial recommendations.</p></div></section></div>
 <section class="card"><header class="card-header"><div><h2>Strategy backtest</h2><p>Moving-average crossover · ${a.ticker} · virtual $10,000</p></div><span class="tag neutral">NEXT-CLOSE EXECUTION</span></header><div class="card-body"><p class="section-text" style="margin-top:0">A simple rule holds the stock when its fast moving average is above its slow average and stays in cash otherwise. Test historical simulated sessions using only each preceding close to determine the next trade.</p><form id="strategyForm"><div class="filter-row" style="padding:0 0 15px"><div class="form-group"><label for="fast">Fast MA (sessions)</label><input id="fast" type="number" min="2" value="${fast}" required></div><div class="form-group"><label for="slow">Slow MA (sessions)</label><input id="slow" type="number" min="3" value="${slow}" required></div><button class="btn green" type="submit">Run backtest</button></div></form><div id="strategyError" class="error" role="alert"></div>
 ${result?`<div class="feature-grid" style="grid-template-columns:repeat(auto-fit,minmax(135px,1fr));margin-bottom:18px"><div class="feature-stat"><span>Strategy return</span><strong class="${sign(result.returnPct)}">${pct(result.returnPct)}</strong></div><div class="feature-stat"><span>Buy &amp; hold*</span><strong class="${sign(result.holdPct)}">${pct(result.holdPct)}</strong></div><div class="feature-stat"><span>Max drawdown</span><strong class="neg">${result.maxDrawdown.toFixed(2)}%</strong></div><div class="feature-stat"><span>Transactions</span><strong>${result.transactions}</strong></div></div><div class="chart-wrap" style="height:275px"><canvas id="strategyChart" role="img" aria-label="Crossover strategy vs buy and hold simulated performance"></canvas></div><div class="chart-legend"><span><i class="legend-key" style="background:#4ee3a0"></i>Strategy</span><span><i class="legend-key" style="background:#72b9ff"></i>Buy &amp; hold</span><span>${result.days} sessions</span></div><p class="hint">Strategy fees: 0.1% per trade. * Buy-and-hold reference assumes fractional shares and no fees. Result applies only to previously generated simulated history, not real markets.</p>`:'<div class="empty" style="background:#101923;border:1px dashed #354a60;border-radius:10px"><strong>Explore a strategy before investing virtual money</strong>Run a crossover test and compare the result with a buy-and-hold reference.</div>'}</div></section>`;
}
function render(){
 const pageMap={trade:tradePage,market:marketPage,portfolio:portfolioPage,orders:ordersPage,lab:labPage};
 $('sessionDay').textContent='Day '+(state.day+1);$('scenario').value=state.scenario;$('scenarioDesc').textContent=SCENARIOS[state.scenario].description;
 $('orderCount').textContent=state.orders.filter(o=>o.status==='Open').length;
 document.querySelectorAll('.nav[data-nav]').forEach(x=>{x.classList.toggle('active',x.dataset.nav===page);if(x.dataset.nav===page)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});
 $('page').innerHTML=pageMap[page]();
 activeCharts=[];updateOrderSummary();requestAnimationFrame(drawAll);
}
function niceNum(n){return n>=1000?'$'+compact(n):'$'+n.toFixed(n>=100?0:1);}
function setupCanvas(el){const rect=el.getBoundingClientRect();let w=Math.max(120,rect.width),h=Math.max(26,rect.height),dpr=Math.min(window.devicePixelRatio||1,2);el.width=Math.round(w*dpr);el.height=Math.round(h*dpr);let ctx=el.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);return {ctx,w,h};}
function drawChart(el,series,{candles=false,ma=null,tooltip=null,symbol='',yFormat=niceNum}={}){
 if(!el||!series.length||!series[0].points.length)return;
 const {ctx,w,h}=setupCanvas(el),pad={left:9,right:57,top:13,bottom:28},iw=w-pad.left-pad.right,ih=h-pad.top-pad.bottom;
 const primary=series[0].points;
 let vals=series.flatMap(x=>x.points.map(p=>p.value));if(candles)vals=vals.concat(primary.flatMap(p=>[p.high,p.low]));if(ma)vals=vals.concat(ma.filter(Number.isFinite));
 let min=Math.min(...vals),max=Math.max(...vals);let delta=(max-min)||Math.max(1,max*.04); min-=delta*.12;max+=delta*.12;
 const y=v=>pad.top+(max-v)/(max-min)*ih, x=i=>pad.left+(primary.length===1?iw/2:i*iw/(primary.length-1));
 function grid(){ctx.clearRect(0,0,w,h);ctx.font='11px system-ui';ctx.textBaseline='middle';for(let j=0;j<=4;j++){let v=max-(max-min)*j/4,yy=y(v);ctx.strokeStyle='#28384a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(pad.left,yy);ctx.lineTo(w-pad.right+2,yy);ctx.stroke();ctx.fillStyle='#8499b1';ctx.textAlign='left';ctx.fillText(yFormat(v),w-pad.right+8,yy);}
 const indices=[0,Math.floor((primary.length-1)/3),Math.floor((primary.length-1)*2/3),primary.length-1].filter((v,i,a)=>a.indexOf(v)===i);
 for(const i of indices){ctx.textAlign=i===0?'left':i===primary.length-1?'right':'center';ctx.fillStyle='#8499b1';ctx.fillText(dateLabel(primary[i].day),x(i),h-10);}
 }
 function line(points,color,fill=false){
 if(points.length===1){ctx.fillStyle=color;ctx.beginPath();ctx.arc(x(0),y(points[0].value),4,0,Math.PI*2);ctx.fill();return;}
 ctx.beginPath();points.forEach((p,i)=>i===0?ctx.moveTo(x(i),y(p.value)):ctx.lineTo(x(i),y(p.value)));
 if(fill){ctx.lineTo(x(points.length-1),h-pad.bottom);ctx.lineTo(x(0),h-pad.bottom);ctx.closePath();const g=ctx.createLinearGradient(0,0,0,h-pad.bottom);g.addColorStop(0,'#42d99a31');g.addColorStop(1,'#42d99a03');ctx.fillStyle=g;ctx.fill();ctx.beginPath();points.forEach((p,i)=>i===0?ctx.moveTo(x(i),y(p.value)):ctx.lineTo(x(i),y(p.value)));}
 ctx.strokeStyle=color;ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();
 }
 function base(){
 grid();if(candles){const bw=Math.min(14,Math.max(1.5,iw/primary.length*.62));primary.forEach((p,i)=>{const col=p.close>=p.open?'#4ee3a0':'#ff8191';ctx.strokeStyle=col;ctx.fillStyle=col;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(i),y(p.high));ctx.lineTo(x(i),y(p.low));ctx.stroke();ctx.fillRect(x(i)-bw/2,Math.min(y(p.close),y(p.open)),bw,Math.max(1.5,Math.abs(y(p.close)-y(p.open))));});}
 else series.forEach((s,i)=>line(s.points,s.color,i===0&&series.length===1));
 if(ma){ctx.strokeStyle='#a9a0ff';ctx.lineWidth=1.6;ctx.beginPath();let moved=false;ma.forEach((v,i)=>{if(Number.isFinite(v)){if(moved)ctx.lineTo(x(i),y(v));else{ctx.moveTo(x(i),y(v));moved=true;}}});ctx.stroke();}
 }
 base();
 if(tooltip){
  function inspect(e){const r=el.getBoundingClientRect();const i=Math.max(0,Math.min(primary.length-1,Math.round((e.clientX-r.left-pad.left)/iw*(primary.length-1))));const p=primary[i];base();const xx=x(i),yy=y(p.value);ctx.strokeStyle='#91a5bd';ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(xx,pad.top);ctx.lineTo(xx,h-pad.bottom);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#4ee3a0';ctx.beginPath();ctx.arc(xx,yy,4,0,Math.PI*2);ctx.fill();tooltip.textContent=`${dateLabel(p.day)} · ${symbol} ${money(p.value)}`;tooltip.classList.remove('hidden');tooltip.style.left=Math.max(2,Math.min(w-170,xx+12))+'px';tooltip.style.top=Math.max(4,yy-32)+'px';}
  el.onpointermove=inspect;el.onpointerdown=inspect;el.onpointerleave=()=>{base();tooltip.classList.add('hidden');};
 }
}
function drawAll(){
 if(page==='trade'){
   const hist=state.market[state.selected], n=chartRange===30?21:chartRange, start=Math.max(0,hist.length-n), h=hist.slice(start);
   const ma=chartMA?h.map((p,i)=>{let j=start+i;if(j<19)return NaN;return hist.slice(j-19,j+1).reduce((a,x)=>a+x.close,0)/20;}):null;
   drawChart($('stockChart'),[{points:h.map(x=>({...x,value:x.close})),color:'#4ee3a0'}],{candles:chartMode==='candle',ma,tooltip:$('stockTooltip'),symbol:state.selected});
 }
 if(page==='portfolio')drawChart($('portfolioChart'),[{points:state.equityHistory,color:'#4ee3a0'},{points:state.indexHistory.map(x=>({...x,value:state.initial*x.value/100})),color:'#72b9ff'}]);
 if(page==='lab'&&strategyResult&&strategyResult.ticker===testTicker){const r=strategyResult.result;drawChart($('strategyChart'),[{points:r.points,color:'#4ee3a0'},{points:r.baseline,color:'#72b9ff'}]);}
 document.querySelectorAll('canvas[data-spark]').forEach(el=>{const h=state.market[el.dataset.spark].slice(-16),v=h.map(x=>x.close),{ctx,w,h:height}=setupCanvas(el),min=Math.min(...v),max=Math.max(...v),d=max-min||1;ctx.clearRect(0,0,w,height);ctx.strokeStyle=v.at(-1)>=v[0]?'#4ee3a0':'#ff8191';ctx.lineWidth=1.6;ctx.beginPath();v.forEach((y,i)=>{let X=2+i*(w-4)/(v.length-1),Y=height-2-(y-min)/d*(height-4);i?ctx.lineTo(X,Y):ctx.moveTo(X,Y);});ctx.stroke();});
}
function refreshScreener(){
 if(page!=='market')return;const sorted=ASSETS.filter(a=>(marketSector==='All'||a.sector===marketSector)&&(!marketWatch||state.watchlist.includes(a.ticker))&&(!marketQuery||[a.ticker,a.name,a.sector].join(' ').toLowerCase().includes(marketQuery.toLowerCase()))).sort((a,b)=>{if(marketSort==='name')return a.ticker.localeCompare(b.ticker);const x=metrics(state,a.ticker),y=metrics(state,b.ticker);return marketSort==='risk'?x.volatility-y.volatility:y[marketSort]-x[marketSort];});
 $('marketCount').textContent=sorted.length+' results';$('screenerTable').innerHTML=stockTable(sorted,true);
}
function download(filename,str,type){const blob=new Blob([str],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
function help(){showDialog(`<h2>Welcome to StockLab</h2><p>You begin with ${money(state.initial)} of virtual cash in a fictional market. No real money, brokerage connection, or live data is involved.</p><ul><li><strong>Trade:</strong> choose a stock, set a share count, and buy or sell using a market or limit order.</li><li><strong>Advance:</strong> each Next day click generates a new market close. Auto plays at two-second intervals while the page is active.</li><li><strong>Portfolio:</strong> compare your performance with an equal-weight simulated index.</li><li><strong>Research:</strong> screen stocks, save notes, and test a moving-average rule.</li><li><strong>Scenarios:</strong> change future market conditions without rewriting past prices.</li></ul><p>State is saved in this browser only. Export results before clearing browser data or starting over. Fee: 0.1% per simulated fill.</p><div class="modal-actions"><button class="btn green" data-action="closeDialog">Start practicing</button></div>`);}
function reset(){showDialog(`<h2>Start a new simulation?</h2><p>This will replace your local portfolio, orders, watchlist, and notes. Export anything you want to keep first.</p><label for="startingCash">Starting virtual balance</label><select id="startingCash">${[10000,25000,50000,100000,250000,1000000].map(n=>`<option value="${n}" ${n===100000?'selected':''}>${money(n)}</option>`).join('')}</select><div class="modal-actions"><button class="btn subtle" data-action="closeDialog">Cancel</button><button class="btn red" data-action="confirmReset">Reset simulation</button></div>`);}
document.addEventListener('click',e=>{
 const button=e.target.closest('button,a');if(button?.dataset.nav){e.preventDefault();setPage(button.dataset.nav);return;}
 const watch=e.target.closest('[data-watch]');if(watch){e.stopPropagation();const t=watch.dataset.watch;state.watchlist=state.watchlist.includes(t)?state.watchlist.filter(x=>x!==t):[...state.watchlist,t];save();render();toast(state.watchlist.includes(t)?t+' added to watchlist':t+' removed from watchlist');return;}
 const sell=e.target.closest('[data-sell]');if(sell){tradeForm.side='Sell';tradeForm.qty=availableShares(state,sell.dataset.sell);selectStock(sell.dataset.sell);return;}
 const stock=e.target.closest('[data-stock]');if(stock){selectStock(stock.dataset.stock);return;}
 if(!button)return;
 if(button.dataset.range){chartRange=Number(button.dataset.range);render();return;}
 if(button.dataset.chartmode){chartMode=button.dataset.chartmode;render();return;}
 if(button.dataset.side){tradeForm.side=button.dataset.side;render();return;}
 if(button.dataset.orderview){orderView=button.dataset.orderview;render();return;}
 if(button.dataset.cancel){if(cancelOrder(state,Number(button.dataset.cancel))){save();render();toast('Limit order canceled; reserved assets released.');}return;}
 switch(button.dataset.action){
  case 'ma':chartMA=!chartMA;render();break;
  case 'max':{const q=tradeForm.side==='Buy'?Math.floor(buyingPower(state)/((tradeForm.type==='Limit'?Number(tradeForm.limit):current(state,state.selected))*(1+FEE))):availableShares(state,state.selected);tradeForm.qty=Number.isFinite(q)?Math.max(0,q):0;$('qty').value=tradeForm.qty;updateOrderSummary();break;}
  case 'watchfilter':marketWatch=!marketWatch;render();break;
  case 'closeDialog':closeDialog();break;
  case 'help':help();break;
  case 'reset':reset();break;
  case 'confirmReset':{const n=Number($('startingCash').value);state=newState(n,Math.floor(Math.random()*4294967296));tradeForm={side:'Buy',type:'Market',qty:10,limit:current(state,state.selected).toFixed(2)};testTicker=state.selected;strategyResult=null;page='trade';save();closeDialog();render();toast('New simulation ready.');break;}
  case 'export':download('stocklab-account-day-'+(state.day+1)+'.json',JSON.stringify(state,null,2),'application/json');toast('Account snapshot exported.');break;
  case 'exportTrades':download('stocklab-trades.csv','Session,Ticker,Side,Type,Shares,Fill price,Fee,Gross amount\n'+state.trades.map(t=>[t.day+1,t.ticker,t.side,t.type,t.qty,t.price,t.fee,t.amount].join(',')).join('\n'),'text/csv');toast('Trade journal exported.');break;
  case 'saveNote':state.notes[testTicker]=$('notes').value;save();toast(storageAvailable?'Research note saved.':'Note saved for current session; browser storage unavailable.',!storageAvailable);break;
 }
});
document.addEventListener('input',e=>{
 const id=e.target.id;
 if(id==='qty'){tradeForm.qty=e.target.value;updateOrderSummary();}
 if(id==='limit'){tradeForm.limit=e.target.value;updateOrderSummary();}
 if(id==='marketSearch'){marketQuery=e.target.value;refreshScreener();}
 if(id==='notes'){state.notes[testTicker]=e.target.value;save();}
 if(id==='fast')fast=e.target.value;if(id==='slow')slow=e.target.value;
});
document.addEventListener('change',e=>{
 const id=e.target.id,v=e.target.value;
 if(id==='orderType'){tradeForm.type=v;render();}
 if(id==='scenario'||id==='mobileScenario'){state.scenario=v;save();render();toast('Market scenario: '+SCENARIOS[v].name);}
 if(id==='marketSector'){marketSector=v;refreshScreener();}
 if(id==='marketSort'){marketSort=v;refreshScreener();}
 if(id==='labTicker'){testTicker=v;strategyResult=null;render();}
});
document.addEventListener('submit',e=>{
 if(e.target.id==='orderForm'){
  e.preventDefault();const result=submitOrder(state,{ticker:state.selected,...tradeForm});
  if(!result.ok){$('orderError').textContent=result.error;return;}
  save();render();toast(result.order.status==='Filled'?`${result.order.side} filled: ${result.order.qty} ${result.order.ticker} at ${money(result.order.fillPrice)}.`:`Limit order opened: ${result.order.side} ${result.order.qty} ${result.order.ticker}.`);
 }
 if(e.target.id==='strategyForm'){
  e.preventDefault();try{strategyResult={ticker:testTicker,result:strategy(state,testTicker,Number(fast),Number(slow))};render();toast('Backtest complete.');}catch(err){$('strategyError').textContent=err.message;}
 }
});
$('advanceBtn').addEventListener('click',()=>{step();});
$('playBtn').addEventListener('click',togglePlay);
$('helpBtn').addEventListener('click',help);
$('resetBtn').addEventListener('click',reset);
$('search').addEventListener('input',()=>{
 const q=$('search').value.trim().toLowerCase(),el=$('searchResults'), matches=ASSETS.filter(a=>(a.ticker+' '+a.name+' '+a.sector).toLowerCase().includes(q)).slice(0,7);
 el.innerHTML=matches.length?matches.map(a=>`<button role="option" data-stock="${a.ticker}">${stockCell(a).replace(/<button class="ticker-button"[^>]*>([^<]*)<\/button>/,'<strong>$1</strong>')}</button>`).join(''):'<div class="empty">No matches</div>';el.classList.toggle('hidden',!q);
});
$('search').addEventListener('keydown',e=>{if(e.key==='Escape')$('searchResults').classList.add('hidden');if(e.key==='Enter'){const b=$('searchResults').querySelector('[data-stock]');if(b){e.preventDefault();selectStock(b.dataset.stock);$('search').value='';$('searchResults').classList.add('hidden');}}});
document.addEventListener('click',e=>{if(!e.target.closest('.search-wrap')||e.target.closest('#searchResults button')){$('searchResults').classList.add('hidden');if(e.target.closest('#searchResults button'))$('search').value='';}});
let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(drawAll,100)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
save();render();
if(!storageAvailable)toast('Browser storage unavailable. Your account may not persist after closing.',true);
