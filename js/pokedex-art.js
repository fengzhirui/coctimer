(function (global) {
    'use strict';

    const CocTool = global.CocTool;
    if (!CocTool) {
        throw new Error('pokedex-art.js requires core.js');
    }

    // ---------- 展图（基本属性海报 / 等级属性等级图） ----------
    // 图片不打包进 APK：线上读独立图片通道 https://coctool.top/game-images/（与 JSON 发布通道分开）；
    // 本地 127.0.0.1/localhost 调试先用仓库里的整理期素材。未收录 → 虚线方框占位，不阻塞渲染。
    // 2026-11-22 从 pokedex.js 拆出（模块接近 100KB 硬线），只负责两张卡的展图。
    const SERVER_IMAGE_BASE = 'https://coctool.top/game-images';
    function imageCandidates(rel) {
        // 素材已上传云端 /game-images/（2026-11-22）：线上/App 只走云端；本地开发服务器保留本地候选（整理期预览）
        const remote = SERVER_IMAGE_BASE + '/' + rel;
        const dev = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
        if (dev) {
            // 调试服务器把 /game-data-normalized 挂在站点根；file:// 直接开 assets/index.html 时要向上 4 层到仓库根
            return ['game-data-normalized/images/' + rel, '../../../../game-data-normalized/images/' + rel, remote];
        }
        return [remote];
    }
    // 展图能力（按图鉴目录区分；用户 2026-11-21 口径）：
    //   建筑类没有海报（基本属性卡不占展图位），等级图直接复用现成的建筑等级图标；
    //   装备没有等级外观（等级属性卡不占展图位），海报直接复用包内现成的装备图标（不复制到云端素材树）；
    //   法术/英雄没有等级外观；其余（兵种/攻城/英雄/战宠/守卫/夜世界兵种）走 images 素材树，未收录先占位。
    const BUILDING_ART_DIRS = {
        'home/defense': 1, 'home/trap': 1, 'home/resource': 1, 'home/army': 1, 'home/other': 1,
        'home/wall': 1, 'home/town-hall': 1, 'home/research': 1, 'home/crafted-defense': 1,
        'builder/defense': 1, 'builder/trap': 1, 'builder/resource': 1, 'builder/army': 1,
        'builder/other': 1, 'builder/wall': 1, 'builder/builder-hall': 1
    };
    // 海报直接复用包内图标（不复制到 images 素材树）的分类：装备 / 法术
    const ICON_POSTER_DIRS = { 'home/hero-equipment': 'equipment', 'home/spell': 'lab' };
    // 小队兵种（4000195-4000206）：等级图待确认，先按法术方式处理（包内 lab 图标 + 两行最小高度）
    const SQUAD_IDS = {};
    for (let i = 4000195; i <= 4000206; i++) SQUAD_IDS[i] = 1;
    const NO_LEVEL_ART = { 'home/hero': 1, 'builder/hero': 1, 'home/pet': 1, 'home/guardian': 1, 'home/spell': 1, 'home/hero-equipment': 1 };
    function artCaps(entity) {
        if (!entity || !entity.base || !entity.category) return { poster:false, level:false };
        // 超级兵种：各等级外观相同，只放展示图（等级卡不占展图位）
        if (String(entity.id || '').indexOf('SUPER_') === 0) return { poster:true, level:false };
        const rel = entity.base + '/' + entity.category;
        // 助手类（124…，炼金术士/探矿者）不是建筑：有海报、没有等级外观
        if (rel === 'home/other' && String(entity.id || '').indexOf('124') === 0) return { poster: true, level: false };
        if (BUILDING_ART_DIRS[rel]) return { poster: false, level: 'icon' };
        // 法术/小队：复用包内图标；基本属性少，允许展图把卡片撑到两行高
        if (rel === 'home/spell') return { poster: 'icon', iconDir: 'lab', level: false, minRows: 2 };
        if (rel === 'home/troop' && SQUAD_IDS[Number(entity.id)]) return { poster: 'icon', iconDir: 'lab', level: false, minRows: 2 };
        if (ICON_POSTER_DIRS[rel]) return { poster: 'icon', iconDir: ICON_POSTER_DIRS[rel], level: false };
        if (NO_LEVEL_ART[rel]) return { poster: true, level: false };
        return { poster: true, level: 'cloud' };
    }
    // 实体图片目录 = base/category/双服归一 ID（超级兵种按官方超级形态 ID；无目录实体返回 null）
    function artBase(entity) {
        if (!entity) return null;
        const raw = String(entity.id || '');
        if (!entity.base || !entity.category) return null;
        // 超级兵种实体（SUPER_<本体ID>）的展示图按官方超级形态 ID 存（同 img/icons/lab 的命名）
        let cid;
        if (raw.indexOf('SUPER_') === 0) {
            const baseId = raw.slice(6);
            cid = (CocTool.names && CocTool.names.SUPER_IDS) ? CocTool.names.SUPER_IDS[baseId] : null;
            if (!cid) return null;
        } else {
            cid = (CocTool.names && CocTool.names.canonicalId) ? CocTool.names.canonicalId(raw) : raw;
        }
        return entity.base + '/' + entity.category + '/' + cid;
    }
    function artVisible(box, on) {
        if (!box) return;
        box.style.display = on ? '' : 'none';
        if (!on) { box.innerHTML = ''; box._artRel = null; }
    }
    // key 用于去重（同一张图不重复请求）；urls 为候选链，全部失败落虚线占位
    function renderArt(box, key, urls, scCount) {
        if (!box || box._artRel === key) return;
        box._artRel = key;
        if (!key || !urls || !urls.length) { box.innerHTML = '<div class="pdx-art-ph"></div>'; return; }
        box.innerHTML = '<img class="pdx-art-img" alt="">' + scBadgeHtml(scCount);
        const img = box.firstChild;
        let i = 0;
        img.onerror = function () {
            i++;
            if (i < urls.length) { img.src = urls[i]; return; }
            box.innerHTML = '<div class="pdx-art-ph"></div>';
        };
        img.src = urls[0];
    }
    // 充能角标（与进度页升级卡片同款）：充能1 = 1 个闪电，充能2 = 2 个闪电
    function scBadgeHtml(n) {
        n = Number(n) || 0;
        if (!n) return '';
        let imgs = '';
        for (let i = 0; i < n; i++) imgs += '<img src="img/icons/Icon_Supercharge.webp" alt="">';
        return '<span class="pdx-art-sc">' + imgs + '</span>';
    }
    function updateBasicArt(entity) {
        const box = document.getElementById('pokedex-basic-art');
        if (!box) return;
        const caps = artCaps(entity);
        box.classList.toggle('art-icon', caps.poster === 'icon');
        // 法术：展图允许把基本属性卡撑到两行高（图标由 .sec-body 的 min-height 决定）
        if (box.parentElement) box.parentElement.classList.toggle('art-min-2rows', caps.minRows === 2);
        artVisible(box, !!caps.poster);
        if (!caps.poster) return;
        if (caps.poster === 'icon') {
            // 包内现成图标（装备/法术/小队）：不复制到 images 素材树，避免同一张图和游戏图标两处维护
            const raw = String((entity && entity.id) || '');
            const cid = (CocTool.names && CocTool.names.canonicalId) ? CocTool.names.canonicalId(raw) : raw;
            const dir = caps.iconDir || ICON_POSTER_DIRS[entity.base + '/' + entity.category] || 'equipment';
            renderArt(box, 'icon:' + dir + '/' + cid, ['img/icons/' + dir + '/' + cid + '.webp']);
            return;
        }
        const base = artBase(entity);
        renderArt(box, base ? base + '/poster.webp' : null,
            base ? imageCandidates(base + '/poster.webp') : []);
    }
    // 充能条目识别：stats.supercharge = true；序号按实体 levels 里的出现顺序（充能1 → 1 个闪电）
    function superchargeOrdinal(levels, lv) {
        if (!lv || !lv.stats || !lv.stats.supercharge) return 0;
        let n = 0;
        for (let i = 0; i < (levels || []).length; i++) {
            const x = levels[i];
            if (x.stats && x.stats.supercharge) n++;
            if (x === lv) return n;
        }
        return 1;
    }
    // 实体本体（非充能）最高等级：充能条目统一用满级图 + 闪电角标（不回退到低级外观）
    function maxBaseLevel(levels) {
        let max = 0;
        (levels || []).forEach(x => {
            if (!(x.stats && x.stats.supercharge) && (x.level || 0) > max) max = x.level;
        });
        return max;
    }
    // entity = 当前实体；ability = 当前形态 tab（有值时不借本体等级图）
    function updateLevelArt(lv, entity, ability) {
        const box = document.getElementById('pokedex-level-art');
        if (!box) return;
        const caps = artCaps(entity);
        // 形态 tab（超级兵种/召唤物/精工模块）的等级区间与本体等级图不对应：不借用本体图
        const lvNo = lv && lv.level;
        const usable = !!caps.level && !ability && lvNo !== undefined;
        artVisible(box, usable);
        if (!usable) return;
        // 充能等级：各阶段外观相同 → 用本体满级图 + 闪电角标（充能1=1、充能2=2）
        const levels = (entity && entity.levels) || [];
        const sc = superchargeOrdinal(levels, lv);
        const baseMax = sc ? maxBaseLevel(levels) : 0;
        const artLv = sc && baseMax ? baseMax : lvNo;
        if (caps.level === 'icon') {
            // 建筑类：复用 APK 内现成的建筑等级图标（缺该级时回退无等级图标）
            const raw = String((entity && entity.id) || '');
            const cid = (CocTool.names && CocTool.names.canonicalId) ? CocTool.names.canonicalId(raw) : raw;
            const dir = entity.base === 'builder' ? 'buildings2' : 'buildings';
            renderArt(box, 'icon:' + dir + '/' + cid + '/' + artLv + (sc ? ':sc' + sc : ''), [
                'img/icons/' + dir + '/' + cid + '_' + artLv + '.webp',
                'img/icons/' + dir + '/' + cid + '.webp'
            ], sc);
            return;
        }
        const base = artBase(entity);
        renderArt(box, base ? base + '/level-' + artLv + '.webp' + (sc ? ':sc' + sc : '') : null,
            base ? imageCandidates(base + '/level-' + artLv + '.webp') : [], sc);
    }

    CocTool.pokedexArt = Object.freeze({ updateBasicArt, updateLevelArt });
})(window);
