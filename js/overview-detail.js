(function (global) {
    'use strict';
    var CocTool = global.CocTool = global.CocTool || {};
    CocTool.features = CocTool.features || {};

    var state = CocTool.state;
    var el = CocTool.overviewList.el;
    var currentDetailTag = null;
    var currentTab = 'home';
    var showTimeMode = false;
    var currentProgress = null;
    // 百分比统一口径（calc.formatPercent）：非 100% 固定 2 位小数、100% 不带小数
    var fmtPct = function (v) { return CocTool.calc.formatPercent(v); };

    function initDetail() {
        if (el.detailPage) return; // 幂等：元素只在首次绑定时赋值（首页直达图鉴也会经 openDetail，重复调用防重复绑监听）
        el.detailPage = document.getElementById('overview-detail-page');
        el.detailBack = document.getElementById('ov-detail-back');
        el.detailTitle = document.getElementById('ov-detail-title');
        el.detailScroll = document.getElementById('ov-detail-scroll');
        el.detailHome = document.getElementById('ov-detail-home');
        el.detailNight = document.getElementById('ov-detail-night');
        el.tabHome = document.getElementById('ov-tab-home');
        el.tabNight = document.getElementById('ov-tab-night');
        el.tabSkins = document.getElementById('ov-tab-skins');
        el.tabIndicator = document.getElementById('ov-tab-indicator');
        el.detailSkins = document.getElementById('ov-detail-skins');

        if (el.detailBack) el.detailBack.addEventListener('click', goBack);
        if (el.tabHome) el.tabHome.addEventListener('click', function () { switchTab('home'); });
        if (el.tabNight) el.tabNight.addEventListener('click', function () { switchTab('night'); });
        if (el.tabSkins) el.tabSkins.addEventListener('click', function () { switchTab('skins'); });
        // 分享图键不在这里绑定：它是渲染进 `.ov-top-row` 的（`shareBtnHtml()`，onclick 硬引用），
        // 两个世界各一份、每次重渲染都会被重建 —— 挂监听会随 innerHTML 一起丢掉，必须走 onclick

        if (el.detailScroll) {
            // 等级/时间切换（事件委托：renderHomeDetail/renderNightDetail 重建 innerHTML 后事件不丢失）
            el.detailScroll.addEventListener('click', function (e) {
                var seg = e.target.closest ? e.target.closest('.ov-toggle-b .ov-seg') : null;
                if (!seg) return;
                e.stopPropagation();
                var parent = seg.parentNode;
                parent.querySelectorAll('.ov-seg').forEach(function (b) { b.classList.remove('active'); });
                seg.classList.add('active');
                showTimeMode = seg.textContent === '时间';
                refreshBars();
            });
            // 进度条点击 → 进度明细弹窗
            el.detailScroll.addEventListener('click', function (e) {
                var row = e.target.closest ? e.target.closest('.ov-bar-row[data-pg]') : null;
                if (row) {
                    e.stopPropagation();
                    openProgressModal(row.getAttribute('data-pg'));
                }
            });
            // 网格图标点击 → 图鉴详情页
            el.detailScroll.addEventListener('click', function (e) {
                var wrap = e.target.closest ? e.target.closest('.ov-icon-wrap') : null;
                if (!wrap || !wrap.getAttribute('data-id')) return;
                var id = wrap.getAttribute('data-id');
                var level = Number(wrap.getAttribute('data-level')) || 1;
                e.stopPropagation();
                if (CocTool.features.pokedex) {
                    // 传当前详情页账号 tag：图鉴按详情页账号判服（currentAccount 可能仍是其他账号）
                    // 精工形态：模块等级数组（图鉴各 abilities tab 分别定位到模块等级）
                    CocTool.features.pokedex.open(id, level, currentDetailTag, craftModuleLevels(id));
                }
            });
            // 左右滑切主/夜世界已撤销（用户 2026-10-25）：左右滑下放到皮肤页切子 tab（js/skins.js），
            // 装备行横滑与切 tab 的冲突随之消失（原 swipeFromEq 手势守卫一并移除）
        }
    }

    // 精工形态的模块等级数组（与图鉴 abilities 顺序对应）：从精制台 1000097 的 types 提取
    // 形态 id 两服基址不一致（国服 152 / 国际服 103）→ 比对照样过 canonicalId 归一
    function craftModuleLevels(craftId) {
        if (!currentDetailTag || !state.accounts[currentDetailTag]) return null;
        var b = state.accounts[currentDetailTag].buildings || [];
        var want = CocTool.names.canonicalId(String(craftId));
        for (var i = 0; i < b.length; i++) {
            if (b[i] && b[i].data === 1000097 && b[i].types) {
                for (var t = 0; t < b[i].types.length; t++) {
                    var type = b[i].types[t];
                    if (type && CocTool.names.canonicalId(String(type.data)) === want) {
                        return (type.modules || []).map(function (m) { return m.lvl || 0; });
                    }
                }
            }
        }
        return null;
    }

    function goBack() {
        if (el.detailPage) el.detailPage.style.display = 'none';
        currentDetailTag = null;
    }

    function openDetail(tag) {
        var data = state.accounts[tag];
        if (!data) return;
        currentDetailTag = tag;
        showTimeMode = false;
        var accName = (state.accountNotes && state.accountNotes[tag]) || data.tag || tag;
        if (el.detailTitle) el.detailTitle.textContent = accName;
        if (el.detailPage) el.detailPage.style.display = 'flex';
        currentTab = 'home';
        skinsRendered = false;
        updateTabUI();
        renderHomeDetail(data, accName);
        renderNightDetail(data, accName);
        if (el.detailScroll) el.detailScroll.scrollTop = 0;
    }

    // 皮肤 tab 懒渲染标记：362 张远程图标，只在首次切入时渲染（openDetail 置脏）
    var skinsRendered = false;
    function renderSkinsOnce() {
        if (skinsRendered || !el.detailSkins || !currentDetailTag) return;
        var data = state.accounts[currentDetailTag];
        if (!data || !CocTool.skins) return;
        CocTool.skins.render(el.detailSkins, data);
        skinsRendered = true;
    }

    function switchTab(tab) {
        if (tab === currentTab) return;
        currentTab = tab;
        updateTabUI();
    }

    function updateTabUI() {
        var tabs = { home: el.tabHome, night: el.tabNight, skins: el.tabSkins };
        var panels = { home: el.detailHome, night: el.detailNight, skins: el.detailSkins };
        var activeTab = null;
        for (var key in tabs) {
            if (!tabs[key]) continue;
            tabs[key].classList.toggle('active', currentTab === key);
            if (currentTab === key) activeTab = tabs[key];
        }
        for (var pk in panels) {
            if (panels[pk]) panels[pk].style.display = currentTab === pk ? '' : 'none';
        }
        if (el.tabIndicator && activeTab) {
            el.tabIndicator.style.width = activeTab.offsetWidth + 'px';
            el.tabIndicator.style.transform = 'translateX(' + activeTab.offsetLeft + 'px)';
        }
        if (currentTab === 'skins') renderSkinsOnce();
    }

    // 进度明细弹窗见 overview-progress-modal.js（2026-11-26 抽出）
    function openProgressModal(pgKey) {
        if (!currentDetailTag) return;
        var data = state.accounts[currentDetailTag];
        if (!data) return;
        CocTool.overviewProgressModal.open(pgKey, {
            tag: currentDetailTag,
            data: data,
            progress: currentProgress,
            mode: progressMode,
            showTime: showTimeMode,
            thLv: CocTool.overviewList.findThLevel(data)
        });
    }

    // 防御行序/行构建器见 overview-detail-render.js（2026-11-26 抽出）
    // 建筑类分组区（防御/其他）：子标签 + 图标网格，图标带数量角标

    // 主世界/夜世界渲染见 overview-detail-home.js / overview-detail-night.js（2026-11-26 抽出）
    // ===== 当前大本进度模式 =====
    // progressMode: 'full' 满防（默认，分母=全量满级）| 'th' 当前大本（分母=当前大本可达最高级）
    var progressMode = 'full';

    function getProgressMode(tag) {
        try {
            var m = JSON.parse(localStorage.getItem('clash_progress_mode') || '{}');
            return m[tag] === 'th' ? 'th' : 'full';
        } catch (e) { return 'full'; }
    }
    function saveProgressMode(tag, mode) {
        try {
            var m = JSON.parse(localStorage.getItem('clash_progress_mode') || '{}');
            m[tag] = mode === 'th' ? 'th' : 'full';
            localStorage.setItem('clash_progress_mode', JSON.stringify(m));
        } catch (e) {}
    }

    // ===== 升级时间折扣（读写/组件在 duration-search.js；这里只经 getCurrentDiscount 消费）=====


    function refreshBars() {
        var cols = document.querySelectorAll('.ov-bar-col');
        if (!cols.length || !currentProgress) return;
        var showTime = showTimeMode;
        var homeKeys = ['heroes','equip','pets','lab','defense','other'];
        var nightKeys = ['bHero','bTroop','bDefense','bOther'];
        for (var ci = 0; ci < cols.length; ci++) {
            var rows = cols[ci].querySelectorAll('.ov-bar-row');
            var isNight = cols[ci].closest('#ov-detail-night') !== null;
            var keys = isNight ? nightKeys : homeKeys;
            for (var ri = 0; ri < rows.length && ri < keys.length; ri++) {
                var p = currentProgress[keys[ri]];
                if (!p) continue;
                var pct = (keys[ri] === 'equip' || !showTime || p.time === null) ? p.level : p.time;
                var fill = rows[ri].querySelector('.ov-bar-fill');
                var pctEl = rows[ri].querySelector('.ov-bar-pct');
                if (fill) {
                    fill.style.width = pct + '%';
                    // 满防模式进度 100%：进度条金色（等级/时间切换同步）
                    fill.classList.toggle('ov-bar-full', pct >= 100 && progressMode === 'full');
                }
                if (pctEl) pctEl.textContent = fmtPct(pct);
            }
        }
    }

    function renderHomeDetail(data, accName) {
        if (!el.detailHome) return;
        progressMode = getProgressMode(currentDetailTag);
        showTimeMode = false;   // 重建后按钮复位为「等级」active，状态同步
        var r = CocTool.overviewDetailHome.render({
            container: el.detailHome,
            data: data,
            accName: accName,
            tag: currentDetailTag,
            mode: progressMode,
            showTime: showTimeMode
        });
        currentProgress = r ? r.progress : null;
    }

    function renderNightDetail(data, accName) {
        if (!el.detailNight) return;
        var r = CocTool.overviewDetailNight.render({
            container: el.detailNight,
            data: data,
            accName: accName,
            tag: currentDetailTag,
            mode: progressMode,
            showTime: showTimeMode
        });
        if (r && currentProgress) Object.assign(currentProgress, r.progress);
        else if (r) currentProgress = r.progress;
    }


    var epicTipOverlay = null;

    function showEpicTip() {
        if (epicTipOverlay) return;
        epicTipOverlay = document.createElement('div');
        epicTipOverlay.className = 'modal-overlay';
        epicTipOverlay.innerHTML =
            '<div class="modal-card w-sm ov-tip-card">' +
                '<p class="ov-tip-text">由于史诗装备在 JSON 中无论你是否拥有都会被记录为 1 级，因此等级=1 的史诗装备视为未拥有。为确保正确判断装备拥有情况，请确保你的史诗级装备等级 ≥ 2。</p>' +
                '<button class="ov-modal-btn" onclick="CocTool.features.overview.closeEpicTip()">我已知晓</button>' +
            '</div>';
        document.body.appendChild(epicTipOverlay);
    }

    function closeEpicTip() {
        if (epicTipOverlay) {
            epicTipOverlay.remove();
            epicTipOverlay = null;
        }
    }

    // 切换满防/当前大本模式：每账号记忆；切换后重渲染主+夜两个视图
    function toggleProgressMode() {
        var tag = currentDetailTag;
        var data = tag ? state.accounts[tag] : null;
        if (!data) return;
        var next = progressMode === 'th' ? 'full' : 'th';
        saveProgressMode(tag, next);
        progressMode = next;
        var accName = (state.accountNotes && state.accountNotes[tag]) || data.tag || tag;
        renderHomeDetail(data, accName);
        renderNightDetail(data, accName);
        try { CocTool.ui.showToast(next === 'th' ? '已切换：当前大本进度' : '已切换：满防进度'); } catch (e) {}
    }

    // 折扣变更后重渲染两个世界的详情页（setDiscount 在 duration-search.js 里，经此回调刷详情页）
    function renderAfterDiscount(tag) {
        var data = tag ? state.accounts[tag] : null;
        if (!data) return;
        var accName = (state.accountNotes && state.accountNotes[tag]) || data.tag || tag;
        renderHomeDetail(data, accName);
        renderNightDetail(data, accName);
    }

    CocTool.overviewDetail = Object.freeze({ initDetail: initDetail, openDetail: openDetail, goBack: goBack, showEpicTip: showEpicTip, closeEpicTip: closeEpicTip, toggleProgressMode: toggleProgressMode });
    CocTool.features.overview = Object.freeze({
        init: function () { CocTool.overviewList.init(); },
        goBack: goBack,
        showEpicTip: showEpicTip,
        closeEpicTip: closeEpicTip,
        toggleProgressMode: toggleProgressMode,
        // 折扣组件已迁 duration-search.js（含矿石形态）；这里保留转发——已渲染 DOM 里的旧 onclick
        // 仍指向 features.overview.*，重渲染后才换新引用，删掉转发会让存量菜单点击报 undefined
        toggleDiscountMenu: function (e) { CocTool.durationSearch.toggleDiscountMenu(e); },
        setDiscount: function (e, pct) { CocTool.durationSearch.setDiscount(e, pct); },
        customDiscount: function (e) { CocTool.durationSearch.customDiscount(e); },
        setCustomDiscount: function (e) { CocTool.durationSearch.setCustomDiscount(e); },
        renderAfterDiscount: renderAfterDiscount,
        rebuildCard: CocTool.overviewList.rebuildCard,
        refreshCard: CocTool.overviewList.refreshCard
    });
})(window);
