/**
 * app.js
 * Machine Performance System (MPS) - PT. KTC Coal Mining & Energy
 * System Architect & Designed by: Adi Pranata
 * Copyright (c) 2026 Adi Pranata. All Rights Reserved.
 */

const APP_CONFIG = {
  APP_NAME: 'MACHINE PERFORMANCE SYSTEM',
  COMPANY_NAME: 'PT. KTC COAL MINING & ENERGY',
  API_URL: 'https://script.google.com/macros/s/AKfycbwx0hDu5L7zKA_nMIz4eb0h9Z2mDGHYNoZD2tq_YYg16tET8ZbtPQAVW52fvcS0ehzopQ/exec',
  KPI_TARGET: 85,
  MTTR_TARGET: 4.0,
  MTBR_TARGET: 40.0,
  SITES: ['TTLP', 'TNPN']
};

let activeTabId = 'tab-dashboard';

/**
 * Helper mendapatkan tanggal hari ini standar WIB (Asia/Jakarta, YYYY-MM-DD)
 */
function getTodayWibYMD() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch (e) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}

/**
 * Toggle Show/Hide Password on Login Screen
 */
function togglePasswordVisibility() {
  const passInput = document.getElementById('login-password');
  const eyeOpen = document.getElementById('icon-eye-open');
  const eyeClosed = document.getElementById('icon-eye-closed');
  if (!passInput) return;

  const isHidden = passInput.type === 'password';
  passInput.type = isHidden ? 'text' : 'password';
  if (eyeOpen && eyeClosed) {
    eyeOpen.classList.toggle('hidden', isHidden);
    eyeClosed.classList.toggle('hidden', !isHidden);
  }
}

/**
 * Universal CSV Download Helper
 * Uses 'sep=,' directive on line 1 so Microsoft Excel on Indonesian Windows
 * automatically splits every column cleanly instead of merging into Column A.
 */
