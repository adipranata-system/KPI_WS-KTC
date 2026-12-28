/**
 * ============================================================================
 * KTC STOCK CARD DIGITAL SYSTEM (v3.2 - Modular Architecture)
 * MODULE 3: REGISTER OLD CORE, CSV EXPORT, WEBRTC CAMERA, & SPB SKHQ MANIFEST
 * 
 * Author: Adi Pranata (Plant & Logistics Supervisor)
 * Copyright (c) 2026 PT. KTC Coal Mining & Energy. All Rights Reserved.
 * ============================================================================
 */

/**
 * ============================================================================
 * 1. CONSUMABLES FILTER & SKHQ PENDING CORE CALCULATOR
 * ============================================================================
 */
function isConsumableOrNonCore(partNumber, description, uom) {
  const desc = String(description || '').toUpperCase();
  const pn = String(partNumber || '').toUpperCase().trim();
  const uomUp = String(uom || '').toUpperCase().trim();

  // 1. Cek Part Number yang Diawali Kode Pelumas / Kimia / Gas / Cat
  if (/^(OIL-|LUB-|GREASE-|FLUID-|CHEM-|GAS-|PAINT-|BAT-)/.test(pn)) {
    return true;
  }

  // 2. Cek Satuan Curah / Cairan / Panjang / Tabung (Bulk, Fluid, Gas & Roll UOM)
  const fluidBulkUoms = ['LTR', 'LITER', 'MTR', 'METER', 'DRUM', 'PAIL', 'CAN', 'BTL', 'KG', 'ROLL', 'TUBE', 'CYL', 'TBNG', 'BKS', 'SAK'];
  if (fluidBulkUoms.includes(uomUp)) return true;

  // 3. Pengecekan Khusus Pelumas & Minyak (Oil & Lubricants Watertight Check)
  if (/\b(OIL|PELUMAS|LUBRICANT|LUBRICATION|FLUID|GREASE|DIESEL|SOLAR|COOLANT)\b/.test(desc) ||
      /\b(DTE|MOBIL|SHELL|MEDITRAN|TELLUS|ROTELLA|RIMULA|DELVAC|CALTEX|CASTROL|ATF)\b/.test(desc)) {
    
    // Pengecualian Komponen Fisik Mesin yang Mengandung Kata "OIL"
    const isPhysicalOilComponent = /\b(OIL PUMP|PUMP,? OIL|OIL COOLER|COOLER,? OIL|OIL PAN|OIL TANK|OIL LEVEL SENSOR|OIL PRESSURE SENSOR|OIL SWITCH)\b/.test(desc);
    
    if (!isPhysicalOilComponent) {
      return true;
    }
  }

  // 4. Pengecekan Khusus Valve Core (Tanpa Mengabaikan Control/Relief/Solenoid Valve)
  if (/\b(VALVE CORE|CORE VALVE|PENTIL)\b/.test(desc)) {
    return true;
  }

  // 5. Pola Lengkap Barang Habis Pakai, Material Bengkel, Cat, Gas, & Perlengkapan Aus
  const consumablePatterns = [
    // Fastener & Hardware
    /\bBOLT\b/, /\bNUT\b/, /\bWASHER\b/, /\bSCREW\b/, /\bSTUD\b/, /\bCOTTER\b/, /\bPIN LOCK\b/,
    /\bPAKU\b/, /\bNAIL\b/, /\bCABLE TIE(S)?\b/, /\bTIE WRAP\b/,
    
    // Plumbing, Selang, Fitting
    /\bHOSE\b/, /\bFITTING\b/, /\bADAPTOR\b/, /\bADAPTER\b/, /\bNIPPLE\b/, /\bCLAMP\b/, /\bFLANGE\b/, /\bELBOW\b/, /\bCOUPLING\b/,
    
    // GET (Ground Engaging Tools)
    /\bTOOTH\b/, /\bCUTTING EDGE\b/, /\bEND BIT\b/, /\bSIDE CUTTER\b/,
    
    // Filter & Elemen
    /\bFILTER\b/, /\bELEMENT\b/, /\bCARTRIDGE\b/, /\bSTRAINER\b/,
    
    // Elektrikal & Wiring Consumables
    /\bFUSE\b/, /\bRELAY\b/, /\bBULB\b/, /\bBOHLAM\b/, /\bLAMP\b/, /\bWIRING TAPE\b/,
    /\b(TAPE ELECTRIC|ELECTRICAL TAPE|ISOLASI|LAKBAN|DUCT TAPE|MASKING TAPE)\b/,
    /\b(SCUN CABLE|SKUN CABLE|SKUN|SCUN|CABLE LUG|TERMINAL LUG)\b/,
    /\b(TIMAH SOLDER|TIMAH|SOLDER WIRE)\b/,
    /\b(SELONGSONG|HEAT SHRINK|SHRINK TUBE|LOOM|CONDUIT)\b/,
    /\b(BATTERY|BATERAI|ACCU|AKI)\b/,
    
    // Seal, Karet, Belt & Wiper
    /\bO-RING\b/, /\bSEAL\b/, /\bGASKET\b/, /\bPACKING\b/,
    /\b(V-BELT|V BELT|FAN BELT|TIMING BELT|BELT)\b/, /\bWIPER BLADE\b/,
    
    // Ban & Roda
    /\b(TYRE|TIRE|BAN LUAR|BAN DALAM|FLAP TYRE)\b/,
    
    // Cat, Dempul, Thinner & Perlengkapan Pengecatan
    /\b(CAT|PAINT|SPRAY PAINT|PYLOX|DANAGLOSS|TOP COLOR|SUPER BLACK STEEL GLOSS)\b/,
    /\b(THINNER|TINER)\b/,
    /\b(DEMPUL|PUTTY|BODY FILLER)\b/,
    /\b(EPOXY|EPOKSI)\b/,
    /\b(KUAS|PAINT BRUSH|ROLLER CAT)\b/,
    
    // Lem, Perekat & Silicone Sealant
    /\b(ALTECO|LEM|GLUE|THREE BOND|THREEBOND|SILICONE|SILIKON|SEALANT|LOCTITE)\b/,
    
    // Abrasif, Gerinda & Sikat Pembersih
    /\b(AMPLAS|SANDPAPER|ABRASIVE)\b/,
    /\b(GRIND DISC|GRINDING DISC|CUTTING DISC|BATU GERINDA|MATA GERINDA)\b/,
    /\b(CUP BRUSH|WIRE BRUSH|SIKAT MANGKOK|SIKAT KAWAT)\b/,
    
    // Bahan Kimia, Cairan Pembersih & Aki
    /\b(AIR ZUUR|ZUUR|AIR AKI|ELECTROLYTE)\b/,
    /\b(SABUN|SOAP|DETERGENT|DISHWASH|SUNLIGHT|RINSO)\b/,
    /\b(BRAKE FLUID|DEGREASER|CLEANER|MAJUN|RAGS)\b/,
    
    // Pengelasan & Gas Industri
    /\b(WELDING|ELECTRODE|ELEKTRODA|KAWAT LAS)\b/,
    /\b(GAS ACETYLENE|ACETYLENE|ASETILEN|KARBIT|OXYGEN GAS|ARGON)\b/,
    
    // Material Logam Mentah & Pembungkus
    /\b(BESI|STEEL BAR|HOLLOW PIPE|PLAT BESI|BESI SIKU)\b/,
    /\b(PLASTIK|PLASTIC|KANTONG PLASTIK|STRETCH FILM)\b/
  ];

  for (const pattern of consumablePatterns) {
    if (pattern.test(desc)) {
      // Proteksi Komponen Utama / Rakitan Penting
      if (/\b(PUMP|MOTOR|CYLINDER|TURBO|INJECTOR|ALTERNATOR|STARTER|TRANSMISSION|DIFFERENTIAL|TORQUE CONVERTER)\b/.test(desc)) {
        if (/\b(GASKET|SEAL|O-RING|BOLT|WASHER|PACKING|CLAMP|HOSE|FITTING|CAT|PAINT|LEM)\b/.test(desc)) {
          return true;
        }
        return false;
      }
      return true;
    }
  }

  return false;
}

// ============================================================================
// OFFLINE DRAFT QUEUE (INDEXEDDB) UNTUK INPUT OLD CORE SAAT SINYAL TERPUTUS
// ============================================================================
const KTC_OFFLINE_DB = 'ktc_offline_db';
const KTC_OFFLINE_STORE = 'old_core_drafts';

