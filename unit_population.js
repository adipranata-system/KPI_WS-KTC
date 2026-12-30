/**
 * unit-population.js
 * Unit Population Registry & Monthly Fleet Roster Lock Module
 * Machine Performance System (MPS) v2.0 - PT. KTC Coal Mining & Energy
 * System Architect & Designed by: Adi Pranata
 * Copyright (c) 2026 Adi Pranata. All Rights Reserved.
 */

/* ============================================================================
 * 6. UNIT POPULATION REGISTRY & MONTHLY FLEET ROSTER LOCK MODULE
 * ============================================================================ */
const PopulationModule = {
  selectedMonth: '',
  rosterUnits: [],
  auditLogs: [],
  forceOverride: false,
  _loadSeq: 0,
  lockState: {
    mode: 'GRACE_PERIOD',
    isLocked: false,
    label: 'Loading...',
    description: ''
  },
  isMaterialized: false,
  inheritedFrom: '',

  isSuperadmin() {
    const session = getUserSession();
    return String(session?.role || '').trim().toUpperCase() === 'SUPERADMIN';
  },

  toggleForceOverride() {
    if (!this.isSuperadmin()) return;
    this.forceOverride = !this.forceOverride;
    if (!this.forceOverride) {
      // Kembalikan editan in-memory yang belum disimpan saat override dimatikan
      this.rosterUnits.forEach((u) => {
        u.status = u._origStatus;
        u.pendingOffHire = Boolean(u._origPending);
        u.replacedUnitId = u._origReplaced || '';
        u.reason = u._origReason || '';
        u.effectiveDate = u._origEffectiveDate || '';
        u.shiftPattern = u._origShiftPattern || '2_SHIFT';
        u.workArea = u._origWorkArea || '';
      });
    }
    this.renderLockBanner();
    this.renderTable();
    showToast(
      this.forceOverride
        ? 'Superadmin Force Override ENABLED: All unit statuses unlocked for this period.'
        : 'Superadmin Force Override disabled.',
      this.forceOverride ? 'warning' : 'info'
    );
  },

  init() {
    const picker = document.getElementById('pop-month-picker');
    if (picker && !picker.value) {
      picker.value = getCurrentWibYM();
    }
    this.selectedMonth = picker ? picker.value : '';
  },

  async loadMonth() {
    this.init();
    this.forceOverride = false;
    const picker = document.getElementById('pop-month-picker');
    const targetMonth = picker?.value || this.selectedMonth;
    this.selectedMonth = targetMonth;

    const statusBox = document.getElementById('pop-status-msg');
    if (statusBox) {
      statusBox.textContent = `Loading fleet roster snapshot for ${targetMonth}...`;
      statusBox.className = 'text-xs text-blue-600 font-medium';
    }

    const reqSeq = ++this._loadSeq;
    const res = await callBackendApi('GET_MASTER_DATA', {
      site: AuthModule.currentSite,
      month: targetMonth
    });
    if (reqSeq !== this._loadSeq) return;

    if (res.status === 'success') {
      this.applyRosterPayload(res, targetMonth);
    } else if (statusBox) {
      statusBox.textContent = res.message || 'Failed to load monthly fleet roster.';
      statusBox.className = 'text-xs text-rose-600 font-semibold';
    }
  },

  applyRosterPayload(res, targetMonth) {
    this.forceOverride = false;
    this.rosterUnits = (res.allSiteUnits || []).map((u) => {
      const sp = u.shiftPattern === '1_SHIFT' ? '1_SHIFT' : '2_SHIFT';
      return {
        ...u,
        shiftPattern: sp,
        _origStatus: u.status,
        _origPending: Boolean(u.pendingOffHire),
        _origReplaced: u.replacedUnitId || '',
        _origReason: u.reason || '',
        _origEffectiveDate: u.effectiveDate || '',
        _origShiftPattern: sp,
        workArea: u.workArea || '',
        _origWorkArea: u.workArea || '',
        pullInType: u.pullInType || ''
      };
    });
    this.auditLogs = res.auditLogs || [];
    this.lockState = res.lockState || {
      mode: 'GRACE_PERIOD',
      isLocked: false,
      label: 'Roster Unlocked',
      description: ''
    };
    this.isMaterialized = Boolean(res.isMaterialized);
    this.inheritedFrom = res.inheritedFrom || '';

    // Synchronize current month masterData if selected period matches active month
    const curYM = getCurrentWibYM();
    if (targetMonth === curYM) {
      AuthModule.masterData.units = res.units || [];
      AuthModule.masterData.allSiteUnits = res.allSiteUnits || [];
      AuthModule.populateModelFilters();
      AuthModule.populateUnitDatalist();
    }

    this.renderLockBanner();
    this.renderTable();
    this.renderAuditLogs();

    const statusBox = document.getElementById('pop-status-msg');
    if (statusBox) {
      statusBox.textContent = `Loaded ${this.rosterUnits.length} fleet units for ${res.site} (${targetMonth}).`;
      statusBox.className = 'text-xs text-emerald-600 font-semibold';
    }
  },

  renderLockBanner() {
    const badge = document.getElementById('pop-lock-badge');
    const info = document.getElementById('pop-inherited-info');
    const banner = document.getElementById('pop-lock-banner');
    const desc = document.getElementById('pop-lock-desc');
    const btnCopy = document.getElementById('btn-copy-prev-roster');
    const btnSave = document.getElementById('btn-save-bulk-status');

    const mode = this.lockState.mode || 'GRACE_PERIOD';
    const isOverrideActive = this.isSuperadmin() && this.forceOverride;

    if (badge) {
      badge.textContent = isOverrideActive ? 'SUPERADMIN FORCE OVERRIDE ACTIVE' : (this.lockState.label || mode);
      const badgeStyles = {
        PLANNING: 'px-3 py-1.5 text-xs font-extrabold rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-200',
        NEXT_MONTH_LOCKED: 'px-3 py-1.5 text-xs font-extrabold rounded-lg bg-amber-100 text-amber-900 border border-amber-300',
        GRACE_PERIOD: 'px-3 py-1.5 text-xs font-extrabold rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-200',
        LOCKED_MID_MONTH: 'px-3 py-1.5 text-xs font-extrabold rounded-lg bg-amber-100 text-amber-900 border border-amber-300',
        HISTORICAL_FROZEN: 'px-3 py-1.5 text-xs font-extrabold rounded-lg bg-slate-200 text-slate-700 border border-slate-300'
      };
      badge.className = isOverrideActive
        ? 'px-3 py-1.5 text-xs font-extrabold rounded-lg bg-rose-600 text-white border border-rose-700 shadow-xs'
        : (badgeStyles[mode] || badgeStyles.GRACE_PERIOD);
    }

    if (info) {
      info.textContent = this.isMaterialized
        ? `Snapshot Saved (${this.selectedMonth})`
        : `Draft Inherited from ${this.inheritedFrom || 'Previous Period'} (Not Yet Locked)`;
    }

    if (banner && desc) {
      desc.textContent = isOverrideActive
        ? 'Superadmin Override Mode active: You may change any unit status (W, SW, OH, S) at any time. Technical justification is required on modified rows for audit logs.'
        : (this.lockState.description || '');
      banner.className = isOverrideActive
        ? 'p-3 rounded-lg bg-rose-50 border border-rose-300 text-xs text-rose-950 flex flex-wrap items-center justify-between gap-2'
        : (mode === 'LOCKED_MID_MONTH' || mode === 'NEXT_MONTH_LOCKED')
        ? 'p-3 rounded-lg bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2'
        : 'p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2';

      let overrideBtn = document.getElementById('btn-superadmin-force-override');
      if (this.isSuperadmin() && this.lockState.isLocked) {
        if (!overrideBtn) {
          overrideBtn = document.createElement('button');
          overrideBtn.id = 'btn-superadmin-force-override';
          overrideBtn.type = 'button';
          overrideBtn.onclick = () => PopulationModule.toggleForceOverride();
          banner.appendChild(overrideBtn);
        }
        overrideBtn.className = isOverrideActive
          ? 'px-3 py-1.5 text-[11px] font-extrabold bg-slate-900 hover:bg-slate-800 text-white rounded-lg shadow-xs transition shrink-0'
          : 'px-3 py-1.5 text-[11px] font-extrabold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-xs transition shrink-0';
        overrideBtn.textContent = isOverrideActive
          ? 'Disable Force Override'
          : 'Superadmin Force Override';
      } else if (overrideBtn) {
        overrideBtn.remove();
      }
    }

    if (btnCopy) {
      btnCopy.disabled = Boolean(this.lockState.isLocked) && !isOverrideActive;
    }
    if (btnSave) {
      btnSave.disabled = (mode === 'HISTORICAL_FROZEN' || mode === 'NEXT_MONTH_LOCKED') && !isOverrideActive;
    }
  },

  async pullFromMaster() {
    const btn = document.getElementById('btn-pull-master');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Syncing...';
    }

    await this.loadMonth();

    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Sync Roster';
    }
    showToast(`Synced fleet roster for ${AuthModule.currentSite} (${this.selectedMonth}).`, 'success');
  },

  async copyPreviousRoster() {
    const isOverrideActive = this.isSuperadmin() && this.forceOverride;
    if (this.lockState.isLocked && !isOverrideActive) {
      showToast('This roster period is locked and cannot be overwritten.', 'warning');
      return;
    }

    const btn = document.getElementById('btn-copy-prev-roster');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Finalizing Roster...';
    }

    const res = await callBackendApi('MANAGE_UNIT_POPULATION', {
      mode: 'COPY_PREVIOUS_ROSTER',
      site: AuthModule.currentSite,
      month: this.selectedMonth,
      forceOverride: isOverrideActive
    });

    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Copy / Finalize from Previous Month';
    }

    if (res.status === 'success') {
      showToast(res.message, 'success');
      if (res.rosterData && res.rosterData.status === 'success') {
        this.applyRosterPayload(res.rosterData, this.selectedMonth);
      } else {
        await this.loadMonth();
      }
    } else {
      showToast(res.message || 'Failed to copy previous roster.', 'error');
    }
  },

  renderTable() {
    const tbody = document.getElementById('tbody-population-list');
    const searchVal = String(document.getElementById('pop-search-input')?.value || '').trim().toLowerCase();
    const statusFilter = document.getElementById('pop-status-filter')?.value || 'ALL';
    const workAreaFilter = document.getElementById('pop-work-area-filter')?.value || 'ALL';
    const badge = document.getElementById('pop-total-badge');
    if (!tbody) return;

    const allUnits = this.rosterUnits || [];
    const counts = { W: 0, SW: 0, OH: 0, S: 0 };
    let twoShiftOnHired = 0;
    let oneShiftOnHired = 0;

    allUnits.forEach((u) => {
      if (counts[u.status] !== undefined) counts[u.status] += 1;
      if (['W', 'SW'].includes(u.status)) {
        if ((u.shiftPattern || '2_SHIFT') === '1_SHIFT') {
          oneShiftOnHired += 1;
        } else {
          twoShiftOnHired += 1;
        }
      }
    });

    const setCardCount = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setCardCount('pop-count-w', counts.W);
    setCardCount('pop-count-sw', counts.SW);
    setCardCount('pop-count-2shift', twoShiftOnHired);
    setCardCount('pop-count-1shift', oneShiftOnHired);
    setCardCount('pop-count-oh', counts.OH);

    const onHiredTotal = counts.W + counts.SW;
    if (badge) {
      const shiftNote = ` • ${twoShiftOnHired} x 2-Shift, ${oneShiftOnHired} x 1-Shift`;
      badge.textContent = `${onHiredTotal} On-Hired / ${allUnits.length} Total (${AuthModule.currentSite}${shiftNote})`;
    }

    const filtered = allUnits.filter((u) => {
      if (statusFilter === 'ON_HIRED' && !['W', 'SW'].includes(u.status)) return false;
      if (statusFilter === 'PENDING_OH' && !u.pendingOffHire) return false;
      if (statusFilter === '1_SHIFT' && (u.shiftPattern || '2_SHIFT') !== '1_SHIFT') return false;
      if (statusFilter === '2_SHIFT' && (u.shiftPattern || '2_SHIFT') !== '2_SHIFT') return false;
      if (['W', 'SW', 'OH', 'S'].includes(statusFilter) && u.status !== statusFilter) return false;
      if (workAreaFilter === '__EMPTY__' && String(u.workArea || '').trim() !== '') return false;
      if (workAreaFilter !== 'ALL' && workAreaFilter !== '__EMPTY__' && String(u.workArea || '').trim() !== workAreaFilter) return false;

      if (searchVal) {
        return (
          u.unitId.toLowerCase().includes(searchVal) ||
          u.model.toLowerCase().includes(searchVal) ||
          u.brand.toLowerCase().includes(searchVal) ||
          u.equipment.toLowerCase().includes(searchVal) ||
          String(u.workArea || '').toLowerCase().includes(searchVal)
        );
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="px-4 py-6 text-center text-sm text-slate-400">No units match the current filter.</td></tr>`;
      return;
    }

    const mode = this.lockState.mode || 'GRACE_PERIOD';
    const isOverrideActive = this.isSuperadmin() && this.forceOverride;
    const isMidMonthLocked = mode === 'LOCKED_MID_MONTH' && !isOverrideActive;
    const isFrozen = (mode === 'HISTORICAL_FROZEN' || mode === 'NEXT_MONTH_LOCKED') && !isOverrideActive;

    const statusOptions = [
      { val: 'W', label: 'W (Working - On-Hired)' },
      { val: 'SW', label: 'SW (Standby Working - On-Hired)' },
      { val: 'OH', label: 'OH (Off Hired - Excluded)' },
      { val: 'S', label: 'S (Scrap / Demob)' }
    ];

    const workAreaOptions = [
      'OVERBURDEN (OB)',
      'COAL GETTING',
      'COAL HAULING',
      'ROM / STOCKPILE',
      'JETTY / PORT',
      'ROAD MAINTENANCE',
      'SUPPORT / GENERAL'
    ];

    tbody.innerHTML = filtered
      .map((u) => {
        const isScrap = u.status === 'S';
        const isOffHired = u.status === 'OH';
        const isOnHired = ['W', 'SW'].includes(u.status);
        const curShiftPattern = u.shiftPattern === '1_SHIFT' ? '1_SHIFT' : '2_SHIFT';
        const curWorkArea = String(u.workArea || '').trim();
        const isModified =
          u.status !== u._origStatus ||
          Boolean(u.pendingOffHire) !== u._origPending ||
          (u.replacedUnitId || '') !== u._origReplaced ||
          (u.reason || '') !== u._origReason ||
          (u.effectiveDate || '') !== (u._origEffectiveDate || '') ||
          curShiftPattern !== (u._origShiftPattern || '2_SHIFT') ||
          curWorkArea !== String(u._origWorkArea || '').trim();

        const rowCls = isModified
          ? 'bg-blue-50/60'
          : isScrap
          ? 'bg-slate-50 text-slate-400'
          : isOffHired
          ? 'bg-amber-50/30 hover:bg-slate-50'
          : 'hover:bg-slate-50';

        const selectStyle = {
          W: 'border-emerald-300 bg-emerald-50 text-emerald-800',
          SW: 'border-blue-300 bg-blue-50 text-blue-800',
          OH: 'border-amber-300 bg-amber-50 text-amber-800',
          S: 'border-rose-300 bg-rose-50 text-rose-700'
        }[u.status] || 'border-slate-300 bg-white';

        const shiftSelectStyle = curShiftPattern === '1_SHIFT'
          ? 'border-amber-300 bg-amber-50 text-amber-900'
          : 'border-slate-300 bg-white text-slate-800';

        // Determine allowed dropdown options based on monthly lock state
        let allowedOptions = statusOptions;
        let disableSelect = isFrozen;

        if (isMidMonthLocked) {
          if (isOnHired && u._origStatus && ['W', 'SW'].includes(u._origStatus)) {
            allowedOptions = statusOptions.filter((o) => ['W', 'SW'].includes(o.val));
          } else if (isOnHired && !['W', 'SW'].includes(u._origStatus)) {
            allowedOptions = statusOptions.filter((o) => ['W', 'SW'].includes(o.val));
          } else {
            disableSelect = true;
          }
        }

        const opts = allowedOptions
          .map((o) => `<option value="${o.val}" ${u.status === o.val ? 'selected' : ''}>${o.label}</option>`)
          .join('');

        // Shift Pattern Dropdown (Always flexible unless period is Frozen/Next-Month-Locked)
        const disableShiftSelect = isFrozen || isScrap;
        const shiftOpts = `
          <option value="2_SHIFT" ${curShiftPattern === '2_SHIFT' ? 'selected' : ''}>2 Shift (Day &amp; Night)</option>
          <option value="1_SHIFT" ${curShiftPattern === '1_SHIFT' ? 'selected' : ''}>1 Shift (Day Only)</option>
        `;

        const workAreaSelectStyle = curWorkArea
          ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
          : 'border-slate-300 bg-white text-slate-500';
        const workAreaOpts = `<option value="" ${!curWorkArea ? 'selected' : ''}>— Not Set —</option>` +
          workAreaOptions.map((wa) => `<option value="${escapeHtml(wa)}" ${curWorkArea === wa ? 'selected' : ''}>${escapeHtml(wa)}</option>`).join('');

        // Governance & Mutation Notes Column
        let govHtml = '';
        const safeUnitJs = escapeJsAttr(u.unitId);
        if (isOverrideActive && u.status !== u._origStatus) {
          govHtml += `<div class="space-y-1">
            <span class="inline-block px-2 py-0.5 text-[10px] font-extrabold bg-rose-600 text-white rounded">FORCE OVERRIDE (${escapeHtml(u._origStatus)} &rarr; ${escapeHtml(u.status)})</span>
            <input type="text" value="${escapeHtml(u.reason || '')}"
              oninput="PopulationModule.onOverrideReasonChange('${safeUnitJs}', this.value)"
              placeholder="Technical reason required for override..."
              class="w-full px-2 py-1 text-[11px] border border-rose-300 rounded bg-white focus:outline-none focus:border-rose-600" />
          </div>`;
        } else if (u.pendingOffHire) {
          govHtml += `<div class="inline-flex flex-wrap items-center gap-1.5">
            <span class="px-2 py-0.5 text-[10px] font-extrabold bg-amber-500 text-slate-950 rounded">PENDING OFF-HIRE (Eff. 1st Next Month)</span>
            ${!isFrozen ? `<button type="button" onclick="PopulationModule.cancelPendingOffHire('${safeUnitJs}')" class="text-[11px] font-bold text-rose-600 hover:underline">Cancel</button>` : ''}
          </div>`;
        } else if (isOnHired && !isFrozen) {
          govHtml += `<button type="button" onclick="PopulationModule.openActionModal('${safeUnitJs}', 'PENDING_OH')"
            class="px-2.5 py-1 text-[11px] font-semibold bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-lg transition">
            Schedule Pending Off-Hire
          </button>`;
        } else if (isOffHired && isMidMonthLocked) {
          govHtml += `<button type="button" onclick="PopulationModule.openActionModal('${safeUnitJs}', 'PULL_IN_OH')"
            class="px-2.5 py-1 text-[11px] font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-xs transition">
            &#9889; Pull-In Unit (OH &rarr; W/SW)
          </button>`;
        } else if (isScrap) {
          govHtml += `<span class="text-[11px] text-slate-400 italic">Decommissioned / Excluded from KPI</span>`;
        } else if (mode === 'NEXT_MONTH_LOCKED' && !isOverrideActive) {
          govHtml += `<span class="text-[11px] text-amber-800 italic">Next month planning opens on Day 25</span>`;
        } else {
          govHtml += `<span class="text-[11px] text-slate-400">Standby Yard / Long-Term BD (Excluded)</span>`;
        }

        if (u.effectiveDate) {
          govHtml += `<span class="inline-block px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 rounded mt-1 mr-1">Effective: ${escapeHtml(u.effectiveDate)}</span>`;
        }
        if (u.pullInType === 'ADDITIONAL_FLEET' || (!u.replacedUnitId && u.effectiveDate && isOnHired)) {
          govHtml += `<span class="inline-block px-2 py-0.5 text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200 rounded mt-1">Additional Fleet Expansion</span>`;
        } else if (u.replacedUnitId) {
          govHtml += `<div class="text-[11px] font-bold text-indigo-700 mt-1">Replaces Unit: ${escapeHtml(u.replacedUnitId)}</div>`;
        }
        if (u.reason && !(isOverrideActive && u.status !== u._origStatus)) {
          govHtml += `<div class="text-[11px] text-slate-600 mt-0.5 max-w-md">${escapeHtml(u.reason)}</div>`;
        }

        return `
          <tr class="border-b border-slate-100 text-xs ${rowCls}">
            <td class="px-2.5 py-2 font-bold whitespace-nowrap ${isScrap ? 'line-through' : 'text-slate-900'}">${escapeHtml(u.unitId)}</td>
            <td class="px-2.5 py-2 whitespace-nowrap">${escapeHtml(u.category || '-')}</td>
            <td class="px-2.5 py-2 whitespace-nowrap">${escapeHtml(u.equipment || '-')}</td>
            <td class="px-2.5 py-2 whitespace-nowrap">${escapeHtml(u.brand || '-')}</td>
            <td class="px-2.5 py-2 font-medium whitespace-nowrap">${escapeHtml(u.model)}</td>
            <td class="px-2.5 py-2 whitespace-nowrap">
              <select ${isFrozen ? 'disabled' : ''}
                onchange="PopulationModule.onInlineWorkAreaChange('${safeUnitJs}', this.value)"
                class="min-w-[155px] px-2 py-1 text-xs font-semibold rounded border focus:outline-none disabled:opacity-75 ${workAreaSelectStyle}">
                ${workAreaOpts}
              </select>
            </td>
            <td class="px-2.5 py-2 whitespace-nowrap">
              <select ${disableSelect ? 'disabled' : ''}
                onchange="PopulationModule.onInlineStatusChange('${safeUnitJs}', this.value)"
                class="min-w-[140px] px-2 py-1 text-xs font-semibold rounded border focus:outline-none disabled:opacity-75 ${selectStyle}">
                ${opts}
              </select>
            </td>
            <td class="px-2.5 py-2 whitespace-nowrap">
              <select ${disableShiftSelect ? 'disabled' : ''}
                onchange="PopulationModule.onInlineShiftPatternChange('${safeUnitJs}', this.value)"
                class="min-w-[130px] px-2 py-1 text-xs font-semibold rounded border focus:outline-none disabled:opacity-75 ${shiftSelectStyle}">
                ${shiftOpts}
              </select>
            </td>
            <td class="px-2.5 py-2">${govHtml}</td>
          </tr>`;
      })
      .join('');
  },

  onInlineStatusChange(unitId, newStatus) {
    const target = this.rosterUnits.find((u) => u.unitId === unitId);
    if (!target) return;
    target.status = newStatus;
    if (!['W', 'SW'].includes(newStatus)) {
      target.pendingOffHire = false;
    }
    this.renderTable();
  },

  onInlineShiftPatternChange(unitId, newPattern) {
    const target = this.rosterUnits.find((u) => u.unitId === unitId);
    if (!target) return;
    target.shiftPattern = newPattern === '1_SHIFT' ? '1_SHIFT' : '2_SHIFT';
    this.renderTable();
  },

  onInlineWorkAreaChange(unitId, newArea) {
    const target = this.rosterUnits.find((u) => u.unitId === unitId);
    if (!target) return;
    target.workArea = String(newArea || '').trim();
    this.renderTable();
  },

  onOverrideReasonChange(unitId, val) {
    const target = this.rosterUnits.find((u) => u.unitId === unitId);
    if (!target) return;
    target.reason = val;
  },

  cancelPendingOffHire(unitId) {
    const target = this.rosterUnits.find((u) => u.unitId === unitId);
    if (!target) return;
    target.pendingOffHire = false;
    target.reason = '';
    this.renderTable();
    showToast(`Pending Off-Hire cancelled for ${unitId}. Click "Save Roster Changes" to confirm.`, 'info');
  },

  onPullInTypeChange(pullType) {
    const replacedWrap = document.getElementById('modal-roster-replaced-wrap');
    const reasonInput = document.getElementById('modal-roster-reason');
    const isAdditional = pullType === 'ADDITIONAL_FLEET';

    if (replacedWrap) {
      if (isAdditional) replacedWrap.classList.add('hidden');
      else replacedWrap.classList.remove('hidden');
    }
    if (reasonInput) {
      reasonInput.placeholder = isAdditional
        ? 'e.g., Additional fleet requested by Production for Pit South expansion (Memo #108)...'
        : 'e.g., Replacing broken unit EX-1320 due to hydraulic pump failure (WO #4412)...';
    }
  },

  openActionModal(unitId, actionMode) {
    const unit = this.rosterUnits.find((u) => u.unitId === unitId);
    if (!unit) return;

    const modal = document.getElementById('modal-roster-action');
    const title = document.getElementById('modal-roster-title');
    const subtitle = document.getElementById('modal-roster-subtitle');
    const pullFields = document.getElementById('modal-roster-pull-fields');
    const pullTypeSelect = document.getElementById('modal-roster-pull-type');
    const effDateInput = document.getElementById('modal-roster-effective-date');
    const shiftPatternSelect = document.getElementById('modal-roster-shift-pattern');
    const replacedSelect = document.getElementById('modal-roster-replaced-unit');
    const reasonInput = document.getElementById('modal-roster-reason');

    document.getElementById('modal-roster-unit-id').value = unitId;
    document.getElementById('modal-roster-mode').value = actionMode;
    document.getElementById('modal-roster-unit-label').textContent = `${unit.unitId} (${unit.model}) — Current: ${unit.status}`;
    if (reasonInput) reasonInput.value = unit.reason || '';

    if (actionMode === 'PENDING_OH') {
      if (title) title.textContent = 'Schedule Pending Off-Hire (Effective 1st Next Month)';
      if (subtitle) subtitle.textContent = 'Unit remains On-Hired until end of current month to preserve honest KPI accountability.';
      if (reasonInput) {
        reasonInput.placeholder = 'e.g., Major hydraulic pump failure (WO #4412) - scheduled for Off-Hire effective 1st of next month...';
      }
      pullFields?.classList.add('hidden');
    } else {
      if (title) title.textContent = 'Pull-In Off-Hired Unit (OH to W / SW)';
      if (subtitle) subtitle.textContent = 'Select Replacement or Additional Fleet Expansion. Unit will lock as On-Hired through month-end.';
      pullFields?.classList.remove('hidden');

      if (pullTypeSelect) {
        pullTypeSelect.value = 'REPLACEMENT';
        this.onPullInTypeChange('REPLACEMENT');
      }

      if (shiftPatternSelect) {
        shiftPatternSelect.value = unit.shiftPattern === '1_SHIFT' ? '1_SHIFT' : '2_SHIFT';
      }

      if (effDateInput && this.selectedMonth) {
        const [yStr, mStr] = this.selectedMonth.split('-');
        const lastDay = new Date(Number(yStr), Number(mStr), 0).getDate();
        const minDate = `${this.selectedMonth}-01`;
        const maxDate = `${this.selectedMonth}-${String(lastDay).padStart(2, '0')}`;
        const todayStr = getTodayWibYMD();

        effDateInput.min = minDate;
        effDateInput.max = maxDate;
        effDateInput.value = todayStr >= minDate && todayStr <= maxDate ? todayStr : minDate;
      }

      if (replacedSelect) {
        const onHiredUnits = this.rosterUnits.filter((u) => ['W', 'SW'].includes(u.status) && u.unitId !== unitId);
        replacedSelect.innerHTML = ['<option value="">-- Select Broken On-Hired Unit Being Replaced --</option>']
          .concat(onHiredUnits.map((u) => `<option value="${escapeHtml(u.unitId)}">${escapeHtml(u.unitId)} (${escapeHtml(u.model)} - ${escapeHtml(u.status)})</option>`))
          .join('');
      }
    }

    modal?.classList.remove('hidden');
  },

  closeActionModal() {
    document.getElementById('modal-roster-action')?.classList.add('hidden');
  },

  async submitActionModal() {
    const unitId = document.getElementById('modal-roster-unit-id')?.value;
    const actionMode = document.getElementById('modal-roster-mode')?.value;
    const reason = String(document.getElementById('modal-roster-reason')?.value || '').trim();
    const target = this.rosterUnits.find((u) => u.unitId === unitId);

    if (!target) return;
    if (!reason) {
      showToast('Technical justification / WO reference is required.', 'error');
      return;
    }

    if (actionMode === 'PENDING_OH') {
      target.pendingOffHire = true;
      target.reason = reason;
    } else if (actionMode === 'PULL_IN_OH' || actionMode === 'EMERGENCY_PULL_IN') {
      const targetStatus = document.getElementById('modal-roster-target-status')?.value || 'W';
      const shiftPattern = document.getElementById('modal-roster-shift-pattern')?.value || '2_SHIFT';
      const pullInType = document.getElementById('modal-roster-pull-type')?.value || 'REPLACEMENT';
      const effectiveDate = document.getElementById('modal-roster-effective-date')?.value || '';
      const replacedUnitId = document.getElementById('modal-roster-replaced-unit')?.value || '';

      if (!effectiveDate || (this.selectedMonth && !effectiveDate.startsWith(this.selectedMonth))) {
        showToast(`Effective Date must be within the selected roster month (${this.selectedMonth}).`, 'error');
        return;
      }

      if (pullInType === 'REPLACEMENT' && !replacedUnitId) {
        showToast('Please select the On-Hired Unit ID being replaced, or switch Pull-In Purpose to Additional Fleet Expansion.', 'error');
        return;
      }

      target.status = targetStatus;
      target.shiftPattern = shiftPattern === '1_SHIFT' ? '1_SHIFT' : '2_SHIFT';
      target.pullInType = pullInType;
      target.effectiveDate = effectiveDate;
      target.replacedUnitId = pullInType === 'REPLACEMENT' ? replacedUnitId : '';
      target.reason = reason;
    }

    this.closeActionModal();
    this.renderTable();
    await this.saveBulkStatus(true);
  },

  renderAuditLogs() {
    const tbody = document.getElementById('tbody-pop-audit-logs');
    const badge = document.getElementById('pop-audit-count');
    if (!tbody) return;

    const logs = this.auditLogs || [];
    if (badge) badge.textContent = `${logs.length} Logs`;

    if (logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-5 text-center text-xs text-slate-400">No roster mutations recorded for period ${escapeHtml(this.selectedMonth)}.</td></tr>`;
      return;
    }

    tbody.innerHTML = logs
      .map((l) => {
        const badgeCls = {
          SUPERADMIN_FORCE_OVERRIDE: 'bg-rose-100 text-rose-800',
          EMERGENCY_PULL_IN: 'bg-indigo-100 text-indigo-800',
          ADDITIONAL_FLEET: 'bg-teal-100 text-teal-800',
          PENDING_OFF_HIRE: 'bg-amber-100 text-amber-900',
          CANCEL_PENDING_OH: 'bg-slate-200 text-slate-700',
          SHIFT_PATTERN_CHANGE: 'bg-purple-100 text-purple-800',
          SMART_SYNC_NEXT_MONTH: 'bg-cyan-100 text-cyan-800',
          COPY_ROSTER: 'bg-emerald-100 text-emerald-800'
        }[l.actionType] || 'bg-blue-100 text-blue-800';

        return `
          <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
            <td class="px-3 py-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">${escapeHtml(l.timestamp)}</td>
            <td class="px-3 py-2 font-semibold text-slate-800">${escapeHtml(l.username)}</td>
            <td class="px-3 py-2 font-bold text-slate-900">${escapeHtml(l.unitId)}</td>
            <td class="px-3 py-2"><span class="px-2 py-0.5 text-[10px] font-bold rounded ${badgeCls}">${escapeHtml(l.actionType)}</span></td>
            <td class="px-3 py-2 text-slate-700">${escapeHtml(l.detail)}</td>
          </tr>`;
      })
      .join('');
  },

  exportCsv() {
    const allUnits = this.rosterUnits || [];
    if (allUnits.length === 0) {
      showToast('No fleet roster records to export.', 'warning');
      return;
    }

    const btn = document.getElementById('btn-pop-export-csv');
    const headers = ['Site', 'Roster_Month', 'Unit_ID', 'Category', 'Equipment', 'Brand', 'Model', 'Work_Area', 'Roster_Status', 'Shift_Pattern', 'On_Hired_Flag', 'Effective_Date', 'Pending_Off_Hire', 'Replaced_Unit_ID', 'Technical_Reason'];
    const rows = allUnits.map((u) => [
      AuthModule.currentSite,
      this.selectedMonth,
      u.unitId,
      u.category,
      u.equipment,
      u.brand,
      u.model,
      u.workArea || '',
      u.status,
      u.shiftPattern || '2_SHIFT',
      ['W', 'SW'].includes(u.status) ? 'ON_HIRED' : 'OFF_HIRED',
      u.effectiveDate || '',
      u.pendingOffHire ? 'YES' : 'NO',
      u.replacedUnitId || '',
      u.reason || ''
    ]);
    downloadCsvFile(`MPS_Monthly_Roster_${AuthModule.currentSite}_${this.selectedMonth}.csv`, headers, rows, btn);
    showToast('Monthly fleet roster exported to CSV.', 'success');
  },

  async saveBulkStatus(forceSave = false) {
    const isOverrideActive = this.isSuperadmin() && this.forceOverride;
    if ((this.lockState.mode === 'HISTORICAL_FROZEN' || this.lockState.mode === 'NEXT_MONTH_LOCKED') && !isOverrideActive) {
      showToast(
        this.lockState.mode === 'NEXT_MONTH_LOCKED'
          ? 'Next month planning for Planner opens on Day 25 of the current month.'
          : 'Historical roster period is permanently locked.',
        'error'
      );
      return;
    }

    const btn = document.getElementById('btn-save-bulk-status');
    const changedUnits = this.rosterUnits.filter(
      (u) =>
        u.status !== u._origStatus ||
        Boolean(u.pendingOffHire) !== u._origPending ||
        (u.replacedUnitId || '') !== u._origReplaced ||
        (u.reason || '') !== u._origReason ||
        (u.effectiveDate || '') !== (u._origEffectiveDate || '') ||
        (u.shiftPattern || '2_SHIFT') !== (u._origShiftPattern || '2_SHIFT') ||
        String(u.workArea || '').trim() !== String(u._origWorkArea || '').trim()
    );

    if (changedUnits.length === 0 && !forceSave && this.isMaterialized) {
      showToast('No roster changes detected.', 'warning');
      return;
    }

    if (isOverrideActive) {
      const missingReason = changedUnits.find((u) => u.status !== u._origStatus && !String(u.reason || '').trim());
      if (missingReason) {
        showToast(`Technical override reason is required for unit ${missingReason.unitId} before saving.`, 'error');
        return;
      }
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Saving Roster...';
    }

    const unitsToSave = (this.isMaterialized && !forceSave && changedUnits.length > 0)
      ? changedUnits
      : this.rosterUnits;

    const payloadUnits = unitsToSave.map((u) => ({
      unitId: u.unitId,
      status: u.status,
      shiftPattern: u.shiftPattern || '2_SHIFT',
      pendingOffHire: Boolean(u.pendingOffHire),
      replacedUnitId: u.replacedUnitId || '',
      reason: u.reason || '',
      pullInType: u.pullInType || '',
      effectiveDate: u.effectiveDate || '',
      workArea: String(u.workArea || '').trim(),
      workAreaChanged: String(u.workArea || '').trim() !== String(u._origWorkArea || '').trim()
    }));

    const res = await callBackendApi('MANAGE_UNIT_POPULATION', {
      mode: 'SAVE_MONTHLY_ROSTER',
      site: AuthModule.currentSite,
      month: this.selectedMonth,
      forceOverride: isOverrideActive,
      units: payloadUnits
    });

    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Save Roster Changes';
    }

    if (res.status === 'success') {
      showToast(res.message, 'success');
      if (res.rosterData && res.rosterData.status === 'success') {
        this.applyRosterPayload(res.rosterData, this.selectedMonth);
      } else {
        await this.loadMonth();
      }
    } else {
      showToast(res.message || 'Failed to save monthly fleet roster.', 'error');
    }
  }
};