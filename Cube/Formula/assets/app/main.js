(function() {
			"use strict";

			var PRACTICE_STATS_SCHEMA_VERSION = 3;
			var PRACTICE_STATS_KEY = "smartCubePracticeStats";

			var app = {
				twistyScene: null,
				virtualCubie: null,
				moveHistory: [],
				importedFormulas: [],
				formulaInputText: "",
				formulaImported: false,
				formulaInputEntries: [],
				formulaEntries: [],
				formulaExportTextOverride: "",
				activeFormulaId: null,
				isRecordingFormula: false,
				formulaOrganizeMode: false,
				dragFormulaId: null,
				formulaLibraries: [],
				formulaLibrarySelections: {},
				expandedFormulaLibraries: {},
				formulaLibraryLoaded: false,
				formulaLibraryLoading: false,
				suppressLibraryTransferOnce: false,
				showFormulaThumbs: false,
				showPracticeFormula: false,
				practiceStats: {
					schemaVersion: 3,
					groups: {}
				},
				thumbnailScenes: [],
				thumbnailYaw: 0,
				thumbnailPitch: 0,
				_thumbDragRaf: 0,
				// 编辑公式时的起点快照（Esc 退回用）
				_editingOrigin: null,
				moveCount: 0,
				movesSinceState: 0,
				practiceSolveStartTime: null,
				// 当前题目的初始状态（公式反推序列）：重置视图/重建场景时按它原样重摆
				currentInitialMoves: [],
				formulaSolveTimes: {},
				lastCubePrevMoves: [],
				lastCubeHistoryStamp: null,
				pendingCubeMove: null,
				pendingCubeMoveTimer: null,
				cubeSliceWindowMs: 90,
				cubeWideForwardMs: 900,
				cubeWideReverseMs: 600,
				currentFormulaIndex: -1,
				currentMode: "practice",
				isPracticeMode: false,
				practiceMode: "sequence",
				randomBag: [],
				recentFormulaIndices: [],
				solveSwitchTimer: null,
				solvedAdvancePending: false,
				solvedCheckFeedbackActive: false,
				solvedCheckHideTimer: null,
				seenUnsolvedSinceState: false,
				seenUnsolvedFaceletSinceState: false,
				seenUnsolvedVirtualSinceState: false,
				lastFaceletSolved: false,
				// 判定口径运行态：1 严格（逐转动比对）／2 状态（逐格比对）。
				// 结构口径（3）已在 19.4.2335 移除；旧数据在读入时归一化为 2。
				// 落库位置按模式分开：训练 → practiceStats.solveDetectionMode，
				// 记忆 → lib.settings.solveDetectionMode，两者互不覆盖。
				solveDetectionMode: 2,
				// 制作模式是否把 x/y/z 转体也录进公式（偏好，随 practiceStats 持久化）
				recordOrientation: true,
				// 训练场景快照：离开训练模式时留一份，回来时原样重建（记忆模式不再吞掉训练进度）
				practiceSceneSnapshot: null,
				// 四向训练：公式前 / 公式后各挂一段随机 U 层旋转（0°/U/U2/U'）。
				aufPreEnabled: false,
				aufPostEnabled: false,
				currentAufPre: "",
				currentAufPost: "",
				currentPracticeSequence: "",
				performedProcessMoves: [],
				processTargetMoves: [],
				activeRestorationTarget: null,
				currentFacelet: "",
				deviceName: "",
				batteryLevel: null,
				connected: false,
				ignoreMoves: false,
				hasValidCubeState: false,
				// 连接握手期间（从点「连接魔方」到 init 落地）收到的回调帧。第一帧是
				// 设备初始状态（即基线），其后任何一帧都说明用户在连接过程中已经转过
				// 魔方：这些转动不能再被基线吞掉，握手结束时按正常增量逻辑补发。
				connectFrames: [],
				macWarningVisible: false,
				cubeDimension: 3,
				orientationMatrix: null,
				orientationMoves: [],
				wideMode: false,
				manualMoveHistory: [],
				viewYaw: 0,
				viewPitch: 0,
				followSavedYaw: 0,
				followSavedPitch: 0,
				gyroFollow: false,
				gyroTargetQ: null,
				gyroCurrentQ: null,
				gyroYawOffset: 0,
				cubeHasGyro: false,
				gyroAutoEnabled: false,
				gyroReanchored: false,
				gyroAnimFrame: null,
				gyroLastT: 0,
				gyroLastQ: null,
				gyroRecordM: null,
				lastRotationCommit: null,
					wideMergeManager: null,
				sliceCoreQueue: null,
				gyroLastAt: 0,
				rotSyncM: null,
				rotAltM: null,
				rotRestRefM: null,
				rotRestSince: 0,
				rotLastMotionAt: 0,
				rotCandidate: null,
				rotLastM: null,
				rotFlushTimer: null,
				rotGroupCache: null,
				cubeRotStillTol: 6,
				cubeRotRestMs: 380,
				cubeRotMinAngle: 45,
				cubeRotSnapTol: 24,
				cubeRotSnapTolLoose: 33,
				cubeRotFrameBias: 10,
				cubeRotPartialFrom: 36,
				cubeRotAltStillMs: 120,
				rotStillMs: 0,
				// 紧残差（≤ snapTol）双包候选的挂账下限。双包候选的 age = 两包间隔
				// （真机 90~130ms），取值 ≤90 即不再产生额外等待；此前 110 会让
				// 包间隔 90~110ms 的情形多等第三包（转体提交晚 90~130ms）。
				// 双包确认与停稳检查（cubeRotStillMs）不受影响。
				cubeRotSettleMs: 50,
				// 关跟随快速通道：单包吸附成功（残差 ≤ 此值 = 吸附容差全段）且净变化
				// 为单轴整份时立即定案，与普通转动事件同为「一包」节奏。
				// 取满 33° 容差：手转过每段 90° 的后半程（约 57° 起）就会被抓拍确认，
				// 连续大角度（x2）也能逐段跟上，而不是转完才一次性提交。
				cubeRotSnapFastDeg: 33,
				// 快速通道提交后的回摆撤销窗口：期间姿态贴回提交前基准（甩出去又弹回来）
				// 则整笔撤销（动画/记录/朝向账目一起退）；中层在途时不撤销
				cubeRotFastRetractMs: 300,
				// 连续两次快速提交同轴同向（快甩 180° 会被中点量化成两次 90°）：
				// 窗口内把两条记录合成一条（x+x→x2、x+x2→x'，份量 mod4 相加本就无损）
				cubeRotFastCoalesceMs: 500,
				// 姿态「停稳」判定：相邻两包夹角超过 eps 视为仍在运动；
				// 运动未停稳不提交，避免把转到一半（吸附量化提前贴到目标）的
				// 转动过早定案、吞掉还没转完的部分
				cubeRotStillMs: 80,
				cubeRotMotionEpsDeg: 12,
				cubeRotDwellMs: 520,
				cubeRotFlushMs: 160,
				// 中层带起的核心转动：陀螺仪数据未到时的预期队列窗口 / 已判定时的撤回时限
				sliceCoreExpectMs: 800,
				sliceRetractMs: 400,
				// 「转出去又转回来」的净零候选挂起上限：窗口内可与中层核心转动对账，超时静默失效
				rotNettedTtlMs: 1200,
				// 悬空队列结算前的静默期：最后一次中层落账后姿态需在基准上再停这么久
				sliceSettleDelayMs: 300,
				hiddenStickerMask: {},
				seamlessMode: false,
				customCubeScene: null,
				customCubeDraftMask: null,
				customStickerGroups: null,
				elements: {},
				modeOrder: ["practice", "memory", "formula", "library"],
				modeDefs: {
					practice: {
						meta: { label: "训练模式", icon: "trainIcon", title: "训练模式" },
						// 离开训练时留场景快照、回来时原样重建：训练 ↔ 记忆来回切不再丢进度与计时
						leave: function() {
							this.flushPracticeDetectionPrefs();
							this.capturePracticeSceneSnapshot();
						},
						enter: function() {
							this.solveDetectionMode = this.normalizeSolveDetectionMode(this.practiceStats && this.practiceStats.solveDetectionMode);
							this.renderDetectOpts();
							if (!this.restorePracticeSceneSnapshot()) {
								this.resetPracticeSceneAfterForeignMode();
							}
						}
					},
					formula: { meta: { label: "公式制作", icon: "formulaModeIcon", title: "公式制作" } },
					library: { meta: { label: "公式库", icon: "libraryIcon", title: "公式库" } }
				},
				initFns: [],
				events: {},

				addInit: function(fn) {
					if (typeof fn === "function") this.initFns.push(fn);
				},

				addMode: function(id, def) {
					if (id && def && def.meta) this.modeDefs[id] = def;
				},

				on: function(type, fn) {
					if (!type || typeof fn !== "function") return;
					(this.events[type] || (this.events[type] = [])).push(fn);
				},

				emit: function(type) {
					var args = Array.prototype.slice.call(arguments, 1);
					(this.events[type] || []).slice().forEach(function(fn) {
						try { fn.apply(app, args); }
						catch (error) { console.error("[App event] " + type, error); }
					});
				},

			init: function() {
				this.initFns.slice().forEach(function(fn) { fn.call(app); });
				this.refreshElements();
				this.renderKeys();

				this.loadFormulaEntries();
				this.loadPracticeStats();
				this.loadFormulaInputText();
				this.initTwisty();
					this.initTheme();
					this.initSiteHeader();
					this.renderMode("practice");
					this.bindUI();
					this.bindGroupSync();
					this.syncGroupState(false);
					this.setStatus("idle", "未连接");
					this.log("ready", "页面已就绪");
					if (!navigator.bluetooth) {
						this.setStatus("error", "浏览器不支持 Web Bluetooth");
						this.log("error", "请通过 Chrome/Edge 等支持 Web Bluetooth 的浏览器访问 localhost");
					}
					/* 壳里刚在别的魔方页连过魔方：本页自动接回去（原生链路没断，跳过设备选择器） */
					if (window.CkBleResume) { window.CkBleResume.attach(function() { app.connect(); }); }
				},

				bindGroupSync: function() {
					if (typeof this.onActiveGroupChanged === "function") {
						this.onActiveGroupChanged(function() { this.syncGroupState(true); }.bind(this));
					}
					if (typeof this.onGroupListChanged === "function") {
						this.onGroupListChanged(function() { this.renderGroupPicker(); }.bind(this));
					}
				},

				syncGroupState: function(readGroup) {
					if (!this.elements) return;
					if (readGroup && typeof this.getActiveGroupPlanText === "function") {
						this.formulaInputText = this.getActiveGroupPlanText();
					}
					this.syncGroupFormulas();
					var textarea = document.getElementById("formulaTextInput");
					var planTextarea = document.getElementById("planTextarea");
					var activeEl = document.activeElement;
					if (textarea && activeEl !== textarea) textarea.value = this.formulaInputText;
					if (planTextarea && activeEl !== planTextarea) planTextarea.value = this.formulaInputText;
					this.renderGroupPicker();
					this.updateSyncButton();
					if (this.elements.planBox && this.elements.planBox.classList.contains("isOpen")) {
						this.loadPlanSelectionState();
						this.renderPlanFormulaList();
						this.syncPlanTextarea();
					}
					this.formulaSolveTimes = this.getPracticeData().solveTimes;
					this.syncFormulaState();
					this.applyGroupMaskToCube();
					// 切换「选择同步」时 setSyncEnabled 也会走这里：那种情况下不能重置当前题目
					if (readGroup && this.isPracticeMode && !this._suppressPracticeReset) this.resetPracticeFormula();
					this.updatePracticeAoTimes();
				},

				syncFormulaState: function() {
					this.fillFormulaInputText(this.formulaInputText, false, false);
					if (!this.formulaInputText || !this.formulaInputText.trim()) {
						this.formulaInputEntries = [];
						this.importedFormulas = [];
						this.formulaImported = false;
						if (this.elements.practiceGrid) this.elements.practiceGrid.innerHTML = "";
						// 公式清空后不能还留着上一批缩略图场景
						this.clearThumbnailScenes();
						// 公式清空后主魔方不能还停在上一题的打乱态
						if (this.isPracticeMode) {
							this.initTwisty();
							this.renderMoves();
						}
						this.syncPracticeToggle();
						return;
					}
					if (!this.formulaInputEntries.length) {
						// 用户已显式决定过选择（initialized）且组里仍有全量公式 ⇒ 这是「清空到 0 个」，
						// 不能再按 planText 回填，否则切组/刷新后清空会失效。
						var initialized = typeof this.getTrainingSelectionInitialized === 'function'
							? this.getTrainingSelectionInitialized() : false;
						var allFormulas = typeof this.getAllFormulas === 'function' ? (this.getAllFormulas() || []) : [];
						if (initialized && allFormulas.length) {
							this.importedFormulas = [];
							this.formulaImported = false;
							if (this.elements.practiceGrid) this.elements.practiceGrid.innerHTML = "";
							this.clearThumbnailScenes();
							if (this.isPracticeMode) {
								this.initTwisty();
								this.renderMoves();
							}
							this.syncPracticeToggle();
							return;
						}
						this.importFormulaText(this.formulaInputText, "restore");
						this.formulaImported = true;
						return;
					}
					this.formulaImported = true;
					this.importedFormulas = this.formulaInputEntries.map(function(entry) {
						return { name: entry.name, alg: entry.alg, moves: entry.moves || [], image: entry.image || null, customSolvedState: entry.customSolvedState || null };
					});
					this.renderFormulaCards();
					this.syncPracticeToggle();
				},

				refreshElements: function() {
					this.elements = {
						cubeStage: document.getElementById("cubeStage"),
						keyToggle: document.getElementById("keyToggle"),
						keyDrawer: document.getElementById("keyDrawer"),
						keyHandle: document.getElementById("keyHandle"),
						keyBody: document.getElementById("keyBody"),
						practiceSolvedCheck: document.getElementById("practiceSolvedCheck"),
						modeSwitcher: document.getElementById("modeSwitcher"),
						modeCurrent: document.getElementById("modeCurrent"),
						modeIcon: document.getElementById("modeIcon"),
						modeLabel: document.getElementById("modeLabel"),
						modeMenu: document.getElementById("modeMenu"),
						connectBtn: document.getElementById("connectBtn"),
						gyroToggleBtn: document.getElementById("gyroToggleBtn"),
						resetBtn: document.getElementById("resetBtn"),
						alignBtn: document.getElementById("alignBtn"),
						seamlessToggleBtn: document.getElementById("seamlessToggleBtn"),
						exportFormulaBtn: document.getElementById("exportFormulaBtn"),
						confirmLibraryImportBtn: document.getElementById("confirmLibraryImportBtn"),
						copyLibTextBtn: document.getElementById("copyLibTextBtn"),
						libraryList: document.getElementById("libraryList"),
						libraryStatus: document.getElementById("libraryStatus"),
						practiceModeSelect: document.getElementById("practiceModeSelect"),
						orientationMoves: document.getElementById("orientationMoves"),
						draftList: document.getElementById("draftList"),
						statusPill: document.getElementById("statusPill"),
						deviceName: document.getElementById("deviceName"),
						moveCount: document.getElementById("moveCount"),
						moveList: document.getElementById("moveList"),
						log: document.getElementById("log"),
						lastTs: document.getElementById("lastTs"),
						manualMoves: document.getElementById("manualMoves"),
						customFinalStateBtn: document.getElementById("customFinalStateBtn"),
						formulaDropZone: document.getElementById("formulaDropZone"),
						chooseFormulaFileBtn: document.getElementById("chooseFormulaFileBtn") || document.getElementById("planImportBtn"),
						formulaFileInput: document.getElementById("formulaFileInput") || document.getElementById("planFileInput"),
						toggleTextImportBtn: document.getElementById("toggleTextImportBtn") || document.getElementById("planViewToggleBtn"),
						textImportBox: document.getElementById("textImportBox"),
						formulaTextInput: document.getElementById("formulaTextInput") || document.getElementById("planTextarea"),
						importFormulaTextBtn: document.getElementById("importFormulaTextBtn") || document.getElementById("planSaveBtn"),
						planBox: document.getElementById("planBox"),
						planExpandBtn: document.getElementById("planExpandBtn"),
						planPanel: document.getElementById("planPanel"),
						planViewToggleBtn: document.getElementById("planViewToggleBtn"),
						planImportBtn: document.getElementById("planImportBtn"),
						planContentArea: document.getElementById("planContentArea"),
						planFormulaList: document.getElementById("planFormulaList"),
						planTextarea: document.getElementById("planTextarea"),
						planCollapseBtn: document.getElementById("planCollapseBtn"),
						planCancelBtn: document.getElementById("planCancelBtn"),
						planSaveBtn: document.getElementById("planSaveBtn"),
						planFileInput: document.getElementById("planFileInput"),
						planCount: document.getElementById("planCount"),
						planDailyCount: document.getElementById("planDailyCount"),
						planSyncBtn: document.getElementById("planSyncBtn"),
						showFormulaThumbs: document.getElementById("showFormulaThumbs"),
						showPracticeFormula: document.getElementById("showPracticeFormula"),
						recordOrientation: document.getElementById("recordOrientation"),
						practiceFormulaText: document.getElementById("practiceFormulaText"),
						practiceFormulaToggle: document.getElementById("practiceFormulaToggle"),
						practiceAoTimes: document.getElementById("practiceAoTimes"),
						practiceFormulaCount: document.getElementById("practiceFormulaCount"),
						practiceFormulaName: document.getElementById("practiceFormulaName"),
						practiceGrid: document.getElementById("practiceGrid"),
						macHelp: document.getElementById("macHelp"),
						macHelpReason: document.getElementById("macHelpReason")
					};
				},

				/* 场景销毁：twistyjs 的 TwistyScene 没有 dispose 方法，这里手工收尾
				 * —— 摘掉 canvas 与容器、把画布尺寸归零释放绘制缓冲、断开 3D 对象引用。
				 * 反复重建（重置视图 / 切模式 / 缩略图重渲染）时不让旧场景留在内存里。
				 * 关于 GPU：twisty.js 用的是 THREE.CanvasRenderer（2D 画布软件渲染），
				 * 没有 WebGL 上下文 / 纹理 / FBO 需要释放；每份场景独占一个 canvas，
				 * 把 width/height 归零并脱离 DOM 就是它全部的可回收资源。
				 * 两个 rAF 动画循环（视图缓动 / 转动动画）在结束时自行置空，不会流失。 */
				disposeScene: function(scene) {
					if (!scene) return;
					try {
						if (scene._thumbContainer && this._thumbVisObserver) {
							this._thumbVisObserver.unobserve(scene._thumbContainer);
						}
					} catch (error) {}
					try {
						var canvas = typeof scene.getCanvas === "function" ? scene.getCanvas() : null;
						if (canvas) {
							canvas.width = 0;
							canvas.height = 0;
							if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
						}
					} catch (error) {}
					try {
						var dom = typeof scene.getDomElement === "function" ? scene.getDomElement() : null;
						if (dom && dom.parentNode) dom.parentNode.removeChild(dom);
					} catch (error) {}
					try {
						var twisty = typeof scene.getTwisty === "function" ? scene.getTwisty() : null;
						if (twisty) {
							if (Array.isArray(twisty.cubePieces)) twisty.cubePieces.length = 0;
							twisty._3d = null;
						}
					} catch (error) {}
				},

				// 缩略图场景整体回收（卡片重渲染 / 公式清空时调用）
				clearThumbnailScenes: function() {
					var scenes = this.thumbnailScenes || [];
					for (var i = 0; i < scenes.length; i++) {
						this.disposeScene(scenes[i]);
					}
					this.thumbnailScenes = [];
					if (this._thumbObserver) {
						try { this._thumbObserver.disconnect(); } catch (error) {}
						this._thumbObserver = null;
					}
					if (this._thumbVisObserver) {
						try { this._thumbVisObserver.disconnect(); } catch (error) {}
						this._thumbVisObserver = null;
					}
					if (this._thumbDragRaf) {
						try { window.cancelAnimationFrame(this._thumbDragRaf); } catch (error) {}
						this._thumbDragRaf = 0;
					}
				},

				// 缩略图「是否在视口内」标记：拖动旋转只重画在视口里的那些（长列表拖动不再整页刷）
				ensureThumbVisibilityObserver: function() {
					if (this._thumbVisObserver) return this._thumbVisObserver;
					if (typeof window.IntersectionObserver !== "function") return null;
					var self = this;
					this._thumbVisObserver = new IntersectionObserver(function(entries) {
						for (var i = 0; i < entries.length; i++) {
							var entry = entries[i];
							var scene = entry.target && entry.target._thumbScene;
							if (!scene) continue;
							scene._thumbVisible = !!entry.isIntersecting;
							// 重新进入视口时补上当前视角，避免滚动回来后角度还停在旧位置
							if (scene._thumbVisible && scene.setViewDrag) {
								scene.setViewDrag(self.thumbnailYaw, self.thumbnailPitch);
							}
						}
					}, { threshold: 0, rootMargin: "48px 0px" });
					return this._thumbVisObserver;
				},

				// 缩略图懒渲染：卡片进入视口（含提前 160px）才建场景
				ensureThumbObserver: function() {
					if (this._thumbObserver) return this._thumbObserver;
					if (typeof window.IntersectionObserver !== "function") return null;
					var self = this;
					this._thumbObserver = new IntersectionObserver(function(entries) {
						for (var i = 0; i < entries.length; i++) {
							var entry = entries[i];
							if (!entry.isIntersecting) continue;
							var node = entry.target;
							if (self._thumbObserver) {
								try { self._thumbObserver.unobserve(node); } catch (error) {}
							}
							var pending = node._thumbPending;
							node._thumbPending = null;
							// 卡片可能已被重渲染/清空：脱离文档的容器不再建场景，免得留下悬空 canvas
							if (!pending || !node.isConnected) continue;
							self.renderFormulaPreview(node, pending.state);
							if (self.seamlessMode) self.syncHiddenLook();
						}
					}, { threshold: 0.01, rootMargin: "160px 0px" });
					return this._thumbObserver;
				},

				initTwisty: function() {
					this.clearPendingCubeMove(false);
					// 重建前先销毁旧场景（canvas / 3D 引用），否则重置视图、切模式会一路堆内存
					this.disposeScene(this.twistyScene);
					this.twistyScene = null;
					this.elements.cubeStage.innerHTML = "";
					this.elements.cubeStage.dataset.roll = "0";
					this.orientationMatrix = this.identityMatrix();
					this.orientationMoves = [];
					this.viewYaw = 0;
					// 跟随模式下俯视 45°（打开陀螺仪后的固定视角），关闭后恢复原视角
					this.viewPitch = this.gyroFollow ? Math.PI / 4 : 0;
					this.twistyScene = new twistyjs.TwistyScene();
					this.elements.cubeStage.appendChild(this.twistyScene.getDomElement());
					this.twistyScene.initializeTwisty({
						type: "cube",
						dimension: this.cubeDimension,
						stickerWidth: 1.72,
						scale: 0.96,
						allowDragging: false,
						faceColors: [0xffffff, 0xf05a3b, 0x2dbb70, 0xffd447, 0xff941f, 0x2f69df]
					});
					this.prepareStickerScene(this.twistyScene);
					this.applyHiddenMask(this.twistyScene, this.hiddenStickerMask);
					if (this.seamlessMode) {
						this.applySeamlessMode(this.twistyScene, true);
						this.syncHiddenLook();
					}
					this.resizeTwisty();
					// 场景重建后（重置视图/切模式），陀螺仪跟随从正面向目标姿态平滑恢复；校准角不清空
					if (this.gyroFollow) {
						this.setViewDrag(this.viewYaw, this.viewPitch);
						this.reanchorGyroDisplay();
						if (this.gyroTargetQ) {
							this.gyroCurrentQ = this.currentDisplayQuat();
							this.startGyroAnimation();
						}
					}
				},

				resizeSceneToStage: function(scene, stage) {
					if (!scene || !stage) return;
					var rect = stage.getBoundingClientRect();
					var child = stage.firstElementChild;
					if (child) {
						child.style.width = rect.width + "px";
						child.style.height = rect.height + "px";
					}
					if (scene.resize) scene.resize();
				},

			resizeTwisty: function() {
				this.resizeSceneToStage(this.twistyScene, this.elements.cubeStage);
				this.resizeSceneToStage(this.customCubeScene, document.getElementById("customCubeStage"));
				// 训练模式缩略图随卡片尺寸变化重新适配（窗口缩放/旋转/侧栏展开等）。
				if (this.thumbnailScenes) {
					for (var i = 0; i < this.thumbnailScenes.length; i++) {
						if (this.thumbnailScenes[i] && this.thumbnailScenes[i].resize) {
							this.thumbnailScenes[i].resize();
						}
					}
				}
			},

			// 依容器宽度推导训练卡片布局：空间→列数→卡片宽→魔方缩略图大小（文字决定高度）。
			layoutPracticeCards: function() {
				if (!this.isPracticeMode) return;
				var list = this.elements.practiceGrid;
				if (!list) return;
				var w = list.clientWidth;
				if (!w) return;
				// 同宽只算一次，避免 ResizeObserver 因高度变化反复触发。
				if (this._lastPracticeWidth === w) return;
				this._lastPracticeWidth = w;
				var gap = 10;
				var ideal = 132; // 目标卡片宽
				var cols = Math.round((w + gap) / (ideal + gap));
				if (cols < 2) cols = 2;
				if (cols > 7) cols = 7;
				var cardW = (w - gap * (cols - 1)) / cols;
				// 列数决定卡片宽；魔方缩略图横向匹配卡片内容区宽度（不封顶），
				// 立方体为正方形→横向即决定纵向；卡片高由 flex 自动 = 魔方高 + 文字高。
				list.style.gridTemplateColumns = "repeat(" + cols + ", minmax(0, 1fr))";
				list.style.setProperty("--cols", String(cols));
				var previews = list.querySelectorAll(".statePreview");
				for (var i = 0; i < previews.length; i++) {
					var pv = previews[i];
					pv.style.width = "100%";
					pv.style.height = "auto";
					var pw = pv.clientWidth;
					if (!pw) continue;
					list.style.setProperty("--thumb", pw + "px");
					var inner = pv.querySelector("div");
					if (inner) {
						inner.style.width = pw + "px";
						inner.style.height = pw + "px";
					}
				}
				var self = this;
				requestAnimationFrame(function() {
					if (!self.thumbnailScenes) return;
					for (var j = 0; j < self.thumbnailScenes.length; j++) {
						if (self.thumbnailScenes[j] && self.thumbnailScenes[j].resize) {
							self.thumbnailScenes[j].resize();
						}
					}
				});
			},

				toggleSeamlessMode: function() {
					this.seamlessMode = !this.seamlessMode;
					var btn = this.elements.seamlessToggleBtn;
					if (btn) {
						if (this.seamlessMode) {
							btn.classList.add("isActive");
						} else {
							btn.classList.remove("isActive");
						}
					}
					// Apply to main twisty scene
					this.applySeamlessMode(this.twistyScene, this.seamlessMode);
					// Apply to thumbnail scenes
					if (this.thumbnailScenes) {
						for (var i = 0; i < this.thumbnailScenes.length; i++) {
							this.applySeamlessMode(this.thumbnailScenes[i], this.seamlessMode);
						}
					}
					// Apply to custom cube scene
					if (this.customCubeScene) {
						this.applySeamlessMode(this.customCubeScene, this.seamlessMode);
					}
					this.syncHiddenLook();
				},

				applySeamlessMode: function(scene, enable) {
					if (!scene || !scene.getTwisty) {
						return;
					}
					var twisty = scene.getTwisty();
					if (twisty && twisty.toggleSeamlessMode) {
						twisty.toggleSeamlessMode(twisty, enable);
					}
					if (scene.render) {
						scene.render();
					}
				},

				syncHiddenLook: function() {
					var scenes = [this.twistyScene];
					if (this.thumbnailScenes) {
						scenes = scenes.concat(this.thumbnailScenes);
					}
					if (this.customCubeScene) {
						scenes.push(this.customCubeScene);
					}
					for (var s = 0; s < scenes.length; s++) {
						var scene = scenes[s];
						if (!scene) {
							continue;
						}
						if (this.seamlessMode) {
							if (!scene._seamlessHiddenMaterial) {
								scene._seamlessHiddenMaterial = new THREE.MeshBasicMaterial({
									color: 0x9aa0aa,
									opacity: 1,
									transparent: false
								});
							}
							scene._customHiddenMaterial = scene._seamlessHiddenMaterial;
						} else {
							if (!scene._defaultHiddenMaterial) {
								scene._defaultHiddenMaterial = new THREE.MeshBasicMaterial({
									color: 0x9aa0aa,
									opacity: 0.28,
									transparent: true
								});
							}
							scene._customHiddenMaterial = scene._defaultHiddenMaterial;
						}
						this.applyHiddenMask(scene, this.hiddenStickerMask);
					}
				},

				bindUI: function() {
					var self = this;
					document.querySelectorAll("#modeNav, #sideNav").forEach(function(navigation) {
						navigation.addEventListener("click", function(event) {
							var option = event.target.closest("[data-mode]");
							if (option) {
								self.switchMode(option.getAttribute("data-mode"));
								if (navigation.id === "sideNav" && window.matchMedia("(orientation: portrait)").matches) self.closeSideNav();
							}
						});
					});
					var panelHandle = document.getElementById("panelHandle");
					var panelOverlay = document.getElementById("panelOverlay");
					var keyboardToggle = document.getElementById("keyToggle");
					var keyboardHandle = document.getElementById("keyHandle");

					document.querySelectorAll("[data-action-panel-toggle]").forEach(function(toggle) {
						toggle.addEventListener("click", function() { self.togglePanel(); });
					});
					if (panelHandle) {
						panelHandle.addEventListener("click", function() { self.closePanel(); });
						this.bindPanelDrag(panelHandle);
					}
					if (panelOverlay) panelOverlay.addEventListener("click", function(event) {
						if (event.target === panelOverlay) self.closePanel();
					});
					if (keyboardToggle) keyboardToggle.addEventListener("click", function() { self.toggleKeys(); });
					if (keyboardHandle) {
						keyboardHandle.addEventListener("click", function(event) {
							if (self._keyHandleDragged) {
								self._keyHandleDragged = false;
								event.preventDefault();
								return;
							}
							self.closeKeys();
						});
						this.bindKeyDrag(keyboardHandle);
					}
					this.bindKeyDismiss();
					var layoutMenu = document.getElementById("layoutMenuToggle");
					var railScrim = document.getElementById("sideNavScrim");
					if (layoutMenu) layoutMenu.addEventListener("click", function() { self.toggleSideNav(); });
					if (railScrim) railScrim.addEventListener("click", function() { self.closeSideNav(); });
					window.addEventListener("orientationchange", function() { self.syncSideNav(); });
					this.syncSideNav();
					var fullscreenToggle = document.getElementById("fullscreenToggle");
					if (fullscreenToggle) fullscreenToggle.addEventListener("click", function() { self.toggleFullscreen(); });
					document.addEventListener("fullscreenchange", function() {
						self.syncFullscreen();
						requestAnimationFrame(function() { self.resizeTwisty(); });
					});
					document.addEventListener("webkitfullscreenchange", function() {
						self.syncFullscreen();
						requestAnimationFrame(function() { self.resizeTwisty(); });
					});
					this.syncFullscreen();
					this.elements.modeSwitcher.addEventListener("click", function(event) {
						var option = event.target.closest("[data-mode]");
						if (option) {
							event.preventDefault();
							event.stopPropagation();
							self.closeModeMenu();
							self.switchMode(option.getAttribute("data-mode"));
							return;
						}
						self.toggleModeMenu();
						event.stopPropagation();
					});
					this.elements.modeSwitcher.addEventListener("keydown", function(event) {
						if (event.target.closest("[data-mode]")) {
							return;
						}
						if (event.key === "Enter" || event.key === " ") {
							self.toggleModeMenu();
							event.preventDefault();
						}
					});
				window.addEventListener("resize", function() {
					self.resizeTwisty();
					self.layoutPracticeCards();
					self.syncKeySize();
				});
				if (window.ResizeObserver) {
					new ResizeObserver(function() {
						self.resizeTwisty();
					}).observe(self.elements.cubeStage);
					// 训练模式卡片随列表宽度变化实时重算列数与缩略图尺寸。
					this.thumbnailResizeObserver = new ResizeObserver(function() {
						self.layoutPracticeCards();
					});
					if (this.elements.practiceGrid) {
						this.thumbnailResizeObserver.observe(this.elements.practiceGrid);
					}
				}
					this.bindViewDrag();
					document.addEventListener("keydown", function(event) {
						var panelOverlay = document.getElementById("panelOverlay");
						if (event.key === "Tab" && panelOverlay && panelOverlay.classList.contains("isOpen")) {
							var focusable = Array.from(panelOverlay.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')).filter(function(node) { return node.offsetParent !== null; });
							if (focusable.length) {
								var first = focusable[0];
								var last = focusable[focusable.length - 1];
								if (event.shiftKey && document.activeElement === first) { last.focus(); event.preventDefault(); }
								else if (!event.shiftKey && document.activeElement === last) { first.focus(); event.preventDefault(); }
							}
						}
						if (event.key === "Escape") {
							self.closeKeys();
							self.closePanel();
							self.closeSideNav();
							self.closeModeMenu();
							return;
						}
						// 焦点在文本输入控件内时跳过所有转动快捷键（含 Backspace 逆元），保证正常打字/删字。
						var keyTarget = event.target;
						if (keyTarget && (keyTarget.tagName === "INPUT" || keyTarget.tagName === "TEXTAREA" || keyTarget.tagName === "SELECT" || keyTarget.isContentEditable)) {
							return;
						}
						var keyMap = {
							u: "U",
							r: "R",
							f: "F",
							d: "D",
							l: "L",
							b: "B",
							x: "x",
							y: "y",
							z: "z"
						};
						var move = keyMap[event.key && event.key.toLowerCase()];
						// 训练模式同样支持键盘转（输入框内已在上方提前返回，撤销逻辑不受影响）
						if (move && self.currentMode !== "library" && !event.altKey && !event.ctrlKey && !event.metaKey) {
							self.playMove(self.wideMode || event.shiftKey ? move.toLowerCase() : move, "keyboard", Date.now());
						}
						if (event.key === "Backspace" && !event.altKey && !event.ctrlKey && !event.metaKey) {
							self.playLastMoveInverse("keyboard");
						}
					});
					var pressInsideMenuContainer = null;
					document.addEventListener("mousedown", function(event) {
						var inMode = self.elements.modeSwitcher.contains(event.target);
						var inPractice = self.elements.practiceModeSelect && self.elements.practiceModeSelect.contains(event.target);
						pressInsideMenuContainer = inMode ? "mode" : (inPractice ? "practice" : null);
					});
					document.addEventListener("mouseup", function() {
						if (pressInsideMenuContainer) {
							pressInsideMenuContainer = null;
							return;
						}
						self.closeModeMenu();
						self.closePracticeModeMenu();
					});
				},

				isPortraitLayout: function() {
					return window.matchMedia("(orientation: portrait)").matches;
				},

				renderKeys: function() {
					var body = document.getElementById("keyBody");
					if (body && !body.firstElementChild) body.innerHTML = this.getManualMovesHtml();
				},

				getKeyBounds: function() {
					var drawer = document.getElementById("keyDrawer");
					if (!drawer) return this.isPortraitLayout() ? { small: 112, large: 318 } : { small: 96, large: 297 };
					var portrait = this.isPortraitLayout();
					var wasLarge = drawer.classList.contains("isLarge");
					var inlineSize = portrait ? drawer.style.height : drawer.style.width;
					if (portrait) drawer.style.height = "";
					else drawer.style.width = "";
					drawer.classList.remove("isLarge");
					var small = portrait ? drawer.getBoundingClientRect().height : drawer.getBoundingClientRect().width;
					drawer.classList.add("isLarge");
					var large = portrait ? drawer.getBoundingClientRect().height : drawer.getBoundingClientRect().width;
					drawer.classList.toggle("isLarge", wasLarge);
					if (portrait) drawer.style.height = inlineSize;
					else drawer.style.width = inlineSize;
					return { small: small, large: large };
				},

				setKeySize: function(large) {
					var drawer = document.getElementById("keyDrawer");
					if (!drawer) return;
					var bounds = this.getKeyBounds();
					drawer.classList.toggle("isLarge", !!large);
					drawer.classList.remove("isPreviewLarge");
					var size = large ? bounds.large : bounds.small;
					if (this.isPortraitLayout()) {
						drawer.style.width = "";
						drawer.style.height = "";
					} else {
						drawer.style.height = "";
						drawer.style.width = "";
					}
					document.documentElement.style.setProperty("--keyboard-drawer-height", size + "px");
				},

				syncKeyMode: function(mode) {
					this.setKeySize(mode === "formula");
				},

				syncKeySize: function() {
					var drawer = document.getElementById("keyDrawer");
					if (drawer) this.setKeySize(drawer.classList.contains("isLarge"));
				},

				toggleKeys: function() {
					var drawer = document.getElementById("keyDrawer");
					if (drawer && drawer.classList.contains("isOpen")) this.closeKeys();
					else this.openKeys();
				},

				openKeys: function() {
					var drawer = document.getElementById("keyDrawer");
					var toggle = document.getElementById("keyToggle");
					if (!drawer) return;
					drawer.classList.add("isOpen");
					drawer.setAttribute("aria-hidden", "false");
					if (toggle) {
						toggle.setAttribute("aria-expanded", "true");
						toggle.setAttribute("aria-label", "关闭键盘");
						toggle.title = "关闭键盘";
					}
				},

				closeKeys: function() {
					var drawer = document.getElementById("keyDrawer");
					var toggle = document.getElementById("keyToggle");
					if (drawer) {
						var keepLarge = drawer.classList.contains("isLarge");
						drawer.classList.remove("isOpen", "isDragging", "isPreviewLarge");
						drawer.setAttribute("aria-hidden", "true");
						this.setKeySize(keepLarge);
					}
					if (toggle) {
						toggle.setAttribute("aria-expanded", "false");
						toggle.setAttribute("aria-label", "打开键盘");
						toggle.title = "打开键盘";
						if (document.activeElement === toggle) toggle.blur();
					}
				},

				bindKeyDismiss: function() {
					if (this._keyDrawerDismissBound) return;
					this._keyDrawerDismissBound = true;
					var self = this;
					function isInsideKeyboard(target, event) {
						var drawer = document.getElementById("keyDrawer");
						var toggle = document.getElementById("keyToggle");
						var path = event && typeof event.composedPath === "function" ? event.composedPath() : [];
						return !!(target && ((drawer && (drawer.contains(target) || path.indexOf(drawer) >= 0)) || (toggle && (toggle.contains(target) || path.indexOf(toggle) >= 0))));
					}
					document.addEventListener("focusin", function(event) {
						var drawer = document.getElementById("keyDrawer");
						if (drawer && drawer.classList.contains("isOpen") && !isInsideKeyboard(event.target, event)) self.closeKeys();
					});
					document.addEventListener("pointerdown", function(event) {
						var drawer = document.getElementById("keyDrawer");
						if (drawer && drawer.classList.contains("isOpen") && !isInsideKeyboard(event.target, event)) self.closeKeys();
					}, true);
					window.addEventListener("blur", function() { self.closeKeys(); });
				},

				bindKeyDrag: function(handle) {
					var self = this;
					var drawer = handle.closest(".keyDrawer");
					var start = 0, startSize = 0, currentSize = 0, delta = 0, dragging = false, dragBounds = null;
					handle.addEventListener("pointerdown", function(event) {
						dragging = true;
						delta = 0;
						self._keyHandleDragged = false;
						var portrait = self.isPortraitLayout();
						dragBounds = self.getKeyBounds();
						start = portrait ? event.clientY : event.clientX;
						startSize = portrait ? drawer.getBoundingClientRect().height : drawer.getBoundingClientRect().width;
						currentSize = startSize;
						drawer.classList.add("isDragging");
						handle.setPointerCapture(event.pointerId);
						event.preventDefault();
					});
					handle.addEventListener("pointermove", function(event) {
						if (!dragging) return;
						var current = self.isPortraitLayout() ? event.clientY : event.clientX;
						delta = current - start;
						var bounds = dragBounds || self.getKeyBounds();
						currentSize = Math.max(0, Math.min(bounds.large, startSize - delta));
						drawer.classList.toggle("isPreviewLarge", !drawer.classList.contains("isLarge") && currentSize > bounds.small + 1);
						if (self.isPortraitLayout()) drawer.style.height = currentSize + "px";
						else drawer.style.width = currentSize + "px";
						document.documentElement.style.setProperty("--keyboard-drawer-height", currentSize + "px");
						if (Math.abs(delta) >= 6) self._keyHandleDragged = true;
						event.preventDefault();
					});
					function finishDrag(event) {
						if (!dragging) return;
						dragging = false;
						var bounds = dragBounds || self.getKeyBounds();
						if (currentSize < bounds.small * 0.58) {
							self.closeKeys();
							if (event && handle.hasPointerCapture && handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
							return;
						}
						if (Math.abs(delta) < 6) {
							drawer.classList.remove("isDragging", "isPreviewLarge");
							if (event && handle.hasPointerCapture && handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
							return;
						}
						var large = currentSize >= (bounds.small + bounds.large) / 2;
						drawer.classList.remove("isDragging", "isPreviewLarge");
						self.setKeySize(large);
						if (event && handle.hasPointerCapture && handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
					}
					handle.addEventListener("pointerup", finishDrag);
					handle.addEventListener("pointercancel", finishDrag);
				},

				toggleSideNav: function() {
					if (this.isPortraitLayout()) {
						document.body.classList.toggle("railOpen");
					} else {
						document.body.classList.toggle("railExpanded");
					}
					this.syncSideNav();
				},

				closeSideNav: function() {
					document.body.classList.remove("railOpen", "railExpanded");
					this.syncSideNav();
				},

				syncSideNav: function() {
					var portrait = this.isPortraitLayout();
					var rail = document.getElementById("sideNav");
					var scrim = document.getElementById("sideNavScrim");
					var menu = document.getElementById("layoutMenuToggle");
					if (portrait) document.body.classList.remove("railExpanded");
					else document.body.classList.remove("railOpen");
					var expanded = portrait ? document.body.classList.contains("railOpen") : document.body.classList.contains("railExpanded");
					if (rail) rail.setAttribute("aria-hidden", portrait && !expanded ? "true" : "false");
					if (scrim) scrim.setAttribute("aria-hidden", portrait && expanded ? "false" : "true");
					if (menu) {
						menu.setAttribute("aria-expanded", expanded ? "true" : "false");
						menu.setAttribute("aria-label", expanded ? "收起左侧栏" : "展开左侧栏");
						menu.title = expanded ? "收起左侧栏" : "展开左侧栏";
					}
				},

				organizeOps: function() {
					var body = document.getElementById("modeOpsBody");
					var view = document.querySelector("aside.modeView");
					if (!body || !view || !window.AppUI) return;
					this.closePanel();
					window.AppUI.organizeOps({
						body: body,
						view: view,
						mode: this.currentMode
					});
				},

				togglePanel: function() {
					var overlay = document.getElementById("panelOverlay");
					if (overlay && overlay.classList.contains("isOpen")) this.closePanel();
					else this.openPanel();
				},

				bindPanelDrag: function(handle) {
					var self = this;
					var drawer = handle.closest(".panelDrawer");
					var start = 0, delta = 0, dragging = false;
					handle.addEventListener("pointerdown", function(event) {
						dragging = true; delta = 0;
						start = self.isPortraitLayout() ? event.clientY : event.clientX;
						handle.setPointerCapture(event.pointerId);
						drawer.style.transition = "none";
					});
					handle.addEventListener("pointermove", function(event) {
						if (!dragging) return;
						var current = self.isPortraitLayout() ? event.clientY : event.clientX;
						delta = current - start;
						delta = self.isPortraitLayout() ? Math.max(0,delta) : Math.min(0,delta);
						drawer.style.transform = self.isPortraitLayout() ? "translateY("+delta+"px)" : "translateX("+delta+"px)";
					});
					function finishDrag() {
						if (!dragging) return;
						dragging = false;
						drawer.style.transition = "";
						drawer.style.transform = "";
						if (Math.abs(delta)>64) self.closePanel();
					}
					handle.addEventListener("pointerup",finishDrag);
					handle.addEventListener("pointercancel",finishDrag);
				},
				openPanel: function() {
					var overlay = document.getElementById("panelOverlay");
					var toggles = document.querySelectorAll("[data-action-panel-toggle]");
					if (!overlay) return;
					this._panelFocus = document.activeElement;
					if (this.isPortraitLayout()) this.closeSideNav();
					overlay.classList.add("isOpen");
					overlay.setAttribute("aria-hidden", "false");
					toggles.forEach(function(toggle) { toggle.setAttribute("aria-expanded", "true"); toggle.setAttribute("aria-label", "关闭操作面板"); toggle.title = "关闭操作面板"; });
					var primary = document.getElementById("connectBtn");
					if (primary) requestAnimationFrame(function() { primary.focus(); });
				},

				closePanel: function() {
					var overlay = document.getElementById("panelOverlay");
					var toggles = document.querySelectorAll("[data-action-panel-toggle]");
					var wasOpen = overlay && overlay.classList.contains("isOpen");
					if (overlay) {
						overlay.classList.remove("isOpen");
						overlay.setAttribute("aria-hidden", "true");
					}
					toggles.forEach(function(toggle) { toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-label", "展开操作面板"); toggle.title = "展开操作面板"; });
					if (wasOpen && this._panelFocus && this._panelFocus.focus) {
						this._panelFocus.focus();
					}
				},

				toggleFullscreen: function() {
					var self = this;
					var active = document.fullscreenElement || document.webkitFullscreenElement;
					var owner = active ? document : document.documentElement;
					var method = active ? (document.exitFullscreen || document.webkitExitFullscreen) :
						(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
					if (!method) {
						self.showToast("当前浏览器不支持全屏");
						return;
					}
					var action = method.call(owner);
					if (action && action.catch) {
						action.catch(function() { self.showToast("当前环境无法切换全屏"); });
					}
				},

				syncFullscreen: function() {
					var active = !!(document.fullscreenElement || document.webkitFullscreenElement);
					document.body.classList.toggle("isFullscreen", active);
					var label = document.getElementById("fullscreenLabel");
					var button = document.getElementById("fullscreenToggle");
					if (label) label.textContent = active ? "退出" : "全屏";
					if (button) { button.setAttribute("aria-label", active ? "退出全屏" : "进入全屏"); button.setAttribute("aria-pressed", active ? "true" : "false"); button.title = active ? "退出全屏" : "进入全屏"; }
				},

				toggleModeMenu: function() {
					var isOpen = this.elements.modeSwitcher.classList.toggle("isOpen");
					this.elements.modeSwitcher.setAttribute("aria-expanded", isOpen ? "true" : "false");
					this.elements.modeCurrent.setAttribute("aria-expanded", isOpen ? "true" : "false");
				},

				closeModeMenu: function() {
					this.elements.modeSwitcher.classList.remove("isOpen");
					this.elements.modeSwitcher.setAttribute("aria-expanded", "false");
					this.elements.modeCurrent.setAttribute("aria-expanded", "false");
				},

				togglePracticeMenu: function() {
					var element = this.elements.practiceModeSelect;
					var isOpen = element.classList.toggle("isOpen");
					element.querySelector(".practiceModeCurrent").setAttribute("aria-expanded", isOpen ? "true" : "false");
				},

				closePracticeModeMenu: function() {
					var element = this.elements.practiceModeSelect;
					if (element) {
						element.classList.remove("isOpen");
						element.querySelector(".practiceModeCurrent").setAttribute("aria-expanded", "false");
					}
				},

				syncPracticeMode: function() {
					var element = this.elements.practiceModeSelect;
					if (element) {
						var meta = {
							sequence: "顺序模式",
							random: "随机模式",
							loop: "循环模式"
						};
						var currentValue = this.practiceMode || "sequence";
						element.querySelector(".practiceModeCurrentText").textContent = meta[currentValue] || meta.sequence;
						var order = ["sequence", "random", "loop"].filter(function(item) {
							return item !== currentValue;
						});
						element.querySelector(".practiceModeMenu").innerHTML = order.map(function(item) {
							return '<button class="practiceModeOption" type="button" data-value="' + item + '" role="menuitem">' + meta[item] + '</button>';
						}).join("");
					}
				},

				getModeMeta: function(mode) {
					return this.modeDefs[mode] && this.modeDefs[mode].meta || null;
				},

				switchMode: function(mode) {
					if (!this.getModeMeta(mode)) {
						return;
					}
					if (mode === this.currentMode && document.querySelector("aside.modeView")) {
						return;
					}
					var sourceMode = this.currentMode;
					var enteringFormulaMode = mode === "formula" && sourceMode !== "formula";
					var savedViewYaw = this.viewYaw || 0;
					var savedViewPitch = this.viewPitch || 0;
					this.saveInputText();
					var formulaTransferText = null;
					var formulaTextAppended = false;
					var makerDraftIds = null;
					if (sourceMode === "formula" && mode !== "formula") {
						if (this.isRecordingFormula) {
							this.stopFormulaRecording();
						}
						this.formulaOrganizeMode = false;
						this.dragFormulaId = null;
						formulaTransferText = this.buildFormulaExport();
						// 制作草稿：只把「真正导出得出去」的条目（name 非空且 moves 非空）交给弹层，
						// 用户点「添加至当前组/其它组」成功后清掉这些，未命名/空公式保留。
						makerDraftIds = (this.formulaEntries || []).filter(function(entry) {
							return entry && entry.name && entry.moves && entry.moves.length;
						}).map(function(entry) {
							return entry.id;
						});
					}
					if (sourceMode === "library" && mode === "practice") {
						if (this.suppressLibraryTransferOnce) {
							this.suppressLibraryTransferOnce = false;
						} else {
							formulaTransferText = this.buildLibExport();
						}
					}
					if (formulaTransferText !== null && formulaTransferText.trim()) {
						// 库来源不带草稿 id：库导出绝不动制作草稿
						this.showGroupPicker(formulaTransferText, sourceMode, sourceMode === "formula" ? makerDraftIds : null);
						formulaTextAppended = false;
					}
					this.renderMode(mode);
					if (formulaTextAppended) {
						this.importFormulaText(this.formulaInputText, sourceMode === "library" ? "library" : "formula");
						var addedCount = 0;
						if (sourceMode === "formula" && this.formulaEntries) {
							addedCount = this.formulaEntries.filter(function(f) { return f.selected; }).length;
						}
						if (addedCount > 0) {
							this.showToast("已添加 " + addedCount + " 个公式到状态列表");
						}
					}
					if (enteringFormulaMode) {
						this.resetView();
						return;
					}
					this.setViewDrag(savedViewYaw, savedViewPitch);
				},

				setModeChrome: function(mode) {
					var meta = this.getModeMeta(mode);
					var self = this;
					var order = this.modeOrder.filter(function(item) {
						return item !== mode && self.getModeMeta(item);
					});
					document.title = meta.title;
					this.elements.modeLabel.textContent = meta.label;
					this.elements.modeIcon.className = "modeIcon " + meta.icon;
					this.elements.modeMenu.innerHTML = order.map(function(item) {
						var itemMeta = self.getModeMeta(item);
						return '<button class="modeOption" type="button" data-mode="' + item + '" role="menuitem"><span class="modeIcon ' + itemMeta.icon + '" aria-hidden="true"></span><span class="modeText">' + itemMeta.label + '</span></button>';
					}).join("");
					document.querySelectorAll(".modeNavBtn[data-mode]").forEach(function(button) {
						var selected = button.getAttribute("data-mode") === mode;
						button.classList.toggle("isActive", selected);
						if (selected) button.setAttribute("aria-current", "page");
						else button.removeAttribute("aria-current");
					});
				},

				renderMode: function(mode) {
					var view = document.querySelector("aside.modeView");
					if (!view) {
						return;
					}
					var prev = this.modeDefs[this.currentMode];
					if (this.currentMode !== mode && prev && typeof prev.leave === "function") prev.leave.call(this);
					this.currentMode = mode;
					this.isPracticeMode = mode === "practice";
					if (!this.isPracticeMode) {
						this.cancelSolvedAdvance();
					}
					this.setModeChrome(mode);
					view.outerHTML = this.getModeHtml(mode);
					this.refreshElements();
					this.bindModeUI();
					this.updateSyncButton();
					this.syncConnectionUi();
					this.fillFormulaInputText(this.formulaInputText, false, false);
					this.renderFormulaCards();
					this.renderMoves();
					this.renderFormulaList();
					this.renderLibs();
					this.renderGroupPicker();
					this.applyGroupMaskToCube();
					this.syncKeyMode(mode);
				if (mode === "library") {
					this.loadFormulaLibraries();
				}
				var def = this.modeDefs[mode];
				if (def && typeof def.enter === "function") def.enter.call(this);
				this.organizeOps();
			},

				getModeHtml: function(mode) {
					var def = this.modeDefs[mode];
					if (def && typeof def.html === "function") return def.html.call(this);
					if (mode === "practice") {
						return this.getPracticeHtml();
					}
					if (mode === "library") {
						return this.getLibraryHtml();
					}
					if (mode === "formula") {
						return this.getMakerHtml();
					}
					return this.getPracticeHtml();
				},

				getMacHelpHtml: function() {
					return '<section id="macHelp" class="viewSec macHelp" aria-live="polite"><strong>MAC 地址提示</strong><p>请输入智能硬件的MAC地址（xx:xx:xx:xx:xx:xx），你可以通过 <code>chrome://bluetooth-internals/#devices</code> 找到MAC地址，或者修改以下配置让csTimer自动获取蓝牙地址：<br>Chrome：在浏览器设置里打开 <code>chrome://flags/#enable-experimental-web-platform-features</code><br>Bluefy：在浏览器设置里开启 <code>Enable BLE Advertisements</code></p><div id="macHelpReason" class="macHelpReason"></div></section>';
				},

				getViewHead: function(title) {
					return '<header class="viewHead"><div class="viewHeadContent"><h1>' + title + '</h1></div></header>';
				},

				getSeamlessToggleHtml: function(inHeader) {
					var label = inHeader ? '' : '<span class="toggleLabel">无缝模式</span>';
					var switchHtml = inHeader ? '' : '<span class="toggleSwitch"></span>';
					return (inHeader ? '' : '<div class="controls" style="margin-top: 10px;">') + '<button id="seamlessToggleBtn" class="seamlessToggle" type="button" title="切换无缝模式：色块变大无空隙，隐藏色块显示为不透明灰色">' + label + switchHtml + '</button>' + (inHeader ? '' : '</div>');
				},

				getGroupSelectorHtml: function() {
					// 公式组卡片：组选择条 + 「自定义本组复原状态」。
					// 复原状态（隐藏贴纸掩码）是按组存的，所以这个入口必须挂在组上，
					// 不能再放到操作面板顶部的全局区（那里看着像全局设置）。
					return '<div class="groupCard" id="groupCard"><div class="memoryLibraryBar sharedGroupBar" id="sharedGroupBar"><button id="planSyncBtn" class="planSyncBtn memoryLibraryIconBtn" type="button" title="选择同步：训练列表跟随「规划记忆」的勾选（点亮＝同步，熄灭＝各自保存）" aria-label="选择同步：训练列表与规划记忆的勾选是否联动" aria-pressed="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 0 0-15-6.7L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 15 6.7L21 16"/><path d="M21 21v-5h-5"/></svg></button><div id="sharedGroupSelector" class="memoryLibrarySelector" style="flex:1 1 auto"><button id="sharedGroupCurrent" class="memoryLibraryCurrent" type="button" aria-haspopup="true" aria-expanded="false"><span id="sharedGroupCurrentText" class="memoryLibraryCurrentText"></span><span class="memoryLibraryChevron"></span></button><div id="sharedGroupMenu" class="memoryLibraryMenu" role="menu"></div></div><input id="sharedGroupNameInput" class="memoryLibraryNameInput" type="text" maxlength="30"><button id="sharedGroupAddBtn" class="memoryLibraryIconBtn" type="button" title="新建组"><svg class="memoryIconPlus" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M8 3V13M3 8H13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><svg class="memoryIconAddCheck" width="16" height="16" viewBox="0 0 16 16" fill="none" style="display:none"><path d="M3 8L6.5 11.5L13 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button id="sharedGroupRenameBtn" class="memoryLibraryIconBtn" type="button" title="重命名组"><svg class="memoryIconPencil" width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M11.5 2.5L13.5 4.5L5 13L2 14L3 11L11.5 2.5Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9.5 4.5L11.5 6.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><svg class="memoryIconCheck" width="16" height="16" viewBox="0 0 16 16" fill="none" style="display:none"><path d="M3 8L6.5 11.5L13 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button id="sharedGroupDeleteBtn" class="memoryLibraryIconBtn" type="button" title="删除组"><svg class="memoryIconTrash" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg><svg class="memoryIconClose" width="16" height="16" viewBox="0 0 16 16" fill="none" style="display:none"><path d="M3 3L13 13M13 3L3 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></div><button id="customFinalStateBtn" class="button secondary groupStateBtn" type="button" aria-expanded="false" title="勾选本组已经复原的贴纸：被隐藏的贴纸不参与该组的解题判定，逐组独立保存">自定义本组复原状态</button></div><div id="planBox" class="planBox"><button id="planExpandBtn" class="planExpandBtn" type="button" aria-expanded="false"><span class="planExpandLabel">规划学习</span></button><div id="planPanel" class="planPanel"><div class="planPanelContent"><div class="planViewToggle"><button id="planViewToggleBtn" class="planViewBtn" type="button" data-view="list"><svg class="planViewIconList" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg><svg class="planViewIconText" style="display:none" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg><span class="planViewToggleText">文本编辑</span></button><button id="planImportBtn" class="planViewBtn planImportBtn" type="button"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>导入公式</button></div><div id="planContentArea" class="planContentArea"><div id="planFormulaListWrap" class="planFormulaListWrap"><div id="planFormulaList" class="planFormulaList"></div></div><div id="planTextEditWrap" class="planTextEditWrap"><textarea id="planTextarea" class="planTextarea" spellcheck="false" placeholder="输入公式，每行一个，格式：名称:公式 如 PLL-T:R U R..."></textarea></div></div><div class="planDailyRow"><label class="planDailyLabel">每日公式数 <input id="planDailyCount" class="planDailyInput" type="number" min="1" max="999" value="10"></label><span id="planCount" class="planCount">[0]/[10]</span></div><div id="planImportErrors" class="planImportErrors" hidden></div><div class="memoryDialogActions planPanelActions"><button id="planCancelBtn" class="button secondary" type="button">取消</button><button id="planSaveBtn" class="button" type="button">保存</button></div></div><button id="planCollapseBtn" class="planCollapseBtn" type="button"><span class="collapseChevrons"><span></span><span></span></span>收起</button></div></div><input id="planFileInput" class="hiddenFileInput" type="file" accept=".txt,text/plain">';
				},

				getFormulaImportHtml: function(showThumbOption, practiceCards, includeGroupControls) {
					var groupControls = includeGroupControls === false ? "" : this.getGroupSelectorHtml();
					return '<section class="viewSec stateImport memoryManageSection" id="formulaImport">' + groupControls + (showThumbOption ? '<div class="stateOptionRow"><label class="stateOptions smartCheck"><input id="showFormulaThumbs" type="checkbox"><span class="checkVisual"></span><span>显示公式缩略图</span></label></div>' : "") + (practiceCards ? '<label id="practiceFormulaToggle" class="practiceFormulaToggle smartCheck"><span id="practiceFormulaCount" class="practiceFormulaCount">共0个</span><span id="practiceFormulaName" class="practiceFormulaName"></span><input id="showPracticeFormula" type="checkbox"><span class="checkVisual"></span><span id="practiceFormulaText">显示公式</span></label><div id="practiceAoTimes" class="practiceAoTimes"><div class="practiceAoTime"><span>本次</span><strong>--</strong></div><div class="practiceAoTime"><span>AO5</span><strong>--</strong></div><div class="practiceAoTime"><span>AO10</span><strong>--</strong></div><div class="practiceAoTime"><span>AO50</span><strong>--</strong></div></div>' : "") + '<div id="practiceGrid" class="practiceGrid"></div></section>';
				},

				getDiagnosticsHtml: function(hidden) {
					var cls = hidden ? ' class="practiceDiagnostics" aria-hidden="true"' : ' class="history"';
					if (hidden) {
						return '<section' + cls + '><strong id="deviceName">-</strong><strong id="moveCount">0</strong><span id="lastTs">--:--</span><div id="moveList"></div><div id="log"></div></section>';
					}
					return '<section' + cls + '><div class="historyTitle"><span>最近转动</span><span id="lastTs">--:--</span></div><div id="moveList" class="moveList"></div><div id="log" class="log"></div></section>';
				},

				getManualMovesHtml: function() {
					return '<section class="viewSec"><div class="moves" id="manualMoves" aria-label="手动测试转动"><div class="keyboardExtraMoves"><button class="moveButton" type="button" data-move="U" data-base="U">U</button><button class="moveButton" type="button" data-move="R" data-base="R">R</button><button class="moveButton" type="button" data-move="F" data-base="F">F</button><button class="moveButton" type="button" data-move="D" data-base="D">D</button><button class="moveButton" type="button" data-move="L" data-base="L">L</button><button class="moveButton" type="button" data-move="B" data-base="B">B</button><button class="moveButton" type="button" data-move="U&#39;" data-base="U">U&#39;</button><button class="moveButton" type="button" data-move="R&#39;" data-base="R">R&#39;</button><button class="moveButton" type="button" data-move="F&#39;" data-base="F">F&#39;</button><button class="moveButton" type="button" data-move="D&#39;" data-base="D">D&#39;</button><button class="moveButton" type="button" data-move="L&#39;" data-base="L">L&#39;</button><button class="moveButton" type="button" data-move="B&#39;" data-base="B">B&#39;</button><button class="moveButton" type="button" data-move="M">M</button><button class="moveButton" type="button" data-move="E">E</button><button class="moveButton" type="button" data-move="S">S</button><button class="moveButton" type="button" data-move="M&#39;">M&#39;</button><button class="moveButton" type="button" data-move="E&#39;">E&#39;</button><button class="moveButton" type="button" data-move="S&#39;">S&#39;</button></div><div class="keyboardRotationMoves"><button class="moveButton rotation" type="button" data-move="x">x</button><button class="moveButton rotation" type="button" data-move="y">y</button><button class="moveButton rotation" type="button" data-move="z">z</button><button class="moveButton rotation" type="button" data-move="x&#39;">x&#39;</button><button class="moveButton rotation" type="button" data-move="y&#39;">y&#39;</button><button class="moveButton rotation" type="button" data-move="z&#39;">z&#39;</button></div><div class="keyboardControlRow"><button class="moveButton keyBackspace" id="keyBackspace" type="button" aria-label="退格" title="退格"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5H9.5c-.7 0-1.3.4-1.7 1l-4.8 6c-.4.5-.4 1.3 0 1.8l4.8 6c.4.6 1 1 1.7 1H19c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm-2.3 10.6L14.2 17l-2.5-2.5L9.2 17 7 14.8l2.5-2.5L7 9.8 9.2 7.6l2.5 2.5 2.5-2.5 2.3 2.2-2.5 2.5 2.5 2.5z" fill="currentColor"/></svg></button><button class="moveButton keyShiftIcon" id="keyShift" type="button" aria-label="双层操作" title="双层操作" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l8 8h-5v8H9v-8H4z" fill="currentColor"/></svg></button></div></div></section>';
				},

				updateManualMoveLabels: function() {
					var buttons = document.querySelectorAll(".keyboardExtraMoves .moveButton[data-base]");
					for (var i = 0; i < buttons.length; i++) {
						var button = buttons[i];
						var base = button.getAttribute("data-base");
						var isPrime = button.getAttribute("data-move").indexOf("'") >= 0;
						var newMove = (this.wideMode ? base.toLowerCase() : base) + (isPrime ? "'" : "");
						button.setAttribute("data-move", newMove);
						button.textContent = newMove;
					}
				},

				getPracticeHtml: function() {
					return '<aside class="modeView practiceView">' + this.getViewHead("训练模式") + '<section class="viewSec"><div class="controls practiceControls"><div id="practiceModeSelect" class="practiceModeSelect" aria-label="练习切换模式"><button class="practiceModeCurrent" type="button" aria-haspopup="true" aria-expanded="false"><span class="practiceModeCurrentText">顺序模式</span><span class="practiceModeChevron" aria-hidden="true"></span></button><div class="practiceModeMenu" role="menu"><button class="practiceModeOption" type="button" data-value="sequence" role="menuitem">顺序模式</button><button class="practiceModeOption" type="button" data-value="random" role="menuitem">随机模式</button><button class="practiceModeOption" type="button" data-value="loop" role="menuitem">循环模式</button></div></div></div></section>' + this.getMacHelpHtml() + '' + this.getFormulaImportHtml(false, true) + this.getDiagnosticsHtml(true) + '</aside>';
				},

				getLibraryHtml: function() {
					// 两个动作各管一件事：勾选的公式「进训练」还是「取文本」，按钮文案直接说清楚。
					return '<aside class="modeView libraryView">' + this.getViewHead("公式库") + '<section class="viewSec"><div class="controls libraryControls"><button id="confirmLibraryImportBtn" class="button" type="button" title="把勾选的公式追加到当前公式组，并切换到训练模式">导入到训练</button><button id="copyLibTextBtn" class="button secondary" type="button" title="复制勾选公式的文本；剪贴板不可用时会打开文本框，可手动复制或下载">复制文本</button></div></section>' + this.getMacHelpHtml() + '<section class="viewSec"><div id="libraryStatus" class="importStatus">正在读取公式库</div><div id="libraryList" class="libraryList"></div></section>' + this.getDiagnosticsHtml(true) + '</aside>';
				},

				getMakerHtml: function() {
					return '<aside class="modeView makerView">' + this.getViewHead("公式制作") + '<section class="viewSec"><div class="controls formulaControls"><button id="exportFormulaBtn" class="button secondary" type="button" title="查看 / 编辑公式文本，可复制、下载，或保存回制作列表">公式文本</button>' + this.getRecordOrientationToggleHtml() + '</div></section>' + this.getMacHelpHtml() + '<section class="viewSec"><div id="draftList" class="draftList"></div></section>' + this.getDiagnosticsHtml(true) + '</aside>';
				},

				// 制作模式「录制转体」偏好：默认开；关掉时整体转体不进公式
				getRecordOrientationToggleHtml: function() {
					return '<label id="recordOrientationToggle" class="smartCheck recordOrientationToggle" title="打开后整体转体（x/y/z）也录进公式：真机上转双层会落成「外层 + 转体」两步"><input id="recordOrientation" type="checkbox"' + (this.recordOrientation !== false ? ' checked' : '') + '><span class="checkVisual"></span><span>录制转体</span></label>';
				},

				bindOnce: function(element, key, handler) {
					if (!element || element.dataset[key]) {
						return;
					}
					element.dataset[key] = "1";
					handler(element);
				},

				bindModeUI: function() {
					var self = this;
					if (this.isPracticeMode) {
						var practiceRoot = document.querySelector(".practiceView");
						this.ensureDetectOpts(practiceRoot);
						this.ensureAufOpts(practiceRoot);
					}
					this.bindOnce(this.elements.connectBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							if (self.connected) {
								self.disconnect();
							} else {
								self.connect();
							}
						});
					});
					this.bindOnce(this.elements.resetBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							self.resetView();
						});
					});
					this.bindOnce(this.elements.alignBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							self.alignState();
						});
					});
					this.bindOnce(this.elements.seamlessToggleBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							self.toggleSeamlessMode();
						});
						if (self.seamlessMode) {
							element.classList.add("isActive");
						}
					});
					this.bindOnce(this.elements.gyroToggleBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							self.toggleGyroFollow();
						});
					});
					this.bindOnce(this.elements.customFinalStateBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							self.openCustomStateDialog(element);
						});
					});
					this.bindOnce(this.elements.exportFormulaBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							// 制作模式的文本框：编辑后「保存到草稿」写回列表，别和「导出」混为一谈
							self.openFormulaExport({
								anchor: element,
								title: "公式文本",
								saveLabel: "保存到草稿",
								hint: "改完点「保存到草稿」写回制作列表；只取文本请用「复制文本」或「下载 TXT」。"
							});
						});
					});
					this.bindOnce(this.elements.recordOrientation, "smartBound", function(element) {
						element.checked = self.recordOrientation !== false;
						element.addEventListener("change", function() {
							self.recordOrientation = !!element.checked;
							self.savePracticeStats();
						});
					});
					this.bindOnce(this.elements.confirmLibraryImportBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							// 「导入到训练」：追加到当前组 + 切训练（保存后刷新链路不动）
							self.importPickedLibs();
						});
					});
					this.bindOnce(this.elements.copyLibTextBtn, "smartBound", function(element) {
						element.addEventListener("click", function() {
							// 「复制文本」：只导出文本，不再偷偷导入
							self.openLibExport(element);
						});
					});
					this.bindOnce(this.elements.practiceModeSelect, "smartBound", function(element) {
						self.syncPracticeMode();
						element.querySelector(".practiceModeCurrent").addEventListener("click", function(event) {
							event.stopPropagation();
							self.togglePracticeMenu();
						});
						element.querySelector(".practiceModeMenu").addEventListener("click", function(event) {
							var option = event.target.closest("[data-value]");
							if (option) {
								var value = option.getAttribute("data-value");
								self.practiceMode = value === "random" ? "random" : (value === "loop" ? "loop" : "sequence");
								self.randomBag = [];
								self.syncPracticeMode();
								self.closePracticeModeMenu();
								self.savePracticeStats();
							}
						});
					});
					this.bindOnce(this.elements.orientationMoves, "smartBound", function(element) {
						element.addEventListener("click", function(event) {
							var button = event.target.closest("[data-move]");
							if (button) {
								self.playMove(button.getAttribute("data-move"), "manual", Date.now());
							}
						});
					});
					this.bindOnce(this.elements.manualMoves, "smartBound", function(element) {
						element.addEventListener("click", function(event) {
							var button = event.target.closest("[data-move]");
							if (button) {
								self.playMove(button.getAttribute("data-move"), "manual", Date.now());
								return;
							}
							var control = event.target.closest("#keyBackspace, #keyShift");
							if (control && control.id === "keyBackspace") {
								self.playLastMoveInverse("manual");
							} else if (control && control.id === "keyShift") {
								self.wideMode = !self.wideMode;
								control.classList.toggle("isActive", !!self.wideMode);
								control.setAttribute("aria-pressed", String(!!self.wideMode));
								self.updateManualMoveLabels();
							}
						});
					});
					if ((this.elements.formulaDropZone || this.elements.planExpandBtn) && !(this.elements.formulaDropZone && this.elements.formulaDropZone.dataset.smartBound) && !(this.elements.planExpandBtn && this.elements.planExpandBtn.dataset.smartBound)) {
						this.bindFormulaImport();
					}
					if (this.elements.draftList && !this.elements.draftList.dataset.smartBound) {
						this.bindFormulaList();
					}
					if (this.elements.libraryList && !this.elements.libraryList.dataset.smartBound) {
						this.bindLibList();
					}
					if (!this._sharedGroupBound) {
						this._sharedGroupBound = true;
						var self = this;

						function exitGroupEdit() {
							var bar = document.getElementById('sharedGroupBar');
							if (bar) bar.classList.remove('isEditing', 'isCreating');
						}
						function confirmGroupEdit() {
							var bar = document.getElementById('sharedGroupBar');
							var nameInput = document.getElementById('sharedGroupNameInput');
							var newName = nameInput ? nameInput.value.trim() : '';
							if (bar && bar.classList.contains('isCreating')) {
								if (newName && typeof self.createFormulaGroup === 'function') {
									self.createFormulaGroup(newName);
								}
							} else if (bar && bar.classList.contains('isEditing')) {
								if (newName && typeof self.renameFormulaGroup === 'function') {
									self.renameFormulaGroup(typeof self.getActiveGroupId === 'function' ? self.getActiveGroupId() : null, newName);
								}
							}
							if (bar) bar.classList.remove('isEditing', 'isCreating');
						}

						document.addEventListener('click', function(e) {
							var current = e.target.closest('#sharedGroupCurrent');
							var option = e.target.closest('.memoryLibraryOption[data-group-id]');
							var addBtn = e.target.closest('#sharedGroupAddBtn');
							var renameBtn = e.target.closest('#sharedGroupRenameBtn');
							var deleteBtn = e.target.closest('#sharedGroupDeleteBtn');
							var customBtn = e.target.closest('#sharedCustomStateBtn');
							var syncBtn = e.target.closest('#planSyncBtn');
							var bar = document.getElementById('sharedGroupBar');
							var selector = document.getElementById('sharedGroupSelector');

							// 「选择同步」按钮：training 列表要不要跟着「规划记忆」的勾选走
							if (syncBtn) {
								if (typeof self.togglePlanSync === 'function') {
									self.togglePlanSync();
								}
								return;
							}
							if (current) {
								if (selector) selector.classList.toggle('isOpen');
								return;
							}
							if (option) {
								var gid = option.getAttribute('data-group-id');
								if (gid && typeof self.setActiveGroupId === 'function') {
									self.setActiveGroupId(gid);
								}
								if (selector) selector.classList.remove('isOpen');
								exitGroupEdit();
								return;
							}
							if (selector && selector.classList.contains('isOpen') && !selector.contains(e.target)) {
								selector.classList.remove('isOpen');
							}
							if (bar && (bar.classList.contains('isEditing') || bar.classList.contains('isCreating'))) {
								if (!bar.contains(e.target)) {
									exitGroupEdit();
								}
							}
							if (addBtn) {
								if (bar && bar.classList.contains('isCreating')) {
									confirmGroupEdit();
								} else {
									exitGroupEdit();
									if (bar) bar.classList.add('isCreating');
									var nameInput = document.getElementById('sharedGroupNameInput');
									if (nameInput) { nameInput.value = ''; nameInput.focus(); }
								}
								return;
							}
							if (renameBtn) {
								if (bar && bar.classList.contains('isEditing')) {
									confirmGroupEdit();
								} else {
									exitGroupEdit();
									if (bar) bar.classList.add('isEditing');
									var nameInput = document.getElementById('sharedGroupNameInput');
									if (nameInput) {
										nameInput.value = typeof self.getActiveGroupName === 'function' ? self.getActiveGroupName() : '';
										nameInput.focus();
										nameInput.select();
									}
								}
								return;
							}
							if (deleteBtn) {
								if (bar && bar.classList.contains('isCreating')) {
									exitGroupEdit();
									return;
								}
								// 只剩一个组时没有「删完还能用」的状态：直接说明，不弹确认框
								var groupsNow = typeof self.getFormulaGroups === 'function' ? (self.getFormulaGroups() || []) : [];
								if (groupsNow.length <= 1) {
									self.showToast("至少保留一个公式组");
									return;
								}
								if (typeof self.deleteFormulaGroup === 'function') {
									var gname = typeof self.getActiveGroupName === 'function' ? self.getActiveGroupName() : '';
									self.openNoticePrompt({
										title: "删除公式组",
										message: '确定删除组「' + gname + '」？该组的所有公式和记忆数据将被永久删除。',
										confirmText: "删除",
										warning: true,
										onConfirm: function() {
											var deleted = self.deleteFormulaGroup(typeof self.getActiveGroupId === 'function' ? self.getActiveGroupId() : null);
											if (deleted === false) {
												// 兜底：真正被下面的数据层挡回来时也要有反应
												self.showToast("至少保留一个公式组");
											}
										}
									});
								}
								return;
							}
							if (customBtn) {
								var origBtn = document.getElementById('customFinalStateBtn');
								if (origBtn) {
									origBtn.click();
								} else {
									if (typeof self.openCustomStateDialog === 'function') {
										self.openCustomStateDialog();
									}
								}
							}
						});
						document.addEventListener('keydown', function(e) {
							var nameInput = document.getElementById('sharedGroupNameInput');
							if (e.target === nameInput) {
								if (e.key === 'Enter') {
									e.preventDefault();
									confirmGroupEdit();
								} else if (e.key === 'Escape') {
									e.preventDefault();
									exitGroupEdit();
								}
							}
						});
					}
				},

				cloneStickerMask: function(mask) {
					var clone = {};
					for (var key in mask || {}) {
						if (mask[key]) {
							clone[key] = true;
						}
					}
					return clone;
				},

				prepareStickerScene: function(scene) {
					if (!scene || !scene.getTwisty) {
						return;
					}
					var twisty = scene.getTwisty();
					if (!twisty || !twisty.cubePieces) {
						return;
					}
					var dimension = twisty.options.dimension;
					for (var faceIndex = 0; faceIndex < twisty.cubePieces.length; faceIndex++) {
						var face = twisty.cubePieces[faceIndex];
						for (var stickerIndex = 0; stickerIndex < face.length; stickerIndex++) {
							var sticker = face[stickerIndex];
							var mesh = sticker[1].children[0];
							sticker[1]._customFaceletIndex = this.matrixToFaceletIndex(sticker[0], dimension);
							mesh._customColoredMaterial = mesh.materials[0];
						}
					}
				},

				matrixToFaceletIndex: function(matrix, dimension) {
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
				},

				// 隐藏贴纸：就是普通贴纸，只是把它的材质换成灰色。
				// 颜色属于贴纸本身（出生面决定，转动不改），所以「遮住哪些色片」
				// 就是「哪些贴纸当前被换成灰色」，不需要任何位置换算。
				applyHiddenMask: function(scene, mask) {
					if (!scene || !scene.getTwisty) {
						return;
					}
					var twisty = scene.getTwisty();
					if (!twisty || !twisty.cubePieces) {
						return;
					}
					if (!scene._customHiddenMaterial) {
						scene._customHiddenMaterial = new THREE.MeshBasicMaterial({
							color: 0x9aa0aa,
							opacity: 0.28,
							transparent: true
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
					if (scene.render) {
						scene.render();
					}
				},

				// 贴纸「区域分组」的默认口径：按位置算出来的区域 + 类型。
				// 注意别再叫 getStickerGroupKey —— 下面那个同名函数才是对外入口，
				// 两者重名会让兜底分支变成自己调自己（栈溢出），
				// 连带把自定义状态浮层的拖拽/联动隐藏/尺寸重算全部带崩。
				getStickerPositionGroupKey: function(faceletIndex) {
					var face = Math.floor(faceletIndex / 9);
					var index = faceletIndex % 9;
					var row = Math.floor(index / 3);
					var col = index % 3;
					var type = index === 4 ? "center" : (row !== 1 && col !== 1 ? "corner" : "edge");
					var area = "second";
					if (face === 3) {
						area = "bottom-face";
					} else if (face === 0) {
						area = "top-face";
					} else if (row === 2) {
						area = "first-layer";
					} else if (row === 0) {
						area = "third-layer";
					}
					return area + ":" + type;
				},

				getStickerGroupKey: function(faceletIndex) {
					var groups = this.customStickerGroups;
					if (groups && groups[faceletIndex]) {
						return groups[faceletIndex];
					}
					return this.getStickerPositionGroupKey(faceletIndex);
				},

				buildStickerGroups: function(scene) {
					var groups = {};
					var twisty = scene && scene.getTwisty && scene.getTwisty();
					if (!twisty || !twisty.cubePieces) {
						return groups;
					}
					var dimension = twisty.options.dimension;
					for (var faceIndex = 0; faceIndex < twisty.cubePieces.length; faceIndex++) {
						var face = twisty.cubePieces[faceIndex];
						for (var stickerIndex = 0; stickerIndex < face.length; stickerIndex++) {
							var sticker = face[stickerIndex];
							var identity = sticker[1]._customFaceletIndex;
							var currentPosition = this.matrixToFaceletIndex(sticker[0], dimension);
							groups[identity] = this.getStickerPositionGroupKey(currentPosition);
						}
					}
					return groups;
				},

				getStickerGroup: function(faceletIndex) {
					var group = this.getStickerGroupKey(faceletIndex);
					var members = [];
					for (var i = 0; i < 54; i++) {
						if (this.getStickerGroupKey(i) === group) {
							members.push(i);
						}
					}
					return members;
				},

				toggleStickerGroup: function(faceletIndex) {
					var members = this.getStickerGroup(faceletIndex);
					var shouldHide = false;
					for (var i = 0; i < members.length; i++) {
						if (!this.customCubeDraftMask[members[i]]) {
							shouldHide = true;
							break;
						}
					}
					for (var j = 0; j < members.length; j++) {
						var member = members[j];
						if (!shouldHide) {
							delete this.customCubeDraftMask[member];
							continue;
						}
						this.customCubeDraftMask[member] = true;
					}
					this.applyHiddenMask(this.customCubeScene, this.customCubeDraftMask);
					this.updateCustomStateHint();
				},

				updateCustomStateHint: function() {
					var hint = document.getElementById("customStateHint");
					if (!hint) {
						return;
					}
					var count = Object.keys(this.customCubeDraftMask || {}).length;
					hint.textContent = "拖动旋转视角，点击贴纸切换同区域同类贴纸 · 已隐藏 " + count + " 张";
				},

				syncThumbMask: function() {
					for (var i = 0; i < this.thumbnailScenes.length; i++) {
						this.applyHiddenMask(this.thumbnailScenes[i], this.hiddenStickerMask);
					}
				},

				copyTwistyState: function(sourceScene, targetScene) {
					var source = sourceScene && sourceScene.getTwisty && sourceScene.getTwisty();
					var target = targetScene && targetScene.getTwisty && targetScene.getTwisty();
					if (!source || !target || !source.cubePieces || !target.cubePieces) {
						return;
					}
					for (var faceIndex = 0; faceIndex < source.cubePieces.length; faceIndex++) {
						for (var stickerIndex = 0; stickerIndex < source.cubePieces[faceIndex].length; stickerIndex++) {
							var sourceSticker = source.cubePieces[faceIndex][stickerIndex];
							var targetSticker = target.cubePieces[faceIndex][stickerIndex];
							targetSticker[0].copy(sourceSticker[0]);
							targetSticker[1].matrix.copy(sourceSticker[1].matrix);
							targetSticker[1].update();
						}
					}
				},

				openCustomStateDialog: function(anchor) {
					var self = this;
					var existing = document.getElementById("customStateInline");
					if (existing) {
						this.closeInlineExpansion(existing, anchor || this.elements.customFinalStateBtn);
						return;
					}
					anchor = anchor || this.elements.customFinalStateBtn;
					// 浮层跟着按钮走：按钮现在长在公式组卡片里，浮层就展开在组卡片内；
					// 老位置（全局操作区）留作兜底，免得其它入口点进来时无处可挂。
					var host = anchor && (anchor.closest("#groupCard") || anchor.closest(".globalOps") || anchor.closest(".viewSec") || anchor.parentElement);
					if (!host) { return; }
					this.customCubeDraftMask = this.cloneStickerMask(this.hiddenStickerMask);
					var expansion = document.createElement("section");
					expansion.id = "customStateInline";
					expansion.className = "inlineBox customStateInline";
					expansion.setAttribute("aria-labelledby", "customStateTitle");
					expansion.innerHTML = '<div class="inlineCard"><div class="customStateHeader"><strong id="customStateTitle">自定义魔方复原状态</strong><button id="closeCustomStateBtn" class="button secondary small" type="button">收起</button></div><div id="customCubeStage" class="customCubeStage"></div><p id="customStateHint" class="customStateHint"></p><div class="customStateActions"><button id="showAllStickersBtn" class="button secondary" type="button">显示全部</button><div class="customStateActionRight"><button id="cancelCustomStateBtn" class="button secondary" type="button">取消</button><button id="confirmCustomStateBtn" class="button" type="button">确认</button></div></div></div>';
					host.appendChild(expansion);
					anchor.setAttribute("aria-expanded", "true");
					var stage = expansion.querySelector("#customCubeStage");
					var closeBox = function() {
						document.removeEventListener("keydown", onKeyDown, true);
						self.closeInlineExpansion(expansion, anchor, function() {
							self.customCubeScene = null;
							self.customCubeDraftMask = null;
							self.customStickerGroups = null;
						});
					};
					var onKeyDown = function(event) {
						if (event.key === "Escape") {
							event.preventDefault();
							event.stopPropagation();
							closeBox();
						}
					};
					document.addEventListener("keydown", onKeyDown, true);
					expansion.querySelector("#closeCustomStateBtn").addEventListener("click", closeBox);
					expansion.querySelector("#cancelCustomStateBtn").addEventListener("click", closeBox);
					expansion.querySelector("#showAllStickersBtn").addEventListener("click", function() {
						self.customCubeDraftMask = {};
						self.applyHiddenMask(self.customCubeScene, self.customCubeDraftMask);
						self.updateCustomStateHint();
					});
					expansion.querySelector("#confirmCustomStateBtn").addEventListener("click", function() {
						self.hiddenStickerMask = self.cloneStickerMask(self.customCubeDraftMask);
						self.applyHiddenMask(self.twistyScene, self.hiddenStickerMask);
						if (typeof self.setActiveGroupCustomMask === "function") {
							self.setActiveGroupCustomMask(self.hiddenStickerMask);
						}
						self.syncThumbMask();
						closeBox();
					});
					requestAnimationFrame(function() {
						expansion.classList.add("isOpen");
						self.customCubeScene = new twistyjs.TwistyScene();
						stage.appendChild(self.customCubeScene.getDomElement());
						self.customCubeScene.initializeTwisty({
							type: "cube",
							dimension: self.cubeDimension,
							stickerWidth: 1.72,
							scale: 0.96,
							allowDragging: false,
							faceColors: [0xffffff, 0xf05a3b, 0x2dbb70, 0xffd447, 0xff941f, 0x2f69df]
						});
						self.prepareStickerScene(self.customCubeScene);
						if (self.orientationMoves.length > 0) {
							var orientTwistyMoves = [];
							for (var oi = 0; oi < self.orientationMoves.length; oi++) {
								var om = self.normalizeMove(self.orientationMoves[oi]);
								if (om) {
									om = self.mapManualMove(om);
									orientTwistyMoves.push(om.twisty);
								}
							}
							if (orientTwistyMoves.length > 0) {
								self.customCubeScene.applyMoves(orientTwistyMoves);
							}
						}
						self.customStickerGroups = self.buildStickerGroups(self.customCubeScene);
						if (self.twistyScene.getViewState && self.customCubeScene.setViewState) {
							self.customCubeScene.setViewState(self.twistyScene.getViewState());
						}
						self.applyHiddenMask(self.customCubeScene, self.customCubeDraftMask);
						if (self.seamlessMode) {
							self.applySeamlessMode(self.customCubeScene, true);
						}
						self.bindCustomCubeDrag(stage);
						self.resizeTwisty();
						self.updateCustomStateHint();
					});
				},
				bindCustomCubeDrag: function(stage) {
					var self = this;
					var drag = { active: false, moved: false, x: 0, y: 0, yaw: this.viewYaw, pitch: this.viewPitch, currentYaw: this.viewYaw, currentPitch: this.viewPitch };
					stage.addEventListener("pointerdown", function(event) {
						if (event.button !== 0 || !self.customCubeScene) {
							return;
						}
						drag.active = true;
						drag.moved = false;
						drag.x = event.clientX;
						drag.y = event.clientY;
						drag.yaw = drag.currentYaw;
						drag.pitch = drag.currentPitch;
						// 抓不到指针（比如指针已失效）不能把整套拖拽连带打断，
						// 捕获失败时退化成普通事件流继续拖。
						try {
							stage.setPointerCapture(event.pointerId);
						} catch (error) {
						}
						event.preventDefault();
					});
					stage.addEventListener("pointermove", function(event) {
						if (!drag.active) {
							return;
						}
						var dx = event.clientX - drag.x;
						var dy = event.clientY - drag.y;
						if (!drag.moved && Math.sqrt(dx * dx + dy * dy) < 5) {
							return;
						}
						drag.moved = true;
						stage.classList.add("isDragging");
						var rect = stage.getBoundingClientRect();
						var scale = (Math.PI / 4) / Math.max(140, Math.min(rect.width, rect.height) * 0.45);
						drag.currentYaw = drag.yaw - dx * scale;
						drag.currentPitch = drag.pitch + dy * scale;
						var length = Math.sqrt(drag.currentYaw * drag.currentYaw + drag.currentPitch * drag.currentPitch);
						var limit = Math.PI / 4;
						if (length > limit) {
							drag.currentYaw = drag.currentYaw / length * limit;
							drag.currentPitch = drag.currentPitch / length * limit;
						}
						self.customCubeScene.setViewDrag(drag.currentYaw, drag.currentPitch);
						event.preventDefault();
					});
					var finish = function(event) {
						if (!drag.active) {
							return;
						}
						drag.active = false;
						stage.classList.remove("isDragging");
						try {
							stage.releasePointerCapture(event.pointerId);
						} catch (error) {
						}
						if (!drag.moved && self.customCubeScene && self.customCubeScene.getStickerAt) {
							var hit = self.customCubeScene.getStickerAt(event.clientX, event.clientY);
							var twisty = self.customCubeScene.getTwisty();
							if (hit && twisty && twisty.cubePieces[hit.faceIndex]) {
								var sticker = twisty.cubePieces[hit.faceIndex][hit.stickerIndex][1];
								self.toggleStickerGroup(sticker._customFaceletIndex);
							}
						}
					};
					stage.addEventListener("pointerup", finish);
					stage.addEventListener("pointercancel", finish);
				},

				syncConnectionUi: function() {
					if (this.elements.connectBtn) {
						if (this.connected) {
							this.setConnectLabel(this.deviceName ? this.deviceName : "已连接");
							this.elements.connectBtn.classList.add("isActive");
						} else {
							this.setConnectLabel("连接魔方");
							this.elements.connectBtn.classList.remove("isActive");
						}
					}
					if (this.elements.deviceName) {
						this.setDevice(this.deviceName, this.batteryLevel);
					}
				},

				loadFormulaEntries: function() {
					try {
						var saved = storageManager.getJson("smartCubeFormulaEntries", []);
						var self = this;
						this.formulaEntries = Array.isArray(saved) ? saved.map(function(item) {
							var moves = Array.isArray(item.moves) ? item.moves : [];
							var alg = item.alg || moves.join(" ");
							var compressedAlg = self.compressAlgText(alg);
							return {
								id: item.id || String(Date.now() + Math.random()),
								name: item.name || "",
								alg: compressedAlg,
								moves: compressedAlg ? self.parseMoveSequence(compressedAlg) : [],
								editingMoves: false
							};
						}) : [];
					} catch (error) {
						this.formulaEntries = [];
					}
				},

				saveFormulaEntries: function() {
					var data = this.formulaEntries.map(function(item) {
						return {
							id: item.id,
							name: item.name || "",
							alg: item.alg || (item.moves || []).join(""),
							moves: item.moves || []
						};
					});
					storageManager.setJson("smartCubeFormulaEntries", data);
					if (this.markDataDirty) {
						this.markDataDirty();
					}
				},

				loadPracticeStats: function() {
					var saved = storageManager.getJson(PRACTICE_STATS_KEY, null);
					// 旧数据里的 3（结构口径）读入即归一化为 2：先记住库里的原值，读完再决定要不要回写
					var rawMode = saved && saved.solveDetectionMode;
					if (!saved) {
						this.practiceStats = { schemaVersion: 3, groups: {}, solveDetectionMode: 2 };
					} else if (saved.schemaVersion === 3 && saved.groups) {
						this.practiceStats = saved;
						this.practiceStats.solveDetectionMode = this.normalizeSolveDetectionMode(saved.solveDetectionMode);
					} else {
						var groupId = (typeof this.getActiveGroupId === 'function') ? this.getActiveGroupId() : 'lib_default';
						this.practiceStats = {
							schemaVersion: 3,
							groups: {}
						};
						if (saved.solveTimes) {
							this.practiceStats.groups[groupId] = { solveTimes: saved.solveTimes };
						}
						this.savePracticeStats();
					}
					this.solveDetectionMode = this.normalizeSolveDetectionMode(this.practiceStats.solveDetectionMode);
					this.aufPreEnabled = !!this.practiceStats.aufPre;
					this.aufPostEnabled = !!this.practiceStats.aufPost;
					// 偏好持久化：显示公式 / 显示缩略图 / 录制转体（老数据无字段时取默认值）
					this.showPracticeFormula = this.practiceStats.showPracticeFormula === true;
					this.showFormulaThumbs = this.practiceStats.showFormulaThumbs === true;
					this.recordOrientation = this.practiceStats.recordOrientation !== false;
					// 旧值归一化后回写一次（必须放在上面读完偏好之后：savePracticeStats 会把当前运行态刷进库）
					if (rawMode !== undefined && rawMode !== null && this.solveDetectionMode !== Number(rawMode)) {
						this.practiceStats.solveDetectionMode = this.solveDetectionMode;
						this.savePracticeStats();
					}
					var groupData = this.getPracticeData();
					this.formulaSolveTimes = groupData.solveTimes;
				},

				savePracticeStats: function() {
					this.practiceStats.schemaVersion = 3;
					this.practiceStats.aufPre = !!this.aufPreEnabled;
					this.practiceStats.aufPost = !!this.aufPostEnabled;
					// 偏好：三个开关都随练习统计一起存，刷新后照旧
					this.practiceStats.showPracticeFormula = !!this.showPracticeFormula;
					this.practiceStats.showFormulaThumbs = !!this.showFormulaThumbs;
					this.practiceStats.recordOrientation = this.recordOrientation !== false;
					storageManager.setJson(PRACTICE_STATS_KEY, this.practiceStats);
					if (this.markDataDirty) {
						this.markDataDirty();
					}
				},

				getPracticeData: function() {
					var gid = (typeof this.getActiveGroupId === 'function') ? this.getActiveGroupId() : 'lib_default';
					if (!this.practiceStats.groups) this.practiceStats.groups = {};
					if (!this.practiceStats.groups[gid]) {
						this.practiceStats.groups[gid] = { solveTimes: {} };
					}
					return this.practiceStats.groups[gid];
				},

				clearMaker: function() {
					this.formulaEntries = [];
					this.formulaExportTextOverride = "";
					this.activeFormulaId = null;
					this.isRecordingFormula = false;
					this.formulaOrganizeMode = false;
					this.dragFormulaId = null;
					this.saveFormulaEntries();
				},

				loadFormulaLibraries: function() {
					var self = this;
					if (this.formulaLibraryLoaded) {
						this.renderLibs();
						return;
					}
					if (this.formulaLibraryLoading) {
						return;
					}
					this.formulaLibraryLoading = true;
					this.renderLibs();
					// 只读索引（库清单）。每个库的具体公式等展开时再读，
					// 这样首屏不会一次拉 134 个文件。
					fetch("../algs/index.json", { cache: "no-store" }).then(function(response) {
						if (!response.ok) {
							throw new Error("HTTP " + response.status);
						}
						return response.json();
					}).then(function(indexData) {
						var libs = (indexData && indexData.libraries) || [];
						if (!libs.length) {
							throw new Error("索引里没有公式库");
						}
						self.formulaLibraries = libs.map(function(lib) {
							return {
								id: lib.id,
								name: lib.name || lib.id,
								desc: lib.desc || "",
								group: lib.group || "Other",
								count: Number(lib.count) || 0,
								formulas: [],
								loaded: false,
								loading: null,
								skipped: 0
							};
						});
						self.formulaLibrarySelections = {};
						self.formulaLibraryLoaded = true;
						self.formulaLibraryLoading = false;
						self.renderLibs();
					}).catch(function(error) {
						self.formulaLibraryLoading = false;
						if (self.elements.libraryStatus) {
							self.elements.libraryStatus.textContent = "读取公式库失败: " + String(error && error.message || error);
						}
						if (self.elements.libraryList) {
							self.elements.libraryList.innerHTML = '<div class="libraryEmpty">请检查 ../algs/index.json</div>';
						}
					});
				},

				/**
				 * 按需读取某个库的公式（展开或勾选时才会走到这里）。
				 * alg 保持原始记法（X'2 不改写成 X2），moves 交给 parseMoveSequence 现算。
				 * 只有带 alg 的案例才进公式库（只有状态、没有解法的条目跳过）。
				 */
				ensureLibraryLoaded: function(library) {
					if (!library) { return Promise.resolve(null); }
					if (library.loaded) { return Promise.resolve(library); }
					if (library.loading) { return library.loading; }
					var self = this;
					library.loading = fetch("../algs/" + library.id + ".json", { cache: "no-store" })
						.then(function(r) {
							if (!r.ok) { throw new Error("HTTP " + r.status); }
							return r.json();
						})
						.then(function(data) {
							var cases = (data && data.cases) || [];
							var formulas = [];
							var skipped = 0;
							for (var k = 0; k < cases.length; k++) {
								var item = cases[k] || {};
								var name = String(item.name || "").trim();
								var alg = String(item.alg || "").trim();
								if (!name || !alg) { skipped++; continue; }
								try {
									formulas.push({
										id: library.id + "-formula-" + formulas.length,
										name: name,
										alg: self.compressAlgText(alg),
										moves: self.parseMoveSequence(alg)
									});
								} catch (error) {
									skipped++;
								}
							}
							library.formulas = formulas;
							library.skipped = skipped;
							library.loaded = true;
							library.loading = null;
							return library;
						})
						.catch(function(error) {
							library.loading = null;
							library.loadError = String(error && error.message || error);
							return library;
						});
					return library.loading;
				},

				bindLibList: function() {
					var self = this;
					if (!this.elements.libraryList || this.elements.libraryList.dataset.smartBound) {
						return;
					}
					this.elements.libraryList.dataset.smartBound = "1";
					this.elements.libraryList.addEventListener("click", function(event) {
						if (event.target.closest(".smartCheck")) {
							return;
						}
						var header = event.target.closest("[data-library-toggle]");
						if (header) {
							self.toggleFormulaLibrary(header.getAttribute("data-library-toggle"));
							return;
						}
						var row = event.target.closest("[data-formula-row]");
						if (row) {
							self.toggleFormulaPick(row.getAttribute("data-formula-row"));
						}
					});
					this.elements.libraryList.addEventListener("change", function(event) {
						var libraryInput = event.target.closest("[data-library-check]");
						if (libraryInput) {
							self.setLibrarySelection(libraryInput.getAttribute("data-library-check"), libraryInput.checked);
							return;
						}
						var formulaInput = event.target.closest("[data-formula-check]");
						if (formulaInput) {
							self.setFormulaSelection(formulaInput.getAttribute("data-formula-check"), formulaInput.checked);
						}
					});
				},

				toggleFormulaLibrary: function(libraryId) {
					var self = this;
					var expanded = !this.expandedFormulaLibraries[libraryId];
					this.expandedFormulaLibraries[libraryId] = expanded;
					// 展开时才去读这个库的公式
					if (expanded) {
						var library = this.findFormulaLibrary(libraryId);
						if (library && !library.loaded && !library.loading) {
							this.ensureLibraryLoaded(library).then(function() { self.renderLibs(); });
						}
					}
					this.renderLibs();
				},

				findFormulaLibrary: function(libraryId) {
					for (var i = 0; i < this.formulaLibraries.length; i++) {
						if (this.formulaLibraries[i].id === libraryId) {
							return this.formulaLibraries[i];
						}
					}
					return null;
				},

				findLibraryFormula: function(formulaId) {
					for (var i = 0; i < this.formulaLibraries.length; i++) {
						var formulas = this.formulaLibraries[i].formulas || [];
						for (var j = 0; j < formulas.length; j++) {
							if (formulas[j].id === formulaId) {
								return formulas[j];
							}
						}
					}
					return null;
				},

				findFormulaLibraryIdOf: function(formulaId) {
					for (var i = 0; i < this.formulaLibraries.length; i++) {
						var formulas = this.formulaLibraries[i].formulas || [];
						for (var j = 0; j < formulas.length; j++) {
							if (formulas[j].id === formulaId) {
								return this.formulaLibraries[i].id;
							}
						}
					}
					return null;
				},

				setLibrarySelection: function(libraryId, checked) {
					var self = this;
					var library = this.findFormulaLibrary(libraryId);
					if (!library) {
						return;
					}
					// 库还没读过公式：先把整库拉下来，再勾选
					if (!library.loaded) {
						this.ensureLibraryLoaded(library).then(function() {
							self.setLibrarySelection(libraryId, checked);
						});
						return;
					}
					(library.formulas || []).forEach(function(formula) {
						if (checked) {
							this.formulaLibrarySelections[formula.id] = true;
						} else {
							delete this.formulaLibrarySelections[formula.id];
						}
					}, this);
					// 局部刷新：只动这一个库的勾选/计数/按钮态，列表不重排、滚动与焦点原地保留
					this.updateLibrarySelectionDom(libraryId);
				},

				setFormulaSelection: function(formulaId, checked) {
					if (!this.findLibraryFormula(formulaId)) {
						return;
					}
					if (checked) {
						this.formulaLibrarySelections[formulaId] = true;
					} else {
						delete this.formulaLibrarySelections[formulaId];
					}
					var libraryId = this.findFormulaLibraryIdOf(formulaId);
					this.updateLibrarySelectionDom(libraryId);
				},

				/* 公式库勾选的局部刷新（不重建 innerHTML）：
				 * 单条 → 更新该库表头的勾选态、indeterminate 与「已选/总数」，以及全部按钮禁用态。 */
				updateLibrarySelectionDom: function(libraryId) {
					var list = this.elements.libraryList;
					if (!list) {
						this.syncLibStatus();
						return;
					}
					if (libraryId) {
						var library = this.findFormulaLibrary(libraryId);
						var item = list.querySelector('[data-library-id="' + libraryId + '"]');
						if (library && item) {
							var state = this.getLibPickState(library);
							var headInput = item.querySelector("[data-library-check]");
							if (headInput) {
								headInput.checked = state.checked;
								headInput.indeterminate = state.indeterminate;
								headInput.disabled = state.total === 0;
								headInput.setAttribute("aria-checked", state.indeterminate ? "mixed" : state.checked ? "true" : "false");
							}
							var countNode = item.querySelector("[data-library-count]");
							if (countNode) {
								countNode.textContent = this.getLibCountText(library, state);
							}
							item.querySelectorAll("[data-formula-check]").forEach(function(input) {
								input.checked = !!this.formulaLibrarySelections[input.getAttribute("data-formula-check")];
							}, this);
						}
					} else {
						this.syncLibChecks();
					}
					this.syncLibStatus();
				},

				toggleFormulaPick: function(formulaId) {
					this.setFormulaSelection(formulaId, !this.formulaLibrarySelections[formulaId]);
				},

				getLibPickState: function(library) {
					var formulas = library && library.formulas || [];
					var selected = 0;
					for (var i = 0; i < formulas.length; i++) {
						if (this.formulaLibrarySelections[formulas[i].id]) {
							selected++;
						}
					}
					// 库还没读过公式时，总数先用索引里声明的条数，免得列表显示 0/0
					var total = (library && library.loaded) ? formulas.length : ((library && library.count) || 0);
					return {
						total: total,
						selected: selected,
						checked: formulas.length > 0 && selected === formulas.length,
						indeterminate: selected > 0 && selected < formulas.length
					};
				},

				getPickedLibFormulas: function() {
					var selected = [];
					for (var i = 0; i < this.formulaLibraries.length; i++) {
						var formulas = this.formulaLibraries[i].formulas || [];
						for (var j = 0; j < formulas.length; j++) {
							if (this.formulaLibrarySelections[formulas[j].id]) {
								selected.push(formulas[j]);
							}
						}
					}
					return selected;
				},

				buildLibExport: function() {
					var selected = this.getPickedLibFormulas();
					return selected.map(function(formula) {
						return formula.name + ":" + formula.alg + ";";
					}).join("\n");
				},

				renderLibs: function() {
					if (!this.elements.libraryList) {
						return;
					}
					this.syncLibStatus();
					if (this.formulaLibraryLoading && this.formulaLibraries.length === 0) {
						this.elements.libraryList.innerHTML = '<div class="libraryEmpty">正在读取 ../algs/</div>';
						return;
					}
					if (!this.formulaLibraries.length) {
						this.elements.libraryList.innerHTML = '<div class="libraryEmpty">未读取到公式库</div>';
						return;
					}
					var self = this;
					this.elements.libraryList.innerHTML = this.formulaLibraries.map(function(library) {
						var expanded = !!self.expandedFormulaLibraries[library.id];
						var state = self.getLibPickState(library);
						var countText = self.getLibCountText(library, state);
						var skippedText = library.skipped ? "，跳过 " + library.skipped + " 条" : "";
						var formulasHtml;
						if (!library.loaded) {
							// 还没展开/勾选过：不拉文件，只显示占位
							formulasHtml = '<div class="libraryEmpty">' + (expanded ? "正在读取…" : "展开后读取") + '</div>';
						} else {
							formulasHtml = (library.formulas || []).map(function(formula) {
								return '<div class="libraryFormulaRow" data-formula-row="' + self.escapeAttr(formula.id) + '"><div><span class="libraryFormulaName">' + self.escapeHtml(formula.name) + '</span><span class="libraryFormulaAlg">' + self.escapeHtml(formula.alg) + '</span></div><label class="smartCheck" aria-label="选择公式"><input type="checkbox" data-formula-check="' + self.escapeAttr(formula.id) + '"><span class="checkVisual"></span></label></div>';
							}).join("") || '<div class="libraryEmpty">此库没有可导入公式' + self.escapeHtml(skippedText) + '</div>';
						}
						return '<div class="libraryItem' + (expanded ? " isExpanded" : "") + '" data-library-id="' + self.escapeAttr(library.id) + '"><div class="libraryHeader" data-library-toggle="' + self.escapeAttr(library.id) + '" aria-expanded="' + (expanded ? "true" : "false") + '"><span class="libraryToggle" aria-hidden="true"></span><div class="libraryTitle"><strong>' + self.escapeHtml(library.name) + (library.desc ? '<em class="libraryDesc">' + self.escapeHtml(library.desc) + '</em>' : '') + '</strong><small data-library-count="' + self.escapeAttr(library.id) + '">' + self.escapeHtml(countText) + '</small></div><label class="smartCheck" aria-label="选择公式库"><input type="checkbox" data-library-check="' + self.escapeAttr(library.id) + '"><span class="checkVisual"></span></label></div><div class="libraryFormulas">' + formulasHtml + '</div></div>';
					}).join("");
					this.syncLibChecks();
				},

				getLibCountText: function(library, state) {
					state = state || this.getLibPickState(library);
					var skippedText = library && library.skipped ? "，跳过 " + library.skipped + " 条" : "";
					return state.selected + "/" + state.total + " 个已选" + skippedText;
				},

				syncLibStatus: function() {
					var selected = this.getPickedLibFormulas().length;
					var total = 0;
					for (var i = 0; i < this.formulaLibraries.length; i++) {
						var lib = this.formulaLibraries[i];
						total += lib.loaded ? (lib.formulas || []).length : (lib.count || 0);
					}
					if (this.elements.confirmLibraryImportBtn) {
						this.elements.confirmLibraryImportBtn.disabled = selected === 0;
					}
					if (this.elements.copyLibTextBtn) {
						this.elements.copyLibTextBtn.disabled = selected === 0;
					}
					if (!this.elements.libraryStatus) {
						return;
					}
					if (this.formulaLibraryLoading) {
						this.elements.libraryStatus.textContent = "正在读取公式库";
					} else if (!this.formulaLibraryLoaded) {
						this.elements.libraryStatus.textContent = "等待读取公式库";
					} else if (total === 0) {
						this.elements.libraryStatus.textContent = "未读取到可导入公式";
					} else {
						this.elements.libraryStatus.textContent = "已读取 " + this.formulaLibraries.length + " 个库，已选 " + selected + " / " + total + " 个公式" + (selected ? "" : "（勾选后可导入到训练或复制文本）");
					}
				},

				syncLibChecks: function() {
					var self = this;
					this.elements.libraryList.querySelectorAll("[data-library-check]").forEach(function(input) {
						var library = self.findFormulaLibrary(input.getAttribute("data-library-check"));
						var state = self.getLibPickState(library);
						input.checked = state.checked;
						input.indeterminate = state.indeterminate;
						input.disabled = state.total === 0;
						input.setAttribute("aria-checked", state.indeterminate ? "mixed" : state.checked ? "true" : "false");
					});
					this.elements.libraryList.querySelectorAll("[data-formula-check]").forEach(function(input) {
						input.checked = !!self.formulaLibrarySelections[input.getAttribute("data-formula-check")];
					});
				},

				getLibSelectedCount: function() {
					var selections = this.formulaLibrarySelections || {};
					return Object.keys(selections).filter(function(key) {
						return !!selections[key];
					}).length;
				},

				importPickedLibs: function() {
					var text = this.buildLibExport();
					if (!text) {
						this.notifyLibNothingSelected("导入");
						return;
					}
					var selectedCount = this.getLibSelectedCount();
					this.suppressLibraryTransferOnce = true;
					this.switchMode("practice");
					this.addInputText(text);
					this.fillFormulaInputText(this.formulaInputText, false, false);
					if (typeof this.setActiveGroupPlanText === 'function') {
						// 走「文本保存」同一条链：重解析 → 公式组更新 → 训练卡片刷新
						this.setActiveGroupPlanText(this.formulaInputText, false);
					}
					this.refreshTrainingFormulas();
					if (selectedCount > 0) {
						this.showToast("已把 " + selectedCount + " 个公式导入当前组，训练卡片已刷新");
					}
				},

				// 空选择时的统一提示：状态行 + toast 都给，别让按钮看起来「点了没反应」
				notifyLibNothingSelected: function(verb) {
					var message = "请先在下面勾选要" + verb + "的公式";
					if (this.elements.libraryStatus) {
						this.elements.libraryStatus.textContent = message;
					}
					this.showToast(message);
				},

				openLibExport: function(anchor) {
					var text = this.buildLibExport();
					if (!text) {
						this.notifyLibNothingSelected("复制");
						return;
					}
					var formulaCount = text.split("\n").filter(function(line) { return !!line.trim(); }).length;
					// 优先直接复制：用户点的是「复制文本」，不该先弹一堆界面
					var fallback = function() {
						this.openFormulaExport({
							text: text,
							title: "选中公式文本（共 " + formulaCount + " 条）",
							anchor: anchor,
							hideSave: true,
							hint: "当前浏览器不允许直接写剪贴板：可在此手动复制，或下载为 TXT。"
						});
					}.bind(this);
					if (navigator.clipboard && window.isSecureContext) {
						navigator.clipboard.writeText(text).then(function() {
							this.showToast("已复制 " + formulaCount + " 条公式文本");
						}.bind(this)).catch(fallback);
					} else {
						fallback();
					}
				},

				bindFormulaList: function() {
					var self = this;
					this.elements.draftList.dataset.smartBound = "1";
					this.elements.draftList.addEventListener("click", function(event) {
						var add = event.target.closest("[data-formula-add]");
						if (add) {
							self.addFormulaEntry();
							return;
						}
						var organize = event.target.closest("[data-formula-organize]");
						if (organize) {
							self.toggleFormulaOrganize();
							return;
						}
						var clearAll = event.target.closest("[data-formula-clear-all]");
						if (clearAll) {
							self.clearAllFormulaEntries();
							return;
						}
						var remove = event.target.closest("[data-formula-delete]");
						if (remove) {
							self.deleteFormulaEntry(remove.getAttribute("data-formula-delete"));
							return;
						}
						var action = event.target.closest("[data-formula-action]");
						if (!action) {
							return;
						}
						var id = action.getAttribute("data-formula-id");
						var type = action.getAttribute("data-formula-action");
						if (type === "record") {
							self.startFormulaRecording(id);
						} else if (type === "stop") {
							self.stopFormulaRecording();
						} else if (type === "edit") {
							self.editFormulaMoves(id);
						}
					});
					this.elements.draftList.addEventListener("dragstart", function(event) {
						var handle = event.target.closest("[data-formula-drag-id]");
						if (!handle || !self.formulaOrganizeMode) {
							return;
						}
						self.dragFormulaId = handle.getAttribute("data-formula-drag-id");
						var row = handle.closest("[data-formula-row]");
						if (row) {
							row.classList.add("isDragging");
						}
						if (event.dataTransfer) {
							event.dataTransfer.effectAllowed = "move";
							event.dataTransfer.setData("text/plain", self.dragFormulaId);
						}
					});
					this.elements.draftList.addEventListener("dragover", function(event) {
						var row = event.target.closest("[data-formula-row]");
						if (!row || !self.formulaOrganizeMode || !self.dragFormulaId || row.getAttribute("data-formula-row") === self.dragFormulaId) {
							return;
						}
						event.preventDefault();
						self.markDropPos(row, event.clientY);
						if (event.dataTransfer) {
							event.dataTransfer.dropEffect = "move";
						}
					});
					this.elements.draftList.addEventListener("dragleave", function(event) {
						var row = event.target.closest("[data-formula-row]");
						if (row && !row.contains(event.relatedTarget)) {
							row.classList.remove("dropBefore", "dropAfter");
						}
					});
					this.elements.draftList.addEventListener("drop", function(event) {
						var row = event.target.closest("[data-formula-row]");
						if (!row || !self.formulaOrganizeMode || !self.dragFormulaId) {
							return;
						}
						event.preventDefault();
						var targetId = row.getAttribute("data-formula-row");
						var rect = row.getBoundingClientRect();
						self.moveFormulaEntry(self.dragFormulaId, targetId, event.clientY > rect.top + rect.height / 2);
						self.clearDropMarks();
					});
					this.elements.draftList.addEventListener("dragend", function() {
						self.dragFormulaId = null;
						self.clearDropMarks();
					});
					this.elements.draftList.addEventListener("input", function(event) {
						var nameInput = event.target.closest("[data-formula-name]");
						if (nameInput) {
							var entry = self.getFormulaEntry(nameInput.getAttribute("data-formula-name"));
							if (entry) {
								self.formulaExportTextOverride = "";
								entry.name = nameInput.value;
								self.saveFormulaEntries();
							}
							return;
						}
						var movesInput = event.target.closest("[data-formula-moves]");
						if (movesInput) {
							var moveEntry = self.getFormulaEntry(movesInput.getAttribute("data-formula-moves"));
							if (moveEntry) {
								var parsedMoves = self.readMovesInput(movesInput);
								movesInput.setCustomValidity(parsedMoves.valid === false ? parsedMoves.error : "");
								if (parsedMoves.valid !== false) {
									self.formulaExportTextOverride = "";
									moveEntry.alg = parsedMoves.alg;
									moveEntry.moves = parsedMoves.moves;
									self.saveFormulaEntries();
								}
							}
						}
					});
					this.elements.draftList.addEventListener("keydown", function(event) {
						var escapeInput = event.target.closest ? event.target.closest("[data-formula-moves]") : null;
						if (escapeInput && event.key === "Escape") {
							// Esc 取消这次编辑：回到进入编辑时的值
							event.preventDefault();
							self.cancelEditingMoves(escapeInput);
							return;
						}
						if (event.key !== "Enter") {
							return;
						}
						var nameInput = event.target.closest("[data-formula-name]");
						if (nameInput) {
							event.preventDefault();
							var row = nameInput.closest("[data-formula-row]");
							var action = row && row.querySelector("[data-formula-action='record']");
							if (action) {
								self.startFormulaRecording(action.getAttribute("data-formula-id"));
							}
						}
						var movesInput = event.target.closest("[data-formula-moves]");
						if (movesInput) {
							event.preventDefault();
							var parsedMoves = self.readMovesInput(movesInput);
							if (parsedMoves.valid === false) {
								movesInput.setCustomValidity(parsedMoves.error);
								movesInput.reportValidity();
								return;
							}
							self.commitEditingMoves(movesInput);
						}
					});
					// 失焦即保存：改完直接点别处（或切到其它行）不再丢改动
					this.elements.draftList.addEventListener("focusout", function(event) {
						var input = event.target.closest ? event.target.closest("[data-formula-moves]") : null;
						if (!input) {
							return;
						}
						self.commitEditingMoves(input, { quiet: true });
					});
					this.renderFormulaList();
				},

				/* 编辑公式收尾：合法就写回；非法提示并保留原值（不静默吞掉）。 */
				commitEditingMoves: function(input, options) {
					options = options || {};
					if (!input) {
						return false;
					}
					// 行被重渲染后旧输入框会再冒一次 focusout：它已不在文档里，绝不能拿旧值回写
					if (input.isConnected === false) {
						return false;
					}
					var entry = this.getFormulaEntry(input.getAttribute("data-formula-moves"));
					if (!entry) {
						return false;
					}
					var parsedMoves = this.readMovesInput(input);
					if (parsedMoves.valid === false) {
						input.setCustomValidity(parsedMoves.error);
						entry.editingMoves = false;
						this._editingOrigin = null;
						this.releaseFormulaEditLock(entry);
						this.showToast("公式格式无效：" + parsedMoves.error + "，已保留原值");
						this.saveFormulaEntries();
						this.scheduleFormulaRowRefresh(entry.id);
						return false;
					}
					input.setCustomValidity("");
					entry.alg = parsedMoves.alg;
					entry.moves = parsedMoves.moves;
					entry.editingMoves = false;
					this.formulaExportTextOverride = "";
					this._editingOrigin = null;
					this.releaseFormulaEditLock(entry);
					this.saveFormulaEntries();
					this.scheduleFormulaRowRefresh(entry.id);
					return true;
				},

				// 退出编辑：把「录制/编辑」锁一并解开，否则这一行会一直显示成「录制中」
				releaseFormulaEditLock: function(entry) {
					if (!entry) {
						return;
					}
					entry.editingMoves = false;
					if (this.activeFormulaId === entry.id) {
						this.activeFormulaId = null;
						this.isRecordingFormula = false;
					}
				},

				// Esc：撤回到进入编辑那一刻的值，退出编辑态
				cancelEditingMoves: function(input) {
					var entry = this.getFormulaEntry(input.getAttribute("data-formula-moves"));
					if (!entry) {
						return;
					}
					input.setCustomValidity("");
					var origin = this._editingOrigin;
					if (origin && origin.id === entry.id) {
						entry.alg = origin.alg;
						entry.moves = (origin.moves || []).slice();
					}
					// 输入框本身也退回原值：万一又被冒一次事件，写回去的也是原值
					var restoreText = this.getFormulaDisplayText(entry);
					if (input.value !== restoreText) {
						input.value = restoreText;
					}
					this._editingOrigin = null;
					this.releaseFormulaEditLock(entry);
					this.saveFormulaEntries();
					this.scheduleFormulaRowRefresh(entry.id);
				},

				// 只换这一行的 DOM：整表重绘会吃掉「点别处」的这次点击
				scheduleFormulaRowRefresh: function(id) {
					var self = this;
					setTimeout(function() {
						if (!self.elements.draftList) {
							return;
						}
						var entry = self.getFormulaEntry(id);
						if (!entry || entry.editingMoves) {
							return;
						}
						var row = self.elements.draftList.querySelector('[data-formula-row="' + id + '"]');
						if (!row) {
							return;
						}
						// 用户正在这一行操作（比如刚点了同一行的按钮）就先不换，免得吃掉点击；
						// 但「正在被替换的那个公式输入框」本身可以换（回车/失焦后它就该变回文本）。
						var active = document.activeElement;
						if (active && row.contains(active) && !active.hasAttribute("data-formula-moves")) {
							return;
						}
						var holder = document.createElement("div");
						holder.innerHTML = self.getFormulaRowHtml(entry);
						var next = holder.firstElementChild;
						if (next) {
							row.replaceWith(next);
						}
					}, 0);
				},

				addFormulaEntry: function() {
					if (this.isRecordingFormula) {
						return;
					}
					this.formulaOrganizeMode = false;
					var draft = null;
					for (var i = 0; i < this.formulaEntries.length; i++) {
						if (!this.formulaEntries[i].name && !this.formulaEntries[i].alg && (!this.formulaEntries[i].moves || this.formulaEntries[i].moves.length === 0)) {
							draft = this.formulaEntries[i];
							break;
						}
					}
					if (draft) {
						this.renderFormulaList();
						this.focusFormulaName(draft.id);
						return;
					}
					var entry = {
						id: String(Date.now()) + "-" + Math.floor(Math.random() * 100000),
						name: "",
						alg: "",
						moves: [],
						editingMoves: false
					};
					this.formulaExportTextOverride = "";
					this.formulaEntries.push(entry);
					this.saveFormulaEntries();
					this.renderFormulaList();
					this.focusFormulaName(entry.id);
				},

				focusFormulaName: function(id) {
					if (!this.elements.draftList) {
						return;
					}
					var input = this.elements.draftList.querySelector('[data-formula-name="' + id + '"]');
					if (input) {
						input.focus();
					}
				},

				getFormulaEntry: function(id) {
					for (var i = 0; i < this.formulaEntries.length; i++) {
						if (this.formulaEntries[i].id === id) {
							return this.formulaEntries[i];
						}
					}
					return null;
				},

				renderFormulaList: function() {
					if (!this.elements.draftList) {
						return;
					}
					var self = this;
					this.elements.draftList.className = "draftList" + (this.formulaOrganizeMode ? " isOrganizing" : "");
					var html = this.formulaEntries.map(function(entry) {
						return self.getFormulaRowHtml(entry);
					}).join("");
					var addDisabled = this.isRecordingFormula ? " disabled" : "";
					var organizeDisabled = this.isRecordingFormula || this.formulaEntries.length === 0 ? " disabled" : "";
					html += '<div class="draftListActions">';
					html += '<button class="formulaAddButton" type="button" data-formula-add aria-label="新增公式" title="新增公式"' + addDisabled + '></button>';
					html += '<button class="button secondary formulaOrganizeButton' + (this.formulaOrganizeMode ? " isActive" : "") + '" type="button" data-formula-organize aria-label="' + (this.formulaOrganizeMode ? "完成整理" : "整理") + '" title="' + (this.formulaOrganizeMode ? "完成整理" : "整理") + '"' + organizeDisabled + '></button>';
					html += '<button class="button secondary formulaClearAllButton" type="button" data-formula-clear-all aria-label="清空全部公式" title="清空全部公式（会先确认）"' + organizeDisabled + '>清空</button>';
					html += '</div>';
					this.elements.draftList.innerHTML = html;
				},

				getFormulaRowHtml: function(entry) {
					var isRecording = this.activeFormulaId === entry.id && this.isRecordingFormula;
					var action = isRecording ? "stop" : entry.moves && entry.moves.length ? "edit" : "record";
					var movesText = this.getFormulaDisplayText(entry);
					var organize = this.formulaOrganizeMode;
					var readonly = organize ? " readonly" : "";
					var actionDisabled = organize ? " disabled" : "";
					var dragHandle = organize ? '<button class="formulaDragHandle" type="button" draggable="true" data-formula-drag-id="' + this.escapeAttr(entry.id) + '" aria-label="拖动排序"></button>' : "";
					var deleteButton = organize ? '<button class="formulaDeleteButton" type="button" data-formula-delete="' + this.escapeAttr(entry.id) + '" aria-label="删除公式"></button>' : "";
					var content = entry.editingMoves ?
						'<input class="formulaAlgInput" data-formula-moves="' + this.escapeAttr(entry.id) + '" value="' + this.escapeAttr(movesText) + '" spellcheck="false"' + readonly + '>' :
						'<div class="formulaTrackText ' + (movesText ? "hasMoves" : "") + '">' + this.escapeHtml(isRecording ? "录制中：" + movesText : movesText || "等待录制") + '</div>';
					return '<div class="formulaRow' + (organize ? " isOrganizing" : "") + '" data-formula-row="' + this.escapeAttr(entry.id) + '">' + dragHandle + '<input class="formulaNameInput" data-formula-name="' + this.escapeAttr(entry.id) + '" value="' + this.escapeAttr(entry.name || "") + '" placeholder="公式名"' + readonly + '><div class="formulaTrack"><button class="formulaIconButton" type="button" data-formula-id="' + this.escapeAttr(entry.id) + '" data-formula-action="' + action + '" aria-label="' + (action === "record" ? "开始录制" : action === "stop" ? "停止录制" : "编辑公式") + '"' + actionDisabled + '></button>' + content + '</div>' + deleteButton + '</div>';
				},

				toggleFormulaOrganize: function() {
					if (this.isRecordingFormula) {
						return;
					}
					this.formulaOrganizeMode = !this.formulaOrganizeMode;
					this.dragFormulaId = null;
					if (this.formulaOrganizeMode) {
						this._editingOrigin = null;
						this.formulaEntries.forEach(function(entry) {
							entry.editingMoves = false;
						});
					}
					this.renderFormulaList();
				},

				deleteFormulaEntry: function(id) {
					if (this.isRecordingFormula) {
						return;
					}
					var entry = this.getFormulaEntry(id);
					if (!entry) {
						return;
					}
					this.formulaEntries = this.formulaEntries.filter(function(item) {
						return item.id !== id;
					});
					this.formulaExportTextOverride = "";
					this.saveFormulaEntries();
					if (this.formulaEntries.length === 0) {
						this.formulaOrganizeMode = false;
					}
					this.renderFormulaList();
				},

				/**
				 * 一键清空公式制作里的整张列表（issue #13）。
				 *
				 * 以前只能进「整理」模式逐条删，条数一多就是纯体力活。
				 * 这是不可撤销的破坏性操作，所以：
				 *   · 走站点自己的确认弹层（不用 window.confirm，样式跟别处一致）；
				 *   · 弹层里带上条数与「导出」的提醒，别让人清完才发现没备份；
				 *   · 录制中不给清（会产生半截记录），整理模式顺手退掉。
				 */
				clearAllFormulaEntries: function() {
					var self = this;
					if (this.isRecordingFormula) {
						this.showToast("正在录制公式，先停止录制再清空");
						return;
					}
					var count = this.formulaEntries.length;
					if (!count) {
						this.showToast("列表已经是空的");
						return;
					}
					var finish = function() {
						self.formulaEntries = [];
						self.formulaExportTextOverride = "";
						self.activeFormulaId = null;
						self.dragFormulaId = null;
						self._editingOrigin = null;
						self.formulaOrganizeMode = false;
						self.saveFormulaEntries();
						self.renderFormulaList();
						self.showToast("已清空 " + count + " 条公式");
					};
					if (typeof this.openNoticePrompt === "function") {
						this.openNoticePrompt({
							title: "清空全部公式？",
							message: "当前列表里的 " + count + " 条公式会被全部删除，无法撤销。需要保留的话请先点「导出」备份。",
							confirmText: "清空 " + count + " 条",
							cancelText: "保留",
							warning: true,
							onConfirm: finish
						});
						return;
					}
					// 极端兜底：确认弹层不可用时也不能静默删
					if (window.confirm("清空全部 " + count + " 条公式？无法撤销。")) { finish(); }
				},

				markDropPos: function(row, clientY) {
					if (this.elements.draftList) {
						this.elements.draftList.querySelectorAll(".formulaRow").forEach(function(item) {
							item.classList.remove("dropBefore", "dropAfter");
						});
					}
					var rect = row.getBoundingClientRect();
					row.classList.add(clientY > rect.top + rect.height / 2 ? "dropAfter" : "dropBefore");
				},

				clearDropMarks: function() {
					if (!this.elements.draftList) {
						return;
					}
					this.elements.draftList.querySelectorAll(".formulaRow").forEach(function(row) {
						row.classList.remove("isDragging", "dropBefore", "dropAfter");
					});
				},

				moveFormulaEntry: function(dragId, targetId, insertAfter) {
					if (!dragId || !targetId || dragId === targetId) {
						return;
					}
					var fromIndex = this.formulaEntries.findIndex(function(item) {
						return item.id === dragId;
					});
					if (fromIndex < 0) {
						return;
					}
					var moving = this.formulaEntries.splice(fromIndex, 1)[0];
					var toIndex = this.formulaEntries.findIndex(function(item) {
						return item.id === targetId;
					});
					if (toIndex < 0) {
						this.formulaEntries.push(moving);
					} else {
						this.formulaEntries.splice(toIndex + (insertAfter ? 1 : 0), 0, moving);
					}
					this.dragFormulaId = null;
					this.formulaExportTextOverride = "";
					this.saveFormulaEntries();
					this.renderFormulaList();
				},

				startFormulaRecording: function(id) {
					var entry = this.getFormulaEntry(id);
					if (!entry || this.isRecordingFormula) {
						return;
					}
					this.formulaOrganizeMode = false;
					entry.name = (entry.name || "").trim() || "未命名公式";
					entry.alg = "";
					entry.moves = [];
					entry.editingMoves = false;
					this.formulaExportTextOverride = "";
					this.activeFormulaId = id;
					this.isRecordingFormula = true;
					this.saveFormulaEntries();
					this.renderFormulaList();
				},

				stopFormulaRecording: function() {
					if (!this.isRecordingFormula) {
						return;
					}
					var entry = this.getFormulaEntry(this.activeFormulaId);
					if (entry) {
						entry.editingMoves = false;
					}
					this.activeFormulaId = null;
					this.isRecordingFormula = false;
					this.saveFormulaEntries();
					this.renderFormulaList();
				},

				editFormulaMoves: function(id) {
					var entry = this.getFormulaEntry(id);
					if (!entry || this.isRecordingFormula) {
						return;
					}
					this.formulaOrganizeMode = false;
					this.activeFormulaId = id;
					this.isRecordingFormula = true;
					entry.editingMoves = true;
					// 记下进入编辑时的值：Esc 要能原样退回
					this._editingOrigin = { id: entry.id, alg: entry.alg || "", moves: (entry.moves || []).slice() };
					this.saveFormulaEntries();
					this.renderFormulaList();
					var input = this.elements.draftList.querySelector('[data-formula-moves="' + id + '"]');
					if (input) {
						input.focus();
						input.select();
					}
				},

				recordFormulaMove: function(move) {
					if (!this.isRecordingFormula || !this.activeFormulaId) {
						return;
					}
					var entry = this.getFormulaEntry(this.activeFormulaId);
					var text = this.moveToStandardText(move);
					if (!entry || !text) {
						return;
					}
					this.syncEditingMovesFromInput();
					entry.moves.push(text);
					var compressedTokens = this.compressDisplayTokens(this.tokenizeMoves(entry.moves.join(" ")));
					entry.moves = compressedTokens;
					entry.alg = compressedTokens.join(" ");
					this.formulaExportTextOverride = "";
					this.saveFormulaEntries();
					if (this.elements.draftList) {
						var row = this.elements.draftList.querySelector('[data-formula-row="' + entry.id + '"] .formulaTrackText');
						if (row) {
							row.textContent = "录制中：" + this.getFormulaDisplayText(entry);
							row.classList.toggle("hasMoves", entry.moves.length > 0);
						}
						var input = this.elements.draftList.querySelector('[data-formula-moves="' + entry.id + '"]');
						if (input) {
							input.value = this.getFormulaDisplayText(entry);
						}
					}
				},

				getFormulaDisplayText: function(entry) {
					var alg = entry && entry.alg || "";
					var moves = entry && entry.moves || [];
					if (!alg && !moves.length) {
						return "";
					}
					return this.compressAlgText(alg || moves.join(" "));
				},

				moveToStandardText: function(move) {
					if (!move) {
						return "";
					}
					if (move.type === "slice") {
						return move.text || "";
					}
					if (move.type === "orientation") {
						// 整体转体：公式里的标准写法就是 x / y / z（含 2 / '）
						if (move.text) return move.text;
						var axisFace = { R: "x", U: "y", F: "z" }[move.axis] || "";
						return axisFace ? axisFace + (move.pow === 2 ? "2" : (move.pow === -1 ? "'" : "")) : "";
					}
					if (move.type !== "face") {
						return "";
					}
					if (move.text) {
						return move.text;
					}
					var displayFace = move.wide ? move.face.toLowerCase() : move.face;
					return this.formatMoveText(displayFace, move.pow);
				},

				mapWorldFace: function(face) {
					if (!this.orientationMatrix || !this.faceNormal(face)) {
						return face;
					}
					var normal = this.matrixVectorMultiply(this.matrixTranspose(this.orientationMatrix), this.faceNormal(face));
					return this.faceFromNormal(normal) || face;
				},

				parseEditMoves: function(text) {
					return this.parseEditInput(text).moves;
				},

				parseEditInput: function(text) {
					try {
						var ast = FormulaCore.parseAlgorithm(text || "");
						var display = this.compressAlgText(FormulaCore.formatNodes(ast));
						return {
							alg: display,
							moves: display ? this.parseMoveSequence(display) : [],
							valid: true
						};
					} catch (error) {
						return { alg: "", moves: [], valid: false, error: error.message || "公式格式无效" };
					}
				},

				readMovesInput: function(input) {
					var value = input ? String(input.value || "") : "";
					if (!value.trim()) {
						return { alg: "", moves: [], valid: true };
					}
					return this.parseEditInput(value);
				},

				syncEditingMovesFromInput: function() {
					if (!this.isRecordingFormula || !this.activeFormulaId || !this.elements.draftList) {
						return;
					}
					var entry = this.getFormulaEntry(this.activeFormulaId);
					if (!entry || !entry.editingMoves) {
						return;
					}
					var input = this.elements.draftList.querySelector('[data-formula-moves="' + entry.id + '"]');
					if (!input) {
						return;
					}
					var parsedMoves = this.readMovesInput(input);
					if (parsedMoves.valid === false) {
						return;
					}
					entry.alg = parsedMoves.alg;
					entry.moves = parsedMoves.moves;
				},

				addDisplayToken: function(alg, token) {
					var tokens = this.tokenizeMoves(String(alg || "") + String(token || ""));
					return this.compressDisplayTokens(tokens).join(" ");
				},

				compressAlgText: function(alg) {
					try {
						var text = String(alg || "").trim();
						if (!text) {
							return "";
						}
						return this.compressDisplayTokens(this.tokenizeMoves(text)).join(" ");
					} catch (error) {
						return "";
					}
				},

				compressDisplayTokens: function(tokens) {
					var result = [];
					var pending = null;
					for (var i = 0; i <= tokens.length; i++) {
						var current = i < tokens.length ? this.getTokenFacePow(tokens[i]) : null;
						if (pending && (!current || current.face !== pending.face)) {
							var abs = Math.abs(pending.pow) % 4;
							if (abs !== 0) {
								result.push(this.formatToken(pending.face, pending.pow < 0 ? -abs : abs));
							}
							pending = null;
						}
						if (current) {
							if (!pending || pending.face !== current.face) {
								pending = { face: current.face, pow: current.pow };
							} else {
								pending.pow += current.pow;
							}
						}
					}
					return result;
				},

				// 与 FormulaCore.parseMoveToken 同源：支持 U / U2 / U' / U'2 / U2' / U3 等后缀任意顺序
				getTokenFacePow: function(token) {
					if (window.FormulaCore && typeof FormulaCore.parseMoveToken === "function") {
						var parsed = FormulaCore.parseMoveToken(token);
						return parsed ? { face: parsed.face, pow: parsed.pow } : null;
					}
					var match = /^([URFDLBMESurfdlbmes]|[xyz])([2'3]?)$/.exec(String(token || ""));
					if (!match) {
						return null;
					}
					var face = match[1];
					return {
						face: face,
						pow: match[2] === "2" ? 2 : match[2] === "3" ? 3 : match[2] === "'" ? -1 : 1
					};
				},

				// 显示口径统一走核心层，保证与 getTokenFacePow / reduceMoves 逐字一致
				formatToken: function(face, pow) {
					if (window.FormulaCore && typeof FormulaCore.formatToken === "function") {
						return FormulaCore.formatToken(face, pow);
					}
					var prime = pow < 0;
					var count = Math.abs(pow);
					return String(face) + (prime ? "'" : "") + (count === 1 ? "" : String(count));
				},

				buildFormulaExport: function() {
					if (String(this.formulaExportTextOverride || "").trim()) {
						return String(this.formulaExportTextOverride || "").trim();
					}
					var self = this;
					return this.formulaEntries.filter(function(entry) {
						return entry.name && entry.moves && entry.moves.length;
					}).map(function(entry) {
						var name = self.sanitizeFormulaName(entry.name);
						var alg = self.getFormulaDisplayText(entry);
						return name + ": " + alg + ";";
					}).join("\n");
				},

				invertAlgText: function(alg, fallbackMoves) {
					try {
						return FormulaCore.invertAlgorithm(alg);
					} catch (coreError) {
						// 仅为兼容早期已保存的 moves 数据保留旧回退。
					}
					try {
						var tokens = this.tokenizeMoves(alg);
						if (tokens.length > 0) {
							var result = [];
							for (var i = tokens.length - 1; i >= 0; i--) {
								result.push(this.invertFormulaToken(tokens[i]));
							}
							return result.join("");
						}
					} catch (error) {
					}
					return this.invertFormulaMoves(fallbackMoves || []).join("");
				},

				invertFormulaToken: function(token) {
					var match = /^([URFDLBurfdlb]|[XYZMES])(['"]?)([23]?)$/.exec(String(token || ""));
					if (!match) {
						return "";
					}
					var isWide = /[urfdlb]/.test(match[1]);
					var face = match[1].toUpperCase();
					var displayFace = isWide ? face.toLowerCase() : face;
					var count = match[3] ? Number(match[3]) : 1;
					var pow = match[2] === "'" ? -count : count;
					return this.formatMoveText(displayFace, -pow);
				},

				invertFormulaMoves: function(moves) {
					var result = [];
					for (var i = moves.length - 1; i >= 0; i--) {
						var move = this.normalizeMove(moves[i]);
						if (!move) {
							continue;
						}
						if (move.type === "slice") {
							result.push(this.invertFormulaToken(move.text));
							continue;
						}
						result.push(this.formatMoveText(move.type === "orientation" ? move.text.charAt(0) : move.face, Math.abs(move.pow) === 2 ? 2 : -move.pow));
					}
					return result;
				},

				sanitizeFormulaName: function(name) {
					return String(name || "未命名公式").replace(/[\r\n]+/g, " ").replace(/:/g, "：").replace(/;/g, "；").trim() || "未命名公式";
				},

				applyFormulaExport: function(text) {
					text = String(text || "").trim();
					var parsed = this.parseFormulaDefs(text);
					var self = this;
					this.formulaEntries = parsed.formulas.map(function(state, index) {
						var alg = self.compressAlgText(state.alg);
						return {
							id: String(Date.now()) + "-" + index + "-" + Math.floor(Math.random() * 100000),
							name: state.name,
							alg: alg,
							moves: alg ? self.parseMoveSequence(alg) : [],
							editingMoves: false
						};
					});
					this.formulaExportTextOverride = text;
					this.formulaOrganizeMode = false;
					this.activeFormulaId = null;
					this.isRecordingFormula = false;
					this.saveFormulaEntries();
					this.renderFormulaList();
					// 坏行不能再被静默吞掉：条数与明细一起交回给用户
					this.reportImportResult(parsed, { verb: "已保存" });
				},

				openFormulaExport: function(options) {
					options = options || {};
					var self = this;
					var anchor = options.anchor || this.elements.exportFormulaBtn;
					var old = document.getElementById("formulaExportInline");
					if (old) {
						this.closeInlineExpansion(old, anchor);
						return;
					}
					var host = anchor && anchor.closest(".viewSec");
					if (!host) { return; }
					var text = options.text != null ? String(options.text) : this.buildFormulaExport();
					var expansion = document.createElement("section");
					expansion.id = "formulaExportInline";
					expansion.className = "inlineBox formulaExportInline";
					// hideSave：只做「取文本」，不提供写回动作（公式库的「复制文本」走这条）
					var saveHtml = options.hideSave ? "" : '<button id="saveFormulaTextBtn" class="button" type="button">' + this.escapeHtml(options.saveLabel || "保存") + '</button>';
					var hintHtml = options.hint ? '<p class="formulaExportHint">' + this.escapeHtml(options.hint) + '</p>' : "";
					expansion.innerHTML = '<div class="inlineCard"><div class="formulaExportHeader"><strong>' + this.escapeHtml(options.title || "公式文本") + '</strong><button id="closeFormulaExportBtn" class="button secondary small" type="button">收起</button></div>' + hintHtml + '<textarea id="formulaExportText" class="formulaExportText" spellcheck="false"></textarea><div class="formulaExportActions">' + saveHtml + '<div class="formulaExportActionsRight"><button id="copyFormulaTextBtn" class="button secondary" type="button">复制文本</button><button id="downloadFormulaTxtBtn" class="button" type="button">下载 TXT</button></div></div></div>';
					host.appendChild(expansion);
					anchor.setAttribute("aria-expanded", "true");
					var textarea = expansion.querySelector("#formulaExportText");
					var copyButton = expansion.querySelector("#copyFormulaTextBtn");
					var saveButton = expansion.querySelector("#saveFormulaTextBtn");
					textarea.value = text;
					var closeBox = function() { self.closeInlineExpansion(expansion, anchor); };
					expansion.querySelector("#closeFormulaExportBtn").addEventListener("click", closeBox);
					if (saveButton) {
						saveButton.addEventListener("click", function() {
							var editedText = textarea.value;
							if (typeof options.onSave === "function") {
								options.onSave(editedText);
							} else {
								self.applyFormulaExport(editedText);
							}
							closeBox();
						});
					}
					copyButton.addEventListener("click", function() {
						var originalText = copyButton.textContent;
						var markCopied = function() {
							copyButton.textContent = "已复制";
							setTimeout(function() { copyButton.textContent = originalText; }, 1200);
						};
						var fallbackCopy = function() {
							textarea.focus();
							textarea.select();
							document.execCommand("copy");
							markCopied();
						};
						if (navigator.clipboard && window.isSecureContext) {
							navigator.clipboard.writeText(textarea.value).then(markCopied).catch(fallbackCopy);
						} else {
							fallbackCopy();
						}
					});
					expansion.querySelector("#downloadFormulaTxtBtn").addEventListener("click", function() {
						var blob = new Blob([textarea.value], { type: "text/plain;charset=utf-8" });
						var url = URL.createObjectURL(blob);
						var link = document.createElement("a");
						link.href = url;
						link.download = "formulas.txt";
						link.click();
						setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
					});
					requestAnimationFrame(function() {
						expansion.classList.add("isOpen");
						textarea.focus();
					});
				},
				escapeHtml: function(value) {
					return String(value == null ? "" : value).replace(/[&<>"']/g, function(ch) {
						return {
							"&": "&amp;",
							"<": "&lt;",
							">": "&gt;",
							"\"": "&quot;",
							"'": "&#39;"
						}[ch];
					});
				},

				escapeAttr: function(value) {
					return this.escapeHtml(value);
				},

				initTheme: function() {
					var saved = localStorage.getItem("smartCubeTheme");
					this.setTheme(saved || "dark", false);
				},

				setTheme: function(theme, save) {
					theme = theme === "dark" ? "dark" : "light";
					document.documentElement.dataset.theme = theme;
					var siteThemeBtn = document.getElementById("siteThemeToggle");
					if (siteThemeBtn) {
						siteThemeBtn.textContent = theme === "dark" ? "☀" : "☾";
					}
					if (save !== false) {
						localStorage.setItem("smartCubeTheme", theme);
						if (window.globalDataManager && window.globalDataManager.isReady()) {
							window.globalDataManager.saveThemePreference(theme).catch(function(error) {
								console.warn("[Theme] 云端主题同步失败:", error);
							});
						}
					}
				},

				installHeaderControls: function() {
					var left = document.querySelector(".siteHeaderLeft");
					var right = document.querySelector(".siteHeaderRight");
					if (left && !document.getElementById("layoutMenuToggle")) {
						var menu = document.createElement("button");
						menu.id = "layoutMenuToggle";
						menu.className = "siteHeaderBtn siteHeaderMenuBtn";
						menu.type = "button";
						menu.title = "展开左侧栏";
						menu.setAttribute("aria-label", "展开左侧栏");
						menu.setAttribute("aria-controls", "sideNav");
						menu.setAttribute("aria-expanded", "false");
						menu.innerHTML = "<span></span><span></span><span></span>";
						left.prepend(menu);
					}
					if (right && !document.getElementById("fullscreenToggle")) {
						var fullscreen = document.createElement("button");
						fullscreen.id = "fullscreenToggle";
						fullscreen.className = "siteHeaderBtn siteHeaderFullscreenBtn";
						fullscreen.type = "button";
						fullscreen.textContent = "⛶";
						fullscreen.title = "进入全屏";
						fullscreen.setAttribute("aria-label", "进入全屏");
						fullscreen.setAttribute("aria-pressed", "false");
						var theme = document.getElementById("siteThemeToggle");
						var donate = document.getElementById("donateEntry");
						if (theme && donate) {
							right.insertBefore(donate, theme);
							right.insertBefore(fullscreen, theme);
						} else if (theme) {
							right.insertBefore(fullscreen, theme);
						} else {
							right.prepend(fullscreen);
						}
					}
				},

				initSiteHeader: function() {
					var self = this;
					this.cloudDataDirty = false;
					this.cloudApplyingDownload = false;

					this.markDataDirty = function() {
						if (this.cloudApplyingDownload) return;
						if (window._siteNavApplyingCloudData) return;
						this.cloudDataDirty = true;
						if (typeof window._siteNavSetDirty === "function") {
							window._siteNavSetDirty(true);
						}
						// 自动同步：数据变动后防抖上传到云端（未登录/无作用域时 scheduleUpload 内部直接跳过）
						if (window.cloudSyncManager && typeof window.cloudSyncManager.scheduleUpload === "function") {
							window.cloudSyncManager.scheduleUpload();
						}
					};

					this.markDataClean = function() {
						this.cloudDataDirty = false;
						if (typeof window._siteNavSetDirty === "function") {
							window._siteNavSetDirty(false);
						}
					};

					this.reloadDataFromStorage = function() {
					this.cloudApplyingDownload = true;
					window._siteNavApplyingCloudData = true;
					try {
						if (typeof this.reloadMemoryData === "function") {
							this.reloadMemoryData();
						}
						this.loadFormulaEntries();
						this.loadPracticeStats();
						this.renderFormulaList();
						// 数据被整份替换（导入备份 / 云端恢复）后，公式文本、训练列表、规划学习面板必须一起重建。
						// 以前这里只同步了文本和 entries，右侧公式卡片还停在导入前的状态，得手动展开
						// 「规划学习」再点一次保存才会刷新。这里的重建口径与 savePlanSelection 保存后一致。
						var restoredText = typeof this.getActiveGroupPlanText === 'function'
							? this.getActiveGroupPlanText()
							: (this.getActiveLibraryPlanText ? this.getActiveLibraryPlanText() : "");
						this.fillFormulaInputText(restoredText, false, false);
						this.syncGroupFormulas();
						this.importedFormulas = this.formulaInputEntries;
						this.formulaImported = this.formulaInputEntries.length > 0;
						this.randomBag = [];
						this.currentFormulaIndex = 0;
						this.renderFormulaCards();
						this.syncPracticeToggle();
						this.renderGroupPicker();
						this.updateSyncButton();
						if (this.elements.planBox && this.elements.planBox.classList.contains("isOpen")) {
							this.loadPlanSelectionState();
							this.renderPlanFormulaList();
							this.syncPlanTextarea();
						}
						this.formulaSolveTimes = this.getPracticeData().solveTimes;
						this.applyGroupMaskToCube();
						if (this.isPracticeMode) {
							this.resetPracticeFormula();
						}
						this.updatePracticeAoTimes();
						this.syncConnectionUi();
						this.syncPracticeMode();
					} finally {
						this.cloudApplyingDownload = false;
						setTimeout(function() { window._siteNavApplyingCloudData = false; }, 0);
					}
				};

					window._siteNavReloadData = function() {
						self.reloadDataFromStorage();
					};

					var origSetJson = null;
					if (window.storageManager && typeof window.storageManager.setJson === "function") {
						origSetJson = window.storageManager.setJson.bind(window.storageManager);
						window.storageManager.setJson = function(key, value) {
							origSetJson(key, value);
							if ((key === "cube_memory_progress" || key === "smartCubePracticeStats") && !self.cloudApplyingDownload && !window._siteNavApplyingCloudData) {
								self.markDataDirty();
							}
						};
					}

					var origSetItem = null;
					if (window.storageManager && typeof window.storageManager.setItem === "function") {
						origSetItem = window.storageManager.setItem.bind(window.storageManager);
						window.storageManager.setItem = function(key, value) {
							origSetItem(key, value);
						};
					}

					if (window.siteNav && typeof window.siteNav.init === "function") {
						window.siteNav.init(this);
					}
					this.installHeaderControls();

					window._siteNavQuickUpload = function() {
						if (!window.cloudSyncManager || !window.cloudSyncManager.isReady()) {
							return Promise.resolve({ success: false, message: "请先登录" });
						}
						if (typeof window._siteNavSetCloudStatus === "function") {
							window._siteNavSetCloudStatus("正在上传...", "");
						}
						return window.cloudSyncManager.uploadLocalToCloud().then(function(result) {
							if (typeof window._siteNavSetCloudStatus === "function") {
								window._siteNavSetCloudStatus(result.message, result.success ? "Success" : "Error");
							}
							if (result.success) {
								self.markDataClean();
							}
							return result;
						});
					};

					window._siteNavOnUploadSuccess = function() {
						self.markDataClean();
					};

					function waitForAuthAndSync() {
						var checks = 0;
						var _syncedUserId = null;
						var _notified = false;
						function finishInitialSync() {
							if (_notified) return;
							_notified = true;
							if (typeof window._siteNavInitialSyncComplete === "function") {
								window._siteNavInitialSyncComplete();
							}
						}
						function waitForCloudReady(user) {
							var readyChecks = 0;
							function checkReady() {
								readyChecks++;
								if (window.cloudSyncManager && window.cloudSyncManager.isReady()) {
									finishInitialSync();
									return;
								}
								if (readyChecks < 100) {
									setTimeout(checkReady, 100);
								} else {
									finishInitialSync();
								}
							}
							checkReady();
						}
						function handleAuthUser(user) {
							if (user) {
								if (_syncedUserId === user.id) return;
								_syncedUserId = user.id;
								_notified = false;
								if (window._siteNavConsumeAutoDownloadSkip && window._siteNavConsumeAutoDownloadSkip()) {
									self.markDataDirty();
									if (typeof window._siteNavSetCloudStatus === "function") {
										window._siteNavSetCloudStatus("已保留本地数据，可回滚或上传", "Warning");
									}
									finishInitialSync();
									return;
								}
								waitForCloudReady(user);
							} else {
								_syncedUserId = null;
								_notified = false;
								finishInitialSync();
							}
						}
						function check() {
							checks++;
							if (window.authManager) {
								window.authManager.onAuthStateChange(handleAuthUser);
								if (window.authManager.isLoggedIn()) {
									var u = window.authManager.getUser();
									if (u) handleAuthUser(u);
								} else {
									handleAuthUser(null);
								}
								return;
							}
							if (checks < 100) {
								setTimeout(check, 50);
							} else {
								finishInitialSync();
							}
						}
						check();
					}
					waitForAuthAndSync();

					self.markDataClean();
				},

				bindFormulaImport: function() {
					var self = this;
					this._planSelectedIds = {};
					this._planTextView = false;
					this._planSuppressRowClick = false;
					this._planRangeDrag = { active: false, pointerId: null, paint: false, lastY: 0, lastIndex: -1, raf: 0 };
					if (this.elements.planExpandBtn) {
						this.bindPlanPanel();
					}
					if (this.elements.showFormulaThumbs) {
						this.elements.showFormulaThumbs.checked = this.showFormulaThumbs;
						this.elements.showFormulaThumbs.addEventListener("change", function(event) {
							self.showFormulaThumbs = event.target.checked;
							self.savePracticeStats();
							self.renderFormulaCards();
						});
					}
					if (this.elements.showPracticeFormula) {
						this.elements.showPracticeFormula.checked = this.showPracticeFormula;
						this.elements.showPracticeFormula.addEventListener("change", function(event) {
							self.showPracticeFormula = event.target.checked;
							self.savePracticeStats();
							self.syncPracticeToggle();
						});
					}
					this.syncPracticeToggle();
					if (this.elements.practiceGrid) {
						this.elements.practiceGrid.addEventListener("click", function(event) {
							var button = event.target.closest("[data-state-index]");
							if (button) {
								self.applyImportedFormula(Number(button.getAttribute("data-state-index")));
							}
						});
						// 键盘可达：卡片聚焦后 Enter / 空格 等同于点这张卡片（应用该公式）
						this.elements.practiceGrid.addEventListener("keydown", function(event) {
							if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") {
								return;
							}
							var card = event.target.closest("[data-state-index]");
							if (!card) return;
							var index = Number(card.getAttribute("data-state-index"));
							if (!(index >= 0)) return;
							event.preventDefault();
							self.applyImportedFormula(index);
						});
						this.bindThumbnailDrag();
					}
				},

				bindPlanPanel: function() {
					var self = this;
					if (!this.elements.planExpandBtn || this.elements.planExpandBtn.dataset.smartBound) {
						return;
					}
					this.elements.planExpandBtn.dataset.smartBound = "1";
					this.updateSyncButton();
					this.elements.planExpandBtn.addEventListener("click", function() {
						self.togglePlanPanel();
					});
					if (this.elements.planCollapseBtn) {
						this.elements.planCollapseBtn.addEventListener("click", function() {
							self.closePlanPanel();
						});
					}
					// 「选择同步」按钮已由 #sharedGroupBar 的委托处理器统一接管（见 bindModeUI），
					// 这里不再重复绑定，避免同一按钮被切换两次。
					if (this.elements.planViewToggleBtn) {
						this.elements.planViewToggleBtn.addEventListener("click", function() {
							self.switchPlanView(!self._planTextView);
						});
					}
					if (this.elements.planCancelBtn) {
						this.elements.planCancelBtn.addEventListener("click", function() {
							self.closePlanPanel();
						});
					}
					if (this.elements.planImportBtn) {
						this.elements.planImportBtn.addEventListener("click", function() {
							if (self.elements.planFileInput) {
								self.elements.planFileInput.click();
							}
						});
					}
					if (this.elements.planFileInput) {
						this.elements.planFileInput.addEventListener("change", function(event) {
							self.importFiles(event.target.files);
							event.target.value = "";
						});
					}
					if (this.elements.planTextarea) {
						this.elements.planTextarea.addEventListener("input", function(event) {
							// 只更新内存缓冲：每敲一下都写库会把训练列表清空/重复重建，
							// 且「取消」将无从回滚。真正落库在点保存时（savePlanSelection）。
							self.formulaInputText = event.target.value;
						});
					}
					if (this.elements.planFormulaList) {
						// 复选框一侧的按下即进入「滑动批量勾选」手势，状态由 pointerdown 结算
						this.elements.planFormulaList.addEventListener("pointerdown", function(event) {
							self.handlePlanRowPointerDown(event);
						});
						this.elements.planFormulaList.addEventListener("click", function(event) {
							if (self._planSuppressRowClick) {
								self._planSuppressRowClick = false;
								return;
							}
							var row = event.target.closest(".planFormulaRow");
							if (!row) return;
							self.togglePlanRowSelection(row);
						});
					}
					if (this.elements.planSaveBtn) {
						this.elements.planSaveBtn.addEventListener("click", function() {
							self.savePlanSelection();
						});
					}
					if (this.elements.planDailyCount) {
						this.elements.planDailyCount.addEventListener("change", function(event) {
							var val = Math.max(1, Math.min(999, Math.round(Number(event.target.value) || 10)));
							event.target.value = val;
							var l = typeof self.getActiveGroupId === 'function' ? (self.getAllFormulas && self.getAllFormulas()) : null;
							if (typeof self.setActiveGroupSettings === 'function') {
								self.setActiveGroupSettings({ dailyCount: val });
							}
							self.updatePlanCount();
						});
					}
				},

				togglePlanPanel: function() {
					if (!this.elements.planBox) return;
					var isOpen = this.elements.planBox.classList.contains("isOpen");
					if (isOpen) {
						this.closePlanPanel();
					} else {
						this.openPlanPanel();
					}
				},

				openPlanPanel: function() {
					if (!this.elements.planPanel || !this.elements.planExpandBtn || !this.elements.planBox) return;
					if (!this.elements.planBox.classList.contains("isOpen")) {
						// 打开时留快照：取消 / 关闭要能原样退回原文本与原公式列表
						this._planSnapshot = this.capturePlanSnapshot();
					}
					this.loadPlanSelectionState();
					this.renderPlanFormulaList();
					this.syncPlanTextarea();
					this.updateSyncButton();
					this.renderImportErrors();
					if (this.elements.planDailyCount) {
						var dailyVal = 10;
						if (typeof this.getActiveGroupSettings === 'function') {
							var s = this.getActiveGroupSettings();
							dailyVal = (s && s.dailyCount) || 10;
						}
						this.elements.planDailyCount.value = String(dailyVal);
					}
					this.elements.planBox.classList.toggle("isPracticeMode", this.isPracticeMode);
					this.elements.planBox.classList.add("isOpen");
					this.elements.planPanel.classList.add("isOpen");
					this.elements.planExpandBtn.classList.add("isOpen");
					this.elements.planExpandBtn.setAttribute("aria-expanded", "true");
					this.elements.planExpandBtn.setAttribute("tabindex", "-1");
				},

				closePlanPanel: function() {
					if (!this.elements.planPanel || !this.elements.planExpandBtn || !this.elements.planBox) return;
					var snapshot = this._planSnapshot;
					this._planSnapshot = null;
					// 没点保存就关闭 ⇒ 先把文本框退回快照，再切回列表视图（避免切换时把编辑中的文本回写）
					if (snapshot) {
						this.formulaInputText = String(snapshot.planText || "");
						if (this.elements.planTextarea) {
							this.elements.planTextarea.value = this.formulaInputText;
						}
					}
					this.elements.planBox.classList.remove("isOpen");
					this.elements.planPanel.classList.remove("isOpen");
					this.elements.planExpandBtn.classList.remove("isOpen");
					this.elements.planExpandBtn.setAttribute("aria-expanded", "false");
					this.elements.planExpandBtn.removeAttribute("tabindex");
					if (this._planTextView) {
						this.switchPlanView(false);
					}
					if (snapshot) {
						this.restorePlanSnapshot(snapshot);
					}
				},

				// 规划学习面板快照：原文本 + 原 formulas/allFormulas（取消/关闭时整体回滚）
				capturePlanSnapshot: function() {
					var formulas = typeof this.getActiveGroupFormulas === 'function' ? (this.getActiveGroupFormulas() || []) : [];
					var allFormulas = typeof this.getAllFormulas === 'function' ? (this.getAllFormulas() || []) : [];
					var stored = typeof this.getActiveGroupPlanText === 'function' ? String(this.getActiveGroupPlanText() || "") : String(this.formulaInputText || "");
					return {
						planText: stored,
						formulas: JSON.parse(JSON.stringify(formulas)),
						allFormulas: JSON.parse(JSON.stringify(allFormulas))
					};
				},

				restorePlanSnapshot: function(snapshot) {
					if (!snapshot) return;
					this.formulaInputText = String(snapshot.planText || "");
					this.syncPlanTextarea();
					if (this.elements.formulaTextInput && this.elements.formulaTextInput !== this.elements.planTextarea) {
						this.elements.formulaTextInput.value = this.formulaInputText;
					}
					var storedText = typeof this.getActiveGroupPlanText === 'function' ? String(this.getActiveGroupPlanText() || "") : this.formulaInputText;
					var storedFormulas = typeof this.getActiveGroupFormulas === 'function' ? (this.getActiveGroupFormulas() || []) : [];
					function idSignature(list) {
						return JSON.stringify((list || []).map(function(f) { return f && f.id; }));
					}
					// 库里本来就是这份内容 ⇒ 只回填文本框，不重建训练题目（别把正在做的那道题重置掉）
					if (storedText === String(snapshot.planText || "") && idSignature(storedFormulas) === idSignature(snapshot.formulas)) {
						return;
					}
					if (typeof this.restoreActiveGroupPlan === 'function') {
						this.restoreActiveGroupPlan(snapshot);
					} else if (typeof this.setActiveGroupPlanTextQuiet === 'function') {
						this.setActiveGroupPlanTextQuiet(this.formulaInputText);
					}
					this.refreshTrainingFormulas();
					if (this.elements.planBox && this.elements.planBox.classList.contains("isOpen")) {
						this.loadPlanSelectionState();
						this.renderPlanFormulaList();
					}
				},

				switchPlanView: function(textView) {
					var self = this;
					var wasTextView = this._planTextView;
					this._planTextView = !!textView;
					if (wasTextView && !this._planTextView) {
						var text = this.elements.planTextarea ? this.elements.planTextarea.value : this.formulaInputText;
						// 文本没改动就不要回写：用列表视图保存出来的计划本来就没有 planText，
						// 一回写空文本会把整份公式列表清空。
						if (String(text == null ? "" : text) !== String(this.formulaInputText == null ? "" : this.formulaInputText)) {
							this.formulaInputText = text;
							if (typeof this.setActiveGroupPlanText === 'function') {
								this.setActiveGroupPlanText(text, true);
							}
						}
					}
					if (this.elements.planContentArea) {
						this.elements.planContentArea.classList.toggle("isTextView", this._planTextView);
					}
					if (this.elements.planViewToggleBtn) {
						var btn = this.elements.planViewToggleBtn;
						var listIcon = btn.querySelector(".planViewIconList");
						var textIcon = btn.querySelector(".planViewIconText");
						var textSpan = btn.querySelector(".planViewToggleText");
						btn.setAttribute("data-view", this._planTextView ? "text" : "list");
						if (listIcon) listIcon.style.display = this._planTextView ? "" : "none";
						if (textIcon) textIcon.style.display = this._planTextView ? "none" : "";
						if (textSpan) textSpan.textContent = this._planTextView ? "公式列表" : "文本编辑";
					}
					if (this._planTextView && this.elements.planTextarea) {
						this.syncPlanTextarea();
						setTimeout(function() {
							if (self.elements.planTextarea) self.elements.planTextarea.focus();
						}, 320);
					} else if (!this._planTextView) {
						this.loadPlanSelectionState();
						this.renderPlanFormulaList();
					}
				},

				syncPlanTextarea: function() {
					if (this.elements.planTextarea) {
						var text = this.formulaInputText || "";
						if (this.elements.planTextarea.value !== text) {
							this.elements.planTextarea.value = text;
						}
					}
				},

				updateSyncButton: function() {
					if (!this.elements.planSyncBtn) return;
					var enabled = true;
					if (typeof this.getSyncEnabled === 'function') {
						enabled = this.getSyncEnabled();
					}
					var btn = this.elements.planSyncBtn;
					btn.classList.toggle("isActive", enabled);
					btn.setAttribute("aria-pressed", enabled ? "true" : "false");
					// 按钮只有图标，含义必须写在 title / aria-label 里，否则没人知道它管什么
					var text = enabled
						? "选择同步：开（训练列表＝「规划记忆」勾选的公式，点一下改为各自保存）"
						: "选择同步：关（训练列表与「规划记忆」各自保存，点一下改为跟随勾选）";
					btn.setAttribute("title", text);
					btn.setAttribute("aria-label", text);
				},

				// 「选择同步」开关：训练列表是否跟随「规划记忆」的勾选
				togglePlanSync: function() {
					if (typeof this.getSyncEnabled !== 'function' || typeof this.setSyncEnabled !== 'function') {
						return;
					}
					var next = !this.getSyncEnabled();
					// setSyncEnabled 会通知组变更 → syncGroupState(true)；这里压掉其中的题目重置，
					// 只重建列表，当前题目/计时/打乱保持不动
					this._suppressPracticeReset = true;
					try {
						this.setSyncEnabled(next);
					} finally {
						this._suppressPracticeReset = false;
					}
					this.updateSyncButton();
					// 训练列表立刻跟着变，否则这个开关看起来「点了没反应」
					this.refreshTrainingListPreservingQuestion();
					this.showToast(next
						? "已开启选择同步：训练列表跟随「规划记忆」的勾选"
						: "已关闭选择同步：训练列表与「规划记忆」各自保存");
				},

				// 只重建训练列表，不打乱当前题目（同步开关用；保存链路仍走 refreshTrainingFormulas）
				refreshTrainingListPreservingQuestion: function() {
					this.syncGroupFormulas();
					this.renderFormulaCards();
					this.syncPracticeToggle();
					if (!this.isPracticeMode) {
						return;
					}
					var total = this.formulaInputEntries.length;
					if (!total) {
						this.currentFormulaIndex = -1;
						// 列表被清空时主魔方回正，不能留下上一题的打乱态
						this.initTwisty();
						this.renderMoves();
						return;
					}
					if (this.currentFormulaIndex < 0 || this.currentFormulaIndex >= total) {
						this.currentFormulaIndex = -1;
						this.nextPracticeFormula();
						return;
					}
					this.setActiveFormulaCard(this.currentFormulaIndex);
				},

				loadPlanSelectionState: function() {
					this._planSelectedIds = {};
					var allFormulas = typeof this.getAllFormulas === 'function' ? this.getAllFormulas() : [];
					var syncEnabled = true;
					if (typeof this.getSyncEnabled === 'function') {
						syncEnabled = this.getSyncEnabled();
					}
					if (syncEnabled) {
						var selectedFormulas = typeof this.getActiveGroupFormulas === 'function' ? this.getActiveGroupFormulas() : [];
						selectedFormulas.forEach(function(f) {
							this._planSelectedIds[f.id] = true;
						}, this);
						allFormulas.forEach(function(f) {
							if (!(f.id in this._planSelectedIds)) {
								this._planSelectedIds[f.id] = false;
							}
						}, this);
					} else {
						// 未初始化（旧数据/新组）时与训练侧口径一致：先按全量勾选，用户保存后才算「显式选择」
						var initialized = typeof this.getTrainingSelectionInitialized === 'function' ? this.getTrainingSelectionInitialized() : false;
						var saved = typeof this.getTrainingSelectedFormulaIds === 'function' ? this.getTrainingSelectedFormulaIds() : {};
						allFormulas.forEach(function(f) {
							this._planSelectedIds[f.id] = initialized ? saved[f.id] === true : true;
						}, this);
					}
					// 新增 / 更改过的公式（内容指纹没在列表里出现过）默认勾选
					var seen = this.ensurePlanSeenKeys(allFormulas);
					allFormulas.forEach(function(f) {
						if (!seen[this.planFormulaKey(f)]) this._planSelectedIds[f.id] = true;
					}, this);
				},

				renderPlanFormulaList: function() {
					if (!this.elements.planFormulaList) return;
					var allFormulas = typeof this.getAllFormulas === 'function' ? this.getAllFormulas() : [];
					var learnedIds = this.getLearnedFormulaIds ? this.getLearnedFormulaIds() : {};
					if (!allFormulas.length) {
						this.elements.planFormulaList.innerHTML = '<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px">暂无公式，请导入或输入公式</div>';
						this.updatePlanCount();
						return;
					}
					var html = allFormulas.map(function(f) {
						var isSelected = !!this._planSelectedIds[f.id];
						var isLearned = !!(learnedIds[f.id]);
						var checkClass = isLearned ? 'isLearned' : (isSelected ? 'isSelected' : '');
						return '<div class="planFormulaRow" data-formula-id="' + this.escapeHtml(f.id) + '"><div class="planFormulaCheckZone"><div class="planFormulaCheck ' + checkClass + '"></div></div><div class="planFormulaLabel"><strong>' + this.escapeHtml(f.name) + '</strong>: ' + this.escapeHtml(f.alg || f.formula || '') + '</div></div>';
					}, this).join('');
					this.elements.planFormulaList.innerHTML = html;
					this.updatePlanCount();
				},

				updatePlanCheckVisual: function(row, checked) {
					var check = row.querySelector('.planFormulaCheck');
					if (!check) return;
					var learnedIds = this.getLearnedFormulaIds ? this.getLearnedFormulaIds() : {};
					var fid = row.getAttribute("data-formula-id");
					var isLearned = !!(learnedIds[fid]);
					check.classList.remove('isLearned', 'isSelected');
					if (isLearned && checked) {
						check.classList.add('isLearned');
					} else if (checked) {
						check.classList.add('isSelected');
					}
				},

				togglePlanRowSelection: function(row) {
					var fid = row.getAttribute("data-formula-id");
					if (!fid) return;
					this._planSelectedIds[fid] = !this._planSelectedIds[fid];
					this.updatePlanCheckVisual(row, this._planSelectedIds[fid]);
					this.updatePlanCount();
				},

				// 公式内容指纹（名称 + 公式）：「规划学习」用它判断哪些是新增 / 更改过的
				planFormulaKey: function(formula) {
					if (!formula) return "";
					var name = String(formula.name == null ? "" : formula.name).trim();
					var alg = String(formula.alg || formula.formula || "").replace(/\s+/g, "").toUpperCase();
					return name + "\u0001" + alg;
				},

				// 已经出现过的公式指纹集合；老数据没有该字段时做一次性迁移（当前公式全记为已见，
				// 只让此后新增 / 更改的公式自动勾选），避免升级后首开面板把整份列表全选上
				ensurePlanSeenKeys: function(allFormulas) {
					var seen = typeof this.getPlanSeenFormulaKeys === 'function' ? this.getPlanSeenFormulaKeys() : {};
					if (seen && typeof seen === 'object') return seen;
					seen = {};
					(allFormulas || []).forEach(function(f) {
						seen[this.planFormulaKey(f)] = true;
					}, this);
					if (typeof this.setPlanSeenFormulaKeys === 'function') this.setPlanSeenFormulaKeys(seen);
					return seen;
				},

				markPlanSeenKeys: function(allFormulas) {
					var seen = {};
					(allFormulas || []).forEach(function(f) {
						seen[this.planFormulaKey(f)] = true;
					}, this);
					if (typeof this.setPlanSeenFormulaKeys === 'function') this.setPlanSeenFormulaKeys(seen);
				},

				// 按住复选框一侧：以按下行的反状态为「笔刷」，向上 / 下滑过多少行就刷多少行
				handlePlanRowPointerDown: function(event) {
					var list = this.elements.planFormulaList;
					if (!list) return;
					var row = event.target.closest(".planFormulaRow");
					var zone = event.target.closest(".planFormulaCheckZone");
					if (!row || !zone) {
						// 点在行外：这一下不会有配套的 click，别把「抑制」标志留给下一次左键
						this._planSuppressRowClick = false;
						return;
					}
					// 非左键（右键/中键）不进入滑动勾选：抑制标志必须在它之后才置位，
					// 否则右键会把下一次真正的左键点击一起吞掉。
					if (event.pointerType === "mouse" && event.button !== 0) {
						this._planSuppressRowClick = false;
						return;
					}
					// 点在这块热区里就由 pointerdown 结算，随后的 click 不能再来一次
					this._planSuppressRowClick = true;
					var fid = row.getAttribute("data-formula-id");
					if (!fid) return;
					event.preventDefault();
					var self = this;
					var drag = this._planRangeDrag || (this._planRangeDrag = { active: false, pointerId: null, paint: false, lastY: 0, lastIndex: -1, raf: 0 });
					if (!this._planDragMoveBound) {
						this._planDragMoveBound = function(ev) { self.handlePlanRowPointerMove(ev); };
						this._planDragUpBound = function(ev) { self.endPlanRangeDrag(ev); };
						this._planDragBlurBound = function() { self.endPlanRangeDrag(); };
					}
					drag.active = true;
					drag.pointerId = event.pointerId;
					drag.paint = !this._planSelectedIds[fid];
					drag.lastY = event.clientY;
					drag.lastIndex = this.getPlanRowIndexAt(event.clientY);
					this._planSelectedIds[fid] = drag.paint;
					this.updatePlanCheckVisual(row, drag.paint);
					this.updatePlanCount();
					list.classList.add("isPlanRangeSelecting");
					window.addEventListener("pointermove", this._planDragMoveBound, { passive: false });
					window.addEventListener("pointerup", this._planDragUpBound);
					window.addEventListener("pointercancel", this._planDragUpBound);
					window.addEventListener("blur", this._planDragBlurBound);
					this.startPlanRangeAutoScroll();
				},

				handlePlanRowPointerMove: function(event) {
					var drag = this._planRangeDrag;
					if (!drag || !drag.active) return;
					if (drag.pointerId !== null && event.pointerId !== drag.pointerId) return;
					event.preventDefault();
					drag.lastY = event.clientY;
					this.paintPlanRowRange(this.getPlanRowIndexAt(event.clientY));
				},

				// 从上次落点一路补画到当前行：快速滑动跳过中间行也不会漏
				paintPlanRowRange: function(index) {
					var drag = this._planRangeDrag;
					var list = this.elements.planFormulaList;
					if (!drag || !drag.active || !list || index < 0) return;
					var rows = list.querySelectorAll(".planFormulaRow");
					if (!rows.length) return;
					var from = drag.lastIndex < 0 ? index : drag.lastIndex;
					var lo = Math.min(from, index);
					var hi = Math.max(from, index);
					for (var i = lo; i <= hi; i++) {
						var row = rows[i];
						if (!row) continue;
						var fid = row.getAttribute("data-formula-id");
						if (!fid) continue;
						if (!!this._planSelectedIds[fid] === drag.paint) continue;
						this._planSelectedIds[fid] = drag.paint;
						this.updatePlanCheckVisual(row, drag.paint);
					}
					drag.lastIndex = index;
					this.updatePlanCount();
				},

				getPlanRowIndexAt: function(clientY) {
					var list = this.elements.planFormulaList;
					if (!list) return -1;
					var rows = list.querySelectorAll(".planFormulaRow");
					if (!rows.length) return -1;
					for (var i = 0; i < rows.length; i++) {
						if (clientY < rows[i].getBoundingClientRect().bottom) return i;
					}
					return rows.length - 1;
				},

				// 指针贴住列表上下边缘时自动滚动，滚进来的行继续按同一笔刷刷过去
				startPlanRangeAutoScroll: function() {
					var self = this;
					var drag = this._planRangeDrag;
					if (!drag || drag.raf) return;
					var step = function() {
						var list = self.elements.planFormulaList;
						if (!drag.active || !list) {
							drag.raf = 0;
							return;
						}
						var rect = list.getBoundingClientRect();
						var edge = 36;
						var speed = 0;
						if (drag.lastY < rect.top + edge) {
							speed = -Math.ceil(Math.min(1, (rect.top + edge - drag.lastY) / edge) * 16);
						} else if (drag.lastY > rect.bottom - edge) {
							speed = Math.ceil(Math.min(1, (drag.lastY - (rect.bottom - edge)) / edge) * 16);
						}
						if (speed) {
							var before = list.scrollTop;
							list.scrollTop = before + speed;
							if (list.scrollTop !== before) {
								self.paintPlanRowRange(self.getPlanRowIndexAt(drag.lastY));
							}
						}
						drag.raf = requestAnimationFrame(step);
					};
					drag.raf = requestAnimationFrame(step);
				},

				endPlanRangeDrag: function(event) {
					var drag = this._planRangeDrag;
					if (!drag || !drag.active) return;
					if (event && event.pointerId !== undefined && drag.pointerId !== null && event.pointerId !== drag.pointerId) return;
					drag.active = false;
					drag.pointerId = null;
					if (drag.raf) {
						cancelAnimationFrame(drag.raf);
						drag.raf = 0;
					}
					if (this.elements.planFormulaList) {
						this.elements.planFormulaList.classList.remove("isPlanRangeSelecting");
					}
					if (this._planDragMoveBound) {
						window.removeEventListener("pointermove", this._planDragMoveBound);
						window.removeEventListener("pointerup", this._planDragUpBound);
						window.removeEventListener("pointercancel", this._planDragUpBound);
						window.removeEventListener("blur", this._planDragBlurBound);
					}
					this.updatePlanCount();
				},

				updatePlanCount: function() {
					if (!this.elements.planCount) return;
					var allFormulas = typeof this.getAllFormulas === 'function' ? this.getAllFormulas() : [];
					var selectedCount = 0;
					for (var fid in this._planSelectedIds) {
						if (this._planSelectedIds[fid]) selectedCount++;
					}
					if (selectedCount === 0 && allFormulas.length > 0 && Object.keys(this._planSelectedIds).length === 0) {
						selectedCount = allFormulas.length;
					}
					var daily = 10;
					if (this.elements.planDailyCount) {
						daily = Math.max(1, Math.min(999, Math.round(Number(this.elements.planDailyCount.value) || 10)));
					}
					this.elements.planCount.textContent = '[' + selectedCount + ']/[' + daily + ']';
				},

				savePlanSelection: function() {
					var allFormulas = typeof this.getAllFormulas === 'function' ? this.getAllFormulas() : [];
					var syncEnabled = true;
					if (typeof this.getSyncEnabled === 'function') {
						syncEnabled = this.getSyncEnabled();
					}
					var text = this.elements.planTextarea ? this.elements.planTextarea.value : this.formulaInputText;
					var nextText = String(text == null ? "" : text);
					if (nextText !== String(this.formulaInputText == null ? "" : this.formulaInputText) || this._planTextView) {
						var trimmedText = nextText.trim();
						var parsedText = trimmedText ? this.parseFormulaDefs(trimmedText) : null;
						var parseErrors = parsedText ? (parsedText.errors || []) : [];
						// 格式坏但文本不空：一条都没解析出来时绝不能提示「已保存」，把明细摆出来让用户改
						if (parsedText && !parsedText.formulas.length && parseErrors.length) {
							this.reportImportResult(parsedText, { quiet: true });
							this.showToast("公式格式有误，没有任何一条能解析，未保存", 3600);
							return;
						}
						this.formulaInputText = nextText;
						if (typeof this.setActiveGroupPlanText === 'function') {
							// 文本分支：整份重解析写库（非静默），随后走完整刷新链
							this.setActiveGroupPlanText(nextText, false);
						} else {
							this.saveFormulaInputText();
						}
						this._planSnapshot = null;
						this.switchPlanView(false);
						this.refreshTrainingFormulas();
						if (parseErrors.length) {
							this.reportImportResult(parsedText, { source: "", verb: "已保存", quiet: true });
							this.showToast("已保存 " + parsedText.formulas.length + " 条，跳过 " + parseErrors.length + " 条", 3600);
						} else {
							this.lastImportErrors = [];
							this.renderImportErrors();
							this.showToast(trimmedText ? "公式已保存" : "训练公式已清空");
						}
						return;
					}
				var selected = allFormulas.filter(function(f) {
						return this._planSelectedIds[f.id];
					}, this);
					var daily = this.elements.planDailyCount ? Math.max(1, Math.min(999, Math.round(Number(this.elements.planDailyCount.value) || 10))) : 10;
					if (typeof this.setActiveGroupSettings === 'function') {
						this.setActiveGroupSettings({ dailyCount: daily });
					}
					this.markPlanSeenKeys(allFormulas);
					if (this.isMemoryMode) {
						if (selected.length === 0) {
							this.showToast("请至少选择一个公式");
							return;
						}
						if (typeof window.applyMemoryPlan === 'function') {
							window.applyMemoryPlan(selected, allFormulas);
						}
					} else {
						if (syncEnabled) {
							if (typeof this.setPlanFormulas === 'function') {
								this.setPlanFormulas(selected, allFormulas);
							} else if (typeof this.setTrainingSelectedFormulaIds === 'function') {
								this.setTrainingSelectedFormulaIds(this._planSelectedIds);
							}
						} else {
							if (typeof this.setTrainingSelectedFormulaIds === 'function') {
								this.setTrainingSelectedFormulaIds(this._planSelectedIds);
							}
						}
					}
					// 保存成功：快照作废，面板关闭不再回滚
					this._planSnapshot = null;
					this.closePlanPanel();
					if (this.isMemoryMode && typeof window.startMemoryMode === 'function') {
						window.startMemoryMode();
					}
					this.refreshTrainingFormulas();
					this.showToast(selected.length ? "已保存学习计划" : "训练列表已清空（0 个公式）");
				},

				/* 保存后统一刷新链：文本 → 条目 → 卡片 → 训练开关 → 分组条 → 掩码 → 练习题目/AO。
				 * 规划学习保存、公式库导入保存共用这一条链，保证「保存后卡片立即出现」。 */
				refreshTrainingFormulas: function() {
					this.syncGroupFormulas();
					this.importedFormulas = this.formulaInputEntries;
					this.formulaImported = this.formulaInputEntries.length > 0;
					this.renderFormulaCards();
					this.syncPracticeToggle();
					this.renderGroupPicker();
					this.applyGroupMaskToCube();
					this.updatePracticeAoTimes();
					if (!this.isPracticeMode) {
						return;
					}
					this.randomBag = [];
					this.recentFormulaIndices = [];
					this.resetDetectionContext();
					if (!this.importedFormulas.length) {
						this.currentFormulaIndex = -1;
						this.currentInitialMoves = [];
						this.hideSolvedMark();
						// 训练列表清空后，主魔方回正，不能留着上一题的打乱态
						this.initTwisty();
						this.renderMoves();
						this.syncPracticeToggle();
						return;
					}
					if (this.currentFormulaIndex >= 0 && this.currentFormulaIndex < this.importedFormulas.length) {
						this.resetPracticeFormula();
					} else {
						this.currentFormulaIndex = -1;
						this.nextPracticeFormula();
					}
				},

				getLearnedFormulaIds: function() {
					var ids = {};
					var allFormulas = typeof this.getAllFormulas === 'function' ? this.getAllFormulas() : [];
					if (typeof this.getFormulaProgress === 'function') {
						allFormulas.forEach(function(f) {
							var p = this.getFormulaProgress(f.id);
							if (p && p.reps && p.reps > 0) ids[f.id] = true;
						}, this);
					}
					return ids;
				},

				/* 缩略图拖拽旋转。
				 * 桌面鼠标：按下即抓指针（原行为不变）。
				 * 触摸：默认让页面滚动，只有「长按约 250ms」或「明显不是纵向滚动的横滑」
				 *       才接管成旋转；接管后临时用非 passive 的 touchmove 拦住页面滚动，
				 *       抬手/取消即解除，不会把整页锁死。 */
				bindThumbnailDrag: function() {
					var self = this;
					var LONG_PRESS_MS = 250;
					var MOVE_THRESHOLD = 10;
					var drag = {
						active: false,
						pending: false,
						touch: false,
						preview: null,
						pointerId: null,
						startX: 0,
						startY: 0,
						x: 0,
						y: 0,
						yaw: 0,
						pitch: 0,
						timer: 0
					};
					var preventTouchScroll = function(event) {
						if (event.cancelable) {
							event.preventDefault();
						}
					};
					function clearPending() {
						if (drag.timer) {
							clearTimeout(drag.timer);
							drag.timer = 0;
						}
						drag.pending = false;
					}
					function blockPageScroll() {
						document.addEventListener("touchmove", preventTouchScroll, { passive: false });
					}
					function releasePageScroll() {
						document.removeEventListener("touchmove", preventTouchScroll, { passive: false });
					}
					function applyPointerCapture() {
						if (!drag.preview || drag.pointerId == null) {
							return;
						}
						try {
							drag.preview.setPointerCapture(drag.pointerId);
						} catch (error) {
						}
					}
					function startDrag(event) {
						clearPending();
						drag.active = true;
						drag.touch = event.pointerType !== "mouse";
						drag.pointerId = event.pointerId;
						drag.yaw = self.thumbnailYaw;
						drag.pitch = self.thumbnailPitch;
						if (drag.preview) {
							drag.preview.classList.add("isDragging");
						}
						applyPointerCapture();
						if (drag.touch) {
							blockPageScroll();
						}
						if (event.cancelable) {
							event.preventDefault();
						}
					}
					function finishDrag(event) {
						clearPending();
						drag.active = false;
						drag.touch = false;
						drag.pointerId = null;
						releasePageScroll();
						if (drag.preview) {
							drag.preview.classList.remove("isDragging");
							try {
								if (event && event.pointerId != null) {
									drag.preview.releasePointerCapture(event.pointerId);
								}
							} catch (error) {
							}
						}
						drag.preview = null;
					}
					this.elements.practiceGrid.addEventListener("pointerdown", function(event) {
						if (event.button !== 0 && event.pointerType === "mouse") {
							return;
						}
						var preview = event.target.closest(".statePreview");
						if (!preview) {
							return;
						}
						drag.preview = preview;
						drag.pointerId = event.pointerId;
						drag.x = event.clientX;
						drag.y = event.clientY;
						drag.startX = event.clientX;
						drag.startY = event.clientY;
						if (event.pointerType === "mouse") {
							startDrag(event);
							return;
						}
						// 触摸：先什么都不抢，页面照常滚动；等长按或横滑再接管
						clearPending();
						drag.pending = true;
						drag.timer = setTimeout(function() {
							drag.timer = 0;
							if (!drag.pending || !drag.preview) {
								return;
							}
							startDrag({ pointerType: "touch", pointerId: drag.pointerId, cancelable: false, preventDefault: function() {} });
						}, LONG_PRESS_MS);
					});
					this.elements.practiceGrid.addEventListener("pointermove", function(event) {
						if (drag.active) {
							if (!drag.preview) {
								return;
							}
							var rect = drag.preview.getBoundingClientRect();
							var limit = Math.PI / 4;
							var dragSpan = Math.max(90, Math.min(rect.width, rect.height) * 0.85);
							var scale = limit / dragSpan;
							self.setThumbnailDrag(drag.yaw - (event.clientX - drag.x) * scale, drag.pitch + (event.clientY - drag.y) * scale);
							if (event.cancelable) {
								event.preventDefault();
							}
							return;
						}
						if (!drag.pending) {
							return;
						}
						var dx = event.clientX - drag.startX;
						var dy = event.clientY - drag.startY;
						if (Math.abs(dx) < MOVE_THRESHOLD && Math.abs(dy) < MOVE_THRESHOLD) {
							return;
						}
						// 纵向为主 = 用户在滚页面，立刻放弃接管，交给浏览器原生滚动
						if (Math.abs(dy) >= Math.abs(dx)) {
							clearPending();
							drag.preview = null;
							drag.pointerId = null;
							return;
						}
						startDrag(event);
					});
					["pointerup", "pointercancel", "pointerleave"].forEach(function(type) {
						self.elements.practiceGrid.addEventListener(type, function(event) {
							if (!drag.active && !drag.pending) {
								return;
							}
							finishDrag(event);
						});
					});
					window.addEventListener("blur", function() {
						if (drag.active || drag.pending) {
							finishDrag(null);
						}
					});
				},

			setThumbnailDrag: function(yaw, pitch) {
				// 缩略图旋转不限制在 45° 内（主魔方 setViewDrag 保持原有限制不受影响）。
				this.thumbnailYaw = yaw;
				this.thumbnailPitch = pitch;
				// 拖动过程按帧合并：一次 pointermove 不再挨个重画所有缩略图
				if (this._thumbDragRaf) {
					return;
				}
				var self = this;
				this._thumbDragRaf = window.requestAnimationFrame(function() {
					self._thumbDragRaf = 0;
					self.applyThumbnailView();
				});
			},

			/* 只给「当前在视口里」的缩略图重画：57 条列表拖动时不再整页 canvas 一起刷 */
			applyThumbnailView: function(onlyScene) {
				for (var i = 0; i < this.thumbnailScenes.length; i++) {
					var scene = this.thumbnailScenes[i];
					if (!scene || !scene.setViewDrag) {
						continue;
					}
					if (onlyScene && scene !== onlyScene) {
						continue;
					}
					if (scene._thumbVisible === false) {
						continue;
					}
					scene.setViewDrag(this.thumbnailYaw, this.thumbnailPitch);
				}
			},

			fillFormulaInputText: function(text, reveal, focus) {
				var newText = text || "";
				var changed = newText !== (this.formulaInputText || "");
				this.formulaInputText = newText;
				if (changed) {
					this.saveFormulaInputText();
				}
				var textarea = this.elements.planTextarea || this.elements.formulaTextInput;
				if (!textarea) {
					return;
				}
				textarea.value = newText;
				if (this.elements.planTextarea && this.elements.formulaTextInput && this.elements.formulaTextInput !== this.elements.planTextarea) {
					this.elements.formulaTextInput.value = newText;
				}
				if (reveal) {
					if (this.elements.textImportBox) {
						this.elements.textImportBox.classList.add("isVisible");
						if (this.elements.toggleTextImportBtn && this.elements.toggleTextImportBtn !== this.elements.planViewToggleBtn) {
							this.elements.toggleTextImportBtn.textContent = "收起文本框";
						}
					}
					if (this.elements.planPanel && this.elements.planExpandBtn) {
						this.openPlanPanel();
						this.switchPlanView(true);
					}
				}
				if (focus) {
					textarea.focus();
				}
			},

			saveInputText: function() {
				if (this.elements.formulaTextInput) {
					this.formulaInputText = this.elements.formulaTextInput.value;
					this.saveFormulaInputText();
				}
			},

			loadFormulaInputText: function() {
				if (typeof this.getActiveGroupPlanText === 'function') {
					var text = this.getActiveGroupPlanText();
					if (text) {
						this.formulaInputText = text;
						return;
					}
				}
				var old = storageManager.getItem("smartCubeStateImportText", "");
				if (old && typeof this.setActiveGroupPlanTextQuiet === 'function') {
					this.setActiveGroupPlanTextQuiet(old);
					storageManager.removeItem("smartCubeStateImportText");
					this.formulaInputText = old;
					return;
				}
				this.formulaInputText = "";
			},

			saveFormulaInputText: function() {
				var text = this.formulaInputText || "";
				if (typeof this.setActiveGroupPlanTextQuiet === 'function') {
					this.setActiveGroupPlanTextQuiet(text);
				} else if (typeof this.setActiveLibraryPlanTextQuiet === 'function') {
					this.setActiveLibraryPlanTextQuiet(text);
				}
				if (this.markDataDirty) {
					this.markDataDirty();
				}
			},

			syncGroupFormulas: function() {
				if (typeof this.getAllFormulas !== 'function') {
					if (typeof this.getActiveGroupFormulas !== 'function') return;
					var formulas = this.getActiveGroupFormulas() || [];
					this.formulaInputEntries = formulas.map(function(f) {
						return {
							id: f.id,
							name: f.name,
							alg: f.alg,
							moves: f.moves || [],
							selected: true,
							image: f.image || null,
							customSolvedState: f.customSolvedState || null
						};
					});
					this.formulaImported = this.formulaInputEntries.length > 0;
					return;
				}
				var allFormulas = this.getAllFormulas();
				var syncEnabled = true;
				if (typeof this.getSyncEnabled === 'function') {
					syncEnabled = this.getSyncEnabled();
				}
				var entriesToUse;
				if (syncEnabled) {
					// 同步开启：公式组列表即训练列表，允许为空（用户清空就是 0 个，不再回退全量）
					entriesToUse = typeof this.getActiveGroupFormulas === 'function' ? (this.getActiveGroupFormulas() || []) : allFormulas;
				} else {
					// 同步关闭：只有「从未初始化过选择」的旧数据才回退全量，
					// 用户主动清空（trainingSelectionInitialized=true）后必须允许 0 个
					var initialized = typeof this.getTrainingSelectionInitialized === 'function' ? this.getTrainingSelectionInitialized() : false;
					if (!initialized) {
						entriesToUse = allFormulas;
					} else {
						var trainingIds = typeof this.getTrainingSelectedFormulaIds === 'function' ? (this.getTrainingSelectedFormulaIds() || {}) : {};
						entriesToUse = allFormulas.filter(function(f) { return trainingIds[f.id] === true; });
					}
				}
				this.formulaInputEntries = (entriesToUse || []).map(function(f) {
					return {
						id: f.id,
						name: f.name,
						alg: f.alg,
						moves: f.moves || [],
						selected: true,
						image: f.image || null,
						customSolvedState: f.customSolvedState || null
					};
				});
				this.formulaImported = this.formulaInputEntries.length > 0;
			},

			applyGroupMaskToCube: function() {
				if (typeof this.getActiveGroupCustomMask !== 'function') return;
				var mask = this.getActiveGroupCustomMask();
				this.hiddenStickerMask = this.cloneStickerMask(mask || {});
				if (this.twistyScene && typeof this.applyHiddenMask === 'function') {
					this.applyHiddenMask(this.twistyScene, this.hiddenStickerMask);
				}
			},

			showGroupPicker: function(text, sourceMode, draftExportIds) {
				var self = this;
				// 草稿清理名单由调用方一次性传入（不放 app 上，避免跨模式残留标志）
				var makerDraftIds = Array.isArray(draftExportIds) ? draftExportIds.slice() : null;
				var groups = typeof this.getFormulaGroups === 'function' ? this.getFormulaGroups() : [];
				var currentGroupName = typeof this.getActiveGroupName === 'function' ? this.getActiveGroupName() : '当前组';
				var currentGroupId = typeof this.getActiveGroupId === 'function' ? this.getActiveGroupId() : null;
				var overlay = document.createElement('div');
				overlay.className = 'groupPicker';
				var otherGroupOptions = groups.filter(function(g) { return g.id !== currentGroupId; }).map(function(g) {
					return '<button class="button secondary formulaGroupOption" type="button" data-group-id="' + self.escapeHtml(g.id) + '">' + self.escapeHtml(g.name) + '</button>';
				}).join('');
				overlay.innerHTML = '<section class="groupPickerBox appPromptCard" role="dialog" aria-modal="true" aria-labelledby="formulaAddGroupTitle"><div class="groupPickerLead"><span class="groupPickerIcon" aria-hidden="true"></span><div><div id="formulaAddGroupTitle" class="groupPickerTitle">添加公式到公式组</div><div class="groupPickerDesc">选择这组公式的保存位置</div></div></div><div class="groupPickerActions"><button class="button formulaAddCurrent" type="button"><span>添加至当前组</span><strong>' + self.escapeHtml(currentGroupName) + '</strong></button>' + (otherGroupOptions ? '<button class="button secondary formulaAddOther" type="button" aria-expanded="false">选择其他公式组</button><div class="formulaAddOtherList" aria-hidden="true">' + otherGroupOptions + '</div>' : '') + '<button class="button ghost formulaAddCancel" type="button">取消，不导入</button></div></section>';
				var cleanup;
				if (window.AppUI) {
					cleanup = window.AppUI.mount(overlay, {
						closeSelector: ".formulaAddCancel",
						duration: 180
					});
				} else {
					document.body.appendChild(overlay);
					cleanup = function() { if (overlay.parentNode) overlay.remove(); };
				}
				function addToGroup(groupId) {
					var gid = groupId || (typeof self.getActiveGroupId === 'function' ? self.getActiveGroupId() : null);
					if (!gid) { cleanup(); return; }
					if (typeof self.appendTextToGroup === 'function') {
						self.appendTextToGroup(gid, text);
					} else {
						self.addInputText(text);
					}
					// 加入成功：只清掉这次真正导出的制作草稿条目，未命名/空公式保留
					self.pruneMakerDraft(makerDraftIds);
					self.showToast("公式已添加到组");
					cleanup();
				}
				// 取消 / 点遮罩关闭：草稿全部保留（名单随弹层销毁，不留任何标志）
				function cancelPicker() {
					cleanup();
				}
				overlay.querySelector('.formulaAddCurrent').addEventListener('click', function() { addToGroup(null); });
				var otherButton = overlay.querySelector('.formulaAddOther');
				if (otherButton) {
					otherButton.addEventListener('click', function() {
						var list = overlay.querySelector('.formulaAddOtherList');
						var open = !list.classList.contains('isOpen');
						list.classList.toggle('isOpen', open);
						list.setAttribute('aria-hidden', open ? 'false' : 'true');
						this.setAttribute('aria-expanded', open ? 'true' : 'false');
					});
				}
				overlay.querySelectorAll('.formulaGroupOption').forEach(function(btn) {
					btn.addEventListener('click', function() {
						addToGroup(btn.getAttribute('data-group-id'));
					});
				});
				overlay.querySelector('.formulaAddCancel').addEventListener('click', cancelPicker);
				overlay.addEventListener('click', function(e) {
					if (e.target === overlay) cancelPicker();
				});
			},

			// 制作草稿清理：导出成功后移除已导出的条目（保存 + 重渲染），未命名/空公式保留
			pruneMakerDraft: function(ids) {
				if (!Array.isArray(ids) || !ids.length || !Array.isArray(this.formulaEntries)) {
					return;
				}
				var keep = this.formulaEntries.filter(function(entry) {
					return ids.indexOf(entry && entry.id) < 0;
				});
				if (keep.length === this.formulaEntries.length) {
					return;
				}
				this.formulaEntries = keep;
				if (this.activeFormulaId && ids.indexOf(this.activeFormulaId) >= 0) {
					this.activeFormulaId = null;
					this.isRecordingFormula = false;
				}
				this.formulaExportTextOverride = "";
				this.saveFormulaEntries();
				this.renderFormulaList();
			},

			renderGroupPicker: function() {
				var textEl = document.getElementById('sharedGroupCurrentText');
				var menu = document.getElementById('sharedGroupMenu');
				var bar = document.getElementById('sharedGroupBar');
				if (!textEl || !menu) return;
				var groups = typeof this.getFormulaGroups === 'function' ? this.getFormulaGroups() : [];
				var activeId = typeof this.getActiveGroupId === 'function' ? this.getActiveGroupId() : null;
				var activeGroup = groups.find(function(g) { return g.id === activeId; });
				textEl.textContent = activeGroup ? activeGroup.name : '默认组';
				menu.innerHTML = groups.filter(function(g) { return g.id !== activeId; }).map(function(g) {
					return '<button class="memoryLibraryOption" type="button" data-group-id="' + this.escapeHtml(g.id) + '" role="menuitem">' + this.escapeHtml(g.name) + '</button>';
				}.bind(this)).join('');
				if (bar) {
					bar.classList.remove('isEditing', 'isCreating');
				}
				var nameInput = document.getElementById('sharedGroupNameInput');
				if (nameInput) nameInput.value = activeGroup ? activeGroup.name : '';
				var selector = document.getElementById('sharedGroupSelector');
				if (selector) selector.classList.remove('isOpen');
			},

				addInputText: function(text) {
					text = String(text || "").trim();
					if (!text) {
						return false;
					}
					var current = String(this.formulaInputText || "").replace(/\s+$/g, "");
					if (this.inputEndsWith(current, text)) {
						return false;
					}
					this.formulaInputText = current ? current + "\n" + text : text;
					this.saveFormulaInputText();
					return true;
				},

				inputEndsWith: function(current, text) {
					current = String(current || "").trim();
					text = String(text || "").trim();
					if (!current || !text) {
						return false;
					}
					return current === text || current.slice(-text.length - 1) === "\n" + text;
				},

				importFiles: function(files) {
					var self = this;
					var file = files && files[0];
					if (!file) {
						return;
					}
					this.syncPracticeToggle();
					file.arrayBuffer().then(function(buffer) {
						var text = self.decodeTextBuffer(buffer);
						self.fillFormulaInputText(text, false, false);
						self.importFormulaText(text, file.name);
					}).catch(function(error) {
						self.syncPracticeToggle();
					});
				},

				decodeTextBuffer: function(buffer) {
					try {
						return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
					} catch (error) {
						try {
							return new TextDecoder("gb18030").decode(buffer);
						} catch (fallbackError) {
							return new TextDecoder("utf-8").decode(buffer);
						}
					}
				},

				importFormulaText: function(text, source) {
					var result = this.parseFormulaDefs(text || "");
					var oldStates = this.importedFormulas || [];
					var currentGroupData = this.getPracticeData();
					var oldSolveTimes = source === "restore"
						? (currentGroupData.solveTimes || {})
						: (this.formulaSolveTimes || {});
					var newSolveTimes = {};
					function normalizeAlg(alg) {
						return String(alg || "").replace(/\s+/g, "").toUpperCase();
					}
					function findMatchingTimes(newState) {
						var newAlg = normalizeAlg(newState.alg);
						if (!newAlg) return null;
						for (var ki = 0; ki < oldStates.length; ki++) {
							var oldState = oldStates[ki];
							if (normalizeAlg(oldState.alg) === newAlg) {
								var oldKey = oldState.name || String(ki);
								if (oldSolveTimes[oldKey] && oldSolveTimes[oldKey].length) {
									return oldSolveTimes[oldKey];
								}
							}
						}
						var byNameKey = newState.name ? oldSolveTimes[newState.name] : null;
						if (byNameKey && byNameKey.length) return byNameKey;
						return null;
					}
					for (var si = 0; si < result.formulas.length; si++) {
						var state = result.formulas[si];
						var key = state.name || String(si);
						var migrated = findMatchingTimes(state);
						if (migrated) {
							newSolveTimes[key] = migrated.slice();
						} else if (source === "restore" && oldSolveTimes[key]) {
							newSolveTimes[key] = oldSolveTimes[key].slice();
						}
					}
					this.importedFormulas = result.formulas;
					this.formulaSolveTimes = newSolveTimes;
					currentGroupData.solveTimes = newSolveTimes;
					this.formulaImported = result.formulas.length > 0;
					var isUserImport = source !== "restore" && source !== "library";
					// 先把文本缓冲落到本次导入内容，再写公式组：写组会触发一次整链刷新，
					// 那一链必须看见新文本，否则会用旧（空）文本把刚导入的公式冲掉。
					if (isUserImport) {
						this.formulaInputText = text || "";
						this.saveFormulaInputText();
					}
					if (isUserImport && this.setActiveLibraryFormulas) {
						this.setActiveLibraryFormulas(result.formulas);
					}
					this.renderFormulaCards();

					this.syncPracticeToggle();
					this.updatePracticeAoTimes();
					this.log("state", "import " + result.formulas.length + " from " + (source || "text"));
					var isInternalSource = !source || source === "restore" || source === "library" || source === "formula";
					this.reportImportResult(result, {
						source: isInternalSource ? "" : source,
						quiet: isInternalSource
					});
					if (this.isPracticeMode && result.formulas.length > 0 && source !== "restore" && source !== "library") {
						this.applyImportedFormula(0);
					}
					if (isUserImport) {
						this.savePracticeStats();
					}
				},

				/* 导入结果统一汇报：成功条数 + 跳过条数（带文件名前缀）与错误明细。
				 * options.source = 文件名（会出现在提示里）；options.quiet = 只记日志不弹提示。 */
				reportImportResult: function(result, options) {
					options = options || {};
					var formulas = (result && result.formulas) || [];
					var errors = (result && result.errors) || [];
					this.lastImportErrors = errors.slice();
					var verb = options.verb || "已导入";
					var label = options.source ? String(options.source) + "：" : "";
					for (var i = 0; i < errors.length; i++) {
						var item = errors[i] || {};
						var fragment = String(item.fragment == null ? "" : item.fragment).replace(/\s+/g, " ").trim();
						if (fragment.length > 60) fragment = fragment.slice(0, 60) + "…";
						this.log("error", "跳过第 " + (Number(item.index) + 1) + " 条：" + (item.message || "无法解析") + (fragment ? " · " + fragment : ""));
					}
					if (!options.quiet) {
						if (errors.length) {
							this.showToast(label + verb + " " + formulas.length + " 条，跳过 " + errors.length + " 条", 3600);
						} else if (formulas.length) {
							this.showToast(label + verb + " " + formulas.length + " 条");
						}
					}
					this.renderImportErrors();
					return result;
				},

				// 计划面板内的导入错误明细（可折叠）：有跳过才显示，全部解析成功就收起
				renderImportErrors: function() {
					var host = document.getElementById("planImportErrors");
					if (!host) return;
					var errors = this.lastImportErrors || [];
					if (!errors.length) {
						host.innerHTML = "";
						host.hidden = true;
						return;
					}
					var escapeHtml = this.escapeHtml;
					var rows = errors.map(function(item) {
						var fragment = String(item && item.fragment == null ? "" : (item && item.fragment) || "").replace(/\s+/g, " ").trim();
						if (fragment.length > 80) fragment = fragment.slice(0, 80) + "…";
						return '<li><span class="planImportErrorIndex">第 ' + (Number(item && item.index) + 1) + ' 条</span>' +
							escapeHtml(fragment || "（空白）") + ' — ' + escapeHtml(String(item && item.message || "无法解析")) + '</li>';
					});
					host.hidden = false;
					host.innerHTML = '<details class="planImportErrorDetails"><summary>跳过 ' + errors.length + ' 条公式（点开看明细）</summary><ul class="planImportErrorList">' + rows.join("") + '</ul></details>';
				},

				parseFormulaDefs: function(text) {
					var result = FormulaCore.parseDefinitions(text);
					var self = this;
					result.formulas.forEach(function(state) {
						state.alg = self.compressAlgText(state.alg);
						state.moves = state.alg ? self.parseMoveSequence(state.alg) : [];
					});
					return result;
				},

				findFormulaDelimiter: function(entry) {
					var english = entry.indexOf(":");
					var chinese = entry.indexOf("：");
					if (english < 0) {
						return chinese;
					}
					if (chinese < 0) {
						return english;
					}
					return Math.min(english, chinese);
				},

				parseMoveSequence: function(alg) {
					var logical = FormulaCore.expandLogical(FormulaCore.parseAlgorithm(alg), false, []);
					var moves = [];
					for (var i = 0; i < logical.length; i++) {
						var expanded = this.expandSliceMoveToken(logical[i]);
						if (expanded) {
							moves = moves.concat(expanded);
							continue;
						}
						var move = this.normalizeMove(logical[i]);
						if (!move) throw new Error("bad move");
						moves.push(move.text);
					}
					return moves;
				},

				// 初始状态记号：公式（或含首尾 AUF 的训练序列）取逆后的逻辑步序。
				// 中层记号保持原样不展开——摆状态时要区分「中层注入的转体」与「公式自带的转体」。
				getInitialStateMoves: function(state, algText) {
					var source = typeof algText === "string" && algText ? algText : (state && state.alg);
					if (!source) return [];
					var inverted = this.invertAlgText(source, state && state.moves || []);
					var logical = FormulaCore.expandLogical(FormulaCore.parseAlgorithm(inverted), false, []);
					var moves = [];
					for (var i = 0; i < logical.length; i++) {
						var move = this.normalizeMove(logical[i]);
						if (!move) throw new Error("bad move");
						moves.push(move.text);
					}
					return moves;
				},

				// 四向：U 层的四种朝向（0°/90°/180°/270°），公式前/后各随机取一个。
				aufTokens: ["", "U", "U2", "U'"],

				randomAufToken: function() {
					return this.aufTokens[Math.floor(Math.random() * this.aufTokens.length)];
				},

				randomizePracticeAuf: function() {
					this.currentAufPre = this.aufPreEnabled ? this.randomAufToken() : "";
					this.currentAufPost = this.aufPostEnabled ? this.randomAufToken() : "";
				},

				// 「前置 U + 原公式 + 后置 U」：题目、初始状态、完成判定三者共用同一条序列。
				getPracticeSequenceText: function(state) {
					var alg = state && state.alg ? state.alg : "";
					if (!alg) return "";
					var parts = [];
					if (this.currentAufPre) parts.push(this.currentAufPre);
					parts.push(alg);
					if (this.currentAufPost) parts.push(this.currentAufPost);
					return parts.join(" ");
				},

				aufChipHtml: function(token) {
					if (!token) return "";
					return '<span class="aufMove">' + this.escapeHtml(token) + '</span>';
				},

				formatMoves: function(alg) {
					return FormulaCore.formatNodes(FormulaCore.parseAlgorithm(alg));
				},

				tokenizeMoves: function(alg) {
					return FormulaCore.expandLogical(FormulaCore.parseAlgorithm(alg), false, []);
				},

				formatMoveToken: function(token) {
					try {
						return FormulaCore.formatNodes(FormulaCore.parseAlgorithm(token));
					} catch (error) {
						return "";
					}
				},

				normProcessMoves: function(tokens) {
					var reducedLogical = FormulaCore.reduceMoves(tokens || []);
					var expanded = [];
					for (var i = 0; i < reducedLogical.length; i++) {
						var sliceParts = this.expandSliceMoveToken(reducedLogical[i]);
						if (sliceParts) expanded = expanded.concat(sliceParts);
						else expanded.push(reducedLogical[i]);
					}
					return FormulaCore.reduceMoves(expanded);
				},

				// 严格判定不比整体转体：x/y/z 在两侧都剔除，只比 face/slice 步序
				stripOrientations: function(tokens) {
					return (tokens || []).filter(function(token) {
						var parsed = typeof FormulaCore.parseMoveToken === "function" ? FormulaCore.parseMoveToken(token) : null;
						if (!parsed) {
							return true; // 认不出的记号原样保留，交给归约层处理
						}
						return !/^[xyz]$/i.test(parsed.face);
					});
				},

				isFormulaProcessMatch: function(actual, target) {
					return FormulaCore.sameProcess(
						this.normProcessMoves(this.stripOrientations(actual)),
						this.normProcessMoves(this.stripOrientations(target))
					);
				},

				expandSliceMoveToken: function(token) {
					// 支持 `M` / `M'` / `M2` / `M'2` / `M2'`；旧正则漏了「撇 + 次数」组合，
					// 会让 `M'2` 这类记号整步解析失败。
					var match = /^([MES])((?:'2)|(?:2')|'|2|)$/i.exec(String(token || ""));
					if (!match) {
						return null;
					}
					var suffix = match[2] || "";
					var prime = /'/.test(suffix);
					var twice = /2/.test(suffix);
					var baseKey = match[1].toUpperCase() + (prime ? "'" : "");
					var expansions = {
						M: ["R", "L'", "x'"],
						"M'": ["R'", "L", "x"],
						E: ["U", "D'", "y'"],
						"E'": ["U'", "D", "y"],
						S: ["F'", "B", "z"],
						"S'": ["F", "B'", "z'"]
					};
					if (!expansions[baseKey]) {
						return null;
					}
					if (twice) {
						return expansions[baseKey].concat(expansions[baseKey]);
					}
					return expansions[baseKey].slice();
				},

				renderFormulaCards: function() {
					if (!this.elements.practiceGrid) {
						return;
					}
					var self = this;
					this.clearThumbnailScenes();
					this.elements.practiceGrid.innerHTML = "";
					var frag = document.createDocumentFragment();
					var pendingPreviews = [];
					this.importedFormulas.forEach(function(state, index) {
						if (self.isPracticeMode) {
							var practiceCard = document.createElement("div");
							practiceCard.className = "stateCard";
							practiceCard.setAttribute("role", "button");
							practiceCard.setAttribute("tabindex", "0");
							practiceCard.setAttribute("data-state-index", String(index));
							if (index === self.currentFormulaIndex) {
								practiceCard.classList.add("isActive");
							}
							var practicePreview = document.createElement("div");
							practicePreview.className = "statePreview";
							practiceCard.appendChild(practicePreview);
							pendingPreviews.push({ container: practicePreview, state: state });
							var practiceName = document.createElement("strong");
							practiceName.className = "stateName";
							practiceName.textContent = state.name;
							practiceCard.appendChild(practiceName);
							frag.appendChild(practiceCard);
							return;
						}
						var card = document.createElement("div");
						card.className = "stateCard";

						var info = document.createElement("div");
						var name = document.createElement("strong");
						name.textContent = state.name;
						var alg = document.createElement("small");
						alg.textContent = self.getDisplayAlg(state);
						info.appendChild(name);
						info.appendChild(alg);

						var apply = document.createElement("button");
						apply.className = "button small";
						apply.type = "button";
						apply.textContent = "应用";
						apply.setAttribute("data-state-index", String(index));

						card.appendChild(info);
						card.appendChild(apply);
						if (self.showFormulaThumbs) {
							var preview = document.createElement("div");
							preview.className = "statePreview";
							card.appendChild(preview);
							pendingPreviews.push({ container: preview, state: state });
						}
						frag.appendChild(card);
					});
					this.elements.practiceGrid.appendChild(frag);
				// Defer preview rendering until the containers are attached to the
				// live DOM so that TwistyScene.resize() can compute a non-zero size
				// from the styled container.
				// 缩略图改为按需渲染：卡片进入视口才建场景，导入几十条公式时不会一次建满 canvas。
				var thumbObserver = this.ensureThumbObserver();
				pendingPreviews.forEach(function(entry) {
					if (thumbObserver) {
						entry.container._thumbPending = entry;
						thumbObserver.observe(entry.container);
					} else {
						self.renderFormulaPreview(entry.container, entry.state);
					}
				});
			// 新渲染的缩略图仅应用了无缝贴片缩放，隐藏贴片材质需要在此同步，
			// 否则切换模式后缩略图要重开无缝模式才会刷新隐藏贴片外观。
			if (this.seamlessMode) {
				this.syncHiddenLook();
			}
			// 卡片已挂载到 DOM，按容器宽度推导列数/缩略图尺寸。
			this.layoutPracticeCards();
		},

				getDisplayAlg: function(state) {
					return state && state.alg ? state.alg : "";
				},

				syncPracticeToggle: function() {
					if (!this.elements.practiceFormulaToggle || !this.elements.practiceFormulaText) {
						return;
					}
					var state = this.importedFormulas[this.currentFormulaIndex];
					var total = this.importedFormulas.length;
					if (this.elements.practiceFormulaCount) {
						this.elements.practiceFormulaCount.textContent = "共" + total + "个";
					}
					if (this.elements.practiceFormulaName) {
						this.elements.practiceFormulaName.textContent = state && state.name ? "[" + state.name + "]" : "";
					}
					if (this.elements.showPracticeFormula) {
						this.elements.showPracticeFormula.checked = this.showPracticeFormula;
					}
				// 四向的 U 属于公式的一部分：跟随「显示公式」开关一起显隐。
				var showAlg = this.showPracticeFormula && !!state;
				this.elements.practiceFormulaToggle.classList.toggle("isFormula", showAlg);
				var html = "";
				if (showAlg) {
					if (this.currentAufPre) html += this.aufChipHtml(this.currentAufPre) + " ";
					html += this.escapeHtml(this.getDisplayAlg(state));
					if (this.currentAufPost) html += " " + this.aufChipHtml(this.currentAufPost);
				} else {
					html = "显示公式";
				}
					if (this.elements.practiceFormulaText.innerHTML !== html) {
						this.elements.practiceFormulaText.innerHTML = html;
					}
				},

			updatePracticeAoTimes: function() {
				if (!this.elements.practiceAoTimes) {
					return;
				}
				var state = this.importedFormulas[this.currentFormulaIndex];
				var key = state ? state.name : String(this.currentFormulaIndex);
				var times = this.formulaSolveTimes[key] || [];
				var self = this;
				// 训练模式下始终展示 AO 区块；数据不足时以 "--" 占位。
				var latest = times.length ? this.formatDuration(times[times.length - 1]) : "--";
				var stats = [5, 10, 50].map(function(count) {
					return self.formatDuration(self.averageOfPractice(times, count));
				});
				this.elements.practiceAoTimes.innerHTML =
					'<div class="practiceAoTime"><span>本次</span><strong>' + latest + '</strong></div>' +
					'<div class="practiceAoTime"><span>AO5</span><strong>' + stats[0] + '</strong></div>' +
					'<div class="practiceAoTime"><span>AO10</span><strong>' + stats[1] + '</strong></div>' +
					'<div class="practiceAoTime"><span>AO50</span><strong>' + stats[2] + '</strong></div>';
			},

				formatDuration: function(value) {
					if (typeof value !== "number" || !isFinite(value)) {
						return "--";
					}
					return (value / 1000).toFixed(2) + "s";
				},

				averageOfPractice: function(times, count) {
					if (!Array.isArray(times) || times.length < count) {
						return null;
					}
					var sample = times.slice(times.length - count).filter(function(value) {
						return typeof value === "number" && isFinite(value);
					});
					if (sample.length < count) {
						return null;
					}
					sample.sort(function(a, b) { return a - b; });
					var trim = Math.max(1, Math.ceil(count * 0.05));
					var middle = sample.slice(trim, sample.length - trim);
					return middle.reduce(function(sum, value) { return sum + value; }, 0) / middle.length;
				},

				renderFormulaPreview: function(container, state) {
					if (!container) return;
					// 防重入兜底：同一容器已经挂过场景时先回收，避免 observer 二次触发叠两个 canvas
					if (container._thumbScene) {
						var previous = container._thumbScene;
						var previousIdx = this.thumbnailScenes.indexOf(previous);
						if (previousIdx >= 0) this.thumbnailScenes.splice(previousIdx, 1);
						this.disposeScene(previous);
						container._thumbScene = null;
					}
					container.innerHTML = "";
					var previewScene = new twistyjs.TwistyScene();
					container.appendChild(previewScene.getDomElement());
				previewScene.initializeTwisty({
					type: "cube",
					dimension: this.cubeDimension,
					stickerWidth: 1.9,
					scale: 0.92,
					allowDragging: false,
					faceColors: [0xffffff, 0xf05a3b, 0x2dbb70, 0xffd447, 0xff941f, 0x2f69df]
				});
				// 缩略图不受 45° 旋转限制（主魔方保持默认限制）。
				if (previewScene.setViewDragClamped) {
					previewScene.setViewDragClamped(false);
				}
				this.prepareStickerScene(previewScene);
				// 缩略图一律按「公式本身」反推，不含前置/后置 AUF：
				// 缩略图是公式的身份，不该随每次点开时随机出来的 U 变化。
				// 与大魔方共用 formulaStateFacelet，两边唯一差别就是首尾 AUF。
				var facelet = this.formulaStateFacelet(this.getInitialStateMoves(state));
				this.applyFormulaFacelet(previewScene, facelet);
					this.applyHiddenMask(previewScene, this.hiddenStickerMask);
					if (this.seamlessMode) {
						this.applySeamlessMode(previewScene, true);
					}
				previewScene.resize();
				container._thumbScene = previewScene;
				previewScene._thumbContainer = container;
				this.thumbnailScenes.push(previewScene);
					if (previewScene.setViewDrag) {
						previewScene.setViewDrag(this.thumbnailYaw, this.thumbnailPitch);
					}
					var visObserver = this.ensureThumbVisibilityObserver();
					if (visObserver) {
						// 先按「可见」处理，交回 observer 校正（避免首帧不动）
						previewScene._thumbVisible = true;
						visObserver.observe(container);
					}
				},

				applyImportedFormula: function(index) {
					var state = this.importedFormulas[index];
					if (!state) {
						return;
					}
					this.hideSolvedMark();
					var savedViewYaw = this.viewYaw || 0;
					var savedViewPitch = this.viewPitch || 0;
					this.moveHistory = [];
					this.manualMoveHistory = [];
					this.moveCount = 0;
					if (this.isPracticeMode) {
						this.cancelSolvedAdvance();
						this.currentFormulaIndex = index;
						this.movesSinceState = 0;
						this.seenUnsolvedSinceState = false;
						this.practiceSolveStartTime = null;
						this.seenUnsolvedFaceletSinceState = false;
						this.seenUnsolvedVirtualSinceState = false;
						this.lastFaceletSolved = false;
						this.randomizePracticeAuf();
						this.currentPracticeSequence = this.getPracticeSequenceText(state);
						this.resetDetectCtx(state, this.currentPracticeSequence);
						this.recordFormulaVisit(index);
						this.setActiveFormulaCard(index);
					}
					this.initTwisty();
					this.setViewDrag(savedViewYaw, savedViewPitch);
					if (this.isPracticeMode) {
						this.resetVirtualState();
					}
					var initialSequence = this.isPracticeMode ? this.currentPracticeSequence : "";
					var initialMoves = this.getInitialStateMoves(state, initialSequence);
					this.currentInitialMoves = this.isPracticeMode ? initialMoves.slice() : [];
					// 与缩略图同一套摆状态口径（formulaStateFacelet），训练模式只是输入含首尾 AUF。
					var facelet = this.formulaStateFacelet(initialMoves);
					this.applyFormulaFacelet(this.twistyScene, facelet);
					if (this.isPracticeMode) {
						this.applyInitialVirtualState(initialMoves);
						this.seenUnsolvedVirtualSinceState = !this.isVirtualStateSolved();
						this.seenUnsolvedSinceState = this.seenUnsolvedVirtualSinceState;
					}
					this.renderMoves();
					this.elements.moveCount.textContent = "0";
					this.elements.lastTs.textContent = this.formatTime(Date.now());

					this.syncPracticeToggle();
					this.updatePracticeAoTimes();
					this.refreshActivePracticeThumb();
					this.log("state", "applied " + state.name);
				},

				// 当前卡片的缩略图按最新四向序列重渲染（每次应用公式都会重新随机，参照必须同步）。
				refreshActivePracticeThumb: function() {
					if (!this.isPracticeMode || this.currentFormulaIndex < 0 || !this.elements.practiceGrid) {
						return;
					}
					var state = this.importedFormulas[this.currentFormulaIndex];
					if (!state) return;
					var btn = this.elements.practiceGrid.querySelector('[data-state-index="' + this.currentFormulaIndex + '"]');
					var card = btn && btn.closest ? btn.closest(".stateCard") : null;
					var preview = card && card.querySelector(".statePreview");
					if (!preview) return;
					// 懒渲染竞态：主动渲染前取消 observer 对这张卡的挂起任务，
					// 否则回调晚一帧还会再建一次场景，叠出两个 canvas。
					if (preview._thumbPending) {
						preview._thumbPending = null;
						if (this._thumbObserver) {
							try { this._thumbObserver.unobserve(preview); } catch (error) {}
						}
					}
					// 优先复用这张卡已有的场景：清回复原再按当前题目重放，省一次全套重建
					if (this.resetThumbScene(preview._thumbScene, state)) {
						if (this.seamlessMode) {
							this.syncHiddenLook();
						}
						return;
					}
					var old = preview._thumbScene;
					if (old) {
						var sceneIdx = this.thumbnailScenes.indexOf(old);
						if (sceneIdx >= 0) this.thumbnailScenes.splice(sceneIdx, 1);
						this.disposeScene(old);
						preview._thumbScene = null;
					}
					preview.innerHTML = "";
					this.renderFormulaPreview(preview, state);
					if (this.seamlessMode) {
						this.syncHiddenLook();
					}
				},

				// 复用缩略图场景：直接按当前题目重摆面位（setFacelet 全量覆盖，无需先清回复原）
				resetThumbScene: function(scene, state) {
					if (!scene || !state) return false;
					// 与 renderFormulaPreview 同一口径：只看公式本身，不含 AUF
					var facelet = this.formulaStateFacelet(this.getInitialStateMoves(state));
					if (!this.applyFormulaFacelet(scene, facelet)) return false;
					this.applyHiddenMask(scene, this.hiddenStickerMask);
					if (this.seamlessMode) {
						this.applySeamlessMode(scene, true);
					}
					return true;
				},

				setActiveFormulaCard: function(index) {
					if (!this.elements.practiceGrid) {
						return;
					}
					var cards = this.elements.practiceGrid.querySelectorAll("[data-state-index]");
					for (var i = 0; i < cards.length; i++) {
						cards[i].classList.toggle("isActive", Number(cards[i].getAttribute("data-state-index")) === index);
					}
				},

				recordFormulaVisit: function(index) {
					var recent = [];
					for (var i = 0; i < this.recentFormulaIndices.length; i++) {
						if (this.recentFormulaIndices[i] !== index) {
							recent.push(this.recentFormulaIndices[i]);
						}
					}
					recent.unshift(index);
					recent.length = Math.min(recent.length, Math.max(1, Math.min(4, this.importedFormulas.length)));
					this.recentFormulaIndices = recent;
					this.randomBag = this.randomBag.filter(function(item) {
						return item !== index;
					});
				},

				showSolvedMark: function() {
					if (this.elements.practiceSolvedCheck) {
						this.elements.practiceSolvedCheck.classList.add("isVisible");
					}
				},

				hideSolvedMark: function() {
					// 打勾反馈作为非阻塞视觉提示：在反馈窗口内保留显示，
					// 由独立的隐藏定时器收尾，不被状态切换/还原检测提前清掉。
					if (this.solvedCheckFeedbackActive) {
						return;
					}
					if (this.elements.practiceSolvedCheck) {
						this.elements.practiceSolvedCheck.classList.remove("isVisible");
					}
				},

				cancelSolvedAdvance: function() {
					if (this.solveSwitchTimer) {
						clearTimeout(this.solveSwitchTimer);
						this.solveSwitchTimer = null;
					}
					this.solvedAdvancePending = false;
					this.hideSolvedMark();
				},

				scheduleSolvedAdvance: function() {
					if (this.solvedAdvancePending || this.importedFormulas.length === 0 || !this.isPracticeMode) {
						return;
					}
					this.solvedAdvancePending = true;
					if (this.practiceSolveStartTime !== null) {
						var solveTime = performance.now() - this.practiceSolveStartTime;
						var state = this.importedFormulas[this.currentFormulaIndex];
						var key = state ? state.name : String(this.currentFormulaIndex);
						if (!this.formulaSolveTimes[key]) {
							this.formulaSolveTimes[key] = [];
						}
						this.formulaSolveTimes[key].push(solveTime);
						if (this.formulaSolveTimes[key].length > 200) {
							this.formulaSolveTimes[key] = this.formulaSolveTimes[key].slice(-200);
						}
						this.updatePracticeAoTimes();
						this.savePracticeStats();
					}

					this.showSolvedMark();
					var self = this;
					// 打勾先亮一小会儿再切题：反馈看得见，但仍然是「非阻塞」的
					// （solvedAdvancePending / cancelSolvedAdvance 语义不变，中途取消照旧生效）。
					this.solvedCheckFeedbackActive = true;
					this.solveSwitchTimer = setTimeout(function() {
						self.solveSwitchTimer = null;
						self.solvedAdvancePending = false;
						if (self.practiceMode === "loop") {
							self.applyImportedFormula(self.currentFormulaIndex);
						} else {
							self.nextPracticeFormula();
						}
					}, 350);
			// 反馈窗口结束后再隐藏打勾图标（独立于状态切换，不阻塞切换）。
				if (this.solvedCheckHideTimer) {
					clearTimeout(this.solvedCheckHideTimer);
				}
				this.solvedCheckHideTimer = setTimeout(function() {
					self.solvedCheckFeedbackActive = false;
					self.hideSolvedMark();
				}, 700);
				},

				nextPracticeFormula: function() {
					if (!this.importedFormulas.length) {
						return;
					}
					var nextIndex = this.practiceMode === "random" ? this.pickRandFormula() : this.pickSeqFormula();
					this.applyImportedFormula(nextIndex);
				},

				pickSeqFormula: function() {
					if (!this.importedFormulas.length) {
						return -1;
					}
					if (this.currentFormulaIndex < 0) {
						return 0;
					}
					return (this.currentFormulaIndex + 1) % this.importedFormulas.length;
				},

				pickRandFormula: function() {
					var count = this.importedFormulas.length;
					if (count <= 1) {
						return 0;
					}
					if (!this.randomBag.length) {
						this.refillRandomBag();
					}
					if (!this.randomBag.length) {
						return this.pickSeqFormula();
					}
					return this.randomBag.shift();
				},

				refillRandomBag: function() {
					var count = this.importedFormulas.length;
					var recentLimit = Math.min(3, Math.max(1, count - 1));
					var recent = this.recentFormulaIndices.slice(0, recentLimit);
					var preferred = [];
					var delayed = [];
					for (var i = 0; i < count; i++) {
						if (recent.indexOf(i) === -1) {
							preferred.push(i);
						} else {
							delayed.push(i);
						}
					}
					this.shuffle(preferred);
					this.shuffle(delayed);
					this.randomBag = preferred.concat(delayed);
				},

				shuffle: function(items) {
					for (var i = items.length - 1; i > 0; i--) {
						var j = Math.floor(Math.random() * (i + 1));
						var tmp = items[i];
						items[i] = items[j];
						items[j] = tmp;
					}
					return items;
				},

				updateSolveDetection: function(facelet, hadCubeMove) {
					this.updatePracticeSolve(facelet, hadCubeMove);
					this.emit("solveCheck", facelet, hadCubeMove);
				},

				updatePracticeSolve: function(facelet, hadCubeMove) {
					if (!this.isPracticeMode || !this.importedFormulas.length || this.currentFormulaIndex < 0) {
						return;
					}
					if (!this.performedProcessMoves.length) return;
					var completed = false;
					if (this.solveDetectionMode === 1) {
						// 严格口径：两侧都先剔除 x/y/z（整体转体不参与比对），只比 face/slice 步序
						var targetStripped = this.stripOrientations(this.processTargetMoves);
						var actualStripped = this.stripOrientations(this.performedProcessMoves);
						var targetReduced = this.normProcessMoves(targetStripped);
						completed = this.isFormulaProcessMatch(this.performedProcessMoves, this.processTargetMoves);
						if (completed && targetReduced.length === 0) {
							// 目标归约后为空（如 R R' 一类自抵消公式）：要求实际步序逐条同文本
							completed = actualStripped.join(" ") === targetStripped.join(" ");
						}
					} else if (this.virtualCubie) {
						// 状态口径（2）：优先用虚拟态影子判定，蓝牙断开时也照常判
						completed = this.virtualMatches(this.activeRestorationTarget);
					} else {
						completed = this.faceletMatches(facelet, this.activeRestorationTarget);
					}
					if (completed) {
						this.lastFaceletSolved = true;
						this.scheduleSolvedAdvance();
					} else {
						this.cancelSolvedAdvance();
					}
				},

				isFaceletSolved: function(facelet) {
					facelet = String(facelet || "").toUpperCase().replace(/[^URFDLB]/g, "");
					var solved = window.mathlib && mathlib.SOLVED_FACELET || kernel.getProp("giiSolved", "UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB");
					solved = String(solved || "").toUpperCase().replace(/[^URFDLB]/g, "");
					if (facelet === solved) {
						return true;
					}
					if (facelet.length !== 54) {
						return false;
					}
					var ignored = this.getHiddenStickers();
					if (Object.keys(ignored).length) {
						var visibleFaceColors = [];
						for (var maskedOffset = 0; maskedOffset < 54; maskedOffset += 9) {
							var visibleColor = "";
							for (var maskedIndex = 0; maskedIndex < 9; maskedIndex++) {
								var position = maskedOffset + maskedIndex;
								if (ignored[position]) {
									continue;
								}
								if (!visibleColor) {
									visibleColor = facelet.charAt(position);
								} else if (facelet.charAt(position) !== visibleColor) {
									return false;
								}
							}
							if (visibleColor) {
								visibleFaceColors.push(visibleColor);
							}
						}
						return new Set(visibleFaceColors).size === visibleFaceColors.length;
					}
					var centers = [];
					for (var offset = 0; offset < 54; offset += 9) {
						var color = facelet.charAt(offset);
						if (!color) {
							return false;
						}
						for (var i = 1; i < 9; i++) {
							if (facelet.charAt(offset + i) !== color) {
								return false;
							}
						}
						centers.push(facelet.charAt(offset + 4));
					}
					return new Set(centers).size === 6;
				},

				resetVirtualState: function() {
					this.virtualCubie = window.mathlib && mathlib.CubieCube ? new mathlib.CubieCube() : null;
				},

				getHiddenStickers: function() {
					var ignored = {};
					var hasHidden = false;
					for (var key in this.hiddenStickerMask) {
						if (this.hiddenStickerMask[key]) {
							hasHidden = true;
							break;
						}
					}
					if (!hasHidden) {
						return ignored;
					}
					var permutation = this.virtualCubie && this.virtualCubie.toPerm ? this.virtualCubie.toPerm() : null;
					for (var position = 0; position < 54; position++) {
						var stickerIdentity = permutation ? permutation[position] : position;
						if (this.hiddenStickerMask[stickerIdentity]) {
							ignored[position] = true;
						}
					}
					return ignored;
				},

				applyVirtualMove: function(move) {
					if (!this.virtualCubie || !move || move.type !== "face" || !this.virtualCubie.selfMoveStr) {
						return;
					}
					var face = move.wide ? (move.face + "w") : move.face;
					var pow = move.pow;
					// 将 3/-3/-2 归一化为 mathlib 可识别的 Uw'/Uw/Uw2
					if (pow === 3) {
						this.virtualCubie.selfMoveStr(face + "'");
					} else if (pow === -3) {
						this.virtualCubie.selfMoveStr(face);
					} else if (pow === -2) {
						this.virtualCubie.selfMoveStr(face + "2");
					} else {
						this.virtualCubie.selfMoveStr(this.formatMoveText(face, pow));
					}
				},

				isVirtualStateSolved: function() {
					if (!this.virtualCubie || !this.virtualCubie.isEqual) {
						return false;
					}
					if (!Object.keys(this.hiddenStickerMask).length || !this.virtualCubie.toPerm) {
						return this.virtualCubie.isEqual();
					}
					var permutation = this.virtualCubie.toPerm();
					for (var position = 0; position < permutation.length; position++) {
						var stickerIdentity = permutation[position];
						if (!this.hiddenStickerMask[stickerIdentity] && stickerIdentity !== position) {
							return false;
						}
					}
					return true;
				},

				resetDetectCtx: function(state, algText) {
					this.performedProcessMoves = [];
					this.processTargetMoves = [];
					this.activeRestorationTarget = state && state.customSolvedState || null;
					var source = typeof algText === "string" && algText ? algText : (state && state.alg);
					if (source) {
						try { this.processTargetMoves = FormulaCore.processTarget(source); } catch (error) {}
					}
				},

				/* 重置判定上下文（不重建场景）：虚拟态、已做步序、起表时间、未复原观察位、打勾反馈。
				 * 目标步序 processTargetMoves 不在这里清空 —— 调用方按当前题目重置（resetDetectCtx）。 */
				resetDetectionContext: function() {
					this.cancelSolvedAdvance();
					this.virtualCubie = null;
					this.performedProcessMoves = [];
					this.practiceSolveStartTime = null;
					this.movesSinceState = 0;
					this.seenUnsolvedSinceState = false;
					this.seenUnsolvedFaceletSinceState = false;
					this.seenUnsolvedVirtualSinceState = false;
					this.lastFaceletSolved = false;
					this.sliceCoreQueue = null;
					this.clearPendingCubeMove(false);
					this.ensureWideMerge().reset();
				},

				// 训练模式「回到本题起点」：按当前题目的初始状态重摆场景（四向序列不变），并清判定/计时
				rebuildPracticeStart: function() {
					if (!this.isPracticeMode) return false;
					var state = this.importedFormulas[this.currentFormulaIndex];
					if (!state) return false;
					var savedViewYaw = this.viewYaw || 0;
					var savedViewPitch = this.viewPitch || 0;
					var sequence = this.currentPracticeSequence || this.getPracticeSequenceText(state);
					this.moveHistory = [];
					this.manualMoveHistory = [];
					this.moveCount = 0;
					this.resetDetectionContext();
					this.initTwisty();
					this.setViewDrag(savedViewYaw, savedViewPitch);
					this.resetVirtualState();
					this.resetDetectCtx(state, sequence);
					var initialMoves = (this.currentInitialMoves && this.currentInitialMoves.length)
						? this.currentInitialMoves.slice()
						: this.getInitialStateMoves(state, sequence);
					this.currentInitialMoves = initialMoves.slice();
					// 与 applyImportedFormula 同一口径：同一套摆状态逻辑，含本题四向序列
					var facelet = this.formulaStateFacelet(initialMoves);
					this.applyFormulaFacelet(this.twistyScene, facelet);
					this.applyInitialVirtualState(initialMoves);
					this.seenUnsolvedVirtualSinceState = !this.isVirtualStateSolved();
					this.seenUnsolvedSinceState = this.seenUnsolvedVirtualSinceState;
					this.seenUnsolvedFaceletSinceState = false;
					this.renderMoves();
					if (this.elements.moveCount) this.elements.moveCount.textContent = "0";
					if (this.elements.lastTs) this.elements.lastTs.textContent = this.formatTime(Date.now());
					this.syncPracticeToggle();
					this.updatePracticeAoTimes();
					this.refreshActivePracticeThumb();
					return true;
				},

				/* 训练场景快照：离开训练模式（去记忆/制作/公式库）前留一份完整状态，
				 * 回来时按快照原样重建场景与判定上下文 —— 主魔方、训练卡片、进度与计时都不丢。 */
				capturePracticeSceneSnapshot: function() {
					if (!this.isPracticeMode || this.currentFormulaIndex < 0 || !this.importedFormulas.length) {
						this.practiceSceneSnapshot = null;
						return null;
					}
					var virtualFacelet = "";
					try {
						if (this.virtualCubie && typeof this.virtualCubie.toFaceCube === "function") {
							virtualFacelet = String(this.virtualCubie.toFaceCube() || "");
						}
					} catch (error) {
						virtualFacelet = "";
					}
					var snapshot = {
						facelet: this.getDisplayFacelet(),
						virtualFacelet: virtualFacelet,
						moveHistory: (this.moveHistory || []).slice(),
						manualMoveHistory: (this.manualMoveHistory || []).slice(),
						performed: (this.performedProcessMoves || []).slice(),
						practiceSolveStartTime: this.practiceSolveStartTime,
						moveCount: this.moveCount,
						currentFormulaIndex: this.currentFormulaIndex,
						currentPracticeSequence: this.currentPracticeSequence || "",
						currentInitialMoves: (this.currentInitialMoves || []).slice(),
						currentAufPre: this.currentAufPre || "",
						currentAufPost: this.currentAufPost || "",
						orientationMatrix: this.orientationMatrix
							? this.orientationMatrix.map(function(row) { return row.slice(); })
							: null,
						orientationMoves: (this.orientationMoves || []).slice(),
						viewYaw: this.viewYaw || 0,
						viewPitch: this.viewPitch || 0
					};
					this.practiceSceneSnapshot = snapshot;
					return snapshot;
				},

				restorePracticeSceneSnapshot: function() {
					var snapshot = this.practiceSceneSnapshot;
					if (!snapshot || !snapshot.facelet || snapshot.facelet.length !== 54) return false;
					var index = Number(snapshot.currentFormulaIndex);
					if (!this.importedFormulas.length || !(index >= 0) || index >= this.importedFormulas.length) return false;
					var state = this.importedFormulas[index];
					this.cancelSolvedAdvance();
					this.moveHistory = [];
					this.manualMoveHistory = [];
					this.moveCount = 0;
					this.initTwisty();
					var twisty = this.twistyScene && this.twistyScene.getTwisty ? this.twistyScene.getTwisty() : null;
					var applied = false;
					if (twisty && typeof twisty.setFacelet === "function") {
						try {
							applied = !!twisty.setFacelet(twisty, snapshot.facelet);
						} catch (error) {
							applied = false;
						}
					}
					if (applied) {
						if (this.twistyScene.render) this.twistyScene.render();
					} else {
						// 快照无法还原（场景不支持 / 状态非法）：退回「按公式重摆本题」，并如实说明
						this.applyImportedFormula(index);
						this.showToast("训练场景未能还原，已按本题重新摆好");
						return false;
					}
					// 朝向账目：快照里的整体朝向矩阵与转体记录原样放回（贴纸状态已含朝向，不再重复施加）
					this.orientationMatrix = snapshot.orientationMatrix
						? snapshot.orientationMatrix.map(function(row) { return row.slice(); })
						: this.identityMatrix();
					this.orientationMoves = (snapshot.orientationMoves || []).slice();
					this.setViewDrag(snapshot.viewYaw || 0, snapshot.viewPitch || 0);
					// 判定源：虚拟态按快照里的影子面位恢复（失败则退回复原态，仍然可判）
					this.virtualCubie = null;
					if (snapshot.virtualFacelet && snapshot.virtualFacelet.length === 54 && window.mathlib && mathlib.CubieCube) {
						try {
							var virtualCube = new mathlib.CubieCube();
							if (virtualCube.fromFacelet(snapshot.virtualFacelet) !== -1) {
								this.virtualCubie = virtualCube;
							}
						} catch (error) {
							this.virtualCubie = null;
						}
					}
					if (!this.virtualCubie) this.resetVirtualState();
					this.currentFormulaIndex = index;
					this.currentPracticeSequence = snapshot.currentPracticeSequence || "";
					this.currentInitialMoves = (snapshot.currentInitialMoves || []).slice();
					this.currentAufPre = snapshot.currentAufPre || "";
					this.currentAufPost = snapshot.currentAufPost || "";
					this.resetDetectCtx(state, this.currentPracticeSequence);
					this.performedProcessMoves = (snapshot.performed || []).slice();
					this.practiceSolveStartTime = snapshot.practiceSolveStartTime;
					this.movesSinceState = 0;
					this.moveHistory = (snapshot.moveHistory || []).slice();
					this.manualMoveHistory = (snapshot.manualMoveHistory || []).slice();
					this.moveCount = Number(snapshot.moveCount) || 0;
					this.seenUnsolvedVirtualSinceState = !this.isVirtualStateSolved();
					this.seenUnsolvedSinceState = this.seenUnsolvedVirtualSinceState;
					this.seenUnsolvedFaceletSinceState = false;
					this.lastFaceletSolved = false;
					this.renderMoves();
					if (this.elements.moveCount) this.elements.moveCount.textContent = String(this.moveCount);
					this.setActiveFormulaCard(index);
					this.syncPracticeToggle();
					this.updatePracticeAoTimes();
					this.refreshActivePracticeThumb();
					return true;
				},

				// 没有可用快照（例如刚进页面就切走）时，避免训练模式停留在别的模式的魔方状态上
				resetPracticeSceneAfterForeignMode: function() {
					if (!this.isPracticeMode || this.currentMode !== "practice") return;
					if (!this.importedFormulas.length) {
						this.initTwisty();
						this.renderMoves();
						return;
					}
					this.applyImportedFormula(this.currentFormulaIndex >= 0 ? this.currentFormulaIndex : 0);
				},

				/* 判定口径二选一：
				 *   1 严格 —— 逐转动比对目标公式序列（要求做法完全一致；x/y/z 整体转体不参与比对）
				 *   2 状态 —— 逐格比对具体目标态（默认口径）
				 * 旧的结构口径（mode 3）已整体移除：只需「严格」一个开关即可覆盖两种练法。 */
				normalizeSolveDetectionMode: function(mode) {
					var n = Number(mode);
					// 旧数据里的 3（结构）一并落到 2（状态）；1/2 原样保留，非法值归 2
					return n === 1 ? 1 : 2;
				},

				setSolveDetectionMode: function(mode) {
					this.solveDetectionMode = this.normalizeSolveDetectionMode(mode);
					// 训练与记忆各存各的：在哪个模式就写回哪个模式自己的设置，运行态不互相覆盖
					if (this.currentMode === "memory") {
						this.flushMemoryDetectionPrefs();
					} else {
						this.flushPracticeDetectionPrefs();
					}
					this.updateSolveDetection(this.currentFacelet, false);
					this.renderDetectOpts();
					this.emit("detectMode", this.solveDetectionMode);
				},

				// 训练口径 → practiceStats.solveDetectionMode（没变化就不落库，避免多余同步）
				flushPracticeDetectionPrefs: function() {
					if (!this.practiceStats) return;
					var mode = this.normalizeSolveDetectionMode(this.solveDetectionMode);
					if (this.normalizeSolveDetectionMode(this.practiceStats.solveDetectionMode) === mode) return;
					this.practiceStats.solveDetectionMode = mode;
					this.savePracticeStats();
				},

				// 记忆口径 → 当前记忆库的 settings.solveDetectionMode（绝不碰练习统计）
				flushMemoryDetectionPrefs: function() {
					if (typeof this.getActiveGroupSettings !== "function" || typeof this.setActiveGroupSettings !== "function") return;
					var mode = this.normalizeSolveDetectionMode(this.solveDetectionMode);
					var settings = this.getActiveGroupSettings() || {};
					if (this.normalizeSolveDetectionMode(settings.solveDetectionMode) === mode) return;
					this.setActiveGroupSettings({ solveDetectionMode: mode });
				},

				ensureDetectOpts: function(root) {
					if (!root || root.querySelector("[data-solve-detection-controls]")) return;
					var host = root.querySelector(".viewSec");
					if (!host) return;
					var controls = document.createElement("div");
					controls.className = "controls strictDetectionControls";
					controls.setAttribute("data-solve-detection-controls", "1");
					controls.setAttribute("aria-label", "判定口径");
					// 只有一个开关：勾选＝严格（逐转动），不勾＝状态（逐格）
					controls.innerHTML = '<span class="detectTitle">判定</span>' +
						'<label class="smartCheck strictDetectionToggle" title="勾选＝逐转动比对目标公式，做法必须与公式一致；不勾＝逐格比对最终状态（默认）"><input type="checkbox" data-strict-detection><span class="checkVisual"></span><span>严格判定</span></label>';
					var self = this;
					controls.addEventListener("change", function(event) {
						var input = event.target.closest("[data-strict-detection]");
						if (!input) return;
						self.setSolveDetectionMode(input.checked ? 1 : 2);
					});
					host.appendChild(controls);
					this.renderDetectOpts();
				},

				renderDetectOpts: function() {
					var inputs = document.querySelectorAll("[data-strict-detection]");
					for (var i = 0; i < inputs.length; i++) {
						inputs[i].checked = this.solveDetectionMode === 1;
					}
				},

				// 四向开关：公式前 / 公式后各一个复选框，切换后立即重发当前题目。
				ensureAufOpts: function(root) {
					if (!root || root.querySelector("[data-auf-controls]")) return;
					var host = root.querySelector(".viewSec");
					if (!host) return;
					var controls = document.createElement("div");
					controls.className = "controls aufControls";
					controls.setAttribute("data-auf-controls", "1");
					controls.setAttribute("aria-label", "四向");
					controls.innerHTML = '<span class="aufTitle">四向</span>' + '<label class="smartCheck aufToggle" title="在公式前加一段随机 U 层旋转"><input type="checkbox" data-auf-pre><span class="checkVisual"></span><span>公式前</span></label>' + '<label class="smartCheck aufToggle" title="在公式后加一段随机 U 层旋转"><input type="checkbox" data-auf-post><span class="checkVisual"></span><span>公式后</span></label>';
					var self = this;
					controls.addEventListener("change", function(event) {
						var input = event.target.closest("[data-auf-pre], [data-auf-post]");
						if (!input) return;
						if (input.hasAttribute("data-auf-pre")) self.aufPreEnabled = input.checked;
						else self.aufPostEnabled = input.checked;
						self.savePracticeStats();
						self.renderAufOpts();
						if (self.isPracticeMode && self.importedFormulas.length && self.currentFormulaIndex >= 0) {
							self.applyImportedFormula(self.currentFormulaIndex);
						}
					});
					host.appendChild(controls);
					this.renderAufOpts();
				},

				renderAufOpts: function() {
					var inputs = document.querySelectorAll("[data-auf-pre], [data-auf-post]");
					for (var i = 0; i < inputs.length; i++) {
						var input = inputs[i];
						input.checked = input.hasAttribute("data-auf-pre") ? !!this.aufPreEnabled : !!this.aufPostEnabled;
					}
				},

				// 记忆库读取后按当前公式 + 四向序列整条重建训练状态
				// （本方法在 10.0.1597-beta.74 后被误删，调用残留至今，缺失会让同步流程中断）。
				resetPracticeFormula: function() {
					if (this.isPracticeMode && this.importedFormulas.length && this.currentFormulaIndex >= 0) {
						this.applyImportedFormula(this.currentFormulaIndex);
					}
				},

				isFourTurnReset: function(moves) {
					if (!moves || moves.length < 4) return false;
					var last = moves.slice(-4);
					var first = String(last[0] == null ? "" : last[0]);
					if (!/^([URFDLB])('?)$/.test(first)) return false;
					return last.every(function(token) { return String(token == null ? "" : token) === first; });
				},

				recordSolveMove: function(move, source, options) {
					options = options || {};
					if (!move || options.silent || options.noCount) return;
					var token = "";
					if (move.type === "slice" || move.type === "orientation") {
						token = move.text;
					} else if (move.type === "face") {
						token = this.moveToStandardText(move);
					}
					if (!token) return;
					// 起表：任何真正落账的转动（手动按键 / 虚拟 / 蓝牙）都是这道题的开始。
					// silent / noCount 的中间步骤已被上面过滤，不会误起表；这里统一起一次。
					if (this.isPracticeMode && this.practiceSolveStartTime === null) {
						this.practiceSolveStartTime = performance.now();
					}
					// 保存原始 token（不在这里递归压缩）。
					// 旧实现每步都走 compressDisplayTokens，会把 U' U' 压成 U'2，而旧的
					// reduceMoves 正则不认 '2 后缀 ⇒ 记号和目标同时被丢弃，严格判定永远不成立。
					this.performedProcessMoves.push(token);
					if (this.performedProcessMoves.length > 4096) {
						this.performedProcessMoves = this.performedProcessMoves.slice(-4096);
					}
					if (this.isPracticeMode && this.isFourTurnReset(this.performedProcessMoves)) {
						this.applyImportedFormula(this.currentFormulaIndex);
						return;
					}
					this.emit("solveMove", token, move, source, options);
					if (this.isPracticeMode) this.updateSolveDetection(this.currentFacelet, !!options.fromCube);
				},

				buildTargetCubie: function(facelet) {
					if (!window.mathlib || !mathlib.CubieCube) return null;
					var target = new mathlib.CubieCube();
					var normalized = String(facelet || mathlib.SOLVED_FACELET || "").toUpperCase().replace(/[^URFDLB]/g, "");
					if (normalized.length !== 54 || target.fromFacelet(normalized) === -1) return new mathlib.CubieCube();
					return target;
				},

				virtualMatches: function(facelet) {
					if (!this.virtualCubie) return false;
					var target = this.buildTargetCubie(facelet);
					if (!target) return false;
					var mask = this.hiddenStickerMask || {};
					if (!Object.keys(mask).length || !this.virtualCubie.toPerm || !this.virtualCubie.toFaceCube || !target.toFaceCube) return this.virtualCubie.isEqual(target);
					// 隐藏色片按「当前身份」跟踪（面板里的灰贴纸也是跟着块走的）；
					// 判定只比颜色：同色贴纸互换在屏幕上根本看不出差别，比身份会误判成未复原。
					var currentPerm = this.virtualCubie.toPerm();
					var current = this.virtualCubie.toFaceCube();
					var goal = target.toFaceCube();
					for (var position = 0; position < 54; position++) {
						if (mask[currentPerm[position]]) continue;
						if (current.charAt(position) !== goal.charAt(position)) return false;
					}
					return true;
				},

				faceletMatches: function(facelet, targetFacelet) {
					var current = String(facelet || "").toUpperCase().replace(/[^URFDLB]/g, "");
					var target = String(targetFacelet || window.mathlib && mathlib.SOLVED_FACELET || "").toUpperCase().replace(/[^URFDLB]/g, "");
					if (current.length !== 54 || target.length !== 54) return false;
					var mask = this.hiddenStickerMask || {};
					if (!Object.keys(mask).length) return current === target;
					// 没有虚拟块可查身份时，退回按目标口径：目标里被隐藏的位置跳过，其余只比颜色。
					var targetCubie = this.buildTargetCubie(target);
					var targetPerm = targetCubie && targetCubie.toPerm ? targetCubie.toPerm() : null;
					for (var i = 0; i < 54; i++) {
						if (targetPerm ? mask[targetPerm[i]] : mask[i]) continue;
						if (current.charAt(i) !== target.charAt(i)) return false;
					}
					return true;
				},

				// 公式摆状态（缩略图 / 大魔方 / 记忆模式共用，唯一差别是输入含不含首尾 AUF）。
				// 公式字母是「白顶红前」的用户口径，先整体换算到场景帧再交给 mathlib：
				// F = 面前的红面（场景 R）、R = 右边的蓝面（场景 B）……
				// 宽体/中层/转体必须按物理含义成组换算，只换面字母会把 r 的内部转体账目弄错，
				// 摆出来的状态在部分公式（如含 r、M 的 OLL）就会乱掉。
				formulaStateFacelet: function(tokens) {
					if (!window.mathlib || !mathlib.CubieCube) {
						return null;
					}
					return this.buildFormulaStateCube(tokens).toFaceCube();
				},

				// 逻辑步序 → mathlib 立方体；字母按用户帧换算，宽体/中层/转体保留物理语义。
				buildFormulaStateCube: function(tokens) {
					var cube = new mathlib.CubieCube();
					for (var i = 0; i < tokens.length; i++) {
						var tok = this.formulaSceneToken(tokens[i]);
						if (tok) {
							cube.selfMoveStr(tok);
						}
					}
					return cube;
				},

				// 逻辑步 → 场景帧 mathlib 记号。
				formulaSceneToken: function(token) {
					var move = this.normalizeMove(token);
					if (!move) {
						return "";
					}
					if (move.type === "orientation") {
						// x 绕 R、y 绕 U、z 绕 F；场景里 R→B，所以 x 变成绕 B 的转体。
						var axis = this.mapUiFace(move.axis);
						var letter = axis === "B" ? "z" : axis === "U" ? "y" : "x";
						var pow = axis === "B" ? -move.pow : move.pow;
						return letter + this.mathlibPowSuffix(pow);
					}
					if (move.type === "slice") {
						// 场景里 F/B 换成了 R/L：M↔S（方向相反），E 不变。
						var slice = move.slice === "M" ? "S" : move.slice === "S" ? "M" : "E";
						var slicePow = move.slice === "S" ? -move.pow : move.pow;
						return slice + this.mathlibPowSuffix(slicePow * (move.times || 1));
					}
					var face = this.mapUiFace(move.face);
					return (move.wide ? face + "w" : face) + this.mathlibPowSuffix(move.pow);
				},

				mathlibPowSuffix: function(pow) {
					var p = ((pow % 4) + 4) % 4;
					return p === 2 ? "2" : p === 3 ? "'" : "";
				},

				// 把面位串摆上场景：setFacelet 直接置贴纸（中心块不动），与「相对中心」口径一致。
				applyFormulaFacelet: function(scene, facelet) {
					if (!scene || !facelet) {
						return false;
					}
					var twisty = typeof scene.getTwisty === "function" ? scene.getTwisty() : null;
					if (!twisty || typeof twisty.setFacelet !== "function") {
						return false;
					}
					try {
						if (!twisty.setFacelet(twisty, facelet)) {
							return false;
						}
					} catch (error) {
						return false;
					}
					if (typeof scene.render === "function") {
						scene.render();
					}
					return true;
				},

				// 初始虚拟态：与 formulaStateFacelet 同一份换算喂 mathlib（宽体/中层/转体全含），
				// 与场景面位逐格一致；照公式做一遍（硬件物理累计）正好回到复原。
				applyInitialVirtualState: function(tokens) {
					if (!this.virtualCubie || !this.virtualCubie.selfMoveStr) {
						return;
					}
					for (var i = 0; i < tokens.length; i++) {
						var tok = this.formulaSceneToken(tokens[i]);
						if (tok) {
							this.virtualCubie.selfMoveStr(tok);
						}
					}
					// 之后的硬件步都是场景字母，算符读数必须落在世界帧上。
					this.virtualCubie.ori = 0;
				},

				bindViewDrag: function() {
					var self = this;
					var drag = {
						active: false,
						x: 0,
						y: 0,
						yaw: 0,
						pitch: 0
					};
					// 陀螺仪开启时的校准拖动：只水平、无角度限制，调的是偏航校准角
					var cal = {
						active: false,
						x: 0,
						offset: 0
					};
					this.elements.cubeStage.addEventListener("pointerdown", function(event) {
						if (event.button !== 0) {
							return;
						}
						if (self.gyroFollow) {
							cal.active = true;
							cal.x = event.clientX;
							cal.offset = self.gyroYawOffset;
						} else {
							drag.active = true;
							drag.x = event.clientX;
							drag.y = event.clientY;
							drag.yaw = self.viewYaw;
							drag.pitch = self.viewPitch;
						}
						self.elements.cubeStage.classList.add("isDragging");
						self.elements.cubeStage.setPointerCapture(event.pointerId);
						event.preventDefault();
					});
					this.elements.cubeStage.addEventListener("pointermove", function(event) {
						if (cal.active) {
							var calRect = self.elements.cubeStage.getBoundingClientRect();
							var calSpan = Math.max(140, Math.min(calRect.width, calRect.height) * 0.45);
							self.gyroYawOffset = cal.offset + (event.clientX - cal.x) * ((Math.PI / 4) / calSpan);
							self.startGyroAnimation();
							event.preventDefault();
							return;
						}
						if (!drag.active) {
							return;
						}
						var rect = self.elements.cubeStage.getBoundingClientRect();
						var limit = Math.PI / 4;
						var dragSpan = Math.max(140, Math.min(rect.width, rect.height) * 0.45);
						var scale = limit / dragSpan;
						self.setViewDrag(drag.yaw - (event.clientX - drag.x) * scale, drag.pitch + (event.clientY - drag.y) * scale);
						event.preventDefault();
					});
					["pointerup", "pointercancel", "pointerleave"].forEach(function(type) {
						self.elements.cubeStage.addEventListener(type, function(event) {
							if (!drag.active && !cal.active) {
								return;
							}
							drag.active = false;
							cal.active = false;
							self.elements.cubeStage.classList.remove("isDragging");
							try {
								self.elements.cubeStage.releasePointerCapture(event.pointerId);
							} catch (error) {
							}
						});
					});
				},

				nudgeCamera: function(keyCode, repeat) {
					if (!this.twistyScene || !this.twistyScene.keydown) {
						return;
					}
					repeat = repeat || 1;
					for (var i = 0; i < repeat; i++) {
						this.twistyScene.keydown({
							keyCode: keyCode,
							altKey: false,
							ctrlKey: false,
							preventDefault: function() {}
						});
					}
				},

				setViewDrag: function(yaw, pitch) {
					var limit = Math.PI / 4;
					var length = Math.sqrt(yaw * yaw + pitch * pitch);
					if (length > limit) {
						yaw = yaw / length * limit;
						pitch = pitch / length * limit;
					}
					this.viewYaw = yaw;
					this.viewPitch = pitch;
					if (this.twistyScene && this.twistyScene.setViewDrag) {
						this.twistyScene.setViewDrag(yaw, pitch);
					}
				},

				toggleGyroFollow: function() {
					this.gyroFollow = !this.gyroFollow;
					if (this.elements.gyroToggleBtn) {
						this.elements.gyroToggleBtn.classList.toggle("isActive", this.gyroFollow);
					}
					if (this.gyroFollow) {
						// 从当前正面向最近一次收到的姿态平滑过渡（必须刷新：非跟随期间目标姿态不更新，
						// 沿用旧值会在魔方静止时一直显示过时的姿态）
						if (this.gyroLastQ) {
							this.gyroTargetQ = [this.gyroLastQ[0], this.gyroLastQ[1], this.gyroLastQ[2], this.gyroLastQ[3]];
						}

						// 跟随期间固定 45° 俯视（水平归零，水平校准由陀螺仪偏航承担）；关闭后恢复原视角
						this.followSavedYaw = this.viewYaw || 0;
						this.followSavedPitch = this.viewPitch || 0;
						this.viewYaw = 0;
						this.viewPitch = Math.PI / 4;
						this.setViewDrag(this.viewYaw, this.viewPitch);
						this.syncRotationFrame();
						this.gyroReanchored = false;
						if (this.gyroTargetQ) {
							// 重新认面：关闭期间累积的朝向并入显示并清零，跟随从此只由陀螺仪决定
							this.reanchorGyroDisplay();
							// 从"当前画面上的朝向"开始平滑过渡：开启瞬间不跳
							this.gyroCurrentQ = this.currentDisplayQuat();
							this.startGyroAnimation();
						}
					} else {
						// 关闭跟随：当前画面朝向吸附结算进普通视图（立即生效），显示归位，
						// 回到"只检测 XYZ"的普通模式；水平校准角保留，重新开启直接续用
						this.stopGyroAnimation();
						this.viewYaw = this.followSavedYaw || 0;
						this.viewPitch = this.followSavedPitch || 0;
						this.setViewDrag(this.viewYaw, this.viewPitch);
						this.syncFollowOrientationToView();
					}
					this.log("bluetooth", this.gyroFollow ? "陀螺仪跟随已开启" : "陀螺仪跟随已关闭");
				},

				// 关闭跟随：唯一来源仍是"后台最新智能魔方姿态 + 水平校准"。先把这个开启态屏幕朝向
				// 吸附到最近的 24 朝向之一，再立即（不走动画）写入普通模式；普通模式旧状态不参与目标计算。
				// 关闭后即回到"只检测 XYZ"的普通模式：转体方向与屏幕方向一致；
				// 画面与关闭前只差握持本身的倾角（校准后很小）。水平校准角保留在后台，重开直接续用。
				syncFollowOrientationToView: function() {
					var viewM = this.gyroViewMatrix();
					if (!viewM) {
						return;
					}
					var base = this.orientationMatrix || this.identityMatrix();
					var settled = this.rotNearestGroupElement(viewM).matrix;
					var delta = this.matrixMultiply(settled, this.matrixTranspose(base));
					this.orientationMatrix = settled;
					// 关闭后的绝对朝向识别从这个屏幕朝向继续，不沿用旧的轨迹基准。
					this.rotSyncM = settled;
					this.rotLastM = viewM;
					this.rotLastMotionAt = Date.now();
					this.rotCandidate = null;
					this.cancelRotFlush();
					this.sliceCoreQueue = null;
					this.gyroRecordM = settled;
					if (this.twistyScene && this.twistyScene.applyMoves) {
						var self = this;
						// orientationMatrix 采用左乘累计；applyMoves 也逐步左乘，所以代数分解结果必须倒序执行。
						var moves = this.rotDecompose(delta).reverse().map(function(part) {
							return [1, self.cubeDimension, part.axis, part.pow];
						});
						if (moves.length) {
							this.twistyScene.applyMoves(moves);
						}
					}
					this.applyDisplayQuat([0, 0, 0, 1]);
				},

				// 直接写显示四元数（屏幕朝向 = 显示四元数 ∘ 内部转动状态）
				applyDisplayQuat: function(q) {
					var twisty = this.twistyScene && this.twistyScene.getTwisty ? this.twistyScene.getTwisty() : null;
					if (!twisty || !twisty._3d || !q) {
						return;
					}
					twisty._3d.useQuaternion = true;
					twisty._3d.quaternion.set(q[0], q[1], q[2], q[3]);
					if (this.twistyScene.render) {
						this.twistyScene.render();
					}
				},

				currentDisplayQuat: function() {
					var twisty = this.twistyScene && this.twistyScene.getTwisty ? this.twistyScene.getTwisty() : null;
					if (!twisty || !twisty._3d || !twisty._3d.quaternion) {
						return [0, 0, 0, 1];
					}
					var q = twisty._3d.quaternion;
					return [q.x, q.y, q.z, q.w];
				},

				// 停止跟随显示：只停动画、放掉缓动值，不动画面（避免开关瞬间跳）
				stopGyroDisplay: function() {
					this.stopGyroAnimation();
					this.gyroCurrentQ = null;
				},



				// 断开连接：姿态目标与校准角一并失效（只在连接期间记忆）
				clearGyroSession: function() {
					this.gyroTargetQ = null;
					this.gyroCurrentQ = null;
					this.gyroYawOffset = 0;
					this.gyroLastQ = null;
					this.cubeHasGyro = false;
					this.gyroAutoEnabled = false;
					this.gyroReanchored = false;
					var rotRow = document.querySelector(".keyboardRotationMoves");
					if (rotRow) {
						rotRow.style.display = "";
					}
					this.gyroRecordM = null;
					this.lastRotationCommit = null;
					this.sliceCoreQueue = null;
					this.gyroLastAt = 0;
					this.rotLastMotionAt = 0;
					this.rotSyncM = null;
					this.rotAltM = null;
					this.rotRestRefM = null;
					this.rotRestSince = 0;
					this.rotCandidate = null;
					this.rotLastM = null;
					this.cancelRotFlush();
				},

				// 标准 3x3 旋转矩阵 → 四元数（与 rotQuatToMatrix 互逆，供跟随显示使用）
				quatFromMatrix: function(m) {
					var t = m[0][0] + m[1][1] + m[2][2];
					var s = 0;
					if (t > 0) {
						s = Math.sqrt(t + 1) * 2;
						return [(m[2][1] - m[1][2]) / s, (m[0][2] - m[2][0]) / s, (m[1][0] - m[0][1]) / s, s / 4];
					}
					if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
						s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2;
						return [s / 4, (m[0][1] + m[1][0]) / s, (m[0][2] + m[2][0]) / s, (m[2][1] - m[1][2]) / s];
					}
					if (m[1][1] > m[2][2]) {
						s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2;
						return [(m[0][1] + m[1][0]) / s, s / 4, (m[1][2] + m[2][1]) / s, (m[0][2] - m[2][0]) / s];
					}
					s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2;
					return [(m[0][2] + m[2][0]) / s, (m[1][2] + m[2][1]) / s, s / 4, (m[1][0] - m[0][1]) / s];
				},

				// 校准偏航（绕场景竖直轴，水平拖动设定）的旋转矩阵，与下面显示四元数里的偏航同向
				rotYawMatrix: function(ang) {
					var c = Math.cos(ang);
					var s = Math.sin(ang);
					return [
						[c, 0, s],
						[0, 1, 0],
						[-s, 0, c]
					];
				},

				// "手里魔方"对应的场景矩阵 = 校准偏航 · perm(后台最新硬件姿态)。
				// gyroLastQ 始终由蓝牙流更新，因此关闭期间仍保留实时权威数据；gyroTargetQ 只作首包兜底。
				gyroViewMatrix: function() {
					var q = this.gyroLastQ || this.gyroTargetQ;
					if (!q) {
						return null;
					}
					var m = this.rotQuatToMatrix(q[0], q[1], q[2], q[3]);
					if (this.gyroYawOffset) {
						m = this.matrixMultiply(this.rotYawMatrix(this.gyroYawOffset), m);
					}
					return m;
				},

				// 跟随显示的显示四元数：**跟随以陀螺仪为唯一主导**，显示只由"后台最新硬件姿态
				// + 水平校准"决定
				// （= 校准偏航 · perm(硬件姿态)），与虚拟魔方自身的记录朝向、关闭期间的任何状态无关。
				// 前提：开启跟随（或收到第一包姿态）时会先做一次"重新认面"（reanchorGyroDisplay），
				// 把虚拟魔方已累积的整体朝向并入显示四元数并清零记录朝向，使跟随期间
				// 内部整体朝向恒为单位——"关陀螺仪时的状态"只由"开陀螺仪时的状态"结算而来。
				computeGyroSceneQuat: function() {
					var m = this.gyroViewMatrix();
					if (!m) {
						return null;
					}
					return this.quatFromMatrix(m);
				},

				// 重新认面（开启跟随 / 场景重建 / 首包到达时调用）：
				// 把虚拟魔方已累积的整体朝向（内部状态 + 记录帧 orientationMatrix）并入显示四元数并清零。
				// 两步在同一帧内完成，画面不变；从此跟随显示与关闭期间的状态完全解耦。
				reanchorGyroDisplay: function() {
					this.sliceCoreQueue = null;
					var o = this.orientationMatrix;
					if (o && !this.matrixEquals(o, this.identityMatrix())) {
						// 与关闭结算相同：复合旋转必须按分解结果的逆序交给 applyMoves。
						var inv = this.rotDecompose(this.matrixTranspose(o)).reverse();
						if (this.twistyScene && this.twistyScene.applyMoves && inv.length) {
							var self = this;
							this.twistyScene.applyMoves(inv.map(function(part) {
								return [1, self.cubeDimension, part.axis, part.pow];
							}));
						}
						this.orientationMatrix = this.identityMatrix();
					}
					var q3 = this.currentDisplayQuat();
					var m = this.rotQuatToMatrix(q3[0], -q3[2], q3[1], q3[3]);
					if (o) {
						m = this.matrixMultiply(m, o);
					}
					this.applyDisplayQuat(this.quatFromMatrix(m));
					this.gyroReanchored = true;
				},

				slerpQuat: function(a, b, t) {
					var dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
					var bx = b[0];
					var by = b[1];
					var bz = b[2];
					var bw = b[3];
					if (dot < 0) {
						bx = -bx;
						by = -by;
						bz = -bz;
						bw = -bw;
						dot = -dot;
					}
					var k0;
					var k1;
					if (dot > 0.9995) {
						k0 = 1 - t;
						k1 = t;
					} else {
						var theta = Math.acos(Math.min(1, dot));
						var sinTheta = Math.sin(theta);
						k0 = Math.sin((1 - t) * theta) / sinTheta;
						k1 = Math.sin(t * theta) / sinTheta;
					}
					return [
						a[0] * k0 + bx * k1,
						a[1] * k0 + by * k1,
						a[2] * k0 + bz * k1,
						a[3] * k0 + bw * k1
					];
				},

				startGyroAnimation: function() {
					if (this.gyroAnimFrame || !this.gyroTargetQ) {
						return;
					}
					var self = this;
					var step = function(now) {
						self.gyroAnimFrame = null;
						var twisty = self.twistyScene && self.twistyScene.getTwisty ? self.twistyScene.getTwisty() : null;
						var target = self.gyroTargetQ && self.gyroFollow ? self.computeGyroSceneQuat() : null;
						if (!twisty || !twisty._3d || !target) {
							return;
						}
						if (!self.gyroCurrentQ) {
							self.gyroCurrentQ = [0, 0, 0, 1];
						}
						var cur = self.gyroCurrentQ;
						var dot = cur[0] * target[0] + cur[1] * target[1] + cur[2] * target[2] + cur[3] * target[3];
						if (Math.abs(dot) > 0.99995) {
							self.gyroCurrentQ = [target[0], target[1], target[2], target[3]];
						} else {
							var dt = self.gyroLastT ? Math.min(0.05, (now - self.gyroLastT) / 1000) : 0.016;
							var k = 1 - Math.exp(-dt * 16);
							self.gyroCurrentQ = self.slerpQuat(cur, target, k);
							self.gyroLastT = now;
							self.gyroAnimFrame = window.requestAnimationFrame(step);
						}
						twisty._3d.useQuaternion = true;
						twisty._3d.quaternion.set(self.gyroCurrentQ[0], self.gyroCurrentQ[1], self.gyroCurrentQ[2], self.gyroCurrentQ[3]);
						if (self.twistyScene.render) {
							self.twistyScene.render();
						}
					};
					this.gyroLastT = 0;
					this.gyroAnimFrame = window.requestAnimationFrame(step);
				},

				stopGyroAnimation: function() {
					if (this.gyroAnimFrame) {
						window.cancelAnimationFrame(this.gyroAnimFrame);
						this.gyroAnimFrame = null;
					}
				},

				// ---- 绝对朝向吸附（蓝牙陀螺仪流，无论跟随是否开启）----
				// 权威输入始终是"后台最新硬件姿态 + 开启态水平校准"。它先映射为屏幕坐标，
				// 再吸附到 24 个整体朝向；rotSyncM 只保存上一个已确认的绝对朝向。
				// 新朝向稳定后才由两者差值反算 x/y/z，不再依赖速度、轨迹或中间数据包。

				onCubeGyro: function(x, y, z, w) {
					this.gyroLastQ = [x, y, z, w];
					this.gyroLastAt = Date.now();
					if (!this.cubeHasGyro) {
						// 首次收到姿态数据 = 这台魔方带陀螺仪：x/y/z 手动整体转动一律失效（开关跟随都无效），
						// 面板上的 x/y/z 也收起来，避免"虚拟转体"与手中魔方错位；并自动开启一次跟随，
						// 用户校准后可自行关闭，关闭后不会自动再开。
						this.cubeHasGyro = true;
						var rotRow = document.querySelector(".keyboardRotationMoves");
						if (rotRow) {
							rotRow.style.display = "none";
						}
						if (!this.gyroAutoEnabled && !this.gyroFollow) {
							this.gyroAutoEnabled = true;
							this.toggleGyroFollow();
						}
					}
					if (this.gyroFollow) {
						// 跟随开启：显示由陀螺仪驱动；关闭时只做 XYZ 检测、不驱动显示。
						// 水平校准角等开启状态在后台保留，重新开启立即以同一基准继续。
						if (!this.gyroReanchored) {
							// 开启后第一包：先重新认面（把此前虚拟朝向并入显示并清零）
							this.reanchorGyroDisplay();
							this.gyroCurrentQ = this.currentDisplayQuat();
						}
						this.gyroTargetQ = [x, y, z, w];
						this.startGyroAnimation();
					}
					this.detectCubeRotation(x, y, z, w);
				},

				rotQuatToMatrix: function(x, y, z, w) {
					// 物理帧四元数 → 场景帧（轴置换 x→x、z→y、y→−z）旋转矩阵
					var sx = x;
					var sy = z;
					var sz = -y;
					var sw = w;
					var m = [
						[1 - 2 * (sy * sy + sz * sz), 2 * (sx * sy - sz * sw), 2 * (sx * sz + sy * sw)],
						[2 * (sx * sy + sz * sw), 1 - 2 * (sx * sx + sz * sz), 2 * (sy * sz - sx * sw)],
						[2 * (sx * sz - sy * sw), 2 * (sy * sz + sx * sw), 1 - 2 * (sx * sx + sy * sy)]
					];
					for (var r = 0; r < 3; r++) {
						for (var c = 0; c < 3; c++) {
							m[r][c] = Math.round(m[r][c] * 10000) / 10000;
						}
					}
					return m;
				},

				rotMatrixKey: function(m) {
					return m[0].join(",") + ";" + m[1].join(",") + ";" + m[2].join(",");
				},

				rotGroupElements: function() {
					// 24 个魔方整体朝向（<U,R,F> 生成）
					if (this.rotGroupCache) {
						return this.rotGroupCache;
					}
					var self = this;
					var seen = {};
					var list = [];
					var queue = [this.identityMatrix()];
					seen[this.rotMatrixKey(this.identityMatrix())] = true;
					while (queue.length) {
						var current = queue.shift();
						list.push(current);
						["U", "R", "F"].forEach(function(face) {
							var next = self.matrixMultiply(current, self.rotationMatrix(face, 1));
							var key = self.rotMatrixKey(next);
							if (!seen[key]) {
								seen[key] = true;
								queue.push(next);
							}
						});
					}
					this.rotGroupCache = list;
					return list;
				},

				rotMatrixAngle: function(m) {
					var cos = Math.max(-1, Math.min(1, (m[0][0] + m[1][1] + m[2][2] - 1) / 2));
					return Math.acos(cos) * 180 / Math.PI;
				},

				rotNearestGroupElement: function(m) {
					var group = this.rotGroupElements();
					var best = null;
					var bestCos = -2;
					for (var i = 0; i < group.length; i++) {
						var t = this.matrixMultiply(this.matrixTranspose(group[i]), m);
						var cos = Math.max(-1, Math.min(1, (t[0][0] + t[1][1] + t[2][2] - 1) / 2));
						if (cos > bestCos) {
							bestCos = cos;
							best = group[i];
						}
					}
					return {
						matrix: best,
						residualDeg: Math.acos(Math.max(-1, Math.min(1, bestCos))) * 180 / Math.PI,
						key: best ? this.rotMatrixKey(best) : ""
					};
				},

				rotMatchAxisPow: function(m, faces) {
					// 单步转体候选轴：场景帧用 B/U/R，体帧（标准 x/y/z）用 R/U/F
					faces = faces || ["B", "U", "R"];
					var pows = [1, -1, 2];
					for (var i = 0; i < faces.length; i++) {
						for (var j = 0; j < pows.length; j++) {
							if (this.matrixEquals(this.rotationMatrix(faces[i], pows[j]), m)) {
								return { axis: faces[i], pow: pows[j] };
							}
						}
					}
					return null;
				},

				rotDecompose: function(m, faces) {
					// 拆成 ≤3 个单步转体（覆盖 24 朝向群全部元素）；faces 缺省为场景帧 B/U/R
					faces = faces || ["B", "U", "R"];
					if (this.matrixEquals(m, this.identityMatrix())) {
						return [];
					}
					var singles = [];
					var pows = [1, -1, 2];
					for (var i = 0; i < faces.length; i++) {
						for (var j = 0; j < pows.length; j++) {
							singles.push({ axis: faces[i], pow: pows[j] });
						}
					}
					var first = this.rotMatchAxisPow(m, faces);
					if (first) {
						return [first];
					}
					for (var a = 0; a < singles.length; a++) {
						var ma = this.rotationMatrix(singles[a].axis, singles[a].pow);
						for (var b = 0; b < singles.length; b++) {
							var mb = this.rotationMatrix(singles[b].axis, singles[b].pow);
							if (this.matrixEquals(this.matrixMultiply(ma, mb), m)) {
								return [singles[a], singles[b]];
							}
						}
					}
					for (var c = 0; c < singles.length; c++) {
						var mc = this.rotationMatrix(singles[c].axis, singles[c].pow);
						for (var d = 0; d < singles.length; d++) {
							var md = this.matrixMultiply(mc, this.rotationMatrix(singles[d].axis, singles[d].pow));
							for (var e = 0; e < singles.length; e++) {
								if (this.matrixEquals(this.matrixMultiply(md, this.rotationMatrix(singles[e].axis, singles[e].pow)), m)) {
									return [singles[c], singles[d], singles[e]];
								}
							}
						}
					}
					return [];
				},

				// 双帧吸附：同一段转动在场景帧（绕世界轴）与体帧（绕魔方自身轴）里
				// 到标准朝向的距离可以差很远——握持歪 30° 时，绕魔方自身轴的 90° 转动
				// 在场景帧里有约 42° 残差、在体帧里却接近 0°。两帧各吸一次，体帧要明显
				// 更准（cubeRotFrameBias 度以上）才采用，这样握持不歪时仍按场景帧判定、
				// 记录方向与既有行为一致，握持歪时才切到体帧、不会被握姿带偏。
				// preferFrame 用于让已经开始的判定锁定同一帧，避免两帧残差接近时来回跳、
				// 候选反复重置而永远判不出来。
				// 体帧矩阵要放回"记录帧"再应用：记录帧（gyroRecordM / orientationMatrix）才是屏幕上
				// 呈现的魔方姿态，体帧的 90° 必须绕"记录帧下的那条实体轴"转。直接把体帧矩阵当场景帧
				// 应用会绕错轴，姿态矩阵不再等于各次转体之积，偏离握姿越大错得越多。
				rotBodyToApplied: function(bodyMatrix) {
					var baseM = this.gyroFollow ? this.gyroRecordM : this.orientationMatrix;
					if (!baseM || !bodyMatrix) {
						return bodyMatrix;
					}
					return this.matrixMultiply(baseM, this.matrixMultiply(bodyMatrix, this.matrixTranspose(baseM)));
				},

				rotSnapDetect: function(delta, anchor, preferFrame) {
					var sceneSnap = this.rotNearestGroupElement(delta);
					var bodySnap = null;
					var bodyApplied = null;
					if (anchor) {
						var at = this.matrixTranspose(anchor);
						bodySnap = this.rotNearestGroupElement(this.matrixMultiply(at, this.matrixMultiply(delta, anchor)));
						if (bodySnap) {
							bodyApplied = this.rotBodyToApplied(bodySnap.matrix);
						}
					}
					if (bodySnap) {
						// 体帧要"明显更准"才采用：两帧都贴得住时（例如握持不歪）取场景帧，
						// 记录方向才与既有行为一致
						var bodyBetter = bodySnap.residualDeg + this.cubeRotFrameBias < sceneSnap.residualDeg;
						if (preferFrame === "body" && bodySnap.residualDeg <= this.cubeRotSnapTolLoose) {
							return { frame: "body", matrix: bodyApplied, residualDeg: bodySnap.residualDeg, key: "b:" + bodySnap.key };
						}
						if (preferFrame === "scene" && sceneSnap.residualDeg <= this.cubeRotSnapTolLoose) {
							return { frame: "scene", matrix: sceneSnap.matrix, residualDeg: sceneSnap.residualDeg, key: "s:" + sceneSnap.key };
						}
						if (bodyBetter) {
							return { frame: "body", matrix: bodyApplied, residualDeg: bodySnap.residualDeg, key: "b:" + bodySnap.key };
						}
					}
					return { frame: "scene", matrix: sceneSnap.matrix, residualDeg: sceneSnap.residualDeg, key: "s:" + sceneSnap.key };
				},

				// 判定用的转体：先用当前基准量；当前基准贴不住（残差过大）时再退回上一个基准。
				// 退回是"转到一半停一下再继续"的关键：基准在静止时会前移到停顿姿势，
				// 若只认当前基准，这段被拆开的转体就只剩后半截、永远凑不满 90°。
				// 只有当前基准"够得上转动但贴不准"时才看后备基准：正常转体一律由当前基准
				// 命中，刚记完一次转体也不会被后备基准重复计量。
				rotMeasureWith: function(anchor, sceneM, preferFrame) {
					if (!anchor) {
						return null;
					}
					var delta = this.matrixMultiply(sceneM, this.matrixTranspose(anchor));
					var angle = this.rotMatrixAngle(delta);
					if (angle < this.cubeRotPartialFrom) {
						// 净转动不到 cubeRotPartialFrom：算"没转过"，不再用它量
						return null;
					}
					var snap = this.rotSnapDetect(delta, anchor, preferFrame);
					return { angle: angle, key: snap.key, frame: snap.frame, matrix: snap.matrix, residualDeg: snap.residualDeg };
				},

				rotMeasure: function(sceneM, preferFrame) {
					var primary = this.rotMeasureWith(this.rotSyncM, sceneM, preferFrame);
					if (primary && primary.residualDeg <= this.cubeRotSnapTolLoose) {
						return primary;
					}
					if (!primary) {
						// 当前基准下"根本不算转过"（净转动不够），不再看后备基准，
						// 否则刚记完一次转体会被后备基准再记一次
						return null;
					}
					// 后备基准只在姿态已经停稳时启用：正在扫过时（例如慢慢转 180° 的中途）
					// 用后备基准会把中间姿态误当成一次更大幅度的转体记下来
					if (this.rotStillMs < this.cubeRotAltStillMs) {
						return primary;
					}
					var alt = this.rotMeasureWith(this.rotAltM, sceneM, preferFrame);
					if (alt && alt.residualDeg <= this.cubeRotSnapTolLoose) {
						return alt;
					}
					return primary;
				},

				detectCubeRotation: function() {
					// 不再从运动轨迹猜 x/y/z。每包先还原成"开启跟随时的屏幕朝向"，
					// 再吸附到 24 个绝对朝向；最终只比较上一个已确认朝向和新朝向。
					// 快速、复合转体即使漏掉中间数据包，最终绝对方向也不会累积出错。
					var sceneM = this.gyroViewMatrix();
					if (!sceneM) {
						return;
					}
					var now = Date.now();
					if (this.rotLastM) {
						var motion = this.rotMatrixAngle(this.matrixMultiply(this.matrixTranspose(this.rotLastM), sceneM));
						if (motion > this.cubeRotMotionEpsDeg) {
							this.rotLastMotionAt = now;
						}
					}
					this.rotLastM = sceneM;
					var snap = this.rotNearestGroupElement(sceneM);
					if (!snap.matrix || snap.residualDeg > this.cubeRotSnapTolLoose) {
						// 运动中的大偏差中间态不参与判定。已双包确认的强候选不删除、
						// 改挂起（netted）：「整体转体 + 反向中层」这类净零组合里，姿态会先
						// 经过中间态再回到基准，删掉候选就再也没法把这次真实转体和中层核心
						// 拆开对账（见 absorbSliceCoreRotation 的净零对账）；挂起候选超时静默失效，
						// 纯粹「拿起又放回」仍然不记录、不动画。
						if (this.rotCandidate) {
							if (!this.rotCandidate.netted && (this.rotCandidate.hits || 1) >= 2) {
								this.rotCandidate.netted = true;
							} else if (!this.rotCandidate.netted) {
								this.rotCandidate = null;
							} else if (now - this.rotCandidate.since > this.rotNettedTtlMs) {
								this.rotCandidate = null;
							}
						}
						this.cancelRotFlush();
						return;
					}
					if (!this.rotSyncM) {
						// 第一个可靠吸附结果只建立绝对基准，不判转体。
						this.rotSyncM = snap.matrix;
						this.rotAltM = null;
						this.rotRestRefM = snap.matrix;
						this.rotRestSince = now;
						this.rotCandidate = null;
						this.cancelRotFlush();
						this.gyroRecordM = snap.matrix;
						return;
					}
					if (this.matrixEquals(snap.matrix, this.rotSyncM)) {
						if (this.rotCandidate) {
							if (!this.rotCandidate.netted && (this.rotCandidate.hits || 1) < 2) {
								// 单包弱候选：按原有语义清除（噪声/掠过），避免僵尸候选阻塞结算
								this.rotCandidate = null;
							} else if (!this.rotCandidate.netted) {
								// 已确认过的朝向被转出去又停了回来：挂起候选（netted）。
								// 若紧随其后的中层核心转动与它恰好净零（姿态回到基准），
								// absorbSliceCoreRotation 会把两者拆开对账；超时则静默失效，
								// 纯粹「拿起又放回」的行为与以前一致（不记录、不动画）。
								this.rotCandidate.netted = true;
							} else if (this.rotCandidate.netted && now - this.rotCandidate.since > this.rotNettedTtlMs) {
								// 挂起超时：静默失效（纯粹「拿起又放回」不记录、不动画）
								this.rotCandidate = null;
							}
						}
						this.cancelRotFlush();
						this.pruneSliceCoreEntries();
						return;
					}

					var delta = this.matrixMultiply(snap.matrix, this.matrixTranspose(this.rotSyncM));
					// 快速通道回摆撤销：刚被快速通道定案的转体，若极短时间内姿态贴回
					// 提交前基准（甩出去又弹回来），整笔撤销，不留记录（见 undoFastRotationCommit）
					var lastCommit = this.lastRotationCommit;
					if (lastCommit && lastCommit.fast && lastCommit.baseBefore &&
						now - lastCommit.at <= this.cubeRotFastRetractMs &&
						!this.liveSliceCoreEntries().length &&
						this.matrixEquals(snap.matrix, lastCommit.baseBefore)) {
						this.undoFastRotationCommit();
						return;
					}
					if (this.rotCandidate && this.rotCandidate.key === snap.key) {
						this.rotCandidate.absoluteM = snap.matrix;
						this.rotCandidate.matrix = delta;
						this.rotCandidate.residualDeg = snap.residualDeg;
						this.rotCandidate.hits = (this.rotCandidate.hits || 1) + 1;
						// 挂起中的净零候选又被转了回去：恢复正常判定
						this.rotCandidate.netted = false;
						var age = now - this.rotCandidate.since;
						// 稳定数据走双包 + 时间 + 停稳确认；某些魔方停稳即停流，则由静默定时器确认最后一包。
						if (this.rotCandidate.hits >= 2 &&
							now - this.rotLastMotionAt >= this.cubeRotStillMs &&
							age >= (snap.residualDeg <= this.cubeRotSnapTol ? this.cubeRotSettleMs : this.cubeRotDwellMs)) {
							this.commitDetectedRotation();
							return;
						}
						this.scheduleRotFlush();
						return;
					}
					// 快速通道（单包确认）：单包贴准 + 单轴整份 + 无在途中层 ⇒ 立即定案，
					// 与普通转动事件同为「一包」节奏；其余情形仍走双包保守路径。
					// 跟随开关一律生效：开启跟随时识别照常在后台跑（与关闭跟随同一套逻辑），
					// 只是转体不落动画/朝向——applyDetectedRotation 内按 gyroFollow 收口
					// （rotAnimTokens 为空、visual=false、updateOrientation 跳过），显示仍由陀螺仪驱动。
					if (snap.residualDeg <= this.cubeRotSnapFastDeg &&
						!this.liveSliceCoreEntries().length) {
						var fastParts = this.rotDecompose(delta);
						if (fastParts.length === 1) {
							var prevCommit = this.lastRotationCommit;
							this.rotCandidate = {
								key: snap.key, absoluteM: snap.matrix, matrix: delta,
								residualDeg: snap.residualDeg, since: now, hits: 1, netted: false
							};
							this.commitDetectedRotation();
							if (this.lastRotationCommit) {
								this.lastRotationCommit.fast = true;
							}
							this.coalesceFastRotations(prevCommit);
							return;
						}
					}
					this.rotCandidate = {
						key: snap.key, absoluteM: snap.matrix, matrix: delta,
						residualDeg: snap.residualDeg, since: now, hits: 1, netted: false
					};
					this.scheduleRotFlush();
				},

				commitDetectedRotation: function(force) {
					var candidate = this.rotCandidate;
					if (!candidate) {
						return;
					}
					if (candidate.netted && !force) {
						// 净零挂起的候选不参与常规提交，只由中层对账（absorbSliceCoreRotation）消耗
						return;
					}
					this.rotCandidate = null;
					this.cancelRotFlush();
					// 直接推进到候选的绝对吸附朝向，不使用运动轨迹的最后采样点。
					var baseBefore = this.rotSyncM;
					this.rotAltM = baseBefore;
					this.rotSyncM = candidate.absoluteM || this.rotSyncM;
					this.rotRestRefM = this.rotSyncM;
					this.rotRestSince = Date.now();
					this.applyDetectedRotation(candidate.matrix, baseBefore, candidate.since);
				},

				// 补判：陀螺仪停流（静默 cubeRotFlushMs）或硬件转动落账前，
				// 把已经稳定贴近的朝向先判定掉。
				// requireSettled（硬件转动落账触发）时只提交「双包 + 停稳」的强候选：
				// 弱候选/仍在运动的姿态先不强制提交——变换暂时落在旧朝向坐标系也没关系，
				// 之后的提交按左乘补偿，状态仍然精确（记录顺序最多晚一步），
				// 而提前定案会把还没转完的转动量化吞并，造成不可逆的错位。
				flushPendingRotation: function(requireSettled) {
					if (!this.rotCandidate) {
						return;
					}
					if (requireSettled &&
						((this.rotCandidate.hits || 1) < 2 ||
							Date.now() - this.rotLastMotionAt < this.cubeRotStillMs)) {
						return;
					}
					this.commitDetectedRotation();
				},

				scheduleRotFlush: function() {
					var self = this;
					this.cancelRotFlush();
					this.rotFlushTimer = setTimeout(function() {
						self.rotFlushTimer = null;
						self.flushPendingRotation();
					}, this.cubeRotFlushMs);
				},

				cancelRotFlush: function() {
					if (this.rotFlushTimer) {
						clearTimeout(this.rotFlushTimer);
						this.rotFlushTimer = null;
					}
				},

				// 快速通道的回摆撤销：提交后极短时间内姿态贴回「提交前基准」，
				// 说明这次转动被弹了回去（净零），把动画、记录、朝向账目整笔退回。
				// 与中层撤回（retractRotationCommit）不同：那满足「核心转动真实发生」、
				// 记账必须保留；这里是净零，记账一并回退。
				undoFastRotationCommit: function() {
					var last = this.lastRotationCommit;
					if (!last || !last.fast || !last.baseBefore) {
						return;
					}
					this.rotSyncM = last.baseBefore;
					this.rotRestRefM = last.baseBefore;
					this.rotAltM = null;
					this.rotCandidate = null;
					this.cancelRotFlush();
					this.lastRotationCommit = null;
					this.ensureWideMerge().reset();
					// delta 的逆：decompose(transpose(delta)) 倒序交给左乘累计，
					// 与提交时（decompose(delta) 倒序）互为镜像，份量取正
					var parts = this.rotDecompose(this.matrixTranspose(last.delta)).reverse();
					if (last.visual && this.twistyScene && this.twistyScene.applyMoves && parts.length) {
						var self = this;
						this.twistyScene.applyMoves(parts.map(function(part) {
							return [1, self.cubeDimension, part.axis, part.pow];
						}));
					}
					for (var i = 0; i < parts.length; i++) {
						if (!this.gyroFollow) {
							this.updateOrientation(parts[i].axis, parts[i].pow);
						}
						if (this.gyroRecordM) {
							this.gyroRecordM = this.matrixMultiply(this.rotationMatrix(parts[i].axis, parts[i].pow), this.gyroRecordM);
						}
					}
					for (var j = 0; j < last.texts.length; j++) {
						this.removeRotationRecord(last.texts[j], last.at);
					}
					this.log("view", "回摆转体已撤销");
				},

				// 连续两次快速提交同轴同向（快甩 180° 的中点会被量化成两次 90°）：
				// 窗口内把两条记录合成一条（x+x→x2、x+x2→x'，份量 mod4 相加本就无损）。
				// 动画与朝向账目不动（两段净效果已正确）；前一条已被宽体合并等改写时放弃。
				coalesceFastRotations: function(prev) {
					var cur = this.lastRotationCommit;
					if (!prev || !prev.fast || !cur || cur === prev) {
						return;
					}
					if (Date.now() - prev.at > this.cubeRotFastCoalesceMs) {
						return;
					}
					if (!prev.texts || prev.texts.length !== 1 || !cur.texts || cur.texts.length !== 1) {
						return;
					}
					// 与全局 token 解析同源：x / x2 / x' / x'2 / x2' 都能识别（pow 为带符号份量）
					var parse = function(text) {
						var parsed = (window.FormulaCore && typeof FormulaCore.parseMoveToken === "function")
							? FormulaCore.parseMoveToken(text)
							: null;
						if (!parsed || !/^[xyz]$/i.test(parsed.face)) {
							return null;
						}
						return { axis: parsed.face, pow: parsed.pow };
					};
					var a = parse(prev.texts[0]);
					var b = parse(cur.texts[0]);
					if (!a || !b || a.axis !== b.axis) {
						return;
					}
					var pow = ((a.pow + b.pow) % 4 + 4) % 4;
					if (pow === 0) {
						// 净零（x+x'）：正常由回摆撤销处理，漏网时保留两条原样
						return;
					}
					// 前一条必须还能在记录里找到（被宽体合并改写过就放弃，宁缺勿错）
					var found = false;
					for (var i = 0; i < this.moveHistory.length; i++) {
						var item = this.moveHistory[i];
						if (item && item.text === prev.texts[0] && Math.abs((item.time || 0) - (prev.at || 0)) < 1500) {
							found = true;
							break;
						}
					}
					if (!found) {
						return;
					}
					this.removeRotationRecord(prev.texts[0], prev.at);
					this.removeRotationRecord(cur.texts[0], cur.at);
					var merged = a.axis + (pow === 2 ? "2" : (pow === 3 ? "'" : ""));
					cur.texts = [merged];
					if (cur.bodyParts && cur.bodyParts.length === 1) {
						cur.bodyParts = [{ axis: a.axis, pow: pow === 3 ? -1 : pow }];
					}
					this.orientationMoves.push(merged);
					this.pushHistory(merged, this.deviceName || "cube", cur.at);
					this.log("view", merged + " · 转体（连续转体合并）");
				},

				// ---- 中层带起的核心转动：预期队列（精确矩阵对账） ----
				// 每次物理中层落账（playCubeSliceMove）时，它必然带来的那一次核心转动是已知的：
				// 匹配出的中层文本按场景帧给出绕该轴的整台旋转 g_exp，换算成体帧 q 入队。
				// 之后的姿态提交/落账用「当前基准 × q」做精确矩阵对账，不再按张数或
				// 单轴角度猜归属——连续快速中层被判定合并、中层与真实转体交错时都不会
				// 再把真实转体吞成记账、也不会把中层核心重复播成整台转体：
				// - 姿态变化恰好等于预期核心转动之积 ⇒ 只记账（中层动画已呈现）；
				// - 剥离预期核心后仍有残余 ⇒ 残余是真实转体，照常动画并记录 x/y/z；
				// - 完全对不上 ⇒ 按真实转体整份处理，队列条目保留给之后的对账
				//   （条目只存体帧 q，基准推进后按新基准重新共轭，永不失效）。

				// 在队条目永不静默过期：每条目的画面补偿（vis）都还在 twisty 里，
				// 只有提交公式、落账、对账或显式结算（pruneSliceCoreEntries）能消耗它们，
				// 否则长连续爆发（候选反复挂起/替换、迟迟不提交）会把账弄丢。
				liveSliceCoreEntries: function() {
					var queue = this.sliceCoreQueue;
					if (!queue || !queue.entries || !queue.entries.length) {
						return [];
					}
					return queue.entries;
				},

				// 结算：姿态已确认停回基准（调用点保证 snap==base）且没有在途候选时，
				// 处理队列里「核心转动永远不会再出现在任何 delta 里」的条目：
				// 它们的核心已被对消（典型：整体转体 + 反向中层净零、或长时间没有提交），
				// twisty 里却还留着已播放的中层动画 —— 按 C_1···C_n 的逆补一次整台旋转，
				// 画面即与 O·身体状态 重新对齐（不动朝向、不进记录：这不是真实转体）。
				// 跟随模式下中层动画本就不播、姿态由陀螺仪直接呈现，直接丢弃即可。
				pruneSliceCoreEntries: function() {
					var entries = this.liveSliceCoreEntries();
					if (!entries.length || this.rotCandidate || !this.rotSyncM) {
						return;
					}
					var now = Date.now();
					var newest = 0;
					for (var i = 0; i < entries.length; i++) {
						if (entries[i].at > newest) {
							newest = entries[i].at;
						}
					}
					// 静默期守卫：最近一次中层落账后姿态包还要再「停在基准上」一会儿才结算。
					// 快速连招中间会有掠过基准附近的中间态包（吸附残差恰好达标），
					// 立刻结算会把还没做完的转动提前定案；数据流停摆时按队列超时兜底。
					if (this.gyroLastAt - newest < this.sliceSettleDelayMs &&
						now - newest < this.sliceCoreExpectMs) {
						return;
					}
					if (!this.gyroFollow) {
						// delta = 身份：姿态停回基准 ⇒「基准到现在」的总转动为零。
						// 补偿公式 R = ∏(C_i⁻¹·VisB_i)·∏(vis_i⁻¹) 会自动合成出所有
						// 没被提交过的真实转体（典型：180° 换握被前后两次反向中层净零掉，
						// 候选被挂起又替换，常规提交流程从头到尾没见过它）——
						// 动画补上这份差额，画面即与 O·身体状态 重新对齐；不进记录。
						var preview = this.sliceCorePreview(this.rotSyncM, entries);
						var factors = this.buildResidualFactors(this.identityMatrix(), preview);
						var moves = this.factorsToTwistyMoves(factors);
						if (moves.length) {
							this.twistyScene.addMoves(moves);
						}
						this.log("view", "已结算悬空的中层核心转动");
					}
					this.sliceCoreQueue = null;
				},

				// 队列按当前基准展开：C_i = base·q_i·baseᵀ（核心转动的基准帧形式）；
				// P_i = C_1···C_{i-1}（第 i 次中层落账时已预期的累计朝向修正）；
				// g_i = P_i·C_i·P_iᵀ（第 i 次核心转动的场景帧预期）；product = C_1···C_n。
				sliceCorePreview: function(base, entries) {
					entries = entries || this.liveSliceCoreEntries();
					base = base || this.rotSyncM;
					var result = { entries: entries, Cs: [], Ps: [], gs: [], product: null, P: null };
					if (!base) {
						return result;
					}
					var baseT = this.matrixTranspose(base);
					var product = this.identityMatrix();
					var P = this.identityMatrix();
					for (var i = 0; i < entries.length; i++) {
						var C = this.matrixMultiply(base, this.matrixMultiply(entries[i].q, baseT));
						var g = this.matrixMultiply(P, this.matrixMultiply(C, this.matrixTranspose(P)));
						result.Cs.push(C);
						result.Ps.push(P);
						result.gs.push(g);
						product = this.matrixMultiply(product, C);
						P = this.matrixMultiply(g, P);
					}
					result.product = product;
					result.P = P;
					return result;
				},

				// 未落账核心转动的预期修正 P：有效朝向 O_eff = P·O。
				// 硬件上报永远滞后于物理动作：核心转动被姿态数据确认之前，面变换与
				// 记录帧按 O_eff 先行预期这次必然发生的朝向推进，快速连续操作时
				// 中层动画与后续变换才不会落在旧基准帧上（提交时再精确对账）。
				pendingCoreProduct: function() {
					return this.sliceCorePreview().P;
				},

				effectiveOrientationMatrix: function() {
					if (!this.orientationMatrix) {
						this.orientationMatrix = this.identityMatrix();
					}
					var P = this.pendingCoreProduct();
					return P ? this.matrixMultiply(P, this.orientationMatrix) : this.orientationMatrix;
				},

				effectiveRecordFrame: function() {
					if (!this.gyroRecordM) {
						return this.gyroRecordM;
					}
					var P = this.pendingCoreProduct();
					return P ? this.matrixMultiply(P, this.gyroRecordM) : this.gyroRecordM;
				},

				middleMoveInverse: function(mv) {
					return [mv[0], mv[1], mv[2], -mv[3]];
				},

				// 中层动画按旋转矩阵共轭：Pm⁻¹·mv·Pm（轴向随 Pmᵀ 变换，落到对面时 pow 反号）
				conjugateMiddleMove: function(mv, Pm) {
					if (!Pm || !mv) {
						return mv;
					}
					var v = this.matrixVectorMultiply(this.matrixTranspose(Pm), this.faceNormal(mv[2]));
					var hit = this.faceFromNormal(v);
					var sign = 1;
					if (!hit) {
						hit = this.faceFromNormal([-v[0], -v[1], -v[2]]);
						sign = -1;
					}
					if (!hit) {
						return mv;
					}
					return [mv[0], mv[1], hit, sign * mv[3]];
				},

				// 提交 delta 后 twisty 的补偿因子序列（算子顺序，最左最后作用）：
				// R = delta · ∏_{i=n..1}(C_i⁻¹ · VisB_i) · ∏_{i=1..n}(vis_i⁻¹)
				// VisB_i = 第 i 次已播放的中层动画共轭回基准帧。它精确满足
				// 「delta·base·身体状态 == R·当前 twisty 状态」：纯中层合并时 R 化简为
				// 空（不动画），混入真实转体时 R 化简为残余整台旋转（照常动画）。
				buildResidualFactors: function(delta, preview) {
					var factors = [{ kind: "whole", m: delta.map(function(row) { return row.slice(); }) }];
					var n = preview.entries.length;
					var i;
					for (i = n - 1; i >= 0; i--) {
						factors.push({ kind: "whole", m: this.matrixTranspose(preview.Cs[i]) });
						factors.push({ kind: "middle", mv: this.conjugateMiddleMove(preview.entries[i].vis, preview.Ps[i]) });
					}
					for (i = 0; i < n; i++) {
						factors.push({ kind: "middle", mv: this.middleMoveInverse(preview.entries[i].vis) });
					}
					return this.simplifyFactors(factors);
				},

				simplifyFactors: function(factors) {
					var out = [];
					for (var i = 0; i < factors.length; i++) {
						var f = factors[i];
						var last = out.length ? out[out.length - 1] : null;
						if (f.kind === "whole") {
							if (this.matrixEquals(f.m, this.identityMatrix())) {
								continue;
							}
							if (last && last.kind === "whole") {
								last.m = this.matrixMultiply(last.m, f.m);
								if (this.matrixEquals(last.m, this.identityMatrix())) {
									out.pop();
								}
								continue;
							}
							out.push({ kind: "whole", m: f.m.map(function(row) { return row.slice(); }) });
							continue;
						}
						if (last && last.kind === "middle" && last.mv[2] === f.mv[2]) {
							var sum = ((last.mv[3] + f.mv[3]) % 4 + 4) % 4;
							if (sum === 0) {
								out.pop();
							} else {
								last.mv = [last.mv[0], last.mv[1], last.mv[2], sum === 3 ? -1 : sum];
							}
							continue;
						}
						out.push({ kind: "middle", mv: f.mv.slice() });
					}
					return out;
				},

				factorsToTwistyMoves: function(factors) {
					var moves = [];
					var self = this;
					for (var i = factors.length - 1; i >= 0; i--) {
						var f = factors[i];
						if (f.kind === "middle") {
							moves.push([f.mv[0], f.mv[1], f.mv[2], f.mv[3]]);
						} else {
							// orientationMatrix/applyMoves 都按左乘累计，代数分解必须倒序执行
							var parts = this.rotDecompose(f.m).reverse();
							parts.forEach(function(part) {
								moves.push([1, self.cubeDimension, part.axis, part.pow]);
							});
						}
					}
					return moves;
				},

				// 物理中层落账（playCubeSliceMove）时调用：visualMove 为本次匹配出的中层动画
				absorbSliceCoreRotation: function(visualMove) {
					var base = this.rotSyncM;
					if (!base || !visualMove) {
						// 还没有绝对基准：它建立时取到的本来就是核心转动之后的朝向
						return;
					}
					var now = Date.now();
					var g_exp = this.rotationMatrix(visualMove.axis, visualMove.pow);
					var entries = this.liveSliceCoreEntries();
					var pose = this.gyroViewMatrix();
					var snap = pose ? this.rotNearestGroupElement(pose) : null;
					// 与转体检测同一口径：残差过大的中间态吸附没有意义，
					// 绝不参与落账/撤回/对账的矩阵匹配（碰巧相等会把账算错），只入队等待可靠数据
					if (snap && snap.residualDeg > this.cubeRotSnapTolLoose) {
						snap = null;
					}
					var atBase = !!snap && this.matrixEquals(snap.matrix, base);
					var preview = this.sliceCorePreview(base, entries);
					var P = preview.P || this.identityMatrix();
					var PB = this.matrixMultiply(P, base);
					// 本次核心转动：体帧 q（跨基准不变）与基准帧 C_this
					var q_this = this.matrixMultiply(this.matrixTranspose(PB), this.matrixMultiply(g_exp, PB));
					var C_this = this.matrixMultiply(base, this.matrixMultiply(q_this, this.matrixTranspose(base)));
					if (snap) {
						var observed = this.matrixMultiply(snap.matrix, this.matrixTranspose(base));
						if (!atBase) {
							// 姿态已离开基准：与「全部预期核心转动之积」精确匹配才落账。
							// 连续快速中层在这里会读到累计后的合成，一并落账；
							// 混入的真实转体对不上矩阵，不会被吞掉（留给提交流程）。
							var expectWith = this.matrixMultiply(preview.product || this.identityMatrix(), C_this);
							if (this.matrixEquals(observed, expectWith)) {
								this.bookSliceCoreObserved(snap.matrix, observed);
								return;
							}
							if (entries.length && this.matrixEquals(observed, preview.product)) {
								// 姿态覆盖了全部旧条目、还没覆盖本次：旧账先落，本次按新基准入队
								this.bookSliceCoreObserved(snap.matrix, observed);
								entries = [];
								base = this.rotSyncM;
								q_this = this.matrixMultiply(this.matrixTranspose(base), this.matrixMultiply(g_exp, base));
							}
						} else {
							// 陀螺仪数据先到、本次核心转动已被（可能连同之前的真实转体一起）
							// 判成整台转体提交：把属于本次核心的那一份从动画与记录里精确剥离
							if (!entries.length && this.retractRotationCommit(g_exp)) {
								return;
							}
							// 净零对账：被转出去过的已确认朝向（挂起候选）+ 待落账核心转动
							// 恰好合成回当前姿态（典型：整体转体后紧跟反向中层，姿态回到原点，
							// 常规提交流程永远等不到这次转动）。这里把两者拆开：真实转体
							// 照常动画与记录，中层核心只记账。
							var cand0 = this.rotCandidate;
							if (cand0 && (cand0.netted || (cand0.hits || 1) >= 2)) {
								var pendingAll = this.matrixMultiply(preview.product || this.identityMatrix(), C_this);
								var expectNet = this.matrixMultiply(cand0.matrix, pendingAll);
								if (this.matrixEquals(expectNet, observed)) {
									var deltaR = cand0.matrix;
									// 真实转体按常规提交（动画 + 记录 + 朝向推进；在队旧条目
									// 由提交自身的补偿流程一并结算并清空）
									this.commitDetectedRotation(true);
									// 本次中层的核心转动换到提交后的基准帧，只记账
									var coreNew = this.matrixMultiply(deltaR, this.matrixMultiply(C_this, this.matrixTranspose(deltaR)));
									this.applyRotationBookkeeping(coreNew);
									this.rotSyncM = this.matrixMultiply(coreNew, this.rotSyncM);
									this.sliceCoreQueue = null;
									this.rotCandidate = null;
									this.cancelRotFlush();
									this.log("view", "净零转体已与中层核心对账");
									return;
								}
							}
							// 撤回与对账都没发生：先把确定悬空的旧条目结算掉（净零残余），
							// 再登记本次核心，避免旧账混进之后的提交公式
							this.pruneSliceCoreEntries();
							entries = this.liveSliceCoreEntries();
						}
					}
					// 默认：登记预期条目（连同已播放的中层动画），核心转动在之后的
					// 提交/落账里精确结算；连续中层会累计条目
					entries.push({
						q: q_this,
						vis: (visualMove.twisty || [2, 2, visualMove.axis, visualMove.pow]).slice(),
						at: now
					});
					this.sliceCoreQueue = { entries: entries };
				},

				// 精确匹配成功的核心转动落账：基准推进到实测朝向，只记账不放动画
				bookSliceCoreObserved: function(snapM, observed) {
					this.rotSyncM = snapM;
					this.rotRestRefM = snapM;
					this.rotAltM = null;
					this.rotCandidate = null;
					this.cancelRotFlush();
					this.applyRotationBookkeeping(observed);
					this.sliceCoreQueue = null;
					this.log("view", "中层带起的转体已并入中层动画");
				},

				// 转体记账：与 applyDetectedRotation 里的推进完全一致，只是不放动画、不写记录。
				// 跟随模式下朝向由陀螺仪直接呈现，朝向矩阵不动。
				applyRotationBookkeeping: function(deltaMatrix) {
					var parts = this.rotDecompose(deltaMatrix).reverse();
					for (var i = 0; i < parts.length; i++) {
						if (!this.gyroFollow) {
							this.updateOrientation(parts[i].axis, parts[i].pow);
						}
						if (this.gyroRecordM) {
							this.gyroRecordM = this.matrixMultiply(this.rotationMatrix(parts[i].axis, parts[i].pow), this.gyroRecordM);
						}
					}
				},

				// 陀螺仪数据先到、本次中层的核心转动已被判成整台转体提交（可能与此前的
				// 真实转体合并成一次复合提交）：把属于本次核心的那一份从动画与记录里剥离。
				// 时序保证：调用方已确认当前姿态停在基准上且本次中层物理上已完成，因此
				// 提交时的姿态必然已包含这次核心转动，且它是 delta 的最右（最新）因子：
				// delta = X·C，X 为此前真实转体之积、C 为本次核心转动（提交前基准帧）。
				// 画面补偿恰为 g_exp 的逆（g_exp = 当前朝向帧下的本次核心转动）：
				// 随后播放的中层动画与它合成正确的最终状态；记录改为只记残余真实转体 X。
				// 朝向矩阵与记录帧保留（核心转动是真实发生的，记账必须留着）。
				retractRotationCommit: function(expectedCore) {
					var last = this.lastRotationCommit;
					if (!last || !last.delta || !expectedCore) {
						return false;
					}
					if (Date.now() - last.at > this.sliceRetractMs) {
						return false;
					}
					var base = this.rotSyncM;
					if (!base) {
						return false;
					}
					// 提交时的基准（提交后朝向未再推进：调用方以 atBase 为前提）
					var baseBefore = this.matrixMultiply(this.matrixTranspose(last.delta), base);
					// 本次核心转动：体帧 q → 提交前基准帧 C（调用方保证队列为空，预期积为单位）
					var q_this = this.matrixMultiply(this.matrixTranspose(base), this.matrixMultiply(expectedCore, base));
					var coreInDelta = this.matrixMultiply(baseBefore, this.matrixMultiply(q_this, this.matrixTranspose(baseBefore)));
					var residual = this.matrixMultiply(last.delta, this.matrixTranspose(coreInDelta));
					this.lastRotationCommit = null;
					this.ensureWideMerge().reset();
					if (last.visual && this.twistyScene && this.twistyScene.applyMoves) {
						// applyMoves 会立即结清在途动画，把多播的核心转动干净剥掉
						var self = this;
						var back = this.rotDecompose(this.matrixTranspose(expectedCore)).reverse().map(function(part) {
							return [1, self.cubeDimension, part.axis, part.pow];
						});
						if (back.length) {
							this.twistyScene.applyMoves(back);
						}
					}
					// 记录修正：删掉合并转体的文本，把残余真实转体按提交前体帧重新记录
					for (var i = 0; i < last.texts.length; i++) {
						this.removeRotationRecord(last.texts[i], last.at);
					}
					if (!this.matrixEquals(residual, this.identityMatrix())) {
						var bodyResidual = this.matrixMultiply(this.matrixTranspose(baseBefore), this.matrixMultiply(residual, baseBefore));
						var self2 = this;
						this.rotDecompose(bodyResidual, ["R", "U", "F"]).reverse().forEach(function(part) {
							var text = { R: "x", U: "y", F: "z" }[part.axis] + (part.pow === 2 ? "2" : part.pow === -1 ? "'" : "");
							self2.orientationMoves.push(text);
							self2.pushHistory(text, self2.deviceName || "cube", last.at);
							self2.log("view", text + " · 转体");
						});
					}
					this.log("view", "中层带起的转体已并入中层动画");
					return true;
				},

				removeRotationRecord: function(text, at) {
					for (var i = this.orientationMoves.length - 1; i >= 0; i--) {
						if (this.orientationMoves[i] === text) {
							this.orientationMoves.splice(i, 1);
							break;
						}
					}
					for (var j = 0; j < this.moveHistory.length; j++) {
						var item = this.moveHistory[j];
						if (item && item.text === text && Math.abs((item.time || 0) - at) < 1500) {
							this.moveHistory.splice(j, 1);
							break;
						}
					}
				},

				// ---- 双层识别：外层转动 + 同轴转体 → 宽体记号（L+x=r、R+x'=l、U+y'=d…）----
				// 决策收口在 Cube/assets/recognition/wide-merge.js（Cube 公用识别层）：
				// 窗口内份量累计抵消（mod 4）——双层 180 被硬件量化成 L·z2·L 也能并成 r2；
				// 转体先落账时由外层回吸最近一次同轴转体。合并命中时撤回候选已播动画、
				// 改播一段宽体动画，记录层撤掉候选各条换成宽体。宽体记号恒为：外层记号的
				// 对立面字母（小写）+ 份量后缀——显示映射保持对面关系，帧无关。
				ensureWideMerge: function() {
					if (!this.wideMergeManager) {
						var self = this;
						this.wideMergeManager = CubeWideMerge.createManager({
							forwardMs: this.cubeWideForwardMs,
							reverseMs: this.cubeWideReverseMs,
							oppositeFace: function(letter) {
								return { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" }[letter] || "";
							},
							faceNormal: function(face) {
								return self.faceNormal(face);
							},
							log: function(kind, message) {
								self.log(kind, message);
							}
						});
					}
					return this.wideMergeManager;
				},

				// 对面字母（宽体判据/记录改写共用）
				oppositeFaceLetter: function(face) {
					return { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" }[face] || "";
				},

				// 宽体记号 → 记录流记号。记录流字母是 unmapUiFace(记录帧面)，随朝向推进
				// （关跟随 = 场景帧、开跟随 = gyroRecordM 帧，与 transformCubeMove 同口径）；
				// 宽体记录的字母必须由**记录帧面**决定，否则真实转体（y/x/z）之后字母会按
				// 体帧漂移（实测 r r' y r r' y … 记成 r r' b b' l l' …，见 2026-09-28）。
				// 体帧宽体文本仅提供份量后缀。recordFace = 候选外层记录帧面；缺省（无记录帧
				// 信息）退回体帧口径，与历史行为一致（基准姿态下两者等价）。
				wideRecordText: function(wideText, recordFace) {
					var match = /^([a-z])(.*)$/i.exec(String(wideText || ""));
					if (!match) {
						return wideText;
					}
					var wideFace = recordFace ? this.oppositeFaceLetter(recordFace) : match[1].toUpperCase();
					return this.unmapUiFace(wideFace).toLowerCase() + match[2];
				},

				// 合并成立：①动画——倒序撤回候选已播的各段份量，改播一段宽体（两层同转，
				// layerEnd=2）；②记录——转体条走 removeRotationRecord、外层条从 moveHistory
				// 摘除，入宽体一条；③跟踪列表——manualMoveHistory / 公式 entry.moves /
				// performedProcessMoves 从尾部吃掉候选 face 共 faceSum 份换成宽体记号
				// （吃不完保持原样，宁缺勿错）。朝向/对齐记账不动（物理上真实发生）。
				applyWideMergeRecords: function(merge) {
					var self = this;
					var played = [];
					merge.pending.forEach(function(pending) {
						if (pending.kind === "face" && pending.animToken) {
							played.push(pending.animToken);
						}
						if (pending.kind === "rot" && pending.animTokens && pending.animTokens.length) {
							played.push.apply(played, pending.animTokens);
						}
					});
					var canRetract = !played.length || (this.twistyScene && this.twistyScene.applyMoves);
					// 动画只属于关闭跟随的虚拟魔方：开启跟随时显示由陀螺仪直接呈现，
					// 候选本就没播过动画，宽体也不播——合并只做记录改写，不碰动画。
					if (!this.gyroFollow && canRetract && this.twistyScene && this.twistyScene.addMoves) {
						if (played.length) {
							var inverse = [];
							for (var i = played.length - 1; i >= 0; i--) {
								var token = played[i];
								inverse.push([token[0], token[1], token[2], -token[3]]);
							}
							this.twistyScene.applyMoves(inverse);
						}
						this.twistyScene.addMoves([[1, 2, merge.animFace, merge.animPow]]);
					}
					merge.pending.forEach(function(pending) {
						if (pending.kind === "rot") {
							(pending.texts || []).forEach(function(text) {
								self.removeRotationRecord(text, pending.at);
							});
						}
					});
					merge.pending.forEach(function(pending) {
						if (pending.kind !== "face") {
							return;
						}
						for (var i = 0; i < self.moveHistory.length; i++) {
							var item = self.moveHistory[i];
							if (item && item.text === pending.text && Math.abs((item.time || 0) - (pending.time || 0)) < 1500) {
								self.moveHistory.splice(i, 1);
								break;
							}
						}
					});
					// 记录流字母 = unmapUiFace(记录帧面)——记录帧随朝向推进（关跟随=场景帧，
					// 开跟随=gyroRecordM 帧），而候选面 / merge.wideText 是体帧字母（L 族 → r）。
					// 宽体记录的字母与改写比对面都必须用**记录帧**：真实转体后体帧与记录帧分叉，
					// 用体帧会记错方向（实测 r r' y r r' y … 记成 r r' b b' l l' …，2026-09-28）。
					// 记录帧面从候选外层的记录原文反推（原文 = unmapUiFace(记录帧面)，
					// 故 记录帧面 = mapUiFace(原文面)），与写入时的帧逐字一致、两种跟随模式通吃；
					// 无原文可依时退回体帧口径（基准姿态下两者等价）。
					var recordFace = null;
					for (var pk = merge.pending.length - 1; pk >= 0; pk--) {
						var pendingFace = merge.pending[pk];
						if (pendingFace.kind !== "face" || !pendingFace.text) {
							continue;
						}
						var tokenFace = this.getTokenFacePow(pendingFace.text);
						if (tokenFace && tokenFace.face) {
							recordFace = this.mapUiFace(tokenFace.face);
							break;
						}
					}
					var compareFace = recordFace || merge.face;
					var recordWideText = this.wideRecordText(merge.wideText, recordFace);
					this.pushHistory(recordWideText, merge.source, merge.time);
					var parseToken = function(token) {
						var fp = self.getTokenFacePow(token);
						return fp ? { face: self.mapUiFace(fp.face), pow: fp.pow } : null;
					};
					var formatToken = function(face, pow) { return self.formatMoveText(self.unmapUiFace(face), pow); };
					// 候选各外层写入记录流时的原文 + 体帧份量：记录字母随姿态换算漂移
					// （体帧 F 可能显示成 U），静态 face 比对会失配 ⇒ 优先按原文改写
					var knownPendings = merge.pending
						.filter(function(pending) { return pending.kind === "face"; })
						.map(function(pending) { return { text: pending.text, pow: pending.pow }; });
					this.manualMoveHistory = CubeWideMerge.rewriteTrailing(this.manualMoveHistory, parseToken, formatToken, compareFace, merge.faceSum, recordWideText, knownPendings);
					this.performedProcessMoves = CubeWideMerge.rewriteTrailing(this.performedProcessMoves, parseToken, formatToken, compareFace, merge.faceSum, recordWideText, knownPendings);
					if (this.isRecordingFormula && this.activeFormulaId) {
						var entry = this.getFormulaEntry(this.activeFormulaId);
						if (entry && entry.moves && entry.moves.length) {
							this.syncEditingMovesFromInput();
							entry.moves = CubeWideMerge.rewriteTrailing(entry.moves, parseToken, formatToken, compareFace, merge.faceSum, recordWideText, knownPendings);
							var compressedTokens = this.compressDisplayTokens(this.tokenizeMoves(entry.moves.join(" ")));
							entry.moves = compressedTokens;
							entry.alg = compressedTokens.join(" ");
							this.formulaExportTextOverride = "";
							this.saveFormulaEntries();
							if (this.elements.draftList) {
								var row = this.elements.draftList.querySelector('[data-formula-row="' + entry.id + '"] .formulaTrackText');
								if (row) {
									row.textContent = "录制中：" + this.getFormulaDisplayText(entry);
									row.classList.toggle("hasMoves", entry.moves.length > 0);
								}
								var input = this.elements.draftList.querySelector('[data-formula-moves="' + entry.id + '"]');
								if (input) {
									input.value = this.getFormulaDisplayText(entry);
								}
							}
						}
					}
					this.log("view", "已合并为双层 " + recordWideText);
					// 收尾清账（顺序二·外层回吸路径）：转体条已从记录摘除，当前挂账的快速
					// 通道提交若因此变成「死账」（texts 已不在 moveHistory），必须置空——
					// 否则回摆撤销（undoFastRotationCommit）会拿这笔死账，把紧随的同轴反向
					// 转体（r r' 的收尾 x'，姿态恰好贴回提交前基准）误判成「回摆」整笔吞掉，
					// 并 wideMerge.reset() 摧毁在途候选 ⇒ 相邻 r r' 的最后一个 r' 合并失败
					// （2026-09-27 实测复现，探针 .tests/formula-widemerge-rrprime.js）。
					// 顺序一调用方（applyDetectedRotation）本就在合并后置空，这里补齐顺序二。
					var deadCommit = this.lastRotationCommit;
					if (deadCommit && deadCommit.texts && deadCommit.texts.length) {
						var commitAlive = deadCommit.texts.some(function(text) {
							return self.moveHistory.some(function(item) {
								return item && item.text === text && Math.abs((item.time || 0) - (deadCommit.at || 0)) < 1500;
							});
						});
						if (!commitAlive) {
							this.lastRotationCommit = null;
						}
					}
					return true;
				},

				applyDetectedRotation: function(deltaMatrix, baseBefore, candidateSince) {
					var self = this;
					var now = Date.now();
					var preview = this.sliceCorePreview(baseBefore);
					if (preview.entries.length) {
						// 有中层预期队列：朝向按完整 delta 记账（O/记录帧必须跟上绝对姿态），
						// twisty 用已播放的中层动画做精确补偿 R（见 buildResidualFactors）：
						// 纯中层合并 ⇒ R 为空（不动画、转体不记录，中层文本已由中层流程记录）；
						// 混入真实转体 ⇒ R 为残余整台旋转，照常动画并记录 x/y/z。
						var pure = this.matrixEquals(deltaMatrix, preview.product);
						var factors = pure ? [] : this.buildResidualFactors(deltaMatrix, preview);
						// 残余转体记录文本的体帧基准：候选比首个中层条目更早出现 ⇒ 真实转体
						// 发生在中层之前，按当前朝向换算；否则按含预期核心的有效朝向换算。
						var regripFirst = candidateSince != null &&
							candidateSince < preview.entries[0].at;
						var frameO = this.gyroFollow ? this.gyroRecordM : this.orientationMatrix;
						var baseMText = null;
						if (frameO) {
							baseMText = regripFirst ? frameO : this.matrixMultiply(preview.P, frameO);
						}
						this.applyRotationBookkeeping(deltaMatrix);
						if (!this.gyroFollow && factors.length) {
							var compMoves = this.factorsToTwistyMoves(factors);
							if (compMoves.length) {
								this.twistyScene.addMoves(compMoves);
							}
						}
						var residualWhole = (factors.length === 1 && factors[0].kind === "whole") ? factors[0].m : null;
						if (residualWhole) {
							var bodyResidual = residualWhole;
							if (baseMText) {
								bodyResidual = this.matrixMultiply(this.matrixTranspose(baseMText), this.matrixMultiply(residualWhole, baseMText));
							}
							this.rotDecompose(bodyResidual, ["R", "U", "F"]).reverse().forEach(function(part) {
								var text = { R: "x", U: "y", F: "z" }[part.axis] + (part.pow === 2 ? "2" : part.pow === -1 ? "'" : "");
								self.orientationMoves.push(text);
								self.pushHistory(text, self.deviceName || "cube", now);
								self.log("view", text + " · 转体");
							});
						} else if (pure) {
							this.log("view", "中层带起的转体已并入中层动画");
						} else {
							this.log("view", "合并转动已随中层记账同步");
						}
						// 带中层补偿的提交不作为可撤回条目（撤回只针对「核心转动被整份判成转体」）
						this.lastRotationCommit = null;
						// 补偿公式对本次提交时的全部在队条目精确成立（无论它们的姿态数据
						// 是否已并入 delta），提交后队列整体清空，之后的姿态变化另行结算
						this.sliceCoreQueue = null;
						this.ensureWideMerge().reset();
						return;
					}
					// applyMoves/updateOrientation 都按左乘累计，复合分解必须倒序执行。
					var parts = this.rotDecompose(deltaMatrix).reverse();
					this.lastRotationCommit = {
						at: Date.now(),
						visual: !this.gyroFollow,
						delta: deltaMatrix.map(function(row) { return row.slice(); }),
						baseBefore: baseBefore ? baseBefore.map(function(row) { return row.slice(); }) : null,
						parts: parts.map(function(part) { return { axis: part.axis, pow: part.pow }; }),
						texts: []
					};
					if (!parts.length) {
						if (this.gyroRecordM) {
							this.gyroRecordM = this.matrixMultiply(deltaMatrix, this.gyroRecordM);
						}
						this.ensureWideMerge().reset();
						this.log("view", "转体已同步");
						return;
					}
					// 记录字母按标准体帧：x=绕实体 R 轴、y=绕 U 轴、z=绕 F 轴，与握持朝向无关；
					// 动画/朝向/记录帧仍按场景帧实际转动推进，仅文本按体帧换算
					var baseM = this.gyroFollow ? this.gyroRecordM : this.orientationMatrix;
					var bodyDelta = deltaMatrix;
					if (baseM) {
						bodyDelta = this.matrixMultiply(this.matrixTranspose(baseM), this.matrixMultiply(deltaMatrix, baseM));
					}
					var bodyParts = this.rotDecompose(bodyDelta, ["R", "U", "F"]).reverse();
					if (this.lastRotationCommit) {
						// 体帧分解留给双层识别的顺序二合并（外层后到时按体帧判同轴）
						this.lastRotationCommit.bodyParts = bodyParts.map(function(part) {
							return { axis: part.axis, pow: part.pow };
						});
					}
					// 双层识别（顺序一：外层先落账）：转体份量先记入候选，命中则转体不入账
					// （不动画、不记 x/y/z），由宿主撤回候选已播动画、改播宽体；未命中照常
					// 动画并记录，材料留给之后外层后到时回吸
					var rotTexts = bodyParts.map(function(part) {
						return { R: "x", U: "y", F: "z" }[part.axis] + (part.pow === 2 ? "2" : part.pow === -1 ? "'" : "");
					});
					var rotAnimTokens = (!this.gyroFollow && parts.length)
						? parts.map(function(part) {
							return [1, self.cubeDimension, part.axis, part.pow];
						})
						: [];
					var wideMergeInfo = this.ensureWideMerge().addRotationParts({
						parts: parts,
						bodyParts: bodyParts,
						gyroFollow: !!this.gyroFollow,
						at: Date.now(),
						texts: rotTexts,
						animTokens: rotAnimTokens
					});
					parts.forEach(function(part) {
						if (!self.gyroFollow) {
							// 关闭跟随：推进朝向矩阵（动画按合并结果另行收放）；
							// 开启跟随：姿态由陀螺仪直接呈现，不重复搬动视图
							self.updateOrientation(part.axis, part.pow);
						}
						if (self.gyroRecordM) {
							self.gyroRecordM = self.matrixMultiply(self.rotationMatrix(part.axis, part.pow), self.gyroRecordM);
						}
					});
					if (wideMergeInfo && this.applyWideMergeRecords(wideMergeInfo)) {
						// 已并入宽体记号：不再单独记 x/y/z，也不留给后续中层撤回复用
						this.lastRotationCommit = null;
					} else {
						if (rotAnimTokens.length) {
							this.twistyScene.addMoves(rotAnimTokens);
						}
						bodyParts.forEach(function(part, partIndex) {
							var text = rotTexts[partIndex];
							if (self.lastRotationCommit) {
								self.lastRotationCommit.texts.push(text);
							}
							self.orientationMoves.push(text);
							self.pushHistory(text, self.deviceName || "cube", Date.now());
							self.log("view", text + " · 转体");
						});
					this.ensureWideMerge().noteRecordedRotation({
						// 回吸材料恒用体帧（与候选面/判定同帧；场景帧在姿态偏移后共轭换轴）
						rotParts: bodyParts,
							texts: rotTexts,
							at: Date.now(),
							animTokens: rotAnimTokens
						});
					}
				},

				syncRotationFrame: function() {
					// 开启跟随瞬间：基准对齐当前实际姿态（重新认面）
					if (!this.gyroLastQ) {
						return;
					}
					var sceneM = this.gyroViewMatrix();
					var settled = this.rotNearestGroupElement(sceneM).matrix;
					this.rotSyncM = settled;
					this.rotAltM = null;
					this.rotRestRefM = settled;
					this.rotRestSince = Date.now();
					this.rotLastM = sceneM;
					this.rotLastMotionAt = Date.now();
					this.rotCandidate = null;
					this.cancelRotFlush();
					this.sliceCoreQueue = null;
					this.ensureWideMerge().reset();
					this.gyroRecordM = settled;
				},

				connect: function() {
					var self = this;
					if (!window.GiikerCube) {
						this.setStatus("error", "蓝牙适配层未加载");
						return;
					}
					this.elements.connectBtn.disabled = true;
					this.ignoreMoves = true;
					this.hasValidCubeState = false;
					this.lastCubePrevMoves = [];
					this.lastCubeHistoryStamp = null;
					this.connectFrames = [];
					this.clearPendingCubeMove(false);
					this.ensureWideMerge().reset();
					this.hideMacHelp();
					this.setStatus("idle", "等待选择设备");
					GiikerCube.setCallback(function(facelet, prevMoves, lastTs, hardware) {
						self.onCubeCallback(facelet, prevMoves, lastTs, hardware);
					});
					GiikerCube.setGyroCallback(function(x, y, z, w, hardware) {
						self.onCubeGyro(x, y, z, w, hardware);
					});
					GiikerCube.setEventCallback(function(info) {
						if (info === "disconnect") {
							self.connected = false;
							self.lastCubePrevMoves = [];
							self.lastCubeHistoryStamp = null;
							self.connectFrames = [];
							self.clearPendingCubeMove(false);
							self.setConnectLabel("连接魔方");
							self.elements.connectBtn.classList.remove("isActive");
							self.setStatus("idle", "已断开");
							self.gyroFollow = false;
							if (self.elements.gyroToggleBtn) {
								self.elements.gyroToggleBtn.classList.remove("isActive");
							}
							self.clearGyroSession();
							self.stopGyroDisplay();
							self.log("bluetooth", "设备连接已断开");
						}
					});
					GiikerCube.init().then(function() {
						self.ignoreMoves = false;
						self.finishConnectHandshake();
						self.connected = true;
						self.setConnectLabel(self.deviceName ? self.deviceName : "已连接");
						self.elements.connectBtn.classList.add("isActive");
						self.hideMacHelp();
						self.setStatus("connected", "已连接" + (self.deviceName ? " · " + self.deviceName : ""));
						self.log("bluetooth", "连接成功");
						if (self.gyroFollow) {
							self.syncRotationFrame();
						}
					}).catch(function(error) {
						self.ignoreMoves = false;
						self.finishConnectHandshake();
						self.connected = false;
						self.showConnectionError(error);
					}).then(function() {
						self.elements.connectBtn.disabled = false;
					});
				},

				disconnect: function() {
					var self = this;
					this.elements.connectBtn.disabled = true;
					Promise.resolve(GiikerCube.stop()).catch(function(error) {
						self.log("error", String(error && error.message || error));
					}).then(function() {
						self.connected = false;
						self.hasValidCubeState = false;
						self.lastCubePrevMoves = [];
						self.lastCubeHistoryStamp = null;
						self.connectFrames = [];
						self.clearPendingCubeMove(false);
						self.setConnectLabel("连接魔方");
						self.elements.connectBtn.classList.remove("isActive");
						self.elements.connectBtn.disabled = false;
						self.setStatus("idle", "未连接");
						self.gyroFollow = false;
						if (self.elements.gyroToggleBtn) {
							self.elements.gyroToggleBtn.classList.remove("isActive");
						}
						self.clearGyroSession();
						self.stopGyroDisplay();
					});
				},

				setConnectLabel: function(text) {
				var btn = this.elements.connectBtn;
				if (!btn) return;
				var label = btn.querySelector(".connectLabel");
				if (label) { label.textContent = text; } else { btn.textContent = text; }
			},
			resetView: function() {
					// 训练模式：重置视图 = 回到本题起点（重建当前题目的初始状态 + 清判定/计时）
					if (this.isPracticeMode && this.rebuildPracticeStart()) {
						this.log("view", "已回到本题起点");
						return;
					}
					// 记忆模式：同样回到本题起点（由记忆模块按当前公式重摆并清计时）
					if (this.currentMode === "memory" && typeof this.rebuildMemoryQuestionState === "function") {
						this.resetDetectionContext();
						this.rebuildMemoryQuestionState();
						this.log("view", "已回到本题起点");
						return;
					}
					// 只还原魔方状态：朝向（整体朝向矩阵 / 显示四元数 / 视线 / 视图旋转）保持不变
					var keepOrientation = this.orientationMatrix ? this.orientationMatrix.map(function(row) { return row.slice(); }) : null;
					var keepDisplayQ = this.currentDisplayQuat();
					var keepYaw = this.viewYaw || 0;
					var keepPitch = this.viewPitch || 0;
					var keepRoll = this.elements.cubeStage ? (this.elements.cubeStage.dataset.roll || "0") : "0";
					this.moveHistory = [];
					this.manualMoveHistory = [];
					this.moveCount = 0;
					this.hideMacHelp();
					this.initTwisty();
					// 场景重建会把朝向与视线清零，这里把重置前的朝向原样放回去
					this.orientationMatrix = keepOrientation || this.identityMatrix();
					this.sliceCoreQueue = null;
					this.ensureWideMerge().reset();
					this.viewYaw = keepYaw;
					this.viewPitch = keepPitch;
					this.setViewDrag(keepYaw, keepPitch);
					if (Number(keepRoll)) {
						this.elements.cubeStage.dataset.roll = String(Number(keepRoll));
						var inner = this.elements.cubeStage.firstElementChild;
						if (inner) {
							inner.style.transform = "rotate(" + Number(keepRoll) + "deg)";
							inner.style.transformOrigin = "50% 50%";
						}
					}
					if (this.twistyScene && this.twistyScene.applyMoves) {
						// 把重置前累积的整体朝向重新施加到新场景（立方体状态是新的，朝向沿用）
						var self = this;
						var applied = this.rotDecompose(this.orientationMatrix).reverse().map(function(part) {
							return [1, self.cubeDimension, part.axis, part.pow];
						});
						if (applied.length) {
							this.twistyScene.applyMoves(applied);
						}
					}
					if (this.gyroFollow) {
						// 跟随模式：显示四元数就是从手中姿态来的，直接续用同一姿态、不留跳变
						this.applyDisplayQuat(keepDisplayQ);
						this.gyroCurrentQ = keepDisplayQ.slice();
						if (this.gyroTargetQ) {
							this.startGyroAnimation();
						}
					}
					this.resetDetectionContext();
					this.resetVirtualState();
					this.renderMoves();
					this.elements.moveCount.textContent = "0";
					this.elements.lastTs.textContent = "--:--";
					this.log("view", "视图已重置");
				},

				// 对齐状态：把屏幕魔方的贴纸状态对准智能魔方的当前真实状态。
				// 状态来源与 Analyzer 同口径：蓝牙回调里的 facelet 面位串（this.currentFacelet）。
				// 差 1~2 步（facelet-gap 搜得到）→ 按真实转动补上（动画 + 记录），与连接握手补发同口径；
				// 差更多（本来就是另一套状态，如练习模式没摆好魔方）→ 整体重建显示状态。
				alignState: function() {
					if (!this.connected || !this.hasValidCubeState) {
						this.log("error", "未连接智能魔方，无法对齐状态");
						return;
					}
					var target = String(this.currentFacelet || "").toUpperCase().replace(/[^URFDLB]/g, "");
					if (target.length !== 54) {
						this.log("error", "未取得有效的设备状态，无法对齐");
						return;
					}
					var display = this.getDisplayFacelet();
					if (!display) {
						this.log("error", "无法读取屏幕魔方状态");
						return;
					}
					if (display === target) {
						this.log("state", "屏幕状态已与智能魔方一致");
						return;
					}
					var gap = this.findFaceletGap(display, target, 2);
					if (gap && gap.length) {
						this.log("state", "对齐状态：补上没上报的转动 " + gap.join(" "));
						this.processCubeMoveBatch(gap, this.deviceName || "cube", Date.now(), target);
						return;
					}
					this.rebuildStateToFacelet(target);
				},

				// 状态整体重建：直接按设备面位重摆贴纸（朝向 / 视线 / 陀螺仪显示都不动）。
				// 记账层与重置视图同口径：状态整体跳变后旧记录不再对应，历史清空。
				rebuildStateToFacelet: function(target) {
					var scene = this.twistyScene;
					var twisty = scene && scene.getTwisty ? scene.getTwisty() : null;
					if (!scene || !twisty || typeof twisty.setFacelet !== "function") {
						this.log("error", "当前场景不支持状态对齐");
						return;
					}
					var self = this;
					if (!scene.isMoveFinished()) {
						// 动画在途时直接改贴纸会被在途动画覆盖：等收口后再对齐一次
						this.log("state", "动画进行中，收口后自动对齐");
						window.setTimeout(function() {
							self.alignState();
						}, 350);
						return;
					}
					if (!twisty.setFacelet(twisty, target)) {
						this.log("error", "设备状态无效，无法对齐");
						return;
					}
					if (scene.render) {
						scene.render();
					}
					this.moveHistory = [];
					this.manualMoveHistory = [];
					this.moveCount = 0;
					this.sliceCoreQueue = null;
					this.ensureWideMerge().reset();
					this.clearPendingCubeMove(false);
					this.hideMacHelp();
					// 屏幕状态已整体跳变：判定源必须跟着重建，否则对齐后照公式做也判不出完成
					this.rebuildDetectionAfterAlign(target);
					this.renderMoves();
					this.elements.moveCount.textContent = "0";
					this.elements.lastTs.textContent = "--:--";
					this.updateSolveDetection(target, false);
					this.log("state", "已对齐智能魔方当前状态（历史已清空）");
				},

				/* 对齐状态后的判定重建：屏幕状态整体跳变后，旧的虚拟态 / 已做步序 / 计时都不再对应。
				 * 训练：虚拟态按 target 重建 + resetDetectCtx + 清计时与 performed（照公式做即可判完成）；
				 * 记忆：交回记忆模块清空本次作答并重摆判定源，保证屏幕与判定一致。 */
				rebuildDetectionAfterAlign: function(target) {
					if (this.currentMode === "memory") {
						if (typeof this.resetMemoryAttemptAfterAlign === "function") {
							this.resetMemoryAttemptAfterAlign(target);
						} else {
							this.rebuildVirtualFromFacelet(target);
						}
						return;
					}
					if (!this.isPracticeMode) {
						this.rebuildVirtualFromFacelet(target);
						return;
					}
					var state = this.importedFormulas[this.currentFormulaIndex];
					this.rebuildVirtualFromFacelet(target);
					this.resetDetectCtx(state, this.currentPracticeSequence);
					this.performedProcessMoves = [];
					this.practiceSolveStartTime = null;
					this.movesSinceState = 0;
					this.cancelSolvedAdvance();
					this.seenUnsolvedVirtualSinceState = !this.isVirtualStateSolved();
					this.seenUnsolvedSinceState = this.seenUnsolvedVirtualSinceState;
					this.seenUnsolvedFaceletSinceState = false;
					this.lastFaceletSolved = false;
				},

				// 以一张面位串重建虚拟态（判定源）；建不出来就退回"复原态"，宁可漏判也不误判成已完成
				rebuildVirtualFromFacelet: function(facelet) {
					this.virtualCubie = null;
					var target = String(facelet || "").toUpperCase().replace(/[^URFDLB]/g, "");
					if (target.length === 54 && window.mathlib && mathlib.CubieCube) {
						try {
							var cube = new mathlib.CubieCube();
							if (cube.fromFacelet(target) !== -1) this.virtualCubie = cube;
						} catch (error) {
							this.virtualCubie = null;
						}
					}
					if (!this.virtualCubie) this.resetVirtualState();
					return this.virtualCubie;
				},

				onCubeCallback: function(facelet, prevMoves, lastTs, hardware) {
					this.hasValidCubeState = true;
					this.currentFacelet = String(facelet || "").toUpperCase();
					this.hideMacHelp();
					if (hardware) {
						this.setDevice(hardware, this.batteryLevel);
					}
					if (this.ignoreMoves) {
						// 握手期间第一帧 = 设备初始状态（基线，与旧行为一致）；其后每一帧
						// 都是用户在连接过程中真实转出来的：先按帧记下，握手结束再补发，
						// 否则就是「连接后的第一个操作被忽略」。
						this.rememberConnectFrame(prevMoves, lastTs, facelet);
						this.log("state", this.connectFrames.length <= 1 ? "已读取设备初始状态" : "连接期间收到转动上报，握手结束后补发");
						return;
					}
					var movesToPlay = this.getNewCubeMoves(prevMoves, lastTs);
					var hasMoves = movesToPlay.length > 0;
					if (hasMoves) {
						var timestamp = lastTs && (lastTs[1] || lastTs[0]) || Date.now();
						this.processCubeMoveBatch(movesToPlay, hardware || "cube", timestamp, facelet);
					} else {
						this.flushPendingCubeMove();
						this.log("state", "收到状态");
						this.updateSolveDetection(facelet, false);
					}
				},

				// —— 连接握手期间的转动保护 ——
				// 用户常常在「点连接 → 选设备 → 等连接成功」这段时间里就顺手转一下魔方。
				// 旧逻辑把这段窗口里收到的每一帧都当成「设备初始状态」吞掉（还会写进基线），
				// 那一下转动就永久消失 —— 表现正是「连接后的第一个操作被忽略」。
				// 这里改成逐帧留档：握手结束只把第一帧当基线，其余按正常增量补发。
				rememberConnectFrame: function(prevMoves, lastTs, facelet) {
					if (this.connectFrames.length >= 24) {
						// 异常数据兜底：只保留基线帧
						this.connectFrames = this.connectFrames.slice(0, 1);
					}
					this.connectFrames.push({
						prevMoves: prevMoves || [],
						lastTs: lastTs,
						facelet: String(facelet || "").toUpperCase()
					});
				},

				finishConnectHandshake: function() {
					var frames = this.connectFrames || [];
					this.connectFrames = [];
					if (!frames.length) {
						return;
					}
					// 第一帧作为基线（与旧行为一致：它之前的历史一律不补发）
					var base = frames[0];
					this.saveCubeHistory(base.prevMoves, base.lastTs);
					// 补发内容一次性算好再下发：中层配对（90ms 持有窗口）只作用于最后一步，
					// 若边补发边比对显示侧面位，会把「还没落地的那一步」重复补一次。
					var batch = [];
					// ① 蓝牙数据流开始前（选设备 / 读 MAC 阶段）的转动不会上报，只会体现在基线
					//    状态里。显示侧与基线差 1~2 步就补上；差更多说明本来就是另一套状态
					//    （例如练习模式还没按公式摆好魔方），不动。
					var gap = this.findFaceletGap(this.getDisplayFacelet(), base.facelet, 2);
					if (gap && gap.length) {
						this.log("bluetooth", "补上连接瞬间没上报的转动 " + gap.join(" "));
						batch = batch.concat(gap);
					}
					// ② 握手期间真实上报的转动：按帧之间的增量取出，与实时路径完全一致
					for (var i = 1; i < frames.length; i++) {
						batch = batch.concat(this.getNewCubeMoves(frames[i].prevMoves, frames[i].lastTs));
					}
					if (!batch.length) {
						return;
					}
					var last = frames[frames.length - 1];
					this.currentFacelet = last.facelet;
					var timestamp = last.lastTs && (last.lastTs[1] || last.lastTs[0]) || Date.now();
					this.log("bluetooth", "补发连接期间收到的转动 " + batch.join(" "));
					this.processCubeMoveBatch(batch, this.deviceName || "cube", timestamp, last.facelet);
				},

				// 当前虚拟魔方（显示侧）的面位串。twisty 的内部朝向就是蓝牙/物理帧，
				// 与固件上报的 facelet 同口径，可直接比较。
				getDisplayFacelet: function() {
					var twisty = this.twistyScene && this.twistyScene.getTwisty ? this.twistyScene.getTwisty() : null;
					if (!twisty || typeof twisty.getFacelet !== "function") {
						return "";
					}
					try {
						return String(twisty.getFacelet() || "").toUpperCase().replace(/[^URFDLB]/g, "");
					} catch (error) {
						return "";
					}
				},

				// 显示状态与设备状态差 1~2 步时，把这段落差当成真实转动补上；
				// 差更多说明本来就是另一套状态（例如练习模式还没摆好魔方），不动。
				// 2026-09-27 收口：算法提取到共享 Cube/assets/bluetooth/facelet-gap.js，
				// Analyzer 的 smartcube-bridge.js 基线补发用的是同一份。
				findFaceletGap: function(fromFacelet, toFacelet, maxDepth) {
					if (window.CubeFaceletGap && typeof window.CubeFaceletGap.gapMoves === "function") {
						return window.CubeFaceletGap.gapMoves(fromFacelet, toFacelet, maxDepth);
					}
					return null;
				},

				processCubeMoveBatch: function(movesToPlay, source, timestamp, facelet) {
					for (var i = 0; i < movesToPlay.length; i++) {
						this.processCubeMove(movesToPlay[i], source, timestamp, facelet);
					}
				},

				processCubeMove: function(rawMove, source, timestamp, facelet) {
					var prepared = this.prepareCubeFaceMove(rawMove);
					if (!prepared) {
						this.flushPendingCubeMove();
						this.playMove(rawMove, source, timestamp, {
							fromCube: true
						});
						this.updateSolveDetection(facelet, true);
						return;
					}
					if (this.pendingCubeMove && this.isCloseCubeMove(timestamp, this.pendingCubeMove.timestamp)) {
						var slice = this.getSliceFromCubePair(this.pendingCubeMove.prepared.cubeText || this.pendingCubeMove.prepared.text, prepared.cubeText || prepared.text);
						if (slice) {
							var pending = this.pendingCubeMove;
							this.clearPendingCubeMove(false);
							this.playCubeSliceMove(slice, [pending.rawMove, rawMove], source, timestamp, facelet);
							return;
						}
					}
					this.flushPendingCubeMove();
					if (this.canStartSlicePair(prepared.cubeText || prepared.text)) {
						this.holdCubeMove(rawMove, prepared, source, timestamp, facelet);
						return;
					}
					this.playMove(rawMove, source, timestamp, {
						fromCube: true
					});
					this.updateSolveDetection(facelet, true);
				},

				prepareCubeFaceMove: function(rawMove) {
					var move = this.normalizeMove(rawMove);
					if (!move || move.type !== "face") {
						return null;
					}
					return this.transformCubeMove(move);
				},

				isCloseCubeMove: function(currentTimestamp, previousTimestamp) {
					if (currentTimestamp == null || previousTimestamp == null) {
						return true;
					}
					return Math.abs(currentTimestamp - previousTimestamp) <= this.cubeSliceWindowMs;
				},

				holdCubeMove: function(rawMove, prepared, source, timestamp, facelet) {
					var self = this;
					this.clearPendingCubeMove(false);
					this.pendingCubeMove = {
						rawMove: rawMove,
						prepared: prepared,
						source: source,
						timestamp: timestamp,
						facelet: facelet
					};
					this.pendingCubeMoveTimer = setTimeout(function() {
						self.flushPendingCubeMove();
					}, this.cubeSliceWindowMs);
				},

				flushPendingCubeMove: function() {
					if (!this.pendingCubeMove) {
						return;
					}
					var pending = this.pendingCubeMove;
					this.clearPendingCubeMove(false);
					this.playMove(pending.rawMove, pending.source, pending.timestamp, {
						fromCube: true
					});
					this.updateSolveDetection(pending.facelet, true);
				},

				clearPendingCubeMove: function(flush) {
					if (flush) {
						this.flushPendingCubeMove();
						return;
					}
					if (this.pendingCubeMoveTimer) {
						clearTimeout(this.pendingCubeMoveTimer);
						this.pendingCubeMoveTimer = null;
					}
					this.pendingCubeMove = null;
				},

				canStartSlicePair: function(moveText) {
					var candidates = ["R", "R'", "L", "L'", "U", "U'", "D", "D'", "F", "F'", "B", "B'"];
					return candidates.indexOf(moveText) >= 0;
				},

				getSliceFromCubePair: function(firstText, secondText) {
					var candidates = ["M", "M'", "E", "E'", "S", "S'"];
					for (var i = 0; i < candidates.length; i++) {
						var parts = this.expandSliceMoveToken(candidates[i]);
						if (!parts || parts.length !== 3) {
							continue;
						}
						var firstManualFace = this.facePartToCube(parts[0]);
						var secondManualFace = this.facePartToCube(parts[1]);
						if (firstManualFace && secondManualFace && this.isSameTwoMoveSet(firstText, secondText, firstManualFace, secondManualFace)) {
							return {
								text: candidates[i],
								parts: parts.slice(),
								manualMove: parts[2]
							};
						}
					}
					return null;
				},

				facePartToCube: function(token) {
					var move = this.normalizeMove(token);
					if (!move || move.type !== "face") {
						return "";
					}
					move = this.mapManualMove(move);
					return this.formatMoveText(move.face, move.pow);
				},

				isSameTwoMoveSet: function(a, b, x, y) {
					return a === x && b === y || a === y && b === x;
				},

				playCubeSliceMove: function(slice, rawMoves, source, timestamp, facelet) {
					// 陀螺仪跟随下：整体转体由陀螺仪呈现，动画按两个外层转动播放，
					// 与陀螺仪转体合成完整的中层效果（记录仍为中层 M/S/E）；普通模式播中层动画不变
					var sliceAnimation = !this.gyroFollow;
					var sliceMove = this.normalizeMove(slice.text);
					var sliceVisual = this.buildSliceVisualMove(sliceMove);
					// 物理中层的核心（中轴）随中层一起转，陀螺仪必然读到这一次"整台转体"。
					// 中层效果已由中层动画（普通模式）或手中姿态（跟随模式）呈现，这次转动只能
					// 作记账用：absorbSliceCoreRotation 按本次中层动画的轴把预期核心转动精确
					// 入队/对账——已被判定过就撤掉多出来的动画与记录，还没到就留给姿态提交流程
					// 做矩阵级结算，避免再被当成一次整台转体。
					this.absorbSliceCoreRotation(sliceVisual);
					// 中层动画先于原始外层转动落账：原始转动落账时的 flush 可能立即提交
					// 合并姿态，提交补偿公式（buildResidualFactors）以「本次中层动画已播放」
					// 为前提；跟随模式下中层动画不播放（姿态由陀螺仪直接呈现），顺序无影响。
					this.displaySliceMove(sliceMove, source, timestamp, {
						fromCube: true,
						noAnimation: this.gyroFollow
					});
					for (var i = 0; i < rawMoves.length; i++) {
						this.playMove(rawMoves[i], source, timestamp, {
							fromCube: true,
							silent: true,
							noAnimation: sliceAnimation,
							skipRotFlush: true,
							noHistory: true,
							noFormula: true,
							noCount: true
						});
					}
					this.playMove(slice.manualMove, "manual", timestamp, {
						silent: true,
						noAnimation: true,
						noHistory: true,
						noFormula: true,
						noCount: true
					});
					this.updateSolveDetection(facelet, true);
				},

				getNewCubeMoves: function(prevMoves, lastTs) {
					var current = this.normCubeHistory(prevMoves);
					if (!current.length) {
						this.lastCubeHistoryStamp = this.getCubeHistoryStamp(lastTs);
						return [];
					}
					var previous = this.lastCubePrevMoves || [];
					var stamp = this.getCubeHistoryStamp(lastTs);
					if (previous.length && this.areMoveHistoriesEqual(current, previous) && stamp !== null && stamp === this.lastCubeHistoryStamp) {
						return [];
					}
					var newCount = 1;
					if (previous.length) {
						var overlap = this.findHistoryOverlap(current, previous);
						if (overlap > 0) {
							newCount = overlap;
						}
					}
					this.lastCubePrevMoves = current.slice(0, 12);
					this.lastCubeHistoryStamp = stamp;
					return current.slice(0, Math.min(newCount, current.length)).reverse();
				},

				saveCubeHistory: function(prevMoves, lastTs) {
					var current = this.normCubeHistory(prevMoves);
					if (current.length) {
						this.lastCubePrevMoves = current.slice(0, 12);
					}
					this.lastCubeHistoryStamp = this.getCubeHistoryStamp(lastTs);
				},

				normCubeHistory: function(prevMoves) {
					var result = [];
					for (var i = 0; prevMoves && i < prevMoves.length; i++) {
						var move = this.normalizeMove(prevMoves[i]);
						if (move && move.type === "face") {
							result.push(move.text);
						}
					}
					return result;
				},

				findHistoryOverlap: function(current, previous) {
					var bestOffset = 0;
					var bestMatch = 0;
					for (var offset = 1; offset < current.length; offset++) {
						var match = 0;
						while (match < previous.length && offset + match < current.length && current[offset + match] === previous[match]) {
							match++;
						}
						if (match > bestMatch) {
							bestMatch = match;
							bestOffset = offset;
						}
					}
					return bestMatch > 0 ? bestOffset : 0;
				},

				areMoveHistoriesEqual: function(a, b) {
					if (a.length !== b.length) {
						return false;
					}
					for (var i = 0; i < a.length; i++) {
						if (a[i] !== b[i]) {
							return false;
						}
					}
					return true;
				},

				getCubeHistoryStamp: function(lastTs) {
					if (!lastTs) {
						return null;
					}
					if (lastTs[0] != null) {
						return lastTs[0];
					}
					if (lastTs[1] != null) {
						return lastTs[1];
					}
					return null;
				},

				playMove: function(rawMove, source, timestamp, options) {
					options = options || {};
					var move = this.normalizeMove(rawMove);
					if (!move) {
						if (!options.silent) {
							this.log("skip", "无法识别转动: " + rawMove);
						}
						return null;
					}
					if (move.type === "slice") {
						return this.playManualSliceMove(move, source, timestamp, options);
					}
					if (!options.fromCube) {
						move = this.mapManualMove(move);
					}
					if (move.type === "orientation") {
						if (this.gyroFollow || this.cubeHasGyro) {
							// 带陀螺仪的魔方：x/y/z 整体转动完全失效（无动画、无朝向、无记录），
							// 朝向只由陀螺仪/真实转动决定；跟随开启时同样失效
							return null;
						}
						this.applyOrientationMove(move, options);
						if (!options.noHistory && !options.silent) {
							this.pushHistory(move.text, source, timestamp);
							this.log("view", move.text + (source ? " · " + source : ""));
						}
						// 制作模式录制转体：真机双层会落成「外层 + 转体」，这里把转体也录进公式
						// （「录制转体」偏好关掉时不录，只保留手法步）
						if (!options.noFormula && this.recordOrientation !== false) {
							this.recordFormulaMove(move);
						}
						return move;
					}
					// 非硬件落账（手动/中层内部/撤销等）一律使双层候选失效：
					// 候选只累计硬件外层与真实转体
					if (!options.fromCube || options.noHistory || options.silent) {
						this.ensureWideMerge().reset();
					}
					var bodyMove = move;
				var recordMove = move;
					if (options.fromCube) {
						// 中层配对落账（skipRotFlush）不在半途提交：此时中层动画已播放、
						// 原始外层还没入账，提交补偿公式的前提（在队条目与画面一一对应）
						// 要等整步中层落完才成立；其余硬件转动照常先补判再变换。
						if (!options.skipRotFlush) {
							this.flushPendingRotation(true);
						}
						move = this.transformCubeMove(move);
						recordMove = move;
					}
				if (!options.noFormula) {
					this.recordFormulaMove(recordMove);
				}
				this.applyVirtualMove(move);
				if (!options.noAnimation) {
					this.twistyScene.addMoves([move.twisty]);
				}
				if (!options.noCount) {
					this.moveCount += 1;
					if (options.fromCube) {
						this.movesSinceState += 1;
					}
					this.elements.moveCount.textContent = String(this.moveCount);
				}
				if (!options.noHistory && !options.silent) {
					this.pushHistory(recordMove.text, source, timestamp);
					this.log("move", recordMove.text + (source ? " · " + source : ""));
				}
				if (!options.noHistory) {
					this.pushManualMoveHistory(recordMove);
				}
				this.recordSolveMove(recordMove, source, options);
					if (options.fromCube && move.type === "face" && !move.wide && !options.noHistory && !options.silent) {
						// 双层识别：硬件外层入账（记录已在上面落好），候选累计判合并
						// （含回吸最近转体）；命中时撤回候选已播动画改播宽体，记录层同步改写。
						// 候选 face/pow 恒用变换前的蓝牙体帧（宽体判据与 wideText 记号生成
						// 恒体帧——变换后的场景帧面在姿态偏移后会换字母/翻份量，导致漏并或
						// 记错方向，如 f 之后的 r 被记成 d）；动画面/份量用变换后的场景帧记号。
						var wideMergeInfo = this.ensureWideMerge().addFaceMove({
							face: bodyMove.face,
							pow: bodyMove.pow,
							text: recordMove.text,
							source: source,
							time: timestamp,
							at: Date.now(),
							animToken: options.noAnimation ? null : move.twisty,
							animFace: recordMove.face,
							animPow: recordMove.pow
						});
						if (wideMergeInfo) {
							this.applyWideMergeRecords(wideMergeInfo);
						}
					}
					return move;
				},

				playManualSliceMove: function(move, source, timestamp, options) {
					options = options || {};
					var sceneToken = this.formulaSceneToken(move.text);
					if (!sceneToken) {
						return null;
					}
					// 虚拟态按物理中层落账（中心随动），与公式摆状态用同一条场景记号；
					// 旧实现只落两个外层，含 M/E/S 的公式做不回复原。
					if (this.virtualCubie && this.virtualCubie.selfMoveStr) {
						this.virtualCubie.selfMoveStr(sceneToken);
					}
					var parts = this.expandSliceMoveToken(move.text);
					if (parts && parts.length === 3 && !this.gyroFollow && !this.cubeHasGyro) {
						var orientation = this.normalizeMove(parts[2]);
						if (orientation && orientation.type === "orientation") {
							// 中层核心的整台转体仍要记账（补判/硬件帧用）；
							// 画面已由物理中层呈现，不再单独播转体动画。
							this.applyOrientationMove(this.mapManualMove(orientation), {
								noAnimation: true
							});
						}
					}
					var displayOptions = {};
					for (var key in options) {
						displayOptions[key] = options[key];
					}
					displayOptions.physicalSlice = true;
					return this.displaySliceMove(move, source, timestamp, displayOptions);
				},

				displaySliceMove: function(move, source, timestamp, options) {
					options = options || {};
					if (!move || move.type !== "slice") {
						return null;
					}
					var visualMove = this.buildSliceVisualMove(move);
					if (!options.noFormula) {
						this.recordFormulaMove(move);
					}
					if (!options.noAnimation && visualMove) {
						// 手动播放：物理中层动画（中心随动），与虚拟态/公式状态一致；
						// 其余路径（硬件中层）仍用「外层组合」呈现，中心不动。
						var physicalTwisty = (options.physicalSlice && !this.gyroFollow)
							? this.buildSlicePhysicalTwisty(this.formulaSceneToken(move.text))
							: null;
						if (physicalTwisty) {
							this.twistyScene.addMoves([physicalTwisty]);
						} else if (visualMove.outerMoves && visualMove.outerMoves.length) {
							this.twistyScene.addMoves(visualMove.outerMoves);
						} else {
							this.twistyScene.addMoves([visualMove.twisty]);
						}
					}
					if (!options.noCount) {
						this.moveCount += 1;
						if (options.fromCube) {
							this.movesSinceState += 1;
						}
						this.elements.moveCount.textContent = String(this.moveCount);
					}
					if (!options.noHistory && !options.silent) {
						this.pushHistory(move.text, source, timestamp);
						this.log("move", move.text + (source ? " · " + source : ""));
					}
					if (!options.noHistory) {
						this.pushManualMoveHistory(move);
					}
					this.recordSolveMove(move, source, options);
					return move;
				},

				pushHistory: function(text, source, timestamp) {
					this.moveHistory.unshift({
						text: text,
						source: source || "",
						time: timestamp || Date.now()
					});
					if (this.moveHistory.length > 7) {
						this.moveHistory.length = 7;
					}
					this.elements.lastTs.textContent = this.formatTime(timestamp || Date.now());
					this.renderMoves();
				},

				pushManualMoveHistory: function(move) {
					if (!move) {
						return;
					}
					this.manualMoveHistory.push(move.type === "slice" ? move.text : move.text);
					if (this.manualMoveHistory.length > 100) {
						this.manualMoveHistory.shift();
					}
				},

				popManualMoveHistory: function() {
					while (this.manualMoveHistory.length) {
						var last = this.manualMoveHistory.pop();
						if (last) {
							return last;
						}
					}
					return null;
				},

				playLastMoveInverse: function(source) {
				var last = this.popManualMoveHistory();
				if (!last) {
					return;
				}
				var inverse = this.invertFormulaToken(last);
				if (!inverse) {
					return;
				}
				if (this.moveHistory.length) {
					this.moveHistory.shift();
				}
				this.renderMoves();
				if (this.moveCount > 0) {
					this.moveCount -= 1;
					this.elements.moveCount.textContent = String(this.moveCount);
				}
				this.playMove(inverse, source || "manual", Date.now(), { noHistory: true, noCount: true });
			},

				normalizeMove: function(rawMove) {
					if (!rawMove) {
						return null;
					}
					var text = String(rawMove).replace(/[’‘`]/g, "'").replace(/\s+/g, "");
					var match = /^([URFDLBurfdlb])('?)([23]?)$/i.exec(text);
					if (match) {
						var isWide = /[urfdlb]/.test(match[1]);
						var face = match[1].toUpperCase();
						var displayFace = isWide ? match[1].toLowerCase() : face;
						var count = match[3] ? Number(match[3]) : 1;
						var facePow = match[2] ? -count : count;
						return {
							text: displayFace + (match[2] || "") + (match[3] || ""),
							type: "face",
							face: face,
							wide: isWide,
							pow: facePow,
							twisty: [1, isWide ? 2 : 1, face, facePow]
						};
					}
					// 兜底：`U'2` / `U2'` / `U'3` 一类「撇与次数任意顺序」的面转动记号
					// （旧正则只吃单一后缀；公式反推/压缩后可能出现这种写法）。
					// 只在旧正则失败时生效，既有可识别输入的行为完全不变。
					var orderedToken = (window.FormulaCore && typeof FormulaCore.parseMoveToken === "function")
						? FormulaCore.parseMoveToken(text)
						: null;
					if (orderedToken && /^[urfdlb]$/i.test(orderedToken.face) && orderedToken.count >= 1 && orderedToken.count <= 3) {
						var orderedWide = /[urfdlb]/.test(orderedToken.face);
						var orderedFace = orderedToken.face.toUpperCase();
						var orderedDisplay = orderedWide ? orderedFace.toLowerCase() : orderedFace;
						return {
							text: this.formatToken(orderedDisplay, orderedToken.pow),
							type: "face",
							face: orderedFace,
							wide: orderedWide,
							pow: orderedToken.pow,
							twisty: [1, orderedWide ? 2 : 1, orderedFace, orderedToken.pow]
						};
					}
					// 中层：`M` / `M'` / `M2` / `M'2` / `M2'`。
					// 旧正则只吃单个后缀，`M'2` 会整步解析失败并被静默丢弃，
					// 公式卡片与播放状态因此与公式对不上（OLL 里很常见）。
					match = /^([MES])((?:'2)|(?:2')|'|2|)$/i.exec(text);
					if (match) {
						var slice = match[1].toUpperCase();
						var sliceSuffix = match[2] || "";
						var sliceTimes = /2/.test(sliceSuffix) ? 2 : 1;
						var slicePow = /'/.test(sliceSuffix) ? -1 : 1;
						return {
							text: slice + sliceSuffix,
							type: "slice",
							slice: slice,
							pow: slicePow,
							times: sliceTimes,
							parts: this.expandSliceMoveToken(slice + (slicePow === -1 ? "'" : "")) || []
						};
					}
					match = /^([XYZ])([2']?)$/i.exec(text);
					if (!match) {
						return null;
					}
					var axis = {
						X: "R",
						Y: "U",
						Z: "F"
					}[match[1].toUpperCase()];
					var pow = match[2] === "2" ? 2 : match[2] === "'" ? -1 : 1;
					return {
						text: match[1].toLowerCase() + match[2],
						type: "orientation",
						axis: axis,
						pow: pow,
						twisty: [1, this.cubeDimension, axis, pow]
					};
				},

				mapManualMove: function(move) {
					if (!move) {
						return move;
					}
					if (move.type === "face") {
						var face = this.mapUiFace(move.face);
						if (move.wide) {
							// 宽体（r/u/f/l/d/b）物理上就是「该面 + 中层」一起转，中心随之转动；
							// 与公式摆状态、硬件落账用同一套物理语义（场景面 + wide）。
							return {
								text: move.text,
								type: "face",
								face: face,
								wide: true,
								pow: move.pow,
								twisty: [1, 2, face, move.pow]
							};
						}
						return {
							text: move.text,
							type: "face",
							face: face,
							wide: false,
							pow: move.pow,
							twisty: [1, 1, face, move.pow]
						};
					}
					if (move.type === "orientation") {
						var axis = this.mapUiFace(move.axis);
						return {
							text: move.text,
							type: "orientation",
							axis: axis,
							uiAxis: move.axis,
							pow: move.pow,
							twisty: [1, this.cubeDimension, axis, move.pow]
						};
					}
					return move;
				},

				// 中层动画：twistynnn 播 [2,2,axis,pow] 会把该轴的中心块也一起转走，
				// 面位串的中心块因此变成 DBLUFR 之类，状态与公式对不上。
				// 这里给出「外层组合」版本（M = R L'、E = U D'、S = F' B）用于呈现，
				// 中心块不动；axis/pow 仍按原中层语义保留，供核心转动补偿逻辑使用。
				buildSliceVisualMove: function(move) {
					var parts = this.expandSliceMoveToken(move && move.text);
					if (!parts || parts.length % 3 !== 0) {
						return null;
					}
					var orientation = this.normalizeMove(parts[2]);
					if (!orientation || orientation.type !== "orientation") {
						return null;
					}
					orientation = this.mapManualMove(orientation);
					var outer = [];
					for (var g = 0; g < parts.length / 3; g++) {
						for (var i = 0; i < 2; i++) {
							var m = this.normalizeMove(parts[g * 3 + i]);
							if (!m || m.type !== "face") {
								return null;
							}
							outer.push(this.mapManualMove(m).twisty);
						}
					}
					return {
						text: move.text,
						type: "slice",
						axis: orientation.axis,
						pow: orientation.pow,
						// 元信息：中层语义（补偿逻辑读这个）
						twisty: [2, 2, orientation.axis, orientation.pow],
						// 呈现用：一组外层转动（中心块不动）
						outerMoves: outer
					};
				},

				// 场景中层记号的物理动画：twisty 的 [2,2,轴,份量] 会连中心一起转。
				// 页面实测：S^p = [2,2,F,p]、M^p = [2,2,R,-p]、E^p = [2,2,U,-p]。
				buildSlicePhysicalTwisty: function(sceneToken) {
					var match = /^([MES])(2|')?$/.exec(sceneToken || "");
					if (!match) {
						return null;
					}
					var pow = match[2] === "2" ? 2 : match[2] === "'" ? -1 : 1;
					if (match[1] === "S") {
						return [2, 2, "F", pow];
					}
					if (match[1] === "M") {
						return [2, 2, "R", -pow];
					}
					return [2, 2, "U", -pow];
				},

				// 场景相机正对 +X（红色 R 面），摆出来就是「白顶红前」。
				// 公式字母是用户口径：F = 面前的红面，R = 右边的蓝面，
				// 所以 场景面 = mapUiFace(公式面)；播放、记录、摆状态都按这一套换算。
				// 用恒等映射会把公式里的 F 转到左侧绿面，整题看起来像白顶绿前。
				mapUiFace: function(face) {
					return {
						U: "U",
						R: "B",
						F: "R",
						D: "D",
						L: "F",
						B: "L"
					}[face] || face;
				},

				unmapUiFace: function(face) {
					return {
						U: "U",
						B: "R",
						R: "F",
						D: "D",
						F: "L",
						L: "B"
					}[face] || face;
				},

				applyOrientationMove: function(move, options) {
					options = options || {};
					if (!options.noAnimation) {
						this.twistyScene.addMoves([move.twisty]);
					}
					this.updateOrientation(move.axis, move.pow);
					this.orientationMoves.push(move.text);
				},

				rollView: function(direction) {
					var current = Number(this.elements.cubeStage.dataset.roll || "0");
					current = (current + direction * 90) % 360;
					this.elements.cubeStage.dataset.roll = String(current);
					var inner = this.elements.cubeStage.firstElementChild;
					if (inner) {
						inner.style.transform = "rotate(" + current + "deg)";
						inner.style.transformOrigin = "50% 50%";
					}
				},

				transformCubeMoveFollow: function(move) {
					// 跟随模式：动画与虚拟状态保持蓝牙体帧（陀螺仪四元数承担整体朝向），
					// 记录文本按 gyroRecordM 重映射到当前实际朝向（转体识别的自检链路）
					var recordFace = move.face;
					var sign = 1;
					// 记录帧含未落账中层核心转动的预期修正（与关闭跟随的有效朝向同一口径）
					var recordFrame = this.effectiveRecordFrame();
					if (recordFrame) {
						var vector = this.matrixVectorMultiply(recordFrame, this.faceNormal(move.face));
						var hit = this.faceFromNormal(vector);
						if (!hit) {
							hit = this.faceFromNormal([-vector[0], -vector[1], -vector[2]]);
							sign = -1;
						}
						if (hit) {
							recordFace = hit;
						}
					}
					var uiFace = this.unmapUiFace(recordFace);
					return {
						text: this.formatMoveText(move.wide ? uiFace.toLowerCase() : uiFace, sign * move.pow),
						// 配对/中层文本与关闭跟随同一口径：按记录帧换算后的体帧字母，
						// 中层记录随当前握持朝向走（此前恒用蓝牙原始体帧，转体后与
						// 关闭跟随的记录分叉、也不随朝向变化）
						cubeText: this.formatMoveText(recordFace, sign * move.pow),
						type: "face",
						face: move.face,
						wide: move.wide,
						pow: move.pow,
						twisty: [1, move.wide ? 2 : 1, move.face, move.pow]
					};
				},

				transformCubeMove: function(move) {
					if (!move || move.type !== "face") {
						return move;
					}
					if (this.gyroFollow) {
						return this.transformCubeMoveFollow(move);
					}
					// 有效朝向 = 朝向矩阵 + 未落账中层核心转动的预期修正：
					// 硬件上报滞后于物理动作，快速连续中层期间按预期帧变换，
					// 落账与动画才与手中魔方保持同一坐标系（提交时精确对账）。
					var orientation = this.effectiveOrientationMatrix();
					var targetFace = this.faceFromNormal(this.matrixVectorMultiply(orientation, this.faceNormal(move.face)));
					if (!targetFace) {
						move.cubeText = move.text;
						return move;
					}
					var transformed = this.matrixMultiply(
						this.matrixMultiply(orientation, this.rotationMatrix(move.face, move.pow)),
						this.matrixTranspose(orientation)
					);
					var pows = Math.abs(move.pow) === 2 ? [2] : [move.pow, -move.pow];
					var layerEnd = move.wide ? 2 : 1;
					var uiFace = this.unmapUiFace(targetFace);
					var displayFace = move.wide ? uiFace.toLowerCase() : uiFace;
					for (var i = 0; i < pows.length; i++) {
						if (this.matrixEquals(transformed, this.rotationMatrix(targetFace, pows[i]))) {
							return {
								text: this.formatMoveText(displayFace, pows[i]),
								cubeText: this.formatMoveText(targetFace, pows[i]),
								type: "face",
								face: targetFace,
								wide: move.wide,
								pow: pows[i],
								twisty: [1, layerEnd, targetFace, pows[i]]
							};
						}
					}
					return {
						text: this.formatMoveText(displayFace, move.pow),
						cubeText: this.formatMoveText(targetFace, move.pow),
						type: "face",
						face: targetFace,
						wide: move.wide,
						pow: move.pow,
						twisty: [1, layerEnd, targetFace, move.pow]
					};
				},

				updateOrientation: function(axis, pow) {
					if (!this.orientationMatrix) {
						this.orientationMatrix = this.identityMatrix();
					}
					this.orientationMatrix = this.matrixMultiply(this.rotationMatrix(axis, pow), this.orientationMatrix);
				},

				formatMoveText: function(face, pow) {
					if (!face) return "";
					var abs = Math.abs(pow);
					if (abs === 0 || abs === 4) return "";
					var suffix = abs === 1 ? "" : String(abs);
					return face + (pow < 0 ? "'" : "") + suffix;
				},

				identityMatrix: function() {
					return [
						[1, 0, 0],
						[0, 1, 0],
						[0, 0, 1]
					];
				},

				rotationMatrix: function(face, pow) {
					var base = {
						U: [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
						R: [[1, 0, 0], [0, 0, 1], [0, -1, 0]],
						F: [[0, 1, 0], [-1, 0, 0], [0, 0, 1]],
						D: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
						L: [[1, 0, 0], [0, 0, -1], [0, 1, 0]],
						B: [[0, -1, 0], [1, 0, 0], [0, 0, 1]]
					}[face];
					var turns = ((pow % 4) + 4) % 4;
					var result = this.identityMatrix();
					for (var i = 0; i < turns; i++) {
						result = this.matrixMultiply(result, base);
					}
					return result;
				},

				matrixMultiply: function(a, b) {
					var result = this.identityMatrix();
					for (var row = 0; row < 3; row++) {
						for (var col = 0; col < 3; col++) {
							result[row][col] = a[row][0] * b[0][col] + a[row][1] * b[1][col] + a[row][2] * b[2][col];
						}
					}
					return result;
				},

				matrixTranspose: function(matrix) {
					return [
						[matrix[0][0], matrix[1][0], matrix[2][0]],
						[matrix[0][1], matrix[1][1], matrix[2][1]],
						[matrix[0][2], matrix[1][2], matrix[2][2]]
					];
				},

				faceNormal: function(face) {
					return {
						U: [0, 1, 0],
						R: [1, 0, 0],
						F: [0, 0, 1],
						D: [0, -1, 0],
						L: [-1, 0, 0],
						B: [0, 0, -1]
					}[face];
				},

				faceFromNormal: function(normal) {
					var key = normal.join(",");
					return {
						"0,1,0": "U",
						"1,0,0": "R",
						"0,0,1": "F",
						"0,-1,0": "D",
						"-1,0,0": "L",
						"0,0,-1": "B"
					}[key];
				},

				matrixVectorMultiply: function(matrix, vector) {
					return [
						matrix[0][0] * vector[0] + matrix[0][1] * vector[1] + matrix[0][2] * vector[2],
						matrix[1][0] * vector[0] + matrix[1][1] * vector[1] + matrix[1][2] * vector[2],
						matrix[2][0] * vector[0] + matrix[2][1] * vector[1] + matrix[2][2] * vector[2]
					];
				},

				matrixEquals: function(a, b) {
					for (var row = 0; row < 3; row++) {
						for (var col = 0; col < 3; col++) {
							if (a[row][col] !== b[row][col]) {
								return false;
							}
						}
					}
					return true;
				},

				renderMoves: function() {
					if (!this.elements.moveList) {
						return;
					}
					this.elements.moveList.innerHTML = "";
					var frag = document.createDocumentFragment();
					this.moveHistory.slice(0, 7).forEach(function(item) {
						var chip = document.createElement("span");
						chip.className = "moveChip";
						chip.textContent = item.text;
						frag.appendChild(chip);
					});
					this.elements.moveList.appendChild(frag);
					this.syncMobileMetrics();
				},

				syncMobileMetrics: function() {
					var device = document.getElementById("mobileDeviceName");
					var count = document.getElementById("mobileMoveCount");
					if (device) device.textContent = this.deviceName || "-";
					if (count) count.textContent = String(this.moveCount || 0);
				},

				setDevice: function(name, battery) {
					if (name) {
						this.deviceName = name;
					}
					if (typeof battery === "number") {
						this.batteryLevel = battery;
					}
					var label = this.deviceName || "-";
					if (typeof this.batteryLevel === "number" && this.batteryLevel > 0) {
						label += " · " + this.batteryLevel + "%";
					}
					this.elements.deviceName.textContent = label;
					var mobileDevice = document.getElementById("mobileDeviceName");
					if (mobileDevice) mobileDevice.textContent = label;
					if (this.connected && this.elements.connectBtn) {
						this.setConnectLabel(label);
						this.elements.connectBtn.classList.add("isActive");
					}
					if (this.connected) {
						this.setStatus("connected", "已连接" + (this.deviceName ? " · " + this.deviceName : ""));
					}
				},

				setStatus: function(state, text) {
					this.elements.statusPill.dataset.state = state;
					this.elements.statusPill.textContent = text;
					var effectiveState = state;
					if (this.elements.connectBtn) {
						this.elements.connectBtn.dataset.state = state;
						if (state === "error") {
							var label = this.simplifyError(text);
							if (label === "cancel") {
								effectiveState = "idle";
								this.elements.connectBtn.dataset.state = "idle";
								this.setConnectLabel("连接魔方");
								this.elements.connectBtn.classList.remove("isActive");
							} else {
								this.setConnectLabel(label);
								this.elements.connectBtn.title = text;
								this.elements.connectBtn.classList.remove("isActive");
							}
						} else if (state === "idle") {
							this.setConnectLabel("连接魔方");
							this.elements.connectBtn.classList.remove("isActive");
						}
					}
					document.querySelectorAll("[data-action-panel-toggle]").forEach(function(operation) {
						operation.dataset.state = effectiveState;
						operation.title = text;
					});
				},

				simplifyError: function(text) {
					var t = String(text || "");
					if (/cancel|chooser|用户取消/i.test(t)) return "cancel";
					if (/格式不正确|格式错误|格式非法/.test(t)) return "MAC格式错";
					if (/浏览器不支持|web bluetooth|不支持蓝牙/.test(t)) return "不支持蓝牙";
					if (/蓝牙适配层|适配层未加载/.test(t)) return "蓝牙未就绪";
					if (/mac 地址错误|可能是 mac|解密|校验|verify error|invalid magic|invalid data|invalid axis|crc|wrong key|decrypt/i.test(t)) return "MAC解密错";
					return "连接失败";
				},

				showConnectionError: function(error) {
					var message = String(error && error.message || error || "连接失败");
					this.setStatus("error", message);
					this.log("error", String(error && error.stack || error || message));
					if (!/cancel|chooser|user cancelled|用户取消/i.test(message)) {
						this.showMacHelp("连接失败。如果设备需要解密，MAC 地址错误或浏览器未开启蓝牙广播权限都会导致失败。");
					}
				},

				showMacHelp: function(reason) {
					if (!this.elements.macHelp || !this.elements.macHelpReason) {
						return;
					}
					this.macWarningVisible = true;
					this.elements.macHelp.classList.add("isVisible");
					this.elements.macHelpReason.textContent = reason || "";
				},

				hideMacHelp: function() {
					if (!this.elements.macHelp || !this.elements.macHelpReason) {
						return;
					}
					this.macWarningVisible = false;
					this.elements.macHelp.classList.remove("isVisible");
					this.elements.macHelpReason.textContent = "";
				},

				log: function() {
					var parts = Array.prototype.slice.call(arguments).map(function(item) {
						if (item instanceof DataView) {
							return "[DataView " + item.byteLength + "]";
						}
						if (item && item.buffer instanceof ArrayBuffer && typeof item.byteLength === "number") {
							return "[DataView " + item.byteLength + "]";
						}
						if (typeof item === "object") {
							try {
								return JSON.stringify(item);
							} catch (error) {
								return String(item);
							}
						}
						return String(item);
					});
					var line = "[" + new Date().toLocaleTimeString() + "] " + parts.join(" ");
					var joined = parts.join(" ");
					if (!this.hasValidCubeState && /verify error|invalid magic|invalid data|invalid axis|crc checked error|wrong key|decrypt/i.test(joined)) {
						this.setStatus("error", "可能是 MAC 地址错误");
						this.showMacHelp("收到的数据无法正确解密或校验，MAC 地址可能不正确。");
					}
					var oldLines = this.elements.log.textContent ? this.elements.log.textContent.split("\n") : [];
					oldLines.push(line);
					if (oldLines.length > 90) {
						oldLines = oldLines.slice(oldLines.length - 90);
					}
					this.elements.log.textContent = oldLines.join("\n");
					this.elements.log.scrollTop = this.elements.log.scrollHeight;
					console.log.apply(console, arguments);
				},

				formatTime: function(value) {
					var date = new Date(value);
					return date.toLocaleTimeString([], {
						hour: "2-digit",
						minute: "2-digit",
						second: "2-digit"
					});
				},

				closeInlineExpansion: function(expansion, anchor, onClosed) {
					if (!expansion) { return; }
					expansion.classList.remove("isOpen");
					if (anchor) { anchor.setAttribute("aria-expanded", "false"); }
					setTimeout(function() {
						if (expansion.parentNode) { expansion.remove(); }
						if (typeof onClosed === "function") { onClosed(); }
					}, 260);
				},

				openNoticePrompt: function(options) {
					options = options || {};
					var old = document.querySelector(".appNoticeOverlay");
					if (old) { old.remove(); }
					var overlay = document.createElement("div");
					overlay.className = "appNoticeOverlay";
					overlay.innerHTML = '<section class="appNoticeCard' + (options.warning ? ' isWarning' : '') + '" role="alertdialog" aria-modal="true"><div class="appNoticeIcon" aria-hidden="true"></div><div class="appNoticeContent"><strong class="appNoticeTitle">' + this.escapeHtml(options.title || "请确认") + '</strong><p class="appNoticeMessage">' + this.escapeHtml(options.message || "") + '</p><div class="appNoticeActions"><button class="button secondary appNoticeCancel" type="button">' + this.escapeHtml(options.cancelText || "取消") + '</button><button class="button appNoticeConfirm" type="button">' + this.escapeHtml(options.confirmText || "确认") + '</button></div></div></section>';
					document.body.appendChild(overlay);
					var closed = false;
					var close = function(callback) {
						if (closed) { return; }
						closed = true;
						document.removeEventListener("keydown", onKeyDown, true);
						overlay.classList.remove("isOpen");
						setTimeout(function() {
							if (overlay.parentNode) { overlay.remove(); }
							if (typeof callback === "function") { callback(); }
						}, 180);
					};
					var onKeyDown = function(event) {
						if (event.key === "Escape") { close(options.onCancel); }
					};
					overlay.querySelector(".appNoticeCancel").addEventListener("click", function() { close(options.onCancel); });
					overlay.querySelector(".appNoticeConfirm").addEventListener("click", function() { close(options.onConfirm); });
					overlay.addEventListener("click", function(event) {
						if (event.target === overlay) { close(options.onCancel); }
					});
					document.addEventListener("keydown", onKeyDown, true);
					requestAnimationFrame(function() {
						overlay.classList.add("isOpen");
						overlay.querySelector(".appNoticeConfirm").focus();
					});
					return close;
				},
				showToast: function(message, duration) {
					var el = document.getElementById("toastNotify");
					if (!el) {
						el = document.createElement("div");
						el.id = "toastNotify";
						el.className = "toastNotify";
						document.body.appendChild(el);
					}
					el.textContent = message;
					el.classList.add("isVisible");
					clearTimeout(el._toastTimer);
					el._toastTimer = setTimeout(function() {
						el.classList.remove("isVisible");
					}, duration || 2000);
				}
			};

			window.smartCubeApp = app;
			$(function() {
				app.init();
			});
		})();