function openOfflineDraftDb() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB tidak didukung browser ini.'));
      return;
    }
    const req = indexedDB.open(KTC_OFFLINE_DB, 1);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(KTC_OFFLINE_STORE)) {
        db.createObjectStore(KTC_OFFLINE_STORE, { keyPath: 'draftId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveOldCoreDraftOffline(site, record) {
  const db = await openOfflineDraftDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KTC_OFFLINE_STORE, 'readwrite');
    tx.objectStore(KTC_OFFLINE_STORE).put({
      draftId: record.id,
      site: site,
      record: record,
      savedAt: new Date().toISOString()
    });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function getAllOldCoreDrafts() {
  try {
    const db = await openOfflineDraftDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(KTC_OFFLINE_STORE, 'readonly');
      const req = tx.objectStore(KTC_OFFLINE_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (e) {
    return [];
  }
}

async function deleteOldCoreDraft(draftId) {
  const db = await openOfflineDraftDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(KTC_OFFLINE_STORE, 'readwrite');
    tx.objectStore(KTC_OFFLINE_STORE).delete(draftId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function renderOfflineOldCoreBanner() {
  const view = document.getElementById('viewOldCore');
  if (!view) return;
  let banner = document.getElementById('oldCoreOfflineBanner');
  const drafts = await getAllOldCoreDrafts();

  if (!drafts.length) {
    if (banner) banner.remove();
    return;
  }

  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'oldCoreOfflineBanner';
    banner.className = 'mb-4 p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-400 text-amber-950 flex flex-wrap items-center justify-between gap-3 shadow-sm';
    view.insertBefore(banner, view.firstChild);
  }

  const onlineBadge = navigator.onLine
    ? '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">Online</span>'
    : '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-black">Offline</span>';

  banner.innerHTML = `
    <div class="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
      <i class="fa-solid fa-cloud-arrow-up text-amber-600 text-lg"></i>
      <div>
        <span>Terdapat <strong>${drafts.length} draft Old Core offline</strong> menunggu sinkronisasi</span>
        ${onlineBadge}
      </div>
    </div>
    <button type="button" onclick="syncOfflineOldCoreDrafts()" class="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow transition-all">
      <i class="fa-solid fa-rotate mr-1"></i> Sinkronkan Sekarang
    </button>
  `;
}

let isSyncingOfflineDrafts = false;
async function syncOfflineOldCoreDrafts() {
  if (isSyncingOfflineDrafts || !navigator.onLine) return;
  const drafts = await getAllOldCoreDrafts();
  if (!drafts.length) {
    await renderOfflineOldCoreBanner();
    return;
  }

  isSyncingOfflineDrafts = true;
  let syncedCount = 0;
  try {
    for (const d of drafts) {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'SAVE_OLD_CORE',
          sessionToken: getSessionToken(),
          site: d.site || currentSite,
          record: d.record
        })
      });
      const resJson = await res.json();
      if (resJson.status === 'SUCCESS') {
        await deleteOldCoreDraft(d.draftId);
        syncedCount++;
      } else {
        handleAuthErrorIfNeeded(resJson.message);
      }
    }
    if (syncedCount > 0) {
      showToast(`${syncedCount} draft Old Core offline berhasil disinkronkan!`, 'success');
      if (typeof fetchSiteData === 'function') fetchSiteData(currentSite, true);
    }
  } catch (err) {
    console.warn('Gagal sync draft offline:', err);
  } finally {
    isSyncingOfflineDrafts = false;
    await renderOfflineOldCoreBanner();
  }
}

window.addEventListener('online', () => {
  syncOfflineOldCoreDrafts();
});
window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    renderOfflineOldCoreBanner();
    if (navigator.onLine) syncOfflineOldCoreDrafts();
  }, 1500);
});

function calculateSkhqPendingList() {
  const receivedQtyMap = new Map();
  oldCoreRegisterData.forEach(c => {
    const k = `${c.sjSkhq}_${c.cleanPn}`.toUpperCase();
    receivedQtyMap.set(k, (receivedQtyMap.get(k) || 0) + (parseFloat(c.qty) || 1));
  });

  skhqPendingList = [];

  if (Array.isArray(skhqIncomingDocsCache) && skhqIncomingDocsCache.length > 0) {
    const partMap = new Map();
    masterStockData.forEach(p => partMap.set(String(p.cleanPn || p.partNumber).toUpperCase(), p));
    skhqIncomingDocsCache.forEach(doc => {
      const p = partMap.get(String(doc.cleanPn || '').toUpperCase());
      if (!p) return;
      if (isConsumableOrNonCore(p.cleanPn, p.partDescription, p.uom)) return;
      const key = `${doc.docNo}_${p.cleanPn}`.toUpperCase();
      const alreadyReceived = receivedQtyMap.get(key) || 0;
      const remainingQuota = Math.max(0, doc.inQty - alreadyReceived);
      if (remainingQuota > 0) {
        skhqPendingList.push({
          sjSkhq: doc.docNo,
          date: doc.date,
          partNumber: p.cleanPn,
          partDescription: p.partDescription,
          unitAssigned: '',
          qtyIncoming: doc.inQty,
          remainingQuota: remainingQuota
        });
      }
    });
  } else {
    masterStockData.forEach(p => {
      (p.history || []).forEach(h => {
        if (h.inQty > 0 && (h.docNo.includes('SPB') || h.docNo.includes('SKHQ') || h.docNo.includes('SJ'))) {
          const key = `${h.docNo}_${p.cleanPn}`.toUpperCase();

          if (isConsumableOrNonCore(p.cleanPn, p.partDescription, p.uom)) {
            return;
          }

          const alreadyReceived = receivedQtyMap.get(key) || 0;
          const remainingQuota = Math.max(0, h.inQty - alreadyReceived);

          if (remainingQuota > 0) {
            skhqPendingList.push({
              sjSkhq: h.docNo,
              date: h.date,
              partNumber: p.cleanPn,
              partDescription: p.partDescription,
              unitAssigned: (h.unit && !h.unit.toUpperCase().startsWith('WAREHOUSE') && h.unit !== '-') ? h.unit : '',
              qtyIncoming: h.inQty,
              remainingQuota: remainingQuota
            });
          }
        }
      });
    });
  }
}

/**
 * ============================================================================
 * 2. RENDER REGISTER OLD CORE (DESKTOP TABLE & MOBILE CARDS)
 * ============================================================================
 */
let oldCorePeriodFilterInitialized = false;

function syncOldCorePeriodFilterOptions() {
  const monthEl = document.getElementById('filterOldCoreMonth');
  const yearEl = document.getElementById('filterOldCoreYear');
  if (!monthEl || !yearEl) return;

  const now = new Date();
  const curMonth = String(now.getMonth() + 1).padStart(2, '0');
  const curYear = String(now.getFullYear());

  if (!oldCorePeriodFilterInitialized) {
    monthEl.value = curMonth;
  }

  const prevYearVal = yearEl.value;
  const yearSet = new Set([curYear]);
  (oldCoreRegisterData || []).forEach(r => {
    const d = String(r.dateSent || r.date || '').trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(d)) {
      yearSet.add(d.slice(0, 4));
    }
  });

  const sortedYears = Array.from(yearSet).sort((a, b) => b.localeCompare(a));
  yearEl.innerHTML = '<option value="ALL">Semua Tahun</option>' +
    sortedYears.map(y => `<option value="${y}">${y}</option>`).join('');

  if (!oldCorePeriodFilterInitialized) {
    yearEl.value = curYear;
    oldCorePeriodFilterInitialized = true;
  } else if (prevYearVal && (prevYearVal === 'ALL' || yearSet.has(prevYearVal))) {
    yearEl.value = prevYearVal;
  } else {
    yearEl.value = curYear;
  }
}

