/**
 * overview-detail-render.js — 账号详情页显示原语 + 行构建器（2026-11-26 从 overview-detail.js 抽出）
 *
 * 负责：HTML 转义、图标路径、图标节点（等级/数量角标/满级徽章/回退）、进度条、分享键、
 * 剩余时间节点，以及防御/资源/墙/陷阱的行与网格构建。
 * 不读写页面状态；渲染前由主文件调用 setContext(进度模式, 大本等级) 注入当前口径。
 * 依赖：overview-detail-tables.js、overview-detail-calc.js、names.js、calc.js。
 */
(function (global) {
    'use strict';
    var CocTool = global.CocTool = global.CocTool || {};
    var T = CocTool.overviewDetailTables;
    var calc = CocTool.overviewDetailCalc;
    var names = CocTool.names;

    var BUILDING_CAPS = T.BUILDING_CAPS;
    var MERGE = T.MERGE;
    var DEFENSE_ROWS = T.DEFENSE_ROWS;
    var DEFENSE_FORM_IDS = T.DEFENSE_FORM_IDS;
    var GUARDIANS = T.GUARDIANS;
    var TRAPS = T.TRAPS;

    // 当前渲染口径（主文件在 renderHomeDetail/renderNightDetail 开头注入；同步渲染，无并发）
    var ctx = { mode: 'full', thLv: 0 };
    function setContext(mode, thLv) {
        ctx.mode = mode === 'th' ? 'th' : 'full';
        ctx.thLv = Number(thLv) || 0;
    }
    function curMlv(meta, id) {
        return calc.mlv(meta, id, ctx.mode, ctx.thLv);
    }
    function fmtPct(v) {
        return CocTool.calc.formatPercent(v);
    }

    function escapeHtml(s) {
        return String(s).replace(/[&<>]/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]; });
    }

    function iconPath(dataId, cat) {
        // 图标只有一套（国际服基址）：国服基址 ID（106/124/161/152 开头）先归一
        dataId = names.canonicalId(dataId);
        if (cat === 'hero-equipment') return 'img/icons/equipment/' + dataId + '.webp';
        if (cat === 'heroes' || cat === 'heroes2') return 'img/icons/heroes/' + dataId + '.webp';
        if (cat === 'pets') return 'img/icons/pets/' + dataId + '.webp';
        if (cat === 'buildings') return 'img/icons/buildings/' + dataId + '.webp';
        if (cat === 'buildings2') return 'img/icons/buildings2/' + dataId + '.webp';
        if (cat === 'units' || cat === 'spells' || cat === 'siege_machines') return 'img/icons/lab/' + dataId + '.webp';
        if (cat === 'units2') return 'img/icons/units2/' + dataId + '.webp';
        return 'img/icons/20260627.webp';
    }

    function imgEl(src, cls, level, maxLv, minLv, dataId, count, litOnly, fbSrc) {
        minLv = minLv || 1;
        var owned = litOnly ? true : (count !== undefined ? count > 0 : level >= minLv);
        // 满级徽章：当前大本模式 = 蓝底（达到大本上限）；满防模式 = 金底（达到全量满级）
        var maxedCls = ctx.mode === 'th' ? ' ov-th-max' : ' ov-maxed';
        var wrap = document.createElement('div');
        wrap.className = 'ov-icon-wrap' + (owned ? '' : ' ov-locked') + (owned && !litOnly && level === maxLv ? maxedCls : '');
        if (dataId !== undefined) {
            wrap.setAttribute('data-id', dataId);
            wrap.setAttribute('data-level', level || 0);
        }
        var img = document.createElement('img');
        img.src = src;
        if (cls) img.className = cls;
        img.onerror = function () {
            // 带等级图标缺失时回退无等级图标，再失败隐藏
            if (fbSrc && !this.dataset.fb) { this.dataset.fb = '1'; this.src = fbSrc; }
            else { this.style.display = 'none'; }
        };
        wrap.appendChild(img);
        if (owned && !litOnly) {
            if (level) {
                var badge = document.createElement('span');
                badge.className = 'ov-level-badge';
                // 双层文字：下层粗体黑字垫底（阴影 z=1）、上层白字（z=2）——text-shadow 的阴影永远是文字复制品（同粗细），
                // 9px 细笔画阴影单薄；absolute 阴影天然盖过普通文本，白字必须显式升层才能压住阴影
                badge.innerHTML = '<span class="ov-lv-shadow">' + level + '</span><span class="ov-lv-text">' + level + '</span>';
                wrap.appendChild(badge);
            }
            if (count !== undefined && count > 1) {
                var cnt = document.createElement('span');
                cnt.className = 'ov-count-badge';
                cnt.textContent = '×' + count;
                wrap.appendChild(cnt);
            }
        }
        return wrap;
    }

    function progressBarHtml(label, iconSrc, p, modeIsTime, pgKey) {
        var pct = modeIsTime && p.time !== null ? p.time : p.level;
        // 满防模式进度 100%：进度条金色
        var fullCls = (pct >= 100 && ctx.mode === 'full') ? ' ov-bar-full' : '';
        return '<div class="ov-bar-row' + (pgKey ? ' ov-bar-clickable' : '') + '"' + (pgKey ? ' data-pg="' + pgKey + '"' : '') + '>' +
            '<img src="' + iconSrc + '" class="ov-bar-icon" onerror="this.style.display=\'none\'">' +
            '<span class="ov-bar-cat">' + label + '</span>' +
            '<div class="ov-bar-track"><div class="ov-bar-fill' + fullCls + '" style="width:' + pct + '%"></div></div>' +
            '<span class="ov-bar-pct">' + fmtPct(pct) + '</span>' +
        '</div>';
    }

    function remainEl(p, workerCount) {
        if (!p || p.time === null) return '';
        return '<span class="ov-cat-pct ov-cat-remain"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + calc.formatWorkerRemain(p, workerCount) + '</span>';
    }

    // ===== 分享图键（跟「等级/时间」同一行；用户 2026-09-19：原来独占一行、留白太多）=====
    // 动作在 overview-share.js（出图 + 复用战况统计那套分享弹窗）；用 onclick 硬引用，
    // 与同排的折扣键/模式键同一写法——两个世界各渲染一份，所以**不能给 id**（会有两个同 id 节点）
    function shareBtnHtml() {
        return '<button class="ov-share-btn" type="button" title="分享图" onclick="CocTool.features.share.open()"><i class="fa fa-share-image"></i></button>';
    }

    // max=1 建筑的单个图标（天鹰被大本吸收的特例也在这里）：合并行与最后的 max=1 网格**共用同一支**，
    // 所以「图标外观」只有一处口径——天鹰这类 max=1 建筑在合并行里的样子与它原来在网格里完全一致。
    function appendMax1Icon(container, id, metaObj, uMap, countMap, iconCat) {
        var maxLv = curMlv(metaObj, id);
        var base = (iconCat === 'buildings2' ? 'img/icons/buildings2/' : 'img/icons/buildings/') + names.canonicalId(id) + '_';
        var fbSrc = iconPath(id, iconCat);
        var lv = uMap[id] || 0;
        if (id === '1000031' && (uMap['1000001'] || 0) >= 17) {
            // 天鹰火炮在 16 本→17 本升级时被大本吸收（账号无记录）：满级图片点亮、无等级角标
            container.appendChild(imgEl(base + maxLv + '.webp', 'ov-grid-icon', 0, maxLv, 1, id, (countMap && countMap[id]) || 0, true, fbSrc));
        } else {
            container.appendChild(imgEl(base + (lv || 1) + '.webp', 'ov-grid-icon', lv, maxLv, 1, id, (countMap && countMap[id]) || 0, false, fbSrc));
        }
    }

    // 防御建筑行模式：每建筑一行（max count 图标），账号记录点亮 + 合成折算，未点亮灰锁定
    function appendDefenseRow(parent, id, metaObj, uMap, lvlList, countMap, iconCat, caps) {
        var cap = (caps || BUILDING_CAPS)[id] || 1;
        var levels = (lvlList[id] || []).slice().sort(function (a, b) { return b - a; });
        var icons = cap;
        var reduced = false;
        var merge = MERGE[id];
        if (merge) {
            // 合成建筑占用名额后，本建筑可建名额缩减
            for (var r = 0; r < merge.reduce.length; r++) {
                icons -= (countMap[merge.reduce[r][0]] || 0) * merge.reduce[r][1];
            }
            // 合成占用全部名额：保底保留 1 个图鉴入口（满级外观、无等级角标）
            if (icons < 1) { icons = 1; reduced = true; }
        }
        var lit = Math.min(levels.length, icons);
        var base = (iconCat === 'buildings2' ? 'img/icons/buildings2/' : 'img/icons/buildings/') + names.canonicalId(id) + '_';
        var fbSrc = iconPath(id, iconCat);
        var maxLv = curMlv(metaObj, id);
        var row = document.createElement('div');
        row.className = 'ov-icon-row ov-icon-count-row';
        // 账号记录（等级降序）
        var filled = 0;
        for (var i = 0; i < levels.length && filled < icons; i++, filled++) {
            if (levels[i] > 0) {
                row.appendChild(imgEl(base + levels[i] + '.webp', 'ov-grid-icon', levels[i], maxLv, 1, id, undefined, false, fbSrc));
            } else {
                // 升级中（0 级）：1 级图片点亮、无等级角标
                row.appendChild(imgEl(base + '1.webp', 'ov-grid-icon', 0, maxLv, 1, id, undefined, true, fbSrc));
            }
        }
        // 剩余名额：未建造空位（灰）；保底（合成占满）显示满级外观
        for (var k = filled; k < icons; k++) {
            if (reduced && k === icons - 1) {
                row.appendChild(imgEl(base + maxLv + '.webp', 'ov-grid-icon', 0, maxLv, 1, id, undefined, true, fbSrc));
            } else {
                row.appendChild(imgEl(base + '1.webp', 'ov-grid-icon', 0, maxLv, 1, id, undefined, false, fbSrc));
            }
        }
        parent.appendChild(row);
    }

    // 合并组合行：组合内各建筑（按顺序）连续排列在一行；有合成折算（MERGE）的建筑按合成后数量显示
    function appendMergedRow(parent, ids, metaObj, uMap, lvlList, iconCat, caps, countMap) {
        var row = document.createElement('div');
        row.className = 'ov-icon-row ov-icon-count-row';
        countMap = countMap || {};
        for (var b = 0; b < ids.length; b++) {
            var id = ids[b];
            var cap = (caps || BUILDING_CAPS)[id] || 1;
            // max=1 建筑（天鹰/擎天巨柱/复仇塔 等）：走与 max=1 网格同一支渲染——它们从网格搬进合并行时
            // 外观必须一模一样（含天鹰被大本吸收的点亮规则），不给同一栋建筑两套画法
            if (cap === 1) { appendMax1Icon(row, id, metaObj, uMap, countMap, iconCat); continue; }
            var levels = (lvlList[id] || []).slice().sort(function (a, b) { return b - a; });
            var base = (iconCat === 'buildings2' ? 'img/icons/buildings2/' : 'img/icons/buildings/') + names.canonicalId(id) + '_';
            var fbSrc = iconPath(id, iconCat);
            var maxLv = curMlv(metaObj, id);
            var icons = cap;
            var reduced = false;
            var merge = MERGE[id];
            if (merge) {
                // 合成建筑占用名额后，本建筑可建名额缩减
                for (var r = 0; r < merge.reduce.length; r++) {
                    icons -= (countMap[merge.reduce[r][0]] || 0) * merge.reduce[r][1];
                }
                // 合成占用全部名额：保底保留 1 个图鉴入口（满级外观、无等级角标）
                if (icons < 1) { icons = 1; reduced = true; }
            }
            var lit = Math.min(levels.length, icons);
            var filled = 0;
            for (var i = 0; i < levels.length && filled < icons; i++, filled++) {
                if (levels[i] > 0) {
                    row.appendChild(imgEl(base + levels[i] + '.webp', 'ov-grid-icon', levels[i], maxLv, 1, id, undefined, false, fbSrc));
                } else {
                    // 升级中（0 级）：1 级图片点亮、无等级角标
                    row.appendChild(imgEl(base + '1.webp', 'ov-grid-icon', 0, maxLv, 1, id, undefined, true, fbSrc));
                }
            }
            // 剩余名额：未建造空位（灰）；保底（合成占满）显示满级外观
            for (var k = filled; k < icons; k++) {
                if (reduced && k === icons - 1) {
                    row.appendChild(imgEl(base + maxLv + '.webp', 'ov-grid-icon', 0, maxLv, 1, id, undefined, true, fbSrc));
                } else {
                    row.appendChild(imgEl(base + '1.webp', 'ov-grid-icon', 0, maxLv, 1, id, undefined, false, fbSrc));
                }
            }
        }
        parent.appendChild(row);
    }

    // 行模式分组：子标签 + 组内建筑各一行（max count 图标）；mergedRows 指定的组合共用一行
    // 渲染顺序 = ids 数组顺序（组合行的位置由组合内第一个 id 在 ids 中的位置决定）
    function appendRowGroup(parent, title, ids, metaObj, uMap, lvlList, countMap, iconCat, mergedRows, caps) {
        var label = document.createElement('div');
        label.className = 'ov-sub-label';
        label.textContent = title;
        parent.appendChild(label);
        var merged = mergedRows || [];
        var emitted = {};
        for (var i = 0; i < ids.length; i++) {
            var id = ids[i];
            var gIdx = -1;
            for (var m = 0; m < merged.length; m++) {
                if (merged[m].indexOf(id) !== -1) { gIdx = m; break; }
            }
            if (gIdx !== -1) {
                if (emitted['g' + gIdx]) continue;
                emitted['g' + gIdx] = true;
                appendMergedRow(parent, merged[gIdx], metaObj, uMap, lvlList, iconCat, caps, countMap);
            } else {
                appendDefenseRow(parent, id, metaObj, uMap, lvlList, countMap, iconCat, caps);
            }
        }
    }

    // 墙按等级分组：子标签 + 每个等级一个图标（等级角标 + ×数量角标），等级升序，只显示数量>0 的等级
    function appendWallGroup(parent, title, ids, metaObj, lvlList, iconCat) {
        var label = document.createElement('div');
        label.className = 'ov-sub-label';
        label.textContent = title;
        parent.appendChild(label);
        var grid = document.createElement('div');
        grid.className = 'ov-icon-grid';
        for (var w = 0; w < ids.length; w++) {
            var id = ids[w];
            var levels = (lvlList[id] || []).slice().sort(function (a, b) { return a - b; });
            var byLv = {};
            for (var i = 0; i < levels.length; i++) byLv[levels[i]] = (byLv[levels[i]] || 0) + 1;
            var base = (iconCat === 'buildings2' ? 'img/icons/buildings2/' : 'img/icons/buildings/') + names.canonicalId(id) + '_';
            Object.keys(byLv).forEach(function (lv) {
                grid.appendChild(imgEl(base + lv + '.webp', 'ov-grid-icon', Number(lv), curMlv(metaObj, id), 1, id, byLv[lv]));
            });
        }
        parent.appendChild(grid);
    }

    // 陷阱按等级折叠（同城墙模式）：每个等级一个图标（等级角标 + ×该等级数量角标），等级升序，只显示数量>0 的等级
    function appendTrapGroup(parent, title, ids, metaObj, lvlList, iconCat) {
        var label = document.createElement('div');
        label.className = 'ov-sub-label';
        label.textContent = title;
        parent.appendChild(label);
        var grid = document.createElement('div');
        grid.className = 'ov-icon-grid';
        var base = (iconCat === 'buildings2' ? 'img/icons/buildings2/' : 'img/icons/buildings/') ;
        for (var w = 0; w < ids.length; w++) {
            var id = ids[w];
            var levels = (lvlList[id] || []).slice().sort(function (a, b) { return a - b; });
            var byLv = {};
            for (var i = 0; i < levels.length; i++) byLv[levels[i]] = (byLv[levels[i]] || 0) + 1;
            Object.keys(byLv).forEach(function (lv) {
                grid.appendChild(imgEl(base + names.canonicalId(id) + '_' + lv + '.webp', 'ov-grid-icon', Number(lv), curMlv(metaObj, id), 1, id, byLv[lv], false, iconPath(id, iconCat)));
            });
        }
        parent.appendChild(grid);
    }

    // 防御区：守卫（网格）+ 防御建筑（行模式 + max=1 网格）+ 陷阱（折叠网格）
    function renderDefenseSection(parent, p, uMap, countMap, lvlList, m, server, workers) {
        var sec = document.createElement('div');
        sec.className = 'ov-cat';
        sec.setAttribute('data-ov-sec', 'defense');
        sec.innerHTML =
            '<div class="ov-cat-header">' +
                '<img src="img/icons/Village_Guard.webp" class="ov-cat-icon" onerror="this.style.display=\'none\'">' +
                '<span class="ov-cat-title">防御</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/Level.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (p ? fmtPct(p.level) : '-') + '</span>' +
                '<span class="ov-cat-pct"><img src="img/icons/shijian.webp" class="ov-mini-icon" onerror="this.style.display=\'none\'">' + (p && p.time !== null ? fmtPct(p.time) : '-') + '</span>' +
                remainEl(p, workers) +
            '</div>';
        var body = document.createElement('div');
        body.className = 'ov-cat-body';

        // 守卫（网格，数量恒 1）
        var guardLabel = document.createElement('div');
        guardLabel.className = 'ov-sub-label';
        guardLabel.textContent = '守卫';
        body.appendChild(guardLabel);
        var guardGrid = document.createElement('div');
        guardGrid.className = 'ov-icon-grid';
        var guardIds = calc.serverIds(GUARDIANS, server);
        for (var g = 0; g < guardIds.length; g++) {
            guardGrid.appendChild(imgEl(iconPath(guardIds[g], 'buildings'), 'ov-grid-icon', uMap[guardIds[g]] || 0, curMlv(m.guardians, guardIds[g]), 1, guardIds[g]));
        }
        body.appendChild(guardGrid);

        // 防御建筑：行模式（max>1）+ max=1 网格 + 合并组合行
        var defLabel = document.createElement('div');
        defLabel.className = 'ov-sub-label';
        defLabel.textContent = '防御建筑';
        body.appendChild(defLabel);
        // 按 DEFENSE_ROWS 逐行渲染（最后一行追加本服三个精工形态；max=1 建筑由 appendMergedRow 走统一外观）
        for (var dr = 0; dr < DEFENSE_ROWS.length; dr++) {
            var rowIds = DEFENSE_ROWS[dr].slice();
            if (dr === DEFENSE_ROWS.length - 1) rowIds = rowIds.concat(DEFENSE_FORM_IDS[server] || []);
            appendMergedRow(body, rowIds, m.defense, uMap, lvlList, 'buildings', BUILDING_CAPS, countMap);
        }
        // 陷阱（按等级折叠，同城墙模式：每个等级一个图标 + ×该等级数量）
        appendTrapGroup(body, '陷阱', TRAPS, m.defense, lvlList, 'buildings');

        sec.appendChild(body);
        parent.appendChild(sec);
    }

    CocTool.overviewDetailRender = Object.freeze({
        setContext: setContext,
        escapeHtml: escapeHtml,
        iconPath: iconPath,
        imgEl: imgEl,
        progressBarHtml: progressBarHtml,
        remainEl: remainEl,
        shareBtnHtml: shareBtnHtml,
        appendMax1Icon: appendMax1Icon,
        appendDefenseRow: appendDefenseRow,
        appendMergedRow: appendMergedRow,
        appendRowGroup: appendRowGroup,
        appendWallGroup: appendWallGroup,
        appendTrapGroup: appendTrapGroup,
        renderDefenseSection: renderDefenseSection
    });
})(window);
