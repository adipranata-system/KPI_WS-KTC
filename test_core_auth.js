/**
 * core-auth.js
 * Core Configuration, Shared Helpers, Navigation & Authentication Module
 * Machine Performance System (MPS) v2.0 - PT. KTC Coal Mining & Energy
 * System Architect & Designed by: Adi Pranata
 * Copyright (c) 2026 Adi Pranata. All Rights Reserved.
 */

const APP_CONFIG = {
  APP_NAME: 'MACHINE PERFORMANCE SYSTEM',
  COMPANY_NAME: 'PT. KTC COAL MINING & ENERGY',
  API_URL: 'https://script.google.com/macros/s/AKfycbys9-E6PKKoTHChASx_4RC9NXfEl_RyEzTCC6oHJ-KPcEVa33wb5hho_kJE9fH_NTk1/exec',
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
 * Helper HTML Escaping untuk mencegah XSS saat merender data dinamis ke innerHTML
 */
function escapeHtml(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Helper aman menyisipkan string ke dalam argumen string literal inline JS handler
 */
function escapeJsAttr(val) {
  if (val === null || val === undefined) return '';
  return escapeHtml(
    String(val)
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'")
      .replace(/\r/g, '\\r')
      .replace(/\n/g, '\\n')
  );
}

/**
 * Helper mendapatkan bulan berjalan standar WIB (YYYY-MM)
 */
function getCurrentWibYM() {
  return getTodayWibYMD().slice(0, 7);
}

/**
 * Helper menggeser tanggal YYYY-MM-DD (atau dari hari ini WIB) sejumlah deltaDays
 */
function getWibDateOffsetYMD(deltaDays, baseYmd = null) {
  const ref = baseYmd || getTodayWibYMD();
  const [y, m, d] = ref.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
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
        let str = String(val);
        if (/^[=+\-@\t\r]/.test(str)) {
          str = "'" + str;
        }
        return `"${str.replace(/"/g, '""')}"`;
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
    token: session.token || '',
    username: session.username
  } : {});

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 35000) : null;

  try {
    const response = await fetch(APP_CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      signal: controller ? controller.signal : undefined,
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
    if (result && result.code === 'SESSION_INVALID' && action !== 'LOGIN' && action !== 'LOGOUT') {
      clearUserSession();
      AuthModule.showLoginView();
      showToast(result.message || 'Session expired. Please sign in again.', 'warning');
    }
    return result;
  } catch (error) {
    console.error('Enterprise Server Request Failed:', error);
    const errMsg = error && error.name === 'AbortError'
      ? 'Request timed out (35s). Please check your connection and try again.'
      : error.message;
    return {
      status: 'error',
      message: 'Unable to connect to Central Fleet Database: ' + errMsg
    };
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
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
function saveUserSession(userObj, sessionToken, isPreviewMode = false) {
  const sessionData = {
    token: String(sessionToken || ''),
    username: userObj.username,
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
    if (session && session.username && session.token) {
      this.onLoginSuccess(session);
    } else {
      clearUserSession();
      this.showLoginView();
    }
  },

  async login(username, password) {
    const cleanUser = String(username || '').trim();
    const cleanPass = String(password || '');

    if (!cleanUser || !cleanPass.trim()) {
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
      saveUserSession(res.user, res.token || '', false);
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
    const masterPromise = this.loadMasterData(this.currentSite);
    switchAppTab('tab-dashboard');
    await masterPromise;
    if (!getUserSession()) return;
    this.applyRolePermissions(session.role);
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
      if (activeTabId === 'tab-dashboard' && typeof DashboardModule !== 'undefined' && DashboardModule.latestData) {
        const target = DashboardModule.latestData.target || APP_CONFIG.KPI_TARGET;
        DashboardModule.renderActiveBreakdowns(DashboardModule.latestData.activeBreakdowns || []);
        DashboardModule.renderModelTable(DashboardModule.latestData.byModel || [], target);
        DashboardModule.renderUnitTable();
      }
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
        const catTag = u.category ? ` • ${u.category}` : '';
        return `<option value="${escapeHtml(u.unitId)}">${escapeHtml(u.model)}${escapeHtml(catTag)} (${escapeHtml(u.status)}${shiftTag})</option>`;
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

  async logout() {
    const session = getUserSession();
    if (session && session.token) {
      callBackendApi('LOGOUT', {}).catch(() => {});
    }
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
 * THEME MODULE (LIGHT / DARK DISPLAY MODE)
 * ============================================================================ */
const ThemeModule = {
  STORAGE_KEY: 'mps_theme',

  init() {
    let saved = null;
    try {
      saved = localStorage.getItem(this.STORAGE_KEY);
    } catch (e) {}
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const mode = saved === 'dark' || saved === 'light' ? saved : (prefersDark ? 'dark' : 'light');
    this.apply(mode, false);
  },

  isDark() {
    return document.documentElement.classList.contains('dark');
  },

  apply(mode, persist = true) {
    const dark = mode === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    if (persist) {
      try {
        localStorage.setItem(this.STORAGE_KEY, dark ? 'dark' : 'light');
      } catch (e) {}
    }

    document.querySelectorAll('.theme-icon-sun').forEach((el) => el.classList.toggle('hidden', !dark));
    document.querySelectorAll('.theme-icon-moon').forEach((el) => el.classList.toggle('hidden', dark));
    document.querySelectorAll('.theme-label').forEach((el) => {
      el.textContent = dark ? 'Light' : 'Dark';
    });

    if (typeof Chart !== 'undefined' && Chart.defaults) {
      Chart.defaults.color = dark ? '#cbd5e1' : '#475569';
      Chart.defaults.borderColor = dark ? 'rgba(148, 163, 184, 0.15)' : 'rgba(148, 163, 184, 0.25)';
    }
  },

  toggle() {
    const next = this.isDark() ? 'light' : 'dark';
    this.apply(next, true);
    showToast(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} Mode.`, 'info');
  }
};

/* ============================================================================
 * INITIALIZE APPLICATION ON WINDOW LOAD
 * ============================================================================ */
window.addEventListener('DOMContentLoaded', () => {
  ThemeModule.init();
  AuthModule.init();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.getElementById('modal-hist-bd-details')?.classList.add('hidden');
      document.getElementById('modal-hm-export')?.classList.add('hidden');
      document.getElementById('modal-roster-action')?.classList.add('hidden');
    }
  });
});
