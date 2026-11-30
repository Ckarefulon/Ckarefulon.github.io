/*
 * 蓝牙跨页续连（壳侧 `CkApp.bluetooth.session` 的站点薄封装）
 * ---------------------------------------------------------------------------
 * 背景：站内换页 = 换文档，页面里的 `GiikerCube` / `CubeSmartCube` 全没了，
 * 但 App 壳里那条原生 GATT 链路没断（壳的 BLE 桥挂在原生插件上，换文档只清
 * JS 监听）。壳会把「刚才连的是哪台」记在 localStorage，并在下一个魔方页
 * 载入时告诉我们「可以接回去了」——接的方式就是**调本页自己的连接函数**，
 * 所以页面 UI（按钮文字、状态点、设备名）全都走原本那条路，不会出现
 * 「明明连着却显示未连接」。
 *
 * 用法（只在页面自己的蓝牙初始化完、连接函数已就绪时调一次）：
 *
 *     if (window.CkBleResume) { CkBleResume.attach(connect); }
 *
 * 约定：
 *   · 只有壳里、且本页在魔方区（/Cube/ 下的工具页）、且会话还没过期时才会回调；
 *   · 浏览器里（没有壳 / 老版本 APK）永远静默 —— 这里不许报错、不许阻塞页面；
 *   · 壳里的 polyfill 会跳过设备选择器直接返回上次那台设备，所以 connect()
 *     看起来是「秒连」，用户可以当它是自动完成的。
 */
(function (root) {
	'use strict';

	var WAIT_MS = 2500;   // 等壳的运行时挂上来（老 APK 没有 session，不要一直挂着监听）

	function session() {
		var app = root.CkApp;
		var bt = app && app.bluetooth;
		return (bt && bt.session) || null;
	}

	/** 壳运行时可能在页面脚本之后才 exposeApi，等一会儿再问 */
	function whenReady(cb) {
		var s = session();
		if (s) { cb(s); return; }

		var done = false;
		function finish(api) {
			if (done) { return; }
			done = true;
			root.removeEventListener('ckapp:ready', onReady);
			root.clearTimeout(timer);
			if (api) { cb(api); }
		}
		function onReady() { finish(session()); }
		root.addEventListener('ckapp:ready', onReady);
		var timer = root.setTimeout(function () { finish(null); }, WAIT_MS);
	}

	var api = {
		/** 壳里的跨页会话能力在不在（调试/降级判断用） */
		available: function () { return !!session(); },

		/**
		 * 注册「按用户点击连接」的那条路径。
		 * @param {Function} connectFn 页面自己的连接函数（返回 Promise 更好）
		 */
		attach: function (connectFn) {
			if (typeof connectFn !== 'function') { return; }
			whenReady(function (s) {
				try {
					s.attach(connectFn);
				} catch (e) {
					console.warn('[CkBleResume] attach 失败', e);
				}
			});
		},

		/** 本页是否会被自动接续（想在连接前先改文案时用） */
		willResume: function () {
			var s = session();
			try { return !!(s && s.willResume && s.willResume()); } catch (e) { return false; }
		},

		/** 会话快照（调试用） */
		snapshot: function () {
			var s = session();
			try { return s && s.snapshot ? s.snapshot() : null; } catch (e) { return null; }
		}
	};

	root.CkBleResume = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
