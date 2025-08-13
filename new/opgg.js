// 데모 데이터. 실제 Riot API 연결 시 이 부분을 네트워크 요청으로 교체하세요.
// - Summoner V4로 프로필, League V4로 랭크, Match V5로 매치 리스트 조회.
// - 검색 이벤트에서 입력한 소환사명으로 데이터를 가져온 뒤 render 함수를 호출하세요.
/** @typedef {{kills:number,deaths:number,assists:number}} KDA */
/** @typedef {{champion:string,kda:KDA,cs:number,result:'Win'|'Loss',queue:string,duration:string,date:string,items:number[]}} Match */
/** @typedef {{name:string,level:number,region:string,tier:string,lp:number,wins:number,losses:number,matches:Match[]}} Profile */

// 데모 데이터 제거: 실제 API만 사용합니다.

/** DOM reference helpers */
const el = {
  searchInput: document.getElementById('searchInput'),
  searchBtn: document.getElementById('searchBtn'),
  refreshBtn: document.getElementById('refreshBtn'),
  loadMoreBtn: document.getElementById('loadMoreBtn'),
  menuHome: document.getElementById('menuHome'),
  menuChampions: document.getElementById('menuChampions'),
  avatar: document.getElementById('avatar'),
  summonerName: document.getElementById('summonerName'),
  summonerMeta: document.getElementById('summonerMeta'),
  rankEmblem: document.getElementById('rankEmblem'),
  rankTier: document.getElementById('rankTier'),
  rankLP: document.getElementById('rankLP'),
  winrate: document.getElementById('winrate'),
  progressBar: document.getElementById('progressBar'),
  summary: document.getElementById('summary'),
  matchList: document.getElementById('matchList'),
  matchEmpty: document.getElementById('matchEmpty')
};

// Champion UI elements
el.championsSection = document.getElementById('championsSection');
el.championGrid = document.getElementById('championGrid');
el.championSearch = document.getElementById('championSearch');
el.championModal = document.getElementById('championModal');
el.championModalTitle = document.getElementById('championModalTitle');
el.championModalBody = document.getElementById('championModalBody');
el.championModalClose = document.getElementById('championModalClose');
el.freeRotationToggle = document.getElementById('freeRotationToggle');
el.rotationInfo = document.getElementById('rotationInfo');
el.openSettings = document.getElementById('openSettings');
el.settingsModal = document.getElementById('settingsModal');
el.settingsClose = document.getElementById('settingsClose');
el.apiKeyInput = document.getElementById('apiKeyInput');
el.saveApiKeyBtn = document.getElementById('saveApiKeyBtn');
el.errorBanner = document.getElementById('errorBanner');
el.proxyUrlInput = document.getElementById('proxyUrlInput');
el.matchSummary = document.getElementById('matchSummary');
el.matchModal = document.getElementById('matchModal');
el.matchModalClose = document.getElementById('matchModalClose');
el.matchModalBody = document.getElementById('matchModalBody');

/** Utilities */
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const toCaseKey = (s) => s.trim().toLowerCase();
const computeWinrate = (wins, losses) => {
  const total = wins + losses;
  if (!total) return 0;
  return Math.round((wins / total) * 100);
};
const computeKdaString = (kda) => `${kda.kills}/${kda.deaths}/${kda.assists}`;
const computeKdaRatio = (kda) => {
  const ratio = (kda.kills + kda.assists) / Math.max(1, kda.deaths);
  return ratio.toFixed(2);
};

/** Renderers */
/** @param {Profile} profile */
function renderProfile(profile) {
  el.summonerName.textContent = profile.name;
  el.summonerMeta.textContent = `레벨 ${profile.level} · ${profile.region}`;
  el.avatar.textContent = `LV ${profile.level}`;
  el.rankTier.textContent = profile.tier;
  el.rankLP.textContent = `${profile.lp} LP`;
  const wr = computeWinrate(profile.wins, profile.losses);
  el.winrate.textContent = `승률 ${wr}% (${profile.wins}승 ${profile.losses}패)`;
  el.progressBar.style.width = clamp(wr, 0, 100) + '%';
  el.rankEmblem.textContent = profile.tier.toUpperCase();
  // console log for verification
  try { console.log('[Summoner]', profile.name, 'LV', profile.level, 'Tier', profile.tier, 'LP', profile.lp); } catch (_) {}

  // Summary from recent matches
  const kdas = profile.matches.map(m => m.kda);
  if (kdas.length) {
    const sum = kdas.reduce((acc, k) => ({
      kills: acc.kills + k.kills,
      deaths: acc.deaths + k.deaths,
      assists: acc.assists + k.assists
    }), { kills: 0, deaths: 0, assists: 0 });
    const avg = {
      kills: (sum.kills / kdas.length).toFixed(1),
      deaths: (sum.deaths / kdas.length).toFixed(1),
      assists: (sum.assists / kdas.length).toFixed(1)
    };
    const wins = profile.matches.filter(m => m.result === 'Win').length;
    const wrRecent = computeWinrate(wins, profile.matches.length - wins);
    el.summary.textContent = `최근 ${profile.matches.length}게임: 평균 KDA ${avg.kills}/${avg.deaths}/${avg.assists} · 승률 ${wrRecent}%`;
  } else {
    el.summary.textContent = '최근 경기 데이터가 없습니다.';
  }
}

