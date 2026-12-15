/**
 * overview-detail-night.js — 账号详情页夜世界渲染（2026-11-26 从 overview-detail.js 抽出）
 *
 * 输入 ctx：{ container, data, accName, tag, mode, showTime }
 * 输出：{ progress }；只写 ctx.container，不读写页面全局状态。
 * 依赖：overview-detail-tables.js / overview-detail-calc.js / overview-detail-render.js、duration-search.js。
 */
(function (global) {
    'use strict';
    var CocTool = global.CocTool = global.CocTool || {};
    var T = CocTool.overviewDetailTables;
    var calc = CocTool.overviewDetailCalc;
    var R = CocTool.overviewDetailRender;

    var BB_HEROES = T.BB_HEROES;
    var BB_TROOPS = T.BB_TROOPS;
    var BAR_GROUPS = T.BAR_GROUPS;
    var BB_DEFENSES = T.BB_DEFENSES;
    var BB_DEFENSE_MERGED_ROWS = T.BB_DEFENSE_MERGED_ROWS;
    var BB_TRAPS = T.BB_TRAPS;
    var BB_RESOURCES = T.BB_RESOURCES;
    var BB_ARMY = T.BB_ARMY;
    var BB_OTHER = T.BB_OTHER;
    var BB_WALL_IDS = T.BB_WALL_IDS;
    var BB_BUILDING_CAPS = T.BB_BUILDING_CAPS;

    function fmtPct(v) { return CocTool.calc.formatPercent(v); }
    function getBBItems() { return { heroes: BB_HEROES, troops: BB_TROOPS }; }

    function render(ctx) {
        if (!ctx || !ctx.container || !ctx.data) return null;
        var data = ctx.data;
        var mode = ctx.mode === 'th' ? 'th' : 'full';
        var showTime = !!ctx.showTime;
        var bhLvl = 0;
        if (data.buildings2) {
            for (var i = 0; i < data.buildings2.length; i++) {
                if (data.buildings2[i].data === 1000034) { bhLvl = data.buildings2[i].lvl || 0; break; }
            }
        }
        var m = data._server === 'cn' ? global.PROGRESS_META_CN : global.PROGRESS_META_INTL;
        var uMap = calc.buildUserLevelMap(data);
        var lvlList = calc.buildUserLevelListMap(data);
        CocTool.durationSearch.setCurrentDiscount(ctx.tag);
        R.setContext(mode, bhLvl);
        function mlv(meta, id) { return calc.mlv(meta, id, mode, bhLvl); }
        var progress = {
            bHero: calc.calcSingleProgress(uMap, m && m.heroes2, mode, bhLvl),
            bTroop: calc.calcSingleProgress(uMap, m && m.units2, mode, bhLvl),
            bDefense: calc.calcCategoryProgress(BAR_GROUPS.bDefense, lvlList, m, data._server, bhLvl, mode),
            bOther: calc.calcCategoryProgress(BAR_GROUPS.bOther, lvlList, m, data._server, bhLvl, mode)
        };
        var pBHero = progress.bHero;
        var pBTroop = progress.bTroop;
        var pBDefense = progress.bDefense;
        var pBOther = progress.bOther;
        // 夜世界工人数（夜大本+夜工人小屋+OTTO 前哨，与首页总览分母同源）：夜英雄/防御/其他剩余时间 ÷ 工人数
        var nightWorkers = 0;
        try { nightWorkers = (CocTool.calc.getCategoryDenominators(data).buildings2) || 0; } catch (e) {}
        var bhIcon = bhLvl ? 'img/icons/buildings2/1000034_' + bhLvl + '.webp' : 'img/icons/20260627.webp';
        var modeBtn = '<button class="ov-mode-btn' + (mode === 'th' ? ' th' : '') + '" onclick="CocTool.features.overview.toggleProgressMode()" title="' + (mode === 'th' ? '当前大本进度（点击切换满防）' : '满防进度（点击切换当前大本）') + '"><i class="fa fa-refresh"></i></button>';
        var discHtml = CocTool.durationSearch.discountBtnHtml();
        var html =
            '<div class="ov-top-row">' +
                R.shareBtnHtml() +
                '<div class="ov-toggle-b">' +
                    '<button class="ov-seg' + (showTime ? '' : ' active') + '">等级</button>' +
                    '<button class="ov-seg' + (showTime ? ' active' : '') + '">时间</button>' +
                '</div>' +
                discHtml +
            '</div>' +
            '<div class="ov-body">' +
                '<div class="ov-icon-col">' +
                    '<div class="ov-icon-name">' + R.escapeHtml(ctx.accName) + '</div>' +
                    '<img src="' + bhIcon + '" class="ov-th-icon" onerror="this.style.display=\'none\'">' +
                    modeBtn +
                '</div>' +
                '<div class="ov-right-col">' +
                    '<div class="ov-bar-col">' +
                        R.progressBarHtml('英雄', 'img/icons/hero_icon.webp', pBHero, showTime, 'bHero') +
                        R.progressBarHtml('兵种', 'img/icons/lab_icon.webp', pBTroop, showTime, 'bTroop') +
                        R.progressBarHtml('防御', 'img/icons/Village_Guard.webp', pBDefense, showTime, 'bDefense') +
                        R.progressBarHtml('其他', 'img/icons/other_bulid.webp', pBOther, showTime, 'bOther') +
                    '</div>' +
                '</div>' +
            '</div>';
        ctx.container.innerHTML = html;

        var sectionsDiv = document.createElement('div');
        sectionsDiv.className = 'ov-sections';

        var bb = getBBItems();
        var heroSection = document.createElement('div');
        heroSection.className = 'ov-cat';
        heroSection.setAttribute('data-ov-sec', 'heroes');   // 分享图（overview-share.js）按此搬运整块，别改名
        heroSection.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/hero_icon.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<span class="ov-cat-title">英雄</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + fmtPct(pBHero.level) + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (pBHero.time !== null ? fmtPct(pBHero.time) : '-') + '</span>' +
                R.remainEl(pBHero, nightWorkers) +
            '</div>';
        var heroBody = document.createElement('div');
        heroBody.className = 'ov-cat-body ov-icon-row';
        for (var hi = 0; hi < bb.heroes.length; hi++) {
            heroBody.appendChild(R.imgEl(R.iconPath(bb.heroes[hi], 'heroes2'), 'ov-grid-icon', uMap[bb.heroes[hi]] || 0, mlv(m.heroes2, bb.heroes[hi]), 1, bb.heroes[hi]));
        }
        heroSection.appendChild(heroBody);
        sectionsDiv.appendChild(heroSection);

        var troopSection = document.createElement('div');
        troopSection.className = 'ov-cat';
        troopSection.setAttribute('data-ov-sec', 'troops');
        troopSection.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/lab_icon.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<span class="ov-cat-title">兵种</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + fmtPct(pBTroop.level) + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (pBTroop.time !== null ? fmtPct(pBTroop.time) : '-') + '</span>' +
                R.remainEl(pBTroop) +
            '</div>';
        var troopBody = document.createElement('div');
        troopBody.className = 'ov-cat-body ov-icon-row';
        for (var ti = 0; ti < bb.troops.length; ti++) {
            troopBody.appendChild(R.imgEl(R.iconPath(bb.troops[ti], 'units2'), 'ov-grid-icon', uMap[bb.troops[ti]] || 0, mlv(m.units2, bb.troops[ti]), 1, bb.troops[ti]));
        }
        troopSection.appendChild(troopBody);
        sectionsDiv.appendChild(troopSection);

        // 夜世界防御区：防御建筑（行模式 + max=1 网格）+ 陷阱（×数量折叠网格）
        var countMap = calc.buildUserCountMap(data);
        var defSection = document.createElement('div');
        defSection.className = 'ov-cat';
        defSection.setAttribute('data-ov-sec', 'defense');
        defSection.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/Village_Guard.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<span class="ov-cat-title">防御</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + fmtPct(pBDefense.level) + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (pBDefense.time !== null ? fmtPct(pBDefense.time) : '-') + '</span>' +
                R.remainEl(pBDefense, nightWorkers) +
            '</div>';
        var defBody = document.createElement('div');
        defBody.className = 'ov-cat-body';
        var defLabel = document.createElement('div');
        defLabel.className = 'ov-sub-label';
        defLabel.textContent = '防御建筑';
        defBody.appendChild(defLabel);
        var bbMax1Grid = document.createElement('div');
        bbMax1Grid.className = 'ov-icon-grid';
        var bbMergedIds = {};
        for (var bm = 0; bm < BB_DEFENSE_MERGED_ROWS.length; bm++) {
            for (var bmi = 0; bmi < BB_DEFENSE_MERGED_ROWS[bm].length; bmi++) bbMergedIds[BB_DEFENSE_MERGED_ROWS[bm][bmi]] = true;
        }
        for (var d = 0; d < BB_DEFENSES.length; d++) {
            var did = BB_DEFENSES[d];
            if (bbMergedIds[did]) continue;   // 组合建筑由合并行渲染
            var dcap = BB_BUILDING_CAPS[did] || 1;
            if (dcap > 1) {
                R.appendDefenseRow(defBody, did, m.buildings2, uMap, lvlList, countMap, 'buildings2', BB_BUILDING_CAPS);
            } else {
                // max=1（多管迫击炮/守卫哨岗/巨型特斯拉等）：网格 + 带等级图标，放防御建筑最后
                var dlv = uMap[did] || 0;
                bbMax1Grid.appendChild(R.imgEl('img/icons/buildings2/' + did + '_' + (dlv || 1) + '.webp', 'ov-grid-icon', dlv, m.buildings2.levels[did], 1, did, countMap[did] || 0, false, R.iconPath(did, 'buildings2')));
            }
        }
        // 合并组合行（按用户顺序）
        for (var bmr = 0; bmr < BB_DEFENSE_MERGED_ROWS.length; bmr++) {
            R.appendMergedRow(defBody, BB_DEFENSE_MERGED_ROWS[bmr], m.buildings2, uMap, lvlList, 'buildings2', BB_BUILDING_CAPS, countMap);
        }
        if (bbMax1Grid.childNodes.length) defBody.appendChild(bbMax1Grid);
        // 陷阱（按等级折叠，同城墙模式：每个等级一个图标 + ×该等级数量）
        R.appendTrapGroup(defBody, '陷阱', BB_TRAPS, m.traps2, lvlList, 'buildings2');
        defSection.appendChild(defBody);
        sectionsDiv.appendChild(defSection);
        // 夜世界其他区：资源/军队/其他（行模式）+ 墙（等级分组 ×数量）
        var otherSection = document.createElement('div');
        otherSection.className = 'ov-cat';
        otherSection.setAttribute('data-ov-sec', 'other');
        otherSection.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/other_bulid.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<span class="ov-cat-title">其他</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + fmtPct(pBOther.level) + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (pBOther.time !== null ? fmtPct(pBOther.time) : '-') + '</span>' +
                R.remainEl(pBOther, nightWorkers) +
            '</div>';
        var otherBody = document.createElement('div');
        otherBody.className = 'ov-cat-body';
        R.appendRowGroup(otherBody, '资源建筑', BB_RESOURCES, m.buildings2, uMap, lvlList, countMap, 'buildings2', [
            ['1000035', '1000036'],
            ['1000037', '1000038']
        ], BB_BUILDING_CAPS);
        R.appendRowGroup(otherBody, '军队建筑', BB_ARMY, m.buildings2, uMap, lvlList, countMap, 'buildings2', [
            ['1000049', '1000040', '1000046', '1000082']
        ], BB_BUILDING_CAPS);
        R.appendRowGroup(otherBody, '其他', BB_OTHER, m.buildings2, uMap, lvlList, countMap, 'buildings2', [
            ['1000058', '1000039', '1000065', '1000047']
        ], BB_BUILDING_CAPS);
        R.appendWallGroup(otherBody, '墙', BB_WALL_IDS, m.buildings2, lvlList, 'buildings2');
        otherSection.appendChild(otherBody);
        sectionsDiv.appendChild(otherSection);

        ctx.container.appendChild(sectionsDiv);
        return { progress: progress };
    }

    CocTool.overviewDetailNight = Object.freeze({ render: render });
})(window);
