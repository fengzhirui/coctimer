/**
 * overview-detail-calc.js — 账号详情页数据索引 + 进度计算（2026-11-26 从 overview-detail.js 抽出）
 *
 * 纯计算层：只做账号 JSON → Map、大本限制、座数/单座口径进度与剩余时间格式化。
 * 不碰 DOM、不读写页面状态（进度模式/大本等级由调用方显式传入）。
 * 依赖：overview-detail-tables.js（MERGE_WEIGHT）、duration-search.js（当前折扣）。
 * 加载顺序必须在 overview-detail.js 之前。
 */
(function (global) {
    'use strict';
    var CocTool = global.CocTool = global.CocTool || {};
    var T = CocTool.overviewDetailTables;
    var MERGE_WEIGHT = T.MERGE_WEIGHT;

    // 国服 ID 平移：守卫/精工等（107→161、103→152 等）；列表只用于收缩定序，不改调用方数组
    function serverIds(list, server) {
        if (server !== 'cn' || !list) return list;
        return list.map(function (id) {
            return id.startsWith('107') ? '161' + id.slice(3) : id;
        });
    }

    function buildUserLevelMap(data) {
        var map = {};
        var fields = ['buildings','buildings2','heroes','heroes2','units','units2','spells','siege_machines','pets','traps','traps2','guardians','equipment'];
        for (var fi = 0; fi < fields.length; fi++) {
            var arr = data[fields[fi]];
            if (arr && Array.isArray(arr)) {
                for (var i = 0; i < arr.length; i++) {
                    if (arr[i] && arr[i].data !== undefined) {
                        // 多座建筑取最高等级
                        var k = String(arr[i].data);
                        var lv = arr[i].lvl || 0;
                        if (map[k] === undefined || lv > map[k]) map[k] = lv;
                        // 精制台 1000097：精工形态等级 = 该形态三个模块等级之和
                        if (arr[i].data === 1000097 && arr[i].types) {
                            for (var t = 0; t < arr[i].types.length; t++) {
                                var type = arr[i].types[t];
                                if (!type || type.data === undefined) continue;
                                var sum = 0;
                                for (var md = 0; md < (type.modules || []).length; md++) sum += type.modules[md].lvl || 0;
                                var tk = String(type.data);
                                if (map[tk] === undefined || sum > map[tk]) map[tk] = sum;
                            }
                        }
                    }
                }
            }
        }
        // 国服：翻译国际服 ID → 国服 ID（导入数据可能混用两种 ID）
        if (data._server === 'cn') {
            for (var id in map) {
                if (id.startsWith('900')) { var cn = '106' + id.slice(2); if (map[cn] === undefined) map[cn] = map[id]; }
                if (id.startsWith('9300000')) { var cn = '124' + id.slice(2); if (map[cn] === undefined) map[cn] = map[id]; }
                if (id.startsWith('107')) { var cn = '161' + id.slice(3); if (map[cn] === undefined) map[cn] = map[id]; }
                if (id.startsWith('103')) { var cn = '152' + id.slice(3); if (map[cn] === undefined) map[cn] = map[id]; }
            }
        }
        return map;
    }

    // 建筑每座等级列表：{data: [lvl, lvl, ...]}（cnt 字段按座数展开，无 cnt 按 1 座）
    function buildUserLevelListMap(data) {
        var map = {};
        var fields = ['buildings', 'buildings2', 'traps', 'traps2', 'guardians'];
        for (var fi = 0; fi < fields.length; fi++) {
            var arr = data[fields[fi]];
            if (arr && Array.isArray(arr)) {
                for (var i = 0; i < arr.length; i++) {
                    if (arr[i] && arr[i].data !== undefined) {
                        var k = String(arr[i].data);
                        var lv = arr[i].lvl || 0;
                        var n = arr[i].cnt || 1;
                        if (!map[k]) map[k] = [];
                        for (var c = 0; c < n; c++) map[k].push(lv);
                        // 精制台 1000097：精工形态每座等级 = 模块等级之和
                        if (arr[i].data === 1000097 && arr[i].types) {
                            for (var t = 0; t < arr[i].types.length; t++) {
                                var type = arr[i].types[t];
                                if (!type || type.data === undefined) continue;
                                var sum = 0;
                                for (var md = 0; md < (type.modules || []).length; md++) sum += type.modules[md].lvl || 0;
                                var tk = String(type.data);
                                if (!map[tk]) map[tk] = [];
                                map[tk].push(sum);
                            }
                        }
                    }
                }
            }
        }
        if (data._server === 'cn') {
            for (var id in map) {
                if (id.startsWith('900')) { var cn = '106' + id.slice(2); (map[cn] = map[cn] || []).push.apply(map[cn], map[id]); }
                if (id.startsWith('9300000')) { var cn = '124' + id.slice(2); (map[cn] = map[cn] || []).push.apply(map[cn], map[id]); }
                if (id.startsWith('107')) { var cn = '161' + id.slice(3); (map[cn] = map[cn] || []).push.apply(map[cn], map[id]); }
                if (id.startsWith('103')) { var cn = '152' + id.slice(3); (map[cn] = map[cn] || []).push.apply(map[cn], map[id]); }
            }
        }
        return map;
    }

    // 建筑数量统计：同 data 的记录条数（cnt 字段按座数展开）= 拥有数量（地狱塔最多 3 座等）
    function buildUserCountMap(data) {
        var map = {};
        var fields = ['buildings','buildings2','traps','traps2'];
        for (var fi = 0; fi < fields.length; fi++) {
            var arr = data[fields[fi]];
            if (arr && Array.isArray(arr)) {
                for (var i = 0; i < arr.length; i++) {
                    if (arr[i] && arr[i].data !== undefined) {
                        var k = String(arr[i].data);
                        map[k] = (map[k] || 0) + (arr[i].cnt || 1);
                        // 精制台 1000097：精工形态存在（每形态 1 座）
                        if (arr[i].data === 1000097 && arr[i].types) {
                            for (var t = 0; t < arr[i].types.length; t++) {
                                var type = arr[i].types[t];
                                if (type && type.data !== undefined) {
                                    var tk = String(type.data);
                                    map[tk] = (map[tk] || 0) + 1;
                                }
                            }
                        }
                    }
                }
            }
        }
        if (data._server === 'cn') {
            for (var id in map) {
                if (id.startsWith('900')) { var cn = '106' + id.slice(2); map[cn] = (map[cn] || 0) + map[id]; }
                if (id.startsWith('9300000')) { var cn = '124' + id.slice(2); map[cn] = (map[cn] || 0) + map[id]; }
                if (id.startsWith('103')) { var cn = '152' + id.slice(3); map[cn] = (map[cn] || 0) + map[id]; }
            }
        }
        return map;
    }

    // thReq 紧凑字符串（2 位/级，"00" = 该级无大本限制）→ 数组（0 = 无限制），就地缓存
    function thReqArr(meta, id) {
        var req = meta && meta.thReq && meta.thReq[id];
        if (!req) return null;
        if (typeof req === 'string') {
            var arr = [];
            for (var i = 0; i < req.length; i += 2) {
                var v = req.substr(i, 2);
                arr.push(v === '00' ? 0 : parseInt(v, 10));
            }
            meta.thReq[id] = arr;
            return arr;
        }
        return req;
    }
    // 实体在当前大本（thLv）可达的最高等级；null = 无限制（调用方用满级）；0 = 当前大本未解锁
    function thMaxLv(meta, id, thLv) {
        var req = thReqArr(meta, id);
        if (!req || !req.length) return null;
        var max = 0;
        for (var i = 0; i < req.length; i++) {
            if (req[i] === 0 || req[i] <= thLv) max = i + 1;
            else break;
        }
        return max;
    }
    // 实体在当前大本的座数（caps 紧凑数组 [lv,count] / [lv,count,countAfterMerges]）；
    // null = 无 caps 表（调用方用全量 cap）；0 = 当前大本未解锁该建筑
    // 注意：必须取合并前座数（第二元素）——合成折算只加分子、分母不含折算，
    // 被合成消耗的建筑（如加农炮全部合成弹跳后合并后座数为 0）必须保留分母价值，
    // 否则折算分子溢出导致等级进度虚高（如全合成账号等级 100% 而时间仅 60% 的假象）
    function thCap(meta, id, thLv) {
        var caps = meta && meta.caps && meta.caps[id];
        if (!caps || !caps.length) return null;
        var best = null;
        for (var i = 0; i < caps.length; i++) {
            if (caps[i][0] <= thLv) best = caps[i];
            else break;
        }
        return best ? best[1] : 0;
    }
    // 模式感知满级：'th' 模式下返回当前大本可达等级（徽章/分母共用）；mode/thLv 显式传入，不读页面状态
    function mlv(meta, id, mode, thLv) {
        var base = meta.levels[id];
        if (mode !== 'th') return base;
        var t = thMaxLv(meta, id, thLv);
        return t !== null ? t : base;
    }

    // 座数口径进度：分母固定 = Σ(cap × 单座满级)（不含折算）；分子 = Σ(每座实际) + 合成折算（每座加 Σ 基础建筑满级）
    // 返回 { curLv, totalLv, curTm, totalTm } 原始值供合并；thLv 大本等级用于天鹰被吸收判定
    function calcInstances(ids, caps, meta, lvlList, mergeWeight, thLv, mode) {
        var curLv = 0, totalLv = 0, curTm = 0, totalTm = 0;
        var openCount = 0, maxRemain = 0;
        if (!meta) return { curLv: curLv, totalLv: totalLv, curTm: curTm, totalTm: totalTm, openCount: openCount, maxRemain: maxRemain };
        var isTh = mode === 'th';
        for (var i = 0; i < ids.length; i++) {
            var id = ids[i];
            var maxLvAll = meta.levels[id];
            if (maxLvAll === undefined) continue;   // 无源数据（精工/限时）不计入
            // 当前大本模式：满级 = 大本可达最高级；座数 = 大本解锁座数
            var maxLv = maxLvAll;
            var cap = (caps && caps[id]) || 1;
            if (isTh) {
                var tMax = thMaxLv(meta, id, thLv);
                if (tMax !== null) maxLv = tMax;
                var tCap = thCap(meta, id, thLv);
                if (tCap !== null) cap = tCap;
            }
            var cum = meta.times && meta.times[id];
            // cum[lv] = 升到 lv 级前累计：单座满级 = cum[maxLv+1]（含满级本级升级，与分子 cum[uLv+1] 同口径）
            var per = cum && maxLv > 0 ? cum[maxLv + 1 < cum.length ? maxLv + 1 : cum.length - 1] : 0;
            totalLv += cap * maxLv;
            totalTm += cap * per;
            var lvls = lvlList[id] || [];
            var w = mergeWeight && mergeWeight[id];
            var lvAdd = 0, tmAdd = 0;
            if (w) {
                for (var wi = 0; wi < w.length; wi++) {
                    var bid = w[wi][0], bn = w[wi][1];
                    var bMaxAll = meta.levels[bid];
                    if (bMaxAll === undefined) continue;
                    // 折算源满级：大本模式按当前大本可达截断（合成要求基础满级，满级即精确补偿）
                    var bMax = bMaxAll;
                    if (isTh) {
                        var bT = thMaxLv(meta, bid, thLv);
                        if (bT !== null) bMax = bT;
                    }
                    lvAdd += bMax * bn;
                    var bcum = meta.times && meta.times[bid];
                    if (bcum && bcum.length && bMax > 0) tmAdd += bcum[bMax + 1 < bcum.length ? bMax + 1 : bcum.length - 1] * bn;
                }
            }
            // 天鹰 17+ 本被大本吸收：满防分母保留、分子按满级；大本模式座数已 0（cap=0）、分子也不计。
            // 旧写法「扣分母+给满分子」净抬 7 级（合成态防御分子溢出会盖住其他实体的缺口），两模式口径一致
            if (thLv >= 17 && id === '1000031') {
                lvls = isTh ? [] : [maxLv];
                lvAdd = 0;
                tmAdd = 0;
            }
            // 数量型实体（夜世界兵营/预备营等 instances 多条，meta.instances 标记）：
            // 等级 = 数量占比（每座 1 级，totalLv 开头已加 cap×1 = 总数量）；时间 = 前 N 实例累计 / 全部实例累计
            // （times = 实例时间前缀数组；撤销开头按等级口径预加的 cap×per）
            if (meta.instances && meta.instances[id]) {
                totalTm -= cap * per;
                totalTm += cum && cum.length ? (cum[Math.min(cap, cum.length - 1)] || 0) : 0;
                curLv += lvls.length;
                if (cum && cum.length) {
                    curTm += cum[Math.min(lvls.length, cum.length - 1)] || 0;
                    // 未建实例 = 未满级个体，单件剩余 = 该实例自身的建造时间
                    for (var ik = lvls.length; ik < cap; ik++) {
                        var ik1 = Math.min(ik + 1, cum.length - 1);
                        var ik0 = Math.min(ik, cum.length - 1);
                        var istep = (cum[ik1] || 0) - (cum[ik0] || 0);
                        if (istep > 0) { openCount++; if (istep > maxRemain) maxRemain = istep; }
                    }
                }
                continue;
            }
            for (var j = 0; j < lvls.length; j++) {
                var uLv = Math.min(lvls[j], maxLv);   // 大本模式：超出上限截断
                curLv += uLv + lvAdd;
                if (cum) {
                    // cum[lv] = 升到 lv 级前的累计；当前级完成后 = cum[lv+1]（满级 = per，与分母一致）
                    var idx = uLv + 1 < cum.length ? uLv + 1 : cum.length - 1;
                    var done = cum[idx] || 0;
                    curTm += done + tmAdd;
                    // 单件剩余（2026-11-22）：合成折算 tmAdd 在 per 与 done 两侧同额，直接抵消
                    var rem = per - done;
                    if (rem > 0) { openCount++; if (rem > maxRemain) maxRemain = rem; }
                }
            }
        }
        return { curLv: curLv, totalLv: totalLv, curTm: curTm, totalTm: totalTm, openCount: openCount, maxRemain: maxRemain };
    }

    // 分类进度 = BAR_GROUPS 子分组行的合并（顶部进度条与弹窗明细共用同一份配置与同一核心计算）
    function calcCategoryProgress(cfg, lvlList, m, server, thLv, mode) {
        var curLv = 0, totalLv = 0, curTm = 0, totalTm = 0;
        var openCount = 0, maxRemain = 0;
        for (var g = 0; cfg.groups && g < cfg.groups.length; g++) {
            var grp = cfg.groups[g];
            var r = calcInstances(serverIds(grp[1], server), grp[3], m && m[grp[2]], lvlList, MERGE_WEIGHT, thLv, mode);
            curLv += r.curLv;
            totalLv += r.totalLv;
            curTm += r.curTm;
            totalTm += r.totalTm;
            openCount += r.openCount || 0;
            if ((r.maxRemain || 0) > maxRemain) maxRemain = r.maxRemain;
        }
        return {
            level: totalLv > 0 ? Math.min(curLv / totalLv * 100, 100) : 0,
            time: totalTm > 0 ? Math.min(curTm / totalTm * 100, 100) : null,
            curTm: curTm,
            totalTm: totalTm,
            openCount: openCount,
            maxRemain: maxRemain
        };
    }

    function calcSingleProgress(userMap, meta, mode, thLv) {
        if (!meta) return { level: 0, time: null, curTm: 0, totalTm: 0, openCount: 0, maxRemain: 0 };
        var curLv = 0, totalLv = 0, curTm = 0, totalTm = 0;
        var openCount = 0, maxRemain = 0;
        var isTh = mode === 'th';
        var keys = Object.keys(meta.levels);
        for (var i = 0; i < keys.length; i++) {
            var id = keys[i];
            // 分母 = 满级（大本模式按当前大本可达截断）；分子 = 账号等级 clamp
            var maxLv = meta.levels[id];
            if (isTh) {
                var tMax = thMaxLv(meta, id, thLv);
                if (tMax !== null) maxLv = tMax;
            }
            var uLv = Math.min(userMap[id] || 0, maxLv);
            curLv += uLv;
            totalLv += maxLv;
            if (meta.times && meta.times[id]) {
                var cum = meta.times[id];
                // 分子 = 当前级完成后 cum[uLv+1]、分母 = 满级 cum[maxLv+1]（与座数口径同规约）
                var done = cum.length ? (cum[uLv + 1 < cum.length ? uLv + 1 : cum.length - 1] || 0) : 0;
                var per = maxLv > 0 ? (cum[maxLv + 1 < cum.length ? maxLv + 1 : cum.length - 1] || 0) : 0;
                curTm += done;
                totalTm += per;
                var rem = per - done;
                if (rem > 0) { openCount++; if (rem > maxRemain) maxRemain = rem; }
            }
        }
        var lvPct = totalLv > 0 ? Math.min(curLv / totalLv * 100, 100) : 0;
        var tmPct = totalTm > 0 ? Math.min(curTm / totalTm * 100, 100) : null;
        return { level: lvPct, time: tmPct, curTm: curTm, totalTm: totalTm, openCount: openCount, maxRemain: maxRemain };
    }

    // 单座口径多分类合并（科技/英雄等每 id 一座的实体用）
    function combineSingle(userMap, metas, mode, thLv) {
        var curLv = 0, totalLv = 0, curTm = 0, totalTm = 0;
        var openCount = 0, maxRemain = 0;
        var isTh = mode === 'th';
        for (var i = 0; i < metas.length; i++) {
            var m = metas[i];
            if (!m) continue;
            var keys = Object.keys(m.levels);
            for (var j = 0; j < keys.length; j++) {
                var id = keys[j];
                var maxLv = m.levels[id];
                if (isTh) {
                    var tMax = thMaxLv(m, id, thLv);
                    if (tMax !== null) maxLv = tMax;
                }
                var uLv = Math.min(userMap[id] || 0, maxLv);
                curLv += uLv;
                totalLv += maxLv;
                if (m.times && m.times[id]) {
                    var cum = m.times[id];
                    // 分子 = 当前级完成后 cum[uLv+1]、分母 = 满级 cum[maxLv+1]（与座数口径同规约）
                    var done = cum.length ? (cum[uLv + 1 < cum.length ? uLv + 1 : cum.length - 1] || 0) : 0;
                    var per = maxLv > 0 ? (cum[maxLv + 1 < cum.length ? maxLv + 1 : cum.length - 1] || 0) : 0;
                    curTm += done;
                    totalTm += per;
                    var rem = per - done;
                    if (rem > 0) { openCount++; if (rem > maxRemain) maxRemain = rem; }
                }
            }
        }
        return {
            level: totalLv > 0 ? Math.min(curLv / totalLv * 100, 100) : 0,
            time: totalTm > 0 ? Math.min(curTm / totalTm * 100, 100) : null,
            curTm: curTm,
            totalTm: totalTm,
            openCount: openCount,
            maxRemain: maxRemain
        };
    }

    // 剩余时间文案：totalTm − curTm（单位：秒）→ 「X天Y时」（满级/全完成输出「0天0时」）
    // workerCount > 1 时除以工人数（英雄/防御/其他依赖工人，多工人并行消化总工时）
    // 账号升级时间折扣：总时间/已完成/剩余统一 ×(1-折扣%)（分子分母同乘，百分比不变）
    function fmtRemainSecs(sec) {
        sec = Math.max(0, Math.round(sec));
        var days = Math.floor(sec / 86400);
        var hours = Math.round((sec % 86400) / 3600);
        if (hours === 24) { days += 1; hours = 0; }
        return days + '天' + hours + '时';
    }
    function formatRemainTime(totalTm, curTm, workerCount) {
        var factor = 1 - CocTool.durationSearch.getCurrentDiscount() / 100;
        var sec = Math.max(0, Math.round((totalTm - curTm) * factor));
        if (workerCount > 1) sec = Math.round(sec / workerCount);
        return fmtRemainSecs(sec);
    }
    // 工人并行口径（2026-11-22 用户拍板）：未满级个体数 ≤ 工人数 → 取最长单件剩余；否则总剩余 ÷ 工人数
    function formatWorkerRemain(p, workerCount) {
        var factor = 1 - CocTool.durationSearch.getCurrentDiscount() / 100;
        var sec;
        if (workerCount > 0 && p.openCount > 0 && p.openCount <= workerCount) {
            sec = Math.round((p.maxRemain || 0) * factor);
        } else {
            sec = Math.max(0, Math.round((p.totalTm - p.curTm) * factor));
            if (workerCount > 1) sec = Math.round(sec / workerCount);
        }
        return fmtRemainSecs(sec);
    }

    CocTool.overviewDetailCalc = Object.freeze({
        serverIds: serverIds,
        buildUserLevelMap: buildUserLevelMap,
        buildUserLevelListMap: buildUserLevelListMap,
        buildUserCountMap: buildUserCountMap,
        thReqArr: thReqArr,
        thMaxLv: thMaxLv,
        thCap: thCap,
        mlv: mlv,
        calcInstances: calcInstances,
        calcCategoryProgress: calcCategoryProgress,
        calcSingleProgress: calcSingleProgress,
        combineSingle: combineSingle,
        fmtRemainSecs: fmtRemainSecs,
        formatRemainTime: formatRemainTime,
        formatWorkerRemain: formatWorkerRemain
    });
})(window);