/** @param {Profile} profile */
function renderMatches(profile) {
  el.matchList.innerHTML = '';
  const matches = profile.matches;
  if (!matches.length) {
    el.matchEmpty.style.display = 'block';
    return;
  }
  el.matchEmpty.style.display = 'none';
  // 상단 요약 추가: 승률/평균 KDA/평균 CS
  try {
    const me = profile.matches;
    const wins = me.filter(m => m.result === 'Win').length;
    const wr = computeWinrate(wins, me.length - wins);
    const sum = me.reduce((a, m) => ({
      k: a.k + m.kda.kills,
      d: a.d + m.kda.deaths,
      a: a.a + m.kda.assists,
      cs: a.cs + (m.cs || 0)
    }), { k:0,d:0,a:0,cs:0 });
    const avgK = (sum.k / me.length).toFixed(1);
    const avgD = (sum.d / me.length).toFixed(1);
    const avgA = (sum.a / me.length).toFixed(1);
    const avgCS = Math.round(sum.cs / me.length);
    if (el.matchSummary) el.matchSummary.textContent = `최근 ${me.length}게임 · 승률 ${wr}% · 평균 KDA ${avgK}/${avgD}/${avgA} · 평균 CS ${avgCS}`;
  } catch(_) {}
  const detailCache = new Map();
  for (const match of matches) {
    const row = document.createElement('div');
    row.className = `match ${match.result === 'Win' ? 'win' : 'loss'}`;
    row.dataset.matchId = match.matchId || '';

    const champ = document.createElement('div');
    champ.className = 'champion';
    try {
      const icon = `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${match.champion}.png`;
      champ.innerHTML = `<img src="${icon}" alt="${match.champion}" onerror="this.remove()" />`;
    } catch(_) {
      champ.textContent = match.champion;
    }

    const main = document.createElement('div');
    main.className = 'match-main';
    const kda = document.createElement('div');
    kda.className = 'kda';
    kda.textContent = `${computeKdaString(match.kda)}  ·  ${computeKdaRatio(match.kda)} KDA`;
    const sub = document.createElement('div');
    sub.className = 'sub';
    sub.textContent = `${match.queue || '랭크'} · CS ${match.cs ?? '-'} · ${match.duration || '-'} · ${match.date || ''}`;
    const items = document.createElement('div');
    items.className = 'items';
    match.items.forEach((id) => {
      if (!(typeof id === 'number' && id > 0)) return;
      const it = document.createElement('div');
      it.className = 'item';
      const src = `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/item/${id}.png`;
      it.innerHTML = `<img src="${src}" alt="item ${id}" onerror="this.parentElement.remove()" />`;
      items.appendChild(it);
    });
    main.appendChild(kda);
    main.appendChild(sub);
    main.appendChild(items);

    const result = document.createElement('div');
    result.className = 'result';
    const badge = document.createElement('span');
    badge.className = `badge ${match.result === 'Win' ? 'win' : 'loss'}`;
    badge.textContent = match.result === 'Win' ? '승' : '패';
    result.appendChild(badge);

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'toggle';
    toggle.setAttribute('aria-label', '전적 펼치기');
    toggle.innerHTML = '<span class="arrow">▼</span>';
    result.appendChild(toggle);

    row.appendChild(champ);
    row.appendChild(main);
    row.appendChild(result);
    const expand = document.createElement('div');
    expand.className = 'match-expand';
    expand.hidden = true;
    expand.innerHTML = '';

    toggle.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = (row.dataset.matchId || '').trim();
      if (!id) return;
      const regionalHost = 'asia';
      try {
        if (expand.hidden) {
          toggle.classList.add('open');
          let detailed = detailCache.get(id);
          if (!detailed) {
            console.log('[MatchToggle:fetch]', { id, regionalHost });
            detailed = await fetchMatchById(id, regionalHost);
            detailCache.set(id, detailed);
          } else {
            console.log('[MatchToggle:cache]', { id });
          }
          const html = formatMatchDetailHtml(detailed, profile.puuid);
          expand.innerHTML = html;
          expand.hidden = false;
          console.log('[MatchDetail]', buildMatchDetailSummary(detailed, profile.puuid));
        } else {
          toggle.classList.remove('open');
          expand.hidden = true;
        }
      } catch (err) {
        console.warn('[MatchToggleError]', err);
      }
    });
    el.matchList.appendChild(row);
    el.matchList.appendChild(expand);
  }
}

// 필요한 정보만 골라서 모달에 표시
function buildMatchDetailSummary(match, puuid) {
  const info = match?.info || {};
  const meta = match?.metadata || {};
  const me = (info.participants || []).find(p => p.puuid === puuid) || (info.participants || [])[0] || {};
  const myTeamId = me.teamId;
  const teamKills = (info.participants || [])
    .filter(p => p.teamId === myTeamId)
    .reduce((sum, p) => sum + (p.kills || 0), 0);
  const cs = (me.totalMinionsKilled || 0) + (me.neutralMinionsKilled || 0);
  const kdaRatio = ((me.kills || 0) + (me.assists || 0)) / Math.max(1, me.deaths || 0);
  const kp = teamKills ? Math.round(((me.kills || 0) + (me.assists || 0)) / teamKills * 100) : 0;
  const items = [me.item0, me.item1, me.item2, me.item3, me.item4, me.item5, me.item6].filter(n => typeof n === 'number' && n > 0);
  const result = me.win ? '승리' : '패배';
  const matchId = meta.matchId || info.gameId;
  const queue = koreanQueueName(info.queueId);
  const duration = formatDuration(info.gameDuration || 0);
  const startAt = timeAgoFromEpoch(info.gameStartTimestamp || Date.now());
  // 간단한 팀 목록 요약
  const team100 = (info.participants || []).filter(p => p.teamId === 100).map(p => ({ c: p.championName, k:p.kills,d:p.deaths,a:p.assists }));
  const team200 = (info.participants || []).filter(p => p.teamId === 200).map(p => ({ c: p.championName, k:p.kills,d:p.deaths,a:p.assists }));
  return {
    matchId, queue, duration, startAt, result,
    me: {
      champion: me.championName,
      lane: me.teamPosition || me.individualPosition || '-',
      k: me.kills, d: me.deaths, a: me.assists,
      kdaRatio: Number.isFinite(kdaRatio) ? kdaRatio.toFixed(2) : '0.00',
      cs,
      kp,
      damage: me.totalDamageDealtToChampions || 0,
      gold: me.goldEarned || 0,
      vision: me.visionScore || 0,
      items
    },
    teams: { team100, team200 },
    rawParticipants: info.participants || [],
    rawTeams: info.teams || []
  };
}

