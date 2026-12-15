/**
 * overview-detail-home.js — 账号详情页主世界渲染（2026-11-26 从 overview-detail.js 抽出）
 *
 * 输入 ctx：{ container, data, accName, tag, mode, showTime }
 * 输出：{ progress, thLv }；只写 ctx.container，不读写页面全局状态。
 * 依赖：overview-detail-tables.js / overview-detail-calc.js / overview-detail-render.js、names.js、duration-search.js。
 */
(function (global) {
    'use strict';
    var CocTool = global.CocTool = global.CocTool || {};
    var T = CocTool.overviewDetailTables;
    var calc = CocTool.overviewDetailCalc;
    var R = CocTool.overviewDetailRender;
    var names = CocTool.names;

    var HOME_HEROES = T.HOME_HEROES;
    var PETS = T.PETS;
    var LAB_TROOPS = T.LAB_TROOPS;
    var LAB_SPELLS = T.LAB_SPELLS;
    var LAB_SIEGE = T.LAB_SIEGE;
    var EQ_MAP = T.EQ_MAP;
    var EPIC_EQ = T.EPIC_EQ;
    var LEGENDARY_EQ = T.LEGENDARY_EQ;
    var BAR_GROUPS = T.BAR_GROUPS;
    var RESOURCE_BUILDINGS = T.RESOURCE_BUILDINGS;
    var ARMY_BUILDINGS = T.ARMY_BUILDINGS;
    var OTHER_BUILDINGS = T.OTHER_BUILDINGS;
    var WALL_IDS = T.WALL_IDS;

    function fmtPct(v) { return CocTool.calc.formatPercent(v); }
    function getHomeHeroes() { return HOME_HEROES; }
    function getPets() { return PETS; }
    function getLabItems() { return { troops: LAB_TROOPS, spells: LAB_SPELLS, siege: LAB_SIEGE }; }
    function loadEqHeroMap(m) {
        if (!m) return EQ_MAP;
        var src = m['hero-equipment'].eqHeroMap;
        var ordered = {};
        for (var hk in EQ_MAP) {
            var desired = EQ_MAP[hk];
            var available = src[hk] || [];
            var isCn = available.length > 0 && String(available[0]).startsWith('106');
            var reordered = [];
            for (var i = 0; i < desired.length; i++) {
                var id = isCn ? '106' + String(desired[i]).slice(2) : String(desired[i]);
                if (available.indexOf(id) !== -1) reordered.push(id);
            }
            for (var j = 0; j < available.length; j++) {
                if (reordered.indexOf(available[j]) === -1) reordered.push(available[j]);
            }
            // 传奇装备恒排最前（稳定分区，其余保持原顺序）
            var leg = [], rest = [];
            for (var k = 0; k < reordered.length; k++) {
                (isLegendaryEq(reordered[k], isCn) ? leg : rest).push(reordered[k]);
            }
            ordered[hk] = leg.concat(rest);
        }
        return ordered;
    }
    function cnEpicEq() { return EPIC_EQ.map(function (id) { return '106' + id.slice(2); }); }
    function cnLegendaryEq() { return LEGENDARY_EQ.map(function (id) { return '106' + id.slice(2); }); }
    function isLegendaryEq(id, isCn) {
        var list = isCn ? cnLegendaryEq() : LEGENDARY_EQ;
        return list.indexOf(String(id)) !== -1;
    }

    function render(ctx) {
        if (!ctx || !ctx.container || !ctx.data) return null;
        var data = ctx.data;
        var mode = ctx.mode === 'th' ? 'th' : 'full';
        var showTime = !!ctx.showTime;
        var th = CocTool.overviewList.findThLevel(data);
        CocTool.durationSearch.setCurrentDiscount(ctx.tag);
        R.setContext(mode, th);
        var thIcon = th ? 'img/icons/buildings/1000001_' + th + '.webp' : 'img/icons/20260627.webp';
        var m = data._server === 'cn' ? global.PROGRESS_META_CN : global.PROGRESS_META_INTL;
        var uMap = calc.buildUserLevelMap(data);
        var lvlList = calc.buildUserLevelListMap(data);
        // 主世界工人数（工人小屋+B.O.B 小屋+月卡，与首页总览分母同源）：英雄/防御/其他剩余时间 ÷ 工人数
        var workers = 0;
        try { workers = (CocTool.calc.getCategoryDenominators(data).buildings) || 0; } catch (e) {}
        function mlv(meta, id) { return calc.mlv(meta, id, mode, th); }
        var p = {
            heroes: calc.calcSingleProgress(uMap, m && m.heroes, mode, th),
            equip: calc.calcSingleProgress(uMap, m && m['hero-equipment'], mode, th),
            pets: calc.calcSingleProgress(uMap, m && m.pets, mode, th),
            lab: calc.combineSingle(uMap, [m && m.units, m && m.spells, m && m.siege_machines], mode, th),
            defense: calc.calcCategoryProgress(BAR_GROUPS.defense, lvlList, m, data._server, th, mode),
            other: calc.calcCategoryProgress(BAR_GROUPS.other, lvlList, m, data._server, th, mode)
        };
        var modeBtn = '<button class="ov-mode-btn' + (mode === 'th' ? ' th' : '') + '" onclick="CocTool.features.overview.toggleProgressMode()" title="' + (mode === 'th' ? '当前大本进度（点击切换满防）' : '满防进度（点击切换当前大本）') + '"><i class="fa fa-refresh"></i></button>';
        var discHtml = CocTool.durationSearch.discountBtnHtml();
        var html =
            '<div class="ov-top-row">' +
                R.shareBtnHtml() +
                '<div class="ov-toggle-b">' +
                    '<button class="ov-seg' + (showTime ? '' : ' active') + '" data-mode="level">等级</button>' +
                    '<button class="ov-seg' + (showTime ? ' active' : '') + '" data-mode="time">时间</button>' +
                '</div>' +
                discHtml +
            '</div>' +
            '<div class="ov-body">' +
                '<div class="ov-icon-col">' +
                    '<div class="ov-icon-name">' + R.escapeHtml(ctx.accName) + '</div>' +
                    '<img src="' + thIcon + '" class="ov-th-icon" onerror="this.style.display=\'none\'">' +
                    modeBtn +
                '</div>' +
                '<div class="ov-right-col">' +
                    '<div class="ov-bar-col">' +
                        R.progressBarHtml('英雄', 'img/icons/hero_icon.webp', p.heroes, showTime, 'heroes') +
                        R.progressBarHtml('装备', 'img/icons/Em_icon.webp', p.equip, false, 'equip') +
                        R.progressBarHtml('战宠', 'img/icons/pet_icom.webp', p.pets, showTime, 'pets') +
                        R.progressBarHtml('科技', 'img/icons/lab_icon.webp', p.lab, showTime, 'lab') +
                        R.progressBarHtml('防御', 'img/icons/Village_Guard.webp', p.defense, showTime, 'defense') +
                        R.progressBarHtml('其他', 'img/icons/other_bulid.webp', p.other, showTime, 'other') +
                    '</div>' +
                '</div>' +
            '</div>';
        ctx.container.innerHTML = html;

        var sectionsDiv = document.createElement('div');
        sectionsDiv.className = 'ov-sections';

        var heroKeys = getHomeHeroes();
        var eqMap = loadEqHeroMap(m);
        var epicEq = data._server === 'cn' ? cnEpicEq() : EPIC_EQ;
        var heroSection = document.createElement('div');
        heroSection.className = 'ov-cat';
        heroSection.setAttribute('data-ov-sec', 'heroes');   // 分享图（overview-share.js）按此搬运整块，别改名
        heroSection.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/hero_icon.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<div class="ov-cat-title-wrap">' +
                    '<span class="ov-cat-title">英雄</span>' +
                '</div>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + fmtPct(p.heroes.level) + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (p.heroes.time !== null ? fmtPct(p.heroes.time) : '-') + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Em_icon.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + fmtPct(p.equip.level) + '</span>' +
                R.remainEl(p.heroes, workers) +
                '<img src="img/icons/tip.webp" class="ov-bar-tip" onclick="CocTool.features.overview.showEpicTip()">' +
            '</div>';
        var heroBody = document.createElement('div');
        heroBody.className = 'ov-cat-body';
        for (var i = 0; i < heroKeys.length; i++) {
            var hk = heroKeys[i];
            if (!names.ITEM_NAMES[hk]) continue;
            var row = document.createElement('div');
            row.className = 'ov-hero-row';
            row.appendChild(R.imgEl(R.iconPath(hk, 'heroes'), 'ov-hero-icon', uMap[hk] || 0, mlv(m.heroes, hk), 1, hk));
            var wrap = document.createElement('div');
            wrap.className = 'ov-eq-wrap';
            var eqs = eqMap[hk] || [];
            for (var j = 0; j < eqs.length; j++) {
                var isEpic = epicEq.indexOf(eqs[j]) !== -1;
                var isLegendary = isLegendaryEq(eqs[j], data._server === 'cn');
                var eqCls = isLegendary ? 'ov-eq-icon ov-eq-legendary' : (isEpic ? 'ov-eq-icon ov-eq-epic' : 'ov-eq-icon ov-eq-common');
                wrap.appendChild(R.imgEl(R.iconPath(eqs[j], 'hero-equipment'), eqCls, uMap[eqs[j]] || 0, mlv(m['hero-equipment'], eqs[j]), (isLegendary || isEpic) ? 2 : 1, eqs[j]));
            }
            row.appendChild(wrap);
            heroBody.appendChild(row);
        }
        heroSection.appendChild(heroBody);
        sectionsDiv.appendChild(heroSection);

        var petKeys = getPets();
        var petSection = document.createElement('div');
        petSection.className = 'ov-cat';
        petSection.setAttribute('data-ov-sec', 'pets');
        petSection.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/pet_icom.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<span class="ov-cat-title">战宠</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + fmtPct(p.pets.level) + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (p.pets.time !== null ? fmtPct(p.pets.time) : '-') + '</span>' +
                R.remainEl(p.pets) +
            '</div>';
        var petBody = document.createElement('div');
        petBody.className = 'ov-cat-body ov-icon-row';
        for (var pi = 0; pi < petKeys.length; pi++) {
            petBody.appendChild(R.imgEl(R.iconPath(petKeys[pi], 'pets'), 'ov-grid-icon', uMap[petKeys[pi]] || 0, mlv(m.pets, petKeys[pi]), 1, petKeys[pi]));
        }
        petSection.appendChild(petBody);
        sectionsDiv.appendChild(petSection);

        var lab = getLabItems();
        var labSection = document.createElement('div');
        labSection.className = 'ov-cat';
        labSection.setAttribute('data-ov-sec', 'lab');
        labSection.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/lab_icon.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<span class="ov-cat-title">科技</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + fmtPct(p.lab.level) + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (p.lab.time !== null ? fmtPct(p.lab.time) : '-') + '</span>' +
                R.remainEl(p.lab) +
            '</div>';
        var labBody = document.createElement('div');
        labBody.className = 'ov-cat-body';

        function appendSubCat(parent, title, keys, metaObj) {
            var label = document.createElement('div');
            label.className = 'ov-sub-label';
            label.textContent = title;
            parent.appendChild(label);
            // 支持二维数组（每行一个网格，两行布局）；一维数组保持单网格
            var rows = (keys.length && Array.isArray(keys[0])) ? keys : [keys];
            for (var r = 0; r < rows.length; r++) {
                var grid = document.createElement('div');
                grid.className = 'ov-icon-grid' + (r > 0 ? ' ov-icon-grid-next' : '');
                var row = rows[r];
                for (var k = 0; k < row.length; k++) {
                    grid.appendChild(R.imgEl(R.iconPath(row[k], 'units'), 'ov-grid-icon', uMap[row[k]] || 0, mlv(metaObj, row[k]), 1, row[k]));
                }
                parent.appendChild(grid);
            }
        }
        if (lab.troops.length) appendSubCat(labBody, '兵种', lab.troops, m.units);
        if (lab.spells.length) appendSubCat(labBody, '法术', lab.spells, m.spells);
        if (lab.siege.length) appendSubCat(labBody, '攻城机器', lab.siege, m.siege_machines);

        labSection.appendChild(labBody);
        sectionsDiv.appendChild(labSection);

        // 防御区：守卫 + 防御建筑（行模式/合成折算）+ 陷阱（折叠）
        var countMap = calc.buildUserCountMap(data);
        R.renderDefenseSection(sectionsDiv, p.defense, uMap, countMap, lvlList, m, data._server, workers);
        // 其他区：资源建筑 + 军队建筑 + 其他（行模式）+ 墙（按等级分组）
        var otherSection = document.createElement('div');
        otherSection.className = 'ov-cat';
        otherSection.setAttribute('data-ov-sec', 'other');
        otherSection.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/other_bulid.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<span class="ov-cat-title">其他</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (p.other ? fmtPct(p.other.level) : '-') + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (p.other && p.other.time !== null ? fmtPct(p.other.time) : '-') + '</span>' +
                R.remainEl(p.other, workers) +
            '</div>';
        var otherBody = document.createElement('div');
        otherBody.className = 'ov-cat-body';
        R.appendRowGroup(otherBody, '资源建筑', RESOURCE_BUILDINGS, m.buildings, uMap, lvlList, countMap, 'buildings', [
            ['1000001', '1000014', '1000024', '1000023']
        ]);
        R.appendRowGroup(otherBody, '军队建筑', ARMY_BUILDINGS, m.buildings, uMap, lvlList, countMap, 'buildings', [
            ['1000000', '1000106'],
            ['1000006', '1000026', '1000020', '1000029', '1000059'],
            ['1000007', '1000068', '1000070', '1000071', '1000105']
        ]);
        R.appendRowGroup(otherBody, '其他', OTHER_BUILDINGS, m.buildings, uMap, lvlList, countMap, 'buildings', [
            ['1000064', '1000093']
        ]);
        R.appendWallGroup(otherBody, '墙', WALL_IDS, m.buildings, lvlList, 'buildings');
        otherSection.appendChild(otherBody);
        sectionsDiv.appendChild(otherSection);

        ctx.container.appendChild(sectionsDiv);
        return { progress: p, thLv: th };
    }

    CocTool.overviewDetailHome = Object.freeze({ render: render });
})(window);