function renderOldCoreTable() {
  const tbody = document.getElementById('oldCoreTableBody');
  const mobileList = document.getElementById('oldCoreMobileCardList');
  const filterElem = document.getElementById('filterOldCoreStatus');
  const periodGroup = document.getElementById('oldCorePeriodFilterGroup');
  const monthEl = document.getElementById('filterOldCoreMonth');
  const yearEl = document.getElementById('filterOldCoreYear');
  const filter = filterElem ? filterElem.value : 'ALL';

  syncOldCorePeriodFilterOptions();

  if (periodGroup) {
    if (filter === 'SENT') {
      periodGroup.classList.remove('hidden');
    } else {
      periodGroup.classList.add('hidden');
    }
  }

  let list = oldCoreRegisterData;
  if (filter === 'PENDING') {
    list = list.filter(x => x.status === 'PENDING');
  } else if (filter === 'SENT') {
    list = list.filter(x => x.status === 'SENT');
    const selMonth = monthEl ? monthEl.value : 'ALL';
    const selYear = yearEl ? yearEl.value : 'ALL';
    if (selMonth !== 'ALL' || selYear !== 'ALL') {
      list = list.filter(x => {
        const dStr = String(x.dateSent || x.date || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}/.test(dStr)) return false;
        const y = dStr.slice(0, 4);
        const m = dStr.slice(5, 7);
        if (selYear !== 'ALL' && y !== selYear) return false;
        if (selMonth !== 'ALL' && m !== selMonth) return false;
        return true;
      });
    }
  }

  // Mobile View
  if (mobileList) {
    mobileList.innerHTML = '';
    if (list.length === 0) {
      mobileList.innerHTML = `<div class="text-center py-8 text-slate-500 italic text-xs">No old core records found</div>`;
    } else {
      list.forEach(row => {
        const isPending = row.status === 'PENDING';
        const card = document.createElement('div');
        card.className = "bg-white p-4 rounded-3xl border-2 border-orange-200 shadow-sm space-y-3 text-slate-900";
        card.innerHTML = `
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-black">UNIT ${escapeHtml(row.unitId)}</span>
                <span class="font-mono text-xs font-bold text-orange-950 bg-amber-100 px-2 py-0.5 rounded-lg border border-amber-300">Ex ${escapeHtml(row.sjSkhq)}</span>
              </div>
              <div class="font-mono font-black text-base text-slate-950 mt-1">${escapeHtml(row.cleanPn || row.partNumber)}</div>
              <div class="text-xs sm:text-sm font-bold text-slate-700 leading-snug">${escapeHtml(row.partDescription)}</div>
              <div class="text-xs text-slate-500 font-medium mt-1"><i class="fa-solid fa-wrench text-orange-500 mr-1"></i>${escapeHtml(row.condition)}</div>
            </div>
            ${row.photoUrl ? `
              <img src="${escapeHtml(safeImageUrl(row.photoUrl))}" onclick="previewItemPhoto('${row.id}')" class="w-16 h-16 object-cover rounded-2xl border-2 border-slate-300 shadow-sm shrink-0 cursor-pointer hover:scale-105 transition-transform" title="Tap to zoom">
            ` : `
              <div class="w-16 h-16 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-[10px] text-slate-400 font-bold shrink-0">
                <i class="fa-solid fa-camera text-base mb-0.5"></i>
                <span>No Photo</span>
              </div>
            `}
          </div>
          <div class="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
            <span class="font-bold ${isPending ? 'text-amber-800' : 'text-blue-800'}">
              ${isPending ? 'On ' + currentSite + ' Pallet (Bin: ' + row.binLoc + ')' : 'Dispatched SKHQ (' + row.sjSiteNumber + ')'}
            </span>
            <div>
              ${isPending ? `
                <button onclick="openSendToSkhqModal('${row.id}')" class="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white font-black rounded-xl text-xs shadow-tactile-blue transition-all flex items-center gap-1.5">
                  <i class="fa-solid fa-truck-ramp-box"></i> Dispatch (SPB)
                </button>
              ` : `
                <button onclick="openPrintManifestModalForSj('${escapeHtml(row.sjSiteNumber)}')" class="px-3 py-1.5 bg-blue-50 text-blue-900 font-mono font-black rounded-xl border border-blue-300 text-xs">
                  <i class="fa-solid fa-print mr-1"></i> ${escapeHtml(row.sjSiteNumber)}
                </button>
              `}
            </div>
          </div>
        `;
        mobileList.appendChild(card);
      });
    }
  }

  // Desktop Table View
  if (tbody) {
    tbody.innerHTML = '';
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="text-center py-8 text-slate-400 italic">No old core records found</td></tr>`;
      return;
    }

    list.forEach((row, idx) => {
      const isPending = row.status === 'PENDING';
      const tr = document.createElement('tr');
      tr.className = (idx % 2 === 0 ? 'bg-white' : 'bg-orange-50/40') + ' hover:bg-orange-100/60 transition-colors border-b border-orange-200';
      tr.innerHTML = `
        <td class="py-3 px-3 text-center font-mono font-bold text-slate-500 border-r border-orange-200">${idx + 1}</td>
        <td class="py-3 px-3 font-mono text-xs whitespace-nowrap border-r border-orange-200">${formatDateIndo(row.date)}</td>
        <td class="py-3 px-3 font-mono font-black text-slate-950 border-r border-orange-200">${escapeHtml(row.cleanPn || row.partNumber)}</td>
        <td class="py-3 px-3 font-semibold text-slate-800 border-r border-orange-200">
          <div>${escapeHtml(row.partDescription)}</div>
          <div class="text-[11px] text-slate-500 mt-0.5"><i class="fa-solid fa-wrench text-orange-500 mr-1"></i>${escapeHtml(row.condition)}</div>
        </td>
        <td class="py-3 px-3 text-center font-mono font-black border-r border-orange-200"><span class="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-900">${escapeHtml(row.unitId)}</span></td>
        <td class="py-3 px-3 font-mono text-xs text-orange-950 border-r border-orange-200">${escapeHtml(row.sjSkhq)}</td>
        <td class="py-3 px-3 text-xs border-r border-orange-200">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold ${isPending ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-blue-100 text-blue-900 border border-blue-300'}">
            <span class="w-2 h-2 rounded-full ${isPending ? 'bg-amber-500' : 'bg-blue-600'}"></span>
            <span>${isPending ? 'On Pallet ' + currentSite : 'Dispatched SKHQ'}</span>
          </span>
          <div class="text-[11px] font-mono font-bold text-slate-600 mt-1">Bin: ${escapeHtml(row.binLoc)}</div>
        </td>
        <td class="py-3 px-3 text-center">
          ${isPending ? `
            <button onclick="openSendToSkhqModal('${row.id}')" class="px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white font-bold rounded-xl text-xs shadow-tactile-blue flex items-center justify-center gap-1 mx-auto">
              <i class="fa-solid fa-truck-ramp-box"></i> Dispatch (SPB)
            </button>
          ` : `
            <button onclick="openPrintManifestModalForSj('${escapeHtml(row.sjSiteNumber)}')" class="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-900 font-mono font-bold rounded-xl text-xs border border-blue-300">
              <i class="fa-solid fa-print mr-1"></i> ${escapeHtml(row.sjSiteNumber)}
            </button>
          `}
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  updateOldCoreCounters();
}

function updateOldCoreCounters() {
  const pending = oldCoreRegisterData.filter(x => x.status === 'PENDING').length;
  const sent = oldCoreRegisterData.filter(x => x.status === 'SENT').length;
  const due = skhqPendingList.length;

  const b = document.getElementById('oldCoreCountBadge');
  if (b) b.textContent = `${pending}`;

  const pE = document.getElementById('summaryCorePending');
  if (pE) pE.textContent = `${pending} Unit`;

  const sE = document.getElementById('summaryCoreSent');
  if (sE) sE.textContent = `${sent} Unit`;

  const dE = document.getElementById('summaryCoreDue');
  if (dE) dE.textContent = `${due} Item`;
}

/**
 * ============================================================================
 * 3. EXPORT OLD CORE TO CSV (PERIODE BULAN & FILTER STATUS)
 * ============================================================================
 */
function openExportOldCoreModal() {
  const modal = document.getElementById('exportOldCoreModal');
  const monthInput = document.getElementById('exportCoreMonthInput');
  const allCheckbox = document.getElementById('exportAllPeriodsCheckbox');
  const statusSelect = document.getElementById('exportCoreStatusSelect');

  if (!modal) return;

  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  if (monthInput) {
    monthInput.value = currentMonthStr;
    monthInput.disabled = false;
  }
  if (allCheckbox) allCheckbox.checked = false;
  if (statusSelect) statusSelect.value = 'ALL';

  modal.classList.remove('hidden');
}

function closeExportOldCoreModal() {
  const modal = document.getElementById('exportOldCoreModal');
  if (modal) modal.classList.add('hidden');
}

function toggleExportAllPeriods(isChecked) {
  const monthInput = document.getElementById('exportCoreMonthInput');
  if (monthInput) {
    monthInput.disabled = isChecked;
  }
}

function executeOldCoreCsvExport() {
  const allCheckbox = document.getElementById('exportAllPeriodsCheckbox');
  const monthInput = document.getElementById('exportCoreMonthInput');
  const statusSelect = document.getElementById('exportCoreStatusSelect');

  const isAllPeriod = allCheckbox ? allCheckbox.checked : false;
  const selectedPeriod = monthInput ? monthInput.value.trim() : '';
  const selectedStatus = statusSelect ? statusSelect.value : 'ALL';

  if (!isAllPeriod && !selectedPeriod) {
    showToast('Please select Month and Year period!', 'warning');
    return;
  }

  let filtered = oldCoreRegisterData.filter(item => {
    if (selectedStatus === 'PENDING' && item.status !== 'PENDING') return false;
    if (selectedStatus === 'SENT' && item.status !== 'SENT') return false;

    if (!isAllPeriod) {
      const itemDateStr = String(item.date || '').trim();
      if (!itemDateStr.startsWith(selectedPeriod)) {
        return false;
      }
    }
    return true;
  });

  if (filtered.length === 0) {
    showToast(`No Old Core records found for selected filter!`, 'warning');
    return;
  }

  const headers = [
    'Site',
    'ID Core',
    'Receipt Date',
    'Unit ID',
    'Part Number',
    'Part Description',
    'Origin SKHQ SPB',
    'Quantity',
    'Pallet / Bin Loc',
    'Condition / Remarks',
    'Status',
    'Site SPB Number',
    'Dispatch Date'
  ];

  const delimiter = ';';
  const escapeCsv = (val) => {
    if (val === null || val === undefined) return '""';
    const s = String(val).replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
    return `"${s}"`;
  };

  const csvRows = [];
  csvRows.push('sep=;');
  csvRows.push(headers.map(h => escapeCsv(h)).join(delimiter));

  filtered.forEach(item => {
    const row = [
      currentSite,
      item.id || '',
      item.date || '',
      item.unitId || '',
      item.cleanPn || item.partNumber || '',
      item.partDescription || item.desc || '',
      item.sjSkhq || '',
      item.qty || 1,
      item.binLoc || '',
      item.condition || '',
      item.status || '',
      item.sjSiteNumber || '',
      item.dateSent || ''
    ];
    csvRows.push(row.map(cell => escapeCsv(cell)).join(delimiter));
  });

  const csvContent = '\uFEFF' + csvRows.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const periodTag = isAllPeriod ? 'ALL' : selectedPeriod;
  const filename = `OldCore_Report_${currentSite}_${periodTag}_${selectedStatus}.csv`;

  const downloadLink = document.createElement('a');
  downloadLink.href = url;
  downloadLink.setAttribute('download', filename);
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);
  URL.revokeObjectURL(url);

  closeExportOldCoreModal();
  showToast(`CSV file "${filename}" (${filtered.length} rows) downloaded successfully!`, 'success');
}

/**
 * ============================================================================
 * 4. ORIGIN SKHQ SPB COMBOBOX, UNIT ID COMBOBOX, & SAVE RECEIPT
 * ============================================================================
 */
function toggleSkhqOutstandingModal() {
  const m = document.getElementById('skhqOutstandingModal');
  if (!m) return;
  if (m.classList.contains('hidden')) {
    renderSkhqOutstandingList();
    m.classList.remove('hidden');
  } else {
    m.classList.add('hidden');
  }
}

