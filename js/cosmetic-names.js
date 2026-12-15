// 装扮（Cosmetics）名称映射统一入口（2026-12-09 预备）。
// 后续账号详情页「皮肤」tab 改为「装扮」，下分四支：皮肤 / 场景 / 装饰物 / 障碍物。
// 本文件不存数据，只提供统一分类与名称查询，底层分别委托：
//   skins     -> skin-names.js（英雄皮肤）
//   sceneries -> home-skin-names.js（村庄场景）
//   decos     -> obstacle-deco-names.js（装饰物）
//   obstacles -> obstacle-deco-names.js（障碍物）
// 现有各映射表的 API 不变；新页面只需依赖本入口即可按四支遍历。
(function (global) {
    'use strict';
    const CocTool = global.CocTool = global.CocTool || {};
    const CATEGORIES = [
        { key: 'skins', label: '皮肤' },
        { key: 'sceneries', label: '场景' },
        { key: 'decos', label: '装饰物' },
        { key: 'obstacles', label: '障碍物' }
    ];
    CocTool.cosmeticNames = {
        categories: CATEGORIES,
        // category: 'skins' | 'sceneries' | 'decos' | 'obstacles'
        getName: function (server, category, id) {
            if (category === 'skins' && CocTool.skinNames) return CocTool.skinNames.getName(server, id);
            if (category === 'sceneries' && CocTool.homeSkinNames) return CocTool.homeSkinNames.getName(server, id);
            if ((category === 'decos' || category === 'obstacles') && CocTool.obstacleDecoNames) {
                return CocTool.obstacleDecoNames.getName(server, category, id);
            }
            return '';
        },
        getLabel: function (category) {
            for (let i = 0; i < CATEGORIES.length; i++) {
                if (CATEGORIES[i].key === category) return CATEGORIES[i].label;
            }
            return '';
        }
    };
})(window);
