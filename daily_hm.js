/**
 * daily-hm.js
 * Daily HM Input Module (Desktop Keyboard-First Grid, Auto-Propagate & Hybrid CSV Export)
 * Machine Performance System (MPS) v2.0 - PT. KTC Coal Mining & Energy
 * System Architect & Designed by: Adi Pranata
 * Copyright (c) 2026 Adi Pranata. All Rights Reserved.
 */

/* ============================================================================
 * 5. DAILY HM INPUT MODULE (DESKTOP KEYBOARD-FIRST GRID)
 * ============================================================================ */
const InputHmModule = {
  selectedDate: '',
  dayName: '',
  isFriday: false,
  shortcutsBound: false,
  exportMode: 'RANGE',
  activeUnitsForDate: null,
  _loadSeq: 0,
  lastHmMap: {},
  lastHmInfoMap: {},
  breakdownMap: { DAY: {}, NIGHT: {} },
  monthlyStatus: {},
  shifts: {
    DAY: { isWorking: true, standardHours: 10, rainHours: 0 },
    NIGHT: { isWorking: true, standardHours: 10, rainHours: 0 }
  },
  operations: {
    DAY: [],
    NIGHT: []
  },

  normalizeShiftPattern(rawPattern) {
    const sp = String(rawPattern || '').trim().toUpperCase();
    if (sp === '1_SHIFT' || sp === '1 SHIFT' || sp === 'DAY_ONLY' || sp === '1') return '1_SHIFT';
    return '2_SHIFT';
  },

  compareUnitId(a, b) {
    const idA = String(a ?? '').trim();
    const idB = String(b ?? '').trim();
    if (!idA && !idB) return 0;
    if (!idA) return 1;
    if (!idB) return -1;
    return idA.localeCompare(idB, 'en', { numeric: true, sensitivity: 'base' });
  },

  getEffectiveUnitsForSelectedDate() {
    if (Array.isArray(this.activeUnitsForDate)) {
      return this.activeUnitsForDate;
    }
    const selDate = this.selectedDate;
    return (AuthModule.masterData.units || []).filter((u) => {
      if (selDate && u.effectiveDate && selDate < u.effectiveDate) return false;
      return true;
    });
  },

  getUnitMeta(unitId) {
    const uid = String(unitId || '').trim().toLowerCase();
    if (!uid) return null;
    return (
      this.getEffectiveUnitsForSelectedDate().find((u) => u.unitId.toLowerCase() === uid) ||
      (AuthModule.masterData.units || []).find((u) => u.unitId.toLowerCase() === uid) ||
      (AuthModule.masterData.allSiteUnits || []).find((u) => u.unitId.toLowerCase() === uid) ||
      null
    );
  },

  isOneShiftUnit(unitId) {
    const meta = this.getUnitMeta(unitId);
    return meta ? this.normalizeShiftPattern(meta.shiftPattern) === '1_SHIFT' : false;
  },

  formatShortDate(ymd) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}/.test(String(ymd))) return String(ymd || '');
    const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${String(d).padStart(2, '0')} ${months[(m - 1) || 0]} ${y}`;
  },

  init() {
    const picker = document.getElementById('op-date-picker');
    if (picker && !picker.value) {
      picker.value = getTodayWibYMD();
    }
    this.selectedDate = picker ? picker.value : '';

    if (!this.shortcutsBound) {
      this.shortcutsBound = true;
      document.addEventListener('keydown', (e) => {
        if (activeTabId !== 'tab-input-hm') return;
        if (e.altKey && e.key.toLowerCase() === 'w') {
          e.preventDefault();
          this.quickFillBothShifts();
        } else if (e.altKey && e.key.toLowerCase() === 'd') {
          e.preventDefault();
          this.focusFirstInput('DAY');
        } else if (e.altKey && e.key.toLowerCase() === 'n') {
          e.preventDefault();
          this.focusFirstInput('NIGHT');
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          this.saveAll();
        }
      });
    }
  },

  focusFirstInput(shiftName) {
    const endEl = document.getElementById(`hm-end-${shiftName}-0`);
    const unitEl = document.getElementById(`hm-unit-${shiftName}-0`);
    if (endEl) {
      endEl.focus();
      endEl.select();
    } else if (unitEl) {
      unitEl.focus();
    }
  },

  shiftDateBy(deltaDays) {
    const picker = document.getElementById('op-date-picker');
    if (!picker || !picker.value) return;
    picker.value = getWibDateOffsetYMD(deltaDays, picker.value);
    this.loadDate();
  },

  selectCalendarDate(dateYMD) {
    const picker = document.getElementById('op-date-picker');
    if (picker) {
      picker.value = dateYMD;
      this.loadDate();
    }
  },

  async loadDate() {
    this.init();
    const picker = document.getElementById('op-date-picker');
    const dateYMD = picker?.value || this.selectedDate;
    this.selectedDate = dateYMD;
    if (!dateYMD) return;

    const statusMsg = document.getElementById('op-status-msg');
    if (statusMsg) statusMsg.textContent = `Loading operational schedule for ${dateYMD}...`;

    const reqSeq = ++this._loadSeq;
    const res = await callBackendApi('GET_DAILY_OPERATION', {
      site: AuthModule.currentSite,
      date: dateYMD
    });
    if (reqSeq !== this._loadSeq) return;

    if (res.status === 'success') {
      this.dayName = res.dayName || '';
      this.isFriday = Boolean(res.isFriday);
      this.activeUnitsForDate = Array.isArray(res.activeUnits) ? res.activeUnits : null;
      this.lastHmMap = res.lastHmMap || {};
      this.lastHmInfoMap = res.lastHmInfoMap || {};
      this.breakdownMap = res.breakdownMap || { DAY: {}, NIGHT: {} };
      this.monthlyStatus = res.monthlyStatus || {};

      const dl = document.getElementById('datalist-active-units');
      if (dl) {
        dl.innerHTML = [...this.getEffectiveUnitsForSelectedDate()]
          .sort((a, b) => this.compareUnitId(a.unitId, b.unitId))
          .map((u) => {
            const shiftTag = this.normalizeShiftPattern(u.shiftPattern) === '1_SHIFT' ? ' • 1 Shift' : '';
            const catTag = u.category ? ` • ${u.category}` : '';
            return `<option value="${escapeHtml(u.unitId)}">${escapeHtml(u.model)}${escapeHtml(catTag)} (${escapeHtml(u.status)}${shiftTag})</option>`;
          })
          .join('');
      }

      this.shifts = {
        DAY: res.shifts?.DAY || { isWorking: true, standardHours: this.isFriday ? 9 : 10, rainHours: 0 },
        NIGHT: res.shifts?.NIGHT || { isWorking: true, standardHours: 10, rainHours: 0 }
      };

      // Keep empty when no saved rows exist until user clicks Fill Units (W) or Auto-Fill
      this.operations = {
        DAY: (res.operations?.DAY || [])
          .map((r) => ({
            ...r,
            hmReset: String(r.remarks || '').startsWith('HM Reset:'),
            showSettings: false
          }))
          .sort((a, b) => this.compareUnitId(a.unitId, b.unitId)),
        NIGHT: (res.operations?.NIGHT || [])
          .map((r) => ({
            ...r,
            hmReset: String(r.remarks || '').startsWith('HM Reset:'),
            showSettings: false
          }))
          .sort((a, b) => this.compareUnitId(a.unitId, b.unitId))
      };

      this.syncShiftHeaders();
      this.renderCalendarStrip();
      this.renderShiftTable('DAY');
      this.renderShiftTable('NIGHT');
      this.updateLiveSummary();
    } else if (statusMsg) {
      statusMsg.textContent = res.message || 'Failed to load daily operational data.';
    }
  },

  syncShiftHeaders() {
    const friBadge = document.getElementById('op-friday-badge');
    if (friBadge) {
      friBadge.textContent = this.isFriday
        ? 'Friday Schedule: Day 9h + Night 10h = 19h'
        : 'Standard Schedule: Day 10h + Night 10h = 20h';
    }

    ['DAY', 'NIGHT'].forEach((sh) => {
      const lower = sh.toLowerCase();
      const chk = document.getElementById(`chk-${lower}-working`);
      const rainEl = document.getElementById(`rain-${lower}-hours`);
      const maxBadge = document.getElementById(`max-hrs-${lower}`);
      const panel = document.getElementById(`panel-${lower}-shift`);
      const quota = sh === 'DAY' && this.isFriday ? 9 : 10;

      if (chk) chk.checked = Boolean(this.shifts[sh].isWorking);
      if (rainEl) {
        rainEl.value = this.shifts[sh].rainHours || 0;
        rainEl.max = quota;
      }
      if (maxBadge) maxBadge.textContent = `Quota: ${quota}h`;
      if (panel) {
        panel.classList.toggle('opacity-60', !this.shifts[sh].isWorking);
      }
    });
  },

  renderCalendarStrip() {
    const container = document.getElementById('op-monthly-calendar-strip');
    if (!container || !this.selectedDate) return;

    const [yStr, mStr] = this.selectedDate.split('-');
    const year = Number(yStr);
    const month = Number(mStr);
    const daysInMonth = new Date(year, month, 0).getDate();

    const buttons = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const dd = String(d).padStart(2, '0');
      const fullDate = `${yStr}-${mStr}-${dd}`;
      const st = this.monthlyStatus[fullDate] || 'EMPTY';
      const isSelected = fullDate === this.selectedDate;

      let colorCls = 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';
      if (st === 'COMPLETE') {
        colorCls = 'bg-emerald-500 text-white border-emerald-600';
      } else if (st === 'BD_ONLY') {
        colorCls = 'bg-amber-400 text-slate-900 border-amber-500';
      }
      const ringCls = isSelected ? 'ring-2 ring-blue-600 ring-offset-1 font-extrabold' : 'font-semibold';

      buttons.push(
        `<button type="button" onclick="InputHmModule.selectCalendarDate('${fullDate}')" title="${fullDate} (${st})"
          class="w-7 h-7 text-[11px] rounded-md border transition ${colorCls} ${ringCls}">
          ${dd}
        </button>`
      );
    }
    container.innerHTML = buttons.join('');
  },

  toggleShiftWorking(shiftName, isWorking) {
    this.shifts[shiftName].isWorking = Boolean(isWorking);
    this.shifts[shiftName].standardHours = isWorking
      ? (shiftName === 'DAY' && this.isFriday ? 9 : 10)
      : 0;
    this.syncShiftHeaders();
    this.renderShiftTable(shiftName);
    this.updateLiveSummary();
  },

  updateRainHours(shiftName, val) {
    const quota = shiftName === 'DAY' && this.isFriday ? 9 : 10;
    const clean = Math.min(quota, Math.max(0, parseFloat(val) || 0));
    this.shifts[shiftName].rainHours = clean;
    this.updateLiveSummary();
  },

  getExpectedStartHm(shiftName, unitId) {
    const uid = String(unitId || '').trim();
    if (!uid) return null;

    if (shiftName === 'NIGHT') {
      const dayRow = this.operations.DAY.find((r) => String(r.unitId || '').trim() === uid);
      if (dayRow && dayRow.hmEnd !== '' && !isNaN(parseFloat(dayRow.hmEnd))) {
        return parseFloat(dayRow.hmEnd);
      }
    }
    return this.lastHmMap[uid] !== undefined ? Number(this.lastHmMap[uid]) : null;
  },

  quickFillActiveUnits(shiftName, autoFocus = true) {
    if (!this.shifts[shiftName].isWorking) {
      this.toggleShiftWorking(shiftName, true);
    }

    // Only auto-fill units with status 'W' (Working) effective on selectedDate;
    // On NIGHT shift, exclude 1_SHIFT (Day Only) units automatically (can still be added via + Row for overtime)
    const workingUnits = this.getEffectiveUnitsForSelectedDate()
      .filter((u) => {
        if (String(u.status || '').trim().toUpperCase() !== 'W') return false;
        if (shiftName === 'NIGHT' && this.normalizeShiftPattern(u.shiftPattern) === '1_SHIFT') return false;
        return true;
      })
      .sort((a, b) => this.compareUnitId(a.unitId, b.unitId));

    if (workingUnits.length === 0) {
      showToast(
        shiftName === 'NIGHT'
          ? `No 2-Shift Working (W) units found for site ${AuthModule.currentSite} on ${this.selectedDate}. 1-Shift (Day Only) units are excluded from Night auto-fill.`
          : `No Working (W) units found for site ${AuthModule.currentSite} on ${this.selectedDate}. Standby Working (SW) units are excluded from auto-fill.`,
        'warning'
      );
      return;
    }

    const existingMap = {};
    this.operations[shiftName].forEach((r) => {
      if (r.unitId) existingMap[String(r.unitId).trim()] = r;
    });

    this.operations[shiftName] = workingUnits.map((u) => {
      const prev = existingMap[u.unitId];
      const expectedStart = this.getExpectedStartHm(shiftName, u.unitId);
      const hmStart = prev && prev.hmStart !== '' ? prev.hmStart : (expectedStart !== null ? expectedStart : '');
      const hmEnd = prev && prev.hmEnd !== '' ? prev.hmEnd : '';
      const wh = hmStart !== '' && hmEnd !== '' && !isNaN(parseFloat(hmEnd))
        ? Math.max(0, Math.round((parseFloat(hmEnd) - parseFloat(hmStart)) * 100) / 100)
        : 0;

      return {
        unitId: u.unitId,
        model: u.model,
        hmStart: hmStart,
        hmEnd: hmEnd,
        wh: wh,
        remarks: prev?.remarks || '',
        hmReset: prev?.hmReset || false,
        showSettings: false
      };
    });

    this.renderShiftTable(shiftName);
    this.updateLiveSummary();

    if (autoFocus) {
      setTimeout(() => this.focusFirstInput(shiftName), 20);
    }
  },

  quickFillBothShifts() {
    this.quickFillActiveUnits('DAY', false);
    this.quickFillActiveUnits('NIGHT', false);
    setTimeout(() => this.focusFirstInput('DAY'), 20);
    showToast('Populated Working (W) units for Day & Night shifts (1-Shift units excluded from Night auto-fill).', 'info');
  },

  addUnitRow(shiftName, autoFocus = false) {
    if (!this.shifts[shiftName].isWorking) return;
    const idx = this.operations[shiftName].length;
    this.operations[shiftName].push({
      unitId: '',
      model: '',
      hmStart: '',
      hmEnd: '',
      wh: 0,
      remarks: '',
      hmReset: false,
      showSettings: false
    });
    this.renderShiftTable(shiftName);
    this.updateLiveSummary();

    if (autoFocus) {
      setTimeout(() => {
        const el = document.getElementById(`hm-unit-${shiftName}-${idx}`);
        if (el) el.focus();
      }, 20);
    }
  },

  removeUnitRow(shiftName, idx) {
    this.operations[shiftName].splice(idx, 1);
    this.renderShiftTable(shiftName);
    this.updateLiveSummary();
  },

  toggleRowSettings(shiftName, idx) {
    const row = this.operations[shiftName]?.[idx];
    if (!row) return;
    row.showSettings = !row.showSettings;
    this.renderShiftTable(shiftName);
  },

  toggleRowHmReset(shiftName, idx, checked) {
    const row = this.operations[shiftName]?.[idx];
    if (!row) return;
    row.hmReset = Boolean(checked);
    this.renderShiftTable(shiftName);
    this.updateLiveSummary();
  },

  onRowChange(shiftName, idx, field, value) {
    const row = this.operations[shiftName][idx];
    if (!row) return;

    row[field] = value;

    if (field === 'unitId') {
      const cleanId = String(value || '').trim();
      const effectiveList = this.getEffectiveUnitsForSelectedDate();
      const found = effectiveList.find((u) => u.unitId.toLowerCase() === cleanId.toLowerCase()) ||
        (AuthModule.masterData.units || []).find((u) => u.unitId.toLowerCase() === cleanId.toLowerCase());
      if (found) {
        row.unitId = found.unitId;
        row.model = found.model;
      } else {
        row.model = '';
      }

      const expected = this.getExpectedStartHm(shiftName, row.unitId);
      row.hmStart = expected !== null ? expected : '';
      this.renderShiftTable(shiftName);
      this.updateLiveSummary();
      return;
    }

    const start = parseFloat(row.hmStart);
    const end = parseFloat(row.hmEnd);
    row.wh = !isNaN(start) && !isNaN(end) ? Math.round((end - start) * 100) / 100 : 0;

    // Auto-propagate Day End HM to Night Start HM for the same unit (case-insensitive)
    if (shiftName === 'DAY' && field === 'hmEnd' && row.unitId) {
      const uidLower = String(row.unitId).trim().toLowerCase();
      const nightRow = this.operations.NIGHT.find((r) => String(r.unitId || '').trim().toLowerCase() === uidLower);
      if (nightRow) {
        if (!isNaN(end)) {
          nightRow.hmStart = end;
          const nEnd = parseFloat(nightRow.hmEnd);
          nightRow.wh = !isNaN(nEnd) ? Math.round((nEnd - end) * 100) / 100 : 0;
        } else if (String(row.hmEnd ?? '').trim() === '') {
          const expectedNight = this.getExpectedStartHm('NIGHT', nightRow.unitId);
          nightRow.hmStart = expectedNight !== null ? expectedNight : '';
          nightRow.wh = 0;
        }
        this.renderShiftTable('NIGHT');
      }
    }

    this.updateRowVisuals(shiftName, idx);
    this.updateLiveSummary();
  },

  handleRowKeydown(event, shiftName, idx, field) {
    const key = event.key;

    // Shortcut '=' or 'f' on End HM -> Auto-fill full shift minus BD hours
    if (field === 'hmEnd' && (key === '=' || key.toLowerCase() === 'f')) {
      event.preventDefault();
      const row = this.operations[shiftName][idx];
      if (!row) return;

      const maxQuota = shiftName === 'DAY' && this.isFriday ? 9 : 10;
      const isNightOneShift = (shiftName === 'NIGHT' && this.isOneShiftUnit(row.unitId));
      const bdHrs = isNightOneShift ? 0 : (this.breakdownMap[shiftName]?.[row.unitId]?.hours || 0);
      const availQuota = Math.max(0, Math.round((maxQuota - bdHrs) * 100) / 100);
      const startVal = parseFloat(row.hmStart);

      if (!isNaN(startVal)) {
        const autoEnd = Math.round((startVal + availQuota) * 100) / 100;
        const endInput = document.getElementById(`hm-end-${shiftName}-${idx}`);
        if (endInput) endInput.value = autoEnd;
        this.onRowChange(shiftName, idx, 'hmEnd', String(autoEnd));
      }
      this.moveVerticalFocus(shiftName, idx, field, 1);
      return;
    }

    if (key === 'Enter' || key === 'ArrowDown') {
      event.preventDefault();
      this.moveVerticalFocus(shiftName, idx, field, 1);
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      this.moveVerticalFocus(shiftName, idx, field, -1);
    }
  },

  moveVerticalFocus(shiftName, idx, field, dir) {
    const prefix = field === 'unitId' ? 'hm-unit' : field === 'hmStart' ? 'hm-start' : 'hm-end';
    const nextIdx = idx + dir;
    const targetEl = document.getElementById(`${prefix}-${shiftName}-${nextIdx}`);

    if (targetEl) {
      targetEl.focus();
      if (targetEl.select) targetEl.select();
    } else if (dir > 0 && shiftName === 'DAY' && this.operations.NIGHT.length > 0) {
      const nightFirst = document.getElementById(`${prefix}-NIGHT-0`);
      if (nightFirst) {
        nightFirst.focus();
        if (nightFirst.select) nightFirst.select();
      }
    }
  },

  handleGridPaste(event, shiftName, startIdx, startField) {
    const clip = event.clipboardData?.getData('text');
    if (!clip || (!clip.includes('\n') && !clip.includes('\t'))) return;

    event.preventDefault();
    const lines = clip.replace(/\r/g, '').split('\n').filter((l) => l.trim() !== '');
    if (lines.length === 0) return;

    lines.forEach((line, offset) => {
      const rIdx = startIdx + offset;
      while (this.operations[shiftName].length <= rIdx) {
        this.operations[shiftName].push({ unitId: '', model: '', hmStart: '', hmEnd: '', wh: 0, remarks: '', hmReset: false, showSettings: false });
      }
      const cols = line.split('\t').map((c) => c.trim());
      if (cols.length >= 3) {
        this.onRowChange(shiftName, rIdx, 'unitId', cols[0]);
        this.onRowChange(shiftName, rIdx, 'hmStart', cols[1]);
        this.onRowChange(shiftName, rIdx, 'hmEnd', cols[2]);
      } else if (cols.length === 2) {
        this.onRowChange(shiftName, rIdx, 'hmStart', cols[0]);
        this.onRowChange(shiftName, rIdx, 'hmEnd', cols[1]);
      } else if (cols.length === 1) {
        this.onRowChange(shiftName, rIdx, startField, cols[0]);
      }
    });

    this.renderShiftTable(shiftName);
    this.updateLiveSummary();
    showToast(`Pasted ${lines.length} row(s) into ${shiftName} Shift.`, 'success');
  },

  buildRowStatusHtml(shiftName, row, idx) {
    const maxQuota = shiftName === 'DAY' && this.isFriday ? 9 : 10;
    const expectedStart = this.getExpectedStartHm(shiftName, row.unitId);
    const isOneShift = this.isOneShiftUnit(row.unitId);
    const isNightOneShift = (shiftName === 'NIGHT' && isOneShift);
    const bdInfo = (row.unitId && !isNightOneShift) ? this.breakdownMap[shiftName]?.[row.unitId] : null;
    const start = parseFloat(row.hmStart);
    const end = parseFloat(row.hmEnd);

    let lastDateRaw = '';
    if (shiftName === 'NIGHT') {
      const dayRow = this.operations.DAY.find((r) => String(r.unitId || '').trim().toLowerCase() === String(row.unitId || '').trim().toLowerCase());
      if (dayRow && dayRow.hmEnd !== '' && !isNaN(parseFloat(dayRow.hmEnd))) {
        lastDateRaw = this.selectedDate;
      } else if (this.lastHmInfoMap[row.unitId]?.date) {
        lastDateRaw = this.lastHmInfoMap[row.unitId].date;
      }
    } else if (this.lastHmInfoMap[row.unitId]?.date) {
      lastDateRaw = this.lastHmInfoMap[row.unitId].date;
    }
    const lastDateText = lastDateRaw ? this.formatShortDate(lastDateRaw) : 'prior log';

    let isDateSkipped = false;
    if (lastDateRaw && this.selectedDate && lastDateRaw < this.selectedDate) {
      const p1 = lastDateRaw.split('-').map(Number);
      const p2 = this.selectedDate.split('-').map(Number);
      const diffDays = Math.round((new Date(p2[0], p2[1] - 1, p2[2]) - new Date(p1[0], p1[1] - 1, p1[2])) / 86400000);
      if (diffDays > 1) isDateSkipped = true;
    }

    const settingsHtml = row.showSettings
      ? `<div class="mt-1.5 pt-1.5 border-t border-slate-200">
          <label class="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-950 cursor-pointer select-none">
            <input type="checkbox" ${row.hmReset ? 'checked' : ''}
              onchange="InputHmModule.toggleRowHmReset('${shiftName}', ${idx}, this.checked)"
              class="w-3 h-3 text-indigo-600 rounded" />
            <span>Hourmeter Replaced (HM Reset)</span>
          </label>
        </div>`
      : '';

    const badges = [];
    if (isNightOneShift) {
      badges.push(`<span class="inline-block px-1.5 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 font-bold rounded text-[10px]">1-Shift Overtime (Actual +Tcal)</span>`);
    } else if (isOneShift && shiftName === 'DAY') {
      badges.push(`<span class="inline-block px-1.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-200 font-semibold rounded text-[10px]">1 Shift</span>`);
    }

    if (bdInfo && bdInfo.hours > 0) {
      const safeCodes = (bdInfo.codes || []).map((c) => escapeHtml(c)).join('/');
      badges.push(`<span class="px-1.5 py-0.5 bg-rose-100 text-rose-700 font-bold rounded text-[10px]">BD ${Number(bdInfo.hours) || 0}h (${safeCodes})</span>`);
    }

    const gap = (!isNaN(start) && expectedStart !== null)
      ? Math.round((start - expectedStart) * 100) / 100
      : 0;

    if (!isNaN(start) && expectedStart !== null) {
      if (gap < 0 && !row.hmReset) {
        return `<span class="text-[11px] font-bold text-rose-600">Start HM (${start}) &lt; Prev End (${expectedStart})! Click &#9881; if meter replaced.</span>${settingsHtml}`;
      }
      if (row.hmReset) {
        badges.push(`<span class="inline-block px-1.5 py-0.5 bg-indigo-100 text-indigo-800 font-bold rounded text-[10px]">&#128260; HM Reset (from ${expectedStart})</span>`);
      } else if (gap > 0) {
        badges.push(`<span class="inline-block px-1.5 py-0.5 bg-amber-100 text-amber-950 border border-amber-300 font-semibold rounded text-[10px]">&#9888; +${gap.toFixed(1)}h jump vs Prev ${expectedStart} (${lastDateText})</span>`);
      }
    }

    if (!isNaN(start) && !isNaN(end)) {
      const diff = Math.round((end - start) * 100) / 100;
      if (diff < 0) {
        badges.push(`<span class="text-[11px] font-bold text-rose-600">End HM &lt; Start HM!</span>`);
      } else if (diff > maxQuota) {
        badges.push(`<span class="text-[11px] font-bold text-rose-600">Exceeds ${maxQuota}h quota!</span>`);
        if (gap === 0 && expectedStart !== null && !row.hmReset) {
          badges.push(`<span class="inline-block px-1.5 py-0.5 bg-amber-100 text-amber-950 border border-amber-300 font-semibold rounded text-[10px]">&#9888; ${diff.toFixed(1)}h shift WH (Prev ${expectedStart} on ${lastDateText})</span>`);
        }
      } else if (!isNightOneShift) {
        const rem = Math.max(0, Math.round((maxQuota - diff - (bdInfo?.hours || 0)) * 100) / 100);
        badges.push(`<span class="text-[11px] text-slate-500">${rem > 0 ? `Stby ${rem}h` : 'Full'}</span>`);
      }
    } else if (expectedStart !== null && !row.hmReset && gap === 0) {
      if (isDateSkipped) {
        badges.push(`<span class="px-1.5 py-0.5 bg-amber-50 text-amber-900 border border-amber-200 font-semibold rounded text-[10px]">Prev: ${expectedStart} (${lastDateText})</span>`);
      } else {
        badges.push(`<span class="text-[10px] text-blue-600">Prev: ${expectedStart} (${lastDateText})</span>`);
      }
    }

    const baseHtml = badges.length > 0 ? badges.join(' ') : '<span class="text-[11px] text-slate-400">-</span>';
    return `${baseHtml}${settingsHtml}`;
  },

  updateRowVisuals(shiftName, idx) {
    const row = this.operations[shiftName][idx];
    if (!row) return;
    const whCell = document.getElementById(`hm-wh-${shiftName}-${idx}`);
    const statusCell = document.getElementById(`hm-status-${shiftName}-${idx}`);
    const maxQuota = shiftName === 'DAY' && this.isFriday ? 9 : 10;

    if (whCell) {
      const val = Number(row.wh) || 0;
      whCell.textContent = `${val.toFixed(1)}h`;
      whCell.className = val < 0 || val > maxQuota
        ? 'px-2 py-1.5 text-right font-extrabold text-xs text-rose-600'
        : val > 0
        ? 'px-2 py-1.5 text-right font-extrabold text-xs text-emerald-700'
        : 'px-2 py-1.5 text-right font-semibold text-xs text-slate-400';
    }
    if (statusCell) {
      statusCell.innerHTML = this.buildRowStatusHtml(shiftName, row, idx);
    }
  },

  renderShiftTable(shiftName) {
    const tbody = document.getElementById(`tbody-${shiftName.toLowerCase()}-op`);
    if (!tbody) return;

    const list = this.operations[shiftName];
    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="px-4 py-8 text-center text-xs text-slate-400">
            No units populated yet. Click <strong>"Fill Units (W)"</strong> above or <strong>"Auto-Fill Active Units Day &amp; Night (Alt+W)"</strong> to start input.
          </td>
        </tr>`;
      return;
    }

    const maxQuota = shiftName === 'DAY' && this.isFriday ? 9 : 10;

    tbody.innerHTML = list
      .map((row, idx) => {
        const whVal = Number(row.wh) || 0;
        const whCls = whVal < 0 || whVal > maxQuota
          ? 'text-rose-600 font-extrabold'
          : whVal > 0
          ? 'text-emerald-700 font-extrabold'
          : 'text-slate-400 font-semibold';

        return `
          <tr class="border-b border-slate-100 hover:bg-slate-50/90 text-xs">
            <td class="px-2 py-1.5 text-center font-mono text-[11px] text-slate-400">${idx + 1}</td>
            <td class="px-2 py-1.5">
              <input type="text" id="hm-unit-${shiftName}-${idx}" list="datalist-active-units"
                value="${escapeHtml(row.unitId || '')}" placeholder="Unit ID..."
                onchange="InputHmModule.onRowChange('${shiftName}', ${idx}, 'unitId', this.value)"
                onkeydown="InputHmModule.handleRowKeydown(event, '${shiftName}', ${idx}, 'unitId')"
                onpaste="InputHmModule.handleGridPaste(event, '${shiftName}', ${idx}, 'unitId')"
                class="w-full px-2 py-1 text-xs font-bold border border-slate-300 rounded focus:outline-none focus:border-blue-500" />
              <div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(row.model || '-')}${(() => { const m = this.getUnitMeta(row.unitId); return m && m.category ? ' • ' + escapeHtml(m.category) : ''; })()}</div>
            </td>
            <td class="px-2 py-1.5">
              <input type="text" inputmode="decimal" id="hm-start-${shiftName}-${idx}"
                value="${escapeHtml(row.hmStart !== '' && row.hmStart !== undefined && row.hmStart !== null ? row.hmStart : '')}" placeholder="0.0"
                oninput="InputHmModule.onRowChange('${shiftName}', ${idx}, 'hmStart', this.value)"
                onkeydown="InputHmModule.handleRowKeydown(event, '${shiftName}', ${idx}, 'hmStart')"
                onpaste="InputHmModule.handleGridPaste(event, '${shiftName}', ${idx}, 'hmStart')"
                class="w-full px-2 py-1 text-xs font-mono text-right border border-slate-300 rounded focus:outline-none focus:border-blue-500" />
            </td>
            <td class="px-2 py-1.5">
              <input type="text" inputmode="decimal" id="hm-end-${shiftName}-${idx}"
                value="${escapeHtml(row.hmEnd !== '' && row.hmEnd !== undefined && row.hmEnd !== null ? row.hmEnd : '')}" placeholder="="
                oninput="InputHmModule.onRowChange('${shiftName}', ${idx}, 'hmEnd', this.value)"
                onkeydown="InputHmModule.handleRowKeydown(event, '${shiftName}', ${idx}, 'hmEnd')"
                onpaste="InputHmModule.handleGridPaste(event, '${shiftName}', ${idx}, 'hmEnd')"
                class="w-full px-2 py-1 text-xs font-mono font-bold text-right border border-blue-300 bg-blue-50/30 rounded focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </td>
            <td id="hm-wh-${shiftName}-${idx}" class="px-2 py-1.5 text-right text-xs ${whCls}">
              ${whVal.toFixed(1)}h
            </td>
            <td id="hm-status-${shiftName}-${idx}" class="px-2 py-1.5">
              ${this.buildRowStatusHtml(shiftName, row, idx)}
            </td>
            <td class="px-2 py-1.5 text-center whitespace-nowrap">
              <button type="button" tabindex="-1" onclick="InputHmModule.toggleRowSettings('${shiftName}', ${idx})"
                title="Hourmeter Settings (HM Reset)"
                class="${row.hmReset ? 'text-indigo-700 bg-indigo-100' : 'text-slate-400 hover:text-slate-700'} px-1 py-0.5 rounded transition">
                &#9881;
              </button>
              <button type="button" tabindex="-1" onclick="InputHmModule.removeUnitRow('${shiftName}', ${idx})"
                title="Remove Row" class="text-slate-400 hover:text-rose-600 font-bold px-1 py-0.5 rounded">
                &times;
              </button>
            </td>
          </tr>`;
      })
      .join('');
  },

  updateLiveSummary() {
    const effectiveList = this.getEffectiveUnitsForSelectedDate();
    const activeCount = effectiveList.length;
    const oneShiftCount = effectiveList.filter((u) => this.normalizeShiftPattern(u.shiftPattern) === '1_SHIFT').length;
    const twoShiftCount = activeCount - oneShiftCount;

    const sumWh = (list) => list.reduce((acc, r) => acc + Math.max(0, Number(r.wh) || 0), 0);
    const dayWh = this.shifts.DAY.isWorking ? sumWh(this.operations.DAY) : 0;
    const nightWh = this.shifts.NIGHT.isWorking ? sumWh(this.operations.NIGHT) : 0;
    const totWh = dayWh + nightWh;
    const rainPop = ((this.shifts.DAY.isWorking ? Number(this.shifts.DAY.rainHours) || 0 : 0) * activeCount) +
      ((this.shifts.NIGHT.isWorking ? Number(this.shifts.NIGHT.rainHours) || 0 : 0) * twoShiftCount);

    const summaryEl = document.getElementById('op-live-summary');
    const statusEl = document.getElementById('op-status-msg');
    if (summaryEl) {
      const popDetail = oneShiftCount > 0 ? ` (${twoShiftCount} x 2-Shift, ${oneShiftCount} x 1-Shift)` : '';
      summaryEl.textContent = `On-Hired Population: ${activeCount} Units${popDetail} | Day WH: ${dayWh.toFixed(1)}h | Night WH: ${nightWh.toFixed(1)}h | Total WH: ${totWh.toFixed(1)}h | Est. Fleet Rain: ${rainPop.toFixed(1)}h`;
    }
    if (statusEl && this.selectedDate) {
      const hasRows = this.operations.DAY.length > 0 || this.operations.NIGHT.length > 0;
      statusEl.textContent = hasRows
        ? `Editing ${this.selectedDate} (${this.dayName}). Blank End HM rows are skipped. Press Ctrl+S to save.`
        : `Date ${this.selectedDate} (${this.dayName}) is empty. Click "Fill Units (W)" or "Auto-Fill Active Units Day & Night (Alt+W)" to populate fleet.`;
    }
  },

  openExportModal() {
    this.init();
    const modal = document.getElementById('modal-hm-export');
    const siteLabel = document.getElementById('hm-export-site-label');
    const startInput = document.getElementById('hm-export-start-date');
    const endInput = document.getElementById('hm-export-end-date');
    const monthInput = document.getElementById('hm-export-month');

    const fallbackDate = getTodayWibYMD();
    const baseDate = this.selectedDate || fallbackDate;

    if (siteLabel) siteLabel.textContent = AuthModule.currentSite;
    if (startInput) startInput.value = baseDate;
    if (endInput) endInput.value = baseDate;
    if (monthInput) monthInput.value = baseDate.slice(0, 7);

    this.onExportModeChange('RANGE');
    modal?.classList.remove('hidden');
  },

  closeExportModal() {
    document.getElementById('modal-hm-export')?.classList.add('hidden');
  },

  onExportModeChange(mode) {
    const cleanMode = mode === 'MONTH' ? 'MONTH' : 'RANGE';
    this.exportMode = cleanMode;

    const radioRange = document.getElementById('hm-export-mode-range');
    const radioMonth = document.getElementById('hm-export-mode-month');
    const cardRange = document.getElementById('hm-export-card-range');
    const cardMonth = document.getElementById('hm-export-card-month');

    if (radioRange) radioRange.checked = cleanMode === 'RANGE';
    if (radioMonth) radioMonth.checked = cleanMode === 'MONTH';

    const activeCardCls = 'p-3.5 rounded-xl border-2 border-emerald-600 bg-emerald-50/40 space-y-3 cursor-pointer transition';
    const inactiveCardCls = 'p-3.5 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 space-y-3 cursor-pointer transition';

    if (cardRange) cardRange.className = cleanMode === 'RANGE' ? activeCardCls : inactiveCardCls;
    if (cardMonth) cardMonth.className = cleanMode === 'MONTH' ? activeCardCls : inactiveCardCls;
  },

  exportCsv() {
    this.openExportModal();
  },

  async submitExportCsv() {
    const mode = this.exportMode || (document.getElementById('hm-export-mode-month')?.checked ? 'MONTH' : 'RANGE');
    const startDate = document.getElementById('hm-export-start-date')?.value || '';
    const endDate = document.getElementById('hm-export-end-date')?.value || '';
    const monthVal = document.getElementById('hm-export-month')?.value || '';

    if (mode === 'RANGE') {
      if (!startDate || !endDate) {
        showToast('Please select both From Date and To Date.', 'warning');
        return;
      }
      if (startDate > endDate) {
        showToast('From Date cannot be later than To Date.', 'error');
        return;
      }
    } else if (!monthVal) {
      showToast('Please select a Month Period.', 'warning');
      return;
    }

    const btn = document.getElementById('btn-confirm-hm-export');
    const defaultBtnHtml = '<span>Download CSV</span>';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = `
        <svg class="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
        </svg>
        <span>Fetching from Database...</span>`;
    }

    const res = await callBackendApi('EXPORT_OPERATION_LOGS', {
      site: AuthModule.currentSite,
      mode: mode,
      startDate: startDate,
      endDate: endDate,
      month: monthVal
    });

    if (btn) {
      btn.disabled = false;
      btn.innerHTML = defaultBtnHtml;
    }

    if (res.status !== 'success') {
      showToast(res.message || 'Failed to export operational HM logs.', 'error');
      return;
    }

    const records = res.rows || [];
    if (records.length === 0) {
      showToast(
        mode === 'MONTH'
          ? `No saved operational HM records found in database for ${AuthModule.currentSite} (${monthVal}).`
          : `No saved operational HM records found in database for ${AuthModule.currentSite} (${startDate} to ${endDate}).`,
        'warning'
      );
      return;
    }

    const headers = ['Site', 'Date', 'Shift', 'Unit_ID', 'Model', 'Start_HM', 'End_HM', 'Working_Hours'];
    const csvRows = records.map((r) => [
      r.site || AuthModule.currentSite,
      r.date || '',
      r.shift || '',
      r.unitId || '',
      r.model || '',
      r.hmStart !== undefined && r.hmStart !== '' ? r.hmStart : 0,
      r.hmEnd !== undefined && r.hmEnd !== '' ? r.hmEnd : 0,
      (Number(r.wh) || 0).toFixed(2)
    ]);

    const filename = mode === 'MONTH'
      ? `MPS_Monthly_HM_${AuthModule.currentSite}_${monthVal}.csv`
      : startDate === endDate
      ? `MPS_Daily_HM_${AuthModule.currentSite}_${startDate}.csv`
      : `MPS_Daily_HM_${AuthModule.currentSite}_${startDate}_to_${endDate}.csv`;

    downloadCsvFile(filename, headers, csvRows);
    this.closeExportModal();
    showToast(`Exported ${records.length} saved HM record(s) to ${filename}.`, 'success');
  },

  async saveAll() {
    const btn = document.getElementById('btn-save-op');
    if (!this.selectedDate) {
      showToast('Please select an operational date first.', 'warning');
      return;
    }

    const filteredOps = { DAY: [], NIGHT: [] };

    for (const sh of ['DAY', 'NIGHT']) {
      if (!this.shifts[sh].isWorking) continue;
      const maxQuota = sh === 'DAY' && this.isFriday ? 9 : 10;
      const seen = {};

      for (const row of this.operations[sh]) {
        const uid = String(row.unitId || '').trim();
        const endRaw = String(row.hmEnd ?? '').trim();
        if (!uid || endRaw === '') continue;

        const uidKey = uid.toUpperCase();
        if (seen[uidKey]) {
          showToast(`Duplicate Unit ${uid} detected in ${sh} Shift.`, 'error');
          return;
        }
        seen[uidKey] = true;

        const start = parseFloat(row.hmStart);
        const end = parseFloat(endRaw);
        if (isNaN(start) || isNaN(end) || end < start) {
          showToast(`Invalid HM values for unit ${uid} (${sh} Shift).`, 'error');
          return;
        }

        const expected = this.getExpectedStartHm(sh, uid);
        if (expected !== null) {
          const gap = Math.round((start - expected) * 100) / 100;
          if (gap < 0 && !row.hmReset) {
            showToast(`Start HM for ${uid} (${start}) cannot be less than previous End HM (${expected}). Click ⚙️ on that row if meter was replaced.`, 'error');
            return;
          }
        }

        const wh = Math.round((end - start) * 100) / 100;
        if (wh > maxQuota) {
          showToast(`WH for ${uid} (${wh}h) exceeds ${sh} Shift quota (${maxQuota}h).`, 'error');
          return;
        }

        let finalRemarks = String(row.remarks || '').trim();
        if (row.hmReset) {
          const resetTag = `HM Reset: ${expected !== null ? expected : '-'} -> ${start}`;
          finalRemarks = finalRemarks.startsWith('HM Reset:') ? finalRemarks : resetTag;
        }

        filteredOps[sh].push({
          unitId: uid,
          model: row.model || '',
          hmStart: start,
          hmEnd: end,
          wh: wh,
          remarks: finalRemarks
        });
      }
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Saving & Recalculating KPI...';
    }

    const res = await callBackendApi('SAVE_DAILY_OPERATION', {
      site: AuthModule.currentSite,
      date: this.selectedDate,
      shifts: this.shifts,
      operations: filteredOps
    });

    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Save Daily Operational Data (Ctrl+S)';
    }

    if (res.status === 'success') {
      showToast(res.message, 'success');
      await this.loadDate();
    } else {
      showToast(res.message || 'Failed to save daily operational data.', 'error');
    }
  }
};