function renderSkhqOutstandingList() {
  const cont = document.getElementById('skhqOutstandingListContainer');
  if (!cont) return;
  cont.innerHTML = '';

  if (skhqPendingList.length === 0) {
    cont.innerHTML = `<div class="p-6 text-center text-slate-500 font-bold text-xs sm:text-sm"><i class="fa-solid fa-circle-check text-emerald-500 text-4xl mb-2"></i><p>All SKHQ SPB receipts have matched physical cores!</p></div>`;
    return;
  }

  skhqPendingList.forEach(item => {
    const div = document.createElement('div');
    div.className = "p-3.5 bg-rose-50 border-2 border-rose-200 rounded-2xl flex items-center justify-between gap-3";
    div.innerHTML = `
      <div>
        <div class="flex items-center gap-2">
          <span class="font-mono font-black text-xs sm:text-sm text-rose-950 bg-rose-200 px-2 py-0.5 rounded">${item.sjSkhq}</span>
          <span class="text-xs text-rose-700 font-bold">${formatDateIndo(item.date)}</span>
        </div>
        <div class="font-bold text-slate-900 text-xs sm:text-sm mt-1">${item.partDescription}</div>
        <div class="text-xs text-slate-600 font-semibold mt-0.5">Part: <strong class="font-mono text-slate-900">${item.partNumber}</strong> • Unit: <strong>${item.unitAssigned || '-'}</strong> • Awaiting: <span class="font-bold text-rose-700">${item.qtyIncoming} PC</span></div>
      </div>
      <button onclick="quickReceiveSkhq('${item.sjSkhq}')" class="px-3.5 py-2 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs sm:text-sm rounded-xl shadow shrink-0">
        + Receive Core
      </button>
    `;
    cont.appendChild(div);
  });
}

function quickReceiveSkhq(sjNo) {
  toggleSkhqOutstandingModal();
  openInputOldCoreModal();
  const match = skhqPendingList.find(x => x.sjSkhq === sjNo);
  if (match) selectSkhqFromCombobox(match);
}

function openInputOldCoreModal() {
  const m = document.getElementById('inputOldCoreModal');
  if (m) m.classList.remove('hidden');
  initSkhqCombobox();
  initUnitCombobox();
}

function closeInputOldCoreModal() {
  const m = document.getElementById('inputOldCoreModal');
  if (m) m.classList.add('hidden');
  closeSkhqComboboxDropdown();
  closeUnitComboboxDropdown();
}

function initSkhqCombobox() {
  filterSkhqCombobox('');
}

function clearSkhqComboboxInput() {
  const inp = document.getElementById('skhqComboboxInput');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  const btn = document.getElementById('clearSkhqComboboxBtn');
  if (btn) btn.classList.add('hidden');
  selectedSkhqValue = '';
  currentMaxCoreQuota = null;

  const pInp = document.getElementById('inputCorePart');
  const dInp = document.getElementById('inputCoreDesc');
  const uInp = document.getElementById('inputCoreUnit');
  const qInp = document.getElementById('inputCoreQty');
  const qHint = document.getElementById('coreQtyMaxHint');

  if (pInp) pInp.value = '';
  if (dInp) dInp.value = '';
  if (uInp) {
    uInp.value = '';
    updateClearUnitButtonVisibility();
  }
  if (qInp) {
    qInp.value = 1;
    qInp.removeAttribute('max');
  }
  if (qHint) qHint.textContent = '';

  filterSkhqCombobox('');
  openSkhqComboboxDropdown();
}

function updateClearSkhqButtonVisibility() {
  const inp = document.getElementById('skhqComboboxInput');
  const btn = document.getElementById('clearSkhqComboboxBtn');
  if (!inp || !btn) return;
  if (inp.value && inp.value.trim().length > 0) {
    btn.classList.remove('hidden');
  } else {
    btn.classList.add('hidden');
  }
}

function toggleSkhqComboboxDropdown() {
  const drop = document.getElementById('skhqComboboxDropdown');
  if (!drop) return;
  if (drop.classList.contains('hidden')) openSkhqComboboxDropdown();
  else closeSkhqComboboxDropdown();
}

function openSkhqComboboxDropdown() {
  const drop = document.getElementById('skhqComboboxDropdown');
  const arrow = document.getElementById('skhqComboboxArrow');
  if (!drop) return;
  filterSkhqCombobox(document.getElementById('skhqComboboxInput').value);
  drop.classList.remove('hidden');
  if (arrow) arrow.style.transform = 'rotate(180deg)';
}

function closeSkhqComboboxDropdown() {
  const drop = document.getElementById('skhqComboboxDropdown');
  const arrow = document.getElementById('skhqComboboxArrow');
  if (!drop) return;
  drop.classList.add('hidden');
  if (arrow) arrow.style.transform = 'rotate(0deg)';
}

function handleSkhqComboboxInput(val) {
  updateClearSkhqButtonVisibility();
  openSkhqComboboxDropdown();
  filterSkhqCombobox(val);
  selectedSkhqValue = val;
}

function filterSkhqCombobox(query) {
  const q = (query || '').toLowerCase().trim();
  const drop = document.getElementById('skhqComboboxDropdown');
  if (!drop) return;

  filteredSkhqList = skhqPendingList.filter(item => {
    if (!q) return true;
    return item.sjSkhq.toLowerCase().includes(q) ||
           item.partDescription.toLowerCase().includes(q) ||
           item.partNumber.toLowerCase().includes(q);
  });

  drop.innerHTML = '';
  skhqComboboxIndex = -1;

  if (filteredSkhqList.length > 0) {
    filteredSkhqList.forEach((item, idx) => {
      const div = document.createElement('div');
      div.id = `skhq-combo-opt-${idx}`;
      div.className = "px-4 py-3 hover:bg-orange-100 cursor-pointer flex items-center justify-between text-left border-b border-orange-100 last:border-none";
      div.onclick = () => selectSkhqFromCombobox(item);
      div.innerHTML = `
        <div>
          <div class="flex items-center gap-2">
            <span class="font-mono font-black text-xs sm:text-sm text-orange-950 bg-orange-200 px-2 py-0.5 rounded">${item.sjSkhq}</span>
            <span class="text-xs font-bold text-slate-700">Unit: ${item.unitAssigned || '-'}</span>
          </div>
          <div class="text-xs sm:text-sm font-bold text-slate-900 mt-1">${item.partDescription}</div>
          <div class="text-xs font-mono text-slate-600">${item.partNumber}</div>
        </div>
        <span class="text-xs font-bold text-orange-700 bg-orange-50 px-3 py-1.5 rounded-xl border border-orange-200">SELECT</span>
      `;
      drop.appendChild(div);
    });
  }

  const man = document.createElement('div');
  man.className = "px-4 py-2.5 bg-orange-50 hover:bg-orange-100 cursor-pointer text-xs sm:text-sm font-bold text-orange-900 border-t border-orange-200 flex items-center justify-between";
  man.onclick = () => selectManualSkhqEntry(q || 'SPB-MANUAL');
  man.innerHTML = `<span>Use Custom Input: <strong>"${(q || 'SPB-MANUAL').toUpperCase()}"</strong></span>`;
  drop.appendChild(man);
}

function handleSkhqComboboxKeydown(e) {
  const drop = document.getElementById('skhqComboboxDropdown');
  const isVisible = drop && !drop.classList.contains('hidden');

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (!isVisible) {
      openSkhqComboboxDropdown();
      return;
    }
    if (filteredSkhqList.length > 0) {
      skhqComboboxIndex = (skhqComboboxIndex + 1) % filteredSkhqList.length;
      highlightComboboxOption('skhq-combo-opt', skhqComboboxIndex, filteredSkhqList.length, 'combobox-item-active-orange');
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (!isVisible) return;
    if (filteredSkhqList.length > 0) {
      skhqComboboxIndex = (skhqComboboxIndex - 1 + filteredSkhqList.length) % filteredSkhqList.length;
      highlightComboboxOption('skhq-combo-opt', skhqComboboxIndex, filteredSkhqList.length, 'combobox-item-active-orange');
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (isVisible && skhqComboboxIndex >= 0 && skhqComboboxIndex < filteredSkhqList.length) {
      selectSkhqFromCombobox(filteredSkhqList[skhqComboboxIndex]);
    } else if (isVisible && filteredSkhqList.length > 0) {
      selectSkhqFromCombobox(filteredSkhqList[0]);
    } else {
      const val = document.getElementById('skhqComboboxInput').value.trim();
      selectManualSkhqEntry(val || 'SPB-MANUAL');
    }
  } else if (e.key === 'Escape') {
    closeSkhqComboboxDropdown();
  }
}

function selectSkhqFromCombobox(item) {
  selectedSkhqValue = item.sjSkhq;
  const inp = document.getElementById('skhqComboboxInput');
  if (inp) inp.value = `${item.sjSkhq} - ${item.partDescription}`;

  const pInp = document.getElementById('inputCorePart');
  const dInp = document.getElementById('inputCoreDesc');
  const uInp = document.getElementById('inputCoreUnit');
  const dtInp = document.getElementById('inputCoreDate');
  const qInp = document.getElementById('inputCoreQty');
  const qHint = document.getElementById('coreQtyMaxHint');

  if (pInp) pInp.value = item.partNumber;
  if (dInp) dInp.value = item.partDescription;
  if (uInp) {
    if (item.unitAssigned && !item.unitAssigned.toUpperCase().startsWith('WAREHOUSE')) {
      uInp.value = item.unitAssigned;
    } else {
      uInp.value = '';
    }
    updateClearUnitButtonVisibility();
  }

  currentMaxCoreQuota = item.remainingQuota !== undefined ? item.remainingQuota : (item.qtyIncoming || 1);

  if (qInp) {
    qInp.max = currentMaxCoreQuota;
    if (parseInt(qInp.value) > currentMaxCoreQuota || parseInt(qInp.value) < 1) {
      qInp.value = 1;
    }
  }

  if (qHint) {
    qHint.textContent = `(Max Allowed: ${currentMaxCoreQuota} PC from SPB)`;
    qHint.className = "text-[11px] font-bold text-emerald-600";
  }

  updateClearSkhqButtonVisibility();
  closeSkhqComboboxDropdown();

  if (dtInp) setTimeout(() => dtInp.focus(), 60);
}

function selectManualSkhqEntry(val) {
  selectedSkhqValue = (val || 'SPB-MANUAL').toUpperCase();
  currentMaxCoreQuota = null;

  const inp = document.getElementById('skhqComboboxInput');
  if (inp) inp.value = `[MANUAL] ${selectedSkhqValue}`;

  const qInp = document.getElementById('inputCoreQty');
  const qHint = document.getElementById('coreQtyMaxHint');
  if (qInp) qInp.removeAttribute('max');
  if (qHint) {
    qHint.textContent = '(Custom / Manual Mode)';
    qHint.className = "text-[11px] font-bold text-slate-500";
  }

  updateClearSkhqButtonVisibility();
  closeSkhqComboboxDropdown();

  const dtInp = document.getElementById('inputCoreDate');
  if (dtInp) setTimeout(() => dtInp.focus(), 60);
}

function setupEnterToNextFieldNavigation() {
  const dtInp = document.getElementById('inputCoreDate');
  const uInp = document.getElementById('inputCoreUnit');
  const qInp = document.getElementById('inputCoreQty');

  if (dtInp) {
    dtInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (uInp) {
          uInp.focus();
          openUnitComboboxDropdown();
        }
      }
    });
  }

  if (qInp) {
    qInp.addEventListener('input', () => {
      const val = parseInt(qInp.value);
      if (currentMaxCoreQuota !== null && val > currentMaxCoreQuota) {
        qInp.value = currentMaxCoreQuota;
        showToast(`Quantity cannot exceed SKHQ supply limit (Max: ${currentMaxCoreQuota} PC)!`, 'warning');
      }
    });
  }
}