function formatMatchDetailHtml(match, puuid) {
  const v = buildMatchDetailSummary(match, puuid);
  const champImg = v.me.champion ? `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${v.me.champion}.png` : '';
  const itemImg = (id) => id && id > 0 ? `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/item/${id}.png` : '';
  const spellMap = { 1:'SummonerBoost',3:'SummonerExhaust',4:'SummonerFlash',6:'SummonerHaste',7:'SummonerHeal',11:'SummonerSmite',12:'SummonerTeleport',13:'SummonerMana',14:'SummonerDot',21:'SummonerBarrier'};
  const spellImg = (id) => spellMap[id] ? `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/spell/${spellMap[id]}.png` : '';
  const fmt = (n) => (n||0).toLocaleString();
  const kdaText = (p) => `${p.kills}/${p.deaths}/${p.assists}`;
  const kdaRatio = (p) => (((p.kills||0)+(p.assists||0))/Math.max(1,p.deaths||0)).toFixed(2);
  const csOf = (p) => (p.totalMinionsKilled||0)+(p.neutralMinionsKilled||0);
  const nameOf = (p) => p.riotIdGameName ? `${p.riotIdGameName}${p.riotIdTagline?('#'+p.riotIdTagline):''}` : (p.summonerName || '익명');
  const maxDmg = Math.max(1, ...v.rawParticipants.map(p=>p.totalDamageDealtToChampions||0));
  const teamWin = (teamId) => {
    const t = (v.rawTeams||[]).find(t=>String(t.teamId)===String(teamId));
    if (t && (t.win===true || t.win==='Win')) return true;
    const sample = (v.rawParticipants||[]).find(p=>p.teamId===teamId);
    return sample ? !!sample.win : false;
  };
  const teamBlock = (teamId, label) => {
    const list = (v.rawParticipants||[]).filter(p=>p.teamId===teamId);
    const isWin = teamWin(teamId);
    const rows = list.map(p => {
      const dmg = p.totalDamageDealtToChampions||0;
      const pct = Math.round((dmg/maxDmg)*100);
      const items = [p.item0,p.item1,p.item2,p.item3,p.item4,p.item5,p.item6];
      const spells = [p.summoner1Id, p.summoner2Id];
      const champ = p.championName || 'Champion';
      const champIcon = `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${champ}.png`;
      return `
        <div class="sb-row">
          <div class="sb-cell sb-champ">
            <img class="sb-champ-ico" src="${champIcon}" alt="${champ}"/>
            <div class="sb-name">${nameOf(p)}<span class="sb-sub">LV ${p.champLevel || '-'} · ${p.individualPosition || p.teamPosition || '-'}</span></div>
          </div>
          <div class="sb-cell sb-kda"><b>${kdaText(p)}</b><span class="sb-sub">${kdaRatio(p)} KDA</span></div>
          <div class="sb-cell sb-dmg">
            <div class="bar"><span style="width:${pct}%;"></span></div>
            <div class="num">${fmt(dmg)}</div>
          </div>
          <div class="sb-cell sb-cs">CS ${csOf(p)}<span class="sb-sub">골드 ${fmt(p.goldEarned)}</span></div>
          <div class="sb-cell sb-spells">
            ${spells.map(id => spellImg(id) ? `<img src="${spellImg(id)}" alt="spell"/>` : '<span class="sp-empty"></span>').join('')}
          </div>
          <div class="sb-cell sb-items">
            ${items.map(id => itemImg(id) ? `<img src="${itemImg(id)}" alt="item"/>` : '<span class=\"it-empty\"></span>').join('')}
          </div>
        </div>`;
    }).join('');
    return `
      <div class="sb-team ${isWin?'win':'loss'}">
        <div class="sb-team-header">${label} · ${isWin ? '승리' : '패배'}</div>
        <div class="sb-table">
          <div class="sb-head">
            <div class="sb-h sb-champ">소환사</div>
            <div class="sb-h sb-kda">KDA</div>
            <div class="sb-h sb-dmg">피해(챔피언)</div>
            <div class="sb-h sb-cs">CS/골드</div>
            <div class="sb-h sb-spells">소환사 주문</div>
            <div class="sb-h sb-items">아이템</div>
          </div>
          ${rows}
        </div>
      </div>`;
  };
  const myTeamId = (v.rawParticipants.find(p=>p.puuid===puuid)||{}).teamId || 100;
  const headerResult = teamWin(myTeamId) ? '승리' : '패배';
  return `
    <div class="match-detail">
      <div class="summary">
        <div class="line"><b>${v.queue}</b> · ${headerResult} · ${v.duration} · ${v.startAt}</div>
      </div>
      <div class="myrow">
        <div class="me-left">
          ${champImg ? `<img src="${champImg}" alt="${v.me.champion}" width="56" height="56" />` : ''}
        </div>
        <div class="me-main">
          <div class="line"><b>${v.me.champion}</b> · 라인 ${v.me.lane}</div>
          <div class="line">KDA ${v.me.k}/${v.me.d}/${v.me.a} (${v.me.kdaRatio}) · CS ${v.me.cs} · 관여율 ${v.me.kp}%</div>
          <div class="line">딜량 ${fmt(v.me.damage)} · 골드 ${fmt(v.me.gold)} · 시야 ${v.me.vision}</div>
          <div class="items">${v.me.items.map(id => itemImg(id) ? `<img src="${itemImg(id)}" alt="item" width="28" height="28" />` : '<span class=\"it-empty\"></span>').join('')}</div>
        </div>
      </div>
      <div class="scoreboard">
        ${teamBlock(100, '블루팀')}
        ${teamBlock(200, '레드팀')}
      </div>
    </div>
  `;
}

