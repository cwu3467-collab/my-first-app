const PLAYERS_KEY = "mahjong-players-v1";
const GAMES_KEY = "mahjong-games-v1";
const $ = selector => document.querySelector(selector);
const today = new Date();
const currentMonth = localDate(today).slice(0, 7);
let activePeriod = "month";
let players = load(PLAYERS_KEY, ["东家", "南家", "西家", "北家"]);
let games = load(GAMES_KEY, []);

function load(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : fallback; }
  catch { return fallback; }
}
function save() { localStorage.setItem(PLAYERS_KEY, JSON.stringify(players)); localStorage.setItem(GAMES_KEY, JSON.stringify(games)); }
function localDate(date) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
function money(value) { return new Intl.NumberFormat("zh-CN", { style:"currency", currency:"CNY" }).format(value); }
function visibleGames() { return activePeriod === "month" ? games.filter(game => game.date.startsWith(currentMonth)) : games; }
function safeId() { return Date.now() + Math.floor(Math.random() * 1000); }

$("#date").value = localDate(today);
$("#today").textContent = new Intl.DateTimeFormat("zh-CN", { month:"long", day:"numeric", weekday:"short" }).format(today);
$("#month-label").textContent = `${today.getFullYear()} 年 ${today.getMonth()+1} 月`;

function render() {
  renderPlayers();
  const visible = visibleGames();
  const wins = visible.filter(game => game.result === "win").length;
  const losses = visible.length - wins;
  const rate = visible.length ? wins / visible.length * 100 : 0;
  const net = visible.reduce((sum, game) => sum + (game.result === "win" ? Number(game.amount) : -Number(game.amount)), 0);
  $("#win-rate").textContent = `${rate.toFixed(rate % 1 ? 1 : 0)}%`;
  $("#win-rate-note").textContent = visible.length ? `${wins} 胜 · ${losses} 负` : `还没有${activePeriod === "month" ? "本月" : ""}战绩`;
  $("#total-rounds").textContent = visible.length;
  const netElement = $("#net-amount"); netElement.textContent = `${net > 0 ? "+" : ""}${money(net)}`; netElement.className = net > 0 ? "positive" : net < 0 ? "negative" : "";
  $("#summary-label").textContent = activePeriod === "month" ? "本月整体胜率" : "全部整体胜率";
  $("#period-description").textContent = activePeriod === "month" ? "正在分析本月战绩" : "正在分析全部战绩";
  $("#chart-title").textContent = activePeriod === "month" ? "本月胜负分布" : "全部胜负分布";
  renderChart(wins, losses);
  renderRanking(visible);
  renderHistory(visible);
  document.title = visible.length ? `雀记 · ${visible.length} 局战绩` : "雀记 · 麻将战绩分析";
}

function renderPlayers() {
  const select = $("#player"); const selected = select.value; select.innerHTML = "";
  players.forEach(name => { const option = document.createElement("option"); option.value = name; option.textContent = name; select.appendChild(option); });
  if (players.includes(selected)) select.value = selected;
  const submitButton = $("#game-form button[type=submit]"); submitButton.disabled = players.length === 0;
  if (!players.length) { const option = document.createElement("option"); option.textContent = "请先添加选手"; option.value = ""; select.appendChild(option); }
  $("#player-count").textContent = `${players.length} 人`;
  const chips = $("#player-chips"); chips.innerHTML = "";
  players.forEach(name => {
    const chip = document.createElement("span"); chip.className = "player-chip";
    const label = document.createElement("span"); label.textContent = name;
    const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "×"; remove.title = `删除选手 ${name}`;
    remove.addEventListener("click", () => removePlayer(name)); chip.append(label, remove); chips.appendChild(chip);
  });
}

function removePlayer(name) {
  if (games.some(game => game.player === name)) { showToast("该选手已有战绩，不能直接删除"); return; }
  players = players.filter(player => player !== name); save(); render();
}