/**
 * ============================================================================
 * 4.1 REMOVED FROM UNIT ID COMBOBOX (MASTER EQUIPMENT & CUSTOM FALLBACK)
 * ============================================================================
 */
function initUnitCombobox() {
  const inp = document.getElementById('inputCoreUnit');
  if (inp) inp.value = '';
  updateClearUnitButtonVisibility();
  filterUnitCombobox('');
}

function clearUnitComboboxInput() {
  const inp = document.getElementById('inputCoreUnit');
  if (inp) {
    inp.value = '';
    inp.focus();
  }
  updateClearUnitButtonVisibility();
  filterUnitCombobox('');
  openUnitComboboxDropdown();
}

function updateClearUnitButtonVisibility() {
  const inp = document.getElementById('inputCoreUnit');
  const btn = document.getElementById('clearUnitComboboxBtn');
  if (!inp || !btn) return;
  if (inp.value && inp.value.trim().length > 0) {
    btn.classList.remove('hidden');
  } else {
    btn.classList.add('hidden');
  }
}

function toggleUnitComboboxDropdown() {
  const drop = document.getElementById('unitComboboxDropdown');
  if (!drop) return;
  if (drop.classList.contains('hidden')) openUnitComboboxDropdown();
  else closeUnitComboboxDropdown();
}

function openUnitComboboxDropdown() {
  const drop = document.getElementById('unitComboboxDropdown');
  const arrow = document.getElementById('unitComboboxArrow');
  if (!drop) return;
  filterUnitCombobox(document.getElementById('inputCoreUnit').value);
  drop.classList.remove('hidden');
  if (arrow) arrow.style.transform = 'rotate(180deg)';
}

function closeUnitComboboxDropdown() {
  const drop = document.getElementById('unitComboboxDropdown');
  const arrow = document.getElementById('unitComboboxArrow');
  if (!drop) return;
  drop.classList.add('hidden');
  if (arrow) arrow.style.transform = 'rotate(0deg)';
}

function handleUnitComboboxInput(val) {
  updateClearUnitButtonVisibility();
  openUnitComboboxDropdown();
  filterUnitCombobox(val);
}