function downloadCsvFile(filename, headers, rows, btnElement = null) {
  const originalHtml = btnElement ? btnElement.innerHTML : '';
  if (btnElement) {
    btnElement.disabled = true;
    btnElement.innerHTML = `
      <svg class="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
      </svg>
      <span>Exporting CSV...</span>`;
  }

  setTimeout(() => {
    try {
      const escapeCell = (val) => {
        if (val === null || val === undefined) return '""';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      };

      const csvLines = ['sep=,', headers.map(escapeCell).join(',')];
      rows.forEach((row) => {
        csvLines.push(row.map(escapeCell).join(','));
      });

      const csvContent = csvLines.join('\r\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } finally {
      if (btnElement) {
        setTimeout(() => {
          btnElement.disabled = false;
          btnElement.innerHTML = originalHtml;
        }, 350);
      }
    }
  }, 150);
}

/**
 * Non-blocking Toast Notification Helper
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const styles = {
    success: 'bg-emerald-600 text-white border-emerald-700',
    error: 'bg-rose-600 text-white border-rose-700',
    warning: 'bg-amber-500 text-slate-950 border-amber-600',
    info: 'bg-slate-900 text-white border-slate-700'
  }[type] || 'bg-slate-900 text-white border-slate-700';

  const toast = document.createElement('div');
  toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl shadow-lg border text-xs font-semibold transition-all duration-300 transform translate-y-0 opacity-100 ${styles}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('opacity-0', '-translate-y-2');
    setTimeout(() => toast.remove(), 300);
  }, 3400);
}

/**
 * Backend API Request Handler (Zero Storage Disclosure)
 */
async function callBackendApi(action, payload = {}, customAuth = null) {
  const session = getUserSession();

  const auth = customAuth || (session ? {
    username: session.username,
    password: session.password
  } : {});

  try {
    const response = await fetch(APP_CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: action,
        auth: auth,
        payload: payload
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP Status ${response.status}`);
    }

    const result = await response.json();
    if (result && result.message) {
      result.message = sanitizeSystemMessage(result.message);
    }
    return result;
  } catch (error) {
    console.error('Enterprise Server Request Failed:', error);
    return {
      status: 'error',
      message: 'Unable to connect to Central Fleet Database: ' + error.message
    };
  }
}

/**
 * Sanitizes any storage technology terms from server messages
 */
function sanitizeSystemMessage(msg) {
  return String(msg || '')
    .replace(/google\s*sheets?/gi, 'Central Fleet Database')
    .replace(/spreadsheet/gi, 'Fleet Database')
    .replace(/apps\s*script/gi, 'Enterprise Server');
}

/**
 * Session Storage Management
 */
function saveUserSession(userObj, rawPassword, isPreviewMode = false) {
  const sessionData = {
    username: userObj.username,
    password: rawPassword,
    fullName: userObj.fullName,
    role: userObj.role,
    siteAccess: userObj.siteAccess,
    isPreviewMode: Boolean(isPreviewMode)
  };
  sessionStorage.setItem('mps_ktc_session', JSON.stringify(sessionData));
}

function getUserSession() {
  const raw = sessionStorage.getItem('mps_ktc_session');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

function clearUserSession() {
  sessionStorage.removeItem('mps_ktc_session');
}

/**
 * Navigation Tab Switcher
 */
function switchAppTab(tabId) {
  const session = getUserSession();
  const roleUpper = String(session?.role || '').trim().toUpperCase();
  if ((tabId === 'tab-population' || tabId === 'tab-report') && !['SUPERADMIN', 'PLANNER'].includes(roleUpper)) {
    showToast('Access denied: This module is restricted to Planner and Superadmin roles.', 'error');
    return;
  }

  activeTabId = tabId;

  document.querySelectorAll('.app-tab-panel').forEach((panel) => {
    if (panel.id === tabId) {
      panel.classList.remove('hidden');
    } else {
      panel.classList.add('hidden');
    }
  });

  document.querySelectorAll('.nav-tab-btn').forEach((btn) => {
    const isTarget = btn.getAttribute('data-tab') === tabId;
    if (isTarget) {
      btn.classList.remove('border-transparent', 'text-slate-300', 'text-amber-300');
      btn.classList.add('border-blue-500', 'text-white');
    } else {
      btn.classList.remove('border-blue-500', 'text-white');
      btn.classList.add('border-transparent');
      if (btn.getAttribute('data-tab') === 'tab-report') {
        btn.classList.add('text-amber-300');
      } else {
        btn.classList.add('text-slate-300');
      }
    }
  });

  if (tabId === 'tab-dashboard') {
    DashboardModule.load();
  } else if (tabId === 'tab-history') {
    HistoryModule.load();
  } else if (tabId === 'tab-input-hm') {
    InputHmModule.init();
    InputHmModule.loadDate();
  } else if (tabId === 'tab-population') {
    PopulationModule.init();
    PopulationModule.loadMonth();
  } else if (tabId === 'tab-report') {
    ReportModule.init();
    ReportModule.resetPreview();
  }
}

/**
 * Global Refresh Trigger
 */
async function refreshCurrentView() {
  const icon = document.getElementById('icon-global-refresh');
  if (icon) icon.classList.add('animate-spin');

  await AuthModule.loadMasterData(AuthModule.currentSite);
  if (activeTabId === 'tab-upload-bd') {
    UploadExcelModule.resetForm();
  } else {
    await switchAppTab(activeTabId);
  }

  if (icon) icon.classList.remove('animate-spin');
  showToast(`Latest data refreshed for site ${AuthModule.currentSite}.`, 'info');
}

/* ============================================================================
 * 1. AUTHENTICATION & ROLE ACCESS CONTROL MODULE
 * ============================================================================ */
const AuthModule = {
  _initialized: false,
  currentSite: 'TTLP',
  masterData: {
    units: [],
    allSiteUnits: [],
    models: [],
    components: {}
  },

  init() {
    if (this._initialized) return;
    this._initialized = true;

    const rememberedUser = localStorage.getItem('mps_remembered_user');
    const userInput = document.getElementById('login-username');
    const rememberChk = document.getElementById('login-remember-user');
    if (rememberedUser && userInput) {
      userInput.value = rememberedUser;
      if (rememberChk) rememberChk.checked = true;
    }

    const formLogin = document.getElementById('form-login');
    if (formLogin) {
      formLogin.addEventListener('submit', async (e) => {
        e.preventDefault();
        const u = document.getElementById('login-username')?.value || '';
        const p = document.getElementById('login-password')?.value || '';
        const errBox = document.getElementById('login-error-msg');
        const btn = document.getElementById('btn-login-submit');

        if (errBox) errBox.textContent = '';
        if (btn) {
          btn.disabled = true;
          btn.textContent = 'Authenticating...';
        }

        const res = await this.login(u, p);

        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Sign In';
        }

        if (res.status !== 'success' && errBox) {
          errBox.textContent = res.message;
        }
      });
    }

    const session = getUserSession();
    if (session && session.username) {
      this.onLoginSuccess(session);
    } else {
      this.showLoginView();
    }
  },

  async login(username, password) {
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '').trim();

    if (!cleanUser || !cleanPass) {
      return { status: 'error', message: 'Username and password are required.' };
    }

    const rememberChk = document.getElementById('login-remember-user');
    if (rememberChk && rememberChk.checked) {
      localStorage.setItem('mps_remembered_user', cleanUser);
    } else {
      localStorage.removeItem('mps_remembered_user');
    }

    const res = await callBackendApi('LOGIN', {
      username: cleanUser,
      password: cleanPass
    });

    if (res.status === 'success' && res.user) {
      saveUserSession(res.user, cleanPass, false);
      const session = getUserSession();
      await this.onLoginSuccess(session);
      showToast(`Welcome back, ${res.user.fullName || res.user.username}!`, 'success');
      return { status: 'success' };
    }

    return { status: 'error', message: res.message || 'Invalid username or password.' };
  },

  async onLoginSuccess(session) {
    document.getElementById('login-screen')?.classList.add('hidden');
    document.getElementById('app-shell')?.classList.remove('hidden');

    const userBadge = document.getElementById('user-display-name');
    const roleBadge = document.getElementById('user-role-badge');
    if (userBadge) userBadge.textContent = session.fullName || session.username;
    if (roleBadge) roleBadge.textContent = `${session.role} (${session.siteAccess})`;

    const siteSelector = document.getElementById('global-site-selector');
    const accessUpper = String(session.siteAccess || 'ALL').toUpperCase();
    if (siteSelector) {
      if (accessUpper === 'ALL') {
        siteSelector.disabled = false;
        this.currentSite = siteSelector.value || 'TTLP';
      } else {
        siteSelector.value = accessUpper;
        siteSelector.disabled = true;
        this.currentSite = accessUpper;
      }
    }

    this.applyRolePermissions(session.role);
    await this.loadMasterData(this.currentSite);
    this.applyRolePermissions(session.role);
    switchAppTab('tab-dashboard');
  },

  /**
   * Role Permissions Matrix (Case-Insensitive):
   * - Superadmin: All tabs (including Unit Population & Executive Report) & all sites
   * - Planner: Monitoring + Operational + Unit Population + Executive Report (locked to assigned Site_Access)
   * - Admin: Monitoring + Daily Operational Input only (NO Unit Population & NO Executive Report)
   * - Viewer: KPI Dashboard & KPI History only
   */
  applyRolePermissions(role) {
    const roleUpper = String(role || '').trim().toUpperCase();
    const adminMenus = document.querySelectorAll('.admin-only-menu');
    const plannerMenus = document.querySelectorAll('.planner-only-menu');

    const canOperate = ['SUPERADMIN', 'PLANNER', 'ADMIN'].includes(roleUpper);
    const canPlanOrSuper = ['SUPERADMIN', 'PLANNER'].includes(roleUpper);

    adminMenus.forEach((el) => {
      if (canOperate) el.classList.remove('hidden');
      else el.classList.add('hidden');
    });

    plannerMenus.forEach((el) => {
      if (canPlanOrSuper) el.classList.remove('hidden');
      else el.classList.add('hidden');
    });
  },

  async loadMasterData(site) {
    const targetSite = String(site || this.currentSite).toUpperCase();
    this.currentSite = targetSite;

    const res = await callBackendApi('GET_MASTER_DATA', { site: targetSite });
    if (res.status === 'success') {
      this.masterData = {
        units: res.units || [],
        allSiteUnits: res.allSiteUnits || res.units || [],
        models: res.models || [],
        components: res.components || {}
      };
      this.populateModelFilters();
      this.populateUnitDatalist();
    } else {
      showToast(res.message || 'Failed to load fleet master data.', 'error');
    }
  },

  populateModelFilters() {
    ['dash-filter-model', 'hist-filter-model', 'rep-filter-model'].forEach((selectId) => {
      const el = document.getElementById(selectId);
      if (!el) return;
      const prev = el.value;
      el.innerHTML = '<option value="ALL">All Unit Models</option>';
      this.masterData.models.forEach((m) => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = m;
        el.appendChild(opt);
      });
      if (this.masterData.models.includes(prev)) {
        el.value = prev;
      }
    });
  },

  populateUnitDatalist() {
    const dl = document.getElementById('datalist-active-units');
    if (!dl) return;
    dl.innerHTML = (this.masterData.units || [])
      .map((u) => {
        const shiftTag = u.shiftPattern === '1_SHIFT' ? ' • 1 Shift' : '';
        return `<option value="${u.unitId}">${u.model} (${u.status}${shiftTag})</option>`;
      })
      .join('');
  },

  async switchSite(newSite) {
    const session = getUserSession();
    const accessUpper = String(session?.siteAccess || 'ALL').toUpperCase();
    const cleanNew = String(newSite).toUpperCase();

    if (accessUpper !== 'ALL' && accessUpper !== cleanNew) {
      showToast(`Access denied: Your account is restricted to site ${accessUpper}.`, 'error');
      const sel = document.getElementById('global-site-selector');
      if (sel) sel.value = accessUpper;
      return;
    }

    this.currentSite = cleanNew;
    await this.loadMasterData(this.currentSite);
    if (activeTabId === 'tab-upload-bd') {
      UploadExcelModule.resetForm();
    } else {
      switchAppTab(activeTabId);
    }
    showToast(`Switched active site to ${this.currentSite}.`, 'info');
  },

  logout() {
    clearUserSession();
    this.showLoginView();
    showToast('You have been logged out.', 'info');
  },

  showLoginView() {
    document.getElementById('login-screen')?.classList.remove('hidden');
    document.getElementById('app-shell')?.classList.add('hidden');
  }
};

/* ============================================================================
 * 2. KPI DASHBOARD MODULE
 * ============================================================================ */
const DashboardModule = {
  trendChartInstance: null,
  paretoChartInstance: null,
  latestData: null,
  sortState: { field: 'unitId', asc: true },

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

    const now = new Date();
    const fmt = (dt) => {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };

    let startStr = '';
    let endStr = fmt(now);
    let label = '';

    if (preset === 'MTD') {
      startStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      label = 'Month-to-Date (MTD)';
    } else if (preset === 'LAST_7') {
      const d7 = new Date(now);
      d7.setDate(now.getDate() - 6);
      startStr = fmt(d7);
      label = 'Last 7 Days';
    } else if (preset === 'YESTERDAY') {
      const yest = new Date(now);
      yest.setDate(now.getDate() - 1);
      startStr = fmt(yest);
      endStr = fmt(yest);
      label = 'Yesterday';
    } else if (preset === 'LAST_MONTH') {
      const firstLast = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastLast = new Date(now.getFullYear(), now.getMonth(), 0);
      startStr = fmt(firstLast);
      endStr = fmt(lastLast);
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

    const res = await callBackendApi('GET_DASHBOARD_KPI', {
      site: AuthModule.currentSite,
      startDate: startDate,
      endDate: endDate,
      model: model
    });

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
          ? `<span class="px-2 py-0.5 text-[11px] font-bold bg-rose-600 text-white rounded">${dur.text} (&gt;24h)</span>`
          : `<span class="px-2 py-0.5 text-[11px] font-semibold bg-amber-100 text-amber-800 rounded">${dur.text}</span>`;

        return `
          <tr class="border-b border-slate-100 text-xs hover:bg-rose-50/40">
            <td class="px-3 py-2 font-bold text-rose-700">${item.unitId}</td>
            <td class="px-3 py-2 font-medium text-slate-700">${item.model}</td>
            <td class="px-3 py-2">${item.startDate} (${item.timeIn})</td>
            <td class="px-3 py-2">${durBadge}</td>
            <td class="px-3 py-2"><span class="px-1.5 py-0.5 bg-slate-200 rounded font-semibold">${item.code}</span></td>
            <td class="px-3 py-2">${item.location || '-'}</td>
            <td class="px-3 py-2 text-slate-600">${item.problem || '-'}</td>
          </tr>`;
      })
      .join('');
  },

  renderModelTable(list, target) {
    const tbody = document.getElementById('tbody-kpi-model');
    if (!tbody) return;

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="11" class="px-4 py-6 text-center text-sm text-slate-400">No model records found for this period.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (m) => `
        <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
          <td class="px-3 py-2.5 font-bold text-slate-800">${m.model}</td>
          <td class="px-3 py-2.5 text-right">${m.wh.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right text-rose-600 font-medium">${m.bdUnsched.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right font-semibold text-slate-700">${Number(m.freqUnsched) || 0}</td>
          <td class="px-3 py-2.5 text-right text-amber-600">${m.bdSched.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right">${m.stbyHrs.toFixed(1)}</td>
          <td class="px-3 py-2.5 text-right font-bold ${m.pa >= target ? 'text-emerald-600' : 'text-rose-600'}">${m.pa.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right font-bold ${m.ma >= target ? 'text-emerald-600' : 'text-rose-600'}">${m.ma.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right font-bold ${m.ua >= target ? 'text-emerald-600' : 'text-rose-600'}">${m.ua.toFixed(2)}%</td>
          <td class="px-3 py-2.5 text-right font-semibold text-slate-700">${m.mttr.toFixed(2)}h</td>
          <td class="px-3 py-2.5 text-right font-semibold text-slate-700">${m.mtbr.toFixed(2)}h</td>
        </tr>`
      )
      .join('');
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
        return u.unitId.toLowerCase().includes(searchVal) || u.model.toLowerCase().includes(searchVal);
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
      tbody.innerHTML = `<tr><td colspan="12" class="px-4 py-6 text-center text-sm text-slate-400">No matching unit records found.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (u) => `
        <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
          <td class="px-3 py-2 font-bold text-slate-800">${u.unitId}</td>
          <td class="px-3 py-2 text-slate-600">${u.model}</td>
          <td class="px-3 py-2 text-right">${u.wh.toFixed(1)}</td>
          <td class="px-3 py-2 text-right text-rose-600 font-medium">${u.bdUnsched.toFixed(1)}</td>
          <td class="px-3 py-2 text-right font-semibold text-slate-700">${Number(u.freqUnsched) || 0}</td>
          <td class="px-3 py-2 text-right text-amber-600">${u.bdSched.toFixed(1)}</td>
          <td class="px-3 py-2 text-right">${u.stbyHrs.toFixed(1)}</td>
          <td class="px-3 py-2 text-right font-bold ${u.pa >= target ? 'text-emerald-600' : 'text-rose-600'}">${u.pa.toFixed(2)}%</td>
          <td class="px-3 py-2 text-right font-bold ${u.ma >= target ? 'text-emerald-600' : 'text-rose-600'}">${u.ma.toFixed(2)}%</td>
          <td class="px-3 py-2 text-right font-bold ${u.ua >= target ? 'text-emerald-600' : 'text-rose-600'}">${u.ua.toFixed(2)}%</td>
          <td class="px-3 py-2 text-right font-semibold text-slate-700">${u.mttr.toFixed(2)}h</td>
          <td class="px-3 py-2 text-right font-semibold text-slate-700">${u.mtbr.toFixed(2)}h</td>
        </tr>`
      )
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
      const now = new Date();
      picker.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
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
      tbody.innerHTML = `<tr><td colspan="9" class="px-3 py-5 text-center text-slate-400">No detailed breakdown log rows recorded for ${dateYMD}${unitId ? ' (' + unitId + ')' : ''}.</td></tr>`;
      if (totalEl) totalEl.textContent = 'Total Logged Pure BD: 0.00 Hrs';
    } else {
      let totPure = 0;
      tbody.innerHTML = matches
        .map((m) => {
          totPure += Number(m.pureHours) || 0;
          const isSched = m.category === 'SCHEDULED';
          return `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
              <td class="px-2.5 py-2 font-medium whitespace-nowrap">${m.date}</td>
              <td class="px-2.5 py-2 font-bold text-slate-900 whitespace-nowrap">${m.unitId}</td>
              <td class="px-2.5 py-2 text-slate-600 whitespace-nowrap">${m.model || '-'}</td>
              <td class="px-2.5 py-2 font-mono text-[11px]">${m.wo || '-'}</td>
              <td class="px-2.5 py-2"><span class="px-1.5 py-0.5 rounded font-bold text-[10px] ${isSched ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-700'}">${m.code}</span></td>
              <td class="px-2.5 py-2 font-mono text-[11px] whitespace-nowrap">${m.timeIn || '-'} - ${m.timeOut || 'Open'}</td>
              <td class="px-2.5 py-2 text-right font-bold ${isSched ? 'text-amber-700' : 'text-rose-600'}">${(Number(m.pureHours) || 0).toFixed(2)}h</td>
              <td class="px-2.5 py-2 text-slate-700">${m.component || '-'}</td>
              <td class="px-2.5 py-2 text-slate-600">${m.problem || '-'}</td>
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
          const unschCell = r.bdUnsched > 0
            ? `<button type="button" onclick="HistoryModule.openBdModal('${r.date}', '', 'UNSCHEDULED')" title="Click to inspect Unscheduled BD details" class="text-rose-600 font-bold underline decoration-dotted hover:text-rose-800 cursor-pointer">${r.bdUnsched.toFixed(1)}</button>`
            : `<span class="text-rose-600">${r.bdUnsched.toFixed(1)}</span>`;
          const schCell = r.bdSched > 0
            ? `<button type="button" onclick="HistoryModule.openBdModal('${r.date}', '', 'SCHEDULED')" title="Click to inspect Scheduled BD details" class="text-amber-600 font-bold underline decoration-dotted hover:text-amber-800 cursor-pointer">${r.bdSched.toFixed(1)}</button>`
            : `<span class="text-amber-600">${r.bdSched.toFixed(1)}</span>`;

          return `
            <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
              <td class="px-3 py-2 font-bold text-slate-800 whitespace-nowrap">${r.date}</td>
              <td class="px-3 py-2 text-slate-600">${r.dayName}</td>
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

      if (countBadge) countBadge.textContent = `${rows.length} Unit-Days`;

      if (rows.length === 0) {
        tbody.innerHTML = `<tr><td colspan="15" class="px-4 py-6 text-center text-sm text-slate-400">No unit history records match the filter.</td></tr>`;
        tfoot.innerHTML = '';
        return;
      }

      tbody.innerHTML = rows
        .slice(0, 500)
        .map((r) => {
          const mttrVal = Number(r.mttr) || 0;
          const mtbrVal = r.mtbr !== undefined ? Number(r.mtbr) : Number(r.wh) || 0;
          const unschCell = r.bdUnsched > 0
            ? `<button type="button" onclick="HistoryModule.openBdModal('${r.date}', '${r.unitId}', 'UNSCHEDULED')" title="Click to inspect Unscheduled BD details" class="text-rose-600 font-bold underline decoration-dotted hover:text-rose-800 cursor-pointer">${r.bdUnsched.toFixed(1)}</button>`
            : `<span class="text-rose-600">${r.bdUnsched.toFixed(1)}</span>`;
          const schCell = r.bdSched > 0
            ? `<button type="button" onclick="HistoryModule.openBdModal('${r.date}', '${r.unitId}', 'SCHEDULED')" title="Click to inspect Scheduled BD details" class="text-amber-600 font-bold underline decoration-dotted hover:text-amber-800 cursor-pointer">${r.bdSched.toFixed(1)}</button>`
            : `<span class="text-amber-600">${r.bdSched.toFixed(1)}</span>`;

          return `
            <tr class="border-b border-slate-100 text-xs hover:bg-slate-50">
              <td class="px-3 py-2 font-medium text-slate-700 whitespace-nowrap">${r.date}</td>
              <td class="px-3 py-2 font-bold text-slate-900">${r.unitId}</td>
              <td class="px-3 py-2 text-slate-600">${r.model}</td>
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
      effectiveDateUnits: []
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
            .map((n) => `<option value="${n}" ${n === defaultSheet ? 'selected' : ''}>${n}</option>`)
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

      if (this.parsedRows.length > 0) {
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
      effectiveDateUnits: []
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
    const filterFrom = document.getElementById('excel-filter-from')?.value || '';
    const filterTo = document.getElementById('excel-filter-to')?.value || '';
    const todayYMD = getTodayWibYMD();
    const currentMonthStart = `${todayYMD.slice(0, 7)}-01`;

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

        this.parsedRows.push({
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
        });
        keptForIncident += 1;
      });
    }

    this.diagnostics.unmatchedUnits = Array.from(unmatchedSet).sort();
    this.diagnostics.effectiveDateUnits = Array.from(effSkippedSet).sort();
  },

  renderDiagnostics() {
    const diagBox = document.getElementById('excel-diagnostic-box');
    const diagTitle = document.getElementById('excel-diag-title');
    const diagBody = document.getElementById('excel-diag-body');
    if (!diagBox || !diagTitle || !diagBody) return;

    const { totalDataRows, unmatchedUnits, excludedByPrevMonth, excludedByDate, excludedByEffectiveDate, effectiveDateUnits } = this.diagnostics;

    if (unmatchedUnits.length > 0 || excludedByPrevMonth > 0 || excludedByEffectiveDate > 0 || (totalDataRows > 0 && this.parsedRows.length === 0)) {
      diagBox.classList.remove('hidden');
      diagTitle.textContent = `Workbook Parsing Summary (${totalDataRows} Data Rows Scanned)`;
      const msgs = [];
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
      const dp = ymd.split('-').map(Number);
      const tp = hm.split(':').map(Number);
      return new Date(dp[0], dp[1] - 1, dp[2], tp[0] || 0, tp[1] || 0, 0).getTime();
    };
    const overlap = (a1, a2, b1, b2) => Math.max(0, (Math.min(a2, b2) - Math.max(a1, b1)) / 3600000);

    const startMs = toMs(startYMD, timeIn);
    const effOut = isReady && timeOut ? timeOut : '05:00';
    let endMs = toMs(endYMD, effOut);
    // Koreksi segmen Night Shift yang berakhir dini hari (00:00 - 05:30 keesokan paginya) pada tanggal shift yang sama
    if (!isReady || (startYMD === endYMD && endMs <= startMs && effOut <= '05:30')) {
      endMs += 24 * 3600000;
    }

    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) {
      return [{
        date: startYMD,
        finishDate: isReady ? endYMD : '',
        timeIn: timeIn,
        timeOut: isReady ? timeOut : '',
        pureHours: 0,
        isCarryOver: false
      }];
    }

    const sp = startYMD.split('-').map(Number);
    const ep = endYMD.split('-').map(Number);
    let cur = new Date(sp[0], sp[1] - 1, sp[2], 12, 0, 0);
    const end = new Date(ep[0], ep[1] - 1, ep[2], 12, 0, 0);

    const out = [];
    let guard = 0;
    while (cur.getTime() <= end.getTime() && guard < 60) {
      const ymd = this.formatExcelDate(cur);
      const isFri = cur.getDay() === 5;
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

      cur.setDate(cur.getDate() + 1);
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
            <td class="px-3 py-2 font-medium">${item.startDate}</td>
            <td class="px-3 py-2 font-bold text-slate-800">${item.unitId}</td>
            <td class="px-3 py-2"><span class="px-1.5 py-0.5 bg-slate-200 rounded font-semibold">${item.code}</span></td>
            <td class="px-3 py-2">${badge}${carryOverTag}</td>
            <td class="px-3 py-2">${item.timeIn}</td>
            <td class="px-3 py-2">${isOpen ? '<em>Auto Shift End</em>' : `${item.finishDate} ${item.timeOut}`}</td>
            <td class="px-3 py-2 text-right font-bold text-rose-600">${Number(item.pureHours).toFixed(2)}h</td>
            <td class="px-3 py-2">${item.codeComponent || '-'}</td>
            <td class="px-3 py-2 max-w-md truncate" title="${item.problem}">${item.problem || '-'}</td>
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

    const batchSize = 150;
    let totalInserted = 0;
    let totalUpdated = 0;
    let totalSkipped = 0;

    for (let i = 0; i < this.parsedRows.length; i += batchSize) {
      const chunk = this.parsedRows.slice(i, i + batchSize);
      const processedCount = Math.min(i + batchSize, this.parsedRows.length);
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
    return '';
  },

  formatExcelTime(val) {
    if (val === null || val === undefined || val === '') return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${String(val.getHours()).padStart(2, '0')}:${String(val.getMinutes()).padStart(2, '0')}`;
    }
    if (typeof val === 'number') {
      const totalMinutes = Math.round((val % 1) * 24 * 60);
      return `${String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
    }
    const match = String(val).trim().match(/^(\d{1,2}):(\d{2})/);
    return match ? `${match[1].padStart(2, '0')}:${match[2]}` : '';
  }
};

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
      const now = new Date();
      picker.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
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
    const parts = picker.value.split('-').map(Number);
    const dt = new Date(parts[0], parts[1] - 1, parts[2] + deltaDays);
    picker.value = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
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

    const res = await callBackendApi('GET_DAILY_OPERATION', {
      site: AuthModule.currentSite,
      date: dateYMD
    });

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
        dl.innerHTML = this.getEffectiveUnitsForSelectedDate()
          .map((u) => {
            const shiftTag = this.normalizeShiftPattern(u.shiftPattern) === '1_SHIFT' ? ' • 1 Shift' : '';
            return `<option value="${u.unitId}">${u.model} (${u.status}${shiftTag})</option>`;
          })
          .join('');
      }

      this.shifts = {
        DAY: res.shifts?.DAY || { isWorking: true, standardHours: this.isFriday ? 9 : 10, rainHours: 0 },
        NIGHT: res.shifts?.NIGHT || { isWorking: true, standardHours: 10, rainHours: 0 }
      };

      // Keep empty when no saved rows exist until user clicks Fill Units (W) or Auto-Fill
      this.operations = {
        DAY: (res.operations?.DAY || []).map((r) => ({
          ...r,
          hmReset: String(r.remarks || '').startsWith('HM Reset:'),
          showSettings: false
        })),
        NIGHT: (res.operations?.NIGHT || []).map((r) => ({
          ...r,
          hmReset: String(r.remarks || '').startsWith('HM Reset:'),
          showSettings: false
        }))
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
    const workingUnits = this.getEffectiveUnitsForSelectedDate().filter((u) => {
      if (String(u.status || '').trim().toUpperCase() !== 'W') return false;
      if (shiftName === 'NIGHT' && this.normalizeShiftPattern(u.shiftPattern) === '1_SHIFT') return false;
      return true;
    });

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

    // Auto-propagate Day End HM to Night Start HM for the same unit
    if (shiftName === 'DAY' && field === 'hmEnd' && row.unitId) {
      const nightRow = this.operations.NIGHT.find((r) => String(r.unitId || '').trim() === String(row.unitId).trim());
      if (nightRow && !isNaN(end)) {
        nightRow.hmStart = end;
        const nEnd = parseFloat(nightRow.hmEnd);
        nightRow.wh = !isNaN(nEnd) ? Math.round((nEnd - end) * 100) / 100 : 0;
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
      const dayRow = this.operations.DAY.find((r) => String(r.unitId || '').trim() === String(row.unitId || '').trim());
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
      badges.push(`<span class="px-1.5 py-0.5 bg-rose-100 text-rose-700 font-bold rounded text-[10px]">BD ${bdInfo.hours}h (${bdInfo.codes.join('/')})</span>`);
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
          badges.push(`<span class="inline-block px-1.5 py-0.5 bg-amber-100 text-amber-950 border border-amber-300 font-semibold rounded text-[10px]">&#9888; +${diff.toFixed(1)}h jump vs Prev ${expectedStart} (${lastDateText})</span>`);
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
            No units populated yet. Click <strong>"Fill Units (W)"</strong> above or <strong>"Auto-Fill Active Units (Alt+W)"</strong> to start input.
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
                value="${row.unitId || ''}" placeholder="Unit ID..."
                onchange="InputHmModule.onRowChange('${shiftName}', ${idx}, 'unitId', this.value)"
                onkeydown="InputHmModule.handleRowKeydown(event, '${shiftName}', ${idx}, 'unitId')"
                onpaste="InputHmModule.handleGridPaste(event, '${shiftName}', ${idx}, 'unitId')"
                class="w-full px-2 py-1 text-xs font-bold border border-slate-300 rounded focus:outline-none focus:border-blue-500" />
              <div class="text-[10px] text-slate-400 truncate mt-0.5">${row.model || '-'}</div>
            </td>
            <td class="px-2 py-1.5">
              <input type="number" id="hm-start-${shiftName}-${idx}" step="0.1"
                value="${row.hmStart !== '' ? row.hmStart : ''}" placeholder="0.0"
                oninput="InputHmModule.onRowChange('${shiftName}', ${idx}, 'hmStart', this.value)"
                onkeydown="InputHmModule.handleRowKeydown(event, '${shiftName}', ${idx}, 'hmStart')"
                onpaste="InputHmModule.handleGridPaste(event, '${shiftName}', ${idx}, 'hmStart')"
                class="w-full px-2 py-1 text-xs font-mono text-right border border-slate-300 rounded focus:outline-none focus:border-blue-500" />
            </td>
            <td class="px-2 py-1.5">
              <input type="text" inputmode="decimal" id="hm-end-${shiftName}-${idx}"
                value="${row.hmEnd !== '' ? row.hmEnd : ''}" placeholder="="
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
        : `Date ${this.selectedDate} (${this.dayName}) is empty. Click "Fill Units (W)" or "Auto-Fill Active Units (Alt+W)" to populate fleet.`;
    }
  },

  openExportModal() {
    this.init();
    const modal = document.getElementById('modal-hm-export');
    const siteLabel = document.getElementById('hm-export-site-label');
    const startInput = document.getElementById('hm-export-start-date');
    const endInput = document.getElementById('hm-export-end-date');
    const monthInput = document.getElementById('hm-export-month');

    const now = new Date();
    const fallbackDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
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

        if (seen[uid]) {
          showToast(`Duplicate Unit ${uid} detected in ${sh} Shift.`, 'error');
          return;
        }
        seen[uid] = true;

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

/* ============================================================================
 * 6. UNIT POPULATION REGISTRY & MONTHLY FLEET ROSTER LOCK MODULE
 * ============================================================================ */
const PopulationModule = {
  selectedMonth: '',
  rosterUnits: [],
  auditLogs: [],
  forceOverride: false,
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
      const now = new Date();
      picker.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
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

    const res = await callBackendApi('GET_MASTER_DATA', {
      site: AuthModule.currentSite,
      month: targetMonth
    });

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
    const now = new Date();
    const curYM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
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

      if (searchVal) {
        return (
          u.unitId.toLowerCase().includes(searchVal) ||
          u.model.toLowerCase().includes(searchVal) ||
          u.brand.toLowerCase().includes(searchVal) ||
          u.equipment.toLowerCase().includes(searchVal)
        );
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="px-4 py-6 text-center text-sm text-slate-400">No units match the current filter.</td></tr>`;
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

    tbody.innerHTML = filtered
      .map((u) => {
        const isScrap = u.status === 'S';
        const isOffHired = u.status === 'OH';
        const isOnHired = ['W', 'SW'].includes(u.status);
        const curShiftPattern = u.shiftPattern === '1_SHIFT' ? '1_SHIFT' : '2_SHIFT';
        const isModified =
          u.status !== u._origStatus ||
          Boolean(u.pendingOffHire) !== u._origPending ||
          (u.replacedUnitId || '') !== u._origReplaced ||
          (u.reason || '') !== u._origReason ||
          (u.effectiveDate || '') !== (u._origEffectiveDate || '') ||
          curShiftPattern !== (u._origShiftPattern || '2_SHIFT');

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

        // Governance & Mutation Notes Column
        let govHtml = '';
        if (isOverrideActive && u.status !== u._origStatus) {
          govHtml += `<div class="space-y-1">
            <span class="inline-block px-2 py-0.5 text-[10px] font-extrabold bg-rose-600 text-white rounded">FORCE OVERRIDE (${u._origStatus} &rarr; ${u.status})</span>
            <input type="text" value="${(u.reason || '').replace(/"/g, '&quot;')}"
              oninput="PopulationModule.onOverrideReasonChange('${u.unitId}', this.value)"
              placeholder="Technical reason required for override..."
              class="w-full px-2 py-1 text-[11px] border border-rose-300 rounded bg-white focus:outline-none focus:border-rose-600" />
          </div>`;
        } else if (u.pendingOffHire) {
          govHtml += `<div class="inline-flex flex-wrap items-center gap-1.5">
            <span class="px-2 py-0.5 text-[10px] font-extrabold bg-amber-500 text-slate-950 rounded">PENDING OFF-HIRE (Eff. 1st Next Month)</span>
            ${!isFrozen ? `<button type="button" onclick="PopulationModule.cancelPendingOffHire('${u.unitId}')" class="text-[11px] font-bold text-rose-600 hover:underline">Cancel</button>` : ''}
          </div>`;
        } else if (isOnHired && !isFrozen) {
          govHtml += `<button type="button" onclick="PopulationModule.openActionModal('${u.unitId}', 'PENDING_OH')"
            class="px-2.5 py-1 text-[11px] font-semibold bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-lg transition">
            Schedule Pending Off-Hire
          </button>`;
        } else if (isOffHired && isMidMonthLocked) {
          govHtml += `<button type="button" onclick="PopulationModule.openActionModal('${u.unitId}', 'PULL_IN_OH')"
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
          govHtml += `<span class="inline-block px-2 py-0.5 text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 rounded mt-1 mr-1">Effective: ${u.effectiveDate}</span>`;
        }
        if (u.pullInType === 'ADDITIONAL_FLEET' || (!u.replacedUnitId && u.effectiveDate && isOnHired)) {
          govHtml += `<span class="inline-block px-2 py-0.5 text-[10px] font-bold bg-teal-100 text-teal-800 border border-teal-200 rounded mt-1">Additional Fleet Expansion</span>`;
        } else if (u.replacedUnitId) {
          govHtml += `<div class="text-[11px] font-bold text-indigo-700 mt-1">Replaces Unit: ${u.replacedUnitId}</div>`;
        }
        if (u.reason && !(isOverrideActive && u.status !== u._origStatus)) {
          govHtml += `<div class="text-[11px] text-slate-600 mt-0.5 max-w-md">${u.reason}</div>`;
        }

        return `
          <tr class="border-b border-slate-100 text-xs ${rowCls}">
            <td class="px-4 py-2 font-bold ${isScrap ? 'line-through' : 'text-slate-900'}">${u.unitId}</td>
            <td class="px-4 py-2">${u.category || '-'}</td>
            <td class="px-4 py-2">${u.equipment || '-'}</td>
            <td class="px-4 py-2">${u.brand || '-'}</td>
            <td class="px-4 py-2 font-medium">${u.model}</td>
            <td class="px-4 py-2">
              <select ${disableSelect ? 'disabled' : ''}
                onchange="PopulationModule.onInlineStatusChange('${u.unitId}', this.value)"
                class="px-2.5 py-1 text-xs font-semibold rounded border focus:outline-none disabled:opacity-75 ${selectStyle}">
                ${opts}
              </select>
            </td>
            <td class="px-4 py-2">
              <select ${disableShiftSelect ? 'disabled' : ''}
                onchange="PopulationModule.onInlineShiftPatternChange('${u.unitId}', this.value)"
                class="px-2.5 py-1 text-xs font-semibold rounded border focus:outline-none disabled:opacity-75 ${shiftSelectStyle}">
                ${shiftOpts}
              </select>
            </td>
            <td class="px-4 py-2">${govHtml}</td>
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
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

        effDateInput.min = minDate;
        effDateInput.max = maxDate;
        effDateInput.value = todayStr >= minDate && todayStr <= maxDate ? todayStr : minDate;
      }

      if (replacedSelect) {
        const onHiredUnits = this.rosterUnits.filter((u) => ['W', 'SW'].includes(u.status) && u.unitId !== unitId);
        replacedSelect.innerHTML = ['<option value="">-- Select Broken On-Hired Unit Being Replaced --</option>']
          .concat(onHiredUnits.map((u) => `<option value="${u.unitId}">${u.unitId} (${u.model} - ${u.status})</option>`))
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
      tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-5 text-center text-xs text-slate-400">No roster mutations recorded for period ${this.selectedMonth}.</td></tr>`;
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
            <td class="px-3 py-2 font-mono text-[11px] text-slate-600 whitespace-nowrap">${l.timestamp}</td>
            <td class="px-3 py-2 font-semibold text-slate-800">${l.username}</td>
            <td class="px-3 py-2 font-bold text-slate-900">${l.unitId}</td>
            <td class="px-3 py-2"><span class="px-2 py-0.5 text-[10px] font-bold rounded ${badgeCls}">${l.actionType}</span></td>
            <td class="px-3 py-2 text-slate-700">${l.detail}</td>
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
    const headers = ['Site', 'Roster_Month', 'Unit_ID', 'Category', 'Equipment', 'Brand', 'Model', 'Roster_Status', 'Shift_Pattern', 'On_Hired_Flag', 'Effective_Date', 'Pending_Off_Hire', 'Replaced_Unit_ID', 'Technical_Reason'];
    const rows = allUnits.map((u) => [
      AuthModule.currentSite,
      this.selectedMonth,
      u.unitId,
      u.category,
      u.equipment,
      u.brand,
      u.model,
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
        (u.shiftPattern || '2_SHIFT') !== (u._origShiftPattern || '2_SHIFT')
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

    const payloadUnits = this.rosterUnits.map((u) => ({
      unitId: u.unitId,
      status: u.status,
      shiftPattern: u.shiftPattern || '2_SHIFT',
      pendingOffHire: Boolean(u.pendingOffHire),
      replacedUnitId: u.replacedUnitId || '',
      reason: u.reason || '',
      pullInType: u.pullInType || '',
      effectiveDate: u.effectiveDate || ''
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

/* ============================================================================
 * 9. INITIALIZE APPLICATION ON WINDOW LOAD
 * ============================================================================ */
window.addEventListener('DOMContentLoaded', () => {
  AuthModule.init();
});
