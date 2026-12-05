/* Cross 训练 · 页面逻辑 */
(function () {
	'use strict';

	var E = window.CrossEngine;
	var MOVES = E.MOVE_NAMES;
	var COLOR_NAME = { 0: '白', 1: '红', 2: '绿', 3: '黄', 4: '橙', 5: '蓝' };
	var FACE_NAME = { 0: '上面', 1: '右面', 2: '前面', 3: '下面', 4: '左面', 5: '后面' };
	var SETTINGS_KEY = 'crossTrainerSettings';

	var el = {};
	var state = {
		colorFace: 0,
		steps: 5,
		puzzle: null,
		userMoves: [],
		allMoves: [],
		phase: 'solve',      // scramble = 正在打乱；solve = 正在做十字
		scrambleProgress: 0, // 已确认完成的打乱步数
			revealed: {},        // 手动点开的解法
		done: {},            // 已完成的解法
		hinted: {},          // 完成时已处于显示状态的解法（紫色，不算成功）
		scrambleStore: null, // 打乱公式动态视图的记账对象（算法在 /Cube/assets/scramble/）
		connected: false,
		deviceName: '',
		lastPrevMoves: [],
		ignoreMoves: true,
		realFacelets: null,   // 硬件上报的真实状态（权威），未连接时为 null
		pendingRealSync: false, // 连上后等待首次真实状态，拿到即按当前状态重新出题
		drift: 0              // 真实状态与推演连续不符的次数
	};

	function $(id) { return document.getElementById(id); }
	function crossFace() { return state.colorFace; }
	/* 是否完全还原（所有贴片归位） */
	function isSolvedState(f) {
		for (var i = 0; i < f.length; i++) { if (f[i] !== i) { return false; } }
		return true;
	}
	function sameFacelets(a, b) {
		if (!a || !b || a.length !== b.length) { return false; }
		for (var i = 0; i < a.length; i++) { if (a[i] !== b[i]) { return false; } }
		return true;
	}
	/* 真实状态可用时它才是权威；否则按虚拟推演 */
	function realState() {
		return (state.connected && state.realFacelets) ? state.realFacelets : null;
	}

	/* ---------------- 设置 ---------------- */
	function loadSettings() {
		try {
			var raw = localStorage.getItem(SETTINGS_KEY);
			if (raw) {
				var s = JSON.parse(raw);
				if (typeof s.colorFace === 'number') { state.colorFace = s.colorFace; }
				if (typeof s.steps === 'number') { state.steps = s.steps; }
			}
		} catch (e) { /* ignore */ }
		// URL 参数优先：?color=0-5&steps=1-8
		try {
			var q = new URLSearchParams(location.search);
			if (q.has('color')) { state.colorFace = Math.max(0, Math.min(5, Number(q.get('color')) || 0)); }
			if (q.has('steps')) { state.steps = Math.max(1, Math.min(8, Number(q.get('steps')) || 5)); }
		} catch (e) { /* ignore */ }
	}
	function saveSettings() {
		try {
			localStorage.setItem(SETTINGS_KEY, JSON.stringify({
				colorFace: state.colorFace, steps: state.steps
			}));
		} catch (e) { /* ignore */ }
	}

	/* ---------------- 渲染：设置区 ---------------- */
	function buildPickers() {
		var cp = el.colorPicker;
		cp.innerHTML = '';
		[0, 1, 2, 3, 4, 5].forEach(function (c) {
			var b = document.createElement('button');
			b.type = 'button';
			b.className = 'swatch';
			b.dataset.color = c;
			b.title = COLOR_NAME[c] + '色十字';
			b.setAttribute('aria-label', COLOR_NAME[c] + '色十字');
			b.addEventListener('click', function () {
				state.colorFace = c;
				syncPickers();
				saveSettings();
				newPuzzle();
			});
			cp.appendChild(b);
		});

		var sp = el.stepsPicker;
		sp.innerHTML = '';
		for (var i = 1; i <= 8; i++) {
			(function (n) {
				var b = document.createElement('button');
				b.type = 'button';
				b.className = 'stepChip';
				b.textContent = n;
				b.dataset.step = n;
				b.addEventListener('click', function () {
					state.steps = n;
					syncPickers();
					saveSettings();
					newPuzzle();
				});
				sp.appendChild(b);
			})(i);
		}
	}

	function syncPickers() {
		Array.prototype.forEach.call(el.colorPicker.children, function (b) {
			b.classList.toggle('isActive', Number(b.dataset.color) === state.colorFace);
		});
		Array.prototype.forEach.call(el.stepsPicker.children, function (b) {
			b.classList.toggle('isActive', Number(b.dataset.step) === state.steps);
		});
		el.crossTargetHint.textContent = '目标：' + COLOR_NAME[state.colorFace] + '十字';
	}

	/* ---------------- 魔方展开图（结构与样式在 Cube/cube-net/，各页公用） ---------------- */
	function buildCubeNet() {
		window.CubeNet.build(el.cubeNet);
	}

	function renderCubeNet(facelets) {
		if (!facelets) { return; }
		el.cubeTitle.textContent = (state.connected && state.phase === 'scramble') ? '打乱中 · 实时状态' : '打乱后状态';
		window.CubeNet.render(el.cubeNet, facelets, {
			faceIndex: E.FACE_INDEX,
			colorOfFace: E.COLOR_OF_FACE
		});
	}

	/* ---------------- 生成题目 ---------------- */
	function newPuzzle() {
		var t0 = performance.now();
		/* 只有拿到蓝牙真实状态才能「从当前状态」出题；否则无从得知魔方实况，按复原态生成 */
		var real = realState();
		var cur = real || currentFacelets();
		var fromCurrent = !!real && !isSolvedState(real);
		var p = fromCurrent
			? E.generateFrom(cur, state.colorFace, crossFace(), state.steps, Math.random, { limit: 1200 })
			: E.generate(state.colorFace, crossFace(), state.steps, Math.random, { limit: 1200 });
		if (!p) {
			el.scrambleText.textContent = '生成失败，请重试';
			return;
		}
		state.puzzle = p;
		state.userMoves = [];
		state.allMoves = [];
		state.scrambleProgress = 0;
		state.revealed = {};
		state.done = {};
		state.hinted = {};
		state.scrambleStore = null;
		recState.currentId = null;
		state.phase = state.connected ? 'scramble' : 'solve';
		state.lastPrevMoves = [];
		el.revealAll.dataset.all = '';
		el.revealAll.textContent = '看答案';
		el.solCount.textContent = '（' + p.solutions.length + ' 条 · ' + p.steps + ' 步）';
		renderScrambleSteps();
		el.scrambleMeta.textContent = p.scramble.length + ' 步打乱 · ' +
			(performance.now() - t0).toFixed(0) + 'ms' + (fromCurrent ? ' · 从当前状态' : '');
		renderSolutions();
		renderMoves();
		renderCubeNet(currentFacelets());
		if (el.cubePopWrap.classList.contains('isPinned')) { positionCubePop(); }
		updatePhaseChip();
		el.matchInfo.textContent = '';
		/* 判定链（XC大师规则吸收）：难度徽章 + 清掉上一题的 Optimal 徽章 */
		if (window.CrossJudge) {
			window.CrossJudge.clearSolved();
			window.CrossJudge.onPuzzle(p, state.colorFace, crossFace());
		}
	}

	/* ---------------- 打乱公式动态视图 ----------------
	 * 这一整块（算法 + HTML + 三态配色）就是公用功能块 /Cube/assets/scramble/，
	 * 与 Analyzer 共用同一份，避免两处漂移；样式也由它自带的 scramble.css 决定。
	 * 这里只负责：把本页的整数转动转成记号喂进去。
	 */

	function computeScrambleView() {
		var p = state.puzzle;
		if (!p) { return { items: [], progress: 0, correcting: false, done: false }; }
		if (!state.scrambleStore) { state.scrambleStore = {}; }
		return ScrambleView.compute({
			observed: state.allMoves.map(function (m) { return MOVES[m]; }),
			target: p.scramble.map(function (m) { return MOVES[m]; }),
			store: state.scrambleStore,
			fixMode: 'exact'
		});
	}

	function renderScrambleSteps() {
		var p = state.puzzle;
		if (!p) { return; }
		var texts = p.scramble.map(function (m) { return MOVES[m]; });
		if (!(state.connected && state.phase === 'scramble')) {
			/* 非打乱阶段：打乱完成保持半透明，其余（手动模式）中性 */
			var allDone = state.connected && state.scrambleProgress === p.scramble.length;
			ScrambleView.renderMoves(el.scrambleText, texts, { allDone: allDone });
			return;
		}
		ScrambleView.render(el.scrambleText, computeScrambleView());
	}

	/* 渐进识别打乱进度：完成即切换到做题阶段 */
	function updateScrambleProgress() {
		var p = state.puzzle;
		if (!p || state.phase !== 'scramble') { return; }
		var view = computeScrambleView();
		state.scrambleProgress = view.progress;
		if (view.done) {
			state.phase = 'solve';
			state.userMoves = [];
			adoptRealAsScrambled();
			ensureRecord();  // 打乱成功即计入记录（可能 0 条做对）
			renderMoves();
			flash(el.phaseChip);
		}
	}

	/* 以真实状态为准重算解法：蓝牙漏步/错位导致与预期打乱态不符时，
	   直接把魔方实际状态当作「打乱后状态」，保证给出的解法真能做出十字 */
	function adoptRealAsScrambled() {
		var p = state.puzzle;
		var real = realState();
		if (!p || !real) { return false; }
		if (sameFacelets(real, p.scrambleFacelets)) { return false; }
		var rebuilt = E.rebuildSolutions(real, state.colorFace, crossFace(), 1200);
		p.scrambleFacelets = real;
		p.steps = rebuilt.steps;
		p.solutions = rebuilt.solutions;
		p.solutionTexts = rebuilt.solutionTexts;
		p.stateCode = rebuilt.stateCode;
		state.userMoves = [];
		state.revealed = {};
		state.done = {};
		state.hinted = {};
		state.scrambleStore = null;
		recState.currentId = null;
		el.revealAll.dataset.all = '';
		el.revealAll.textContent = '看答案';
		el.solCount.textContent = '（' + p.solutions.length + ' 条 · ' + p.steps + ' 步）';
		renderSolutions();
		el.matchInfo.textContent = p.steps > 0
			? '已按魔方实际状态更新解法（' + p.steps + ' 步）'
			: '魔方当前已完成十字，无需再解';
		/* 状态换了，难度徽章按实际状态重算；上一轮做答作废，Optimal 徽章清掉 */
		if (window.CrossJudge) {
			window.CrossJudge.clearSolved();
			window.CrossJudge.onPuzzle(p, state.colorFace, crossFace());
		}
		return true;
	}

	function currentFacelets() {
		var real = realState();
		if (real) { return real; }
		var p = state.puzzle;
		if (!p) { return E.solvedFacelets(); }
		if (state.phase === 'scramble') {
			/* 打乱阶段的实时状态 = 本题起点（可能非复原态）+ 已做转动 */
			var base = p.baseFacelets || E.solvedFacelets();
			return E.applyFaceletMoves(base, state.allMoves);
		}
		return E.applyFaceletMoves(p.scrambleFacelets, state.userMoves);
	}

	/* ---------------- 解法列表 ---------------- */
	function renderSolutions() {
		var p = state.puzzle;
		var box = el.solutions;
		box.innerHTML = '';
		if (!p) { return; }
		var maxRender = 240;
		var list = p.solutionTexts;
		for (var i = 0; i < Math.min(list.length, maxRender); i++) {
			(function (idx) {
				var item = document.createElement('div');
				item.className = 'solItem';
				item.textContent = list[idx];
				item.dataset.index = idx;
				if (state.done[idx]) { item.classList.add(state.hinted[idx] ? 'isHinted' : 'isDone'); }
				else if (state.revealed[idx]) { item.classList.add('isRevealed'); }
				item.addEventListener('click', function () {
					if (state.done[idx]) { return; }
					state.revealed[idx] = !state.revealed[idx];
					item.classList.toggle('isRevealed', !!state.revealed[idx]);
				});
				box.appendChild(item);
			})(i);
		}
		if (list.length > maxRender) {
			var more = document.createElement('div');
			more.className = 'solMore';
			more.textContent = '仅显示前 ' + maxRender + ' 条，共 ' + list.length + ' 条。';
			box.appendChild(more);
		}
	}

	function markSolutionDone(idx, hinted) {
		if (state.done[idx]) { return; }
		state.done[idx] = true;
		if (hinted) { state.hinted[idx] = true; }
		var cls = hinted ? 'isHinted' : 'isDone';
		var items = el.solutions.querySelectorAll('.solItem');
		for (var i = 0; i < items.length; i++) {
			if (Number(items[i].dataset.index) === idx) {
				items[i].classList.add(cls);
				items[i].scrollIntoView({ block: 'nearest' });
			}
		}
	}

	/* ---------------- 用户转动 ---------------- */
	/* 真实状态与推演不符（漏步、中途手动改动）：连续两次确认后按实际状态重算解法 */
	function checkDrift() {
		var p = state.puzzle, real = realState();
		if (!p || !real) { state.drift = 0; return false; }
		if (sameFacelets(real, E.applyFaceletMoves(p.scrambleFacelets, state.userMoves))) {
			state.drift = 0;
			return false;
		}
		state.drift = (state.drift || 0) + 1;
		if (state.drift < 2) { return false; }
		state.drift = 0;
		return adoptRealAsScrambled();
	}

	function addUserMove(m) {
		state.userMoves.push(m);
		if (checkDrift()) {
			renderMoves();
			return;
		}
		evaluate();
	}

	function addRawMove(m) {
		if (state.phase === 'scramble') {
			state.allMoves.push(m);
			updateScrambleProgress();
			renderScrambleSteps();
			updatePhaseChip();
		} else {
			addUserMove(m);
		}
		renderCubeNet(currentFacelets());
		syncRecordCubeMove(m);
	}

	function evaluate() {
		var p = state.puzzle;
		if (!p) { return; }
		var simp = E.simplifyMoves(state.userMoves);
		var text = E.movesToText(simp);
		var hit = -1;
		for (var i = 0; i < p.solutionTexts.length; i++) {
			if (p.solutionTexts[i] === text) { hit = i; break; }
		}
		/* 十字是否已做通（命中展示解法，或状态上已完成）——Optimal 徽章与兜底提示共用 */
		var crossDone = hit >= 0 || E.isCrossDone(currentFacelets(), state.colorFace, crossFace());
		if (hit >= 0) {
			/* 完成时该解法已处于显示状态 → 紫色标记，记录里算普通未完成解法 */
			var wasRevealed = !!state.revealed[hit];
			markSolutionDone(hit, wasRevealed);
			markRecordResult(p.solutionTexts[hit], wasRevealed);
		}
		// 兜底：步数相同且十字已完成（解法过多被截断时）
		if (hit < 0 && simp.length === state.steps && crossDone) {
			el.matchInfo.textContent = '已完成十字（' + text + '），这条不在展示的前若干条里。';
		} else if (hit >= 0) {
			el.matchInfo.textContent = '命中解法 #' + (hit + 1) + '：' + text;
		} else {
			el.matchInfo.textContent = '';
		}
		/* Optimal / Optimal +n 徽章（XC大师完成判定）：做通即评，未命中展示列表也算 */
		if (window.CrossJudge) {
			if (crossDone) { window.CrossJudge.onSolved(simp.length, p, state.colorFace, crossFace()); }
			else { window.CrossJudge.clearSolved(); }
		}
		renderMoves();
	}

	function renderMoves() {
		var simp = E.simplifyMoves(state.userMoves);
		/* 已做序列直接写进输入框（正在输入时不打断） */
		if (document.activeElement !== el.moveInput) {
			el.moveInput.value = simp.length ? E.movesToText(simp) : '';
		}
		/* 撤销序列：与打乱相同的逐词格式 */
		var undo = E.invertMoves(simp);
		if (!undo.length) {
			el.undoMoves.innerHTML = simp.length ? '（已全部抵消）' : '—';
			return;
		}
		var html = '';
		for (var i = 0; i < undo.length; i++) {
			html += '<span class="undoStep">' + MOVES[undo[i]] + '</span>';
		}
		el.undoMoves.innerHTML = html;
	}

	function updatePhaseChip() {
		var chip = el.phaseChip;
		if (!state.connected) {
			chip.dataset.phase = 'solve';
			chip.textContent = '手动模式';
			chip.style.cursor = 'default';
			return;
		}
		chip.dataset.phase = state.phase;
		if (state.phase === 'scramble') {
			var view = computeScrambleView();
			var total = state.puzzle ? state.puzzle.scramble.length : 0;
			chip.textContent = view.correcting
				? '打乱中 · 修正偏差'
				: '打乱 ' + view.progress + '/' + total;
		} else {
			chip.textContent = '做十字中';
		}
		chip.style.cursor = 'pointer';
	}

	function flash(node) {
		node.animate && node.animate(
			[{ opacity: 0.25 }, { opacity: 1 }],
			{ duration: 420, easing: 'ease-out' }
		);
	}

	/* ---------------- 蓝牙 ---------------- */
	function setBtStatus(text, kind) {
		el.btStatus.textContent = text;
		el.btDot.dataset.state = kind || 'off';
	}

	/* 断开清理：硬件掉线（事件回调）与主动断开共用。
	   注意 GiikerCube.stop() 会先摘掉 gattserverdisconnected 监听再断开，
	   事件回调不会派发 → 主动断开必须手动调这里 */
	function handleBtDisconnected() {
		state.connected = false;
		state.phase = 'solve';
		state.realFacelets = null;
		state.pendingRealSync = false;
		el.connectBtn.textContent = '连接魔方';
		el.connectBtn.classList.remove('isActive');
		setBtStatus('已断开', 'off');
		updatePhaseChip();
	}

	function initBluetooth() {
		if (!window.GiikerCube) {
			// 硬件脚本尚未就绪时等 load 事件再试一次
			window.addEventListener('load', function () {
				window.setTimeout(initBluetooth, 0);
			});
			if (document.readyState === 'complete') {
				setBtStatus('蓝牙模块未加载', 'err');
				el.connectBtn.disabled = true;
			}
			return;
		}
		if (el.connectBtn.disabled && !state.connected) { el.connectBtn.disabled = false; }
		/* 状态重置按钮（Cube 公用功能块）：本函数在硬件脚本晚到时会重试，挂载只做一次 */
		if (window.CubeStateReset && !state.stateResetMounted) {
			var resetMount = document.getElementById('stateResetMount');
			if (resetMount) {
				state.stateResetMounted = true;
				CubeStateReset.mount(resetMount, { onStatus: function (text) { el.btStatus.textContent = text; } });
			}
		}
		window.GiikerCube.setCallback(onCubeCallback);
		window.GiikerCube.setEventCallback(function (info) {
			if (info === 'disconnect') { handleBtDisconnected(); }
		});
		if (!navigator.bluetooth) {
			setBtStatus('当前环境不支持 Web Bluetooth', 'err');
			el.connectBtn.disabled = true;
		}
		/* 壳里刚在别的魔方页连过魔方：本页自动接回去（原生链路没断，跳过设备选择器） */
		if (window.CkBleResume) { window.CkBleResume.attach(connect); }
	}

	function connect() {
		if (!window.GiikerCube) { return; }
		if (state.connected) {
			window.GiikerCube.stop();
			handleBtDisconnected(); /* stop() 不派发 disconnect 事件，必须手动清理 */
			return;
		}
		el.connectBtn.disabled = true;
		setBtStatus('等待选择设备…', 'off');
		state.ignoreMoves = true;
		state.lastPrevMoves = [];
		/* 必须提前：连接成功后硬件 readValue 的状态回调可能先于 init() 的 then 到达，
		   若到时 pendingRealSync/connected 还没置位，「重新出题」会推迟到转第一下才发生 */
		state.pendingRealSync = true;
		state.connected = true;
		window.GiikerCube.init().then(function () {
			state.allMoves = [];
			state.scrambleProgress = 0;
			state.phase = state.puzzle ? 'scramble' : 'solve';
			el.connectBtn.textContent = '断开';
			el.connectBtn.classList.add('isActive');
			el.connectBtn.disabled = false;
			setBtStatus('已连接' + (state.deviceName ? ' · ' + state.deviceName : ''), 'on');
			window.setTimeout(function () { state.ignoreMoves = false; }, 300);
			renderScrambleSteps();
			updatePhaseChip();
		})['catch'](function (err) {
			state.connected = false;
			state.pendingRealSync = false;
			state.ignoreMoves = false;
			el.connectBtn.disabled = false;
			setBtStatus('连接失败：' + String((err && err.message) || err), 'err');
		});
	}

	function normMove(raw) {
		var t = String(raw || '').replace(/[’‘`]/g, "'").replace(/\s+/g, '');
		var idx = MOVES.indexOf(t.toUpperCase());
		return idx;
	}

	/* 硬件历史（最新在前）→ move 索引数组 */
	function parseHistory(prevMoves) {
		var cur = [];
		for (var i = 0; prevMoves && i < prevMoves.length; i++) {
			var m = normMove(prevMoves[i]);
			if (m >= 0) { cur.push(m); }
		}
		return cur;
	}

	/* 从硬件上报的历史里取出新增的转动（历史数组最新在前） */
	function extractNewMoves(prevMoves) {
		var cur = parseHistory(prevMoves);
		if (!cur.length) { return []; }
		var last = state.lastPrevMoves;
		state.lastPrevMoves = cur.slice(0, 12);
		if (!last.length) { state.ignoreMoves = false; return [cur[0]]; }
		var n = 1;
		for (; n <= cur.length; n++) {
			var tail = cur.slice(n), head = last.slice(0, tail.length);
			if (tail.length === head.length && tail.every(function (m, i) { return m === head[i]; })) { break; }
		}
		if (n > cur.length) { n = 1; }
		return cur.slice(0, n).reverse();
	}

	/* 同步硬件上报的真实状态。返回 true 表示本次回调已被消费（不应再补记转动） */
	function syncRealFacelets(real, prevMoves) {
		if (!real) { return false; }
		var first = !state.realFacelets;
		state.realFacelets = real;
		if (state.pendingRealSync) {
			state.pendingRealSync = false;
			state.lastPrevMoves = parseHistory(prevMoves).slice(0, 12);
			/* 连上的魔方多半不在复原态：按它的真实状态重新出题 */
			newPuzzle();
			renderCubeNet(currentFacelets());
			return true;
		}
		if (first) { renderCubeNet(real); }
		/* 真实状态已到达目标打乱态：直接判定完成，不受累积转动记录是否完整影响 */
		var p = state.puzzle;
		if (state.connected && p && state.phase === 'scramble' && sameFacelets(real, p.scrambleFacelets)) {
			state.allMoves = p.scramble.slice();
			updateScrambleProgress();
			renderScrambleSteps();
			updatePhaseChip();
			/* 本事件被消费、不再走 addRawMove → 网格要在这里补画，
			   否则打乱尾步的实时状态上不了屏，网格会停在倒数第二步 */
			renderCubeNet(currentFacelets());
			/* 本事件（打乱尾步）已消费：phase 已切 solve，
			   不能再 return false 让 extractNewMoves 把它记进「我的转动」 */
			return true;
		}
		return false;
	}

	function onCubeCallback(facelet, prevMoves, lastTs, hardware) {
		if (hardware) { state.deviceName = String(hardware); }
		/* 真实状态永远优先同步（即便此刻还在忽略转动的窗口内） */
		var consumed = syncRealFacelets(E.faceletsFromColorString(facelet), prevMoves);
		if (state.ignoreMoves || consumed) {
			state.lastPrevMoves = [];
			return;
		}
		var news = extractNewMoves(prevMoves);
		for (var i = 0; i < news.length; i++) { addRawMove(news[i]); }
		if (state.connected) { updatePhaseChip(); }
	}

	/* ---------------- 手动输入 ---------------- */
	function applyInputText(text) {
		var moves = E.textToMoves(text);
		for (var i = 0; i < moves.length; i++) { addRawMove(moves[i]); }
		return moves.length;
	}

	function bindInput() {
		el.applyMoves.addEventListener('click', function () {
			var v = el.moveInput.value;
			el.moveInput.value = '';
			applyInputText(v); /* 应用后 renderMoves 会把化简结果写回输入框 */
		});
		el.moveInput.addEventListener('keydown', function (ev) {
			if (ev.key === 'Enter') {
				ev.preventDefault();
				var v = el.moveInput.value;
				el.moveInput.value = '';
				applyInputText(v);
			}
			ev.stopPropagation();
		});
		el.moveInput.addEventListener('keyup', function (ev) { ev.stopPropagation(); });

		el.resetMoves.addEventListener('click', function () {
			state.userMoves = [];
			state.allMoves = [];
			state.scrambleProgress = 0;
			state.scrambleStore = null;
			el.matchInfo.textContent = '';
			/* Optimal 徽章同步清掉：清空=本轮做答作废（与 matchInfo 同模式） */
			if (window.CrossJudge) { window.CrossJudge.clearSolved(); }
			/* 连着魔方时「清空」= 以魔方实际状态重新来一道 */
			if (state.connected && state.realFacelets) { newPuzzle(); return; }
			if (state.connected) { state.phase = 'scramble'; }
			renderMoves();
			renderScrambleSteps();
			renderCubeNet(currentFacelets());
			updatePhaseChip();
		});

		document.addEventListener('keydown', function (ev) {
			var tag = (ev.target && ev.target.tagName || '').toLowerCase();
			if (tag === 'input' || tag === 'textarea') { return; }
			if (ev.metaKey || ev.ctrlKey || ev.altKey) { return; }
			var k = ev.key;
			if (k === 'Escape' && recCube.open) {
				ev.preventDefault();
				closeRecordCube();
				return;
			}
			if (k === ' ' && !recCube.open) {
				ev.preventDefault();
				newPuzzle();
				return;
			}
			if (k === 'Backspace' && !recCube.open) {
				ev.preventDefault();
				state.userMoves.pop();
				renderMoves();
				renderCubeNet(currentFacelets());
				return;
			}
			var face = 'URFDLB'.indexOf(k.toUpperCase());
			if (face >= 0 && /^[a-zA-Z]$/.test(k)) {
				ev.preventDefault();
				var pow = ev.shiftKey ? 2 : 0; // 0=顺时针 2=逆时针
				addRawMove(face * 3 + pow);
			}
		});
	}

	/* ---------------- 复制 ---------------- */
	function copyText(text, btn) {
		if (!text) { return; }
		var done = function () {
			if (!btn) { return; }
			var old = btn.textContent;
			btn.textContent = '已复制';
			window.setTimeout(function () { btn.textContent = old; }, 900);
		};
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
		} else {
			fallbackCopy(text, done);
		}
	}
	function fallbackCopy(text, done) {
		var ta = document.createElement('textarea');
		ta.value = text;
		ta.style.position = 'fixed';
		ta.style.opacity = '0';
		document.body.appendChild(ta);
		ta.select();
		try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
		document.body.removeChild(ta);
	}

	/* 当前打乱公式文本（含修正步，与页面显示一致） */
	function currentScrambleText() {
		var p = state.puzzle;
		if (!p) { return ''; }
		if (state.connected && state.phase === 'scramble') {
			var view = computeScrambleView();
			return view.items.map(function (it) { return it.text; }).join(' ');
		}
		return p.scrambleText;
	}
	/* 当前撤销序列文本 */
	function currentUndoText() {
		var simp = E.simplifyMoves(state.userMoves);
		return E.movesToText(E.invertMoves(simp));
	}

	/* 状态图弹窗定位：fixed 相对视口，右侧弹出；右溢出翻左侧；垂直 clamp 在视口内 */
	function positionCubePop() {
		var pop = el.cubePop, wrap = el.cubePopWrap;
		if (!pop) { return; }
		var r = wrap.getBoundingClientRect();
		var w = pop.offsetWidth || 300;
		var h = pop.offsetHeight || 220;
		var vw = window.innerWidth, vh = window.innerHeight;
		/* 顶部下限 = 顶栏下沿 + 8：弹窗是 fixed，钻到顶栏底下就会被挡住看不见 */
		var navH = 44;
		var navEl = document.querySelector('.siteHeader');
		if (navEl) { navH = Math.round(navEl.getBoundingClientRect().height) || navH; }
		var minTop = navH + 8;
		var left = r.right + 10;
		if (left + w > vw - 8) { left = Math.max(8, r.left - w - 10); }
		var top = Math.max(minTop, Math.min(r.top, vh - h - 8));
		pop.style.left = left + 'px';
		pop.style.top = top + 'px';
	}

	/* ---------------- 记录（历史） ---------------- */
	var RECORDS_KEY = 'crossRecords';
	function recordScope() {
		/* 站点作用域一律由 site-scope.js 按路径计算；算不出来返回空串，禁止云端读写 */
		return window.getCurrentSiteScope ? window.getCurrentSiteScope() : '';
	}
	var recState = {
		list: [],        // 全部记录
		filter: 0,       // 0 = 全部，1-8 = 按步数筛选
		expanded: {},    // 展开的记录 id（仅本页会话）
		currentId: null, // 当前题对应的记录 id
		cloudOn: false,  // 已登录（可云同步）
		pushTimer: 0
	};

	function findRecord(id) {
		for (var i = 0; i < recState.list.length; i++) {
			if (recState.list[i].id === id) { return recState.list[i]; }
		}
		return null;
	}

	/* 垃圾桶图标：确认态与普通态同图标，仅颜色不同（isArm 红） */
	var TRASH_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';

	function loadRecords() {
		try {
			var raw = localStorage.getItem(RECORDS_KEY);
			var list = raw ? JSON.parse(raw) : [];
			recState.list = Array.isArray(list) ? list : [];
		} catch (e) { recState.list = []; }
	}

	function saveRecords(cloud) {
		try { localStorage.setItem(RECORDS_KEY, JSON.stringify(recState.list)); } catch (e) { /* ignore */ }
		if (cloud) { pushRecords(); }
	}

	function filteredRecords() {
		var out = [];
		for (var i = 0; i < recState.list.length; i++) {
			if (recState.list[i].del) { continue; } // 已删除（墓碑）：不展示、不计分，但保留参与云同步
			if (!recState.filter || recState.list[i].steps === recState.filter) { out.push(recState.list[i]); }
		}
		out.sort(function (a, b) { return (b.mut || 0) - (a.mut || 0); });
		return out;
	}

	/* 打乱成功即给当前题建档：只记解法文本与标记，不记打乱和朝向 */
	function ensureRecord() {
		var p = state.puzzle;
		if (!p) { return null; }
		var rec = recState.currentId ? findRecord(recState.currentId) : null;
		if (rec) { return rec; }
		rec = {
			id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36),
			ts: Date.now(),
			mut: Date.now(),
			steps: p.steps,
			color: state.colorFace,
			solutions: p.solutionTexts.slice(),
			done: [],
			hinted: [],
			starred: [],
			notes: {}          // 收藏（星标）解法的备注：{ '解法文本': '备注' }
		};
		recState.list.push(rec);
		recState.currentId = rec.id;
		saveRecords(true);
		renderRecords();
		return rec;
	}

	/* 完成解法：成功（青✓计分）或看答案做出（紫✓不计分） */
	function markRecordResult(text, hinted) {
		var rec = ensureRecord();
		if (!rec) { return; }
		var doneAt = rec.done.indexOf(text);
		var hintAt = (rec.hinted || []).indexOf(text);
		if (hinted && hintAt < 0) {
			if (doneAt >= 0) { rec.done.splice(doneAt, 1); }
			rec.hinted.push(text);
			rec.mut = Date.now();
			saveRecords(true);
			renderRecords();
		} else if (!hinted && doneAt < 0) {
			if (hintAt >= 0) { rec.hinted.splice(hintAt, 1); }
			rec.done.push(text);
			rec.mut = Date.now();
			saveRecords(true);
			renderRecords();
		}
	}

	function toggleRecordStar(recId, text) {
		var rec = findRecord(recId);
		if (!rec) { return; }
		var at = rec.starred.indexOf(text);
		if (at >= 0) { rec.starred.splice(at, 1); } else { rec.starred.push(text); }
		rec.mut = Date.now();
		saveRecords(true);
		renderRecords();
	}

	/* ---------------- 收藏备注 ----------------
	   备注按「解法文本」挂在记录上（rec.notes），和 starred 分开存，老记录没有这个字段就当作空。
	   取消星标不清备注：手滑取消再标回来，笔记还在。 */
	function recNoteOf(rec, text) {
		if (!rec || !rec.notes || typeof rec.notes !== 'object') { return ''; }
		var v = rec.notes[text];
		return typeof v === 'string' ? v : '';
	}

	function setRecNote(recId, text, note) {
		var rec = findRecord(recId);
		if (!rec) { return; }
		note = String(note == null ? '' : note).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
		if (!rec.notes || typeof rec.notes !== 'object') { rec.notes = {}; }
		if (recNoteOf(rec, text) === note) { return; }
		if (note) { rec.notes[text] = note; } else { delete rec.notes[text]; }
		rec.mut = Date.now();
		saveRecords(true);
		renderRecords();
	}

	/* 行内备注编辑器：同时只开一个，开新的先把旧的收掉 */
	var noteEditor = { box: null, cell: null };

	function closeNoteEditor() {
		if (noteEditor.box && noteEditor.box.parentNode) { noteEditor.box.parentNode.removeChild(noteEditor.box); }
		if (noteEditor.cell) { noteEditor.cell.classList.remove('isEditing'); }
		noteEditor.box = null;
		noteEditor.cell = null;
	}

	function openNoteEditor(cell, rec, text) {
		if (!cell || !rec) { return; }
		closeNoteEditor();
		cell.classList.add('isEditing');

		var box = document.createElement('div');
		box.className = 'recNoteEdit';
		var input = document.createElement('textarea');
		input.className = 'recNoteInput';
		input.rows = 2;
		input.value = recNoteOf(rec, text);
		input.placeholder = '这条收藏的备注，例如「蓝底时更好做」';
		input.spellcheck = false;
		var bar = document.createElement('div');
		bar.className = 'recNoteBar';
		var tip = document.createElement('span');
		tip.className = 'recNoteTip';
		tip.textContent = 'Enter 保存 · Esc 取消';
		var save = document.createElement('button');
		save.type = 'button';
		save.className = 'btn btnGhost btnSm recNoteBtn';
		save.textContent = '保存';
		var cancel = document.createElement('button');
		cancel.type = 'button';
		cancel.className = 'btn btnGhost btnSm recNoteBtn';
		cancel.textContent = '取消';
		bar.appendChild(tip);
		bar.appendChild(save);
		bar.appendChild(cancel);
		box.appendChild(input);
		box.appendChild(bar);
		cell.appendChild(box);
		noteEditor.box = box;
		noteEditor.cell = cell;

		var finished = false;
		function finish(commit) {
			if (finished) { return; }
			finished = true;
			var value = input.value;
			closeNoteEditor();
			if (commit) { setRecNote(rec.id, text, value); }
			layoutRecStars();
		}
		/* 按钮用 pointerdown + preventDefault：不然点下去输入框先失焦（blur 已保存），
		   「取消」就变成了「保存」，还抢不到这次点击 */
		save.addEventListener('pointerdown', function (ev) { ev.preventDefault(); finish(true); });
		cancel.addEventListener('pointerdown', function (ev) { ev.preventDefault(); finish(false); });
		input.addEventListener('blur', function () { finish(true); });
		input.addEventListener('keydown', function (ev) {
			if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
				ev.preventDefault();
				finish(true);
			} else if (ev.key === 'Escape') {
				ev.preventDefault();
				finish(false);
			}
		});
		input.focus();
		try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) { /* ignore */ }
		layoutRecStars();
	}

	function fmtRecTime(ts) {
		var d = new Date(ts);
		var p2 = function (n) { return (n < 10 ? '0' : '') + n; };
		return p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
	}

	function renderRecFilters() {
		var box = el.recFilters;
		box.innerHTML = '';
		var mk = function (label, value) {
			var b = document.createElement('button');
			b.type = 'button';
			b.className = 'recChip';
			b.textContent = label;
			b.classList.toggle('isActive', recState.filter === value);
			b.addEventListener('click', function () {
				recState.filter = value;
				renderRecords();
			});
			box.appendChild(b);
		};
		mk('全部', 0);
		for (var n = 1; n <= 8; n++) { mk(String(n), n); }
	}

	function renderRecScore() {
		var list = filteredRecords();
		var total = 0, score = 0;
		for (var i = 0; i < list.length; i++) {
			total += list[i].solutions.length * list[i].steps;
			score += list[i].done.length * list[i].steps;
		}
		el.recScore.textContent = total
			? score + '/' + total + ' ' + Math.round(score / total * 100) + '%'
			: '—';
	}

	function renderRecList() {
		var box = el.recList;
		box.innerHTML = '';
		var alive = 0;
		for (var k = 0; k < recState.list.length; k++) { if (!recState.list[k].del) { alive++; } }
		el.recCount.textContent = alive ? '（' + alive + '）' : '';
		var list = filteredRecords();
		if (!list.length) {
			var empty = document.createElement('div');
			empty.className = 'recEmpty';
			empty.textContent = '打乱成功后自动记录';
			box.appendChild(empty);
			return;
		}
		for (var i = 0; i < list.length; i++) { box.appendChild(buildRecItem(list[i])); }
	}

	function buildRecItem(rec) {
		var item = document.createElement('div');
		item.className = 'recItem' + (recState.expanded[rec.id] ? ' isExpanded' : '');

		var head = document.createElement('div');
		head.className = 'recItemHead';
		var time = document.createElement('span');
		time.className = 'recTime';
		time.textContent = fmtRecTime(rec.ts);
		var steps = document.createElement('span');
		steps.className = 'recSteps';
		steps.textContent = rec.steps + '步';
		var ratio = document.createElement('span');
		ratio.className = 'recRatio';
		ratio.textContent = rec.done.length + '/' + rec.solutions.length;
		var chevron = document.createElement('span');
		chevron.className = 'recChevron';
		chevron.textContent = '▾';
		head.appendChild(time);
		head.appendChild(steps);
		head.appendChild(ratio);
		head.appendChild(chevron);
		/* 删除：首次点击进入确认态（✓ 红），再次点击才删；2.5s 后自动解除 */
		var del = document.createElement('button');
		del.type = 'button';
		del.className = 'recDelBtn';
		del.innerHTML = TRASH_SVG;
		del.title = '删除记录';
		del.addEventListener('click', function (ev) {
			ev.stopPropagation();
			if (del.dataset.arm !== '1') {
				del.dataset.arm = '1';
				del.classList.add('isArm');
				window.setTimeout(function () {
					if (del.isConnected && del.dataset.arm === '1') {
						del.dataset.arm = '';
						del.classList.remove('isArm');
					}
				}, 2500);
				return;
			}
			rec.del = 1;
			rec.mut = Date.now();
			if (recState.currentId === rec.id) { recState.currentId = null; }
			saveRecords(true);
			renderRecords();
		});
		head.appendChild(del);
		head.addEventListener('click', function () {
			recState.expanded[rec.id] = !recState.expanded[rec.id];
			item.classList.toggle('isExpanded', !!recState.expanded[rec.id]);
		});
		item.appendChild(head);

		var sols = document.createElement('div');
		sols.className = 'recSols';
		for (var i = 0; i < rec.solutions.length; i++) {
			(function (text) {
				var row = document.createElement('div');
				if (rec.done.indexOf(text) >= 0) { row.className = 'recSol isDone'; }
				else if ((rec.hinted || []).indexOf(text) >= 0) { row.className = 'recSol isHinted'; }
				else { row.className = 'recSol'; }
				var txt = document.createElement('span');
				txt.className = 'recSolText';
				txt.textContent = text;
				txt.title = '查看 3D 状态';
				txt.addEventListener('click', function () { openRecordCube(rec, text); });
				var star = document.createElement('button');
				star.type = 'button';
				star.className = 'recStarBtn' + (rec.starred.indexOf(text) >= 0 ? ' isActive' : '');
				star.textContent = rec.starred.indexOf(text) >= 0 ? '★' : '☆';
				star.title = '星标';
				star.addEventListener('click', function (ev) {
					ev.stopPropagation();
					toggleRecordStar(rec.id, text);
				});
				row.appendChild(txt);
				/* 收藏备注：这一行在「星标」里加了备注就在这儿顺带显出来 */
				var rowNote = recNoteOf(rec, text);
				if (rowNote) {
					var nt = document.createElement('span');
					nt.className = 'recSolNote';
					nt.textContent = rowNote;
					nt.title = rowNote;
					row.appendChild(nt);
				}
				row.appendChild(star);
				sols.appendChild(row);
			})(rec.solutions[i]);
		}
		item.appendChild(sols);
		return item;
	}

	function renderRecStars() {
		var box = el.recStars;
		box.innerHTML = '';
		/* 重绘会拆掉编辑器所在的那一格，状态跟着清掉（保存/取消前不会重绘） */
		noteEditor.box = null;
		noteEditor.cell = null;
		var list = filteredRecords();
		var items = [];
		for (var i = 0; i < list.length; i++) {
			for (var j = 0; j < list[i].starred.length; j++) {
				items.push({ rec: list[i], text: list[i].starred[j] });
			}
		}
		el.recStarsCount.textContent = items.length ? '（' + items.length + '）' : '';
		for (var k = 0; k < items.length; k++) {
			(function (it) {
				/* 一格 = 解法按钮 + 备注行（备注点开是行内编辑器） */
				var cell = document.createElement('div');
				cell.className = 'recStarCell';
				var b = document.createElement('button');
				b.type = 'button';
				b.className = 'recStarItem';
				b.textContent = '★ ' + it.text;
				b.title = '查看 3D 状态';
				b.addEventListener('click', function () { openRecordCube(it.rec, it.text); });
				cell.appendChild(b);

				var note = recNoteOf(it.rec, it.text);
				var nb = document.createElement('button');
				nb.type = 'button';
				nb.className = 'recStarNote' + (note ? ' hasNote' : '');
				nb.textContent = note || '＋ 备注';
				nb.title = note ? '点击编辑备注' : '给这条收藏加个备注';
				nb.addEventListener('click', function (ev) {
					ev.stopPropagation();
					openNoteEditor(cell, it.rec, it.text);
				});
				cell.appendChild(nb);
				box.appendChild(cell);
			})(items[k]);
		}
		if (window.requestAnimationFrame) { window.requestAnimationFrame(layoutRecStars); }
	}

	/* 星标两栏：某格的解法在一栏里放不下，就整格独占一行 */
	function layoutRecStars() {
		var cells = el.recStars.querySelectorAll('.recStarCell');
		for (var i = 0; i < cells.length; i++) {
			cells[i].classList.remove('isFull');
			var item = cells[i].querySelector('.recStarItem');
			if (item && item.scrollWidth > item.clientWidth + 1) {
				cells[i].classList.add('isFull');
			}
		}
	}

	function renderRecords() {
		renderRecFilters();
		renderRecScore();
		renderRecList();
		renderRecStars();
	}

	/* ---------------- 记录云同步（Supabase user_data · site_scope 由共享 site-scope 提供） ---------------- */
	function setRecCloud(text) {
		if (el.recCloud) { el.recCloud.textContent = text; }
	}

	function initRecordCloud() {
		if (!window.authManager) { setRecCloud('本地'); return; }
		window.authManager.onAuthStateChange(function (user) {
			recState.cloudOn = !!user;
			if (user) {
				setRecCloud('云端');
				pullRecords();
			} else {
				setRecCloud('本地');
			}
		});
	}

	function pullRecords() {
		var client = window.supabaseClient;
		var user = window.authManager && window.authManager.getUser();
		if (!client || !user) { return; }
		var sc = recordScope();
		if (!sc) { setRecCloud('无作用域'); return; }
		client.from('user_data')
			.select('data')
			.eq('user_id', user.id)
			.eq('site_scope', sc)
			.maybeSingle()
			.then(function (result) {
				if (result.error || !result.data || !result.data.data) { return; }
				var cloudList = result.data.data.records;
				if (Array.isArray(cloudList)) { mergeRecords(cloudList); }
			})['catch'](function () { /* ignore */ });
	}

	function mergeRecords(cloudList) {
		var byId = {};
		var i;
		for (i = 0; i < recState.list.length; i++) { byId[recState.list[i].id] = recState.list[i]; }
		var changed = false;
		for (i = 0; i < cloudList.length; i++) {
			var r = cloudList[i];
			if (!r || !r.id) { continue; }
			if (!byId[r.id] || (r.mut || 0) > (byId[r.id].mut || 0)) {
				byId[r.id] = r;
				changed = true;
			}
		}
		if (changed) {
			recState.list = Object.keys(byId).map(function (k) { return byId[k]; });
			saveRecords(false);
			renderRecords();
		}
	}

	function pushRecords() {
		if (!recState.cloudOn || !window.supabaseClient || !window.authManager) { return; }
		var user = window.authManager.getUser();
		if (!user) { return; }
		var sc = recordScope();
		if (!sc) { setRecCloud('无作用域'); return; }
		if (recState.pushTimer) { window.clearTimeout(recState.pushTimer); }
		recState.pushTimer = window.setTimeout(function () {
			recState.pushTimer = 0;
			window.supabaseClient
				.from('user_data')
				.upsert({
					user_id: user.id,
					site_scope: sc,
					data: { version: 1, exportedAt: new Date().toISOString(), records: recState.list },
					updated_at: new Date().toISOString()
				}, { onConflict: 'user_id,site_scope' })
				.then(function (result) {
					setRecCloud(result.error ? '未同步' : '云端');
				})['catch'](function () { setRecCloud('未同步'); });
		}, 800);
	}

	/* ---------------- 记录 3D 预览（复用 Formula 的 twisty） ---------------- */
	var recCube = { open: false, scene: null, showAll: false, color: 0, view: { yaw: 0, pitch: 0 } };

	function twistyMove(m) {
		var face = E.FACES[(m / 3) | 0];                    // 'U''R''F''D''L''B'
		var pow = (m % 3 === 0) ? 1 : (m % 3 === 1 ? 2 : -1); // 顺 / 180 / 逆
		return [1, 1, face, pow];
	}

	function resizeSceneToStage(scene, stage) {
		if (!scene || !stage) { return; }
		var rect = stage.getBoundingClientRect();
		var child = stage.firstElementChild;
		if (child) {
			child.style.width = rect.width + 'px';
			child.style.height = rect.height + 'px';
		}
		if (scene.resize) { scene.resize(); }
	}

	function prepareStickerScene(scene) {
		if (!scene || !scene.getTwisty) { return; }
		var twisty = scene.getTwisty();
		if (!twisty || !twisty.cubePieces) { return; }
		var dimension = twisty.options.dimension;
		scene._customCubieByFacelet = {};
		for (var faceIndex = 0; faceIndex < twisty.cubePieces.length; faceIndex++) {
			var face = twisty.cubePieces[faceIndex];
			for (var stickerIndex = 0; stickerIndex < face.length; stickerIndex++) {
				var sticker = face[stickerIndex];
				var mesh = sticker[1].children[0];
				var fi = matrixToFaceletIndex(sticker[0], dimension);
				sticker[1]._customFaceletIndex = fi;
				sticker[1]._customCubieKey = cubieKeyOfMatrix(sticker[0], dimension);
				scene._customCubieByFacelet[fi] = sticker[1]._customCubieKey;
				mesh._customColoredMaterial = mesh.materials[0];
			}
		}
	}

	function matrixToFaceletIndex(matrix, dimension) {
		var xyXchg = [1, 0, 0, 1, 0, 0];
		var xInv = [1, -1, -1, -1, -1, -1];
		var yInv = [1, -1, 1, 1, 1, -1];
		var coord = [Math.round(matrix.n24), Math.round(matrix.n14), Math.round(matrix.n34)];
		var coordIndex = coord.indexOf(dimension) + coord.indexOf(-dimension) + 1;
		var axis = coordIndex + (coord[coordIndex] > 0 ? 0 : 3);
		coord.splice(coordIndex, 1);
		var xy = xyXchg[axis];
		var x = (coord[xy] * xInv[axis] + dimension - 1) / 2;
		var y = (coord[1 - xy] * yInv[axis] + dimension - 1) / 2;
		return axis * dimension * dimension + x * dimension + y;
	}

	/* 贴纸所在块的中心坐标（把法向分量从 ±dimension 收回到块中心） */
	function cubieKeyOfMatrix(matrix, dimension) {
		var c = [Math.round(matrix.n14), Math.round(matrix.n24), Math.round(matrix.n34)];
		for (var i = 0; i < 3; i++) {
			if (c[i] === dimension) { c[i] = dimension - 1; }
			else if (c[i] === -dimension) { c[i] = -(dimension - 1); }
		}
		return c.join(',');
	}

	/* 只显示 5 个方块：十字面中心 + 4 条十字棱块（整块，含侧面色），共 9 个色块 */
	function crossPiecesMask(colorFace, scene) {
		var byFacelet = scene && scene._customCubieByFacelet;
		if (!byFacelet) { return crossColorMask(colorFace); }
		var edgeKeys = [];
		for (var p = 0; p < 9; p++) {
			if (p !== 4 && p % 2 === 1) {  // 十字面的 4 个棱位：1/3/5/7
				var key = byFacelet[colorFace * 9 + p];
				if (key) { edgeKeys.push(key); }
			}
		}
		var centerIndex = colorFace * 9 + 4;
		var mask = {};
		for (var i = 0; i < 54; i++) {
			var key = byFacelet[i];
			mask[i] = !(i === centerIndex || (key && edgeKeys.indexOf(key) >= 0));
		}
		return mask;
	}

	/* 兜底：按颜色隐藏（只看十字面色） */
	function crossColorMask(colorFace) {
		var mask = {};
		for (var i = 0; i < 54; i++) {
			if (((i / 9) | 0) !== colorFace) { mask[i] = true; }
		}
		return mask;
	}

	function applyHiddenMask(scene, mask) {
		if (!scene || !scene.getTwisty) { return; }
		var twisty = scene.getTwisty();
		if (!twisty || !twisty.cubePieces) { return; }
		if (!scene._customHiddenMaterial) {
			scene._customHiddenMaterial = new THREE.MeshBasicMaterial({
				color: 0x9aa0aa, opacity: 0.28, transparent: true
			});
		}
		for (var faceIndex = 0; faceIndex < twisty.cubePieces.length; faceIndex++) {
			var face = twisty.cubePieces[faceIndex];
			for (var stickerIndex = 0; stickerIndex < face.length; stickerIndex++) {
				var sticker = face[stickerIndex][1];
				var mesh = sticker.children[0];
				if (mask && mask[sticker._customFaceletIndex]) {
					mesh.materials[0] = scene._customHiddenMaterial;
				} else if (mesh._customColoredMaterial) {
					mesh.materials[0] = mesh._customColoredMaterial;
				}
			}
		}
		if (scene.render) { scene.render(); }
	}

	/* 通过解法反推状态：复原态 + 解法的逆 = 该解法的起点（与智能魔方状态无关） */
	function openRecordCube(rec, text) {
		if (!window.twistyjs || !window.THREE) { return; }
		recCube.open = true;
		recCube.showAll = false;
		recCube.color = rec.color;
		el.recModal.dataset.open = '1';
		el.recModal.setAttribute('aria-hidden', 'false');
		el.recModalMoves.textContent = text;
		if (el.recModalNote) {
			var modalNote = recNoteOf(rec, text);
			el.recModalNote.textContent = modalNote;
			el.recModalNote.hidden = !modalNote;
		}
		el.recModalToggle.textContent = '显示全部';
		el.recModalToggle.classList.remove('isActive');

		el.recModalStage.innerHTML = '';
		var scene = new window.twistyjs.TwistyScene();
		recCube.scene = scene;
		el.recModalStage.appendChild(scene.getDomElement());
		scene.initializeTwisty({
			type: 'cube',
			dimension: 3,
			stickerWidth: 1.72,
			scale: 0.96,
			allowDragging: false,
			faceColors: [0xffffff, 0xf05a3b, 0x2dbb70, 0xffd447, 0xff941f, 0x2f69df]
		});
		prepareStickerScene(scene);
		var inv = E.invertMoves(E.textToMoves(text));
		var moves = [];
		for (var i = 0; i < inv.length; i++) { moves.push(twistyMove(inv[i])); }
		if (moves.length) { scene.applyMoves(moves); }
		applyHiddenMask(scene, crossPiecesMask(rec.color, scene));
		resizeSceneToStage(scene, el.recModalStage);
		/* 视角：关掉 twisty 的 ±45° 限幅（见 bindRecordCubeDrag），并接上次看的角度 */
		if (scene.setViewDragClamped) { scene.setViewDragClamped(false); }
		if (recCube.view.yaw || recCube.view.pitch) {
			scene.setViewDrag(recCube.view.yaw, recCube.view.pitch);
		}
		mountReplay(scene, text);
	}

	/* ---------------- 解法回放（模块懒加载，见 cross-replay.js） ----------------
	   预览里当前显示的是「复原态 + 解法逆」= 该解法的起点，所以从第 0 步往后转就是这条解法本身。
	   回放不按真实用时，就是一步一步把解法转出来。 */
	var REPLAY_SRC = 'cross-replay.js?v=2317';
	var replayLoading = null;

	function ensureReplayModule() {
		if (window.CrossReplay) { return Promise.resolve(window.CrossReplay); }
		if (replayLoading) { return replayLoading; }
		replayLoading = new Promise(function (resolve, reject) {
			var tag = document.createElement('script');
			tag.src = REPLAY_SRC;
			tag.async = true;
			tag.onload = function () {
				if (window.CrossReplay) { resolve(window.CrossReplay); } else { replayLoading = null; reject(new Error('no CrossReplay')); }
			};
			tag.onerror = function () {
				replayLoading = null;
				reject(new Error('replay script failed'));
			};
			document.head.appendChild(tag);
		});
		return replayLoading;
	}

	/* 一步 = 解法里的一转。回放条只负责「想停在第几步」，真正的转动顺序全由下面这个
	   makeReplayDriver 串起来：它记着「已经排进场景的是第几步」，所以连点、乱点、跨步
	   都不会把自己的账算错。 */
	function buildReplayTokens(text) {
		var list = E.textToMoves(text);
		var tokens = [];
		for (var i = 0; i < list.length; i++) { tokens.push(E.movesToText([list[i]])); }
		return tokens;
	}

	var nextFrame = window.requestAnimationFrame
		? function (fn) { window.requestAnimationFrame(fn); }
		: function (fn) { window.setTimeout(fn, 16); };

	/* ⚠️ twisty 的 applyMoves（瞬间赋值）与 addMoves（带动画）共用同一组内部队列：
	   动画还在跑的时候调 applyMoves，队列会被拨到不一致的状态，下一帧 stepAnimation
	   就能在 cachedFireMoves[0] 上取到 undefined 直接抛错（twisty.js:732）。
	   ⇒ 一次只走一步时用 addMoves 排队；跨步只在「场景已转完」时才 applyMoves 瞬间到位。

	   applied = 已经排进场景（队列末尾）的步数，desired = 想停的步数：
	   · desired-applied = ±1 → 排一步动画，applied 立刻跟上（队列末尾已经到了）；
	   · 差更多 / 场景还在转 → 等它转完，再一次性瞬间拨到最新的 desired。 */
	function makeReplayDriver(scene, list) {
		var applied = 0;
		var desired = 0;
		var waiting = false;
		var dead = false;

		function batchBetween(from, to) {
			var path = [];
			var i;
			if (to > from) {
				for (i = from; i < to; i++) { path.push(list[i]); }
			} else {
				for (i = from - 1; i >= to; i--) { path.push(E.invertMoves([list[i]])[0]); }
			}
			var batch = [];
			for (i = 0; i < path.length; i++) { batch.push(twistyMove(path[i])); }
			return batch;
		}

		function pump() {
			if (dead || waiting) { return; }
			if (!scene || recCube.scene !== scene) { dead = true; return; }
			if (applied === desired) { return; }
			var idle = !scene.isMoveFinished || scene.isMoveFinished();
			if (!idle) {
				waiting = true;
				nextFrame(function () { waiting = false; pump(); });
				return;
			}
			if (Math.abs(desired - applied) === 1) {
				scene.addMoves(batchBetween(applied, desired));
				applied = desired;
				return;
			}
			scene.applyMoves(batchBetween(applied, desired));
			applied = desired;
			pump();
		}

		return {
			request: function (step) {
				if (dead) { return; }
				desired = Math.max(0, Math.min(list.length, step | 0));
				pump();
			}
		};
	}

	function unmountReplay() {
		if (window.CrossReplay && window.CrossReplay.unmount) { window.CrossReplay.unmount(); }
		if (el.recReplay) {
			el.recReplay.innerHTML = '';
			el.recReplay.hidden = true;
		}
	}

	function mountReplay(scene, text) {
		var host = el.recReplay;
		if (!host) { return; }
		unmountReplay();
		var tokens = buildReplayTokens(text);
		if (!tokens.length) { return; }
		var driver = makeReplayDriver(scene, E.textToMoves(text));
		ensureReplayModule().then(function (mod) {
			/* 等脚本的这段时间里弹窗可能已经关了或换了别的解法 */
			if (!mod || !recCube.open || recCube.scene !== scene) { return; }
			mod.mount({ host: host, tokens: tokens, request: driver.request });
		})['catch'](function () { /* 加载失败就当没有回放，不影响预览 */ });
	}

	/* 记住当前视角：切换收藏看下一条、关掉再打开，角度不跳回正面 */
	function rememberRecordCubeView() {
		if (!recCube.scene || !recCube.scene.getViewState) { return; }
		var vs = recCube.scene.getViewState();
		recCube.view = { yaw: vs.dragTheta || 0, pitch: vs.dragPhi || 0 };
	}

	function closeRecordCube() {
		rememberRecordCubeView();
		unmountReplay();
		recCube.open = false;
		recCube.scene = null;
		el.recModal.dataset.open = '';
		el.recModal.setAttribute('aria-hidden', 'true');
		el.recModalStage.innerHTML = '';
		el.recModalStage.classList.remove('isDragging');
	}

	function toggleRecordCubeAll() {
		recCube.showAll = !recCube.showAll;
		el.recModalToggle.textContent = recCube.showAll ? '只看十字' : '显示全部';
		el.recModalToggle.classList.toggle('isActive', recCube.showAll);
		if (recCube.scene) {
			applyHiddenMask(recCube.scene, recCube.showAll ? {} : crossPiecesMask(recCube.color, recCube.scene));
		}
	}

	/* 智能魔方 / 键盘的转动同步到预览魔方 */
	function syncRecordCubeMove(m) {
		if (!recCube.open || !recCube.scene) { return; }
		recCube.scene.addMoves([twistyMove(m)]);
		/* 现场又转了一下 ⇒ 魔方已经不在「第 n 步」上了，回放的步数账不再成立，把回放条收掉 */
		if (window.CrossReplay && el.recReplay && !el.recReplay.hidden) { unmountReplay(); }
	}

	/* 拖动旋转视角（参考 Formula 的 customCube 拖动实现）
	   ⚠️ twisty 自带的 setViewDrag 默认把旋转总量限在 ±45°，那是给主魔方「微调视角」用的；
	   预览弹窗里这么拖两下就顶死、还只能看一个角度，所以这里关掉它的限幅（setViewDragClamped(false)），
	   自己管范围：绕竖轴可以一直转下去（360°），俯仰限在 ±85°（到极点 up 向量会退化，画面会翻）。 */
	var PITCH_LIMIT = Math.PI / 2 - 0.0873;   // ≈85°

	function wrapAngle(a) {
		var turn = Math.PI * 2;
		a = a % turn;
		if (a > Math.PI) { a -= turn; } else if (a < -Math.PI) { a += turn; }
		return a;
	}

	function bindRecordCubeDrag() {
		var stage = el.recModalStage;
		var drag = { active: false, x: 0, y: 0, yaw: 0, pitch: 0, span: 190 };

		stage.addEventListener('pointerdown', function (event) {
			if (event.button !== 0 || !recCube.scene || !recCube.scene.setViewDrag) { return; }
			drag.active = true;
			drag.x = event.clientX;
			drag.y = event.clientY;
			/* 从当前视角接着转，第二次拖不会跳回 0 */
			var vs = recCube.scene.getViewState ? recCube.scene.getViewState() : { dragTheta: 0, dragPhi: 0 };
			drag.yaw = vs.dragTheta || 0;
			drag.pitch = vs.dragPhi || 0;
			var rect = stage.getBoundingClientRect();
			/* 灵敏度按舞台短边算：拖过约 0.45 个短边 = 转 90°（按下时取一次，不在 move 里反复读布局） */
			drag.span = Math.max(120, Math.min(rect.width, rect.height) * 0.45);
			stage.classList.add('isDragging');
			if (stage.setPointerCapture) {
				try { stage.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
			}
			event.preventDefault();
		});

		stage.addEventListener('pointermove', function (event) {
			if (!drag.active || !recCube.scene || !recCube.scene.setViewDrag) { return; }
			var scale = (Math.PI / 2) / drag.span;
			var yaw = wrapAngle(drag.yaw - (event.clientX - drag.x) * scale);
			var pitch = drag.pitch + (event.clientY - drag.y) * scale;
			if (pitch > PITCH_LIMIT) { pitch = PITCH_LIMIT; } else if (pitch < -PITCH_LIMIT) { pitch = -PITCH_LIMIT; }
			recCube.scene.setViewDrag(yaw, pitch);
			event.preventDefault();
		});

		var finish = function (event) {
			if (!drag.active) { return; }
			drag.active = false;
			stage.classList.remove('isDragging');
			rememberRecordCubeView();
			if (event && event.pointerId !== undefined && stage.releasePointerCapture) {
				try { stage.releasePointerCapture(event.pointerId); } catch (e) { /* ignore */ }
			}
		};
		stage.addEventListener('pointerup', finish);
		stage.addEventListener('pointercancel', finish);
		stage.addEventListener('lostpointercapture', finish);
	}

	/* ---------------- 主题（与全站共享 smartCubeTheme） ---------------- */
	/* 顶栏那颗主题键只在页面 init 时传了 setTheme 才出现（nav.js 探不到就隐藏）。
	   以前这里传的是空对象 ⇒ Cross 成了全站唯一不能切主题的页，顶栏右边比别的页少一颗键。
	   写法与 Cube/Music 一致：只改 data-theme，云端偏好由登录态那边管。 */
	function applyTheme(theme) {
		theme = theme === 'dark' ? 'dark' : 'light';
		document.documentElement.dataset.theme = theme;
		var btn = document.getElementById('siteThemeToggle');
		if (btn) { btn.textContent = theme === 'dark' ? '☀' : '☾'; }
		try { localStorage.setItem('smartCubeTheme', theme); } catch (e) { /* ignore */ }
	}

	/* ---------------- 初始化 ---------------- */
	function init() {
		['colorPicker', 'stepsPicker', 'scrambleText', 'scrambleMeta', 'copyScramble',
			'newScramble', 'cubeNet', 'cubeTitle', 'crossTargetHint', 'cubeBtn', 'cubePopWrap', 'cubePop', 'solutions', 'solCount', 'revealAll',
			'undoMoves', 'copyUndo', 'moveInput', 'applyMoves', 'resetMoves',
			'phaseChip', 'matchInfo', 'connectBtn', 'btStatus', 'btDot',
			'recCount', 'recScore', 'recFilters', 'recCloud', 'recList', 'recStars', 'recStarsCount',
			'recModal', 'recModalMask', 'recModalStage', 'recModalMoves', 'recModalNote', 'recModalToggle', 'recModalClose', 'recReplay'].forEach(function (id) {
				el[id] = $(id);
			});

		loadSettings();
		buildPickers();
		syncPickers();
		buildCubeNet();
		bindInput();
		loadRecords();
		renderRecords();
		/* 站点导航栏：authManager.init 由 nav 触发，须在记录云同步之前。
		   顺带把主题切换接上 —— 顶栏那颗主题键没接 setTheme 就是隐藏的。 */
		if (window.siteNav && typeof window.siteNav.init === 'function') {
			window.siteNav.init({ setTheme: applyTheme });
		}
		initRecordCloud();

		el.newScramble.addEventListener('click', function () { newPuzzle(); });
		el.scrambleText.addEventListener('dblclick', function () { newPuzzle(); });
		el.copyScramble.addEventListener('click', function () {
			copyText(currentScrambleText(), el.copyScramble);
		});
		el.cubeBtn.addEventListener('click', function () {
			var isPinned = el.cubePopWrap.classList.toggle('isPinned');
			if (isPinned) {
				positionCubePop();
			} else {
				el.cubePop.style.left = '';
				el.cubePop.style.top = '';
			}
		});
		window.addEventListener('resize', function () {
			if (el.cubePopWrap.classList.contains('isPinned')) { positionCubePop(); }
			if (recCube.open) { resizeSceneToStage(recCube.scene, el.recModalStage); layoutRecStars(); }
		});
		el.recModalClose.addEventListener('click', closeRecordCube);
		el.recModalMask.addEventListener('click', closeRecordCube);
		el.recModalToggle.addEventListener('click', toggleRecordCubeAll);
		bindRecordCubeDrag();
		el.copyUndo.addEventListener('click', function () {
			copyText(currentUndoText(), el.copyUndo);
		});
		el.revealAll.addEventListener('click', function () {
			var items = el.solutions.querySelectorAll('.solItem');
			var reveal = !el.revealAll.dataset.all;
			for (var i = 0; i < items.length; i++) {
				var idx = Number(items[i].dataset.index);
				if (state.done[idx]) { continue; }
				state.revealed[idx] = reveal;
				items[i].classList.toggle('isRevealed', reveal);
			}
			el.revealAll.dataset.all = reveal ? '1' : '';
			el.revealAll.textContent = reveal ? '重新隐藏' : '看答案';
		});
	el.phaseChip.addEventListener('click', function () {
		if (!state.connected) { return; }
		state.phase = state.phase === 'scramble' ? 'solve' : 'scramble';
		state.userMoves = [];
		/* 切换阶段=本轮做答作废，Optimal 徽章清掉 */
		if (window.CrossJudge) { window.CrossJudge.clearSolved(); }
			if (state.phase === 'scramble') {
				state.allMoves = [];
				state.scrambleProgress = 0;
			}
			renderMoves();
			renderScrambleSteps();
			renderCubeNet(currentFacelets());
			updatePhaseChip();
		});
		el.connectBtn.addEventListener('click', connect);

		newPuzzle();
		initBluetooth();
		runAutoDebug();
	}

	/* 调试钩子：#auto=N/输入序列 或 ?auto=N/输入序列，设置步数 N 并应用输入序列（留空则自动应用第一条解法）；
	 * ?sim=N：模拟蓝牙打乱进度（喂入打乱序列前 N 步） */
	function runAutoDebug() {
		var q = null;
		try { q = new URLSearchParams(location.search); } catch (e) { /* ignore */ }
		var simN = (q && q.has('sim')) ? Math.max(0, Number(q.get('sim')) || 0) : -1;

		var spec = '';
		if (location.hash.indexOf('#auto=') === 0) { spec = location.hash.slice(6); }
		else if (q && q.has('auto')) { spec = q.get('auto'); }

		if (spec) {
			var m = /^(\d+)\/?(.*)/.exec(spec);
			if (m) {
				var n = Number(m[1]);
				var txt = decodeURIComponent(m[2] || '');
				var chip = el.stepsPicker.querySelector('.stepChip[data-step="' + n + '"]');
				if (chip) { chip.click(); }
				var applied = -1;
				if (txt) { applied = applyInputText(txt); }
				else if (state.puzzle && state.puzzle.solutions[0]) {
					applied = applyInputText(E.movesToText(state.puzzle.solutions[0]));
				}
				if (applied < 0) { el.matchInfo.textContent = '[auto] 未找到可应用的解法'; }
			}
		}

		if (simN >= 0) {
			state.connected = true;
			state.phase = 'scramble';
			state.ignoreMoves = false;
			state.allMoves = [];
			state.userMoves = [];
			state.scrambleProgress = 0;
			renderScrambleSteps();
			updatePhaseChip();
			var seq = state.puzzle ? state.puzzle.scramble : [];
			for (var j = 0; j < Math.min(simN, seq.length); j++) { addRawMove(seq[j]); }
			/* &simerr=1：在进度后再喂一步与下一步异面的错误转动，验证修正吸收 */
			if (q && q.has('simerr') && simN < seq.length) {
				var nextFace = E.moveFace(seq[simN]);
				var bad = ((nextFace + 1) % 6) * 3;
				addRawMove(bad);
			}
		}
		if (q && q.has('pin')) {
			el.cubePopWrap.classList.add('isPinned');
			positionCubePop();
		}
	}

	window.CrossApp = {
		initBluetooth: initBluetooth, state: state, newPuzzle: newPuzzle, applyInputText: applyInputText, E: E,
		onCubeCallback: onCubeCallback, syncRealFacelets: syncRealFacelets, adoptRealAsScrambled: adoptRealAsScrambled,
		recState: recState, recCube: recCube, openRecordCube: openRecordCube, closeRecordCube: closeRecordCube,
		toggleRecordStar: toggleRecordStar, recNoteOf: recNoteOf, setRecNote: setRecNote, renderRecords: renderRecords
	};

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