/** Main flow */
function tryLoadProfileByName(nameInput) {
  clearError();
  // 데모 데이터 사용 안 함
  // Riot API 연동 경로: 순서 Summoner → League → Match
  (async () => {
    try {
      // 입력에 따른 라우팅 결정 및 소환사 조회
      const route = getRoutingFromInput(nameInput);
      let platformHost = route.platformHost;
      let regionalHost = route.regionalHost;
      let summoner;
      if (route.flavor === 'riotId') {
        const account = await fetchAccountByRiotId(route.gameName, route.tagLine, regionalHost);
        try { console.log('[AccountRaw]', account); } catch (_) {}
        if (!account || !account.puuid) throw new Error('Riot ID not found');
        if (el.puuidLine) el.puuidLine.textContent = `PUUID: ${account.puuid}`;
        if (!platformHost) {
          const resolved = await tryResolveSummonerByPuuidAcrossPlatforms(account.puuid, 'kr');
          summoner = resolved.summoner;
          platformHost = resolved.platformHost;
          regionalHost = platformToRegional(platformHost);
        } else {
          summoner = await fetchSummonerByPuuid(account.puuid, platformHost);
        }
        try { console.log('[Account]', route.gameName, route.tagLine, '-> puuid', account.puuid, 'platform', platformHost, 'regional', regionalHost); } catch (_) {}
      } else if (route.flavor === 'puuid') {
        const puuidInput = nameInput.trim();
        if (!isLikelyPuuid(puuidInput)) throw new Error('Invalid PUUID input');
        const resolved = await tryResolveSummonerByPuuidAcrossPlatforms(puuidInput, platformHost || 'kr');
        summoner = resolved.summoner;
        platformHost = resolved.platformHost;
        regionalHost = platformToRegional(platformHost);
      } else {
        if (platformHost) {
          summoner = await fetchSummonerByName(nameInput, platformHost);
        } else {
          const resolved = await tryResolveSummonerByNameAcrossPlatforms(nameInput);
          summoner = resolved.summoner;
          platformHost = resolved.platformHost;
          regionalHost = platformToRegional(platformHost);
        }
      }
      if (!summoner || !summoner.puuid) throw new Error('Summoner not found');
      // 이름/ID 누락 보정: Riot ID 검색의 gameName을 이용해 by-name 재시도
      if ((!summoner.name || !summoner.id) && route?.gameName) {
        try {
          const byName = await fetchSummonerByName(route.gameName, platformHost || 'kr');
          if (byName?.id) summoner = byName;
        } catch (_) {}
      }
      // 일부 케이스에서 id(encryptedSummonerId)가 누락될 수 있어 보정
      if (!summoner.id && summoner.puuid) {
        try { summoner = await fetchSummonerByPuuid(summoner.puuid, platformHost || 'kr'); } catch (_) {}
      }
      if (!summoner.id) { try { console.warn('[SummonerIDMissing] proceeding with matches only'); } catch (_) {} }
      // 안전하게 단계별 호출 (실패해도 진행)
      let leagueEntries = [];
      try {
        leagueEntries = await fetchLeagueBySummonerId(summoner.id, platformHost || 'kr');
      } catch (e) { try { console.warn('[LeagueError]', e); } catch (_) {} }
      try { console.log('[League]', leagueEntries); } catch (_) {}
      let matchIds = [];
      try {
        matchIds = await fetchMatchIdsByPuuid(summoner.puuid, 5, regionalHost || 'asia');
      } catch (e) { try { console.warn('[MatchIDsError]', e); } catch (_) {} }
      try { console.log('[MatchIDs]', matchIds); } catch (_) {}
      let matches = [];
      try {
        matches = await Promise.all((matchIds || []).map((id) => fetchMatchById(id, regionalHost || 'asia')));
      } catch (e) { try { console.warn('[MatchesError]', e); } catch (_) {} }
      try { console.log('[Matches]', matches); } catch (_) {}
      // Per-match concise stats for the searched PUUID
      try {
        (matches || []).forEach((m) => {
          const info = m && m.info ? m.info : {};
          const me = (info.participants || []).find(p => p.puuid === (summoner && summoner.puuid));
          if (me) {
            const cs = (me.totalMinionsKilled || 0) + (me.neutralMinionsKilled || 0);
            console.log('[MatchMyStats]', {
              matchId: info.gameId || (m.metadata && m.metadata.matchId) || 'unknown',
              queueId: info.queueId,
              gameMode: info.gameMode,
              champion: me.championName,
              kda: `${me.kills}/${me.deaths}/${me.assists}`,
              cs,
              win: me.win
            });
          }
        });
      } catch (_) {}
      const built = buildProfileFromRiot(summoner, leagueEntries || [], matches || [], summoner.puuid);
      renderProfile(built);
      renderMatches(built);
    } catch (e) {
      const msg = String(e && e.message || e);
      showError(parseReadableError(msg));
      if (msg.includes('encryptedPUUID') || msg.includes('PUUID')) {
        el.summary.textContent = '필수 파라미터 누락: encryptedPUUID가 필요합니다. 소환사 조회(Summoner-V4) 후 반환된 puuid를 사용하세요.';
      }
      if (msg.includes('apikey') || msg.includes('authorization') || msg.includes('401')) {
        el.summary.textContent = 'API 키가 없거나 만료되었습니다. 유효한 키로 X-Riot-Token 헤더 또는 api_key 파라미터를 설정하세요.';
      }
      showNotFound(nameInput);
    }
  })();
}

function parseReadableError(msg) {
  if (/429/.test(msg)) return '요청이 너무 많습니다. 잠시 후 다시 시도하세요 (Rate Limit).';
  if (/403|401/.test(msg)) return '인증 오류: API 키를 확인하거나 다시 저장하세요.';
  if (/decrypting/i.test(msg)) return '잘못된 입력: Riot ID를 by-puuid로 호출할 수 없습니다. "이름#태그" 또는 puuid를 그대로 입력하세요.';
  if (msg.includes('Riot ID not found') || msg.includes('Summoner not found')) return '소환사를 찾을 수 없습니다. 철자가 정확한지 확인하세요.';
  if (msg.includes('Failed to fetch')) return '네트워크 오류: 인터넷 연결 또는 CORS 차단을 확인하세요.';
  return '전적을 불러오는 중 문제가 발생했습니다.';
}
function showError(text) {
  if (!el.errorBanner) return;
  el.errorBanner.textContent = text || '';
  el.errorBanner.hidden = !text;
}
function clearError() { showError(''); }

function showNotFound(nameInput) {
  el.summonerName.textContent = nameInput || '-';
  el.summonerMeta.textContent = '검색된 소환사가 없습니다.';
  el.rankTier.textContent = 'Unranked';
  el.rankLP.textContent = '0 LP';
  el.winrate.textContent = '승률 -';
  el.progressBar.style.width = '0%';
  el.rankEmblem.textContent = 'NONE';
  el.summary.textContent = '전적 데이터를 찾을 수 없습니다.';
  el.matchList.innerHTML = '';
  el.matchEmpty.style.display = 'block';
  try { console.log('[NotFound]', nameInput); } catch (_) {}
}

