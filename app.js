// ===== Helper =====
const $ = (sel) => document.querySelector(sel);

// Loader hide after minimum time and first paints
const loader = $("#loader");
const minimumLoad = 800;
const startTime = Date.now();

function hideLoader() {
  const remaining = Math.max(0, minimumLoad - (Date.now() - startTime));
  setTimeout(() => loader.style.display = "none", remaining);
}

// ===== Date & Time =====
function pad(n){return n.toString().padStart(2,'0')}
function updateClock(){
  const now = new Date();
  const dateStr = now.toLocaleDateString('zh-CN', {year:'numeric', month:'long', day:'numeric', weekday:'long'});
  const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  $("#date").textContent = dateStr;
  $("#time").textContent = timeStr;
  $("#year").textContent = now.getFullYear();

  // analog hands
  const sec = now.getSeconds();
  const min = now.getMinutes();
  const hr  = now.getHours()%12;
  $(".hand.second").style.transform = `translate(-50%,-100%) rotate(${sec*6}deg)`;
  $(".hand.minute").style.transform = `translate(-50%,-100%) rotate(${(min+sec/60)*6}deg)`;
  $(".hand.hour").style.transform   = `translate(-50%,-100%) rotate(${(hr+min/60)*30}deg)`;
}
setInterval(updateClock, 1000);
updateClock();

// ===== Progress (day & year) =====
function updateProgress(){
  const now = new Date();
  // day
  const startDay = new Date(now);
  startDay.setHours(0,0,0,0);
  const dayPct = ( (now - startDay) / 86400000 ) * 100;
  $("#day-progress").style.width = dayPct.toFixed(2) + '%';
  $("#day-percent").textContent = dayPct.toFixed(1) + '%';

  // year
  const startYear = new Date(now.getFullYear(),0,1);
  const endYear   = new Date(now.getFullYear()+1,0,1);
  const yearPct = ( (now - startYear) / (endYear - startYear) ) * 100;
  $("#year-progress").style.width = yearPct.toFixed(2) + '%';
  $("#year-percent").textContent = yearPct.toFixed(1) + '%';
}
setInterval(updateProgress, 1000*10);
updateProgress();

// ===== Hitokoto =====
async function loadHitokoto(){
  try{
    const res = await fetch('https://v1.hitokoto.cn/?encode=json');
    const data = await res.json();
    const from = data.from ? ` ——「${data.from}」` : '';
    $("#hitokoto").textContent = `${data.hitokoto}${from}`;
  }catch(e){
    $("#hitokoto").textContent = "获取一言失败，请稍后重试。";
  }
}
loadHitokoto();

// ===== Weather =====
const WMO = {
  0:'晴',1:'主要晴',2:'多云',3:'阴',
  45:'雾',48:'沉降雾',51:'细雨',53:'小雨',55:'中雨',
  56:'冻毛雨',57:'强冻毛雨',61:'小雨',63:'中雨',65:'大雨',66:'冻雨',67:'强冻雨',
  71:'小雪',73:'中雪',75:'大雪',77:'霜粒',80:'阵雨',81:'强阵雨',82:'暴雨',
  85:'阵雪',86:'强阵雪',95:'雷暴',96:'雷暴伴小冰雹',99:'雷暴伴大冰雹'
};
function arrow(deg){return `${deg}°`}

async function getWeatherByCoord(lat, lon){
  try{
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m&timezone=auto`;
    const res = await fetch(url);
    const data = await res.json();
    const c = data.current;
    const html = `
      <div class="city">定位坐标：${lat.toFixed(2)}, ${lon.toFixed(2)}</div>
      <div class="temp">${Math.round(c.temperature_2m)}°C</div>
      <div class="detail">${WMO[c.weather_code] ?? '未知'}</div>
      <div class="detail">风速 ${Math.round(c.wind_speed_10m)} km/h</div>
      <div class="detail">风向 ${arrow(c.wind_direction_10m)}</div>
    `;
    $("#weather").innerHTML = html;
  }catch(err){
    $("#weather").textContent = "天气获取失败。";
  }
}

async function locateAndWeather(){
  if(navigator.geolocation){
    navigator.geolocation.getCurrentPosition(
      pos => getWeatherByCoord(pos.coords.latitude, pos.coords.longitude),
      async () => {
        // fallback by IP
        try{
          const ip = await fetch('https://ipapi.co/json/').then(r=>r.json());
          getWeatherByCoord(ip.latitude, ip.longitude);
        }catch(e){
          // default: 北京天安门
          getWeatherByCoord(39.9087,116.3975);
        }
      },
      {timeout:5000}
    );
  }else{
    getWeatherByCoord(39.9087,116.3975);
  }
}
locateAndWeather();

// ===== Simple Audio Player =====
const playlist = [
  // 你可以将这些外链替换成本地 /assets/music/*.mp3
  {title:'Acoustic Breeze', artist:'Bensound', url:'https://cdn.pixabay.com/download/audio/2022/03/15/audio_6ab0f0ef9b.mp3?filename=acoustic-breeze-12699.mp3'},
  {title:'Creative Minds', artist:'Bensound', url:'https://cdn.pixabay.com/download/audio/2022/03/15/audio_2b35e224f3.mp3?filename=creative-minds-11028.mp3'},
  {title:'Sunny', artist:'KODOMOi', url:'https://cdn.pixabay.com/download/audio/2022/03/10/audio_ef7a5d42b7.mp3?filename=sunny-110734.mp3'}
];
let currentIndex = 0;
const audio   = $("#audio");
const btnPlay = $("#play");
const btnPrev = $("#prev");
const btnNext = $("#next");
const seek    = $("#seek");
const vol     = $("#volume");
const tt = $("#track-title");
const ta = $("#track-artist");
const cur = $("#current");
const dur = $("#duration");

function formatTime(s){
  s = Math.floor(s);
  const m = Math.floor(s/60);
  const r = s%60;
  return `${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`;
}

function loadTrack(i){
  currentIndex = (i+playlist.length)%playlist.length;
  const t = playlist[currentIndex];
  audio.src = t.url;
  tt.textContent = t.title;
  ta.textContent = t.artist;
  audio.play().catch(()=>{});
  btnPlay.textContent = '⏸';
}
function playPause(){
  if(audio.paused){ audio.play(); btnPlay.textContent='⏸'; }
  else{ audio.pause(); btnPlay.textContent='▶'; }
}
btnPlay.addEventListener('click', playPause);
btnPrev.addEventListener('click', ()=> loadTrack(currentIndex-1));
btnNext.addEventListener('click', ()=> loadTrack(currentIndex+1));

audio.addEventListener('timeupdate', ()=>{
  if(audio.duration){
    const pct = audio.currentTime / audio.duration * 100;
    seek.value = pct;
    cur.textContent = formatTime(audio.currentTime);
    dur.textContent = formatTime(audio.duration);
  }
});
seek.addEventListener('input', ()=>{
  if(audio.duration){
    audio.currentTime = audio.duration * (seek.value/100);
  }
});
vol.addEventListener('input', ()=> audio.volume = vol.value);

audio.addEventListener('ended', ()=> loadTrack(currentIndex+1));
loadTrack(0);

// Hide loader finally
window.addEventListener('load', hideLoader);
