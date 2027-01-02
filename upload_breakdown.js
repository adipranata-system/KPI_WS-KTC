/**
 * upload-breakdown.js
 * Upload Breakdown Report Module (Drag & Drop Excel Parser, Cross-Day Slicer & Batch Uploader)
 * Machine Performance System (MPS) v2.0 - PT. KTC Coal Mining & Energy
 * System Architect & Designed by: Adi Pranata
 * Copyright (c) 2026 Adi Pranata. All Rights Reserved.
 */

/* ============================================================================
 * 4. UPLOAD BREAKDOWN REPORT MODULE (DRAG & DROP, SHEET SELECT & DIAGNOSTICS)
 * ============================================================================ */
const UploadExcelModule = {
  workbook: null,
  parsedRows: [],
  cachedMatrix: null,
  showAllRows: false,
  diagnostics: {
    totalDataRows: 0,
    unmatchedUnits: [],
    excludedByPrevMonth: 0,
    excludedByDate: 0,
    excludedByEffectiveDate: 0,
    effectiveDateUnits: []
  },

  resetForm() {
    this.workbook = null;
    this.parsedRows = [];
    this.cachedMatrix = null;
    this.showAllRows = false;
    this.diagnostics = {
      totalDataRows: 0,
      unmatchedUnits: [],
      excludedByPrevMonth: 0,
      excludedByDate: 0,
      excludedByEffectiveDate: 0,
      effectiveDateUnits: [],
      incompleteReadyRows: []
    };

    const fileInput = document.getElementById('excel-file-input');
    const sheetSelect = document.getElementById('excel-sheet-select');
    const fromInput = document.getElementById('excel-filter-from');
    const toInput = document.getElementById('excel-filter-to');
    const searchInput = document.getElementById('excel-preview-search');
    const dropTitle = document.getElementById('excel-drop-title');
    const fileMeta = document.getElementById('excel-file-meta');
    const diagBox = document.getElementById('excel-diagnostic-box');
    const cards = document.getElementById('excel-summary-cards');
    const progressWrap = document.getElementById('excel-progress-wrap');
    const btnUpload = document.getElementById('btn-submit-excel');
    const statusBox = document.getElementById('upload-status-msg');

    if (fileInput) fileInput.value = '';
    if (sheetSelect) {
      sheetSelect.innerHTML = '<option value="">-- Load Excel File First --</option>';
      sheetSelect.disabled = true;
    }
    if (fromInput) fromInput.value = '';
    if (toInput) toInput.value = '';
    if (searchInput) searchInput.value = '';
    if (dropTitle) {
      dropTitle.textContent = 'Click to browse or drag & drop Daily Report Machine (.xlsx / .xls) here';
    }
    if (fileMeta) {
      fileMeta.textContent = 'Supports multi-sheet Excel workbooks • Automatically detects "Daily Report Machine" tab';
    }
    if (diagBox) diagBox.classList.add('hidden');
    if (cards) cards.classList.add('hidden');
    if (progressWrap) progressWrap.classList.add('hidden');
    if (btnUpload) {
      btnUpload.disabled = true;
      btnUpload.textContent = 'Upload to Database';
    }
    if (statusBox) {
      statusBox.textContent = 'Select or drop a Daily Machine Report file to begin.';
      statusBox.className = 'text-sm text-slate-500';
    }
    this.renderPreviewTable();
  },

  handleDragOver(event) {
    event.preventDefault();
    event.stopPropagation();
    const zone = document.getElementById('excel-drop-zone');
    if (zone) {
      zone.classList.add('border-blue-600', 'bg-blue-50/70');
    }
  },

  handleDragLeave(event) {
    event.preventDefault();
    event.stopPropagation();
    const zone = document.getElementById('excel-drop-zone');
    if (zone) {
      zone.classList.remove('border-blue-600', 'bg-blue-50/70');
    }
  },

  handleDrop(event) {
    event.preventDefault();
    event.stopPropagation();
    const zone = document.getElementById('excel-drop-zone');
    if (zone) {
      zone.classList.remove('border-blue-600', 'bg-blue-50/70');
    }
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.processFile(files[0]);
    }
  },

  handleFileSelect(event) {
    const file = event.target?.files?.[0];
    if (file) {
      this.processFile(file);
    }
  },

  processFile(file) {
    const statusBox = document.getElementById('upload-status-msg');
    const dropTitle = document.getElementById('excel-drop-title');
    const fileMeta = document.getElementById('excel-file-meta');
    const sheetSelect = document.getElementById('excel-sheet-select');
    const btnUpload = document.getElementById('btn-submit-excel');

    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      showToast('Please select a valid Excel file (.xlsx or .xls).', 'error');
      return;
    }

    if (typeof XLSX === 'undefined') {
      if (statusBox) {
        statusBox.textContent = 'Error: Spreadsheet parser module is not loaded.';
        statusBox.className = 'text-sm text-rose-600 font-semibold';
      }
      return;
    }

    const sizeKb = (file.size / 1024).toFixed(1);
    if (dropTitle) dropTitle.textContent = `Loaded File: ${file.name}`;
    if (fileMeta) fileMeta.textContent = `File Size: ${sizeKb} KB • Reading worksheets...`;
    if (statusBox) {
      statusBox.textContent = `Parsing "${file.name}"...`;
      statusBox.className = 'text-sm text-blue-600 font-medium';
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        this.workbook = XLSX.read(data, { type: 'array', cellDates: true });

        const names = this.workbook.SheetNames || [];
        if (names.length === 0) {
          throw new Error('No worksheets found inside this Excel file.');
        }

        const defaultSheet = names.includes('Daily Report Machine')
          ? 'Daily Report Machine'
          : names[0];

        if (sheetSelect) {
          sheetSelect.innerHTML = names
            .map((n) => `<option value="${escapeHtml(n)}" ${n === defaultSheet ? 'selected' : ''}>${escapeHtml(n)}</option>`)
            .join('');
          sheetSelect.disabled = false;
        }

        if (fileMeta) {
          fileMeta.textContent = `File Size: ${sizeKb} KB • ${names.length} Worksheet(s) detected`;
        }

        this.onSheetChange(defaultSheet);
      } catch (err) {
        if (statusBox) {
          statusBox.textContent = 'Failed to parse report file: ' + err.message;
          statusBox.className = 'text-sm text-rose-600 font-semibold';
        }
        if (btnUpload) btnUpload.disabled = true;
      }
    };
    reader.readAsArrayBuffer(file);
  },

  onSheetChange(sheetName) {
    if (!this.workbook || !sheetName) return;
    const worksheet = this.workbook.Sheets[sheetName];
    if (!worksheet) return;

    this.cachedMatrix = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null });
    this.reprocessCachedSheet();
  },

  reprocessCachedSheet() {
    if (!this.cachedMatrix) return;
    const statusBox = document.getElementById('upload-status-msg');
    const btnUpload = document.getElementById('btn-submit-excel');

    try {
      this.extractBreakdownRows(this.cachedMatrix);
      this.updateSummaryCards();
      this.renderDiagnostics();
      this.renderPreviewTable();

      if (this.diagnostics.incompleteReadyRows.length > 0) {
        if (statusBox) {
          statusBox.textContent = `Upload blocked: ${this.diagnostics.incompleteReadyRows.length} row(s) have incomplete Finish Date / Time OUT. Please complete both columns in Excel.`;
          statusBox.className = 'text-sm text-rose-600 font-semibold';
        }
        if (btnUpload) btnUpload.disabled = true;
      } else if (this.parsedRows.length > 0) {
        if (statusBox) {
          statusBox.textContent = `Parsed ${this.parsedRows.length} valid daily breakdown segments for site ${AuthModule.currentSite}. Ready to upload.`;
          statusBox.className = 'text-sm text-emerald-600 font-semibold';
        }
        if (btnUpload) btnUpload.disabled = false;
      } else {
        if (statusBox) {
          statusBox.textContent = `No breakdown rows matched active units / date filter in site ${AuthModule.currentSite}.`;
          statusBox.className = 'text-sm text-amber-600 font-semibold';
        }
        if (btnUpload) btnUpload.disabled = true;
      }
    } catch (err) {
      if (statusBox) {
        statusBox.textContent = 'Sheet structure error: ' + err.message;
        statusBox.className = 'text-sm text-rose-600 font-semibold';
      }
      if (btnUpload) btnUpload.disabled = true;
    }
  },

  extractBreakdownRows(matrix) {
    this.parsedRows = [];
    this.diagnostics = {
      totalDataRows: 0,
      unmatchedUnits: [],
      excludedByPrevMonth: 0,
      excludedByDate: 0,
      excludedByEffectiveDate: 0,
      effectiveDateUnits: [],
      incompleteReadyRows: []
    };
    if (!matrix || matrix.length < 2) return;

    let headerRowIdx = -1;
    let colIdx = {};

    for (let r = 0; r < Math.min(25, matrix.length); r++) {
      const row = matrix[r];
      if (!row) continue;
      const normalized = row.map((cell) => String(cell || '').trim().toLowerCase());
      const unitCol = normalized.findIndex((h) => h === 'unit' || h === 'unit id' || h === 'unit no' || h === 'cn');
      const inCol = normalized.findIndex((h) => h === 'in' || h === 'time in');
      if (unitCol !== -1 && inCol !== -1) {
        headerRowIdx = r;
        colIdx = {
          tanggal: normalized.findIndex((h) => h.startsWith('tanggal') || h === 'date'),
          wo: normalized.indexOf('wo'),
          unit: unitCol,
          model: normalized.indexOf('model'),
          location: normalized.indexOf('location'),
          code: normalized.indexOf('code'),
          problem: normalized.indexOf('problem'),
          finishDate: normalized.findIndex((h) => h.includes('finis') || h.includes('finish')),
          timeIn: inCol,
          timeOut: normalized.findIndex((h) => h === 'out' || h === 'time out'),
          codeComp: normalized.findIndex((h) => h.includes('code component'))
        };
        break;
      }
    }

    if (headerRowIdx === -1) {
      throw new Error('Required columns "Unit" and "IN" were not found in the selected worksheet.');
    }

    const normId = (s) => String(s || '').trim().toUpperCase().replace(/[\s\-_]+/g, '');
    const validUnitMap = {};
    (AuthModule.masterData.units || []).forEach((u) => {
      validUnitMap[normId(u.unitId)] = {
        exactId: u.unitId,
        model: u.model,
        effectiveDate: u.effectiveDate || ''
      };
    });

    const unmatchedSet = new Set();
    const effSkippedSet = new Set();
    const parsedMap = {};
    const filterFrom = document.getElementById('excel-filter-from')?.value || '';
    const filterTo = document.getElementById('excel-filter-to')?.value || '';
    const todayYMD = getTodayWibYMD();
    const curY = Number(todayYMD.slice(0, 4));
    const curM = Number(todayYMD.slice(5, 7));
    const dayOfMonth = Number(todayYMD.slice(8, 10));
    const session = typeof getUserSession === 'function' ? getUserSession() : null;
    const isSuperadmin = String(session?.roleLevel || session?.role || '').trim().toUpperCase().includes('SUPERADMIN');
    let currentMonthStart = `${todayYMD.slice(0, 7)}-01`;
    if (isSuperadmin) {
      currentMonthStart = '1900-01-01';
    } else if (dayOfMonth <= 5) {
      const prevDate = new Date(Date.UTC(curY, curM - 2, 1));
      const prevYM = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(2, '0')}`;
      currentMonthStart = `${prevYM}-01`;
    }

    for (let r = headerRowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r];
      if (!row) continue;

      const rawUnit = String(row[colIdx.unit] || '').trim();
      const startDate = this.formatExcelDate(row[colIdx.tanggal]);
      const timeIn = this.formatExcelTime(row[colIdx.timeIn]);
      if (!rawUnit || !startDate || !timeIn) continue;

      this.diagnostics.totalDataRows += 1;

      const matchedUnit = validUnitMap[normId(rawUnit)];
      if (!matchedUnit) {
        unmatchedSet.add(rawUnit.toUpperCase());
        continue;
      }

      const unitId = matchedUnit.exactId;
      const rawFinishDate = colIdx.finishDate !== -1 ? this.formatExcelDate(row[colIdx.finishDate]) : '';
      const rawTimeOut = colIdx.timeOut !== -1 ? this.formatExcelTime(row[colIdx.timeOut]) : '';

      if ((rawFinishDate && !rawTimeOut) || (!rawFinishDate && rawTimeOut)) {
        const inDateRange = startDate >= currentMonthStart &&
          (!filterFrom || startDate >= filterFrom) &&
          (!filterTo || startDate <= filterTo);
        if (inDateRange) {
          this.diagnostics.incompleteReadyRows.push({
            rowNum: r + 1,
            unitId: unitId,
            startDate: startDate,
            missing: !rawFinishDate ? 'Finish Date' : 'Time OUT'
          });
        }
      }

      const isReady = Boolean(rawFinishDate && rawTimeOut);
      const endDate = rawFinishDate || todayYMD;

      const model = (colIdx.model !== -1 ? String(row[colIdx.model] || '').trim() : '') || matchedUnit.model;
      const wo = colIdx.wo !== -1 ? String(row[colIdx.wo] || '').trim() : '';
      const location = colIdx.location !== -1 ? String(row[colIdx.location] || '').trim() : '';
      const code = colIdx.code !== -1 ? String(row[colIdx.code] || 'USCH').trim().toUpperCase() : 'USCH';
      const problem = colIdx.problem !== -1 ? String(row[colIdx.problem] || '').trim() : '';
      const codeComponent = colIdx.codeComp !== -1 ? String(row[colIdx.codeComp] || '').trim().toUpperCase() : '';

      const segments = this.splitDailySegments(startDate, timeIn, endDate, rawTimeOut, isReady);
      let keptForIncident = 0;
      segments.forEach((seg) => {
        // Proteksi Tutup Buku Bulan Lalu: Lewati segmen pada bulan sebelumnya
        if (seg.date < currentMonthStart) {
          this.diagnostics.excludedByPrevMonth += 1;
          return;
        }

        if ((filterFrom && seg.date < filterFrom) || (filterTo && seg.date > filterTo)) {
          this.diagnostics.excludedByDate += 1;
          return;
        }

        if (matchedUnit.effectiveDate && seg.date < matchedUnit.effectiveDate) {
          this.diagnostics.excludedByEffectiveDate += 1;
          effSkippedSet.add(`${unitId} (Eff. ${matchedUnit.effectiveDate})`);
          return;
        }

        const bdKey = `${seg.date}_${unitId}_${seg.timeIn}`;
        const existing = parsedMap[bdKey];
        if (existing) {
          if (problem && !existing.problem.toLowerCase().includes(problem.toLowerCase())) {
            existing.problem = existing.problem ? `${existing.problem}; ${problem}` : problem;
          }
          if (!existing.wo && wo) existing.wo = wo;
          if (!existing.location && location) existing.location = location;
          if (!existing.codeComponent && codeComponent) existing.codeComponent = codeComponent;
          if (['USCH', 'ACD'].includes(code) && !['USCH', 'ACD'].includes(existing.code)) {
            existing.code = code;
          }
          if (!seg.finishDate || !seg.timeOut) {
            existing.finishDate = '';
            existing.timeOut = '';
          } else if (existing.finishDate && seg.timeOut > existing.timeOut) {
            existing.timeOut = seg.timeOut;
          }
          existing.pureHours = Math.max(Number(existing.pureHours) || 0, Number(seg.pureHours) || 0);
        } else {
          parsedMap[bdKey] = {
            startDate: seg.date,
            wo: wo,
            unitId: unitId,
            model: model,
            location: location,
            code: code,
            problem: problem,
            finishDate: seg.finishDate,
            timeIn: seg.timeIn,
            timeOut: seg.timeOut,
            pureHours: seg.pureHours,
            codeComponent: codeComponent,
            isCarryOver: keptForIncident > 0 && Boolean(seg.isCarryOver)
          };
        }
        keptForIncident += 1;
      });
    }

    this.parsedRows = Object.values(parsedMap);

    this.diagnostics.unmatchedUnits = Array.from(unmatchedSet).sort();
    this.diagnostics.effectiveDateUnits = Array.from(effSkippedSet).sort();
  },

  renderDiagnostics() {
    const diagBox = document.getElementById('excel-diagnostic-box');
    const diagTitle = document.getElementById('excel-diag-title');
    const diagBody = document.getElementById('excel-diag-body');
    if (!diagBox || !diagTitle || !diagBody) return;

    const { totalDataRows, unmatchedUnits, excludedByPrevMonth, excludedByDate, excludedByEffectiveDate, effectiveDateUnits, incompleteReadyRows } = this.diagnostics;

    if ((incompleteReadyRows && incompleteReadyRows.length > 0) || unmatchedUnits.length > 0 || excludedByPrevMonth > 0 || excludedByEffectiveDate > 0 || (totalDataRows > 0 && this.parsedRows.length === 0)) {
      diagBox.classList.remove('hidden');
      diagTitle.textContent = (incompleteReadyRows && incompleteReadyRows.length > 0)
        ? `Upload Blocked: Incomplete Finish Date / Time OUT (${incompleteReadyRows.length} Row(s))`
        : `Workbook Parsing Summary (${totalDataRows} Data Rows Scanned)`;
      const msgs = [];
      if (incompleteReadyRows && incompleteReadyRows.length > 0) {
        const incList = incompleteReadyRows
          .slice(0, 10)
          .map((x) => `Row ${x.rowNum} (${x.unitId} @ ${x.startDate}: missing ${x.missing})`)
          .join(', ');
        const moreInc = incompleteReadyRows.length > 10 ? ` (+${incompleteReadyRows.length - 10} more)` : '';
        msgs.push(`ERROR — Complete both Finish Date and Time OUT (or leave both blank if unit is still Breakdown): ${incList}${moreInc}.`);
      }
      if (excludedByPrevMonth > 0) {
        msgs.push(`Protected ${excludedByPrevMonth} prior-month segment(s) from modification (historical month lock).`);
      }
      if (unmatchedUnits.length > 0) {
        const previewList = unmatchedUnits.slice(0, 12).join(', ');
        const more = unmatchedUnits.length > 12 ? ` (+${unmatchedUnits.length - 12} more)` : '';
        msgs.push(`Skipped ${unmatchedUnits.length} Unit ID(s) not active in site ${AuthModule.currentSite} (check Unit Population or selected Site): ${previewList}${more}.`);
      }
      if (excludedByEffectiveDate > 0) {
        const effList = (effectiveDateUnits || []).join(', ');
        msgs.push(`Skipped ${excludedByEffectiveDate} daily segment(s) prior to unit On-Hired Effective Date: ${effList}. Only segments on or after the Effective Date are included.`);
      }
      if (excludedByDate > 0) {
        msgs.push(`${excludedByDate} daily segment(s) excluded by the From/To Date filter.`);
      }
      diagBody.textContent = msgs.join(' ');
    } else {
      diagBox.classList.add('hidden');
    }
  },

  splitDailySegments(startYMD, timeIn, endYMD, timeOut, isReady) {
    const toMs = (ymd, hm) => {
      const isoMs = new Date(`${ymd}T${hm || '00:00'}:00+07:00`).getTime();
      if (!isNaN(isoMs)) return isoMs;
      const dp = ymd.split('-').map(Number);
      const tp = (hm || '00:00').split(':').map(Number);
      return new Date(dp[0], dp[1] - 1, dp[2], tp[0] || 0, tp[1] || 0, 0).getTime();
    };
    const overlap = (a1, a2, b1, b2) => Math.max(0, (Math.min(a2, b2) - Math.max(a1, b1)) / 3600000);

    const safeEndYMD = !isReady && endYMD < startYMD ? startYMD : endYMD;
    const startMs = toMs(startYMD, timeIn);
    const effOut = isReady && timeOut ? timeOut : '05:00';
    let endMs = toMs(safeEndYMD, effOut);
    // Koreksi segmen Night Shift yang berakhir dini hari (00:00 - 06:00 keesokan paginya) pada tanggal shift yang sama
    if (!isReady || (startYMD === safeEndYMD && endMs <= startMs && effOut <= '06:00')) {
      endMs += 24 * 3600000;
    }

    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) {
      return [{
        date: startYMD,
        finishDate: isReady ? safeEndYMD : '',
        timeIn: timeIn,
        timeOut: isReady ? timeOut : '',
        pureHours: 0,
        isCarryOver: false
      }];
    }

    const sp = startYMD.split('-').map(Number);
    const ep = safeEndYMD.split('-').map(Number);
    let cur = new Date(Date.UTC(sp[0], sp[1] - 1, sp[2], 12, 0, 0));
    const end = new Date(Date.UTC(ep[0], ep[1] - 1, ep[2], 12, 0, 0));

    const out = [];
    let guard = 0;
    while (cur.getTime() <= end.getTime() && guard < 60) {
      const ymd = `${cur.getUTCFullYear()}-${String(cur.getUTCMonth() + 1).padStart(2, '0')}-${String(cur.getUTCDate()).padStart(2, '0')}`;
      const isFri = cur.getUTCDay() === 5;
      const isFirst = ymd === startYMD;
      const isLast = ymd === endYMD;

      const dStart = toMs(ymd, '06:00');
      const dEnd = toMs(ymd, isFri ? '16:00' : '17:00');
      const dRest1 = toMs(ymd, '12:00');
      const dRest2 = toMs(ymd, '13:00');
      const dayPure = Math.max(0, overlap(startMs, endMs, dStart, dEnd) - overlap(startMs, endMs, dRest1, dRest2));

      const nStart = toMs(ymd, '18:00');
      const nRest1 = nStart + 6 * 3600000;
      const nRest2 = nStart + 7 * 3600000;
      const nEnd = nStart + 11 * 3600000;
      const nightPure = Math.max(0, overlap(startMs, endMs, nStart, nEnd) - overlap(startMs, endMs, nRest1, nRest2));

      const totalPure = Math.round((dayPure + nightPure) * 100) / 100;
      if (!isFirst && isLast && totalPure <= 0 && isReady) break;

      out.push({
        date: ymd,
        finishDate: isLast && !isReady ? '' : ymd,
        timeIn: isFirst ? timeIn : '06:00',
        timeOut: isLast ? (isReady ? timeOut : '') : '05:00',
        pureHours: totalPure,
        isCarryOver: !isFirst
      });

      cur.setUTCDate(cur.getUTCDate() + 1);
      guard++;
    }
    return out;
  },

  updateSummaryCards() {
    const cards = document.getElementById('excel-summary-cards');
    if (!cards) return;

    if (this.parsedRows.length === 0) {
      cards.classList.add('hidden');
      return;
    }

    cards.classList.remove('hidden');
    const schedCodes = ['SCH', 'SVC'];
    let unschHrs = 0;
    let schHrs = 0;

    this.parsedRows.forEach((r) => {
      const hrs = Number(r.pureHours) || 0;
      if (schedCodes.includes(String(r.code || '').toUpperCase())) {
        schHrs += hrs;
      } else {
        unschHrs += hrs;
      }
    });

    const uniqueUnits = new Set(this.parsedRows.map((r) => r.unitId)).size;

    document.getElementById('excel-sum-rows').textContent = `${this.parsedRows.length} Rows`;
    document.getElementById('excel-sum-unsch').textContent = `${unschHrs.toFixed(2)} Hrs`;
    document.getElementById('excel-sum-sch').textContent = `${schHrs.toFixed(2)} Hrs`;
    document.getElementById('excel-sum-units').textContent = `${uniqueUnits} Units`;
  },

  toggleShowAllRows() {
    this.showAllRows = !this.showAllRows;
    this.renderPreviewTable();
  },

  renderPreviewTable() {
    const tbody = document.getElementById('tbody-excel-preview');
    const heading = document.getElementById('excel-preview-heading');
    const btnToggle = document.getElementById('btn-excel-toggle-rows');
    const keyword = String(document.getElementById('excel-preview-search')?.value || '').trim().toLowerCase();
    if (!tbody) return;

    if (this.parsedRows.length === 0) {
      if (heading) heading.textContent = 'Daily Breakdown Segments Preview (Latest 50 Rows)';
      if (btnToggle) btnToggle.classList.add('hidden');
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="px-4 py-6 text-center text-sm text-slate-400">
            No report file processed yet. Select or drop an .xlsx file above to preview daily segments.
          </td>
        </tr>`;
      return;
    }

    const filtered = this.parsedRows.filter((item) => {
      if (!keyword) return true;
      return (
        item.unitId.toLowerCase().includes(keyword) ||
        item.code.toLowerCase().includes(keyword) ||
        (item.codeComponent || '').toLowerCase().includes(keyword) ||
        (item.problem || '').toLowerCase().includes(keyword) ||
        item.startDate.includes(keyword)
      );
    });

    if (btnToggle) {
      if (filtered.length > 50) {
        btnToggle.classList.remove('hidden');
        btnToggle.textContent = this.showAllRows ? 'Show Latest 50' : `Show All (${filtered.length} Rows)`;
      } else {
        btnToggle.classList.add('hidden');
      }
    }

    const ordered = [...filtered].reverse();
    const previewSlice = this.showAllRows ? ordered : ordered.slice(0, 50);

    if (heading) {
      heading.textContent = this.showAllRows
        ? `Daily Breakdown Segments Preview (Showing All ${previewSlice.length} Rows)`
        : `Daily Breakdown Segments Preview (Showing ${previewSlice.length} of ${filtered.length} Rows)`;
    }

    if (previewSlice.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="px-4 py-6 text-center text-sm text-slate-400">
            No breakdown segments match your search filter.
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = previewSlice
      .map((item) => {
        const isOpen = !item.finishDate || !item.timeOut;
        const badge = isOpen
          ? '<span class="px-2 py-0.5 text-xs font-semibold bg-rose-100 text-rose-700 rounded">Breakdown (Open)</span>'
          : '<span class="px-2 py-0.5 text-xs font-semibold bg-emerald-100 text-emerald-700 rounded">Ready</span>';
        const carryOverTag = item.isCarryOver
          ? '<span class="ml-1 px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200 rounded">Carry-Over</span>'
          : '';

        return `
          <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
            <td class="px-3 py-2 font-medium">${escapeHtml(item.startDate)}</td>
            <td class="px-3 py-2 font-bold text-slate-800">${escapeHtml(item.unitId)}</td>
            <td class="px-3 py-2"><span class="px-1.5 py-0.5 bg-slate-200 rounded font-semibold">${escapeHtml(item.code)}</span></td>
            <td class="px-3 py-2">${badge}${carryOverTag}</td>
            <td class="px-3 py-2">${escapeHtml(item.timeIn)}</td>
            <td class="px-3 py-2">${isOpen ? '<em>Auto Shift End</em>' : `${escapeHtml(item.finishDate)} ${escapeHtml(item.timeOut)}`}</td>
            <td class="px-3 py-2 text-right font-bold text-rose-600">${Number(item.pureHours).toFixed(2)}h</td>
            <td class="px-3 py-2">${escapeHtml(item.codeComponent || '-')}</td>
            <td class="px-3 py-2 max-w-md truncate" title="${escapeHtml(item.problem)}">${escapeHtml(item.problem || '-')}</td>
          </tr>`;
      })
      .join('');
  },

  async submitToServer() {
    if (this.parsedRows.length === 0) return;

    const btnUpload = document.getElementById('btn-submit-excel');
    const statusBox = document.getElementById('upload-status-msg');
    const progressWrap = document.getElementById('excel-progress-wrap');
    const progressBar = document.getElementById('excel-progress-bar');
    const progressPct = document.getElementById('excel-progress-pct');
    const progressLabel = document.getElementById('excel-progress-label');

    if (btnUpload) {
      btnUpload.disabled = true;
      btnUpload.textContent = 'Uploading to Central Database...';
    }
    if (progressWrap) progressWrap.classList.remove('hidden');
    if (progressBar) progressBar.style.width = '5%';
    if (progressPct) progressPct.textContent = '5%';

    // Kelompokkan batch berdasarkan startDate agar satu tanggal tidak pernah terbelah ke dua batch
    // (mencegah batch kedua menghapus segmen tanggal yang sama dari batch pertama).
    const rowsByDate = {};
    this.parsedRows.forEach((r) => {
      const d = r.startDate || 'UNKNOWN';
      if (!rowsByDate[d]) rowsByDate[d] = [];
      rowsByDate[d].push(r);
    });
    const batchSize = 150;
    const batches = [];
    let currentBatch = [];
    Object.keys(rowsByDate).sort().forEach((d) => {
      const dateRows = rowsByDate[d];
      if (currentBatch.length > 0 && currentBatch.length + dateRows.length > batchSize) {
        batches.push(currentBatch);
        currentBatch = [];
      }
      currentBatch = currentBatch.concat(dateRows);
    });
    if (currentBatch.length > 0) batches.push(currentBatch);

    let totalInserted = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;
    let processedCount = 0;

    for (let bIdx = 0; bIdx < batches.length; bIdx++) {
      const chunk = batches[bIdx];
      processedCount += chunk.length;
      const i = processedCount - chunk.length;
      const pct = Math.round((processedCount / this.parsedRows.length) * 100);

      if (progressBar) progressBar.style.width = `${pct}%`;
      if (progressPct) progressPct.textContent = `${pct}%`;
      if (progressLabel) {
        progressLabel.textContent = `Uploading ${processedCount} of ${this.parsedRows.length} segments to Central Fleet Database...`;
      }
      if (statusBox) {
        statusBox.textContent = `Processing batch (${processedCount}/${this.parsedRows.length})...`;
        statusBox.className = 'text-sm text-blue-600 font-medium';
      }

      const res = await callBackendApi('UPLOAD_BREAKDOWN_BATCH', {
        site: AuthModule.currentSite,
        rows: chunk
      });

      if (res.status !== 'success') {
        if (statusBox) {
          statusBox.textContent = `Upload stopped at row ${i + 1}: ${res.message}`;
          statusBox.className = 'text-sm text-rose-600 font-semibold';
        }
        if (btnUpload) {
          btnUpload.disabled = false;
          btnUpload.textContent = 'Upload to Database';
        }
        return;
      }

      if (res.stats) {
        totalInserted += res.stats.inserted || 0;
        totalUpdated += res.stats.updated || 0;
        totalSkipped += res.stats.skipped || 0;
      }
    }

    if (progressLabel) progressLabel.textContent = 'Upload complete & KPI metrics recalculated.';
    if (statusBox) {
      statusBox.textContent = `Success! ${totalInserted} new segments added, ${totalUpdated} updated, ${totalSkipped} skipped. KPI metrics recalculated.`;
      statusBox.className = 'text-sm text-emerald-600 font-semibold';
    }
    showToast('Breakdown report uploaded and KPI recalculated.', 'success');

    if (btnUpload) {
      btnUpload.disabled = false;
      btnUpload.textContent = 'Upload to Database';
    }
  },

  formatExcelDate(val) {
    if (!val) return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      const y = val.getFullYear();
      const m = String(val.getMonth() + 1).padStart(2, '0');
      const d = String(val.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
    if (typeof val === 'number' && typeof XLSX !== 'undefined') {
      const parsed = XLSX.SSF.parse_date_code(val);
      if (parsed) {
        return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
      }
    }
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
    const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
    return '';
  },

  formatExcelTime(val) {
    if (val === null || val === undefined || val === '') return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${String(val.getHours()).padStart(2, '0')}:${String(val.getMinutes()).padStart(2, '0')}`;
    }
    if (typeof val === 'number') {
      const totalMinutes = Math.min(23 * 60 + 59, Math.max(0, Math.round((val % 1) * 24 * 60)));
      return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
    }
    const match = String(val).trim().match(/^(\d{1,2}):(\d{2})/);
    return match ? `${match[1].padStart(2, '0')}:${match[2]}` : '';
  }
};