function filterUnitCombobox(query) {
  const q = (query || '').toLowerCase().trim();
  const drop = document.getElementById('unitComboboxDropdown');
  if (!drop) return;

  drop.innerHTML = '';
  unitComboboxIndex = -1;

  filteredUnitList = masterEquipmentList.filter(eq => {
    if (!q) return true;
    return eq.unitId.toLowerCase().includes(q) ||
           (eq.model || '').toLowerCase().includes(q) ||
           (eq.jenis || '').toLowerCase().includes(q);
  });

  // JIKA STOREMAN MENGETIK TEKS TERTENTU, TAMPILKAN OPSI CUSTOM DI PALING ATAS
  if (q.length > 0) {
    const customRow = document.createElement('div');
    customRow.id = `unit-combo-opt-custom`;
    customRow.className = "px-3.5 py-2.5 bg-orange-50 hover:bg-orange-100 cursor-pointer flex items-center justify-between border-b-2 border-orange-200 transition-colors";
    customRow.onclick = () => selectUnitFromCombobox(q.toUpperCase());
    customRow.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="w-6 h-6 rounded-lg bg-orange-600 text-white flex items-center justify-center text-xs font-black shadow-sm">+</span>
        <div>
          <span class="text-xs text-orange-950 font-bold block leading-tight">Use Custom / New Unit:</span>
          <span class="font-mono font-black text-sm text-orange-700">"${q.toUpperCase()}"</span>
        </div>
      </div>
      <span class="text-[10px] uppercase font-bold text-orange-800 bg-orange-200/80 px-2 py-0.5 rounded">CUSTOM</span>
    `;
    drop.appendChild(customRow);
  }

  if (filteredUnitList.length === 0 && q.length === 0) {
    drop.innerHTML = `<div class="p-4 text-xs text-slate-500 italic text-center">No units in master database</div>`;
    return;
  }

  filteredUnitList.forEach((eq, idx) => {
    const div = document.createElement('div');
    div.id = `unit-combo-opt-${idx}`;
    div.className = "px-3.5 py-2.5 hover:bg-orange-100 cursor-pointer flex items-center justify-between text-left transition-colors border-b border-orange-100 last:border-none";
    div.onclick = () => selectUnitFromCombobox(eq.unitId);
    div.innerHTML = `
      <div>
        <div class="font-mono font-black text-slate-900 text-sm sm:text-base">${eq.unitId}</div>
        <div class="text-xs text-slate-600 font-semibold leading-snug">${eq.model || '-'}</div>
      </div>
      <div class="text-right pl-2 shrink-0">
        <span class="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 uppercase">${eq.jenis || 'UNIT'}</span>
      </div>
    `;
    drop.appendChild(div);
  });
}

function handleUnitComboboxKeydown(e) {
  const drop = document.getElementById('unitComboboxDropdown');
  const isVisible = drop && !drop.classList.contains('hidden');
  const q = (document.getElementById('inputCoreUnit').value || '').trim();
  const hasCustom = q.length > 0;
  const totalOptions = filteredUnitList.length + (hasCustom ? 1 : 0);

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (!isVisible) {
      openUnitComboboxDropdown();
      return;
    }
    if (totalOptions > 0) {
      unitComboboxIndex = (unitComboboxIndex + 1) % totalOptions;
      highlightUnitComboboxOption(unitComboboxIndex, hasCustom);
    }
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (!isVisible) return;
    if (totalOptions > 0) {
      unitComboboxIndex = (unitComboboxIndex - 1 + totalOptions) % totalOptions;
      highlightUnitComboboxOption(unitComboboxIndex, hasCustom);
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (isVisible && unitComboboxIndex >= 0) {
      if (hasCustom && unitComboboxIndex === 0) {
        selectUnitFromCombobox(q.toUpperCase());
      } else {
        const itemIdx = hasCustom ? unitComboboxIndex - 1 : unitComboboxIndex;
        if (itemIdx >= 0 && itemIdx < filteredUnitList.length) {
          selectUnitFromCombobox(filteredUnitList[itemIdx].unitId);
        }
      }
    } else if (isVisible && totalOptions > 0) {
      if (hasCustom && filteredUnitList.length === 0) {
        selectUnitFromCombobox(q.toUpperCase());
      } else if (filteredUnitList.length > 0) {
        selectUnitFromCombobox(filteredUnitList[0].unitId);
      } else {
        selectUnitFromCombobox(q.toUpperCase());
      }
    } else {
      selectUnitFromCombobox(q.toUpperCase() || '-');
    }
  } else if (e.key === 'Escape') {
    closeUnitComboboxDropdown();
  }
}

function highlightUnitComboboxOption(activeIdx, hasCustom) {
  const customEl = document.getElementById('unit-combo-opt-custom');
  if (customEl) {
    if (activeIdx === 0) {
      customEl.classList.add('combobox-item-active-orange');
      customEl.scrollIntoView({ block: 'nearest' });
    } else {
      customEl.classList.remove('combobox-item-active-orange');
    }
  }

  filteredUnitList.forEach((_, idx) => {
    const el = document.getElementById(`unit-combo-opt-${idx}`);
    if (!el) return;
    const effectiveIdx = hasCustom ? idx + 1 : idx;
    if (effectiveIdx === activeIdx) {
      el.classList.add('combobox-item-active-orange');
      el.scrollIntoView({ block: 'nearest' });
    } else {
      el.classList.remove('combobox-item-active-orange');
    }
  });
}

function selectUnitFromCombobox(unitIdVal) {
  const inp = document.getElementById('inputCoreUnit');
  if (inp) inp.value = unitIdVal;

  updateClearUnitButtonVisibility();
  closeUnitComboboxDropdown();

  // Enter-to-Next: Kursor otomatis melompat ke Qty atau Storage Bin
  const qInp = document.getElementById('inputCoreQty');
  if (qInp) {
    setTimeout(() => {
      qInp.focus();
      qInp.select();
    }, 60);
  }
}

async function saveNewOldCore(e) {
  e.preventDefault();

  const skhqInp = document.getElementById('skhqComboboxInput');
  const dtInp = document.getElementById('inputCoreDate');
  const unitInp = document.getElementById('inputCoreUnit');
  const pnInp = document.getElementById('inputCorePart');
  const descInp = document.getElementById('inputCoreDesc');
  const qtyInp = document.getElementById('inputCoreQty');
  const binInp = document.getElementById('inputCoreBin');
  const remarkInp = document.getElementById('inputCoreRemark');
  const photoEmptyEl = document.getElementById('photoEmptyState');
  const submitBtn = document.getElementById('submitOldCoreBtn');

  const sj = (selectedSkhqValue || (skhqInp ? skhqInp.value : '')).trim();
  const dt = dtInp ? dtInp.value.trim() : '';
  const unit = unitInp ? unitInp.value.trim().toUpperCase() : '';
  const pn = pnInp ? pnInp.value.trim() : '';
  const desc = descInp ? descInp.value.trim() : '';
  const qty = parseInt(qtyInp ? qtyInp.value : '0', 10);
  const bin = binInp ? binInp.value.trim().toUpperCase() : '';
  const remark = remarkInp ? remarkInp.value.trim() : '';

  // Validasi kelengkapan seluruh field wajib sebelum simpan
  if (!sj) {
    showToast('Origin SKHQ SPB wajib dipilih atau diisi!', 'warning');
    if (skhqInp) skhqInp.focus();
    return;
  }
  if (!dt) {
    showToast('Receipt Date wajib diisi!', 'warning');
    if (dtInp) dtInp.focus();
    return;
  }
  if (!unit) {
    showToast('Removed from Unit ID wajib diisi!', 'warning');
    if (unitInp) unitInp.focus();
    return;
  }
  if (!pn || !desc) {
    showToast('Part Number & Component Description belum terisi! Pilih Origin SKHQ SPB terlebih dahulu.', 'warning');
    if (skhqInp) skhqInp.focus();
    return;
  }
  if (!qty || isNaN(qty) || qty < 1) {
    showToast('Quantity (Qty) minimal 1!', 'warning');
    if (qtyInp) qtyInp.focus();
    return;
  }
  if (currentMaxCoreQuota !== null && qty > currentMaxCoreQuota) {
    showToast(`Rejected: Quantity (${qty} PC) exceeds SKHQ supply limit (Max: ${currentMaxCoreQuota} PC)!`, 'warning');
    if (qtyInp) {
      qtyInp.value = currentMaxCoreQuota;
      qtyInp.focus();
    }
    return;
  }
  if (!bin) {
    showToast('Pallet / Storage Bin Location wajib diisi!', 'warning');
    if (binInp) binInp.focus();
    return;
  }
  if (!currentPhotoBase64) {
    showToast('Foto fisik Old Core wajib dilampirkan (Live Camera / From Gallery)!', 'warning');
    if (photoEmptyEl) {
      photoEmptyEl.classList.add('ring-2', 'ring-rose-500', 'rounded-xl');
      setTimeout(() => photoEmptyEl.classList.remove('ring-2', 'ring-rose-500', 'rounded-xl'), 2500);
    }
    return;
  }
  if (!remark) {
    showToast('Damage Condition / Remarks wajib diisi!', 'warning');
    if (remarkInp) remarkInp.focus();
    return;
  }

  const coreId = `${currentSite}-CORE-` + Date.now().toString().slice(-4);
  const cleanSj = sj.startsWith('[MANUAL]') ? sj.replace('[MANUAL] ', '') : sj;

  const record = {
    id: coreId,
    date: dt,
    partNumber: pn,
    cleanPn: pn,
    partDescription: desc,
    desc: desc,
    unitId: unit,
    sjSkhq: cleanSj,
    qty: qty,
    binLoc: bin,
    condition: remark,
    hasPhoto: true,
    photoBase64: currentPhotoBase64,
    status: 'PENDING',
    sjSiteNumber: '',
    dateSent: ''
  };

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner animate-spin mr-1"></i> SAVING...';
  }
  showToast('Saving Old Core to Central Database...', 'info');

  try {
    let savedOffline = false;
    if (!navigator.onLine) {
      await saveOldCoreDraftOffline(currentSite, record);
      savedOffline = true;
    } else {
      try {
        const res = await fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'SAVE_OLD_CORE',
            sessionToken: getSessionToken(),
            site: currentSite,
            record: record
          })
        });
        const resJson = await res.json();
        if (resJson.status === 'SUCCESS') {
          if (resJson.data && resJson.data.photoUrl) {
            record.photoUrl = resJson.data.photoUrl;
          }
          if (typeof clearSiteSessionCache === 'function') {
            clearSiteSessionCache(currentSite);
          }
        } else {
          handleAuthErrorIfNeeded(resJson.message);
          throw new Error(resJson.message || 'Server error');
        }
      } catch (err) {
        console.warn('Offline fallback triggered:', err);
        await saveOldCoreDraftOffline(currentSite, record);
        savedOffline = true;
      }
    }

    if (savedOffline) {
      record.photoUrl = record.photoBase64 || '';
      record.condition = `[OFFLINE DRAFT] ${record.condition}`;
      await renderOfflineOldCoreBanner();
      showToast('Sinyal terputus: Old Core disimpan ke Draft Offline & akan otomatis terkirim saat online.', 'warning');
    } else {
      showToast(`Old Core ${pn} successfully registered at Site ${currentSite}!`, 'success');
    }

    oldCoreRegisterData.unshift(record);
    calculateSkhqPendingList();
    closeInputOldCoreModal();
    document.getElementById('formOldCore').reset();
    removeCapturedPhoto();
    document.getElementById('inputCoreDate').value = typeof getLocalYmdDate === 'function' ? getLocalYmdDate() : new Date().toISOString().split('T')[0];

    currentMaxCoreQuota = null;
    const qHint = document.getElementById('coreQtyMaxHint');
    if (qHint) qHint.textContent = '';

    renderOldCoreTable();
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<i class="fa-solid fa-floppy-disk mr-1"></i> SAVE RECEIPT';
    }
  }
}

/**
 * ============================================================================
 * 5. DISPATCH OLD CORE TO SKHQ & PRINT SPB (ZERO-LATENCY CORPORATE A4)
 * ============================================================================
 */
function openSendToSkhqModal(targetCoreId = null) {
  const pendingItems = oldCoreRegisterData.filter(x => String(x.status || 'PENDING').trim().toUpperCase() === 'PENDING');
  if (pendingItems.length === 0) {
    showToast('No pending old cores ready for dispatch!', 'warning');
    return;
  }

  selectedDispatchCoreIds.clear();

  if (targetCoreId) {
    const targetItem = oldCoreRegisterData.find(x => x.id === targetCoreId);
    if (targetItem) {
      selectedDispatchCoreIds.add(targetItem.id);
    } else {
      selectedDispatchCoreIds.add(targetCoreId);
    }
  } else {
    pendingItems.forEach(item => selectedDispatchCoreIds.add(item.id));
  }

  renderDispatchItemsList(pendingItems);

  const sjInp = document.getElementById('inputSiteSjNumber');
  if (sjInp) sjInp.value = `SPB-${currentSite}-01`;

  const dtInp = document.getElementById('inputSkhqDate');
  if (dtInp) dtInp.value = new Date().toISOString().split('T')[0];

  const modal = document.getElementById('sendToSkhqModal');
  if (modal) {
    modal.classList.remove('hidden');
    setTimeout(() => {
      if (sjInp) sjInp.focus();
    }, 120);
  }
}

function renderDispatchItemsList(pendingItems) {
  const cont = document.getElementById('dispatchItemsSelectionList');
  const badge = document.getElementById('dispatchSelectedCountBadge');
  const chkAll = document.getElementById('selectAllDispatchCheckbox');

  if (!cont) return;
  cont.innerHTML = '';

  if (chkAll) chkAll.checked = selectedDispatchCoreIds.size === pendingItems.length && pendingItems.length > 0;
  if (badge) badge.textContent = `${selectedDispatchCoreIds.size} of ${pendingItems.length} Selected`;

  pendingItems.forEach(item => {
    const isChecked = selectedDispatchCoreIds.has(item.id);
    const div = document.createElement('label');
    div.className = `p-3 rounded-2xl border-2 flex items-center justify-between gap-3 cursor-pointer transition-all ${
      isChecked ? 'bg-white border-blue-400 shadow-sm' : 'bg-slate-100 border-slate-200 opacity-60'
    }`;
    div.innerHTML = `
      <div class="flex items-center gap-3">
        <input type="checkbox" value="${item.id}" ${isChecked ? 'checked' : ''} onchange="toggleDispatchItem('${item.id}', this.checked)" class="w-5 h-5 text-blue-600 rounded">
        <div>
          <div class="font-bold text-xs sm:text-sm text-slate-900">${item.partDescription} (Unit ${item.unitId})</div>
          <div class="text-[11px] font-mono text-slate-500">${item.cleanPn || item.partNumber} • Ex ${item.sjSkhq}</div>
        </div>
      </div>
      <span class="text-xs sm:text-sm font-mono font-black text-blue-900">${item.qty} PC</span>
    `;
    cont.appendChild(div);
  });
}

function toggleDispatchItem(id, isChecked) {
  if (isChecked) selectedDispatchCoreIds.add(id);
  else selectedDispatchCoreIds.delete(id);
  renderDispatchItemsList(oldCoreRegisterData.filter(x => x.status === 'PENDING'));
}

function toggleSelectAllDispatch(isChecked) {
  const pendingItems = oldCoreRegisterData.filter(x => x.status === 'PENDING');
  if (isChecked) pendingItems.forEach(i => selectedDispatchCoreIds.add(i.id));
  else selectedDispatchCoreIds.clear();
  renderDispatchItemsList(pendingItems);
}

function closeSendToSkhqModal() {
  const modal = document.getElementById('sendToSkhqModal');
  if (modal) modal.classList.add('hidden');
}

async function confirmDispatchToSkhq() {
  const sjNumber = document.getElementById('inputSiteSjNumber').value.trim().toUpperCase();
  const sendDate = document.getElementById('inputSkhqDate').value || (typeof getLocalYmdDate === 'function' ? getLocalYmdDate() : new Date().toISOString().split('T')[0]);

  if (!sjNumber) {
    showToast('Site SPB Document Number is required!', 'warning');
    return;
  }
  if (selectedDispatchCoreIds.size === 0) {
    showToast('Select at least 1 item to dispatch!', 'warning');
    return;
  }

  const ids = Array.from(selectedDispatchCoreIds);
  showToast('Menyimpan Dispatch SPB ke database...', 'info');

  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'DISPATCH_OLD_CORE',
        sessionToken: getSessionToken(),
        site: currentSite,
        coreIds: ids,
        sjSiteNumber: sjNumber,
        dateSent: sendDate
      })
    });
    const resJson = await res.json();
    if (!res.ok || resJson.status !== 'SUCCESS') {
      if (typeof handleAuthErrorIfNeeded === 'function') {
        handleAuthErrorIfNeeded(resJson.message);
      }
      throw new Error(resJson.message || 'Gagal menyimpan Dispatch Old Core ke server.');
    }
  } catch (e) {
    showToast(`Dispatch gagal disimpan: ${e.message || e}`, 'warning');
    return;
  }

  if (typeof clearSiteSessionCache === 'function') {
    clearSiteSessionCache(currentSite);
  }

  oldCoreRegisterData.forEach(item => {
    if (selectedDispatchCoreIds.has(item.id)) {
      item.status = 'SENT';
      item.sjSiteNumber = sjNumber;
      item.dateSent = sendDate;
    }
  });

  selectedDispatchCoreIds.clear();
  closeSendToSkhqModal();
  renderOldCoreTable();
  showToast(`Site SPB ${sjNumber} issued successfully!`, 'success');

  setTimeout(() => {
    openPrintManifestModalForSj(sjNumber);
  }, 300);
}

function openPrintManifestModalForSj(sjNumber) {
  currentViewingManifestSj = sjNumber;
  const items = oldCoreRegisterData.filter(x => x.sjSiteNumber === sjNumber);
  if (items.length === 0) return;

  const docNo = document.getElementById('manifestDocNumber');
  const docDate = document.getElementById('manifestDocDate');
  const totalSummaryElem = document.getElementById('manifestTotalSummary');
  const totalQtyElem = document.getElementById('manifestTotalQty');
  const tbody = document.getElementById('manifestTableBody');

  if (docNo) docNo.textContent = sjNumber;
  if (docDate) docDate.textContent = formatDateIndo(items[0].dateSent || new Date().toISOString().split('T')[0]);

  let totalQty = 0;

  if (tbody) {
    tbody.innerHTML = '';
    items.forEach((item, idx) => {
      const itemQty = parseFloat(item.qty) || 1;
      totalQty += itemQty;

      const tr = document.createElement('tr');
      tr.className = 'border-b border-slate-800 text-slate-900';
      tr.innerHTML = `
        <td class="py-1 px-1 border border-slate-800 text-center font-bold">${idx + 1}</td>
        <td class="py-1 px-1 border border-slate-800 text-center">
          ${item.photoUrl ? `<img src="${item.photoUrl}" class="w-[122px] h-[86px] object-cover rounded mx-auto border border-slate-300 print-core-photo">` : `<span class="text-[9.5px] text-slate-400 font-bold">[No Photo]</span>`}
        </td>
        <td class="py-1 px-2 border border-slate-800 break-words">
          <div class="font-mono font-bold text-slate-950 text-[10.5px] leading-tight">${item.cleanPn || item.partNumber}</div>
          <div class="font-semibold text-slate-700 text-[9.5px] leading-tight mt-0.5">${item.partDescription}</div>
          <div class="text-[8.5px] text-slate-500 font-mono mt-0.5 whitespace-nowrap">ID Tag: ${item.id}</div>
        </td>
        <td class="py-1 px-1 border border-slate-800 text-center font-mono font-black text-[10.5px]">${item.unitId}</td>
        <td class="py-1 px-1 border border-slate-800 text-center font-mono font-bold text-[9px] tracking-tight text-orange-950 bg-orange-50/50 whitespace-nowrap">${item.sjSkhq}</td>
        <td class="py-1 px-1 border border-slate-800 text-center font-black text-[10.5px]">${itemQty}</td>
        <td class="py-1 px-1.5 border border-slate-800 text-slate-700 text-[9.5px] leading-tight break-words">${item.condition}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  if (totalSummaryElem) {
    totalSummaryElem.textContent = `${items.length} Line Item${items.length > 1 ? 's' : ''} (Total: ${totalQty} PC)`;
  }
  if (totalQtyElem) {
    totalQtyElem.textContent = totalQty;
  }

  const modal = document.getElementById('printManifestModal');
  if (modal) modal.classList.remove('hidden');
}

function closePrintManifestModal() {
  const modal = document.getElementById('printManifestModal');
  if (modal) modal.classList.add('hidden');
}

function printManifestDocument() {
  const element = document.getElementById('printableManifestDocument');
  if (!element) return;
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    window.print();
    return;
  }

  // Mesin cetak mandiri 0-detik (Zero-Latency) dengan CSS lengkap tanpa ketergantungan CDN
  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>SPB_${currentViewingManifestSj || 'OLDCORE'}</title>
      <style>
        @page { size: A4 portrait; margin: 9mm 9mm 8mm 9mm; }
        * { box-sizing: border-box; }
        body {
          margin: 0;
          padding: 0;
          background: #ffffff;
          color: #0f172a;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
        .hidden { display: none !important; }
        .flex { display: flex; }
        .flex-col { flex-direction: column; }
        .justify-between { justify-content: space-between; }
        .items-start { align-items: flex-start; }
        .items-center { align-items: center; }
        .justify-center { justify-content: center; }
        .shrink-0 { flex-shrink: 0; }
        .min-w-0 { min-width: 0; }
        .whitespace-nowrap { white-space: nowrap; }
        .gap-2\\.5 { gap: 10px; }
        .gap-3 { gap: 12px; }
        .gap-4 { gap: 16px; }
        .grid { display: grid; }
        .grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        
        /* Borders & Spacing */
        .border-b-4 { border-bottom-width: 4px; }
        .border-double { border-bottom-style: double; }
        .border-2 { border: 2px solid #0f172a; }
        .border { border: 1px solid #1e293b; }
        .border-b { border-bottom: 1px solid #1e293b; }
        .border-t { border-top: 1px solid #cbd5e1; }
        .border-t-2 { border-top: 2px solid #1e293b; }
        .border-b-2 { border-bottom: 2px solid #1e293b; }
        .border-slate-900 { border-color: #0f172a; }
        .border-slate-800 { border-color: #1e293b; }
        .border-slate-400 { border-color: #94a3b8; }
        .border-slate-300 { border-color: #cbd5e1; }
        .rounded-lg { border-radius: 8px; }
        .rounded-xl { border-radius: 12px; }
        .rounded { border-radius: 4px; }
        .p-2\\.5 { padding: 7px; }
        .p-3 { padding: 9px; }
        .px-2\\.5 { padding-left: 8px; padding-right: 8px; }
        .px-2 { padding-left: 6px; padding-right: 6px; }
        .px-1\\.5 { padding-left: 5px; padding-right: 5px; }
        .px-1 { padding-left: 3px; padding-right: 3px; }
        .py-2 { padding-top: 5px; padding-bottom: 5px; }
        .py-1\\.5 { padding-top: 4px; padding-bottom: 4px; }
        .py-1 { padding-top: 3px; padding-bottom: 3px; }
        .pb-2\\.5 { padding-bottom: 6px; }
        .pt-0\\.5 { padding-top: 2px; }
        .pt-2 { padding-top: 5px; }
        .pl-1 { padding-left: 4px; }
        .mb-3 { margin-bottom: 7px; }
        .mb-3\\.5 { margin-bottom: 8px; }
        .mt-0\\.5 { margin-top: 1.5px; }
        .mt-1 { margin-top: 3px; }
        .mt-3 { margin-top: 7px; }
        .mt-9 { margin-top: 24px; }
        .mx-auto { margin-left: auto; margin-right: auto; }
        .w-11\\/12 { width: 91.666667%; }
        .w-full { width: 100%; }
        
        /* Backgrounds */
        .bg-white { background-color: #ffffff; }
        .bg-slate-50 { background-color: #f8fafc; }
        .bg-slate-100 { background-color: #f1f5f9; }
        .bg-slate-200 { background-color: #e2e8f0; }
        .bg-rose-600 { background-color: #e11d48; }
        .bg-orange-50\\/50 { background-color: #fff7ed; }
        
        /* Typography */
        .font-mono { font-family: 'JetBrains Mono', 'Courier New', monospace; }
        .font-black { font-weight: 900; }
        .font-extrabold { font-weight: 800; }
        .font-bold { font-weight: 700; }
        .font-semibold { font-weight: 600; }
        .font-medium { font-weight: 500; }
        .italic { font-style: italic; }
        .uppercase { text-transform: uppercase; }
        .text-left { text-align: left; }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .leading-tight { line-height: 1.2; }
        .leading-snug { line-height: 1.35; }
        .tracking-tight { letter-spacing: -0.025em; }
        .tracking-wide { letter-spacing: 0.025em; }
        .tracking-wider { letter-spacing: 0.05em; }
        .break-words { overflow-wrap: break-word; word-wrap: break-word; }
        
        .text-xl { font-size: 19px; }
        .text-base, .sm\\:text-lg { font-size: 17px; }
        .text-sm, .sm\\:text-sm { font-size: 13px; }
        .text-xs { font-size: 11.5px; }
        .text-\\[11px\\] { font-size: 11px; }
        .text-\\[10\\.5px\\] { font-size: 10.5px; }
        .text-\\[10px\\] { font-size: 10px; }
        .text-\\[9\\.5px\\] { font-size: 9.5px; }
        .text-\\[9px\\] { font-size: 9px; }
        .text-\\[8\\.5px\\] { font-size: 8.5px; }
        
        .text-white { color: #ffffff; }
        .text-slate-950 { color: #020617; }
        .text-slate-900 { color: #0f172a; }
        .text-slate-800 { color: #1e293b; }
        .text-slate-700 { color: #334155; }
        .text-slate-600 { color: #475569; }
        .text-slate-500 { color: #64748b; }
        .text-slate-400 { color: #94a3b8; }
        .text-orange-700 { color: #c2410c; }
        .text-orange-950 { color: #431407; }
        
        /* Logo & Photo Evidence */
        .h-11 { height: 38px; }
        .w-auto { width: auto; }
        .w-11 { width: 38px; }
        .object-contain { object-fit: contain; }
        .print-core-photo, .w-\\[122px\\].h-\\[86px\\] { width: 122px; height: 86px; object-fit: cover; border-radius: 5px; border: 1px solid #cbd5e1; display: block; margin: 0 auto; }
        
        /* Table Layout & Page Break Protection */
        table { width: 100%; table-layout: fixed; border-collapse: collapse; }
        thead { display: table-header-group; }
        tfoot { display: table-row-group; }
        tr { break-inside: avoid; page-break-inside: avoid; }
        .grid-cols-3 { break-inside: avoid; page-break-inside: avoid; }
        .w-\\[3\\.5\\%\\] { width: 3.5%; }
        .w-\\[21\\%\\] { width: 21%; }
        .w-\\[27\\.5\\%\\] { width: 27.5%; }
        .w-\\[6\\.5\\%\\] { width: 6.5%; }
        .w-\\[20\\.5\\%\\] { width: 20.5%; }
        .w-\\[4\\.5\\%\\] { width: 4.5%; }
        .w-\\[16\\.5\\%\\] { width: 16.5%; }
        .space-y-0\\.5 > * + * { margin-top: 1.5px; }
      </style>
    </head>
    <body>
      ${element.innerHTML}
      <script>
        window.onload = function() {
          setTimeout(function() {
            window.focus();
            window.print();
            window.close();
          }, 250);
        };
      <\/script>
    </body>
    </html>
  `);
  printWindow.document.close();
}

/**
 * ============================================================================
 * 6. WEBRTC LIVE CAMERA & TAP-TO-ZOOM PREVIEW
 * ============================================================================
 */
function triggerGalleryPicker() {
  const inp = document.getElementById('inputCorePhotoGallery');
  if (inp) inp.click();
}

function triggerNativeCameraInput() {
  closeLiveCameraModal();
  const inp = document.getElementById('inputCorePhotoNativeCamera');
  if (inp) inp.click();
}

function handleFilePhotoSelected(input) {
  if (input.files && input.files[0]) {
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = function(e) {
      applyCapturedPhoto(e.target.result, file.name);
    };
    reader.readAsDataURL(file);
  }
}

async function openLiveCameraModal() {
  const modal = document.getElementById('liveCameraModal');
  const video = document.getElementById('cameraVideo');
  if (!modal || !video) return;
  modal.classList.remove('hidden');

  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('WebRTC not supported');
    }
    stopCameraStream();
    cameraMediaStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: currentCameraFacingMode }, width: { ideal: 1280 } },
      audio: false
    });
    video.srcObject = cameraMediaStream;
    await video.play();
  } catch (e) {
    closeLiveCameraModal();
    triggerNativeCameraInput();
  }
}

function closeLiveCameraModal() {
  const modal = document.getElementById('liveCameraModal');
  if (modal) modal.classList.add('hidden');
  stopCameraStream();
}

function stopCameraStream() {
  if (cameraMediaStream) {
    cameraMediaStream.getTracks().forEach(t => t.stop());
    cameraMediaStream = null;
  }
  const video = document.getElementById('cameraVideo');
  if (video) video.srcObject = null;
}

function toggleCameraFacing() {
  currentCameraFacingMode = currentCameraFacingMode === 'environment' ? 'user' : 'environment';
  openLiveCameraModal();
}

function captureLiveSnapshot() {
  const video = document.getElementById('cameraVideo');
  const canvas = document.getElementById('cameraCanvas');
  if (!video || !canvas) return;

  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 480;
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);

  applyCapturedPhoto(dataUrl, 'Camera Snapshot');
  closeLiveCameraModal();
  showToast('Photo captured successfully!', 'success');
}

function applyCapturedPhoto(base64, metaText) {
  currentPhotoBase64 = base64;
  const emp = document.getElementById('photoEmptyState');
  const cap = document.getElementById('photoCapturedState');
  const img = document.getElementById('photoThumbImg');
  const meta = document.getElementById('photoMetaText');

  if (emp) emp.classList.add('hidden');
  if (cap) cap.classList.remove('hidden');
  if (img) img.src = base64;
  if (meta) meta.innerHTML = `Ready • <span class="text-emerald-700 font-bold underline">Tap to Zoom</span>`;
}

function removeCapturedPhoto() {
  currentPhotoBase64 = null;
  const emp = document.getElementById('photoEmptyState');
  const cap = document.getElementById('photoCapturedState');
  const img = document.getElementById('photoThumbImg');

  if (emp) emp.classList.remove('hidden');
  if (cap) cap.classList.add('hidden');
  if (img) img.src = '';
}

function previewCurrentCapturedPhoto() {
  if (!currentPhotoBase64) return;
  const unit = document.getElementById('inputCoreUnit').value.trim() || 'NEW';
  const pn = document.getElementById('inputCorePart').value.trim() || 'COMPONENT';
  const desc = document.getElementById('inputCoreDesc').value.trim() || 'Old Core Photo Verification';

  const previewWindow = window.open('', '_blank');
  if (previewWindow) {
    previewWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head><title>Verify Photo - ${pn}</title><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
      <body style="margin:0; background:#020617; display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:100vh; font-family:sans-serif; padding:16px; box-sizing:border-box;">
        <div style="background:#0f172a; padding:20px; border-radius:24px; border:3px solid #10b981; max-width:600px; width:100%; text-align:center; box-shadow:0 20px 40px rgba(0,0,0,0.5);">
          <div style="color:#10b981; font-weight:bold; font-size:13px; text-transform:uppercase; margin-bottom:12px; letter-spacing:1px;">
            ✓ Pre-Upload Quality Check
          </div>
          <img src="${currentPhotoBase64}" alt="${desc}" style="max-height:65vh; max-width:100%; object-fit:contain; border-radius:16px; border:1px solid #334155;">
          <div style="margin-top:16px; text-align:left;">
            <span style="background:#f97316; color:white; font-size:12px; font-weight:bold; padding:4px 10px; border-radius:6px;">UNIT: ${unit}</span>
            <span style="background:#334155; color:#f8fafc; font-size:12px; font-family:monospace; padding:4px 10px; border-radius:6px; margin-left:6px;">${pn}</span>
            <h3 style="color:#ffffff; margin:10px 0 4px 0; font-size:16px;">${desc}</h3>
            <p style="color:#94a3b8; margin:0; font-size:13px;">Pastikan nomor part dan kondisi fisik terlihat tajam sebelum disimpan.</p>
          </div>
        </div>
      </body>
      </html>
    `);
  }
}

function previewItemPhoto(coreId) {
  const item = oldCoreRegisterData.find(x => x.id === coreId);
  if (!item) return;

  const photo = item.photoUrl || item.photoBase64;
  if (photo) {
    const previewWindow = window.open('', '_blank');
    if (previewWindow) {
      previewWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head><title>Component Photo - ${item.cleanPn || item.partNumber}</title><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
        <body style="margin:0; background:#0f172a; display:flex; flex-direction:column; align-items:center; justify-content:center; min-height:100vh; font-family:sans-serif; padding:16px; box-sizing:border-box;">
          <div style="background:#1e293b; padding:20px; border-radius:24px; border:3px solid #f97316; max-width:550px; width:100%; text-align:center;">
            <img src="${photo}" alt="${item.partDescription}" style="max-height:65vh; max-width:100%; object-fit:contain; border-radius:16px;">
            <div style="margin-top:16px; text-align:left;">
              <span style="background:#f97316; color:white; font-size:12px; font-weight:bold; padding:4px 10px; border-radius:6px;">UNIT: ${item.unitId}</span>
              <span style="background:#334155; color:#f8fafc; font-size:12px; font-family:monospace; padding:4px 10px; border-radius:6px; margin-left:6px;">${item.cleanPn || item.partNumber}</span>
              <h3 style="color:#ffffff; margin:10px 0 4px 0; font-size:18px;">${item.partDescription}</h3>
              <p style="color:#94a3b8; margin:0; font-size:14px;">Condition: ${item.condition}</p>
            </div>
          </div>
        </body>
        </html>
      `);
    }
  } else {
    showToast('No physical photo attached to this item.', 'warning');
  }
}