// Event bindings
el.searchBtn.addEventListener('click', () => {
  const q = el.searchInput.value.trim();
  if (q) tryLoadProfileByName(q);
});
el.searchInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const q = el.searchInput.value.trim();
    if (q) tryLoadProfileByName(q);
  }
});
el.refreshBtn.addEventListener('click', () => {
  // Riot API 연결 시: 현재 표시중인 소환사명으로 최신 전적 새로고침
  const current = el.summonerName.textContent;
  if (current && current !== '-') tryLoadProfileByName(current);
});
el.loadMoreBtn.addEventListener('click', async () => {
  try {
    const current = el.summonerName.textContent;
    if (!current || current === '-') return;
    // 현재 표시중인 소환사로 5개 더 로드
    let summoner;
    const hashIdx = current.indexOf('#');
    if (hashIdx > 0) {
      const gameName = current.slice(0, hashIdx);
      const tagLine = current.slice(hashIdx + 1);
      const account = await fetchAccountByRiotId(gameName, tagLine);
      if (!account || !account.puuid) return;
      summoner = await fetchSummonerByPuuid(account.puuid);
    } else {
      summoner = await fetchSummonerByName(current);
    }
    if (!summoner.id && summoner.puuid) {
      try { summoner = await fetchSummonerByPuuid(summoner.puuid); } catch (_) {}
    }
    if (!summoner.id) return;
    const matchIds = await fetchMatchIdsByPuuid(summoner.puuid, 10);
    const matches = await Promise.all(matchIds.map((id) => fetchMatchById(id)));
    const built = buildProfileFromRiot(summoner, await fetchLeagueBySummonerId(summoner.id), matches, summoner.puuid);
    renderProfile(built);
    renderMatches(built);
  } catch {}
});

// 초기 렌더 제거 (데모 데이터 미사용)

// ----------------------
// Champions Data & Logic
// ----------------------

/** 간단한 챔피언 메타 데이터 */
const champions = [
  '가렌','갈리오','갱플랭크','그라가스','그레이브즈','그웬','나르','나미','나서스','나피리','노틸러스','녹턴','누누와 윌럼프','니달리','니코','닐라','다리우스','다이애나','드레이븐','라이즈','라칸','람머스','럭스','럼블','레나타 글라스크','레넥톤','레오나','렉사이','렐','렝가','루시안','룰루','르블랑','리 신','리븐','리산드라','릴리아','마스터 이','마오카이','말자하','말파이트','멜','모데카이저','모르가나','문도 박사','미스 포츈','밀리오','바드','바루스','바이','베이가','베인','벡스','벨베스','벨코즈','볼리베어','브라움','브라이어','브랜드','블라디미르','블리츠크랭크','비에고','빅토르','뽀삐','사미라','사이온','사일러스','샤코','세나','세라핀','세주아니','세트','소나','소라카','쉔','쉬바나','스몰더','스웨인','스카너','시비르','신 짜오','신드라','신지드','쓰레쉬','아리','아무무','아우렐리온 솔','아이번','아지르','아칼리','아크샨','아트록스','아펠리오스','알리스타','암베사','애니','애니비아','애쉬','야스오','에코','엘리스','오공','오로라','오른','오리아나','올라프','요네','요릭','우디르','우르곳','워윅','유나라','유미','이렐리아','이블린','이즈리얼','일라오이','자르반 4세','자야','자이라','자크','잔나','잭스','제드','제라스','제리','제이스','조이','직스','진','질리언','징크스','초가스','카르마','카밀','카사딘','카서스','카시오페아','카이사','카직스','카타리나','칼리스타','케넨','케이틀린','케인','케일','코그모','코르키','퀸','크산테','클레드','키아나','킨드레드','타릭','탈론','탈리야','탐 켄치','트런들','트리스타나','트린다미어','트위스티드 페이트','트위치','티모','파이크','판테온','피들스틱','피오라','피즈','하이머딩거','헤카림','흐웨이'
].map((name) => ({
  name,
  role: guessRole(name)
}));

// ----------------------
// Data Dragon & Rotation API
// ----------------------
// Riot API 설정: 브라우저 환경에서는 CORS 제약이 있어 헤더 방식이 막히는 경우가 있습니다.
// 우선 권장 헤더(X-Riot-Token)로 시도하고, 401/403 등 실패 시 쿼리파라미터(api_key)로 폴백합니다.
const RIOT = {
  token: localStorage.getItem('riot_api_key') || 'RGAPI-2f9ab910-e79f-4a92-987c-dff87f758391',
  useHeader: true,
  proxy: localStorage.getItem('riot_proxy_url') || ''
};
const DDRAGON_VERSION = '14.14.1';
const DDRAGON_CHAMPION_URL = `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/data/ko_KR/champion.json`;

let championIdToName = new Map();
let championNameToId = new Map();

async function loadChampionMetadata() {
  try {
    const res = await fetch(DDRAGON_CHAMPION_URL);
    if (!res.ok) throw new Error('ddragon failed: ' + res.status);
    const json = await res.json();
    const data = json.data || {};
    for (const key of Object.keys(data)) {
      const c = data[key];
      const idNum = Number(c.key);
      championIdToName.set(idNum, c.name);
      championNameToId.set(c.name, idNum);
    }
  } catch (e) {
    console.warn('Failed to load Data Dragon champion.json', e);
  }
}

let freeChampionIds = new Set();
let freeChampionIdsForNewPlayers = new Set();
let maxNewPlayerLevel = 10;