function renderChart(wins, losses) {
  const total = wins + losses; $("#chart-total").textContent = `${total} 局`;
  const group = $("#donut-segments"); const legend = $("#chart-legend"); group.innerHTML = ""; legend.innerHTML = "";
  const entries = [{ label:"胜局", value:wins, color:"#27ae7a" }, { label:"负局", value:losses, color:"#ff6259" }];
  if (!total) { const p = document.createElement("p"); p.className = "empty-chart"; p.textContent = "记录牌局后，这里会显示胜负比例。"; legend.appendChild(p); return; }
  const circumference = 2 * Math.PI * 44; let offset = 0;
  entries.forEach(item => {
    if (item.value) { const length = item.value / total * circumference; const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle"); circle.setAttribute("class","donut-segment"); circle.setAttribute("cx","60"); circle.setAttribute("cy","60"); circle.setAttribute("r","44"); circle.setAttribute("stroke",item.color); circle.setAttribute("stroke-linecap","round"); circle.setAttribute("stroke-dasharray",`${Math.max(0,length-2)} ${circumference-Math.max(0,length-2)}`); circle.setAttribute("stroke-dashoffset",String(-offset)); group.appendChild(circle); offset += length; }
    const row = document.createElement("div"); row.className = "legend-item"; row.innerHTML = `<i style="background:${item.color}"></i><div><span>${item.label}</span><strong>${item.value} 局 · ${Math.round(item.value/total*100)}%</strong></div>`; legend.appendChild(row);
  });
}

function renderRanking(visible) {
  const ranking = players.map(player => {
    const records = visible.filter(game => game.player === player); const wins = records.filter(game => game.result === "win").length;
    const net = records.reduce((sum, game) => sum + (game.result === "win" ? Number(game.amount) : -Number(game.amount)), 0);
    return { player, count:records.length, wins, rate:records.length ? wins/records.length*100 : 0, net };
  }).filter(item => item.count).sort((a,b) => b.rate-a.rate || b.net-a.net);
  const box = $("#ranking-list"); box.innerHTML = ""; $("#ranking-empty").hidden = ranking.length > 0;
  ranking.forEach((item,index) => {
    const row = document.createElement("div"); row.className = "ranking-row";
    const rank = document.createElement("b"); rank.className = `rank rank-${index+1}`; rank.textContent = index+1;
    const name = document.createElement("div"); name.className = "rank-name";
    const playerName = document.createElement("strong"); playerName.textContent = item.player;
    const playerStats = document.createElement("span"); playerStats.textContent = `${item.wins} 胜 / ${item.count-item.wins} 负 · ${item.net >= 0 ? "+" : ""}${money(item.net)}`;
    name.append(playerName, playerStats);
    const bar = document.createElement("div"); bar.className = "rate-bar"; bar.innerHTML = `<i style="width:${item.rate}%"></i>`;
    const rate = document.createElement("strong"); rate.className = "rate-value"; rate.textContent = `${item.rate.toFixed(item.rate%1?1:0)}%`;
    row.append(rank,name,bar,rate); box.appendChild(row);
  });
}

function renderHistory(visible) {
  const list = $("#game-list"); list.innerHTML = ""; $("#empty-state").hidden = visible.length > 0; $("#clear-all").hidden = games.length === 0;
  [...visible].sort((a,b) => b.date.localeCompare(a.date) || b.id-a.id).forEach(game => {
    const li = document.createElement("li"); li.className = `game-item ${game.result}`;
    const badge = document.createElement("div"); badge.className = "result-badge"; badge.textContent = game.result === "win" ? "胜" : "负";
    const info = document.createElement("div"); info.className = "game-info"; const title = document.createElement("strong"); title.textContent = game.player; const meta = document.createElement("span"); meta.textContent = `${game.date.replaceAll("-",".")}${game.note ? ` · ${game.note}` : ""}`; info.append(title,meta);
    const amount = document.createElement("strong"); amount.className = "game-amount"; amount.textContent = `${game.result === "win" ? "+" : "−"}${money(Number(game.amount))}`;
    const remove = document.createElement("button"); remove.className = "delete-button"; remove.type = "button"; remove.textContent = "×"; remove.title = "删除这条战绩"; remove.addEventListener("click",()=>{ games=games.filter(item=>item.id!==game.id); save(); render(); });
    li.append(badge,info,amount,remove); list.appendChild(li);
  });
}

$("#player-form").addEventListener("submit", event => { event.preventDefault(); const input=$("#player-name"); const name=input.value.trim(); if(!name)return; if(players.includes(name)){showToast("这个选手已经存在");return;} players.push(name); input.value=""; save(); render(); $("#player").value=name; showToast(`已添加选手：${name}`); });
$("#game-form").addEventListener("submit", event => { event.preventDefault(); if(!players.length)return; const amount=Number($("#amount").value); if(!Number.isFinite(amount)||amount<0)return; games.push({id:safeId(),player:$("#player").value,result:new FormData(event.currentTarget).get("result"),amount,date:$("#date").value,note:$("#note").value.trim()}); save(); render(); $("#amount").value=""; $("#note").value=""; $("#amount").focus(); showToast("本局战绩已保存"); });
document.querySelectorAll(".period-button").forEach(button=>button.addEventListener("click",()=>{ activePeriod=button.dataset.period; document.querySelectorAll(".period-button").forEach(item=>{ const selected=item===button; item.classList.toggle("active",selected); item.setAttribute("aria-pressed",String(selected)); }); render(); }));
$("#clear-all").addEventListener("click",()=>{ if(games.length&&confirm("确定清空全部麻将战绩吗？此操作无法撤销。")){games=[];save();render();showToast("全部战绩已清空");} });
function showToast(message){const toast=$("#toast");toast.textContent=message;toast.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>toast.classList.remove("show"),1800);}
render();
