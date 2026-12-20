/**
 * HUIT Hospital frontend controller
 * Manages theme state, API health checks, 24-feature prediction form,
 * Chart.js visualizations, XAI explanations, dataset explorer, and print output.
 */

document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const THEME_STORAGE_KEY = "huit-hospital-theme";
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // =========================================================
  // Utilities
  // =========================================================
  function cleanCopy(text) {
    if (text === null || text === undefined) return "";
    return String(text).replace(/\s*\u2014\s*/g, ": ");
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function chartAnimDuration() {
    return prefersReducedMotion ? 0 : 300;
  }

  function computeEgfrMdrd(scVal, ageVal, gender) {
    const sc = parseFloat(scVal);
    const age = parseFloat(ageVal);
    if (!Number.isFinite(sc) || sc <= 0 || !Number.isFinite(age) || age <= 0) return null;
    const coeff = String(gender).toLowerCase() === "female" ? 0.742 : 1.0;
    return 175 * Math.pow(sc, -1.154) * Math.pow(age, -0.203) * coeff;
  }

  // =========================================================
  // 5 Synthetic Preset Cases (clearly labeled as mock demos)
  // =========================================================
  const PRESET_CASES = [
    {
      id: "DEMO-01",
      title: "CKD giai đoạn nặng",
      summary: "Tăng huyết áp, đái tháo đường, đạm niệu 3+",
      severity: "risk",
      gender: "male",
      labData: {
        age: 62, bp: 85, sc: 3.2, bu: 58.0, bgr: 155.0, hemo: 9.5, pcv: 30, sod: 135.0, pot: 4.8, wc: 9200, rc: 3.4,
        sg: "1.010", al: "3.0", su: "1.0", rbc: "abnormal", pc: "abnormal", pcc: "notpresent", ba: "notpresent",
        htn: "yes", dm: "yes", cad: "no", appet: "poor", pe: "yes", ane: "yes"
      }
    },
    {
      id: "DEMO-02",
      title: "Đái tháo đường, đạm niệu",
      summary: "Đường huyết cao, suy giảm lọc vừa",
      severity: "caution",
      gender: "female",
      labData: {
        age: 48, bp: 80, sc: 1.8, bu: 38.0, bgr: 190.0, hemo: 11.2, pcv: 35, sod: 138.0, pot: 4.2, wc: 7800, rc: 4.1,
        sg: "1.015", al: "2.0", su: "2.0", rbc: "normal", pc: "normal", pcc: "notpresent", ba: "notpresent",
        htn: "yes", dm: "yes", cad: "no", appet: "good", pe: "no", ane: "no"
      }
    },
    {
      id: "DEMO-03",
      title: "Hồ sơ bình thường",
      summary: "Các chỉ số trong khoảng tham chiếu",
      severity: "normal",
      gender: "male",
      labData: {
        age: 34, bp: 70, sc: 0.9, bu: 24.0, bgr: 95.0, hemo: 15.2, pcv: 46, sod: 142.0, pot: 4.1, wc: 6500, rc: 5.1,
        sg: "1.020", al: "0.0", su: "0.0", rbc: "normal", pc: "normal", pcc: "notpresent", ba: "notpresent",
        htn: "no", dm: "no", cad: "no", appet: "good", pe: "no", ane: "no"
      }
    },
    {
      id: "DEMO-04",
      title: "Suy thận giai đoạn cuối",
      summary: "Creatinine 6.8 mg/dL, kali cao, thiếu máu nặng",
      severity: "risk",
      gender: "female",
      labData: {
        age: 73, bp: 90, sc: 6.8, bu: 112.0, bgr: 145.0, hemo: 7.6, pcv: 24, sod: 130.0, pot: 5.6, wc: 11500, rc: 2.8,
        sg: "1.005", al: "4.0", su: "1.0", rbc: "abnormal", pc: "abnormal", pcc: "present", ba: "notpresent",
        htn: "yes", dm: "yes", cad: "yes", appet: "poor", pe: "yes", ane: "yes"
      }
    },
    {
      id: "DEMO-05",
      title: "Tăng huyết áp mức nhẹ",
      summary: "Biên giới giữa bình thường và nguy cơ",
      severity: "caution",
      gender: "male",
      labData: {
        age: 56, bp: 85, sc: 1.4, bu: 36.0, bgr: 118.0, hemo: 13.0, pcv: 39, sod: 139.0, pot: 4.4, wc: 7200, rc: 4.4,
        sg: "1.015", al: "1.0", su: "0.0", rbc: "normal", pc: "normal", pcc: "notpresent", ba: "notpresent",
        htn: "yes", dm: "no", cad: "no", appet: "poor", pe: "no", ane: "no"
      }
    }
  ];

  // Verified metrics from models/model_metadata.json & README benchmark table (test set: 80 samples)
  const MODELS_DATA = {
    labels: [
      "Random Forest",
      "SVM (RBF)",
      "Logistic Reg.",
      "Naïve Bayes",
      "Decision Tree",
      "k-NN (k=5)"
    ],
    recall: [96.00, 98.00, 96.00, 100.00, 94.00, 88.00],
    accuracy: [96.25, 98.75, 97.50, 100.00, 95.00, 92.50],
    f1: [96.97, 98.99, 97.96, 100.00, 95.92, 93.62],
    roc_auc: [99.80, 99.93, 99.87, 100.00, 96.87, 98.87]
  };

  // Verified top 10 feature importances extracted directly from models/kidney_disease_pipeline.joblib
  const FEATURE_IMPORTANCE_DATA = {
    labels: [
      "hemo (Huyết sắc tố)",
      "pcv (Dung tích hồng cầu)",
      "sc (Creatinine máu)",
      "htn_yes (Tăng huyết áp)",
      "rc (Hồng cầu máu)",
      "dm_yes (Đái tháo đường)",
      "sg_1.015 (Tỷ trọng 1.015)",
      "bgr (Đường huyết)",
      "sod (Natri máu)",
      "bu (Urê máu)"
    ],
    values: [22.45, 20.22, 9.51, 7.98, 7.75, 5.22, 3.63, 3.35, 3.35, 3.33]
  };

  // =========================================================
  // DOM References
  // =========================================================
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const themeToggleLabel = document.getElementById("themeToggleLabel");
  const themeToggleIcon = document.getElementById("themeToggleIcon");
  const patientRadarSwatch = document.getElementById("patientRadarSwatch");
  const mobileMenuBtn = document.getElementById("mobileMenuBtn");
  const primaryNav = document.getElementById("primaryNav");
  const apiStatus = document.getElementById("apiStatus");
  const apiStatusLabel = document.getElementById("apiStatusLabel");

  const form = document.getElementById("ckdForm");
  const btnSubmit = document.getElementById("btnSubmit");
  const btnReset = document.getElementById("btnReset");
  const btnFillSampleTop = document.getElementById("btnFillSampleTop");
  const btnFillHealthyTop = document.getElementById("btnFillHealthyTop");
  const btnFillSampleQuick = document.getElementById("btnFillSampleQuick");
  const btnFillHealthyQuick = document.getElementById("btnFillHealthyQuick");
  const btnRetryPredict = document.getElementById("btnRetryPredict");
  const formErrorBanner = document.getElementById("formErrorBanner");
  const formErrorTitle = document.getElementById("formErrorTitle");
  const formErrorDetail = document.getElementById("formErrorDetail");

  const presetCasesList = document.getElementById("presetCasesList");
  const patientMRN = document.getElementById("patientMRN");
  const patientName = document.getElementById("patientName");
  const patientGender = document.getElementById("patientGender");
  const patientNote = document.getElementById("patientNote");
  const patientCaseSource = document.getElementById("patientCaseSource");

  const kpiProbVal = document.getElementById("kpiProbVal");
  const kpiProbSub = document.getElementById("kpiProbSub");
  const kpiEgfrVal = document.getElementById("kpiEgfrVal");
  const kpiEgfrSub = document.getElementById("kpiEgfrSub");
  const kpiRankVal = document.getElementById("kpiRankVal");
  const kpiStatusPill = document.getElementById("kpiStatusPill");
  const kpiDeviatedVal = document.getElementById("kpiDeviatedVal");
  const kpiDeviatedSub = document.getElementById("kpiDeviatedSub");

  const emptyResultBox = document.getElementById("emptyResultBox");
  const loadingResultBox = document.getElementById("loadingResultBox");
  const activeResultBox = document.getElementById("activeResultBox");
  const mainResultBanner = document.getElementById("mainResultBanner");
  const verdictKicker = document.getElementById("verdictKicker");
  const bannerDiagnosisTitle = document.getElementById("bannerDiagnosisTitle");
  const recommendationBody = document.getElementById("recommendationBody");
  const gaugePctText = document.getElementById("gaugePctText");
  const gaugeStatusText = document.getElementById("gaugeStatusText");
  const xaiHeadlineText = document.getElementById("xaiHeadlineText");
  const xaiImpactBarsContainer = document.getElementById("xaiImpactBarsContainer");
  const xaiFactorsList = document.getElementById("xaiFactorsList");
  const mdrdStepsList = document.getElementById("mdrdStepsList");
  const rxPrescriptionCode = document.getElementById("rxPrescriptionCode");
  const rxMedsList = document.getElementById("rxMedsList");

  const benchmarkTableBody = document.getElementById("benchmarkTableBody");
  const statNormalBadge = document.getElementById("statNormalBadge");
  const statAbnormalBadge = document.getElementById("statAbnormalBadge");
  const benchFilterAll = document.getElementById("benchFilterAll");
  const benchFilterBtns = document.querySelectorAll("[data-benchfilter]");

  const datasetTableBody = document.getElementById("datasetTableBody");
  const dsTotalBadge = document.getElementById("dsTotalBadge");
  const dsCkdBadge = document.getElementById("dsCkdBadge");
  const dsNotckdBadge = document.getElementById("dsNotckdBadge");
  const dsFilterBtns = document.querySelectorAll("[data-dsfilter]");
  const datasetSearchInput = document.getElementById("datasetSearchInput");
  const datasetPageSizeSelect = document.getElementById("datasetPageSizeSelect");
  const btnDsPrevPage = document.getElementById("btnDsPrevPage");
  const btnDsNextPage = document.getElementById("btnDsNextPage");
  const datasetPageCurrentDisplay = document.getElementById("datasetPageCurrentDisplay");
  const datasetPaginationInfo = document.getElementById("datasetPaginationInfo");

  const imageLightboxModal = document.getElementById("imageLightboxModal");
  const lightboxModalTitle = document.getElementById("lightboxModalTitle");
  const lightboxModalImg = document.getElementById("lightboxModalImg");
  const btnCloseLightbox = document.getElementById("btnCloseLightbox");

  const topbarBtnPrint = document.getElementById("topbarBtnPrint");
  const btnOpenPrint = document.getElementById("btnOpenPrint");

  // State
  let currentBenchFilter = "all";
  let lastFeatureComparisons = [];
  let lastPredictionResult = null;
  let lastInputPayload = null;
  let activePresetId = null;

  let currentDsPage = 1;
  let currentDsPageSize = 15;
  let currentDsFilter = "all";
  let currentDsSearch = "";
  let totalDsPages = 1;
  let cachedDatasetRecords = [];

  let riskGaugeChart = null;
  let biomarkerRadarChart = null;
  let modelsComparisonChart = null;
  let featureImportanceChart = null;
  let lastLightboxTrigger = null;

  // =========================================================
  // Theme Toggle (Light / Dark, persisted + updates charts)
  // =========================================================
  function getInitialTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (_) {
      // Storage may be unavailable in restricted contexts
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme(theme) {
    const isDark = theme === "dark";
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute("aria-pressed", String(isDark));
      themeToggleBtn.setAttribute("aria-label", isDark ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối");
    }
    if (themeToggleLabel) {
      themeToggleLabel.textContent = isDark ? "Chế độ sáng" : "Chế độ tối";
    }
    if (themeToggleIcon) {
      themeToggleIcon.innerHTML = isDark
        ? '<circle cx="12" cy="12" r="4"></circle><line x1="12" y1="2" x2="12" y2="5"></line><line x1="12" y1="19" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="7.05" y2="7.05"></line><line x1="16.95" y1="16.95" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="5" y2="12"></line><line x1="19" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="7.05" y2="16.95"></line><line x1="16.95" y1="7.05" x2="19.07" y2="4.93"></line>'
        : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>';
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (_) {
      // Ignore storage write errors
    }
    refreshChartThemes();
  }

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(current === "dark" ? "light" : "dark");
    });
  }

  applyTheme(getInitialTheme());

  // =========================================================
  // Mobile Navigation Drawer
  // =========================================================
  function closeMobileMenu(returnFocus = false) {
    if (!primaryNav || !mobileMenuBtn) return;
    primaryNav.classList.remove("is-open");
    mobileMenuBtn.setAttribute("aria-expanded", "false");
    mobileMenuBtn.setAttribute("aria-label", "Mở menu điều hướng");
    if (returnFocus) mobileMenuBtn.focus();
  }

  if (mobileMenuBtn && primaryNav) {
    mobileMenuBtn.addEventListener("click", () => {
      const isOpen = primaryNav.classList.toggle("is-open");
      mobileMenuBtn.setAttribute("aria-expanded", String(isOpen));
      mobileMenuBtn.setAttribute("aria-label", isOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng");
    });

    primaryNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        primaryNav.querySelectorAll("a").forEach((a) => a.classList.remove("active"));
        link.classList.add("active");
        closeMobileMenu(false);
      });
    });

    document.addEventListener("click", (e) => {
      if (primaryNav.classList.contains("is-open") && !primaryNav.contains(e.target) && !mobileMenuBtn.contains(e.target)) {
        closeMobileMenu(false);
      }
    });
  }

  // Track active nav section on scroll
  const navLinks = primaryNav ? Array.from(primaryNav.querySelectorAll("a[href^='#']")) : [];
  if (navLinks.length > 0 && "IntersectionObserver" in window) {
    const sections = navLinks
      .map((l) => document.querySelector(l.getAttribute("href")))
      .filter(Boolean);
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = `#${entry.target.id}`;
            navLinks.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === id));
          }
        });
      },
      { rootMargin: "-30% 0px -60% 0px", threshold: 0 }
    );
    sections.forEach((sec) => observer.observe(sec));
    window.addEventListener("scroll", () => {
      if (window.scrollY < 160) {
        navLinks.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#diagnosis-section"));
      }
    }, { passive: true });
    navLinks.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#diagnosis-section"));
  }

  // =========================================================
  // Live API Health Check (no fake hardcoded online status)
  // =========================================================
  async function checkApiHealth() {
    if (!apiStatus || !apiStatusLabel) return;
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.status === "healthy" && data.model_loaded) {
        apiStatus.className = "api-status is-online";
        apiStatusLabel.textContent = "API trực tuyến";
      } else {
        apiStatus.className = "api-status is-offline";
        apiStatusLabel.textContent = "Mô hình chưa nạp";
      }
    } catch (_) {
      apiStatus.className = "api-status is-offline";
      apiStatusLabel.textContent = "Mất kết nối API";
    }
  }

  checkApiHealth();

  // =========================================================
  // Chart.js Initialization & Dynamic Theme Sync
  // =========================================================
  function initRiskGaugeChart() {
    const canvas = document.getElementById("riskGaugeCanvas");
    if (!canvas || !window.Chart) return;
    if (riskGaugeChart) riskGaugeChart.destroy();

    riskGaugeChart = new Chart(canvas, {
      type: "doughnut",
      data: {
        labels: ["Xác suất CKD", "Phần còn lại"],
        datasets: [{
          data: [0, 100],
          backgroundColor: [getCssVar("--normal"), getCssVar("--bg-recessed")],
          borderWidth: 0,
          cutout: "76%",
          circumference: 180,
          rotation: 270
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false }
        },
        animation: { duration: chartAnimDuration() }
      }
    });
  }

  function initBiomarkerRadarChart() {
    const canvas = document.getElementById("biomarkerRadarCanvas");
    if (!canvas || !window.Chart) return;
    if (biomarkerRadarChart) biomarkerRadarChart.destroy();

    const gridColor = getCssVar("--border-hairline");
    const labelColor = getCssVar("--text-body");
    const accent = getCssVar("--accent");
    const risk = getCssVar("--risk");

    biomarkerRadarChart = new Chart(canvas, {
      type: "radar",
      data: {
        labels: ["sc", "hemo", "al", "bp", "bgr", "bu"],
        datasets: [
          {
            label: "Ngưỡng an toàn",
            data: [30, 80, 10, 40, 35, 30],
            backgroundColor: "transparent",
            borderColor: accent,
            borderWidth: 2,
            borderDash: [4, 3],
            pointRadius: 2,
            pointBackgroundColor: accent
          },
          {
            label: "Hồ sơ đang xét",
            data: [0, 0, 0, 0, 0, 0],
            backgroundColor: `${risk}33`,
            borderColor: risk,
            borderWidth: 2,
            pointRadius: 3,
            pointBackgroundColor: risk
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          r: {
            angleLines: { color: gridColor },
            grid: { color: gridColor },
            pointLabels: {
              font: { size: 11, family: "IBM Plex Mono, monospace", weight: "500" },
              color: labelColor
            },
            ticks: { display: false, max: 100, min: 0 }
          }
        },
        plugins: {
          legend: { display: false }
        },
        animation: { duration: chartAnimDuration() }
      }
    });
  }

  function initModelsComparisonChart() {
    const canvas = document.getElementById("modelsComparisonCanvas");
    if (!canvas || !window.Chart) return;
    if (modelsComparisonChart) modelsComparisonChart.destroy();

    const accent = getCssVar("--accent");
    const mutedBar = getCssVar("--border-control");
    const textMuted = getCssVar("--text-muted");
    const textBody = getCssVar("--text-body");
    const gridColor = getCssVar("--border-subtle");

    modelsComparisonChart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: MODELS_DATA.labels,
        datasets: [{
          label: "Recall (%)",
          data: MODELS_DATA.recall,
          backgroundColor: [accent, mutedBar, mutedBar, mutedBar, mutedBar, mutedBar],
          borderRadius: 3,
          maxBarThickness: 56
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: false,
            min: 80,
            max: 102,
            ticks: {
              color: textMuted,
              callback: (v) => `${v}%`,
              font: { size: 11.5, family: "IBM Plex Mono, monospace" }
            },
            grid: { color: gridColor }
          },
          x: {
            ticks: {
              color: textBody,
              font: { size: 12, family: "IBM Plex Sans, sans-serif", weight: "500" }
            },
            grid: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${Number(ctx.raw).toFixed(2)}%`
            }
          }
        },
        animation: { duration: chartAnimDuration() }
      }
    });
  }

  function initFeatureImportanceChart() {
    const canvas = document.getElementById("featureImportanceCanvas");
    if (!canvas || !window.Chart) return;
    if (featureImportanceChart) featureImportanceChart.destroy();

    const accent = getCssVar("--accent");
    const mutedBar = getCssVar("--border-control");
    const textMuted = getCssVar("--text-muted");
    const textBody = getCssVar("--text-body");
    const gridColor = getCssVar("--border-subtle");

    featureImportanceChart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: FEATURE_IMPORTANCE_DATA.labels,
        datasets: [{
          label: "Tầm quan trọng (%)",
          data: FEATURE_IMPORTANCE_DATA.values,
          backgroundColor: FEATURE_IMPORTANCE_DATA.values.map((_, i) => (i < 3 ? accent : mutedBar)),
          borderRadius: 3,
          maxBarThickness: 22
        }]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            beginAtZero: true,
            max: 26,
            ticks: {
              color: textMuted,
              callback: (v) => `${v}%`,
              font: { size: 11.5, family: "IBM Plex Mono, monospace" }
            },
            grid: { color: gridColor }
          },
          y: {
            ticks: {
              color: textBody,
              font: { size: 12, family: "IBM Plex Sans, sans-serif" }
            },
            grid: { display: false }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `Tỷ trọng: ${Number(ctx.raw).toFixed(2)}%`
            }
          }
        },
        animation: { duration: chartAnimDuration() }
      }
    });
  }

  function refreshChartThemes() {
    if (!window.Chart) return;
    const gridColor = getCssVar("--border-hairline");
    const subtleGrid = getCssVar("--border-subtle");
    const textBody = getCssVar("--text-body");
    const textMuted = getCssVar("--text-muted");
    const accent = getCssVar("--accent");
    const risk = getCssVar("--risk");
    const normal = getCssVar("--normal");
    const caution = getCssVar("--caution");
    const recessed = getCssVar("--bg-recessed");
    const mutedBar = getCssVar("--border-control");

    if (riskGaugeChart) {
      const val = riskGaugeChart.data.datasets[0].data[0] || 0;
      const color = val >= 70 ? risk : val >= 30 ? caution : normal;
      riskGaugeChart.data.datasets[0].backgroundColor = [color, recessed];
      riskGaugeChart.update("none");
    }

    if (biomarkerRadarChart) {
      biomarkerRadarChart.options.scales.r.angleLines.color = gridColor;
      biomarkerRadarChart.options.scales.r.grid.color = gridColor;
      biomarkerRadarChart.options.scales.r.pointLabels.color = textBody;
      biomarkerRadarChart.data.datasets[0].borderColor = accent;
      biomarkerRadarChart.data.datasets[0].pointBackgroundColor = accent;
      if (lastPredictionResult) {
        const seriesColor = lastPredictionResult.prediction === 1 ? risk : normal;
        biomarkerRadarChart.data.datasets[1].borderColor = seriesColor;
        biomarkerRadarChart.data.datasets[1].pointBackgroundColor = seriesColor;
        biomarkerRadarChart.data.datasets[1].backgroundColor = `${seriesColor}33`;
      }
      biomarkerRadarChart.update("none");
    }

    if (modelsComparisonChart) {
      modelsComparisonChart.data.datasets[0].backgroundColor = [accent, mutedBar, mutedBar, mutedBar, mutedBar, mutedBar];
      modelsComparisonChart.options.scales.y.ticks.color = textMuted;
      modelsComparisonChart.options.scales.y.grid.color = subtleGrid;
      modelsComparisonChart.options.scales.x.ticks.color = textBody;
      modelsComparisonChart.update("none");
    }

    if (featureImportanceChart) {
      featureImportanceChart.data.datasets[0].backgroundColor = FEATURE_IMPORTANCE_DATA.values.map((_, i) => (i < 3 ? accent : mutedBar));
      featureImportanceChart.options.scales.x.ticks.color = textMuted;
      featureImportanceChart.options.scales.x.grid.color = subtleGrid;
      featureImportanceChart.options.scales.y.ticks.color = textBody;
      featureImportanceChart.update("none");
    }
  }

  function updateVisualCharts(probPct, isCKD, payload) {
    if (!riskGaugeChart) initRiskGaugeChart();
    if (!biomarkerRadarChart) initBiomarkerRadarChart();

    const riskColor = getCssVar("--risk");
    const cautionColor = getCssVar("--caution");
    const normalColor = getCssVar("--normal");
    const trackColor = getCssVar("--bg-recessed");

    if (riskGaugeChart) {
      const riskVal = parseFloat(probPct);
      const safeVal = Math.max(0, 100 - riskVal);
      let gaugeColor = normalColor;
      let statusLabel = "Nguy cơ thấp";
      let statusClass = "is-normal";

      if (riskVal >= 70) {
        gaugeColor = riskColor;
        statusLabel = "Nguy cơ cao";
        statusClass = "is-risk";
      } else if (riskVal >= 30) {
        gaugeColor = cautionColor;
        statusLabel = "Nguy cơ trung bình";
        statusClass = "is-caution";
      }

      riskGaugeChart.data.datasets[0].data = [riskVal, safeVal];
      riskGaugeChart.data.datasets[0].backgroundColor = [gaugeColor, trackColor];
      riskGaugeChart.update();

      if (gaugePctText) gaugePctText.textContent = `${probPct}%`;
      if (gaugeStatusText) {
        gaugeStatusText.textContent = statusLabel;
        gaugeStatusText.className = `gauge-label ${statusClass === "is-risk" ? "val-risk" : statusClass === "is-caution" ? "val-caution" : "val-normal"}`;
      }
    }

    if (biomarkerRadarChart) {
      const sc = parseFloat(payload.sc || 1.0);
      const hemo = parseFloat(payload.hemo || 15.0);
      const al = parseFloat(payload.al || 0.0);
      const bp = parseFloat(payload.bp || 80.0);
      const bgr = parseFloat(payload.bgr || 100.0);
      const bu = parseFloat(payload.bu || 30.0);

      const scoreSc = Math.min(100, Math.max(8, (sc / 4.0) * 100));
      const scoreHemo = Math.min(100, Math.max(8, ((16.0 - Math.min(hemo, 16.0)) / 10.0) * 100));
      const scoreAl = Math.min(100, Math.max(8, (al / 4.0) * 100));
      const scoreBp = Math.min(100, Math.max(12, ((bp - 60) / 100.0) * 100));
      const scoreBgr = Math.min(100, Math.max(12, ((bgr - 70) / 180.0) * 100));
      const scoreBu = Math.min(100, Math.max(12, (bu / 100.0) * 100));

      const patientColor = isCKD ? riskColor : normalColor;
      if (patientRadarSwatch) {
        patientRadarSwatch.classList.toggle("is-normal", !isCKD);
      }
      biomarkerRadarChart.data.datasets[1].data = [scoreSc, scoreHemo, scoreAl, scoreBp, scoreBgr, scoreBu];
      biomarkerRadarChart.data.datasets[1].borderColor = patientColor;
      biomarkerRadarChart.data.datasets[1].pointBackgroundColor = patientColor;
      biomarkerRadarChart.data.datasets[1].backgroundColor = `${patientColor}33`;
      biomarkerRadarChart.update();
    }
  }

  initRiskGaugeChart();
  initBiomarkerRadarChart();
  initModelsComparisonChart();
  initFeatureImportanceChart();

  // =========================================================
  // Preset Sample Cases
  // =========================================================
  function renderPresetButtons() {
    if (!presetCasesList) return;
    presetCasesList.innerHTML = "";
    PRESET_CASES.forEach((item) => {
      const egfr = computeEgfrMdrd(item.labData.sc, item.labData.age, item.gender);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-case-btn";
      btn.dataset.presetId = item.id;
      if (item.id === activePresetId) btn.classList.add("active");

      const sevClass = item.severity === "risk" ? "preset-stage-risk" : item.severity === "caution" ? "preset-stage-caution" : "preset-stage-normal";
      const egfrStr = egfr !== null ? `eGFR ~${egfr.toFixed(1)}` : "";

      btn.innerHTML = `
        <span class="preset-code">${escapeHtml(item.id)}</span>
        <span class="preset-title">${escapeHtml(item.title)}</span>
        <span class="preset-egfr ${sevClass}">${escapeHtml(egfrStr)}</span>
      `;
      btn.title = item.summary;
      btn.addEventListener("click", () => loadPresetCase(item.id, true));
      presetCasesList.appendChild(btn);
    });
  }

  function loadPresetCase(presetId, scrollToForm = false) {
    const preset = PRESET_CASES.find((p) => p.id === presetId);
    if (!preset) return;

    activePresetId = preset.id;
    presetCasesList?.querySelectorAll(".preset-case-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.presetId === preset.id);
    });

    if (patientMRN) patientMRN.value = preset.id;
    if (patientName) patientName.value = "";
    if (patientGender) patientGender.value = preset.gender;
    if (patientNote) patientNote.value = `Ca mẫu mô phỏng: ${preset.summary}`;
    if (patientCaseSource) patientCaseSource.value = `Ca mẫu minh họa (${preset.id})`;

    Object.entries(preset.labData).forEach(([key, val]) => {
      const el = document.getElementById(key);
      if (el) el.value = val;
    });

    if (scrollToForm) {
      document.getElementById("diagnosis-section")?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
    }
    triggerDiagnosis();
  }

  renderPresetButtons();

  btnFillSampleTop?.addEventListener("click", () => loadPresetCase("DEMO-01", true));
  btnFillHealthyTop?.addEventListener("click", () => loadPresetCase("DEMO-03", true));
  btnFillSampleQuick?.addEventListener("click", () => loadPresetCase("DEMO-01", false));
  btnFillHealthyQuick?.addEventListener("click", () => loadPresetCase("DEMO-03", false));

  // =========================================================
  // Accessible Tabs (Model Evaluation Hub)
  // =========================================================
  const tabButtons = Array.from(document.querySelectorAll("[role='tab'][data-tab]"));
  const tabPanels = Array.from(document.querySelectorAll("[role='tabpanel']"));

  function activateTab(tabBtn) {
    tabButtons.forEach((b) => {
      const selected = b === tabBtn;
      b.classList.toggle("active", selected);
      b.setAttribute("aria-selected", String(selected));
      b.setAttribute("tabindex", selected ? "0" : "-1");
    });

    const targetId = tabBtn.getAttribute("data-tab");
    tabPanels.forEach((panel) => {
      const isActive = panel.id === targetId;
      panel.classList.toggle("active", isActive);
      panel.hidden = !isActive;
    });

    if (targetId === "tab-models" && modelsComparisonChart) modelsComparisonChart.resize();
    if (targetId === "tab-features" && featureImportanceChart) featureImportanceChart.resize();
  }

  tabButtons.forEach((btn, idx) => {
    btn.addEventListener("click", () => activateTab(btn));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = tabButtons[(idx + 1) % tabButtons.length];
        activateTab(next);
        next.focus();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = tabButtons[(idx - 1 + tabButtons.length) % tabButtons.length];
        activateTab(prev);
        prev.focus();
      } else if (e.key === "Home") {
        e.preventDefault();
        activateTab(tabButtons[0]);
        tabButtons[0].focus();
      } else if (e.key === "End") {
        e.preventDefault();
        const last = tabButtons[tabButtons.length - 1];
        activateTab(last);
        last.focus();
      }
    });
  });

  // Model metric selector buttons
  const metricFilterBtns = document.querySelectorAll("[data-metric]");
  metricFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      metricFilterBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");

      const metric = btn.getAttribute("data-metric");
      const map = {
        recall: { data: MODELS_DATA.recall, label: "Recall (%)" },
        accuracy: { data: MODELS_DATA.accuracy, label: "Accuracy (%)" },
        f1: { data: MODELS_DATA.f1, label: "F1-Score (%)" },
        roc_auc: { data: MODELS_DATA.roc_auc, label: "ROC-AUC (x100%)" }
      };
      const entry = map[metric] || map.recall;

      if (modelsComparisonChart) {
        modelsComparisonChart.data.datasets[0].label = entry.label;
        modelsComparisonChart.data.datasets[0].data = entry.data;
        modelsComparisonChart.update();
      }
    });
  });

  // =========================================================
  // Lightbox Modal (Escape, click backdrop, restore focus)
  // =========================================================
  function closeLightbox() {
    if (!imageLightboxModal || imageLightboxModal.classList.contains("hidden")) return;
    imageLightboxModal.classList.add("hidden");
    if (lastLightboxTrigger) {
      lastLightboxTrigger.focus();
      lastLightboxTrigger = null;
    }
  }

  document.querySelectorAll(".gallery-thumb-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const imgSrc = btn.getAttribute("data-img");
      const title = btn.getAttribute("data-title");
      if (!imageLightboxModal || !lightboxModalImg || !lightboxModalTitle) return;

      lastLightboxTrigger = btn;
      lightboxModalImg.src = imgSrc;
      lightboxModalImg.alt = title || "Biểu đồ chi tiết";
      lightboxModalTitle.textContent = title || "Chi tiết biểu đồ";
      imageLightboxModal.classList.remove("hidden");
      btnCloseLightbox?.focus();
    });
  });

  btnCloseLightbox?.addEventListener("click", closeLightbox);
  imageLightboxModal?.addEventListener("click", (e) => {
    if (e.target === imageLightboxModal) closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeLightbox();
      if (primaryNav?.classList.contains("is-open")) {
        closeMobileMenu(true);
      }
    }
  });

  // =========================================================
  // Inline Error Banner & Form Submission
  // =========================================================
  function showFormError(title, detail) {
    if (!formErrorBanner) return;
    if (formErrorTitle) formErrorTitle.textContent = title;
    if (formErrorDetail) formErrorDetail.textContent = detail;
    formErrorBanner.classList.remove("hidden");
  }

  function hideFormError() {
    formErrorBanner?.classList.add("hidden");
  }

  btnRetryPredict?.addEventListener("click", () => triggerDiagnosis());

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector(":invalid");
      showFormError("Dữ liệu nhập chưa hợp lệ", "Vui lòng kiểm tra các ô số có giá trị trống hoặc nằm ngoài giới hạn cho phép.");
      firstInvalid?.focus();
      return;
    }
    triggerDiagnosis();
  });

  btnReset?.addEventListener("click", () => {
    hideFormError();
    activePresetId = null;
    lastPredictionResult = null;
    lastInputPayload = null;
    lastFeatureComparisons = [];

    presetCasesList?.querySelectorAll(".preset-case-btn").forEach((b) => b.classList.remove("active"));
    setTimeout(() => {
      if (patientCaseSource) patientCaseSource.value = "Chưa nạp ca mẫu";
    }, 0);

    emptyResultBox?.classList.remove("hidden");
    loadingResultBox?.classList.add("hidden");
    activeResultBox?.classList.add("hidden");

    if (kpiProbVal) {
      kpiProbVal.textContent = "--";
      kpiProbVal.className = "ledger-value";
    }
    if (kpiProbSub) kpiProbSub.textContent = "Mô hình Random Forest (5-fold CV Recall 98.50%)";
    if (kpiEgfrVal) kpiEgfrVal.textContent = "--";
    if (kpiEgfrSub) kpiEgfrSub.textContent = "Phân độ theo G1 đến G5";
    if (kpiRankVal) {
      kpiRankVal.textContent = "Chưa phân tích";
      kpiRankVal.className = "ledger-value ledger-value-text";
    }
    if (kpiStatusPill) kpiStatusPill.textContent = "Ngưỡng quyết định 0.50";
    if (kpiDeviatedVal) {
      kpiDeviatedVal.textContent = "-- / 24";
      kpiDeviatedVal.className = "ledger-value";
    }
    if (kpiDeviatedSub) kpiDeviatedSub.textContent = "So với khoảng tham chiếu bình thường";

    document.querySelectorAll(".field-item input, .field-item select").forEach((el) => {
      el.classList.remove("input-deviated-high", "input-deviated-low", "input-deviated-normal");
    });

    if (benchmarkTableBody) {
      benchmarkTableBody.innerHTML = `<tr><td colspan="7" class="table-empty-cell">Chưa có dữ liệu đối chiếu. Hãy chạy phân tích 24 chỉ số để tạo bảng.</td></tr>`;
    }
    if (benchFilterAll) benchFilterAll.textContent = "Tất cả (24)";
    if (statNormalBadge) statNormalBadge.textContent = "Đạt chuẩn (--)";
    if (statAbnormalBadge) statAbnormalBadge.textContent = "Lệch chuẩn (--)";
  });

  async function triggerDiagnosis() {
    if (!form) return;
    hideFormError();

    if (btnSubmit) {
      btnSubmit.disabled = true;
      btnSubmit.textContent = "Đang phân tích...";
    }
    emptyResultBox?.classList.add("hidden");
    activeResultBox?.classList.add("hidden");
    loadingResultBox?.classList.remove("hidden");

    const formData = new FormData(form);
    const payload = {};
    formData.forEach((val, key) => {
      payload[key] = val;
    });

    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const resJson = await response.json();

      if (response.ok && resJson.status === "success") {
        lastPredictionResult = resJson.data;
        lastInputPayload = payload;
        renderClinicalDashboard(resJson.data, payload);
      } else {
        loadingResultBox?.classList.add("hidden");
        emptyResultBox?.classList.remove("hidden");
        showFormError("Lỗi từ máy chủ dự đoán", cleanCopy(resJson.message || "Không xác định"));
      }
    } catch (err) {
      loadingResultBox?.classList.add("hidden");
      emptyResultBox?.classList.remove("hidden");
      showFormError("Không kết nối được /api/predict", `Kiểm tra máy chủ Flask đang chạy (${err.message}).`);
    } finally {
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = "Phân tích 24 chỉ số";
      }
    }
  }

  // =========================================================
  // Render Results, XAI, Benchmarks & Reference Guidance
  // =========================================================
  function renderClinicalDashboard(data, inputPayload) {
    const isCKD = data.prediction === 1;
    const probPct = (data.probability_ckd * 100).toFixed(1);
    const egfr = Number.isFinite(data.egfr) ? data.egfr : 90.0;
    const egfrStage = cleanCopy(data.egfr_stage || "G1");
    const stageShort = egfrStage.split(" ")[0];

    const comparisons = Array.isArray(data.feature_comparisons) ? data.feature_comparisons : [];
    const normalCount = comparisons.filter((c) => c.status === "normal").length;
    const abnormalCount = comparisons.length - normalCount;

    // 1. Update summary ledger strip
    if (kpiProbVal) {
      kpiProbVal.textContent = `${probPct}%`;
      kpiProbVal.className = `ledger-value ${isCKD ? "is-risk" : "is-normal"}`;
    }
    if (kpiProbSub) {
      kpiProbSub.textContent = isCKD ? "Vượt ngưỡng 0.50 của Random Forest" : "Dưới ngưỡng 0.50 của Random Forest";
    }
    if (kpiEgfrVal) {
      kpiEgfrVal.textContent = egfr.toFixed(1);
      kpiEgfrVal.className = `ledger-value ${egfr < 60 ? "is-risk" : egfr < 90 ? "is-caution" : "is-normal"}`;
    }
    if (kpiEgfrSub) {
      kpiEgfrSub.textContent = egfrStage;
    }
    if (kpiRankVal) {
      kpiRankVal.textContent = isCKD ? "Nguy cơ CKD" : "Bình thường";
      kpiRankVal.className = `ledger-value ledger-value-text ${isCKD ? "is-risk" : "is-normal"}`;
    }
    if (kpiStatusPill) {
      kpiStatusPill.textContent = cleanCopy(data.risk_level || "Ngưỡng quyết định 0.50");
    }
    if (kpiDeviatedVal) {
      kpiDeviatedVal.textContent = `${abnormalCount} / ${comparisons.length || 24}`;
      kpiDeviatedVal.className = `ledger-value ${abnormalCount >= 6 ? "is-risk" : abnormalCount > 0 ? "is-caution" : "is-normal"}`;
    }
    if (kpiDeviatedSub) {
      kpiDeviatedSub.textContent = `${normalCount} chỉ số nằm trong khoảng chuẩn`;
    }

    // 2. Show output panel
    loadingResultBox?.classList.add("hidden");
    emptyResultBox?.classList.add("hidden");
    activeResultBox?.classList.remove("hidden");

    if (mainResultBanner && verdictKicker && bannerDiagnosisTitle) {
      mainResultBanner.className = `verdict-block ${isCKD ? "verdict-risk" : "verdict-normal"}`;
      verdictKicker.textContent = isCKD ? `Cảnh báo sàng lọc · ${stageShort}` : "Kết quả sàng lọc · Trong ngưỡng an toàn";
      bannerDiagnosisTitle.textContent = isCKD
        ? `Nguy cơ bệnh thận mãn tính (CKD, ${stageShort})`
        : "Không ghi nhận nguy cơ CKD";
    }
    if (recommendationBody) {
      recommendationBody.textContent = cleanCopy(data.recommendation);
    }

    // 3. Update charts
    updateVisualCharts(probPct, isCKD, inputPayload);

    // 4. Render clinical rationale list
    if (xaiFactorsList) {
      xaiFactorsList.innerHTML = "";
      (data.xai_rationale || []).forEach((item) => {
        const li = document.createElement("li");
        li.textContent = cleanCopy(item);
        xaiFactorsList.appendChild(li);
      });
    }

    // 5. Render benchmark comparison table & form highlights
    if (comparisons.length > 0) {
      lastFeatureComparisons = comparisons;
      renderBenchmarkTable(lastFeatureComparisons, currentBenchFilter);
      highlightFormInputsWithBenchmark(lastFeatureComparisons);
    }

    // 6. Detailed XAI
    renderDetailedXAI(data, inputPayload);

    // 7. Reference care guidance
    renderPrescription(isCKD, egfr, inputPayload);

    // 8. Print sheet
    preparePrintSheet(data, inputPayload);
  }

  function renderDetailedXAI(data, payload) {
    const xai = data.detailed_xai;
    if (!xai) return;

    if (xaiHeadlineText) {
      xaiHeadlineText.textContent = cleanCopy(xai.summary_headline);
    }

    if (xaiImpactBarsContainer && Array.isArray(xai.all_ranked_factors)) {
      xaiImpactBarsContainer.innerHTML = "";
      xai.all_ranked_factors.slice(0, 6).forEach((f) => {
        const isRisk = f.direction === "risk";
        const row = document.createElement("div");
        row.className = "impact-row";
        row.innerHTML = `
          <div class="impact-row-head">
            <div>
              <span class="impact-name">${escapeHtml(cleanCopy(f.name))}</span>
              <span class="impact-val">(${escapeHtml(f.val_str)})</span>
            </div>
            <span class="impact-tag ${isRisk ? "is-risk" : "is-safe"}">
              ${isRisk ? "Rủi ro" : "Bảo vệ"} ${escapeHtml(f.weight)}%
            </span>
          </div>
          <div class="impact-track">
            <div class="impact-fill ${isRisk ? "is-risk" : "is-safe"}" style="width: ${Math.min(100, f.weight * 2.8)}%;"></div>
          </div>
          <p class="impact-reason">${escapeHtml(cleanCopy(f.reason))}</p>
        `;
        xaiImpactBarsContainer.appendChild(row);
      });
    }

    const pGStatus = document.getElementById("pillarGlomerularStatus");
    const pFStatus = document.getElementById("pillarFiltrationStatus");
    const pSStatus = document.getElementById("pillarSystemicStatus");

    const alNum = parseFloat(payload.al || 0);
    const rbcStr = String(payload.rbc || "normal").toLowerCase();
    if (pGStatus) {
      const damaged = alNum >= 1.0 || rbcStr === "abnormal";
      pGStatus.textContent = damaged ? "Có dấu hiệu tổn thương" : "Nguyên vẹn";
      pGStatus.className = `status-tag ${damaged ? "is-risk" : "is-normal"}`;
    }

    const egfrNum = data.egfr || 90;
    const stageShort = cleanCopy(data.egfr_stage || "G1").split(" ")[0];
    if (pFStatus) {
      const low = egfrNum < 60;
      pFStatus.textContent = `${egfrNum.toFixed(1)} mL/phút (${stageShort})`;
      pFStatus.className = `status-tag ${low ? "is-risk" : egfrNum < 90 ? "is-caution" : "is-normal"}`;
    }

    if (pSStatus) {
      const hasSystemic = payload.htn === "yes" || payload.ane === "yes" || payload.pe === "yes" || payload.dm === "yes";
      pSStatus.textContent = hasSystemic ? "Có bệnh nền / biến chứng" : "Không ghi nhận";
      pSStatus.className = `status-tag ${hasSystemic ? "is-caution" : "is-normal"}`;
    }

    if (mdrdStepsList && Array.isArray(xai.mdrd_calc_steps)) {
      mdrdStepsList.innerHTML = "";
      xai.mdrd_calc_steps.forEach((step) => {
        const li = document.createElement("li");
        li.textContent = cleanCopy(step);
        mdrdStepsList.appendChild(li);
      });
    }
  }

  // Benchmark filter tabs
  benchFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      benchFilterBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      currentBenchFilter = btn.getAttribute("data-benchfilter");
      renderBenchmarkTable(lastFeatureComparisons, currentBenchFilter);
    });
  });

  function renderBenchmarkTable(comparisons, filterMode = "all") {
    if (!benchmarkTableBody) return;
    if (!comparisons || comparisons.length === 0) return;

    benchmarkTableBody.innerHTML = "";
    const normalCount = comparisons.filter((c) => c.status === "normal").length;
    const abnormalCount = comparisons.length - normalCount;

    if (benchFilterAll) benchFilterAll.textContent = `Tất cả (${comparisons.length})`;
    if (statNormalBadge) statNormalBadge.textContent = `Đạt chuẩn (${normalCount})`;
    if (statAbnormalBadge) statAbnormalBadge.textContent = `Lệch chuẩn (${abnormalCount})`;

    let filtered = comparisons;
    if (filterMode === "abnormal") filtered = comparisons.filter((c) => c.status !== "normal");
    if (filterMode === "normal") filtered = comparisons.filter((c) => c.status === "normal");

    if (filtered.length === 0) {
      benchmarkTableBody.innerHTML = `<tr><td colspan="7" class="table-empty-cell">Không có chỉ số nào khớp với bộ lọc hiện tại.</td></tr>`;
      return;
    }

    filtered.forEach((c) => {
      const tr = document.createElement("tr");
      let valClass = "val-normal";
      let markerClass = "";
      let tagClass = "is-normal";
      let devText = "0.0%";

      if (c.status === "high") {
        valClass = "val-risk";
        markerClass = "is-risk";
        tagClass = "is-risk";
        devText = `+${c.deviation_pct}%`;
      } else if (c.status === "low") {
        valClass = "val-caution";
        markerClass = "is-caution";
        tagClass = "is-caution";
        devText = `${c.deviation_pct}%`;
      } else if (c.status === "abnormal") {
        valClass = "val-risk";
        markerClass = "is-risk";
        tagClass = "is-risk";
        devText = "Lệch chuẩn";
      }

      let rangeBarHtml = "";
      if (c.type === "numerical") {
        const val = parseFloat(c.patient_val || 0);
        const nMin = c.normal_min;
        const nMax = c.normal_max;
        const span = Math.max(0.01, nMax - nMin);
        const dMin = Math.max(0, nMin - span * 0.8);
        const dMax = Math.max(val * 1.15, nMax + span * 1.5);
        const totalSpan = Math.max(0.01, dMax - dMin);
        const zoneLeft = Math.max(0, Math.min(100, ((nMin - dMin) / totalSpan) * 100));
        const zoneWidth = Math.max(5, Math.min(100 - zoneLeft, ((nMax - nMin) / totalSpan) * 100));
        const markerPos = Math.max(2, Math.min(98, ((val - dMin) / totalSpan) * 100));

        rangeBarHtml = `
          <div class="range-bar-track" role="img" aria-label="Giá trị ${escapeHtml(val)}, chuẩn ${escapeHtml(nMin)} đến ${escapeHtml(nMax)}">
            <div class="range-bar-normal-zone" style="left:${zoneLeft.toFixed(1)}%;width:${zoneWidth.toFixed(1)}%;"></div>
            <div class="range-bar-marker ${markerClass}" style="left:${markerPos.toFixed(1)}%;"></div>
          </div>
        `;
      } else {
        const isNorm = c.status === "normal";
        rangeBarHtml = `
          <div class="range-bar-track" role="img" aria-label="${isNorm ? "Đạt chuẩn" : "Lệch chuẩn"}">
            <div class="range-bar-marker ${markerClass}" style="left:${isNorm ? "50%" : "86%"};"></div>
          </div>
        `;
      }

      const keyTag = c.key ? `<span class="bench-key">(${escapeHtml(c.key)})</span>` : "";
      const goldenTag = c.is_golden ? `<span class="bench-golden">Cốt lõi</span>` : "";
      const shortStatus = cleanCopy(c.status_text || "").split(" (")[0];

      tr.innerHTML = `
        <td><strong>${escapeHtml(cleanCopy(c.name))}</strong>${keyTag}${goldenTag}</td>
        <td><span class="${valClass}">${escapeHtml(cleanCopy(c.display_val))}</span></td>
        <td><code>${escapeHtml(cleanCopy(c.normal_text))}</code></td>
        <td class="col-num"><span class="${valClass}">${escapeHtml(devText)}</span></td>
        <td>${rangeBarHtml}</td>
        <td><span class="status-tag ${tagClass}">${escapeHtml(shortStatus)}</span></td>
        <td class="muted-note">${escapeHtml(cleanCopy(c.desc))}</td>
      `;
      benchmarkTableBody.appendChild(tr);
    });
  }

  function highlightFormInputsWithBenchmark(comparisons) {
    comparisons.forEach((c) => {
      const el = document.getElementById(c.key);
      if (!el) return;
      el.classList.remove("input-deviated-high", "input-deviated-low", "input-deviated-normal");
      if (c.status === "high" || c.status === "abnormal") {
        el.classList.add("input-deviated-high");
      } else if (c.status === "low") {
        el.classList.add("input-deviated-low");
      } else if (c.status === "normal") {
        el.classList.add("input-deviated-normal");
      }
    });
  }

  function renderPrescription(isCKD, egfr, payload) {
    if (!rxMedsList) return;
    rxMedsList.innerHTML = "";

    const codeRef = (patientMRN?.value || "").trim() || "REF";
    if (rxPrescriptionCode) {
      rxPrescriptionCode.textContent = `Mã tham chiếu: ${codeRef}`;
    }

    const meds = [];
    if (isCKD) {
      if (payload.htn === "yes" || parseFloat(payload.al || 0) >= 1) {
        meds.push({
          name: "Losartan Potassium",
          dose: "50 mg",
          usage: "1 viên/ngày vào buổi sáng sau ăn",
          purpose: "Kiểm soát huyết áp, giảm đạm niệu"
        });
      }
      meds.push({
        name: "Dapagliflozin (SGLT2i)",
        dose: "10 mg",
        usage: "1 viên/ngày vào buổi sáng",
        purpose: "Hỗ trợ bảo tồn chức năng lọc thận"
      });
      if (parseFloat(payload.hemo || 15) < 11.0 || payload.ane === "yes") {
        meds.push({
          name: "Sắt Polymaltose + Acid Folic",
          dose: "100 mg",
          usage: "1 viên x 2 lần/ngày sau ăn",
          purpose: "Hỗ trợ thiếu máu do suy thận"
        });
        if (parseFloat(payload.hemo || 15) < 9.0) {
          meds.push({
            name: "Erythropoietin Alfa",
            dose: "4000 IU",
            usage: "Theo chỉ định tiêm dưới da của bác sĩ",
            purpose: "Kích thích tạo hồng cầu"
          });
        }
      }
      if (payload.pe === "yes") {
        meds.push({
          name: "Furosemide",
          dose: "40 mg",
          usage: "1 viên buổi sáng theo đánh giá dịch",
          purpose: "Lợi tiểu quai giảm phù"
        });
      }
      if (egfr < 30) {
        meds.push({
          name: "Natri Bicarbonat",
          dose: "500 mg",
          usage: "Theo xét nghiệm khí máu / chỉ định bác sĩ",
          purpose: "Hiệu chỉnh toan chuyển hóa"
        });
      }
    } else {
      meds.push({
        name: "Theo dõi định kỳ hàng năm",
        dose: "XN cơ bản",
        usage: "Kiểm tra Creatinine, tổng phân tích nước tiểu, huyết áp",
        purpose: "Duy trì chức năng thận ổn định"
      });
      meds.push({
        name: "Bù đủ nước sinh lý",
        dose: "Theo nhu cầu",
        usage: "Duy trì chế độ ăn cân đối, hạn chế muối cao",
        purpose: "Phòng ngừa nguy cơ chuyển hóa"
      });
    }

    meds.forEach((m) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${escapeHtml(m.name)}</strong></td>
        <td><code>${escapeHtml(m.dose)}</code></td>
        <td>${escapeHtml(m.usage)}</td>
        <td>${escapeHtml(m.purpose)}</td>
      `;
      rxMedsList.appendChild(tr);
    });
  }

  function preparePrintSheet(data, inputPayload) {
    const todayStr = new Date().toLocaleDateString("vi-VN");
    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    const mrnVal = (patientMRN?.value || "").trim() || "Không ghi";
    const nameVal = (patientName?.value || "").trim() || "Ẩn danh";
    const noteVal = (patientNote?.value || "").trim() || (patientCaseSource?.value || "Nhập thủ công");

    setText("printMrnDisplay", `Mã hồ sơ: ${mrnVal}`);
    setText("printDateDisplay", `Ngày lập: ${todayStr}`);
    setText("printName", nameVal);
    setText("printAge", `${inputPayload.age} tuổi`);
    setText("printGender", inputPayload.gender === "female" ? "Nữ" : "Nam");
    setText("printNote", noteVal);

    const printLabTableBody = document.getElementById("printLabTableBody");
    if (printLabTableBody) {
      const sc = parseFloat(inputPayload.sc || 0);
      const hemo = parseFloat(inputPayload.hemo || 0);
      const al = parseFloat(inputPayload.al || 0);
      const egfr = Number.isFinite(data.egfr) ? data.egfr.toFixed(1) : "--";
      const bp = parseInt(inputPayload.bp || 0, 10);
      const bgr = parseFloat(inputPayload.bgr || 0);

      printLabTableBody.innerHTML = `
        <tr><td>Serum Creatinine (sc)</td><td>${escapeHtml(inputPayload.sc)} mg/dL</td><td>0.6 - 1.2 mg/dL</td><td>${sc > 1.2 ? "Vượt ngưỡng" : "Trong ngưỡng"}</td></tr>
        <tr><td>Hemoglobin (hemo)</td><td>${escapeHtml(inputPayload.hemo)} g/dL</td><td>12.0 - 16.5 g/dL</td><td>${hemo < 12.0 ? "Dưới chuẩn" : "Trong ngưỡng"}</td></tr>
        <tr><td>Albumin niệu (al)</td><td>${escapeHtml(inputPayload.al)}</td><td>0.0 (Âm tính)</td><td>${al >= 1.0 ? "Dương tính" : "Âm tính"}</td></tr>
        <tr><td>eGFR (MDRD)</td><td>${escapeHtml(egfr)} mL/phút/1.73m²</td><td>&ge; 90 mL/phút/1.73m²</td><td>${escapeHtml(cleanCopy(data.egfr_stage || "G1"))}</td></tr>
        <tr><td>Huyết áp tâm trương (bp)</td><td>${escapeHtml(inputPayload.bp)} mmHg</td><td>60 - 80 mmHg</td><td>${bp > 80 ? "Vượt ngưỡng" : "Trong ngưỡng"}</td></tr>
        <tr><td>Đường huyết (bgr)</td><td>${escapeHtml(inputPayload.bgr)} mg/dL</td><td>70 - 110 mg/dL</td><td>${bgr > 126 ? "Tăng cao" : bgr > 110 ? "Hơi cao" : "Trong ngưỡng"}</td></tr>
      `;
    }

    const printDiagSummary = document.getElementById("printDiagSummary");
    if (printDiagSummary) {
      const isCKD = data.prediction === 1;
      const probPct = (data.probability_ckd * 100).toFixed(1);
      printDiagSummary.innerHTML = `
        <p><strong>Kết luận mô hình:</strong> ${isCKD ? "Nguy cơ bệnh thận mãn tính (CKD)" : "Không ghi nhận nguy cơ CKD"}.</p>
        <p><strong>Xác suất CKD (Random Forest):</strong> ${escapeHtml(probPct)}% (5-fold CV Recall: 98.50% ± 1.22%; Test Recall: 96.00%).</p>
        <p><strong>Mức lọc cầu thận eGFR (MDRD):</strong> ${escapeHtml((data.egfr || 90).toFixed(1))} mL/phút/1.73m² (${escapeHtml(cleanCopy(data.egfr_stage || "G1"))}).</p>
        <p><strong>Khuyến nghị:</strong> ${escapeHtml(cleanCopy(data.recommendation))}</p>
      `;
    }

    const printMedsBody = document.getElementById("printMedsBody");
    if (printMedsBody && rxMedsList) {
      printMedsBody.innerHTML = "";
      Array.from(rxMedsList.querySelectorAll("tr")).forEach((r, idx) => {
        const tds = r.querySelectorAll("td");
        if (tds.length >= 3) {
          const ptr = document.createElement("tr");
          ptr.innerHTML = `
            <td>${idx + 1}</td>
            <td>${escapeHtml(tds[0].textContent)}</td>
            <td>${escapeHtml(tds[1].textContent)}</td>
            <td>${escapeHtml(tds[2].textContent)}</td>
          `;
          printMedsBody.appendChild(ptr);
        }
      });
    }
  }

  // =========================================================
  // Dataset Explorer (400 records) with Loading / Empty / Error
  // =========================================================
  async function fetchDatasetRecords() {
    if (!datasetTableBody) return;
    datasetTableBody.innerHTML = `<tr><td colspan="17" class="table-empty-cell">Đang tải dữ liệu từ <code>/api/dataset</code>...</td></tr>`;

    try {
      const url = `/api/dataset?page=${currentDsPage}&page_size=${currentDsPageSize}&classification=${encodeURIComponent(currentDsFilter)}&search=${encodeURIComponent(currentDsSearch)}`;
      const res = await fetch(url);
      const resJson = await res.json();

      if (!res.ok || resJson.status !== "success") {
        throw new Error(resJson.message || `HTTP ${res.status}`);
      }

      cachedDatasetRecords = resJson.records || [];
      const s = resJson.summary;
      const p = resJson.pagination;
      totalDsPages = p.total_pages;

      if (dsTotalBadge) dsTotalBadge.textContent = `Tổng: ${s.total_count}`;
      if (dsCkdBadge) dsCkdBadge.textContent = `CKD: ${s.ckd_count} (${s.ckd_pct}%)`;
      if (dsNotckdBadge) dsNotckdBadge.textContent = `Not CKD: ${s.notckd_count} (${s.notckd_pct}%)`;

      if (datasetPageCurrentDisplay) datasetPageCurrentDisplay.textContent = `${p.current_page} / ${p.total_pages}`;
      if (datasetPaginationInfo) {
        const fromIdx = p.total_records > 0 ? (p.current_page - 1) * p.page_size + 1 : 0;
        const toIdx = Math.min(p.current_page * p.page_size, p.total_records);
        datasetPaginationInfo.textContent = `Hiển thị ${fromIdx} đến ${toIdx} trên ${p.total_records} bản ghi (lọc: ${currentDsFilter})`;
      }

      if (btnDsPrevPage) btnDsPrevPage.disabled = p.current_page <= 1;
      if (btnDsNextPage) btnDsNextPage.disabled = p.current_page >= p.total_pages;

      renderDatasetTable(cachedDatasetRecords);
    } catch (err) {
      datasetTableBody.innerHTML = `
        <tr>
          <td colspan="17" class="table-error-cell">
            Không thể tải dữ liệu: ${escapeHtml(err.message)}.
            <button type="button" class="btn btn-sm btn-secondary table-retry-btn" id="btnRetryDataset">Thử lại</button>
          </td>
        </tr>
      `;
      document.getElementById("btnRetryDataset")?.addEventListener("click", fetchDatasetRecords);
    }
  }

  function renderDatasetTable(records) {
    if (!datasetTableBody) return;
    datasetTableBody.innerHTML = "";

    if (!records || records.length === 0) {
      datasetTableBody.innerHTML = `<tr><td colspan="17" class="table-empty-cell">Không tìm thấy bản ghi nào khớp với bộ lọc hoặc từ khóa tìm kiếm.</td></tr>`;
      return;
    }

    records.forEach((r) => {
      const tr = document.createElement("tr");
      const isCKD = String(r.classification).toLowerCase() === "ckd";
      const val = (v) => (v !== null && v !== undefined && v !== "" ? escapeHtml(v) : "--");
      const tagHtml = isCKD
        ? `<span class="status-tag is-risk">CKD</span>`
        : `<span class="status-tag is-normal">Not CKD</span>`;

      tr.innerHTML = `
        <td><code>#${escapeHtml(r.id)}</code></td>
        <td class="col-num">${val(r.age)}</td>
        <td class="col-num">${val(r.bp)}</td>
        <td class="col-num">${val(r.sg)}</td>
        <td class="col-num">${val(r.al)}</td>
        <td class="col-num">${val(r.su)}</td>
        <td>${val(r.rbc)}</td>
        <td class="col-num">${val(r.bgr)}</td>
        <td class="col-num">${val(r.bu)}</td>
        <td class="col-num"><strong>${val(r.sc)}</strong></td>
        <td class="col-num">${val(r.hemo)}</td>
        <td>${val(r.htn)}</td>
        <td>${val(r.dm)}</td>
        <td>${val(r.pe)}</td>
        <td>${val(r.ane)}</td>
        <td>${tagHtml}</td>
        <td><button type="button" class="btn btn-sm btn-secondary" data-ds-id="${escapeHtml(r.id)}">Nạp &amp; phân tích</button></td>
      `;
      datasetTableBody.appendChild(tr);
    });

    datasetTableBody.querySelectorAll("[data-ds-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = parseInt(btn.getAttribute("data-ds-id"), 10);
        const record = cachedDatasetRecords.find((item) => item.id === id);
        if (record) loadDatasetRecordToForm(record);
      });
    });
  }

  function loadDatasetRecordToForm(r) {
    activePresetId = null;
    presetCasesList?.querySelectorAll(".preset-case-btn").forEach((b) => b.classList.remove("active"));

    if (patientMRN) patientMRN.value = `UCI-${String(r.id).padStart(4, "0")}`;
    if (patientName) patientName.value = "";
    if (patientGender) patientGender.value = "male";
    if (patientNote) patientNote.value = `Nhãn gốc trong dữ liệu: ${String(r.classification).toUpperCase()}`;
    if (patientCaseSource) patientCaseSource.value = `Bản ghi gốc #${r.id} (Kaggle/UCI CKD)`;

    const defaults = {
      age: 50, bp: 80, sc: 1.0, bu: 30, bgr: 100, hemo: 14.0, pcv: 40, sod: 140, pot: 4.5, wc: 7500, rc: 4.5,
      sg: "1.020", al: "0.0", su: "0.0", rbc: "normal", pc: "normal", pcc: "notpresent", ba: "notpresent",
      htn: "no", dm: "no", cad: "no", appet: "good", pe: "no", ane: "no"
    };
    Object.entries(defaults).forEach(([key, fallback]) => {
      const el = document.getElementById(key);
      if (!el) return;
      el.value = (r[key] !== null && r[key] !== undefined && r[key] !== "") ? r[key] : fallback;
    });

    document.getElementById("diagnosis-section")?.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
    triggerDiagnosis();
  }

  dsFilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      dsFilterBtns.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      currentDsFilter = btn.getAttribute("data-dsfilter");
      currentDsPage = 1;
      fetchDatasetRecords();
    });
  });

  if (datasetSearchInput) {
    let timer = null;
    datasetSearchInput.addEventListener("input", (e) => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        currentDsSearch = e.target.value.trim();
        currentDsPage = 1;
        fetchDatasetRecords();
      }, 280);
    });
  }

  datasetPageSizeSelect?.addEventListener("change", (e) => {
    const val = e.target.value;
    currentDsPageSize = val === "all" ? 400 : parseInt(val, 10);
    currentDsPage = 1;
    fetchDatasetRecords();
  });

  btnDsPrevPage?.addEventListener("click", () => {
    if (currentDsPage > 1) {
      currentDsPage--;
      fetchDatasetRecords();
    }
  });

  btnDsNextPage?.addEventListener("click", () => {
    if (currentDsPage < totalDsPages) {
      currentDsPage++;
      fetchDatasetRecords();
    }
  });

  // =========================================================
  // Print Triggers
  // =========================================================
  const triggerPrint = () => window.print();
  topbarBtnPrint?.addEventListener("click", triggerPrint);
  btnOpenPrint?.addEventListener("click", triggerPrint);

  // Initialize live data
  fetchDatasetRecords();
  loadPresetCase("DEMO-01", false);
});
