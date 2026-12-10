(function () {
  const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  let cities = [];
  let activeCity = '';
  let days = 7;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function wday(dateStr) {
    const d = new Date(dateStr + 'T00:00:00');
    const today = new Date();
    const isToday = dateStr === today.toISOString().slice(0, 10);
    return isToday ? '今天' : WEEK[d.getDay()];
  }

  async function loadMeta() {
    const [list, active, d] = await Promise.all([
      window.api.invoke('weather:listCities'),
      window.api.invoke('weather:getCity'),
      window.api.invoke('weather:getDays'),
    ]);
    cities = list || [];
    activeCity = active || '';
    days = d || 7;
  }

  async function activate() {
    const body = document.getElementById('body-weather');
    if (!body) return;
    await loadMeta();
    body.innerHTML = `<div class="weather-loading">加载中…</div>`;
    const data = await window.api.invoke('weather:get', { city: activeCity, days });
    render(body, data);
  }

  function render(body, data) {
    const w = data.weather;
    const lunar = data.lunar;

    const festivalLine = [
      ...(lunar.festivals.length ? lunar.festivals : []),
      lunar.jieqi ? lunar.jieqi : '',
      lunar.holiday ? `法定：${lunar.holiday}${lunar.isWork ? '（班）' : '（休）'}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const cityTabs = cities
      .map(
        (c) => `
        <div class="wx-tab${c === activeCity ? ' active' : ''}" data-city="${esc(c)}">
          ${esc(c)}
          <span class="wx-tab-del" data-del="${esc(c)}" title="移除该城市">&#215;</span>
        </div>`
      )
      .join('');

    const forecast = (w && w.daily && w.daily.length ? w.daily : [])
      .slice(1)
      .map(
        (d, i) => `
        <div class="wx-fc-day">
          <span class="wx-fc-wday">${i === 0 ? '明天' : wday(d.date)}</span>
          <span class="wx-fc-date">${esc(d.date.slice(5))}</span>
          <span class="wx-fc-text">${esc(d.text)}</span>
          <span class="wx-fc-temp">${d.low}° / ${d.high}°</span>
        </div>`
      )
      .join('');

    body.innerHTML = `
      <div class="toolbar">
        <input type="text" id="weather-city" class="tb-input" placeholder="添加城市后回车（如：北京 / 上海）" value="" />
        <button id="weather-add" class="btn-primary">添加城市</button>
        <div class="wx-days-switch">
          <button class="mini-btn wx-days-btn${days === 7 ? ' active' : ''}" data-days="7">7天</button>
          <button class="mini-btn wx-days-btn${days === 15 ? ' active' : ''}" data-days="15">15天</button>
        </div>
        <button id="weather-refresh" class="mini-btn">刷新天气</button>
      </div>
      <div class="wx-tabs">${cityTabs || '<span class="wx-hint">尚未添加城市，添加后回车即可获取天气</span>'}</div>
      <div class="wx-grid">
        <div class="dash-card wx-weather">
          <div class="wx-city">${esc(w ? w.city : (activeCity || '未设置'))} ${data.error ? `<span class="wx-error">${esc(data.error)}</span>` : ''}</div>
          ${
            w
              ? `
            <div class="wx-main">
              <div class="wx-temp">${w.temp}°</div>
              <div class="wx-text">${esc(w.text)}</div>
            </div>
            <div class="wx-detail">
              <span>最高 ${w.high}°</span>
              <span>最低 ${w.low}°</span>
              <span>体感 ${w.feels}°</span>
              <span>风速 ${w.wind} km/h</span>
            </div>`
              : `<div class="dash-empty">${data.error ? '设置城市后重新加载' : '暂无天气数据，请添加城市'}</div>`
          }
        </div>
        <div class="dash-card wx-lunar">
          <div class="dash-card-title">今日农历 · 黄历</div>
          <div class="wx-lunar-date">${esc(lunar.text)}</div>
          <div class="wx-lunar-ganzhi">${esc(lunar.ganzhi)}</div>
          <div class="wx-lunar-extra">${festivalLine ? esc(festivalLine) : '无特殊日子'}</div>
          ${
            lunar.yi && lunar.yi.length
              ? `<div class="wx-yiji"><span class="wx-yi">宜</span>${lunar.yi
                  .map((k) => `<span class="wx-yi-item">${esc(k)}</span>`)
                  .join('')}</div>`
              : ''
          }
          ${
            lunar.ji && lunar.ji.length
              ? `<div class="wx-yiji"><span class="wx-ji">忌</span>${lunar.ji
                  .map((k) => `<span class="wx-ji-item">${esc(k)}</span>`)
                  .join('')}</div>`
              : ''
          }
        </div>
      </div>
      ${
        w && w.daily && w.daily.length > 1
          ? `<div class="dash-card wx-forecast">
              <div class="dash-card-title">未来 ${w.days} 天预报</div>
              ${forecast}
            </div>`
          : ''
      }
    `;

    document.getElementById('weather-refresh').addEventListener('click', activate);
    document.getElementById('weather-add').addEventListener('click', addCity);
    document.getElementById('weather-city').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addCity();
    });
    document.querySelectorAll('.wx-days-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        await window.api.invoke('weather:setDays', Number(b.dataset.days));
        await activate();
      });
    });
    document.querySelectorAll('.wx-tab').forEach((t) => {
      t.addEventListener('click', async () => {
        await window.api.invoke('weather:setCity', t.dataset.city);
        await activate();
      });
    });
    document.querySelectorAll('.wx-tab-del').forEach((x) => {
      x.addEventListener('click', async (e) => {
        e.stopPropagation();
        await window.api.invoke('weather:removeCity', x.dataset.del);
        await activate();
      });
    });
  }

  async function addCity() {
    const input = document.getElementById('weather-city');
    const city = input.value.trim();
    if (!city) return;
    await window.api.invoke('weather:addCity', city);
    await window.api.invoke('weather:setCity', city);
    await activate();
  }

  window.Modules = window.Modules || {};
  window.Modules.weather = { activate };
})();
