/**
 * dashboard-history.js
 * KPI Dashboard Module & KPI History Module
 * Machine Performance System (MPS) v2.0 - PT. KTC Coal Mining & Energy
 * System Architect & Designed by: Adi Pranata
 * Copyright (c) 2026 Adi Pranata. All Rights Reserved.
 */

/* ============================================================================
 * 2. KPI DASHBOARD MODULE
 * ============================================================================ */
const DashboardModule = {
  trendChartInstance: null,
  paretoChartInstance: null,
  latestData: null,
  sortState: { field: 'unitId', asc: true },
  _loadSeq: 0,

  init() {
    const startInput = document.getElementById('dash-start-date');
    const endInput = document.getElementById('dash-end-date');
    if (startInput && endInput && (!startInput.value || !endInput.value)) {
      this.applyDatePreset('MTD', false);
    }
  },

  clearPresetHighlight() {
    document.querySelectorAll('.dash-preset-btn').forEach((btn) => {
      btn.classList.remove('bg-blue-600', 'text-white', 'border-blue-600');
      btn.classList.add('bg-slate-100', 'text-slate-700', 'border-slate-200');
    });
  },

  applyDatePreset(preset, triggerLoad = true) {
    const startInput = document.getElementById('dash-start-date');
    const endInput = document.getElementById('dash-end-date');
    if (!startInput || !endInput) return;

    const todayWib = getTodayWibYMD();
    const [curY, curM] = todayWib.split('-').map(Number);

    let startStr = '';
    let endStr = todayWib;
    let label = '';

    if (preset === 'MTD') {
      startStr = `${todayWib.slice(0, 7)}-01`;
      label = 'Month-to-Date (MTD)';
    } else if (preset === 'LAST_7') {
      startStr = getWibDateOffsetYMD(-6, todayWib);
      label = 'Last 7 Days';
    } else if (preset === 'YESTERDAY') {
      const yest = getWibDateOffsetYMD(-1, todayWib);
      startStr = yest;
      endStr = yest;
      label = 'Yesterday';
    } else if (preset === 'LAST_MONTH') {
      const lastDayPrev = new Date(Date.UTC(curY, curM - 1, 0, 12, 0, 0));
      const py = lastDayPrev.getUTCFullYear();
      const pm = String(lastDayPrev.getUTCMonth() + 1).padStart(2, '0');
      const pd = String(lastDayPrev.getUTCDate()).padStart(2, '0');
      startStr = `${py}-${pm}-01`;
      endStr = `${py}-${pm}-${pd}`;
      label = 'Last Month';
    }

    startInput.value = startStr;
    endInput.value = endStr;

    document.querySelectorAll('.dash-preset-btn').forEach((btn) => {
      const isMatch = btn.getAttribute('data-preset') === preset;
      if (isMatch) {
        btn.classList.remove('bg-slate-100', 'text-slate-700', 'border-slate-200');
        btn.classList.add('bg-blue-600', 'text-white', 'border-blue-600');
      } else {
        btn.classList.remove('bg-blue-600', 'text-white', 'border-blue-600');
        btn.classList.add('bg-slate-100', 'text-slate-700', 'border-slate-200');
      }
    });

    if (triggerLoad) {
      showToast(`Period applied: ${label} (${startStr} to ${endStr})`, 'info');
      this.load();
    }
  },

  async load() {
    this.init();

    const startDate = document.getElementById('dash-start-date')?.value;
    const endDate = document.getElementById('dash-end-date')?.value;
    const model = document.getElementById('dash-filter-model')?.value || 'ALL';
    const statusBox = document.getElementById('dash-status-msg');

    if (!startDate || !endDate) return;

    if (statusBox) {
      statusBox.textContent = 'Loading KPI metrics...';
      statusBox.className = 'text-xs text-blue-600 font-medium';
    }

    const reqSeq = ++this._loadSeq;
    const res = await callBackendApi('GET_DASHBOARD_KPI', {
      site: AuthModule.currentSite,
      startDate: startDate,
      endDate: endDate,
      model: model
    });
    if (reqSeq !== this._loadSeq) return;

    if (res.status === 'success') {
      this.latestData = res;
      const target = res.target || APP_CONFIG.KPI_TARGET;
      this.renderKpiCards(res.overall, target);
      this.renderTimeDistributionBar(res.overall);
      this.renderTrendChart(res.trend || [], target);
      this.renderParetoChart(res.pareto || []);
      this.renderActiveBreakdowns(res.activeBreakdowns || []);
      this.renderModelTable(res.byModel || [], target);
      this.renderUnitTable();

      if (statusBox) {
        statusBox.textContent = `KPI metrics for ${res.site} (${startDate} to ${endDate}) updated.`;
        statusBox.className = 'text-xs text-emerald-600 font-semibold';
      }
    } else if (statusBox) {
      statusBox.textContent = res.message || 'Failed to load KPI dashboard.';
      statusBox.className = 'text-xs text-rose-600 font-semibold';
    }
  },

  renderKpiCards(overall, target) {
    if (!overall) return;

    const setPercentCard = (idVal, idBadge, val) => {
      const elVal = document.getElementById(idVal);
      const elBadge = document.getElementById(idBadge);
      if (elVal) elVal.textContent = val.toFixed(2) + '%';
      if (elBadge) {
        const isPass = val >= target;
        elBadge.textContent = isPass ? `Target ≥ ${target}% (Passed)` : `Target ≥ ${target}% (Below)`;
        elBadge.className = isPass
          ? 'inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded bg-emerald-100 text-emerald-700'
          : 'inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded bg-rose-100 text-rose-700';
      }
    };

    setPercentCard('kpi-val-pa', 'kpi-badge-pa', overall.pa || 0);
    setPercentCard('kpi-val-ma', 'kpi-badge-ma', overall.ma || 0);
    setPercentCard('kpi-val-ua', 'kpi-badge-ua', overall.ua || 0);

    const mttrVal = Number(overall.mttr) || 0;
    const elMttr = document.getElementById('kpi-val-mttr');
    const badgeMttr = document.getElementById('kpi-badge-mttr');
    if (elMttr) elMttr.textContent = mttrVal.toFixed(2) + ' Hrs';
    if (badgeMttr) {
      const ok = mttrVal <= APP_CONFIG.MTTR_TARGET;
      badgeMttr.textContent = ok ? `Target ≤ ${APP_CONFIG.MTTR_TARGET}h (Optimal)` : `Target ≤ ${APP_CONFIG.MTTR_TARGET}h (High)`;
      badgeMttr.className = ok
        ? 'inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded bg-emerald-100 text-emerald-700'
        : 'inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded bg-amber-100 text-amber-800';
    }

    const mtbrVal = Number(overall.mtbr) || 0;
    const elMtbr = document.getElementById('kpi-val-mtbr');
    const badgeMtbr = document.getElementById('kpi-badge-mtbr');
    if (elMtbr) elMtbr.textContent = mtbrVal.toFixed(2) + ' Hrs';
    if (badgeMtbr) {
      const ok = mtbrVal >= APP_CONFIG.MTBR_TARGET;
      badgeMtbr.textContent = ok ? `Target ≥ ${APP_CONFIG.MTBR_TARGET}h (Optimal)` : `Target ≥ ${APP_CONFIG.MTBR_TARGET}h (Watch)`;
      badgeMtbr.className = ok
        ? 'inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded bg-emerald-100 text-emerald-700'
        : 'inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded bg-amber-100 text-amber-800';
    }
  },

  renderTimeDistributionBar(overall) {
    if (!overall) return;
    const wh = Number(overall.wh) || 0;
    const bdUnsch = Number(overall.bdUnsched) || 0;
    const bdSch = Number(overall.bdSched) || 0;
    const rain = Number(overall.rainHrs) || 0;
    const stby = Number(overall.stbyHrs) || 0;
    const totalCal = Math.round((wh + bdUnsch + bdSch + rain + stby) * 10) / 10;

    const calBadge = document.getElementById('kpi-total-cal-badge');
    if (calBadge) calBadge.textContent = `Total Calendar: ${totalCal.toFixed(1)} Hrs (100%)`;

    const pct = (val) => (totalCal > 0 ? (val / totalCal) * 100 : 0);
    const pWh = pct(wh);
    const pUnsch = pct(bdUnsch);
    const pSch = pct(bdSch);
    const pRain = pct(rain);
    const pStby = pct(stby);

    const setLeg = (id, hrs, p, extra = '') => {
      const el = document.getElementById(id);
      if (el) el.textContent = `${hrs.toFixed(1)}h (${p.toFixed(1)}%)${extra}`;
    };

    setLeg('leg-wh', wh, pWh);
    setLeg('leg-bd-unsch', bdUnsch, pUnsch, overall.freqUnsched ? ` • ${overall.freqUnsched}x` : '');
    setLeg('leg-bd-sch', bdSch, pSch);
    setLeg('leg-rain', rain, pRain);
    setLeg('leg-stby', stby, pStby);

    const bar = document.getElementById('kpi-time-bar');
    if (!bar) return;

    if (totalCal <= 0) {
      bar.innerHTML = '<div class="w-full flex items-center justify-center text-slate-400">No calendar hours recorded</div>';
      return;
    }

    const segments = [
      { label: 'Working (WH)', hrs: wh, p: pWh, bg: 'bg-emerald-500' },
      { label: 'BD Unscheduled', hrs: bdUnsch, p: pUnsch, bg: 'bg-rose-500' },
      { label: 'BD Scheduled', hrs: bdSch, p: pSch, bg: 'bg-amber-400 text-slate-900' },
      { label: 'Rain / Slippery', hrs: rain, p: pRain, bg: 'bg-sky-500' },
      { label: 'Standby', hrs: stby, p: pStby, bg: 'bg-slate-400' }
    ];

    bar.innerHTML = segments
      .filter((s) => s.p > 0)
      .map((s) => {
        const innerText = s.p >= 7 ? `${s.p.toFixed(1)}%` : '';
        return `<div style="width: ${s.p.toFixed(2)}%" title="${s.label}: ${s.hrs.toFixed(1)} Hrs (${s.p.toFixed(1)}%)"
          class="${s.bg} h-full flex items-center justify-center transition-all duration-300 border-r border-white/20 last:border-r-0">
          ${innerText}
        </div>`;
      })
      .join('');
  },

  renderTrendChart(trendList, target) {
    const canvas = document.getElementById('chart-kpi-trend');
    if (!canvas || typeof Chart === 'undefined') return;
    if (this.trendChartInstance) this.trendChartInstance.destroy();

    const labels = trendList.map((t) => t.date.slice(5));
    this.trendChartInstance = new Chart(canvas, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'PA (%)',
            data: trendList.map((t) => t.pa),
            borderColor: '#2563eb',
            backgroundColor: 'rgba(37, 99, 235, 0.1)',
            tension: 0.25,
            borderWidth: 2
          },
          {
            label: 'MA (%)',
            data: trendList.map((t) => t.ma),
            borderColor: '#059669',
            backgroundColor: 'rgba(5, 150, 105, 0.1)',
            tension: 0.25,
            borderWidth: 2
          },
          {
            label: 'UA (%)',
            data: trendList.map((t) => t.ua),
            borderColor: '#d97706',
            backgroundColor: 'rgba(217, 119, 6, 0.1)',
            tension: 0.25,
            borderWidth: 2
          },
          {
            label: `Target (${target}%)`,
            data: trendList.map(() => target),
            borderColor: '#e11d48',
            borderDash: [5, 5],
            borderWidth: 1.5,
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { min: 0, max: 100, ticks: { callback: (v) => v + '%' } }
        }
      }
    });
  },

  renderParetoChart(paretoList) {
    const canvas = document.getElementById('chart-component-pareto');
    if (!canvas || typeof Chart === 'undefined') return;
    if (this.paretoChartInstance) this.paretoChartInstance.destroy();

    const top10 = paretoList.slice(0, 10);
    this.paretoChartInstance = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: top10.map((p) => p.component),
        datasets: [
          {
            label: 'Unscheduled BD Hours',
            data: top10.map((p) => p.totalHours),
            backgroundColor: '#f43f5e',
            borderRadius: 4
          }
        ]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } }
      }
    });
  },

  /**
   * Calculates Pure BD Hours (excluding meal breaks 12:00-13:00 & 00:00-01:00, and off-shift gaps)
   * anchored strictly to WIB (UTC+7) from BD Start Time up to current WIB time (or filter endDate).
   */
  calculateDownDuration(startDate, timeIn, shiftOrUnit = '') {
    if (!startDate) return { text: '-', isCritical: false };
    const cleanTime = String(timeIn || '06:00').trim().padStart(5, '0');
    const startMs = Date.parse(`${startDate}T${cleanTime}:00+07:00`);
    if (isNaN(startMs)) return { text: '-', isCritical: false };

    let resolvedShift = String(shiftOrUnit || '').trim().toUpperCase();
    if (resolvedShift && resolvedShift !== '1_SHIFT' && resolvedShift !== '2_SHIFT') {
      const fromLatest = (this.latestData?.byUnit || []).find((u) => u.unitId === shiftOrUnit);
      const fromMaster = (AuthModule.masterData?.units || []).find((u) => u.unitId === shiftOrUnit);
      resolvedShift = String(fromLatest?.shiftPattern || fromMaster?.shiftPattern || '2_SHIFT').toUpperCase();
    }
    const isOneShift = resolvedShift === '1_SHIFT';

    let refEndMs = Date.now();
    const filterEnd = document.getElementById('dash-end-date')?.value || '';
    const todayWib = getTodayWibYMD();
    if (filterEnd && filterEnd < todayWib) {
      const endShiftTime = isOneShift ? '17:00:00' : '05:00:00';
      let endOfFilterMs = Date.parse(`${filterEnd}T${endShiftTime}+07:00`);
      if (!isOneShift && !isNaN(endOfFilterMs)) {
        endOfFilterMs += 24 * 3600000;
      }
      if (!isNaN(endOfFilterMs)) {
        refEndMs = Math.min(refEndMs, endOfFilterMs);
      }
    }

    if (refEndMs <= startMs) {
      return { text: '0.0 Hrs', isCritical: false };
    }

    const overlap = (a1, a2, b1, b2) => Math.max(0, (Math.min(a2, b2) - Math.max(a1, b1)) / 3600000);
    const startWibStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date(startMs));
    const endWibStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date(refEndMs));

    const sp = startWibStr.split('-').map(Number);
    const ep = endWibStr.split('-').map(Number);
    let cur = new Date(Date.UTC(sp[0], sp[1] - 1, sp[2], 12, 0, 0));
    const endDay = new Date(Date.UTC(ep[0], ep[1] - 1, ep[2], 12, 0, 0));

    let totalPureHrs = 0;
    let guard = 0;
    while (cur.getTime() <= endDay.getTime() && guard < 180) {
      const y = cur.getUTCFullYear();
      const m = String(cur.getUTCMonth() + 1).padStart(2, '0');
      const d = String(cur.getUTCDate()).padStart(2, '0');
      const ymd = `${y}-${m}-${d}`;
      const isFri = cur.getUTCDay() === 5;

      const dStart = Date.parse(`${ymd}T06:00:00+07:00`);
      const dEnd = Date.parse(`${ymd}T${isFri ? '16:00:00' : '17:00:00'}+07:00`);
      const dRest1 = Date.parse(`${ymd}T12:00:00+07:00`);
      const dRest2 = Date.parse(`${ymd}T13:00:00+07:00`);
      const dayPure = Math.max(0, overlap(startMs, refEndMs, dStart, dEnd) - overlap(startMs, refEndMs, dRest1, dRest2));

      let nightPure = 0;
      if (!isOneShift) {
        const nStart = Date.parse(`${ymd}T18:00:00+07:00`);
        const nRest1 = nStart + 6 * 3600000;
        const nRest2 = nStart + 7 * 3600000;
        const nEnd = nStart + 11 * 3600000;
        nightPure = Math.max(0, overlap(startMs, refEndMs, nStart, nEnd) - overlap(startMs, refEndMs, nRest1, nRest2));
      }

      totalPureHrs += dayPure + nightPure;
      cur.setUTCDate(cur.getUTCDate() + 1);
      guard++;
    }

    const roundedHrs = Math.round(totalPureHrs * 10) / 10;
    return {
      text: `${roundedHrs.toFixed(1)} Hrs`,
      isCritical: roundedHrs >= 20
    };
  },

  getCategoryLabel(unitId, model, directCategory = '') {
    if (directCategory) return directCategory;
    const allUnits = AuthModule.masterData.allSiteUnits || AuthModule.masterData.units || [];
    if (unitId) {
      const uidLower = String(unitId).trim().toLowerCase();
      const matchUnit = allUnits.find((u) => String(u.unitId || '').trim().toLowerCase() === uidLower);
      if (matchUnit && matchUnit.category) return matchUnit.category;
    }
    if (model) {
      const mLower = String(model).trim().toLowerCase();
      const matchModel = allUnits.find((u) => String(u.model || '').trim().toLowerCase() === mLower && u.category);
      if (matchModel) return matchModel.category;
    }
    return '';
  },

  renderActiveBreakdowns(list) {
    const tbody = document.getElementById('tbody-active-bd');
    const badge = document.getElementById('badge-active-bd-count');
    if (!tbody) return;

    if (badge) badge.textContent = `${list.length} Units Down`;

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="px-4 py-4 text-center text-xs text-slate-400">
            No units currently in active Breakdown (Open) status.
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((item) => {
        const hasDbPure = item.pureBdHours !== undefined && item.pureBdHours !== null && !isNaN(Number(item.pureBdHours));
        const pureVal = hasDbPure ? Math.round(Number(item.pureBdHours) * 10) / 10 : null;
        const dur = hasDbPure
          ? { text: `${pureVal.toFixed(1)} Hrs`, isCritical: pureVal >= 20 }
          : this.calculateDownDuration(item.startDate, item.timeIn, item.shiftPattern || item.unitId);
        const durBadge = dur.isCritical
          ? `<span class="px-2 py-0.5 text-[11px] font-bold bg-rose-600 text-white rounded">${dur.text} (&ge;20h)</span>`
          : `<span class="px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800 rounded">${dur.text}</span>`;

        const catLabel = this.getCategoryLabel(item.unitId, item.model, item.category);
        return `
          <tr class="border-b border-slate-100 text-xs hover:bg-rose-50/40">
            <td class="px-3 py-2 font-bold text-rose-700">${escapeHtml(item.unitId)}</td>
            <td class="px-3 py-2 font-medium text-slate-700">
              <div>${escapeHtml(item.model)}</div>
              ${catLabel ? `<div class="text-[10px] font-normal text-slate-500 dark:text-slate-400 leading-tight">${escapeHtml(catLabel)}</div>` : ''}
            </td>
            <td class="px-3 py-2">${escapeHtml(item.startDate)} (${escapeHtml(item.timeIn)})</td>
            <td class="px-3 py-2">${durBadge}</td>
            <td class="px-3 py-2"><span class="px-1.5 py-0.5 bg-slate-200 rounded font-semibold">${escapeHtml(item.code)}</span></td>
            <td class="px-3 py-2">${escapeHtml(item.location || '-')}</td>
            <td class="px-3 py-2 text-slate-600">${escapeHtml(item.problem || '-')}</td>
          </tr>`;
      })
      .join('');
  },

  renderModelTable(list, target) {
    const tbody = document.getElementById('tbody-kpi-model');
    const tfoot = document.getElementById('tfoot-kpi-model');
    if (!tbody) return;

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="14" class="px-4 py-6 text-center text-sm text-slate-400">No model records found for this period.</td></tr>`;
      if (tfoot) tfoot.innerHTML = '';
      return;
    }

    tbody.innerHTML = list
      .map((m) => {
        const catLabel = this.getCategoryLabel('', m.model, m.category);
        return `
        <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
          <td class="px-3 py-2.5 font-bold text-slate-800">
            <div>${escapeHtml(m.model)}</div>
            ${catLabel ? `<div class="text-[10px] font-normal text-slate-500 dark:text-slate-400 leading-tight">${escapeHtml(catLabel)}</div>` : ''}
          </td>
          <td class="px-3 py-2.5 text-slate-600 font-medium whitespace-nowrap">${escapeHtml(m.shiftLabel || `${m.unitCount || 0} Unit`)}</td>
          <td class="px-3 py-2.5 text-right">${m.wh.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right text-rose-600 font-medium">${m.bdUnsched.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right font-semibold text-slate-700">${Number(m.freqUnsched) || 0}</td>
          <td class="px-3 py-2.5 text-right font-semibold text-rose-600">${(Number(m.bdSharePct) || 0).toFixed(1)}%</td>
          <td class="px-3 py-2.5 text-right text-amber-600">${m.bdSched.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${m.stbyHrs.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right font-bold ${m.pa >= target ? 'text-emerald-600' : 'text-rose-600'}">${m.pa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right font-bold ${m.ma >= target ? 'text-emerald-600' : 'text-rose-600'}">${m.ma.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right font-bold ${m.ua >= target ? 'text-emerald-600' : 'text-rose-600'}">${m.ua.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right font-semibold text-slate-700">${m.mttr.toFixed(2)}h</td>
          <td class="px-3 py-2.5 text-right font-semibold text-slate-700">${m.mtbr.toFixed(2)}h</td>
          <td class="px-3 py-2.5 text-slate-600 text-[11px]">${escapeHtml(m.topComponent || '-')}</td>
        </tr>`;
      })
      .join('');

    if (tfoot && this.latestData && this.latestData.overall) {
      const ov = this.latestData.overall;
      const totalPop = (this.latestData.byUnit || []).length;
      const topGlobalComp = (this.latestData.pareto && this.latestData.pareto.length > 0)
        ? this.latestData.pareto[0].component
        : '-';
      tfoot.innerHTML = `
        <tr>
          <td class="px-3 py-2.5 uppercase">Total / Fleet Avg</td>
          <td class="px-3 py-2.5 whitespace-nowrap">${totalPop} Units</td>
          <td class="px-3 py-2.5 text-right">${ov.wh.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right text-rose-600">${ov.bdUnsched.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${Number(ov.freqUnsched) || 0}</td>
          <td class="px-3 py-2.5 text-right">${ov.bdUnsched > 0 ? '100.0%' : '0.0%'}</td>
          <td class="px-3 py-2.5 text-right text-amber-600">${ov.bdSched.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${ov.stbyHrs.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right ${ov.pa >= target ? 'text-emerald-600' : 'text-rose-600'}">${ov.pa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right ${ov.ma >= target ? 'text-emerald-600' : 'text-rose-600'}">${ov.ma.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right ${ov.ua >= target ? 'text-emerald-600' : 'text-rose-600'}">${ov.ua.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right">${ov.mttr.toFixed(2)}h</td>
          <td class="px-3 py-2.5 text-right">${ov.mtbr.toFixed(2)}h</td>
          <td class="px-3 py-2.5 font-normal text-[11px] text-slate-600">${escapeHtml(topGlobalComp)}</td>
        </tr>`;
    }
  },

  sortUnitBy(field) {
    if (this.sortState.field === field) {
      this.sortState.asc = !this.sortState.asc;
    } else {
      this.sortState.field = field;
      this.sortState.asc = field === 'unitId' || field === 'model';
    }
    this.renderUnitTable();
  },

  renderUnitTable() {
    const tbody = document.getElementById('tbody-kpi-unit');
    if (!tbody || !this.latestData) return;

    const target = this.latestData.target || APP_CONFIG.KPI_TARGET;
    const statusFilter = document.getElementById('dash-unit-target-filter')?.value || 'ALL';
    const searchVal = String(document.getElementById('dash-unit-search')?.value || '').trim().toLowerCase();

    let list = [...(this.latestData.byUnit || [])];

    list = list.filter((u) => {
      if (statusFilter === 'BELOW' && u.pa >= target) return false;
      if (statusFilter === 'PASS' && u.pa < target) return false;
      if (searchVal) {
        const catLabel = this.getCategoryLabel(u.unitId, u.model, u.category).toLowerCase();
        return u.unitId.toLowerCase().includes(searchVal) ||
          u.model.toLowerCase().includes(searchVal) ||
          catLabel.includes(searchVal);
      }
      return true;
    });

    const { field, asc } = this.sortState;
    list.sort((a, b) => {
      const valA = a[field];
      const valB = b[field];
      if (typeof valA === 'string') {
        return asc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return asc ? valA - valB : valB - valA;
    });

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="14" class="px-4 py-6 text-center text-sm text-slate-400">No matching unit records found.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((u) => {
        const catLabel = this.getCategoryLabel(u.unitId, u.model, u.category);
        const rosterBadge = u.rosterStatus === 'SW'
          ? '<span class="px-1.5 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-800 rounded">SW</span>'
          : '<span class="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 rounded">W</span>';
        const shiftBadge = u.shiftPattern === '1_SHIFT'
          ? '<span class="px-1.5 py-0.5 text-[10px] font-semibold bg-amber-100 text-amber-900 rounded">1-Shift</span>'
          : '<span class="px-1.5 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-600 rounded">2-Shift</span>';
        const isPass = u.pa >= target;
        const targetBadge = isPass
          ? '<span class="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 rounded">PASS</span>'
          : '<span class="px-2 py-0.5 text-[10px] font-bold bg-rose-100 text-rose-700 rounded">BELOW</span>';

        return `
        <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
          <td class="px-3 py-2 font-bold text-slate-800 whitespace-nowrap">${escapeHtml(u.unitId)}</td>
          <td class="px-3 py-2 text-slate-600">
            <div class="font-medium text-slate-700">${escapeHtml(u.model)}</div>
            ${catLabel ? `<div class="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">${escapeHtml(catLabel)}</div>` : ''}
          </td>
          <td class="px-3 py-2 whitespace-nowrap"><div class="inline-flex items-center gap-1">${rosterBadge}${shiftBadge}</div></td>
          <td class="px-3 py-2 text-right">${u.wh.toFixed(1)}</td>
          <td class="px-3 py-2 text-right text-rose-600 font-medium">${u.bdUnsched.toFixed(1)}</td>
          <td class="px-3 py-2 text-right font-semibold text-slate-700">${Number(u.freqUnsched) || 0}</td>
          <td class="px-3 py-2 text-right text-amber-600">${u.bdSched.toFixed(1)}</td>
          <td class="px-3 py-2 text-right">${u.stbyHrs.toFixed(1)}</td>
          <td class="px-3 py-2 text-right font-bold ${isPass ? 'text-emerald-600' : 'text-rose-600'}">${u.pa.toFixed(2)}%</td>
          <td class="px-3 py-2 text-right font-bold ${u.ma >= target ? 'text-emerald-600' : 'text-rose-600'}">${u.ma.toFixed(2)}%</td>
          <td class="px-3 py-2 text-right font-bold ${u.ua >= target ? 'text-emerald-600' : 'text-rose-600'}">${u.ua.toFixed(2)}%</td>
          <td class="px-3 py-2 text-right font-semibold text-slate-700">${u.mttr.toFixed(2)}h</td>
          <td class="px-3 py-2 text-right font-semibold text-slate-700">${u.mtbr.toFixed(2)}h</td>
          <td class="px-3 py-2 text-center">${targetBadge}</td>
        </tr>`;
      })
      .join('');
  },

  exportToCsv() {
    if (!this.latestData) {
      showToast('No KPI data available to export.', 'warning');
      return;
    }

    const btn = document.getElementById('btn-dash-export-csv');
    const startDate = document.getElementById('dash-start-date')?.value || 'report';
    const endDate = document.getElementById('dash-end-date')?.value || '';
    const headers = ['Site', 'Period_From', 'Period_To', 'Unit_ID', 'Model', 'WH_Hrs', 'BD_Unsched_Hrs', 'Freq_Unsched', 'BD_Sched_Hrs', 'Standby_Hrs', 'PA_Pct', 'MA_Pct', 'UA_Pct', 'MTTR_Hrs', 'MTBR_Hrs'];
    const rows = (this.latestData.byUnit || []).map((u) => [
      AuthModule.currentSite,
      startDate,
      endDate,
      u.unitId,
      u.model,
      u.wh.toFixed(2),
      u.bdUnsched.toFixed(2),
      Number(u.freqUnsched) || 0,
      u.bdSched.toFixed(2),
      u.stbyHrs.toFixed(2),
      u.pa.toFixed(2),
      u.ma.toFixed(2),
      u.ua.toFixed(2),
      u.mttr.toFixed(2),
      u.mtbr.toFixed(2)
    ]);

    downloadCsvFile(`MPS_KPI_Summary_${AuthModule.currentSite}_${startDate}_to_${endDate}.csv`, headers, rows, btn);
    showToast('KPI summary exported to CSV.', 'success');
  },

  exportToExcel() {
    if (!this.latestData || typeof XLSX === 'undefined') {
      showToast('Excel export engine is not ready.', 'warning');
      return;
    }

    const wb = XLSX.utils.book_new();
    const wsModel = XLSX.utils.json_to_sheet(this.latestData.byModel || []);
    const wsUnit = XLSX.utils.json_to_sheet(this.latestData.byUnit || []);

    XLSX.utils.book_append_sheet(wb, wsModel, 'KPI_By_Model');
    XLSX.utils.book_append_sheet(wb, wsUnit, 'KPI_By_Unit');

    const startDate = document.getElementById('dash-start-date')?.value || 'report';
    const endDate = document.getElementById('dash-end-date')?.value || '';
    XLSX.writeFile(wb, `MPS_KPI_Report_${AuthModule.currentSite}_${startDate}_to_${endDate}.xlsx`);
    showToast('KPI report exported to Excel (.xlsx).', 'success');
  }
};

/* ============================================================================
 * 3. KPI HISTORY MODULE
 * ============================================================================ */
const HistoryModule = {
  data: null,
  sortState: { field: 'date', asc: false },

  init() {
    const picker = document.getElementById('hist-month-picker');
    if (picker && !picker.value) {
      picker.value = getCurrentWibYM();
    }
  },

  clearDateFilter() {
    const dateInput = document.getElementById('hist-date-filter');
    if (dateInput) dateInput.value = '';
    this.render();
  },

  sortBy(field) {
    if (this.sortState.field === field) {
      this.sortState.asc = !this.sortState.asc;
    } else {
      this.sortState.field = field;
      this.sortState.asc = ['unitId', 'model', 'dayName'].includes(field);
    }
    this.render();
  },

  getSortIndicator(field) {
    if (this.sortState.field !== field) return '<span class="opacity-40">&#8597;</span>';
    return this.sortState.asc ? '<span class="text-blue-600">&#9650;</span>' : '<span class="text-blue-600">&#9660;</span>';
  },

  getFilteredRows() {
    if (!this.data) return [];
    const mode = document.getElementById('hist-view-mode')?.value || 'DAILY';
    const modelFilter = document.getElementById('hist-filter-model')?.value || 'ALL';
    const dateFilter = document.getElementById('hist-date-filter')?.value || '';
    const statusFilter = document.getElementById('hist-filter-status')?.value || 'ALL';
    const keyword = String(document.getElementById('hist-search-input')?.value || '').trim().toLowerCase();
    const target = this.data.target || APP_CONFIG.KPI_TARGET;

    const sourceList = mode === 'DAILY' ? (this.data.dailyHistory || []) : (this.data.unitHistory || []);
    const filtered = sourceList.filter((r) => {
      if (mode === 'UNIT' && modelFilter !== 'ALL' && r.model !== modelFilter) return false;
      if (dateFilter && r.date !== dateFilter) return false;
      if (statusFilter === 'PASS' && r.pa < target) return false;
      if (statusFilter === 'BELOW' && r.pa >= target) return false;
      if (keyword) {
        if (mode === 'DAILY') {
          if (!r.date.includes(keyword) && !(r.dayName || '').toLowerCase().includes(keyword)) return false;
        } else {
          if (
            !r.date.includes(keyword) &&
            !(r.unitId || '').toLowerCase().includes(keyword) &&
            !(r.model || '').toLowerCase().includes(keyword)
          ) {
            return false;
          }
        }
      }
      return true;
    });

    const { field, asc } = this.sortState;
    filtered.sort((a, b) => {
      const valA = a[field] !== undefined ? a[field] : (typeof a.date === 'string' ? a.date : 0);
      const valB = b[field] !== undefined ? b[field] : (typeof b.date === 'string' ? b.date : 0);
      if (typeof valA === 'string' && typeof valB === 'string') {
        const cmp = valA.localeCompare(valB);
        if (cmp !== 0) return asc ? cmp : -cmp;
        return (b.date || '').localeCompare(a.date || '');
      }
      const diff = (Number(valA) || 0) - (Number(valB) || 0);
      if (diff !== 0) return asc ? diff : -diff;
      return (b.date || '').localeCompare(a.date || '');
    });

    return filtered;
  },

  computeAggregate(rows) {
    let sumCal = 0;
    let sumWh = 0;
    let sumUnsch = 0;
    let sumSch = 0;
    let sumRain = 0;
    let sumStby = 0;
    let sumFreq = 0;

    rows.forEach((r) => {
      sumCal += Number(r.calHrs) || 0;
      sumWh += Number(r.wh) || 0;
      sumUnsch += Number(r.bdUnsched) || 0;
      sumSch += Number(r.bdSched) || 0;
      sumRain += Number(r.rainHrs) || 0;
      sumStby += Number(r.stbyHrs) || 0;
      sumFreq += Number(r.freqUnsched) || 0;
    });

    const avail = Math.max(0, sumCal - sumUnsch - sumSch);
    const totPa = sumCal > 0 ? (avail / sumCal) * 100 : 0;
    const totMa = sumWh + sumUnsch > 0 ? (sumWh / (sumWh + sumUnsch)) * 100 : (sumCal > 0 ? 100 : 0);
    const totUa = avail > 0 ? (sumWh / avail) * 100 : 0;
    const totMttr = sumFreq > 0 ? sumUnsch / sumFreq : 0;
    const totMtbr = sumFreq > 0 ? sumWh / sumFreq : sumWh;

    return { sumCal, sumWh, sumUnsch, sumSch, sumRain, sumStby, sumFreq, totPa, totMa, totUa, totMttr, totMtbr };
  },

  updateSummaryStrip(agg, target) {
    const elWh = document.getElementById('hist-sum-wh');
    const elCal = document.getElementById('hist-sum-cal');
    const elBd = document.getElementById('hist-sum-bd');
    const elFreq = document.getElementById('hist-sum-freq');
    const elPa = document.getElementById('hist-sum-pa');
    const elMa = document.getElementById('hist-sum-ma');
    const elRel = document.getElementById('hist-sum-reliability');

    if (elWh) elWh.textContent = `${agg.sumWh.toFixed(1)} Hrs`;
    if (elCal) elCal.textContent = `of ${agg.sumCal.toFixed(1)} Cal Hrs`;
    if (elBd) elBd.textContent = `${agg.sumUnsch.toFixed(1)}h / ${agg.sumSch.toFixed(1)}h`;
    if (elFreq) elFreq.textContent = `${agg.sumFreq} Unsched Event${agg.sumFreq === 1 ? '' : 's'}`;

    if (elPa) {
      elPa.textContent = `${agg.totPa.toFixed(2)}%`;
      elPa.className = `text-lg font-extrabold mt-0.5 ${agg.sumCal > 0 && agg.totPa >= target ? 'text-emerald-600' : agg.sumCal > 0 ? 'text-rose-600' : 'text-slate-900'}`;
    }
    if (elMa) {
      elMa.textContent = `${agg.totMa.toFixed(2)}%`;
      elMa.className = `text-lg font-extrabold mt-0.5 ${agg.sumCal > 0 && agg.totMa >= target ? 'text-emerald-600' : agg.sumCal > 0 ? 'text-rose-600' : 'text-slate-900'}`;
    }
    if (elRel) {
      elRel.textContent = `${agg.totMttr.toFixed(2)}h / ${agg.totMtbr.toFixed(2)}h`;
    }
  },

  openBdModal(dateYMD, unitId, category) {
    if (!this.data) return;
    const modal = document.getElementById('modal-hist-bd-details');
    const titleEl = document.getElementById('modal-hist-bd-title');
    const subEl = document.getElementById('modal-hist-bd-subtitle');
    const tbody = document.getElementById('tbody-hist-bd-modal');
    const totalEl = document.getElementById('modal-hist-bd-total');
    if (!modal || !tbody) return;

    const allLogs = this.data.breakdownDetails || [];
    let matches = allLogs.filter((d) => {
      if (dateYMD && d.date !== dateYMD) return false;
      if (unitId && d.unitId !== unitId) return false;
      if (category && d.category !== category) return false;
      return true;
    });

    if (matches.length === 0 && category) {
      matches = allLogs.filter((d) => d.date === dateYMD && (!unitId || d.unitId === unitId));
    }

    const catLabel = category === 'SCHEDULED' ? 'Scheduled Breakdown (SCH/SVC)' : 'Unscheduled Breakdown (USCH/ACD)';
    if (titleEl) {
      titleEl.textContent = unitId
        ? `Breakdown Logs — Unit ${unitId} (${dateYMD})`
        : `Fleet Breakdown Logs — ${dateYMD}`;
    }
    if (subEl) {
      subEl.textContent = `${catLabel} • Site ${AuthModule.currentSite}`;
    }

    if (matches.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="px-3 py-5 text-center text-slate-400">No detailed breakdown log rows recorded for ${escapeHtml(dateYMD)}${unitId ? ' (' + escapeHtml(unitId) + ')' : ''}.</td></tr>`;
      if (totalEl) totalEl.textContent = 'Total Logged Pure BD: 0.00 Hrs';
    } else {
      let totPure = 0;
      tbody.innerHTML = matches
        .map((m) => {
          totPure += Number(m.pureHours) || 0;
          const isSched = m.category === 'SCHEDULED';
          return `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
              <td class="px-2.5 py-2 font-medium whitespace-nowrap">${escapeHtml(m.date)}</td>
              <td class="px-2.5 py-2 font-bold text-slate-900 whitespace-nowrap">${escapeHtml(m.unitId)}</td>
              <td class="px-2.5 py-2 text-slate-600 whitespace-nowrap">${escapeHtml(m.model || '-')}</td>
              <td class="px-2.5 py-2 font-mono text-[11px]">${escapeHtml(m.wo || '-')}</td>
              <td class="px-2.5 py-2"><span class="px-1.5 py-0.5 rounded font-bold text-[10px] ${isSched ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-700'}">${escapeHtml(m.code)}</span></td>
              <td class="px-2.5 py-2 font-mono text-[11px] whitespace-nowrap">${escapeHtml(m.timeIn || '-')} - ${escapeHtml(m.timeOut || 'Open')}</td>
              <td class="px-2.5 py-2 text-right font-bold ${isSched ? 'text-amber-700' : 'text-rose-600'}">${(Number(m.pureHours) || 0).toFixed(2)}h</td>
              <td class="px-2.5 py-2 text-slate-700">${escapeHtml(m.component || '-')}</td>
              <td class="px-2.5 py-2 text-slate-600">${escapeHtml(m.problem || '-')}</td>
            </tr>`;
        })
        .join('');
      if (totalEl) totalEl.textContent = `Total Logged Pure BD: ${totPure.toFixed(2)} Hrs (${matches.length} Damaged Unit${matches.length === 1 ? '' : 's'})`;
    }

    modal.classList.remove('hidden');
  },

  closeBdModal() {
    document.getElementById('modal-hist-bd-details')?.classList.add('hidden');
  },

  async load() {
    this.init();
    const monthVal = document.getElementById('hist-month-picker')?.value;
    const statusBox = document.getElementById('hist-status-msg');
    if (!monthVal) return;

    const dateFilterEl = document.getElementById('hist-date-filter');
    if (dateFilterEl && dateFilterEl.value && !dateFilterEl.value.startsWith(monthVal)) {
      dateFilterEl.value = '';
    }

    if (statusBox) statusBox.textContent = `Loading KPI history for ${monthVal}...`;

    const res = await callBackendApi('GET_KPI_HISTORY', {
      site: AuthModule.currentSite,
      month: monthVal
    });

    if (res.status === 'success') {
      this.data = res;
      this.render();
      if (statusBox) {
        statusBox.textContent = `Showing KPI history for ${res.site} (${res.month}).`;
      }
    } else if (statusBox) {
      statusBox.textContent = res.message || 'Failed to load KPI history.';
    }
  },

  render() {
    if (!this.data) return;

    const mode = document.getElementById('hist-view-mode')?.value || 'DAILY';
    const modelWrap = document.getElementById('hist-model-filter-wrap');
    const target = this.data.target || APP_CONFIG.KPI_TARGET;

    if (modelWrap) {
      if (mode === 'UNIT') modelWrap.classList.remove('hidden');
      else modelWrap.classList.add('hidden');
    }

    const thead = document.getElementById('thead-kpi-history');
    const tbody = document.getElementById('tbody-kpi-history');
    const tfoot = document.getElementById('tfoot-kpi-history');
    const countBadge = document.getElementById('hist-row-count');
    if (!thead || !tbody || !tfoot) return;

    const rows = this.getFilteredRows();
    const agg = this.computeAggregate(rows);
    this.updateSummaryStrip(agg, target);

    if (mode === 'DAILY') {
      thead.innerHTML = `
        <tr class="border-b border-slate-200 text-[11px] uppercase text-slate-500 select-none">
          <th onclick="HistoryModule.sortBy('date')" class="px-3 py-2.5 cursor-pointer hover:text-blue-600">Date ${this.getSortIndicator('date')}</th>
          <th onclick="HistoryModule.sortBy('dayName')" class="px-3 py-2.5 cursor-pointer hover:text-blue-600">Day ${this.getSortIndicator('dayName')}</th>
          <th onclick="HistoryModule.sortBy('unitCount')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">On-Hired Units ${this.getSortIndicator('unitCount')}</th>
          <th onclick="HistoryModule.sortBy('calHrs')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">Cal Hrs ${this.getSortIndicator('calHrs')}</th>
          <th onclick="HistoryModule.sortBy('wh')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">WH ${this.getSortIndicator('wh')}</th>
          <th onclick="HistoryModule.sortBy('bdUnsched')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">BD Unsch ${this.getSortIndicator('bdUnsched')}</th>
          <th onclick="HistoryModule.sortBy('freqUnsched')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">Freq ${this.getSortIndicator('freqUnsched')}</th>
          <th onclick="HistoryModule.sortBy('bdSched')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">BD Sch ${this.getSortIndicator('bdSched')}</th>
          <th onclick="HistoryModule.sortBy('rainHrs')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">Rain ${this.getSortIndicator('rainHrs')}</th>
          <th onclick="HistoryModule.sortBy('stbyHrs')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">Standby ${this.getSortIndicator('stbyHrs')}</th>
          <th onclick="HistoryModule.sortBy('pa')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">PA (%) ${this.getSortIndicator('pa')}</th>
          <th onclick="HistoryModule.sortBy('ma')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">MA (%) ${this.getSortIndicator('ma')}</th>
          <th onclick="HistoryModule.sortBy('ua')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">UA (%) ${this.getSortIndicator('ua')}</th>
          <th onclick="HistoryModule.sortBy('mttr')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">MTTR ${this.getSortIndicator('mttr')}</th>
          <th onclick="HistoryModule.sortBy('mtbr')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">MTBR ${this.getSortIndicator('mtbr')}</th>
        </tr>`;

      if (countBadge) countBadge.textContent = `${rows.length} Days`;

      if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="px-4 py-6 text-center text-sm text-slate-400">No historical records found.</td></tr>`;
        tfoot.innerHTML = '';
        return;
      }

      tbody.innerHTML = rows
        .map((r) => {
          const mttrVal = Number(r.mttr) || 0;
          const mtbrVal = r.mtbr !== undefined ? Number(r.mtbr) : Number(r.wh) || 0;
          const safeDateJs = escapeJsAttr(r.date);
          const unschCell = r.bdUnsched > 0
            ? `<button type="button" onclick="HistoryModule.openBdModal('${safeDateJs}', '', 'UNSCHEDULED')" title="Click to inspect Unscheduled BD details" class="text-rose-600 font-bold underline decoration-dotted hover:text-rose-800 cursor-pointer">${r.bdUnsched.toFixed(1)}</button>`
            : `<span class="text-rose-600">${r.bdUnsched.toFixed(1)}</span>`;
          const schCell = r.bdSched > 0
            ? `<button type="button" onclick="HistoryModule.openBdModal('${safeDateJs}', '', 'SCHEDULED')" title="Click to inspect Scheduled BD details" class="text-amber-600 font-bold underline decoration-dotted hover:text-amber-800 cursor-pointer">${r.bdSched.toFixed(1)}</button>`
            : `<span class="text-amber-600">${r.bdSched.toFixed(1)}</span>`;

          return `
            <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
              <td class="px-3 py-2 font-bold text-slate-800 whitespace-nowrap">${escapeHtml(r.date)}</td>
              <td class="px-3 py-2 text-slate-600">${escapeHtml(r.dayName)}</td>
              <td class="px-3 py-2 text-right">${r.unitCount}</td>
              <td class="px-3 py-2 text-right">${r.calHrs.toFixed(1)}</td>
              <td class="px-3 py-2 text-right font-semibold">${r.wh.toFixed(1)}</td>
              <td class="px-3 py-2 text-right">${unschCell}</td>
              <td class="px-3 py-2 text-right font-semibold text-slate-700">${Number(r.freqUnsched) || 0}</td>
              <td class="px-3 py-2 text-right">${schCell}</td>
              <td class="px-3 py-2 text-right text-sky-600">${r.rainHrs.toFixed(1)}</td>
              <td class="px-3 py-2 text-right">${r.stbyHrs.toFixed(1)}</td>
              <td class="px-3 py-2 text-right font-bold ${r.pa >= target ? 'text-emerald-600' : 'text-rose-600'}">${r.pa.toFixed(2)}%</td>
              <td class="px-3 py-2 text-right font-bold ${r.ma >= target ? 'text-emerald-600' : 'text-rose-600'}">${r.ma.toFixed(2)}%</td>
              <td class="px-3 py-2 text-right font-bold ${r.ua >= target ? 'text-emerald-600' : 'text-rose-600'}">${r.ua.toFixed(2)}%</td>
              <td class="px-3 py-2 text-right font-medium text-slate-700">${mttrVal.toFixed(2)}h</td>
              <td class="px-3 py-2 text-right font-medium text-slate-700">${mtbrVal.toFixed(2)}h</td>
            </tr>`;
        })
        .join('');

      tfoot.innerHTML = `
        <tr>
          <td colspan="3" class="px-3 py-2.5 uppercase">Period Total / Average</td>
          <td class="px-3 py-2.5 text-right">${agg.sumCal.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumWh.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumUnsch.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumFreq}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumSch.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumRain.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumStby.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.totPa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right">${agg.totMa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right">${agg.totUa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right">${agg.totMttr.toFixed(2)}h</td>
          <td class="px-3 py-2.5 text-right">${agg.totMtbr.toFixed(2)}h</td>
        </tr>`;
    } else {
      thead.innerHTML = `
        <tr class="border-b border-slate-200 text-[11px] uppercase text-slate-500 select-none">
          <th onclick="HistoryModule.sortBy('date')" class="px-3 py-2.5 cursor-pointer hover:text-blue-600">Date ${this.getSortIndicator('date')}</th>
          <th onclick="HistoryModule.sortBy('unitId')" class="px-3 py-2.5 cursor-pointer hover:text-blue-600">Unit ID ${this.getSortIndicator('unitId')}</th>
          <th onclick="HistoryModule.sortBy('model')" class="px-3 py-2.5 cursor-pointer hover:text-blue-600">Model ${this.getSortIndicator('model')}</th>
          <th onclick="HistoryModule.sortBy('calHrs')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">Cal Hrs ${this.getSortIndicator('calHrs')}</th>
          <th onclick="HistoryModule.sortBy('wh')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">WH ${this.getSortIndicator('wh')}</th>
          <th onclick="HistoryModule.sortBy('bdUnsched')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">BD Unsch ${this.getSortIndicator('bdUnsched')}</th>
          <th onclick="HistoryModule.sortBy('freqUnsched')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">Freq ${this.getSortIndicator('freqUnsched')}</th>
          <th onclick="HistoryModule.sortBy('bdSched')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">BD Sch ${this.getSortIndicator('bdSched')}</th>
          <th onclick="HistoryModule.sortBy('rainHrs')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">Rain ${this.getSortIndicator('rainHrs')}</th>
          <th onclick="HistoryModule.sortBy('stbyHrs')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">Standby ${this.getSortIndicator('stbyHrs')}</th>
          <th onclick="HistoryModule.sortBy('pa')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">PA (%) ${this.getSortIndicator('pa')}</th>
          <th onclick="HistoryModule.sortBy('ma')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">MA (%) ${this.getSortIndicator('ma')}</th>
          <th onclick="HistoryModule.sortBy('ua')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">UA (%) ${this.getSortIndicator('ua')}</th>
          <th onclick="HistoryModule.sortBy('mttr')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">MTTR ${this.getSortIndicator('mttr')}</th>
          <th onclick="HistoryModule.sortBy('mtbr')" class="px-3 py-2.5 text-right cursor-pointer hover:text-blue-600">MTBR ${this.getSortIndicator('mtbr')}</th>
        </tr>`;

      if (countBadge) {
        countBadge.textContent = rows.length > 500
          ? `Showing 500 of ${rows.length} Unit-Days`
          : `${rows.length} Unit-Days`;
      }

      if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="px-4 py-6 text-center text-sm text-slate-400">No unit history records match the filter.</td></tr>`;
        tfoot.innerHTML = '';
        return;
      }

      const renderedRows = rows
        .slice(0, 500)
        .map((r) => {
          const mttrVal = Number(r.mttr) || 0;
          const mtbrVal = r.mtbr !== undefined ? Number(r.mtbr) : Number(r.wh) || 0;
          const safeDateJs = escapeJsAttr(r.date);
          const safeUnitJs = escapeJsAttr(r.unitId);
          const unschCell = r.bdUnsched > 0
            ? `<button type="button" onclick="HistoryModule.openBdModal('${safeDateJs}', '${safeUnitJs}', 'UNSCHEDULED')" title="Click to inspect Unscheduled BD details" class="text-rose-600 font-bold underline decoration-dotted hover:text-rose-800 cursor-pointer">${r.bdUnsched.toFixed(1)}</button>`
            : `<span class="text-rose-600">${r.bdUnsched.toFixed(1)}</span>`;
          const schCell = r.bdSched > 0
            ? `<button type="button" onclick="HistoryModule.openBdModal('${safeDateJs}', '${safeUnitJs}', 'SCHEDULED')" title="Click to inspect Scheduled BD details" class="text-amber-600 font-bold underline decoration-dotted hover:text-amber-800 cursor-pointer">${r.bdSched.toFixed(1)}</button>`
            : `<span class="text-amber-600">${r.bdSched.toFixed(1)}</span>`;

          const catLabel = DashboardModule.getCategoryLabel(r.unitId, r.model, r.category);
          return `
            <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
              <td class="px-3 py-2 font-medium text-slate-700 whitespace-nowrap">${escapeHtml(r.date)}</td>
              <td class="px-3 py-2 font-bold text-slate-900">${escapeHtml(r.unitId)}</td>
              <td class="px-3 py-2 text-slate-600">
                <div class="font-medium text-slate-700">${escapeHtml(r.model)}</div>
                ${catLabel ? `<div class="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">${escapeHtml(catLabel)}</div>` : ''}
              </td>
              <td class="px-3 py-2 text-right">${r.calHrs.toFixed(1)}</td>
              <td class="px-3 py-2 text-right font-semibold">${r.wh.toFixed(1)}</td>
              <td class="px-3 py-2 text-right">${unschCell}</td>
              <td class="px-3 py-2 text-right font-semibold text-slate-700">${Number(r.freqUnsched) || 0}</td>
              <td class="px-3 py-2 text-right">${schCell}</td>
              <td class="px-3 py-2 text-right text-sky-600">${r.rainHrs.toFixed(1)}</td>
              <td class="px-3 py-2 text-right">${r.stbyHrs.toFixed(1)}</td>
              <td class="px-3 py-2 text-right font-bold ${r.pa >= target ? 'text-emerald-600' : 'text-rose-600'}">${r.pa.toFixed(2)}%</td>
              <td class="px-3 py-2 text-right font-bold ${r.ma >= target ? 'text-emerald-600' : 'text-rose-600'}">${r.ma.toFixed(2)}%</td>
              <td class="px-3 py-2 text-right font-bold ${r.ua >= target ? 'text-emerald-600' : 'text-rose-600'}">${r.ua.toFixed(2)}%</td>
              <td class="px-3 py-2 text-right font-medium text-slate-700">${mttrVal.toFixed(2)}h</td>
              <td class="px-3 py-2 text-right font-medium text-slate-700">${mtbrVal.toFixed(2)}h</td>
            </tr>`;
        })
        .join('');
      const truncNotice = rows.length > 500
        ? `<tr class="bg-amber-50 text-amber-800 text-[11px] font-semibold"><td colspan="15" class="px-3 py-2 text-center">Showing first 500 of ${rows.length} Unit-Days. Use Unit/Date filter or Export CSV for complete rows.</td></tr>`
        : '';
      tbody.innerHTML = renderedRows + truncNotice;

      tfoot.innerHTML = `
        <tr>
          <td colspan="3" class="px-3 py-2.5 uppercase">Filtered Total / Average (${rows.length} Unit-Days)</td>
          <td class="px-3 py-2.5 text-right">${agg.sumCal.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumWh.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumUnsch.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumFreq}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumSch.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumRain.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.sumStby.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${agg.totPa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right">${agg.totMa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right">${agg.totUa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right">${agg.totMttr.toFixed(2)}h</td>
          <td class="px-3 py-2.5 text-right">${agg.totMtbr.toFixed(2)}h</td>
        </tr>`;
    }
  },

  exportCsv() {
    if (!this.data) {
      showToast('No KPI history data available to export.', 'warning');
      return;
    }

    const btn = document.getElementById('btn-hist-export-csv');
    const mode = document.getElementById('hist-view-mode')?.value || 'DAILY';
    const monthVal = this.data.month || 'history';
    const rowsToExport = this.getFilteredRows();

    if (mode === 'DAILY') {
      const headers = ['Site', 'Date', 'Day', 'On_Hired_Units', 'Cal_Hrs', 'WH', 'BD_Unsched', 'Freq_Unsched', 'BD_Sched', 'Rain_Hrs', 'Standby_Hrs', 'PA_Pct', 'MA_Pct', 'UA_Pct', 'MTTR_Hrs', 'MTBR_Hrs'];
      const rows = rowsToExport.map((r) => [
        AuthModule.currentSite,
        r.date,
        r.dayName,
        r.unitCount,
        r.calHrs,
        r.wh,
        r.bdUnsched,
        Number(r.freqUnsched) || 0,
        r.bdSched,
        r.rainHrs,
        r.stbyHrs,
        r.pa,
        r.ma,
        r.ua,
        (Number(r.mttr) || 0).toFixed(2),
        (r.mtbr !== undefined ? Number(r.mtbr) : Number(r.wh) || 0).toFixed(2)
      ]);
      downloadCsvFile(`MPS_Daily_History_${AuthModule.currentSite}_${monthVal}.csv`, headers, rows, btn);
    } else {
      const headers = ['Site', 'Date', 'Unit_ID', 'Model', 'Cal_Hrs', 'WH', 'BD_Unsched', 'Freq_Unsched', 'BD_Sched', 'Rain_Hrs', 'Standby_Hrs', 'PA_Pct', 'MA_Pct', 'UA_Pct', 'MTTR_Hrs', 'MTBR_Hrs'];
      const rows = rowsToExport.map((r) => [
        AuthModule.currentSite,
        r.date,
        r.unitId,
        r.model,
        r.calHrs,
        r.wh,
        r.bdUnsched,
        Number(r.freqUnsched) || 0,
        r.bdSched,
        r.rainHrs,
        r.stbyHrs,
        r.pa,
        r.ma,
        r.ua,
        (Number(r.mttr) || 0).toFixed(2),
        (r.mtbr !== undefined ? Number(r.mtbr) : Number(r.wh) || 0).toFixed(2)
      ]);
      downloadCsvFile(`MPS_Unit_History_${AuthModule.currentSite}_${monthVal}.csv`, headers, rows, btn);
    }
    showToast('KPI history exported to CSV.', 'success');
  }
};