async function riotFetchJson(path) {
  const base = RIOT.proxy || 'https://kr.api.riotgames.com';
  const url = new URL(path, base);
  const headers = {};
  if (RIOT.useHeader) headers['X-Riot-Token'] = RIOT.token; // 권장 방식
  let res;
  try {
    res = await fetch(url.toString(), { headers, mode: 'cors' });
  } catch (e) {
    // 네트워크/프리플라이트 실패 가능성 → 쿼리파라미터 폴백
    const fb = new URL(path, base);
    fb.searchParams.set('api_key', RIOT.token);
    res = await fetch(fb.toString(), { mode: 'cors' });
  }
  if (res.status === 401 || res.status === 403) {
    // 인증 실패 시 쿼리파라미터 폴백 재시도
    const fb = new URL(path, base);
    fb.searchParams.set('api_key', RIOT.token);
    res = await fetch(fb.toString(), { mode: 'cors' });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Riot API error ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

async function fetchChampionRotations() {
  try {
    const data = await riotFetchJson('/lol/platform/v3/champion-rotations');
    freeChampionIds = new Set(data.freeChampionIds || []);
    freeChampionIdsForNewPlayers = new Set(data.freeChampionIdsForNewPlayers || []);
    maxNewPlayerLevel = data.maxNewPlayerLevel || 10;
    const count = freeChampionIds.size;
    if (el.rotationInfo) {
      el.rotationInfo.textContent = `무료 로테이션: ${count}개 (신규 ${freeChampionIdsForNewPlayers.size}개, 레벨 ${maxNewPlayerLevel} 이하)`;
    }
    // 강조 적용을 위해 리렌더
    renderChampionGrid(currentChampionListForRender());
  } catch (e) {
    console.warn('Failed to fetch rotations', e);
    if (el.rotationInfo) {
      const msg = String(e && e.message || e);
      if (msg.includes('Required parameter') || msg.includes('Authorization')) {
        el.rotationInfo.textContent = '인증 헤더가 거부되었습니다. 쿼리파라미터 방식으로 재시도 하거나 서버 프록시를 사용하세요.';
      } else {
        el.rotationInfo.textContent = '무료 로테이션 정보를 불러오지 못했습니다.';
      }
    }
  }
}

// Regional (ASIA/AMERICAS/EUROPE/SEA) fetch
async function riotFetchRegionalJson(path, regionalHost = 'asia') {
  const base = RIOT.proxy || `https://${regionalHost}.api.riotgames.com`;
  const url = new URL(path, base);
  const headers = {};
  if (RIOT.useHeader) headers['X-Riot-Token'] = RIOT.token;
  let res;
  try {
    res = await fetch(url.toString(), { headers, mode: 'cors' });
  } catch (e) {
    const fb = new URL(path, base);
    fb.searchParams.set('api_key', RIOT.token);
    res = await fetch(fb.toString(), { mode: 'cors' });
  }
  if (res.status === 401 || res.status === 403) {
    const fb = new URL(path, base);
    fb.searchParams.set('api_key', RIOT.token);
    res = await fetch(fb.toString(), { mode: 'cors' });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Riot API (regional) error ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

// Generic platform fetch with explicit base override
async function riotFetchJsonFromBase(path, base) {
  const url = new URL(path, base);
  const headers = {};
  if (RIOT.useHeader) headers['X-Riot-Token'] = RIOT.token;
  let res;
  try {
    res = await fetch(url.toString(), { headers, mode: 'cors' });
  } catch (e) {
    const fb = new URL(path, base);
    fb.searchParams.set('api_key', RIOT.token);
    res = await fetch(fb.toString(), { mode: 'cors' });
  }
  if (res.status === 401 || res.status === 403) {
    const fb = new URL(path, base);
    fb.searchParams.set('api_key', RIOT.token);
    res = await fetch(fb.toString(), { mode: 'cors' });
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Riot API error ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

// Settings (API Key) UI
function openSettings() {
  if (el.apiKeyInput) el.apiKeyInput.value = RIOT.token || '';
  if (el.proxyUrlInput) el.proxyUrlInput.value = RIOT.proxy || '';
  if (el.settingsModal) el.settingsModal.hidden = false;
}
function closeSettings() {
  if (el.settingsModal) el.settingsModal.hidden = true;
}
el.openSettings?.addEventListener('click', openSettings);
el.settingsClose?.addEventListener('click', closeSettings);
el.settingsModal?.addEventListener('click', (e) => {
  if ((e.target instanceof HTMLElement) && e.target.dataset.close === 'settings') closeSettings();
});
el.saveApiKeyBtn?.addEventListener('click', () => {
  const key = (el.apiKeyInput?.value || '').trim();
  if (!key) return alert('API 키를 입력하세요.');
  RIOT.token = key;
  localStorage.setItem('riot_api_key', key);
  const proxy = (el.proxyUrlInput?.value || '').trim();
  RIOT.proxy = proxy;
  if (proxy) localStorage.setItem('riot_proxy_url', proxy); else localStorage.removeItem('riot_proxy_url');
  closeSettings();
  // 저장 직후 재호출이 필요한 로테이션 등 즉시 반영
  fetchChampionRotations().catch(()=>{});
});

// Summoner/League/Match API helpers
async function fetchSummonerByName(name, platformHost = 'kr') {
  const base = RIOT.proxy || `https://${platformHost}.api.riotgames.com`;
  return riotFetchJsonFromBase(`/lol/summoner/v4/summoners/by-name/${encodeURIComponent(name)}`, base);
}
async function fetchSummonerByPuuid(puuid, platformHost = 'kr') {
  return riotFetchJsonFromBase(`/lol/summoner/v4/summoners/by-puuid/${encodeURIComponent(puuid)}`, RIOT.proxy || `https://${platformHost}.api.riotgames.com`);
}
async function fetchAccountByRiotId(gameName, tagLine, regionalHost = 'asia') {
  return riotFetchRegionalJson(`/riot/account/v1/accounts/by-riot-id/${encodeURIComponent(gameName)}/${encodeURIComponent(tagLine)}`, regionalHost);
}
async function fetchLeagueBySummonerId(encryptedSummonerId, platformHost = 'kr') {
  const base = RIOT.proxy || `https://${platformHost}.api.riotgames.com`;
  return riotFetchJsonFromBase(`/lol/league/v4/entries/by-summoner/${encodeURIComponent(encryptedSummonerId)}`, base);
}
async function fetchMatchIdsByPuuid(puuid, count = 5, regionalHost = 'asia') {
  const path = `/lol/match/v5/matches/by-puuid/${encodeURIComponent(puuid)}/ids?start=0&count=${count}`;
  const ids = await riotFetchRegionalJson(path, regionalHost);
  try { console.log('[FetchMatchIDs]', { regionalHost, path, ids }); } catch (_) {}
  return ids;
}
async function fetchMatchById(matchId, regionalHost = 'asia') {
  const path = `/lol/match/v5/matches/${encodeURIComponent(matchId)}`;
  const match = await riotFetchRegionalJson(path, regionalHost);
  try { console.log('[FetchMatch]', { regionalHost, matchId, path, match }); } catch (_) {}
  return match;
}

function formatDuration(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}
function koreanQueueName(queueId) {
  if (queueId === 420) return '솔로 랭크';
  if (queueId === 440) return '자유 랭크';
  if (queueId === 450) return '칼바람';
  return '일반';
}
function timeAgoFromEpoch(epochMs) {
  const diffSec = Math.max(1, Math.floor((Date.now() - epochMs) / 1000));
  const h = Math.floor(diffSec / 3600);
  if (h < 1) return '방금 전';
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  return d === 1 ? '어제' : `${d}일 전`;
}

function buildProfileFromRiot(summoner, leagueEntries, matches, puuid) {
  const solo = Array.isArray(leagueEntries) ? leagueEntries.find(e => e.queueType === 'RANKED_SOLO_5x5') : null;
  const tier = solo ? `${solo.tier?.[0]}${solo.tier?.slice(1).toLowerCase()}` : 'Unranked';
  const lp = solo ? solo.leaguePoints : 0;
  const wins = solo ? solo.wins : 0;
  const losses = solo ? solo.losses : 0;
  /** @type {Profile} */
  const profile = {
    name: summoner.name,
    level: summoner.summonerLevel,
    region: 'KR',
    puuid,
    tier,
    lp,
    wins,
    losses,
    matches: matches.map((m) => {
      const info = m.info;
      const meta = m.metadata || {};
      const me = info.participants.find(p => p.puuid === puuid) || info.participants[0];
      const cs = (me.totalMinionsKilled || 0) + (me.neutralMinionsKilled || 0);
      const items = [me.item0, me.item1, me.item2, me.item3, me.item4, me.item5, me.item6];
      return {
        matchId: meta.matchId || info.gameId || undefined,
        champion: me.championName || 'Champion',
        kda: { kills: me.kills, deaths: me.deaths, assists: me.assists },
        cs,
        result: me.win ? 'Win' : 'Loss',
        queue: koreanQueueName(info.queueId),
        duration: formatDuration(info.gameDuration || 0),
        date: timeAgoFromEpoch(info.gameStartTimestamp || Date.now()),
        items
      };
    })
  };
  return profile;
}

function guessRole(name) {
  // 매우 간단한 역할 추정 (데모용)
  const marksmen = ['애쉬','이즈리얼','진','징크스','베인','자야','제리','카이사','루시안','미스 포츈','시비르','트리스타나','코그모'];
  const jungle = ['리 신','신 짜오','녹턴','렝가','카직스','비에고','엘리스','리븐','그레이브즈','우디르','마오카이','람머스','자르반 4세'];
  const mid = ['아리','오리아나','조이','르블랑','제드','벡스','빅토르','라이즈','신드라','아지르'];
  const support = ['룰루','유미','레오나','노틸러스','브라움','잔나','라칸','소라카','세나','세라핀'];
  const top = ['가렌','다리우스','나서스','트린다미어','말파이트','오른','아트록스','그웬','리븐','잭스','요릭'];
  if (marksmen.includes(name)) return '원딜';
  if (jungle.includes(name)) return '정글';
  if (mid.includes(name)) return '미드';
  if (support.includes(name)) return '서포터';
  if (top.includes(name)) return '탑';
  return '다양함';
}

function renderChampionGrid(list) {
  el.championGrid.innerHTML = '';
  list.forEach((c) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'champion-card';
    card.setAttribute('aria-label', `${c.name} 정보 보기`);
    card.innerHTML = `<div class="name">${c.name}</div><div class="role">${c.role}</div>`;
    card.addEventListener('click', () => openChampionModal(c));
    const id = championNameToId.get(c.name);
    if (id && freeChampionIds.has(id)) {
      card.classList.add('rotation');
      card.title = '무료 로테이션';
    }
    el.championGrid.appendChild(card);
  });
}

function openChampionModal(champion) {
  el.championModalTitle.textContent = champion.name;
  el.championModalBody.innerHTML = `
    <div style="display:grid; gap:8px;">
      <div>역할: <b>${champion.role}</b></div>
      <div>설명: ${champion.name}은(는) 데모 데이터에서 기본 정보를 제공합니다. Riot Data Dragon 연동 시 스킬, 스탯, 스킨 정보 등을 표시할 수 있습니다.</div>
      <div>
        연동 팁: 
        <ul>
          <li>챔피언 메타: Data Dragon champion.json</li>
          <li>스플래시/로딩 이미지: Data Dragon 이미지 CDN</li>
        </ul>
      </div>
    </div>
  `;
  el.championModal.hidden = false;
}

function closeChampionModal() {
  el.championModal.hidden = true;
}

// Menu toggling
function showHome() {
  document.querySelector('main.grid').style.display = '';
  el.championsSection.hidden = true;
  el.menuHome.classList.add('active');
  el.menuChampions.classList.remove('active');
}
function showChampions() {
  document.querySelector('main.grid').style.display = 'none';
  el.championsSection.hidden = false;
  el.menuHome.classList.remove('active');
  el.menuChampions.classList.add('active');
}

el.menuHome?.addEventListener('click', (e) => { e.preventDefault(); showHome(); });
el.menuChampions?.addEventListener('click', (e) => { e.preventDefault(); showChampions(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeChampionModal(); });
el.championModalClose?.addEventListener('click', closeChampionModal);
el.championModal?.addEventListener('click', (e) => {
  if ((e.target instanceof HTMLElement) && e.target.dataset.close === 'modal') closeChampionModal();
});
el.matchModalClose?.addEventListener('click', () => { if (el.matchModal) el.matchModal.hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && el.matchModal && !el.matchModal.hidden) el.matchModal.hidden = true; });
el.matchModal?.addEventListener('click', (e) => { if ((e.target instanceof HTMLElement) && e.target.dataset.close === 'match') el.matchModal.hidden = true; });

// Search in champions
el.championSearch?.addEventListener('input', () => {
  renderChampionGrid(currentChampionListForRender());
});

let showOnlyRotation = false;
el.freeRotationToggle?.addEventListener('click', () => {
  showOnlyRotation = !showOnlyRotation;
  el.freeRotationToggle.classList.toggle('active', showOnlyRotation);
  renderChampionGrid(currentChampionListForRender());
});

function currentChampionListForRender() {
  const q = el.championSearch?.value.trim();
  let list = q ? champions.filter(c => c.name.includes(q)) : champions;
  if (showOnlyRotation) {
    list = list.filter(c => freeChampionIds.has(championNameToId.get(c.name)));
  }
  return list;
}

// Initial render for champions grid after metadata and rotation load
(async function initChampions() {
  await loadChampionMetadata();
  await fetchChampionRotations();
  renderChampionGrid(currentChampionListForRender());
})();

// ----------------------
// Input flavor detection
// ----------------------
function detectInputFlavor(input) {
  const s = (input || '').trim();
  if (!s) return 'name';
  if (s.includes('#')) return 'riotId';
  // PUUID는 길고 특수문자 없는 토큰 형태 (대략 60자 이상)
  if (/^[A-Za-z0-9\-_]{60,}$/.test(s)) return 'puuid';
  return 'name';
}
function isLikelyPuuid(s) {
  return typeof s === 'string' && /^[A-Za-z0-9\-_]{60,}$/.test(s) && !s.includes('#');
}

function splitRiotId(input) {
  const idx = input.indexOf('#');
  const gameName = input.slice(0, idx).trim();
  const tagLine = input.slice(idx + 1).trim();
  return [gameName, tagLine];
}

// Route selection by tag
function getRoutingFromInput(input) {
  const flavor = detectInputFlavor(input);
  let platformHost = 'kr';
  let regionalHost = 'asia';
  let gameName = null;
  let tagLine = null;
  if (flavor === 'riotId') {
    [gameName, tagLine] = splitRiotId(input);
    // 태그에 따라 플랫폼/리전 라우팅 결정 (간단 매핑)
    const tagUpper = (tagLine || '').toUpperCase();
    if (tagUpper.startsWith('NA')) { platformHost = 'na1'; regionalHost = 'americas'; }
    else if (tagUpper.startsWith('EUW')) { platformHost = 'euw1'; regionalHost = 'europe'; }
    else if (tagUpper.startsWith('EUNE')) { platformHost = 'eun1'; regionalHost = 'europe'; }
    else if (tagUpper.startsWith('BR')) { platformHost = 'br1'; regionalHost = 'americas'; }
    else if (tagUpper.startsWith('LAN')) { platformHost = 'la1'; regionalHost = 'americas'; }
    else if (tagUpper.startsWith('LAS')) { platformHost = 'la2'; regionalHost = 'americas'; }
    else if (tagUpper.startsWith('OCE')) { platformHost = 'oc1'; regionalHost = 'sea'; }
    else if (tagUpper.startsWith('TR')) { platformHost = 'tr1'; regionalHost = 'europe'; }
    else if (tagUpper.startsWith('RU')) { platformHost = 'ru'; regionalHost = 'europe'; }
    else if (tagUpper.startsWith('JP')) { platformHost = 'jp1'; regionalHost = 'asia'; }
    else if (tagUpper.startsWith('KR')) { platformHost = 'kr'; regionalHost = 'asia'; }
    else if (tagUpper.startsWith('PH')) { platformHost = 'ph2'; regionalHost = 'sea'; }
    else if (tagUpper.startsWith('SG')) { platformHost = 'sg2'; regionalHost = 'sea'; }
    else if (tagUpper.startsWith('TH')) { platformHost = 'th2'; regionalHost = 'sea'; }
    else if (tagUpper.startsWith('TW')) { platformHost = 'tw2'; regionalHost = 'sea'; }
    else if (tagUpper.startsWith('VN')) { platformHost = 'vn2'; regionalHost = 'sea'; }
    else {
      // 태그로 지역을 알 수 없으면 플랫폼을 미정(null)으로 두고 추후 탐색
      platformHost = null;
    }
  }
  return { platformHost, regionalHost, gameName, tagLine, flavor };
}

const PLATFORM_CANDIDATES = ['kr','na1','euw1','eun1','jp1','la1','la2','br1','oc1','tr1','ru','ph2','sg2','th2','tw2','vn2'];
function platformToRegional(platformHost) {
  if (!platformHost) return 'asia';
  if (['na1','la1','la2','br1','oc1'].includes(platformHost)) return platformHost === 'oc1' ? 'sea' : 'americas';
  if (['euw1','eun1','tr1','ru'].includes(platformHost)) return 'europe';
  if (['jp1','kr'].includes(platformHost)) return 'asia';
  if (['ph2','sg2','th2','tw2','vn2'].includes(platformHost)) return 'sea';
  return 'asia';
}

function matchPrefixToPlatform(prefix) {
  const p = prefix.toUpperCase();
  const map = {
    'KR': 'kr', 'NA1': 'na1', 'EUW1': 'euw1', 'EUN1': 'eun1', 'JP1': 'jp1',
    'LA1': 'la1', 'LA2': 'la2', 'BR1': 'br1', 'OC1': 'oc1', 'TR1': 'tr1', 'RU': 'ru',
    'PH2': 'ph2', 'SG2': 'sg2', 'TH2': 'th2', 'TW2': 'tw2', 'VN2': 'vn2'
  };
  return map[p] || null;
}

async function detectPlatformByMatches(puuid) {
  const clusters = ['asia','americas','europe','sea'];
  for (const regionalHost of clusters) {
    try {
      const ids = await fetchMatchIdsByPuuid(puuid, 1, regionalHost);
      if (Array.isArray(ids) && ids.length > 0) {
        const prefix = String(ids[0]).split('_')[0];
        const platform = matchPrefixToPlatform(prefix);
        if (platform) return { platformHost: platform, regionalHost };
      }
    } catch (_) {}
  }
  return null;
}

async function tryResolveSummonerByPuuidAcrossPlatforms(puuid, preferredPlatform) {
  // 우선 매치 ID로 플랫폼 추정 시도 (요청 수 최소화)
  try {
    const guess = await detectPlatformByMatches(puuid);
    if (guess && guess.platformHost) {
      const s = await fetchSummonerByPuuid(puuid, guess.platformHost);
      if (s && s.id) return { summoner: s, platformHost: guess.platformHost };
    }
  } catch (_) {}
  // 실패 시 후보군 순회
  const order = preferredPlatform ? [preferredPlatform, ...PLATFORM_CANDIDATES.filter(p => p !== preferredPlatform)] : PLATFORM_CANDIDATES;
  for (const platformHost of order) {
    try {
      const s = await fetchSummonerByPuuid(puuid, platformHost);
      if (s && s.id) return { summoner: s, platformHost };
    } catch (_) {
      // try next platform
    }
  }
  throw new Error('Summoner not found on any platform');
}

async function tryResolveSummonerByNameAcrossPlatforms(name) {
  for (const platformHost of PLATFORM_CANDIDATES) {
    try {
      const s = await fetchSummonerByName(name, platformHost);
      if (s && s.id) return { summoner: s, platformHost };
    } catch (_) {}
  }
  throw new Error('Summoner not found by name');
}

