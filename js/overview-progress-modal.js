/**
 * overview-progress-modal.js — 账号详情页进度明细弹窗（2026-11-26 从 overview-detail.js 抽出）
 *
 * 点顶部进度条 → 按分类/子分组列出每个建筑/兵种/宠物的等级、时间与剩余。
 * 页面状态（当前账号/mode/thLv/showTime/progress）全部由调用方经 ctx 传入，本模块不读全局状态。
 * 依赖：overview-detail-tables.js、overview-detail-calc.js、overview-detail-render.js（escapeHtml）。
 */
(function (global) {
    'use strict';
    var CocTool = global.CocTool = global.CocTool || {};
    var T = CocTool.overviewDetailTables;
    var calc = CocTool.overviewDetailCalc;
    var render = CocTool.overviewDetailRender;
    var names = CocTool.names;

    var BAR_GROUPS = T.BAR_GROUPS;
    var HOME_HEROES = T.HOME_HEROES;
    var PETS = T.PETS;
    var EQ_MAP = T.EQ_MAP;
    var BB_HEROES = T.BB_HEROES;
    var BB_TROOPS = T.BB_TROOPS;

    function fmtPct(v) {
        return CocTool.calc.formatPercent(v);
    }

    // 子分组进度：等级% = Σ账号等级/Σ满级；时间% = Σ累计时间/Σ总时间（与 calcSingleProgress 口径一致）
    function calcGroupProgress(name, ids, metaKey, uMap, m, mode, thLv) {
        var meta = m[metaKey];
        var curLv = 0, totalLv = 0, curTm = 0, totalTm = 0;
        var isTh = mode === 'th';
        for (var i = 0; i < ids.length; i++) {
            var id = ids[i];
            var maxLv = meta.levels[id] || 0;
            if (isTh) {
                var tMax = calc.thMaxLv(meta, id, thLv);
                if (tMax !== null) maxLv = tMax;
            }
            var uLv = Math.min(uMap[id] || 0, maxLv);
            totalLv += maxLv;
            curLv += maxLv ? uLv : 0;
            if (meta.times && meta.times[id]) {
                var cum = meta.times[id];
                // 分子 = 当前级完成后 cum[uLv+1]、分母 = 满级 cum[maxLv+1]（与座数口径同规约）
                curTm += cum.length ? (cum[uLv + 1 < cum.length ? uLv + 1 : cum.length - 1] || 0) : 0;
                totalTm += maxLv > 0 ? (cum[maxLv + 1 < cum.length ? maxLv + 1 : cum.length - 1] || 0) : 0;
            }
        }
        return {
            name: name,
            level: totalLv > 0 ? Math.min(curLv / totalLv * 100, 100) : 0,
            time: totalTm > 0 ? Math.min(curTm / totalTm * 100, 100) : null,
            curTm: curTm,
            totalTm: totalTm
        };
    }

    // 弹窗分组行（座数口径 + 合成折算）：grp = [名称, ids, meta键, cap表]
    function calcGroupInstances(name, ids, metaKey, lvlList, m, caps, thLv, mode) {
        var meta = m && m[metaKey];
        var r = calc.calcInstances(ids, caps, meta, lvlList, T.MERGE_WEIGHT, thLv, mode);
        return {
            name: name,
            level: r.totalLv > 0 ? Math.min(r.curLv / r.totalLv * 100, 100) : 0,
            time: r.totalTm > 0 ? Math.min(r.curTm / r.totalTm * 100, 100) : null,
            curTm: r.curTm,
            totalTm: r.totalTm
        };
    }

    function buildGroupRows(cfg, uMap, lvlList, m, server, thLv, mode) {
        var rows = [];
        if (cfg.groups) {
            for (var g = 0; g < cfg.groups.length; g++) {
                var grp = cfg.groups[g];
                // 3 项（无 caps）= 每 id 一座实体（科技 units/spells/siege_machines，等级在 uMap，lvlList 不含此类）
                // 4 项（有 caps）= 多座建筑（座数口径，等级在 lvlList）
                if (grp.length === 3) {
                    rows.push(calcGroupProgress(grp[0], calc.serverIds(grp[1], server), grp[2], uMap, m, mode, thLv));
                } else {
                    rows.push(calcGroupInstances(grp[0], calc.serverIds(grp[1], server), grp[2], lvlList, m, grp[3], thLv, mode));
                }
            }
            return rows;
        }
        // groups 为 null：显示该分类全部实体明细
        if (cfg.meta === 'heroes') {
            for (var i = 0; i < HOME_HEROES.length; i++) {
                var hid = HOME_HEROES[i];
                rows.push(calcGroupProgress(names.ITEM_NAMES[hid] || hid, [hid], 'heroes', uMap, m, mode, thLv));
            }
        } else if (cfg.meta === 'pets') {
            for (var j = 0; j < PETS.length; j++) {
                var pid = PETS[j];
                rows.push(calcGroupProgress(names.ITEM_NAMES[pid] || pid, [pid], 'pets', uMap, m, mode, thLv));
            }
        } else if (cfg.meta === 'hero-equipment') {
            // 装备按英雄分组明细（国服装备 ID = 106 开头，翻译后再查 uMap/meta）
            for (var hk in EQ_MAP) {
                var eqIds = EQ_MAP[hk];
                if (server === 'cn') eqIds = eqIds.map(function (id) { return '106' + id.slice(2); });
                rows.push(calcGroupProgress(names.ITEM_NAMES[hk] || hk, eqIds, 'hero-equipment', uMap, m, mode, thLv));
            }
        } else if (cfg.meta === 'heroes2') {
            for (var h2 = 0; h2 < BB_HEROES.length; h2++) {
                rows.push(calcGroupProgress(names.ITEM_NAMES[BB_HEROES[h2]] || BB_HEROES[h2], [BB_HEROES[h2]], 'heroes2', uMap, m, mode, thLv));
            }
        } else if (cfg.meta === 'units2') {
            for (var u2 = 0; u2 < BB_TROOPS.length; u2++) {
                rows.push(calcGroupProgress(names.ITEM_NAMES[BB_TROOPS[u2]] || BB_TROOPS[u2], [BB_TROOPS[u2]], 'units2', uMap, m, mode, thLv));
            }
        }
        return rows;
    }

    var progressModalBound = false;
    function bindProgressModalOnce(modal) {
        if (progressModalBound) return;
        progressModalBound = true;
        var close = function () { modal.classList.add('hidden'); };
        var closeBtn = document.getElementById('ov-progress-modal-close');
        if (closeBtn) closeBtn.addEventListener('click', close);
        modal.addEventListener('click', function (e) {
            if (e.target === modal) close();
        });
    }

    /**
     * 打开进度明细。
     * ctx = { tag, data, progress, mode, showTime, thLv }
     *  - thLv：主世界大本等级（沿用原实现：弹窗统一用 findThLevel(data) 的结果）
     */
    function open(pgKey, ctx) {
        var cfg = BAR_GROUPS[pgKey];
        if (!cfg || !ctx || !ctx.tag || !ctx.data) return;
        var data = ctx.data;
        var m = data._server === 'cn' ? global.PROGRESS_META_CN : global.PROGRESS_META_INTL;
        var uMap = calc.buildUserLevelMap(data);
        var lvlList = calc.buildUserLevelListMap(data);
        var thLv = Number(ctx.thLv) || 0;
        var rows = buildGroupRows(cfg, uMap, lvlList, m, data._server, thLv, ctx.mode);
        if (!rows.length) return;
        var titleEl = document.getElementById('ov-progress-modal-title');
        var bodyEl = document.getElementById('ov-progress-modal-body');
        if (titleEl) titleEl.textContent = cfg.title + ' · ' + (ctx.showTime ? '时间' : '等级') + '进度明细';
        // 弹窗顶部汇总：工人类（英雄/防御/其他，含夜世界）5 项（含工人数/预估）；科技/战宠 3 项（总时间/已完成/剩余）
        var infoHtml = '';
        var isWorkerCat = pgKey === 'heroes' || pgKey === 'defense' || pgKey === 'other' ||
            pgKey === 'bHero' || pgKey === 'bDefense' || pgKey === 'bOther';
        var is3ItemCat = pgKey === 'lab' || pgKey === 'pets' || pgKey === 'bTroop';
        if (isWorkerCat || is3ItemCat) {
            var pp = ctx.progress && ctx.progress[pgKey];
            if (pp && pp.time !== null) {
                function pgCell(k, v) {
                    return '<div class="ov-pg-cell"><span class="k">' + k + '</span><span class="v">' + v + '</span></div>';
                }
                var sum = pgCell('总时间', calc.formatRemainTime(pp.totalTm, 0)) +
                    pgCell('已完成', calc.formatRemainTime(pp.curTm, 0)) +
                    pgCell('剩余', calc.formatRemainTime(pp.totalTm, pp.curTm));
                if (isWorkerCat) {
                    var workers = 0;
                    try { workers = (CocTool.calc.getCategoryDenominators(data)[pgKey.charAt(0) === 'b' ? 'buildings2' : 'buildings']) || 0; } catch (e) {}
                    sum += pgCell('工人数量', workers) +
                        pgCell('最快全满时间', calc.formatWorkerRemain(pp, workers));
                }
                infoHtml = '<div class="ov-pg-summary">' + sum + '</div>';
            }
        }
        var html = infoHtml;
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            // 等级/时间两种模式的弹窗分开：仅显示当前模式的进度
            var showTime = ctx.showTime && r.time !== null;
            var pct = showTime ? r.time : r.level;
            html += '<div class="ov-pg-row">' +
                '<span class="ov-pg-name">' + render.escapeHtml(r.name) + '</span>' +
                '<div class="ov-pg-track"><div class="ov-pg-fill" style="width:' + pct + '%"></div></div>' +
                '<span class="ov-pg-pct">' + fmtPct(pct) + '</span>' +
                '<span class="ov-pg-remain">' + (r.totalTm ? calc.formatRemainTime(r.totalTm, r.curTm) : '') + '</span>' +
            '</div>';
        }
        if (bodyEl) bodyEl.innerHTML = html;
        var modal = document.getElementById('ov-progress-modal');
        if (modal) {
            modal.classList.remove('hidden');
            bindProgressModalOnce(modal);
        }
    }

    CocTool.overviewProgressModal = Object.freeze({ open: open });
})(window);
