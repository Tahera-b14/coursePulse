import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import "./styles.css";

const categories = ["All", "Development", "Data & AI", "Design", "Business"];
const pages = ["home", "courses", "saved-courses", "login", "register", "classroom", "people", "profile", "grades", "universities", "credits"];
const ConfirmContext = createContext(null);

function useConfirm() {
  return useContext(ConfirmContext);
}

function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);
  const confirm = useCallback((messageOrOptions, title = "Are you sure?") => new Promise((resolve) => {
    if (messageOrOptions && typeof messageOrOptions === "object") {
      setDialog({
        title: messageOrOptions.title || "Are you sure?",
        message: messageOrOptions.message || "",
        confirmLabel: messageOrOptions.confirmLabel || "Confirm",
        tone: messageOrOptions.tone || "danger",
        resolve,
      });
    } else {
      setDialog({
        message: messageOrOptions,
        title,
        confirmLabel: "Confirm",
        tone: "danger",
        resolve,
      });
    }
  }), []);

  function close(confirmed) {
    dialog?.resolve(confirmed);
    setDialog(null);
  }

  useEffect(() => {
    if (!dialog) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") close(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dialog]);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {dialog && <div className="modal-backdrop confirm-backdrop" onClick={() => close(false)}>
        <section className="confirm-card" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title"
          aria-describedby="confirm-message" onClick={(event) => event.stopPropagation()}>
          <span className="confirm-icon"><Icon name="bell" size={21} /></span>
          <h2 id="confirm-title">{dialog.title}</h2>
          <p id="confirm-message">{dialog.message}</p>
          <div className="confirm-actions">
            <button type="button" className="button button-outline" onClick={() => close(false)}>Cancel</button>
            <button type="button" className={`button ${dialog.tone === "primary" ? "button-primary" : "button-danger"}`} onClick={() => close(true)}>
              {dialog.confirmLabel || "Confirm"}
            </button>
          </div>
        </section>
      </div>
      }
    </ConfirmContext.Provider>
  );
}

function formatDate(value, options = { dateStyle: "medium" }) {
  if (!value) return "—";
  const date = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en", options);
}

function initials(name = "") {
  return name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}

function matchesCourseQuery(course, rawQuery) {
  const q = (rawQuery || "").trim().toLowerCase();
  if (!q) return true;
  const fields = `${course.code || ""} ${course.title || ""} ${course.description || ""} ${course.instructor_name || ""} ${course.category || ""}`.toLowerCase();
  if (fields.includes(q)) return true;
  const compactQ = q.replace(/[\s-]+/g, "");
  const compactCode = (course.code || "").toLowerCase().replace(/[\s-]+/g, "");
  if (compactQ && compactCode.includes(compactQ)) return true;
  const tokens = q.split(/\s+/).filter(Boolean);
  return tokens.length > 1 && tokens.every((token) => fields.includes(token) || compactCode.includes(token.replace(/-/g, "")));
}

/** Modern orange-and-white rounded dropdown that portals its menu to body to avoid container clipping. */
function DropdownSelect({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = "Select an option",
  className = "",
  compact = false,
  disabled = false,
  alignRight = false,
  minMenuWidth = 0,
}) {
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndexRef = useRef(0);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const normalized = useMemo(
    () => options.map((opt) => (typeof opt === "string" ? { value: opt, label: opt } : { ...opt, value: String(opt.value) })),
    [options]
  );

  const currentValue = value === null || value === undefined ? "" : String(value);
  const selectedOption = normalized.find((o) => o.value === currentValue) || null;

  const setActive = useCallback((idx) => {
    activeIndexRef.current = idx;
    setActiveIndex(idx);
  }, []);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = Math.min(Math.max(rect.width, minMenuWidth || 0), window.innerWidth - 24);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const estimatedHeight = Math.min(normalized.length * 42 + 14, 276);
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(276, (openUp ? spaceAbove : spaceBelow) - 6));
    let left = alignRight ? rect.right - width : rect.left;
    left = Math.max(12, Math.min(left, window.innerWidth - width - 12));
    setMenuPos({
      left,
      width,
      maxHeight,
      top: openUp ? undefined : rect.bottom + 6,
      bottom: openUp ? window.innerHeight - rect.top + 6 : undefined,
      openUp,
    });
  }, [alignRight, minMenuWidth, normalized.length]);

  useEffect(() => {
    if (!open) return undefined;
    updatePosition();
    const onPointerDown = (event) => {
      if (triggerRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        setActive((activeIndexRef.current + 1) % Math.max(1, normalized.length));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setActive(activeIndexRef.current <= 0 ? normalized.length - 1 : activeIndexRef.current - 1);
      } else if (event.key === "Enter" || event.key === " ") {
        if (menuRef.current?.contains(document.activeElement) || document.activeElement === triggerRef.current) {
          event.preventDefault();
          const chosen = normalized[activeIndexRef.current];
          if (chosen) {
            onChange(chosen.value);
            setOpen(false);
            triggerRef.current?.focus();
          }
        }
      }
    };
    const onScrollOrResize = () => updatePosition();
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize, true);
    };
  }, [open, updatePosition, normalized, onChange, setActive]);

  const handleToggle = (event) => {
    event.stopPropagation();
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        const idx = normalized.findIndex((o) => o.value === currentValue);
        setActive(idx >= 0 ? idx : 0);
      }
      return next;
    });
  };

  return (
    <div className={`cp-select ${compact ? "is-compact" : ""} ${open ? "is-open" : ""} ${className}`.trim()}>
      <button
        ref={triggerRef}
        type="button"
        className="cp-select-trigger"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={handleToggle}
      >
        <span className="cp-select-value">
          {selectedOption ? (
            <>
              {selectedOption.badge && <span className="cp-select-badge">{selectedOption.badge}</span>}
              <span className="cp-select-text">{selectedOption.label}</span>
            </>
          ) : (
            <span className="cp-select-placeholder">{placeholder}</span>
          )}
        </span>
        <span className="cp-select-chevron" aria-hidden="true">
          <Icon name="chevronDown" size={compact ? 14 : 15} />
        </span>
      </button>

      {open && menuPos && createPortal(
        <div
          ref={menuRef}
          role="listbox"
          aria-label={ariaLabel}
          className={`cp-select-menu ${menuPos.openUp ? "is-up" : ""}`}
          style={{
            left: `${menuPos.left}px`,
            width: `${menuPos.width}px`,
            maxHeight: `${menuPos.maxHeight}px`,
            top: menuPos.top !== undefined ? `${menuPos.top}px` : undefined,
            bottom: menuPos.bottom !== undefined ? `${menuPos.bottom}px` : undefined,
          }}
          onMouseDown={(event) => event.stopPropagation()}
          onClick={(event) => event.stopPropagation()}
        >
          {normalized.map((opt, idx) => {
            const isSelected = opt.value === currentValue;
            const isHighlighted = idx === activeIndex;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`cp-select-option ${isSelected ? "is-selected" : ""} ${isHighlighted ? "is-highlighted" : ""}`}
                onMouseEnter={() => setActive(idx)}
                onClick={(event) => {
                  event.stopPropagation();
                  onChange(opt.value);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                <span className="cp-select-option-main">
                  {opt.badge && <span className="cp-select-badge">{opt.badge}</span>}
                  <span className="cp-select-option-label">{opt.label}</span>
                </span>
                {isSelected && (
                  <span className="cp-select-check">
                    <Icon name="check" size={14} />
                  </span>
                )}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </div>
  );
}

function parseRoute(hash = window.location.hash) {
  const [route, id] = hash.replace(/^#/, "").split("/");
  return {
    page: pages.includes(route) ? route : "home",
    profileId: route === "profile" && /^\d+$/.test(id || "") ? Number(id) : null,
  };
}

async function api(url, options = {}) {
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  const response = await fetch(`/api${url}`, {
    credentials: "same-origin",
    headers: { ...(isFormData ? {} : { "Content-Type": "application/json" }), ...options.headers },
    ...options,
  });
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Something went wrong.");
  return payload;
}

function Icon({ name, size = 19 }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" /></>,
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
    layers: <><path d="m12 2 9 4.5-9 4.5-9-4.5L12 2Z" /><path d="m3 12 9 4.5 9-4.5" /><path d="m3 17.5 9 4.5 9-4.5" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    arrow: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    logout: <><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    cap: <><path d="m2 10 10-5 10 5-10 5-10-5Z" /><path d="M6 12v5c3.5 3 8.5 3 12 0v-5" /><path d="M22 10v6" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></>,
    trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    bell: <><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></>,
    chart: <><path d="M3 3v18h18" /><path d="M7 15v2M12 10v7M17 6v11" /></>,
    lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
    heart: <><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" /></>,
    sidebar: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></>,
    clipboard: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 2h6v3H9z" /><path d="M9 11h6M9 15h4" /></>,
    doc: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>,
    copy: <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
    info: <><circle cx="12" cy="12" r="9" /><path d="M12 16v-4M12 8h.01" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    chevronDown: <><path d="m6 9 6 6 6-6" /></>,
    chevronLeft: <><path d="m15 18-6-6 6-6" /></>,
    folder: <><path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9l-2-3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" /></>,
    stream: <><path d="M3 9.2Q6 5.8 9 9.2T15 9.2T21 9.2" /><path d="M3 15.2Q6 11.8 9 15.2T15 15.2T21 15.2" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function App() {
  const confirm = useConfirm();
  const [user, setUser] = useState(null);
  const [courses, setCourses] = useState([]);
  const [savedCourses, setSavedCourses] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [page, setPage] = useState(() => {
    return parseRoute().page;
  });
  const [profileId, setProfileId] = useState(() => parseRoute().profileId);
  const [workspaceCourseId, setWorkspaceCourseId] = useState(null);
  const [detailCourse, setDetailCourse] = useState(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("coursepulse-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const footerBrandClicks = useRef([]);

  function toggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("coursepulse-sidebar-collapsed", String(next));
      } catch {}
      return next;
    });
  }

  const notify = useCallback((message) => {
    setNotice(message);
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const loadCourses = useCallback(async () => {
    try {
      const data = await api("/courses");
      setCourses(data.courses);
    } catch (error) {
      notify(error.message);
    }
  }, [notify]);

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    try {
      setDashboard(await api("/dashboard"));
    } catch (error) {
      notify(error.message);
    }
  }, [user, notify]);

  const loadSavedCourses = useCallback(async () => {
    if (!user) {
      setSavedCourses([]);
      return;
    }
    try {
      const data = await api("/saved-courses");
      setSavedCourses(data.courses);
    } catch (error) {
      notify(error.message);
    }
  }, [user, notify]);

  useEffect(() => {
    loadCourses();
    api("/auth/me").then(({ user: currentUser }) => setUser(currentUser)).catch(() => {});
  }, [loadCourses]);

  useEffect(() => {
    const syncPage = () => {
      const route = parseRoute();
      setPage(route.page);
      setProfileId(route.profileId);
    };
    window.addEventListener("hashchange", syncPage);
    window.addEventListener("popstate", syncPage);
    return () => {
      window.removeEventListener("hashchange", syncPage);
      window.removeEventListener("popstate", syncPage);
    };
  }, []);

  useEffect(() => {
    if (user) loadDashboard();
    else setDashboard(null);
  }, [user, loadDashboard]);

  useEffect(() => {
    loadSavedCourses();
  }, [loadSavedCourses]);

  const go = (nextPage, nextProfileId = null) => {
    const hash = nextPage === "profile" && nextProfileId ? `#profile/${nextProfileId}` : `#${nextPage}`;
    if (window.location.hash !== hash) window.history.pushState(null, "", hash);
    setPage(nextPage);
    setProfileId(nextPage === "profile" ? nextProfileId : null);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const filteredCourses = useMemo(() => courses.filter((course) => {
    return matchesCourseQuery(course, query) && (category === "All" || course.category === category);
  }), [courses, query, category]);

  async function handleAuth(form, mode) {
    setBusy(true);
    try {
      const result = await api(`/auth/${mode}`, { method: "POST", body: JSON.stringify(form) });
      setWorkspaceCourseId(null);
      setUser(result.user);
      notify(mode === "login" ? `Welcome back, ${result.user.name.split(" ")[0]}.` : "Your account is ready. Welcome to coursePulse!");
      go("classroom");
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function enroll(courseId) {
    if (!user) return go("login");
    setBusy(true);
    try {
      const result = await api(`/courses/${courseId}/enroll`, { method: "POST", body: "{}" });
      notify(result.message);
      await Promise.all([loadCourses(), loadDashboard()]);
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function drop(courseId) {
    if (!await confirm("Your submissions for this course will stay on record.", "Drop this course?")) return;
    setBusy(true);
    try {
      await api(`/courses/${courseId}/enroll`, { method: "DELETE" });
      notify("You have dropped the course.");
      await Promise.all([loadCourses(), loadDashboard()]);
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleSavedCourse(courseId) {
    if (!user) return go("login");
    const isSaved = savedCourses.some((course) => course.id === courseId);
    try {
      if (isSaved) {
        await api(`/saved-courses/${courseId}`, { method: "DELETE" });
        setSavedCourses((current) => current.filter((course) => course.id !== courseId));
        notify("Course removed from your saved list.");
      } else {
        await api(`/saved-courses/${courseId}`, { method: "POST", body: "{}" });
        const course = courses.find((item) => item.id === courseId);
        if (course) setSavedCourses((current) => [course, ...current.filter((item) => item.id !== courseId)]);
        notify("Course saved for later.");
      }
    } catch (error) {
      notify(error.message);
    }
  }

  const enrolledIds = useMemo(
    () => new Set(user?.role === "student" && dashboard?.courses ? dashboard.courses.map((course) => course.id) : []),
    [user, dashboard],
  );

  async function signOut() {
    try {
      await api("/auth/logout", { method: "POST", body: "{}" });
      setUser(null);
      setDashboard(null);
      setWorkspaceCourseId(null);
      notify("You have been signed out.");
      go("home");
    } catch (error) {
      notify(error.message);
    }
  }

  function handleFooterBrandClick() {
    const now = Date.now();
    footerBrandClicks.current = footerBrandClicks.current.filter((timestamp) => now - timestamp < 900);
    footerBrandClicks.current.push(now);
    if (footerBrandClicks.current.length >= 3) {
      footerBrandClicks.current = [];
      go("credits");
    }
  }

  const isCatalog = page === "courses";
  const navItems = [
    { id: "home", label: "Home", icon: "home", active: page === "home" },
    { id: "courses", label: "Courses", icon: "book", active: isCatalog },
    { id: "universities", label: "Universities", icon: "cap", active: page === "universities" },
    ...(user ? [
      { id: "classroom", label: "Classroom", icon: "layers", active: page === "classroom" },
      { id: "saved-courses", label: "Saved", icon: "heart", active: page === "saved-courses" },
      { id: "people", label: "People", icon: "users", active: page === "people" },
    ] : []),
    ...(user?.role === "student" ? [
      { id: "grades", label: "Grades", icon: "chart", active: page === "grades" },
    ] : []),
  ];

  return (
    <div className="app-shell">
      {mobileOpen && <div className="sidebar-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />}

      <aside className={`sidebar ${sidebarCollapsed ? "is-collapsed" : ""} ${mobileOpen ? "is-mobile-open" : ""}`} aria-label="Primary navigation">
        <div className="sidebar-header">
          <button type="button" className="brand sidebar-brand" onClick={() => { go("home"); setMobileOpen(false); }} aria-label="coursePulse home" title={sidebarCollapsed ? "coursePulse" : undefined}>
            <span className="brand-mark"><img src="/coursepulse-logo.png" alt="" /></span>
            <span className="brand-wordmark">course<span>Pulse</span></span>
          </button>
          <button
            type="button"
            className="sidebar-toggle"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Minimize sidebar"}
            title={sidebarCollapsed ? "Expand menu" : "Minimize menu"}
          >
            <Icon name="sidebar" size={17} />
          </button>
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Menu</div>
          <div className="sidebar-menu">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`sidebar-link ${item.active ? "active" : ""}`}
                onClick={() => { if (item.id === "classroom") setWorkspaceCourseId(null); go(item.id); setMobileOpen(false); }}
                title={sidebarCollapsed ? item.label : undefined}
                aria-label={item.label}
              >
                <span className="sidebar-link-icon"><Icon name={item.icon} size={19} /></span>
                <span className="sidebar-link-label">{item.label}</span>
              </button>
            ))}
          </div>
        </nav>

        <div className="sidebar-footer">
          {user ? (
            <>
              <NotificationsMenu
                key={user.id}
                notify={notify}
                onOpenCourse={(courseId) => {
                  setWorkspaceCourseId(courseId);
                  go("classroom");
                  setMobileOpen(false);
                }}
              />
              <button
                type="button"
                className={`sidebar-link sidebar-profile-btn ${page === "profile" ? "active" : ""}`}
                onClick={() => { go("profile"); setMobileOpen(false); }}
                aria-label={`View ${user.name}'s profile`}
                title={sidebarCollapsed ? `${user.name} (${user.role})` : undefined}
              >
                <span className="sidebar-link-icon"><span className="avatar">{initials(user.name)}</span></span>
                <span className="sidebar-link-label">
                  <span className="sidebar-user-name">{user.name.split(" ")[0]}</span>
                  <span className="sidebar-user-role">{user.role}</span>
                </span>
              </button>
              <button
                type="button"
                className="sidebar-link"
                onClick={() => { signOut(); setMobileOpen(false); }}
                title={sidebarCollapsed ? "Sign out" : undefined}
                aria-label="Sign out"
              >
                <span className="sidebar-link-icon"><Icon name="logout" size={18} /></span>
                <span className="sidebar-link-label">Sign out</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`sidebar-link ${page === "login" ? "active" : ""}`}
                onClick={() => { go("login"); setMobileOpen(false); }}
                title={sidebarCollapsed ? "Sign in" : undefined}
                aria-label="Sign in"
              >
                <span className="sidebar-link-icon"><Icon name="user" size={18} /></span>
                <span className="sidebar-link-label">Sign in</span>
              </button>
              <button
                type="button"
                className={`sidebar-link sidebar-link-primary ${page === "register" ? "active" : ""}`}
                onClick={() => { go("register"); setMobileOpen(false); }}
                title={sidebarCollapsed ? "Create account" : undefined}
                aria-label="Create account"
              >
                <span className="sidebar-link-icon"><Icon name="plus" size={18} /></span>
                <span className="sidebar-link-label">Create account</span>
              </button>
            </>
          )}
        </div>
      </aside>

      <div className="app-main">
        <header className="mobile-bar">
          <button type="button" className="mobile-toggle" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <Icon name="menu" size={20} />
          </button>
          <button type="button" className="brand" onClick={() => go("home")} aria-label="coursePulse home">
            <span className="brand-mark"><img src="/coursepulse-logo.png" alt="" /></span>
            <span>course<span>Pulse</span></span>
          </button>
        </header>

        <main>
          {page === "home" && <HomePage go={go} courses={courses} user={user} />}
          {page === "universities" && <UniversitiesPage go={go} />}
          {page === "credits" && <CreditsPage go={go} />}
          {page === "courses" && (
            <CoursesPage courses={filteredCourses} allCourses={courses} query={query} setQuery={setQuery}
              category={category} setCategory={setCategory} onEnroll={enroll} busy={busy} user={user} go={go}
              enrolledIds={enrolledIds} onDetails={setDetailCourse} savedCourses={savedCourses}
              onToggleSaved={toggleSavedCourse} notify={notify}
              onOpenWorkspace={(courseId) => { setWorkspaceCourseId(courseId); go("classroom"); }}
              onCourseCreated={async () => { await Promise.all([loadCourses(), loadDashboard()]); }} />
          )}
          {page === "saved-courses" && user && <SavedCoursesPage courses={savedCourses} user={user} go={go}
            onEnroll={enroll} busy={busy} onDetails={setDetailCourse} onToggleSaved={toggleSavedCourse}
            onOpenWorkspace={(courseId) => { setWorkspaceCourseId(courseId); go("classroom"); }}
            enrolledIds={enrolledIds} />}
          {page === "saved-courses" && !user && <AuthPage mode="login" onSubmit={handleAuth} busy={busy} go={go} />}
          {page === "people" && user && <PeoplePage go={go} />}
          {page === "people" && !user && <AuthPage mode="login" onSubmit={handleAuth} busy={busy} go={go} />}
          {page === "profile" && user && <ProfilePage key={profileId || user.id} user={user} targetId={profileId || user.id} setUser={setUser} notify={notify} go={go} />}
          {page === "grades" && user?.role === "student" && <GradesPage notify={notify} go={go} />}
          {page === "grades" && user && user.role !== "student" && (
            <section className="page-width gclass-classes-page">
              <div className="empty-state">
                <span className="empty-icon"><Icon name="chart" size={24} /></span>
                <h3>Class Gradebooks Live in Classroom</h3>
                <p>The student grades summary page is only for enrolled learners. Open Classroom to review and manage class gradebooks.</p>
                <button type="button" className="button button-primary" onClick={() => go("classroom")}>Open Classroom</button>
              </div>
            </section>
          )}
          {(page === "profile" || page === "grades") && !user && <AuthPage mode="login" onSubmit={handleAuth} busy={busy} go={go} />}
          {page === "login" && <AuthPage mode="login" onSubmit={handleAuth} busy={busy} go={go} />}
          {page === "register" && <AuthPage mode="register" onSubmit={handleAuth} busy={busy} go={go} />}
          {page === "classroom" && user && (
            <ClassroomWorkspace
              user={user}
              courses={dashboard?.courses || []}
              dashboardAssignments={dashboard?.assignments || []}
              selectedCourseId={workspaceCourseId}
              onSelectCourse={setWorkspaceCourseId}
              notify={notify}
              go={go}
              onRefreshDashboard={loadDashboard}
            />
          )}
          {page === "classroom" && !user && <AuthPage mode="login" onSubmit={handleAuth} busy={busy} go={go} />}
        </main>

        <footer className="footer">
          <button type="button" className="footer-brand" onClick={handleFooterBrandClick} aria-label="coursePulse">
            <span className="brand-mark"><img src="/coursepulse-logo.png" alt="" /></span>
            <strong>course<span>Pulse</span></strong>
          </button>
          <span>Academic Course Portal</span>
          <span>© {new Date().getFullYear()} coursePulse</span>
        </footer>
      </div>
      {detailCourse && (
        <CourseDetailModal course={detailCourse} user={user} enrolled={enrolledIds.has(detailCourse.id)} busy={busy}
          onClose={() => setDetailCourse(null)} go={go}
          onEnroll={async (id) => { await enroll(id); }} onDrop={async (id) => { await drop(id); }} />
      )}
      {notice && <div className="toast" role="status"><span className="toast-check"><Icon name="check" size={15} /></span>{notice}</div>}
    </div>
  );
}

function UniversitiesPage({ go }) {
  return (
    <section className="universities-page page-width">
      <div className="university-card">
        <span className="university-emblem"><Icon name="cap" size={27} /></span>
        <h1>For Universities</h1>
        <p>Multi-department course catalogs, instructor rosters, and student enrollment management in one portal.</p>
        <div className="university-status"><span className="status-indicator" /> Institutional tools</div>
        <p className="university-note">Use the course catalog and workspace to manage sections, assignments, and grades.</p>
        <button className="button button-primary button-large" onClick={() => go("courses")}>Browse catalog <Icon name="arrow" size={18} /></button>
      </div>
    </section>
  );
}

function CreditsPage({ go }) {
  const [stickersOpen, setStickersOpen] = useState(false);
  const [tanvirOpen, setTanvirOpen] = useState(false);
  const taheraClicks = useRef([]);
  const tanvirClicks = useRef([]);

  useEffect(() => {
    if (!stickersOpen && !tanvirOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setStickersOpen(false);
        setTanvirOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stickersOpen, tanvirOpen]);

  function handleTaheraClick() {
    const now = Date.now();
    taheraClicks.current = taheraClicks.current.filter((timestamp) => now - timestamp < 1200);
    taheraClicks.current.push(now);
    if (taheraClicks.current.length >= 5) {
      taheraClicks.current = [];
      setStickersOpen(true);
    }
  }

  function handleTanvirClick() {
    const now = Date.now();
    tanvirClicks.current = tanvirClicks.current.filter((timestamp) => now - timestamp < 1200);
    tanvirClicks.current.push(now);
    if (tanvirClicks.current.length >= 5) {
      tanvirClicks.current = [];
      setTanvirOpen(true);
    }
  }

  return (
    <section className="credits-page page-width">
      <div className="credits-card">
        <img className="credits-logo" src="/coursepulse-logo.png" alt="coursePulse logo" />
        <h1>Credits</h1>
        <div className="credits-people">
          <article className="credits-person">
            <span className="credits-initials">TR</span>
            <h2><button type="button" className="sticker-trigger" onClick={handleTanvirClick}>Tanvir Rahman Rahi</button></h2>
            <p>242-112-011</p>
          </article>
          <article className="credits-person">
            <span className="credits-initials">MT</span>
            <h2><button type="button" className="sticker-trigger" onClick={handleTaheraClick}>Mst Tahera Begum Tahi</button></h2>
            <p>242-112-019</p>
          </article>
        </div>
        <button className="button button-primary button-large" onClick={() => go("home")}>Back to coursePulse <Icon name="arrow" size={18} /></button>
      </div>
      {stickersOpen && <div className="sticker-backdrop" onClick={() => setStickersOpen(false)}>
        <section className="sticker-gallery" role="dialog" aria-modal="true" aria-labelledby="sticker-title" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="sticker-close" onClick={() => setStickersOpen(false)} aria-label="Close stickers">×</button>
          <h2 id="sticker-title">you found it xD</h2>
          <div className="sticker-grid">
            <img src="/stickers/tahera-singing.png" alt="Tahera singing sticker" />
            <img src="/stickers/portrait-sticker.png" alt="Portrait sticker" />
            <img src="/stickers/tanvir-standing.png" alt="Tanvir standing sticker" />
            <img src="/stickers/portrait-sticker-two.png" alt="Portrait sticker" />
          </div>
        </section>
      </div>}
      {tanvirOpen && <div className="sticker-backdrop" onClick={() => setTanvirOpen(false)}>
        <section className="sticker-gallery" role="dialog" aria-modal="true" aria-labelledby="tanvir-sticker-title" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="sticker-close" onClick={() => setTanvirOpen(false)} aria-label="Close easter egg">×</button>
          <h2 id="tanvir-sticker-title">you found it xD</h2>
          <div className="sticker-grid two-column">
            <img src="/stickers/tanvir-egg-1.jpg" alt="Easter egg photo 1" />
            <img src="/stickers/tanvir-egg-2.jpg" alt="Easter egg photo 2" />
          </div>
        </section>
      </div>}
    </section>
  );
}

function HomePage({ go, courses, user }) {
  const categoryCount = new Set(courses.map((c) => c.category)).size;
  return (
    <>
      <section className="hero page-width">
        <div className="hero-copy">
          <h1>University course<br /><span>management.</span></h1>
          <p className="hero-description">Browse the course catalog, manage enrollments, submit assignments, and track grades in one structured workspace.</p>
          <div className="hero-actions">
            <button className="button button-primary button-large" onClick={() => go("courses")}>Browse catalog <Icon name="arrow" size={18} /></button>
            {user
              ? <button className="button button-outline button-large" onClick={() => go("classroom")}>Open classroom <Icon name="arrow" size={17} /></button>
              : <button className="button button-outline button-large" onClick={() => go("register")}>Create account</button>}
          </div>
        </div>
        <aside className="hero-summary" aria-label="Portal summary">
          <div className="hero-summary-header">
            <span>ACADEMIC PORTAL</span>
            <span>{courses.length} Courses</span>
          </div>
          <div className="hero-summary-grid">
            <div className="hero-summary-item">
              <strong>{courses.length}</strong>
              <span>Active courses</span>
            </div>
            <div className="hero-summary-item">
              <strong>{categoryCount || 4}</strong>
              <span>Departments</span>
            </div>
          </div>
          <div className="hero-summary-list">
            <button type="button" className="hero-summary-link" onClick={() => go("courses")}>
              <span><Icon name="book" size={16} /> Course Catalog</span>
              <Icon name="arrow" size={15} />
            </button>
            <button type="button" className="hero-summary-link" onClick={() => go(user ? "classroom" : "login")}>
              <span><Icon name="clock" size={16} /> {user ? "Open Classroom" : "Student & Instructor Sign In"}</span>
              <Icon name="arrow" size={15} />
            </button>
          </div>
        </aside>
      </section>
      <section className="features-section page-width">
        <div className="section-heading">
          <div><h2>Built for coursework</h2></div>
          <p>Core tools for students, instructors, and academic administrators.</p>
        </div>
        <div className="feature-grid">
          <article className="feature-card">
            <span className="feature-icon"><Icon name="grid" size={20} /></span>
            <h3>Course Catalog</h3>
            <p>Search courses by code, title, or department and enroll with real-time seat availability.</p>
            <button onClick={() => go("courses")}>View catalog <Icon name="arrow" size={15} /></button>
          </article>
          <article className="feature-card">
            <span className="feature-icon"><Icon name="clock" size={20} /></span>
            <h3>Assignments &amp; Grading</h3>
            <p>Submit coursework with file attachments, review due dates, and view instructor feedback.</p>
          </article>
          <article className="feature-card">
            <span className="feature-icon"><Icon name="users" size={20} /></span>
            <h3>Rosters &amp; Announcements</h3>
            <p>Instructors can manage class rosters, post course updates, and grade submissions directly.</p>
          </article>
        </div>
      </section>
      <section className="popular-section page-width">
        <div className="section-heading compact">
          <div><h2>Featured Courses</h2></div>
          <button className="text-link" onClick={() => go("courses")}>All courses <Icon name="arrow" size={16} /></button>
        </div>
        <div className="course-grid home-course-grid">{courses.slice(0, 3).map((course) => <CourseCard key={course.id} course={course} compact onEnroll={() => go("courses")} user={null} />)}</div>
      </section>
    </>
  );
}

function CoursesPage({ courses, allCourses, query, setQuery, category, setCategory, onEnroll, busy, user, go, enrolledIds, onDetails, savedCourses, onToggleSaved, notify, onCourseCreated, onOpenWorkspace }) {
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [courseForm, setCourseForm] = useState({ code: "", title: "", description: "", category: "Development", level: "Beginner", credits: 3, capacity: 30 });
  const canCreate = user?.role === "instructor" || user?.role === "admin";
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === "Escape" && showCreate) {
        setShowCreate(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCreate]);

  async function handleCreateCourse(event) {
    event.preventDefault();
    setCreating(true);
    try {
      await api("/courses", { method: "POST", body: JSON.stringify(courseForm) });
      notify?.("Course published to catalog.");
      setShowCreate(false);
      setCourseForm({ code: "", title: "", description: "", category: "Development", level: "Beginner", credits: 3, capacity: 30 });
      await onCourseCreated?.();
    } catch (error) {
      notify?.(error.message);
    } finally {
      setCreating(false);
    }
  }

  return (
    <section className="catalog-page page-width">
      <div className="catalog-intro">
        <h1>Course <span>Catalog</span></h1>

        <p>Browse available courses by code, title, or department.</p>

        <div className="catalog-stats"><span><strong>{allCourses.length.toString().padStart(2, "0")}</strong> available courses</span><i /><span><strong>04</strong> departments</span></div>
      </div>
      <div className="catalog-toolbar">
        <div className="search-wrap">
          <Icon name="search" size={19} />
          <input
            ref={searchInputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by course code (e.g. CSE221), title, or topic..."
            aria-label="Search courses by code, title, or topic"
          />
          {query && (
            <button type="button" className="search-clear" onClick={() => setQuery("")} aria-label="Clear search">
              <Icon name="close" size={14} />
            </button>
          )}
          <kbd>⌘ K</kbd>
        </div>
        <span className="result-count">{courses.length} {courses.length === 1 ? "course" : "courses"}</span>
        {canCreate && (
          <button type="button" className="button button-primary" onClick={() => setShowCreate(true)}>
            <Icon name="plus" size={17} /> Create a course
          </button>
        )}
      </div>
      <div className="category-pills" role="group" aria-label="Filter courses by category">
        {categories.map((item) => <button key={item} className={category === item ? "category-pill selected" : "category-pill"} onClick={() => setCategory(item)}>{item}</button>)}
      </div>
      {courses.length > 0 ? (
        <div className="course-grid">{courses.map((course) => <CourseCard key={course.id} course={course} onEnroll={onEnroll} busy={busy} user={user} go={go} enrolled={enrolledIds?.has(course.id)} onDetails={onDetails} saved={savedCourses.some((saved) => saved.id === course.id)} onToggleSaved={onToggleSaved} onOpenWorkspace={onOpenWorkspace} />)}</div>
      ) : <div className="empty-state"><span className="empty-icon"><Icon name="search" size={24} /></span><h3>No courses found</h3><p>Try a different search or choose another category.</p><button className="button button-outline" onClick={() => { setQuery(""); setCategory("All"); }}>Clear filters</button></div>}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <form className="modal-card" role="dialog" aria-modal="true" aria-label="Create a course" onSubmit={handleCreateCourse} onClick={(event) => event.stopPropagation()}>
            <button type="button" className="modal-close" onClick={() => setShowCreate(false)} aria-label="Close"><Icon name="close" /></button>
            <span className="modal-kicker">Course catalog</span>
            <h2>Create a course</h2>
            <div className="form-grid-2">
              <label>Course code<input required placeholder="CSE310" value={courseForm.code} onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value })} /></label>
              <label>Category<DropdownSelect ariaLabel="Category" value={courseForm.category} onChange={(val) => setCourseForm({ ...courseForm, category: val })} options={categories.slice(1)} /></label>
            </div>
            <label>Course title<input required placeholder="Distributed Systems" value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} /></label>
            <div className="form-grid-2">
              <label>Level<DropdownSelect ariaLabel="Level" value={courseForm.level} onChange={(val) => setCourseForm({ ...courseForm, level: val })} options={["Beginner", "Intermediate", "Advanced"]} /></label>
              <label>Credits<input type="number" min="1" max="6" required value={courseForm.credits} onChange={(e) => setCourseForm({ ...courseForm, credits: Number(e.target.value) })} /></label>
            </div>
            <label>Capacity<input type="number" min="1" max="500" required value={courseForm.capacity} onChange={(e) => setCourseForm({ ...courseForm, capacity: Number(e.target.value) })} /></label>
            <label>Description<textarea required rows={3} placeholder="What will students learn?" value={courseForm.description} onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })} /></label>
            <button className="button button-primary button-large" disabled={creating}>{creating ? "Publishing…" : "Publish course"} <Icon name="arrow" size={16} /></button>
          </form>
        </div>
      )}
    </section>
  );
}

function SavedCoursesPage({ courses, user, go, onEnroll, busy, onDetails, onToggleSaved, enrolledIds, onOpenWorkspace }) {
  return (
    <section className="catalog-page page-width">
      <div className="catalog-intro">
        <h1>Saved <span>Courses</span></h1>

        <p>Courses you bookmarked for enrollment.</p>
      </div>
      {courses.length ? (
        <div className="course-grid saved-course-grid">{courses.map((course) => <CourseCard key={course.id} course={course} onEnroll={onEnroll}
          busy={busy} user={user} go={go} enrolled={enrolledIds.has(course.id)} onDetails={onDetails} saved
          onToggleSaved={onToggleSaved} onOpenWorkspace={onOpenWorkspace} />)}</div>
      ) : <div className="empty-state"><span className="empty-icon"><Icon name="heart" size={24} /></span>
        <h3>No saved courses yet</h3><p>Save courses from the catalog to keep your options in one place.</p>
        <button className="button button-outline" onClick={() => go("courses")}>Explore courses</button></div>}
    </section>
  );
}

function CourseCard({ course, onEnroll, busy, user, go, compact = false, enrolled = false, onDetails, saved = false, onToggleSaved, onOpenWorkspace }) {
  const full = course.enrolled_count >= course.capacity;
  const teachesCourse = user?.role === "instructor" && course.instructor_id === user.id;
  const canOpenWorkspace = user?.role === "admin" || teachesCourse || (user?.role === "student" && enrolled);
  let label = "Get started";
  if (user?.role === "student") label = enrolled ? "Open class" : full ? "Course full" : "Enroll";
  else if (user?.role === "admin" || teachesCourse) label = "Open class";
  else if (user?.role === "instructor") label = "View details";
  const handleClick = () => {
    if (!user) return onEnroll(course.id);
    if (canOpenWorkspace) return onOpenWorkspace ? onOpenWorkspace(course.id) : go?.("classroom");
    if (user.role === "instructor" && onDetails) return onDetails(course);
    onEnroll(course.id);
  };
  const theme = getClassTheme();
  const teacherName = course.instructor_name || "CoursePulse Faculty";
  return (
    <article
      className={`gclass-card course-catalog-card ${compact ? "course-card-compact" : ""}`}
      style={{ "--gclass-color": theme.bg, "--gclass-tint": theme.tint }}
    >
      <div className="gclass-card-banner" style={{ backgroundColor: theme.bg }}>
        <ClassroomBannerArtwork category={course.category} />
        <button
          type="button"
          className="gclass-card-title"
          onClick={() => (!compact && onDetails ? onDetails(course) : handleClick())}
        >
          <h2>{course.title}</h2>
          <span>{course.code} · {course.category}</span>
        </button>
        <span className="gclass-card-teacher">{teacherName}</span>
        <span className="gclass-card-avatar" aria-hidden="true">{initials(teacherName)}</span>
      </div>
      <div className="gclass-card-body course-catalog-body">
        <p className="course-catalog-desc">{course.description}</p>
        <div className="course-catalog-meta">
          <span>{course.level} · {course.credits} credits</span>
          {!compact && (
            <span className={enrolled ? "status-pill status-done" : full ? "status-pill status-full" : "course-seats-text"}>
              {enrolled ? "Enrolled" : `${course.enrolled_count}/${course.capacity} seats`}
            </span>
          )}
        </div>
      </div>
      <div className="gclass-card-footer">
        {!compact && user && onToggleSaved && (
          <button
            type="button"
            className={`gclass-icon-btn ${saved ? "is-saved" : ""}`}
            aria-pressed={saved}
            title={saved ? "Remove from saved courses" : "Save course"}
            aria-label={saved ? `Remove ${course.title} from saved courses` : `Save ${course.title}`}
            onClick={() => onToggleSaved(course.id)}
          >
            <Icon name="heart" size={17} />
          </button>
        )}
        {!compact && onDetails && (
          <button
            type="button"
            className="gclass-icon-btn"
            title="View course details"
            aria-label={`View details for ${course.title}`}
            onClick={() => onDetails(course)}
          >
            <Icon name="info" size={17} />
          </button>
        )}
        <button
          type="button"
          className="gclass-card-open-link"
          onClick={handleClick}
          disabled={busy || (user?.role === "student" && !enrolled && full)}
        >
          {label} <Icon name={enrolled ? "check" : "arrow"} size={15} />
        </button>
      </div>
    </article>
  );
}

function AuthPage({ mode, onSubmit, busy, go }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const register = mode === "register";
  function submit(event) {
    event.preventDefault();
    onSubmit(register ? { name, email, password } : { email, password }, register ? "register" : "login");
  }
  return (
    <section className="auth-page page-width">
      <div className="auth-art">
        <div className="auth-art-copy"><h2>Course<br /><i>Portal</i></h2><p>Enroll in courses, submit assignments, and review grades in one workspace.</p></div>
        <div className="auth-art-bottom"><span>COURSEPULSE / ACADEMIC PORTAL</span></div>
      </div>
      <div className="auth-form-side">
        <div className="auth-form-wrap">
          <h1>{register ? "Create account" : "Sign in"}</h1>
          <p className="auth-subtitle">{register ? "Register a new student account." : "Sign in with your account credentials."}</p>
          <form onSubmit={submit} className="auth-form">
            {register && <label>Your name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" minLength="2" maxLength="80" required placeholder="Alex Morgan" /></label>}
            <label>Email address<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" autoComplete="email" required placeholder="you@example.com" /></label>
            <label>Password<input value={password} onChange={(event) => setPassword(event.target.value)} type="password" autoComplete={register ? "new-password" : "current-password"} minLength="8" required placeholder="At least 8 characters" /></label>
            <button className="button button-primary button-large auth-submit" disabled={busy}>{busy ? "One moment..." : register ? "Create your account" : "Sign in"} <Icon name="arrow" size={17} /></button>
          </form>
          <div className="auth-switch">{register ? "Already have an account?" : "New to coursePulse?"} <button onClick={() => go(register ? "login" : "register")}>{register ? "Sign in" : "Create an account"}</button></div>
          {!register && <div className="demo-note"><strong>Demo accounts</strong><span>Demo student: student1@mail.com</span><span>Demo teacher: teacher1@mail.com</span><span>Administrator: admin@mail.com</span><span>Password: 12345678</span></div>}
          <p className="auth-terms">Use your institutional or personal account to access coursePulse.</p>
        </div>
      </div>
    </section>
  );
}

function Dashboard({ user, data, onRefresh, notify, go, onDrop, onDetails, onOpenClassroom }) {
  if (!data) return <section className="dashboard-page page-width"><div className="loading-card">Loading workspace…</div></section>;
  const firstName = user.name.split(" ")[0];
  if (user.role === "student") return <StudentDashboard user={user} firstName={firstName} data={data} onRefresh={onRefresh} notify={notify} go={go} onDrop={onDrop} onDetails={onDetails} onOpenClassroom={onOpenClassroom} />;
  if (user.role === "admin") return <AdminDashboard user={user} firstName={firstName} data={data} go={go} notify={notify} onRefresh={onRefresh} />;
  return <InstructorDashboard user={user} firstName={firstName} data={data} onRefresh={onRefresh} notify={notify} go={go} onOpenClassroom={onOpenClassroom} />;
}

function StudentDashboard({ user, firstName, data, onRefresh, notify, go, onDrop, onDetails, onOpenClassroom }) {
  const confirm = useConfirm();
  const [selectedAssignment, setSelectedAssignment] = useState(null);
  const [submission, setSubmission] = useState("");
  const [submissionFile, setSubmissionFile] = useState(null);
  const [busy, setBusy] = useState(false);
  async function withdrawSubmission(item) {
    if (!await confirm("Your ungraded work and any attached file will be removed.", "Unsubmit this assignment?")) return;
    setBusy(true);
    try {
      const result = await api(`/assignments/${item.id}/submissions`, { method: "DELETE" });
      notify(result.message);
      await onRefresh();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }
  async function submitWork(event) {
    event.preventDefault();
    if (submission.trim().length < 5 && !submissionFile) {
      notify("Write at least 5 characters or choose a file to submit.");
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("content", submission);
      if (submissionFile) body.append("file", submissionFile);
      await api(`/assignments/${selectedAssignment.id}/submissions`, { method: "POST", body });
      notify("Your work has been submitted.");
      setSelectedAssignment(null);
      setSubmission("");
      setSubmissionFile(null);
      await onRefresh();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }
  return (
    <section className="dashboard-page page-width">
      <div className="dashboard-welcome"><div><h1>Welcome, <span>{firstName}</span></h1><p>Enrolled courses and upcoming assignment deadlines.</p></div><button className="button button-primary" onClick={() => go("courses")}>Find a course <Icon name="arrow" size={16} /></button></div>
      <div className="dashboard-stats">
        <StatCard label="My courses" value={data.courses.length} icon="book" tint="stat-lilac" />
        <StatCard label="Upcoming work" value={data.assignments.filter((item) => item.grade === null && !item.submitted_at).length} icon="clock" tint="stat-peach" />
        <StatCard label="Work reviewed" value={data.assignments.filter((item) => item.grade !== null).length} icon="check" tint="stat-green" />
      </div>
      <div className="dashboard-columns">
        <section className="dashboard-panel"><div className="panel-heading"><div><h2>My courses</h2></div><button className="text-link" onClick={() => go("courses")}>Explore more <Icon name="arrow" size={15} /></button></div>
          {data.courses.length ? <div className="my-course-list">{data.courses.map((course, index) => <div className="my-course-row" key={course.id}><div className={`my-course-index index-${index % 3}`}><Icon name="book" size={18} /></div><div className="my-course-info"><strong>{course.title}</strong><span>{course.code} · {course.instructor_name} · {course.credits} credits</span></div><span className="row-badge">{course.assignment_count} tasks</span><div className="row-actions"><button className="text-link" onClick={() => onOpenClassroom?.(course.id)}>Classroom</button><button className="text-link" onClick={() => onDetails(course)}>Details</button><button className="text-link danger-link" onClick={() => onDrop(course.id)}>Drop</button></div></div>)}</div> : <EmptyPanel title="No enrolled courses." action="Explore courses" onClick={() => go("courses")} />}
        </section>
        <section className="dashboard-panel"><div className="panel-heading"><div><h2>Upcoming work</h2></div><Icon name="clock" size={18} /></div>
          {data.assignments.length ? <div className="assignment-list">{data.assignments.map((item) => <div className="assignment-row" key={item.id}><span className="assignment-date"><strong>{new Date(item.due_date).toLocaleDateString("en", { day: "2-digit" })}</strong><small>{new Date(item.due_date).toLocaleDateString("en", { month: "short" })}</small></span><div className="assignment-info"><strong>{item.title}</strong><span>{item.course_title} · {item.max_points} points</span></div><div className="assignment-action">{item.grade !== null ? <span className="status-pill status-done">Graded · {item.grade}</span> : item.submitted_at ? <div className="submission-status"><span className="status-pill status-done">Submitted</span><button type="button" className="text-link danger-link" disabled={busy} onClick={() => withdrawSubmission(item)}>Unsubmit</button></div> : <button className="text-link" onClick={() => setSelectedAssignment(item)}>Submit <Icon name="arrow" size={14} /></button>}</div></div>)}</div> : <EmptyPanel title="No upcoming assignments." description="New assignments will show up here." />}
        </section>
      </div>
      <AnnouncementFeed />
      {selectedAssignment && <div className="modal-backdrop" onClick={() => setSelectedAssignment(null)}><form className="modal-card" onSubmit={submitWork} onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" onClick={() => setSelectedAssignment(null)}><Icon name="close" /></button><span className="modal-kicker">Assignment submission</span><h2>{selectedAssignment.title}</h2><p>{selectedAssignment.course_title} · Due {new Date(selectedAssignment.due_date).toLocaleDateString()}</p><label>Your submission<textarea value={submission} onChange={(event) => setSubmission(event.target.value)} maxLength="10000" placeholder="Share your work or paste a link (optional if you attach a file)..." /></label><label className="upload-field">Attach a file<input type="file" accept=".pdf,.doc,.docx,.odt,.rtf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp" onChange={(event) => setSubmissionFile(event.target.files?.[0] || null)} /><small>PDF, Word, text, CSV, or image · up to 10 MB</small></label>{submissionFile && <div className="selected-file"><Icon name="check" size={15} /><span>{submissionFile.name}</span><small>{(submissionFile.size / (1024 * 1024)).toFixed(2)} MB</small><button type="button" className="text-link" onClick={() => setSubmissionFile(null)}>Remove</button></div>}<button className="button button-primary button-large" disabled={busy}>{busy ? "Submitting…" : "Submit assignment"} <Icon name="arrow" size={16} /></button></form></div>}
    </section>
  );
}

function InstructorDashboard({ user, firstName, data, onRefresh, notify, go, onOpenClassroom }) {
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [assignmentCourse, setAssignmentCourse] = useState(null);
  const [reviewCourse, setReviewCourse] = useState(null);
  const [reviewAssignment, setReviewAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [manageCourse, setManageCourse] = useState(null);
  const [busy, setBusy] = useState(false);
  const [courseForm, setCourseForm] = useState({ code: "", title: "", description: "", category: "Development", level: "Beginner", credits: 3, capacity: 40 });
  const [assignmentForm, setAssignmentForm] = useState({ title: "", description: "", dueDate: "", maxPoints: 100 });
  async function createCourse(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/courses", { method: "POST", body: JSON.stringify(courseForm) });
      notify("Your course is live.");
      setShowCourseForm(false);
      setCourseForm({ code: "", title: "", description: "", category: "Development", level: "Beginner", credits: 3, capacity: 40 });
      await onRefresh();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }
  async function createAssignment(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(`/courses/${assignmentCourse.id}/assignments`, { method: "POST", body: JSON.stringify(assignmentForm) });
      notify("Assignment published.");
      setAssignmentCourse(null);
      setAssignmentForm({ title: "", description: "", dueDate: "", maxPoints: 100 });
      await onRefresh();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }
  async function reviewWork(course, assignment = null) {
    setBusy(true);
    try {
      const result = await api(`/courses/${course.id}/submissions`);
      setSubmissions(result.submissions);
      setReviewCourse(course);
      setReviewAssignment(assignment);
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }
  async function gradeWork(submissionId, grade, feedback) {
    try {
      await api(`/submissions/${submissionId}/grade`, { method: "PATCH", body: JSON.stringify({ grade, feedback }) });
      notify("Grade saved.");
      await reviewWork(reviewCourse, reviewAssignment);
    } catch (error) { notify(error.message); }
  }
  return (
    <section className="dashboard-page page-width">
      <div className="dashboard-welcome"><div><h1>Instructor Dashboard, <span>{firstName}</span></h1><p>Manage courses, assignments, and student submissions.</p></div><button className="button button-primary" onClick={() => setShowCourseForm(true)}><Icon name="plus" size={17} /> Create a course</button></div>
      <div className="dashboard-stats"><StatCard label="Courses you teach" value={data.courses.length} icon="book" tint="stat-lilac" /><StatCard label="Unique learners" value={data.learner_count} icon="users" tint="stat-green" /><StatCard label="Active assignments" value={data.assignments.length} icon="clock" tint="stat-peach" /></div>
      <div className="dashboard-columns instructor-columns">
        <section className="dashboard-panel"><div className="panel-heading"><div><h2>Courses</h2></div><span className="row-badge">{data.courses.length} total</span></div>
          {data.courses.length ? <div className="my-course-list">{data.courses.map((course, index) => <div className="my-course-row instructor-row" key={course.id}><div className={`my-course-index index-${index % 3}`}><Icon name="book" size={18} /></div><div className="my-course-info"><strong>{course.title}</strong><span>{course.code} · {course.enrolled_count} learners</span></div><div className="row-actions"><button className="text-link" onClick={() => onOpenClassroom?.(course.id)}>Classroom</button><button className="text-link" onClick={() => setManageCourse(course)}>Manage</button><button className="text-link" onClick={() => reviewWork(course)}>Review work</button><button className="text-link" onClick={() => setAssignmentCourse(course)}>New assignment <Icon name="plus" size={14} /></button></div></div>)}</div> : <EmptyPanel title="Ready to teach something?" action="Create a course" onClick={() => setShowCourseForm(true)} />}
        </section>
        <section className="dashboard-panel"><div className="panel-heading"><div><h2>Assignments</h2></div><Icon name="clock" size={18} /></div>
          {data.assignments.length ? <div className="assignment-list">{data.assignments.map((item) => <button type="button" className="assignment-row assignment-review-row" key={item.id} onClick={() => reviewWork({ id: item.course_id, code: item.code, title: item.course_title }, item)} disabled={busy} aria-label={`Review ${item.title}, ${item.submission_count} turned in`}><span className="assignment-date"><strong>{new Date(item.due_date).toLocaleDateString("en", { day: "2-digit" })}</strong><small>{new Date(item.due_date).toLocaleDateString("en", { month: "short" })}</small></span><span className="assignment-info"><strong>{item.title}</strong><span>{item.course_title}</span></span><span className="assignment-review-action"><span className="status-pill">{item.submission_count} turned in</span><span className="assignment-review-link">Review <Icon name="arrow" size={13} /></span></span></button>)}</div> : <EmptyPanel title="No assignments just yet." description="Create one from any of your courses." />}
        </section>
      </div>
      {showCourseForm && <div className="modal-backdrop" onClick={() => setShowCourseForm(false)}><form className="modal-card modal-wide" onSubmit={createCourse} onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" onClick={() => setShowCourseForm(false)}><Icon name="close" /></button><span className="modal-kicker">New course</span><h2>Create a course</h2><div className="form-grid"><label>Course code<input value={courseForm.code} onChange={(event) => setCourseForm({ ...courseForm, code: event.target.value })} required maxLength="12" placeholder="CS240" /></label><label>Course title<input value={courseForm.title} onChange={(event) => setCourseForm({ ...courseForm, title: event.target.value })} required maxLength="100" placeholder="Creative coding" /></label><label>Category<DropdownSelect ariaLabel="Category" value={courseForm.category} onChange={(val) => setCourseForm({ ...courseForm, category: val })} options={categories.slice(1)} /></label><label>Level<DropdownSelect ariaLabel="Level" value={courseForm.level} onChange={(val) => setCourseForm({ ...courseForm, level: val })} options={["Beginner", "Intermediate", "Advanced"]} /></label><label>Credits<input type="number" min="1" max="12" value={courseForm.credits} onChange={(event) => setCourseForm({ ...courseForm, credits: event.target.value })} required /></label><label>Capacity<input type="number" min="1" max="500" value={courseForm.capacity} onChange={(event) => setCourseForm({ ...courseForm, capacity: event.target.value })} required /></label><label className="full-field">Description<textarea value={courseForm.description} onChange={(event) => setCourseForm({ ...courseForm, description: event.target.value })} required maxLength="1200" placeholder="What will learners explore?" /></label></div><button className="button button-primary button-large" disabled={busy}>{busy ? "Creating…" : "Create course"} <Icon name="arrow" size={16} /></button></form></div>}
      {assignmentCourse && <div className="modal-backdrop" onClick={() => setAssignmentCourse(null)}><form className="modal-card" onSubmit={createAssignment} onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" onClick={() => setAssignmentCourse(null)}><Icon name="close" /></button><span className="modal-kicker">{assignmentCourse.code} · {assignmentCourse.title}</span><h2>New assignment</h2><label>Assignment title<input value={assignmentForm.title} onChange={(event) => setAssignmentForm({ ...assignmentForm, title: event.target.value })} required /></label><label>Instructions<textarea value={assignmentForm.description} onChange={(event) => setAssignmentForm({ ...assignmentForm, description: event.target.value })} required /></label><div className="form-grid"><label>Due date<input type="datetime-local" value={assignmentForm.dueDate} onChange={(event) => setAssignmentForm({ ...assignmentForm, dueDate: event.target.value })} required /></label><label>Max points<input type="number" min="1" max="1000" value={assignmentForm.maxPoints} onChange={(event) => setAssignmentForm({ ...assignmentForm, maxPoints: event.target.value })} required /></label></div><button className="button button-primary button-large" disabled={busy}>{busy ? "Publishing…" : "Publish assignment"} <Icon name="arrow" size={16} /></button></form></div>}
      <AnnouncementFeed />
      {manageCourse && <ManageCourseModal course={manageCourse} notify={notify} onClose={() => setManageCourse(null)} onChanged={onRefresh} />}
      {reviewCourse && <div className="modal-backdrop" onClick={() => setReviewCourse(null)}><div className="modal-card modal-wide review-modal" onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" onClick={() => setReviewCourse(null)}><Icon name="close" /></button><span className="modal-kicker">{reviewCourse.code} · Submissions</span><h2>Review learner work</h2><p>{reviewAssignment ? reviewAssignment.title : reviewCourse.title}</p>{submissions.filter((item) => !reviewAssignment || item.assignment_id === reviewAssignment.id).length ? <div className="submission-list">{submissions.filter((item) => !reviewAssignment || item.assignment_id === reviewAssignment.id).map((item) => <SubmissionReview key={item.id} item={item} onGrade={gradeWork} />)}</div> : <EmptyPanel title="Nothing to review yet." description="Submissions from your learners will appear here." />}</div></div>}
    </section>
  );
}

function SubmissionReview({ item, onGrade }) {
  const [grade, setGrade] = useState(item.grade ?? "");
  const [feedback, setFeedback] = useState(item.feedback ?? "");
  return (
    <form className="submission-card" onSubmit={(event) => { event.preventDefault(); onGrade(item.id, grade, feedback); }}>
      <div className="submission-heading"><div><strong>{item.student_name}</strong><span>{item.student_email} · {item.assignment_title}</span></div><span className="row-badge">{new Date(item.submitted_at).toLocaleDateString()}</span></div>
      {item.content && <p className="submission-content">{item.content}</p>}
      {item.file_name && <a className="submission-file" href={`/api/submissions/${item.id}/file`} download><Icon name="edit" size={16} /><span><strong>{item.file_name}</strong><small>{item.file_size ? `${(item.file_size / (1024 * 1024)).toFixed(2)} MB` : "Homework attachment"} · Download file</small></span><Icon name="arrow" size={15} /></a>}
      {!item.content && !item.file_name && <p className="submission-content">No submission content.</p>}
      <div className="submission-grade"><label><span>Grade</span><input type="number" min="0" max={item.max_points} step="0.5" value={grade} onChange={(event) => setGrade(event.target.value)} required /><small>out of {item.max_points}</small></label><label><span>Feedback</span><input value={feedback} onChange={(event) => setFeedback(event.target.value)} maxLength="2000" placeholder="A note for your learner" /></label><button className="button button-primary button-small">{item.grade === null ? "Save grade" : "Update grade"}</button></div>
    </form>
  );
}

function AdminDashboard({ user, firstName, data, go, notify, onRefresh }) {
  const confirm = useConfirm();
  const [showUserForm, setShowUserForm] = useState(false);
  const [manageCourse, setManageCourse] = useState(null);
  const [userFilter, setUserFilter] = useState("");
  async function changeRole(account, role) {
    try {
      await api(`/admin/users/${account.id}`, { method: "PATCH", body: JSON.stringify({ role }) });
      notify(`${account.name} is now ${role === "admin" ? "an administrator" : `a ${role}`}.`);
      await onRefresh();
    } catch (error) { notify(error.message); await onRefresh(); }
  }
  async function removeUser(account) {
    if (!await confirm(`Delete ${account.name}'s account and their associated learning records?`, "Delete this account?")) return;
    try {
      await api(`/admin/users/${account.id}`, { method: "DELETE" });
      notify("Account deleted.");
      await onRefresh();
    } catch (error) { notify(error.message); }
  }
  const visibleUsers = data.users.filter((account) => `${account.name} ${account.email} ${account.role}`.toLowerCase().includes(userFilter.toLowerCase()));
  const [busy, setBusy] = useState(false);
  const [userForm, setUserForm] = useState({ name: "", email: "", password: "", role: "instructor" });
  async function createUser(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/admin/users", { method: "POST", body: JSON.stringify(userForm) });
      notify("Account created.");
      setShowUserForm(false);
      setUserForm({ name: "", email: "", password: "", role: "instructor" });
      await onRefresh();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }
  return (
    <section className="dashboard-page page-width">
      <div className="dashboard-welcome"><div><h1>Admin Console, <span>{firstName}</span></h1><p>Manage platform courses and user accounts.</p></div><div className="admin-actions"><button className="button button-outline" onClick={() => setShowUserForm(true)}><Icon name="plus" size={16} /> Add account</button><button className="button button-primary" onClick={() => go("courses")}>Browse catalog <Icon name="arrow" size={16} /></button></div></div>
      <div className="dashboard-stats"><StatCard label="Students" value={data.stats.students} icon="users" tint="stat-lilac" /><StatCard label="Instructors" value={data.stats.instructors} icon="cap" tint="stat-green" /><StatCard label="Courses" value={data.stats.courses} icon="book" tint="stat-peach" /><StatCard label="Enrollments" value={data.stats.enrollments} icon="grid" tint="stat-blue" /></div>
      <section className="dashboard-panel admin-table-panel"><div className="panel-heading"><div><h2>All courses</h2></div></div><div className="table-scroll"><table><thead><tr><th>Course</th><th>Instructor</th><th>Category</th><th>Enrollment</th><th /></tr></thead><tbody>{data.courses.map((course) => <tr key={course.id}><td><strong>{course.title}</strong><small>{course.code}</small></td><td>{course.instructor_name}</td><td>{course.category}</td><td>{course.enrolled_count}/{course.capacity}</td><td><button className="text-link" onClick={() => setManageCourse(course)}>Manage</button></td></tr>)}</tbody></table></div></section>
      <section className="dashboard-panel admin-table-panel"><div className="panel-heading"><div><h2>Accounts</h2></div><input className="table-filter" value={userFilter} onChange={(event) => setUserFilter(event.target.value)} placeholder="Filter accounts…" aria-label="Filter accounts" /></div><div className="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th /></tr></thead><tbody>{visibleUsers.map((account) => <tr key={account.id}><td><strong>{account.name}</strong></td><td>{account.email}</td><td>{account.id === user.id ? <span className="role-badge">{account.role} (you)</span> : <DropdownSelect compact className="role-select" ariaLabel={`Role for ${account.name}`} value={account.role} onChange={(val) => changeRole(account, val)} options={[{ value: "student", label: "Student" }, { value: "instructor", label: "Instructor" }, { value: "admin", label: "Admin" }]} />}</td><td>{formatDate(account.created_at)}</td><td>{account.id !== user.id && <button className="icon-button" onClick={() => removeUser(account)} aria-label={`Delete ${account.name}`}><Icon name="trash" size={15} /></button>}</td></tr>)}</tbody></table></div></section>
      {manageCourse && <ManageCourseModal course={manageCourse} notify={notify} onClose={() => setManageCourse(null)} onChanged={onRefresh} />}
      {showUserForm && <div className="modal-backdrop" onClick={() => setShowUserForm(false)}><form className="modal-card" onSubmit={createUser} onClick={(event) => event.stopPropagation()}><button type="button" className="modal-close" onClick={() => setShowUserForm(false)}><Icon name="close" /></button><span className="modal-kicker">User account</span><h2>Create an account</h2><label>Full name<input value={userForm.name} onChange={(event) => setUserForm({ ...userForm, name: event.target.value })} required minLength="2" maxLength="80" /></label><label>Email address<input value={userForm.email} onChange={(event) => setUserForm({ ...userForm, email: event.target.value })} type="email" required /></label><label>Temporary password<input value={userForm.password} onChange={(event) => setUserForm({ ...userForm, password: event.target.value })} type="password" required minLength="8" maxLength="128" /></label><label>Role<DropdownSelect ariaLabel="Role" value={userForm.role} onChange={(val) => setUserForm({ ...userForm, role: val })} options={[{ value: "student", label: "Student" }, { value: "instructor", label: "Instructor" }, { value: "admin", label: "Administrator" }]} /></label><button className="button button-primary button-large" disabled={busy}>{busy ? "Creating…" : "Create account"} <Icon name="arrow" size={16} /></button></form></div>}
    </section>
  );
}

function PeoplePage({ go }) {
  const [people, setPeople] = useState(null);
  const [search, setSearch] = useState("");
  const [loadError, setLoadError] = useState("");

  const loadPeople = useCallback(async () => {
    setLoadError("");
    try {
      const result = await api("/people");
      setPeople(result.people);
    } catch (error) {
      setLoadError(error.message);
    }
  }, []);

  useEffect(() => { loadPeople(); }, [loadPeople]);
  const matches = (people || []).filter((person) =>
    `${person.name} ${person.role} ${person.bio}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <section className="catalog-page page-width people-page">
      <div className="catalog-intro">
        <h1>People <span>Directory</span></h1>
        <p>Find a learner, instructor, or administrator and visit their profile.</p>
      </div>
      <div className="people-toolbar">
        <label className="search-wrap">
          <Icon name="search" size={19} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search names, roles, or interests..." aria-label="Search people" />
          {search && (
            <button type="button" className="search-clear" onClick={() => setSearch("")} aria-label="Clear people search">
              <Icon name="close" size={14} />
            </button>
          )}
        </label>
        {people && <span className="result-count">{matches.length} {matches.length === 1 ? "person" : "people"}</span>}
      </div>
      {loadError ? <div className="empty-state"><span className="empty-icon"><Icon name="close" size={22} /></span><h3>Couldn’t load the community</h3><p>{loadError}</p><button className="button button-outline" onClick={loadPeople}>Try again</button></div>
        : !people ? <div className="loading-card">Loading the community…</div>
          : matches.length ? <div className="people-grid">{matches.map((person) =>
            <button type="button" className="person-card" key={person.id} onClick={() => go("profile", person.id)}>
              <span className="person-avatar">{initials(person.name)}</span>
              <span className="person-details"><strong>{person.name}</strong><span className="role-badge">{person.role}</span>
                <span className="person-bio">{person.bio || "This member hasn’t added a bio yet."}</span>
                <small>Member since {formatDate(person.created_at)}</small>
              </span><Icon name="arrow" size={17} />
            </button>
          )}</div> : <div className="empty-state"><span className="empty-icon"><Icon name="search" size={22} /></span><h3>No people found</h3><p>Try a different name or search term.</p></div>}
    </section>
  );
}

function ProfilePage({ user, targetId, setUser, notify, go }) {
  const isOwnProfile = user.id === targetId;
  const confirm = useConfirm();
  const [profile, setProfile] = useState(null);
  const [loadingError, setLoadingError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", bio: "", phone: "" });
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [comments, setComments] = useState(null);
  const [commentsError, setCommentsError] = useState("");
  const [commentText, setCommentText] = useState("");
  const [busy, setBusy] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoadingError("");
    try {
      const { profile: data } = await api(isOwnProfile ? "/profile" : `/people/${targetId}`);
      setProfile(data);
      if (isOwnProfile) setForm({ name: data.name, email: data.email, bio: data.bio || "", phone: data.phone || "" });
    } catch (error) {
      setLoadingError(error.message);
      notify(error.message);
    }
  }, [isOwnProfile, targetId, notify]);

  useEffect(() => { loadProfile(); }, [loadProfile]);

  const loadComments = useCallback(async () => {
    setCommentsError("");
    try {
      const { comments: profileComments } = await api(`/people/${targetId}/comments`);
      setComments(profileComments);
    } catch (error) {
      setCommentsError(error.message);
      notify(error.message);
    }
  }, [targetId, notify]);

  useEffect(() => { loadComments(); }, [loadComments]);

  async function saveProfile(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await api("/profile", { method: "PUT", body: JSON.stringify(form) });
      setProfile(result.profile);
      setUser(result.user);
      notify("Profile saved.");
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function changePassword(event) {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirm) return notify("New passwords do not match.");
    setBusy(true);
    try {
      await api("/profile/password", { method: "PUT", body: JSON.stringify({ currentPassword: passwords.currentPassword, newPassword: passwords.newPassword }) });
      setPasswords({ currentPassword: "", newPassword: "", confirm: "" });
      notify("Password updated.");
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function addComment(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await api(`/people/${targetId}/comments`, {
        method: "POST", body: JSON.stringify({ body: commentText }),
      });
      setComments(result.comments);
      setCommentText("");
      notify("Comment posted.");
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function removeComment(commentId) {
    if (!await confirm("This comment will be removed from the profile.", "Delete this comment?")) return;
    try {
      await api(`/people/${targetId}/comments/${commentId}`, { method: "DELETE" });
      await loadComments();
      notify("Comment removed.");
    } catch (error) { notify(error.message); }
  }

  if (!profile) return <section className="dashboard-page page-width">
    <div className="dashboard-panel profile-load-state">
      <span className="profile-load-icon"><Icon name={loadingError ? "close" : "user"} size={21} /></span>
      <h1>{loadingError ? "Your profile couldn’t load." : "Getting your profile ready…"}</h1>
      <p>{loadingError || "Just a moment while we gather your account details."}</p>
      {loadingError && <button className="button button-outline" onClick={loadProfile}>Try again</button>}
    </div>
  </section>;
  const { stats } = profile;
  const visibleCourses = isOwnProfile ? profile.learning?.courses || [] : profile.courses || [];
  const upcomingAssignments = isOwnProfile ? profile.learning?.upcoming || [] : [];
  const teachingCourses = isOwnProfile ? profile.teaching || [] : profile.courses || [];
  const statCards = profile.role === "student"
    ? [["Active courses", stats.courses, "book", "stat-lilac"], ["In-progress credits", stats.credits, "cap", "stat-green"], ["Earned credits", stats.earnedCredits, "check", "stat-green"], ["Submissions", stats.submissions, "edit", "stat-peach"], ["Graded average", stats.average === null ? "—" : `${stats.average}%`, "chart", "stat-blue"]]
    : profile.role === "instructor"
      ? [["Courses taught", stats.courses, "book", "stat-lilac"], ["Learners", stats.learners, "users", "stat-green"], ["Assignments", stats.assignments, "clock", "stat-peach"]]
      : [["All accounts", stats.users, "users", "stat-lilac"], ["Students", stats.students, "user", "stat-blue"], ["Instructors", stats.instructors, "cap", "stat-green"], ["Courses", stats.courses, "book", "stat-peach"], ["Active enrollments", stats.enrollments, "grid", "stat-blue"]];

  return (
    <section className="dashboard-page page-width">
      <header className="profile-hero">
        <span className="profile-avatar">{initials(profile.name)}</span>
        <div className="profile-identity">
          <h1>{profile.name}</h1>
          <div className="profile-meta"><span className="role-badge">{profile.role}</span>{isOwnProfile && <><span>{profile.email}</span>{profile.phone && <span>{profile.phone}</span>}</>}<span>Member since {formatDate(profile.created_at)}</span></div>
          {profile.bio ? <p className="profile-bio">{profile.bio}</p> : <p className="profile-bio profile-bio-empty">{isOwnProfile ? "Add a short bio to introduce yourself to your learning community." : "This member hasn’t added a bio yet."}</p>}
        </div>
        {isOwnProfile && profile.role === "student" && <button className="button button-outline profile-header-action" onClick={() => go("grades")}><Icon name="chart" size={16} /> View grades <Icon name="arrow" size={15} /></button>}
      </header>
      <div className="dashboard-stats profile-stats">{statCards.map(([label, value, icon, tint]) => <StatCard key={label} label={label} value={value} icon={icon} tint={tint} />)}</div>
      {profile.role === "student" && <section className="profile-activity-grid">
        <section className="dashboard-panel profile-activity-panel">
          <div className="panel-heading"><div><h2>Courses</h2></div>{isOwnProfile && <button type="button" className="text-link" onClick={() => go("classroom")}>Workspace <Icon name="arrow" size={14} /></button>}</div>
          {visibleCourses.length ? <div className="profile-course-list">{visibleCourses.map((course) =>
            <div className="profile-course-row" key={course.id}>
              <span className="profile-course-mark"><Icon name="book" size={17} /></span>
              <span className="profile-course-copy"><strong>{course.title}</strong><small>{course.code} · {course.category} · {course.credits} credits</small></span>
              <span className={`status-pill ${course.status === "completed" ? "status-done" : ""}`}>{course.status === "completed" ? "Completed" : "In progress"}</span>
            </div>
          )}</div> : <EmptyPanel title="No courses to show yet." description={isOwnProfile ? "Courses you enroll in will appear here." : undefined} action={isOwnProfile ? "Explore courses" : undefined} onClick={() => go("courses")} />}
        </section>
        {isOwnProfile && <section className="dashboard-panel profile-activity-panel">
          <div className="panel-heading"><div><h2>Assignments</h2></div><Icon name="clock" size={18} /></div>
          {upcomingAssignments.length ? <div className="profile-course-list">{upcomingAssignments.map((item) =>
            <div className="profile-course-row" key={item.id}>
              <span className="profile-course-mark profile-assignment-mark"><Icon name="clock" size={17} /></span>
              <span className="profile-course-copy"><strong>{item.title}</strong><small>{item.code} · {item.course_title} · {item.max_points} points</small></span>
              <span className="profile-due-date">{formatDate(item.due_date, { month: "short", day: "numeric" })}</span>
            </div>
          )}</div> : <EmptyPanel title="You’re all caught up." description="New assignments from your active courses will appear here." />}
        </section>}
      </section>}
      {profile.role === "instructor" && <section className="dashboard-panel profile-activity-panel profile-teaching-panel">
        <div className="panel-heading"><div><h2>Courses</h2></div>{isOwnProfile && <button type="button" className="text-link" onClick={() => go("classroom")}>Workspace <Icon name="arrow" size={14} /></button>}</div>
        {teachingCourses.length ? <div className="profile-course-list">{teachingCourses.map((course) =>
          <div className="profile-course-row" key={course.id}>
            <span className="profile-course-mark"><Icon name="book" size={17} /></span>
            <span className="profile-course-copy"><strong>{course.title}</strong><small>{course.code} · {course.category} · {course.credits} credits</small></span>
            <span className="profile-course-count">{course.learners}/{course.capacity} learners</span>
            <span className="profile-course-count">{course.assignments} assignments</span>
          </div>
        )}</div> : <EmptyPanel title="No courses to show yet." action="Open workspace" onClick={() => go("classroom")} />}
      </section>}
      {isOwnProfile && profile.role === "admin" && <section className="dashboard-panel profile-activity-panel profile-admin-note">
        <span className="profile-course-mark"><Icon name="chart" size={17} /></span>
        <div><strong>Community overview</strong><p>There are {stats.students} students and {stats.instructors} instructors across {stats.courses} courses, with {stats.enrollments} active enrollments.</p></div>
        <button type="button" className="text-link" onClick={() => go("classroom")}>Admin workspace <Icon name="arrow" size={14} /></button>
      </section>}
      <section className="dashboard-panel profile-comments">
        <div className="panel-heading"><div><h2>Profile comments</h2></div><span className="row-badge">{comments?.length ?? "…"} comments</span></div>
        <form className="profile-comment-form" onSubmit={addComment}>
          <label htmlFor="profile-comment">Leave a comment on {isOwnProfile ? "your" : `${profile.name}'s`} profile</label>
          <textarea id="profile-comment" value={commentText} onChange={(event) => setCommentText(event.target.value)} maxLength="1000" required placeholder="Share a friendly note with the community…" />
          <div className="profile-comment-footer"><small>{commentText.length}/1000 characters</small><button className="button button-primary button-small" disabled={busy}>Post comment <Icon name="arrow" size={14} /></button></div>
        </form>
        {commentsError ? <div className="empty-state"><p>{commentsError}</p><button type="button" className="button button-outline" onClick={loadComments}>Try again</button></div>
          : comments === null ? <div className="loading-card">Loading comments…</div>
          : comments.length ? <div className="profile-comment-list">{comments.map((comment) =>
            <article className="profile-comment" key={comment.id}>
              <span className="avatar">{initials(comment.author_name)}</span>
              <div className="profile-comment-body">
                <div className="profile-comment-heading"><button type="button" className="text-link" onClick={() => go("profile", comment.author_id)}>{comment.author_name}</button><span className="role-badge">{comment.author_role}</span><time>{formatDate(comment.created_at)}</time>
                  {(comment.author_id === user.id || isOwnProfile || user.role === "admin") && <button type="button" className="icon-button" onClick={() => removeComment(comment.id)} aria-label={`Delete comment by ${comment.author_name}`}><Icon name="trash" size={14} /></button>}
                </div>
                <p>{comment.body}</p>
              </div>
            </article>
          )}</div> : <EmptyPanel title="No comments yet." description="Be the first to leave a friendly note." />}
      </section>
      {isOwnProfile && <div className="dashboard-columns">
        <form className="dashboard-panel panel-form profile-panel" onSubmit={saveProfile}>
          <div className="panel-heading"><div><h2>Personal details</h2><p className="panel-description">Keep your contact details and introduction up to date.</p></div><span className="profile-panel-icon"><Icon name="user" size={18} /></span></div>
          <div className="form-grid">
            <label>Full name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required minLength="2" maxLength="80" autoComplete="name" /></label>
            <label>Email address<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required maxLength="254" autoComplete="email" /></label>
            <label>Phone<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} maxLength="30" placeholder="Optional" autoComplete="tel" /></label>
            <label>Role<input value={profile.role} disabled /></label>
            <label className="full-field">Bio<textarea value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} maxLength="500" placeholder="What are you learning, teaching, or working toward?" /><small className="field-hint">{form.bio.length}/500 characters</small></label>
          </div>
          <div className="profile-form-footer"><span>Your email is used for account sign-in.</span><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"} <Icon name="arrow" size={15} /></button></div>
        </form>
        <form className="dashboard-panel panel-form profile-panel" onSubmit={changePassword}>
          <div className="panel-heading"><div><h2>Change password</h2><p className="panel-description">Choose a password you don’t use elsewhere.</p></div><span className="profile-panel-icon profile-security-icon"><Icon name="lock" size={18} /></span></div>
          <label>Current password<input type="password" value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} required autoComplete="current-password" /></label>
          <label>New password<input type="password" value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} required minLength="8" maxLength="128" autoComplete="new-password" /></label>
          <label>Confirm new password<input type="password" value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} required minLength="8" maxLength="128" autoComplete="new-password" /></label>
          <div className="profile-form-footer"><span>Use at least 8 characters.</span><button className="button button-dark" disabled={busy}>{busy ? "Updating…" : "Update password"} <Icon name="arrow" size={15} /></button></div>
        </form>
      </div>}
    </section>
  );
}

function GradesPage({ notify, go }) {
  const [courses, setCourses] = useState(null);
  useEffect(() => {
    api("/grades").then((data) => setCourses(data.courses)).catch((error) => notify(error.message));
  }, [notify]);
  if (!courses) return <section className="dashboard-page page-width"><div className="loading-card">Gathering your grades…</div></section>;
  const graded = courses.filter((course) => course.percentage !== null);
  const overall = graded.length ? Math.round((graded.reduce((sum, course) => sum + course.percentage, 0) / graded.length) * 10) / 10 : null;
  return (
    <section className="dashboard-page page-width">
      <div className="dashboard-welcome"><div><h1>Grades</h1><p>Percentages include graded work only.</p></div><button className="button button-outline" onClick={() => window.print()}>Print report</button></div>
      <div className="dashboard-stats">
        <StatCard label="Courses" value={courses.length} icon="book" tint="stat-lilac" />
        <StatCard label="Total credits" value={courses.reduce((sum, course) => sum + course.credits, 0)} icon="cap" tint="stat-green" />
        <StatCard label="Overall average" value={overall === null ? "—" : `${overall}%`} icon="chart" tint="stat-blue" />
      </div>
      {courses.length === 0 && <div className="dashboard-panel"><EmptyPanel title="No courses yet." action="Explore courses" onClick={() => go("courses")} /></div>}
      {courses.map((course) => (
        <section className="dashboard-panel grades-panel" key={course.id}>
          <div className="grades-course-heading"><div><span className="modal-kicker">{course.code} · {course.credits} credits</span><h2>{course.title}</h2></div><span className={`grade-chip ${course.percentage === null ? "" : course.percentage >= 70 ? "grade-good" : "grade-low"}`}>{course.percentage === null ? "Not graded" : `${course.percentage}%`}</span></div>
          {course.percentage !== null && <div className="grades-progress" aria-label={`${course.percentage}% graded average`}><span style={{ width: `${Math.min(100, Math.max(0, course.percentage))}%` }} /></div>}
          {course.assignments.length ? (
            <div className="grade-assignment-list">{course.assignments.map((item) => {
              const status = item.grade !== null ? "Graded" : item.submitted_at ? "Submitted" : new Date(item.due_date) < new Date() ? "Missing" : "Pending";
              return <article className="grade-assignment" key={item.id}>
                <div className="grade-assignment-heading"><div><strong>{item.title}</strong><small>Due {formatDate(item.due_date)}</small></div><span className={`status-pill ${status === "Graded" || status === "Submitted" ? "status-done" : ""}`}>{status}</span></div>
                <div className="grade-assignment-details"><div><small>Score</small><strong>{item.grade !== null ? `${item.grade} / ${item.max_points}` : `— / ${item.max_points}`}</strong></div><div className="grade-feedback"><small>Instructor feedback</small><p>{item.feedback || "No feedback yet."}</p></div></div>
              </article>;
            })}</div>
          ) : <p className="muted-note">No assignments have been posted yet.</p>}
        </section>
      ))}
    </section>
  );
}

function CourseDetailModal({ course: initialCourse, user, enrolled, busy, onClose, onEnroll, onDrop, go }) {
  const [course, setCourse] = useState(initialCourse);
  const [announcements, setAnnouncements] = useState([]);
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  useEffect(() => {
    api(`/courses/${initialCourse.id}`).then((data) => setCourse(data.course)).catch(() => {});
    const canSeeAnnouncements = user && (user.role === "admin" || (user.role === "instructor" && initialCourse.instructor_id === user.id) || enrolled);
    if (canSeeAnnouncements) {
      api(`/courses/${initialCourse.id}/announcements`).then((data) => setAnnouncements(data.announcements)).catch(() => setAnnouncements([]));
    }
  }, [initialCourse.id, initialCourse.instructor_id, user, enrolled]);
  const full = course.enrolled_count >= course.capacity;
  const seatsLeft = Math.max(0, course.capacity - course.enrolled_count);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide" role="dialog" aria-modal="true" aria-label={course.title} onClick={(event) => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <span className="modal-kicker">{course.code} · {course.category}</span>
        <h2>{course.title}</h2>
        <p className="detail-description">{course.description}</p>
        <div className="detail-facts">
          <span><small>Instructor</small>{course.instructor_name}</span>
          <span><small>Level</small>{course.level}</span>
          <span><small>Credits</small>{course.credits}</span>
          <span><small>Seats left</small>{seatsLeft} of {course.capacity}</span>
        </div>
        <div className="progress-track detail-capacity"><span style={{ width: `${Math.min(100, (course.enrolled_count / course.capacity) * 100)}%` }} /></div>
        {announcements.length > 0 && <div className="detail-announcements"><strong>Latest announcements</strong>{announcements.slice(0, 3).map((item) => <div className="announcement-item" key={item.id}><strong>{item.title}</strong><p>{item.body}</p><small>{item.author_name} · {formatDate(item.created_at)}</small></div>)}</div>}
        <div className="detail-actions">
          {!user && <button className="button button-primary" onClick={() => { onClose(); go("login"); }}>Sign in to enroll <Icon name="arrow" size={16} /></button>}
          {user?.role === "student" && !enrolled && <button className="button button-primary" disabled={busy || full} onClick={async () => { await onEnroll(course.id); onClose(); }}>{full ? "Course is full" : "Enroll in course"} <Icon name="arrow" size={16} /></button>}
          {user?.role === "student" && enrolled && <button className="button button-outline danger-button" disabled={busy} onClick={async () => { await onDrop(course.id); onClose(); }}>Drop course</button>}
          <button className="button button-quiet" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

function AnnouncementFeed() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    api("/announcements").then((data) => setItems(data.announcements)).catch(() => setItems([]));
  }, []);
  if (!items) return null;
  return (
    <section className="dashboard-panel announcement-panel">
      <div className="panel-heading"><div><h2>Announcements</h2></div><Icon name="bell" size={18} /></div>
      {items.length ? <div className="announcement-list">{items.slice(0, 6).map((item) => <div className="announcement-item" key={item.id}><div className="announcement-top"><strong>{item.title}</strong><span className="row-badge">{item.code}</span></div><p>{item.body}</p><small>{item.author_name} · {formatDate(item.created_at)}</small></div>)}</div> : <EmptyPanel title="All quiet for now." description="Course announcements will show up here." />}
    </section>
  );
}

function NotificationsMenu({ notify, onOpenCourse }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const menuRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const result = await api("/notifications");
      setNotifications(result.notifications);
      setUnreadCount(result.unread_count);
    } catch (error) {
      notify(error.message);
    }
  }, [notify]);

  useEffect(() => {
    loadNotifications();
    window.addEventListener("focus", loadNotifications);
    const timer = window.setInterval(loadNotifications, 30000);
    return () => {
      window.removeEventListener("focus", loadNotifications);
      window.clearInterval(timer);
    };
  }, [loadNotifications]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    const closeOnRoute = () => setOpen(false);
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("hashchange", closeOnRoute);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("hashchange", closeOnRoute);
    };
  }, [open]);

  async function markRead(id) {
    try {
      await api(`/notifications/${id}/read`, { method: "PATCH", body: "{}" });
      await loadNotifications();
    } catch (error) { notify(error.message); }
  }

  async function markAllRead() {
    try {
      await api("/notifications/read-all", { method: "PATCH", body: "{}" });
      await loadNotifications();
      notify("All notifications marked as read.");
    } catch (error) { notify(error.message); }
  }

  async function handleItemClick(item) {
    if (!item.read_at) await markRead(item.id);
    if (item.course_id && onOpenCourse) {
      setOpen(false);
      onOpenCourse(item.course_id);
    }
  }

  return (
    <div className="notification-menu" ref={menuRef}>
      <button type="button" className={`sidebar-link notification-trigger ${open ? "active" : ""}`} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`} aria-expanded={open} title="Notifications" onClick={() => { setOpen((value) => !value); loadNotifications(); }}>
        <span className="sidebar-link-icon"><Icon name="bell" size={18} /></span>
        <span className="sidebar-link-label">Notifications</span>
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {open && <section className="notification-popover" aria-label="Notifications">
        <div className="notification-heading"><div><strong>Notifications</strong><small>{unreadCount ? `${unreadCount} unread` : "You're all caught up"}</small></div>
          <div className="notification-heading-actions">
            {unreadCount > 0 && <button type="button" className="text-link" onClick={markAllRead}>Mark all read</button>}
            <button type="button" className="icon-button notification-close" onClick={() => setOpen(false)} aria-label="Close notifications"><Icon name="close" size={14} /></button>
          </div>
        </div>
        <div className="notification-list">
          {notifications.length ? notifications.map((item) => (
            <button type="button" className={`notification-item ${item.read_at ? "" : "unread"}`} key={item.id} onClick={() => handleItemClick(item)}>
              <span className="notification-item-icon"><Icon name="bell" size={15} /></span>
              <span className="notification-item-copy"><strong>{item.title}</strong><span>{item.message}</span><small>{formatDate(item.created_at)}</small></span>
              {!item.read_at && <span className="notification-unread-dot" />}
            </button>
          )) : <div className="notification-empty">No notifications yet.</div>}
        </div>
      </section>}
    </div>
  );
}

function ManageCourseModal({ course: summary, notify, onClose, onChanged }) {
  const confirm = useConfirm();
  const [tab, setTab] = useState("details");
  const [form, setForm] = useState(null);
  const [roster, setRoster] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [post, setPost] = useState({ title: "", body: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [courseData, rosterData, assignmentData, announcementData] = await Promise.all([
        api(`/courses/${summary.id}`), api(`/courses/${summary.id}/roster`),
        api(`/courses/${summary.id}/assignments`), api(`/courses/${summary.id}/announcements`),
      ]);
      const c = courseData.course;
      setForm((current) => current || { title: c.title, description: c.description, category: c.category, level: c.level, credits: c.credits, capacity: c.capacity });
      setRoster(rosterData.students);
      setAssignments(assignmentData.assignments);
      setAnnouncements(announcementData.announcements);
    } catch (error) { notify(error.message); }
  }, [summary.id, notify]);
  useEffect(() => { load(); }, [load]);

  async function run(action, message) {
    setBusy(true);
    try {
      await action();
      if (message) notify(message);
      await Promise.all([load(), onChanged()]);
      return true;
    } catch (error) { notify(error.message); return false; }
    finally { setBusy(false); }
  }
  const saveCourse = (event) => { event.preventDefault(); run(() => api(`/courses/${summary.id}`, { method: "PUT", body: JSON.stringify(form) }), "Course updated."); };
  async function deleteCourse() {
    if (!await confirm(`Enrollments, assignments, and submissions for ${summary.title} will also be removed.`, "Delete this course?")) return;
    setBusy(true);
    try {
      await api(`/courses/${summary.id}`, { method: "DELETE" });
      notify("Course deleted.");
      onClose();
      await onChanged();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }
  async function postAnnouncement(event) {
    event.preventDefault();
    if (await run(() => api(`/courses/${summary.id}/announcements`, { method: "POST", body: JSON.stringify(post) }), "Announcement posted.")) setPost({ title: "", body: "" });
  }
  const removeAnnouncement = async (id) => {
    if (await confirm("Learners will no longer see this course announcement.", "Remove this announcement?")) {
      await run(() => api(`/announcements/${id}`, { method: "DELETE" }), "Announcement removed.");
    }
  };
  const removeAssignment = async (id) => {
    if (await confirm("Submissions and grades for this assignment will also be deleted.", "Delete this assignment?")) {
      await run(() => api(`/assignments/${id}`, { method: "DELETE" }), "Assignment deleted.");
    }
  };
  const removeLearner = async (student) => {
    if (!await confirm(`${student.name} will lose access to this course. A notification will be sent to them.`, "Unenroll this learner?")) return;
    await run(() => api(`/courses/${summary.id}/roster/${student.id}`, { method: "DELETE" }), `${student.name} was unenrolled and notified.`);
  };

  const tabs = [["details", "Details"], ["roster", `Roster (${roster.length})`], ["assignments", `Assignments (${assignments.length})`], ["announcements", "Announcements"]];
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card modal-wide review-modal" onClick={(event) => event.stopPropagation()}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <span className="modal-kicker">{summary.code} · Manage course</span>
        <h2>{summary.title}</h2>
        <div className="tab-row" role="tablist">{tabs.map(([key, label]) => <button key={key} role="tab" aria-selected={tab === key} className={tab === key ? "category-pill selected" : "category-pill"} onClick={() => setTab(key)}>{label}</button>)}</div>
        <div className="manage-course-content">
        {tab === "details" && (form ? (
          <form onSubmit={saveCourse}>
            <div className="form-grid">
              <label className="full-field">Title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required maxLength="100" /></label>
              <label>Category<DropdownSelect ariaLabel="Category" value={form.category} onChange={(val) => setForm({ ...form, category: val })} options={categories.slice(1)} /></label>
              <label>Level<DropdownSelect ariaLabel="Level" value={form.level} onChange={(val) => setForm({ ...form, level: val })} options={["Beginner", "Intermediate", "Advanced"]} /></label>
              <label>Credits<input type="number" min="1" max="12" value={form.credits} onChange={(event) => setForm({ ...form, credits: event.target.value })} required /></label>
              <label>Capacity<input type="number" min="1" max="500" value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} required /></label>
              <label className="full-field">Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required maxLength="1200" /></label>
            </div>
            <div className="detail-actions"><button className="button button-primary" disabled={busy}>Save changes</button><button type="button" className="button button-outline danger-button" disabled={busy} onClick={deleteCourse}><Icon name="trash" size={15} /> Delete course</button></div>
          </form>
        ) : <div className="loading-card">Loading…</div>)}
        {tab === "roster" && (roster.length ? <div className="table-scroll"><table><thead><tr><th>Learner</th><th>Email</th><th>Enrolled</th><th /></tr></thead><tbody>{roster.map((student) => <tr key={student.id}><td><strong>{student.name}</strong></td><td><a href={`mailto:${student.email}`}>{student.email}</a></td><td>{formatDate(student.enrolled_at)}</td><td><button type="button" className="text-link danger-link" disabled={busy} onClick={() => removeLearner(student)}>Unenroll</button></td></tr>)}</tbody></table></div> : <EmptyPanel title="No learners yet." description="Students who enroll will appear here." />)}
        {tab === "assignments" && (assignments.length ? <div className="assignment-list">{assignments.map((item) => <div className="assignment-row" key={item.id}><span className="assignment-date"><strong>{new Date(item.due_date).toLocaleDateString("en", { day: "2-digit" })}</strong><small>{new Date(item.due_date).toLocaleDateString("en", { month: "short" })}</small></span><div className="assignment-info"><strong>{item.title}</strong><span>{item.max_points} points · {item.description}</span></div><button className="icon-button" onClick={() => removeAssignment(item.id)} aria-label={`Delete ${item.title}`}><Icon name="trash" size={15} /></button></div>)}</div> : <EmptyPanel title="No assignments yet." description="Use “New assignment” on your dashboard to add one." />)}
        {tab === "announcements" && (
          <>
            <form className="announcement-form" onSubmit={postAnnouncement}>
              <label>Title<input value={post.title} onChange={(event) => setPost({ ...post, title: event.target.value })} required maxLength="120" placeholder="Class moved to Thursday" /></label>
              <label>Message<textarea value={post.body} onChange={(event) => setPost({ ...post, body: event.target.value })} required maxLength="4000" placeholder="Share an update with your learners…" /></label>
              <button className="button button-primary" disabled={busy}><Icon name="bell" size={15} /> Post announcement</button>
            </form>
            <div className="announcement-list">{announcements.map((item) => <div className="announcement-item" key={item.id}><div className="announcement-top"><strong>{item.title}</strong><button className="icon-button" onClick={() => removeAnnouncement(item.id)} aria-label="Remove announcement"><Icon name="trash" size={14} /></button></div><p>{item.body}</p><small>{item.author_name} · {formatDate(item.created_at)}</small></div>)}</div>
          </>
        )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon, tint }) {
  return <div className="stat-card"><span className={`stat-icon ${tint}`}><Icon name={icon} size={19} /></span><span className="stat-value">{value}</span><span className="stat-label">{label}</span></div>;
}

function EmptyPanel({ title, description, action, onClick }) {
  return <div className="empty-panel"><span className="empty-icon"><Icon name="book" size={20} /></span><strong>{title}</strong>{description && <p>{description}</p>}{action && <button className="text-link" onClick={onClick}>{action} <Icon name="arrow" size={14} /></button>}</div>;
}

const gclassBrandOrange = { bg: "#d4410b", tint: "#faece3" };

function getClassTheme() {
  return gclassBrandOrange;
}

function ClassroomBannerArtwork({ category = "Development" }) {
  if (category === "Data & AI") {
    return (
      <svg className="gclass-banner-art" viewBox="0 0 280 140" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M52 24h60M52 42h44M52 60h30" strokeOpacity="0.55" />
        {[52, 72, 92, 112].map((cx) => <circle key={`r1-${cx}`} cx={cx} cy={24} r="3.2" fill="rgba(255,255,255,0.55)" stroke="none" />)}
        {[52, 72, 92].map((cx) => <circle key={`r2-${cx}`} cx={cx} cy={42} r="3.2" fill="rgba(255,255,255,0.55)" stroke="none" />)}
        {[52, 72].map((cx) => <circle key={`r3-${cx}`} cx={cx} cy={60} r="3.2" fill="rgba(255,255,255,0.55)" stroke="none" />)}
        <path d="M168 42c-12 0-20 8-20 19 0 4 1 7 3 10-4 3-6 8-6 13 0 11 9 20 20 20h5V42h-2Zm4 0c12 0 20 8 20 19 0 4-1 7-3 10 4 3 6 8 6 13 0 11-9 20-20 20h-3V42Z" />
        <path d="M156 58h12M152 74h16M172 58h12M172 74h16M158 90h10M172 90h10" strokeOpacity="0.6" />
        <rect x="218" y="106" width="6" height="14" rx="1" />
        <rect x="228" y="100" width="6" height="20" rx="1" />
        <rect x="238" y="92" width="6" height="28" rx="1" />
        <rect x="248" y="98" width="6" height="22" rx="1" />
      </svg>
    );
  }
  if (category === "Design") {
    return (
      <svg className="gclass-banner-art" viewBox="0 0 280 140" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M74 62c0-22 18-38 40-38s40 16 40 38" />
        <path d="M84 24h60" strokeOpacity="0.6" />
        <rect x="70" y="58" width="6" height="6" fill="rgba(255,255,255,0.6)" />
        <rect x="111" y="21" width="6" height="6" fill="rgba(255,255,255,0.6)" />
        <rect x="151" y="58" width="6" height="6" fill="rgba(255,255,255,0.6)" />
        <path d="M180 44c4-14 14-20 28-20s24 6 28 20" />
        <path d="M182 24h52" strokeOpacity="0.6" />
        <polygon points="154,54 188,68 154,82 120,68" fill="rgba(255,255,255,0.22)" stroke="none" />
        <polygon points="154,67 188,81 154,95 120,81" fill="rgba(255,255,255,0.14)" stroke="none" />
        <rect x="74" y="88" width="16" height="36" rx="2" fill="rgba(255,255,255,0.2)" stroke="none" />
        <rect x="84" y="90" width="16" height="36" rx="2" transform="rotate(24 84 126)" fill="rgba(255,255,255,0.16)" stroke="none" />
        <rect x="92" y="96" width="16" height="36" rx="2" transform="rotate(52 92 126)" fill="rgba(255,255,255,0.12)" stroke="none" />
        <polygon points="218,74 248,90 218,106 188,90" />
        <path d="M188 90v28l30 16V106M248 90v28l-30 16" />
        <path d="M198 84l30 16M208 79l30 16M198 96v28M208 101v28M228 101v28M238 96v28" strokeOpacity="0.55" />
      </svg>
    );
  }
  if (category === "Business") {
    return (
      <svg className="gclass-banner-art" viewBox="0 0 280 140" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M74 44l18-14 14 8 20-18M116 20h10v10" />
        <rect x="76" y="48" width="8" height="12" fill="rgba(255,255,255,0.22)" stroke="none" />
        <rect x="90" y="42" width="8" height="18" fill="rgba(255,255,255,0.22)" stroke="none" />
        <rect x="104" y="36" width="8" height="24" fill="rgba(255,255,255,0.22)" stroke="none" />
        <rect x="118" y="30" width="8" height="30" fill="rgba(255,255,255,0.22)" stroke="none" />
        <circle cx="174" cy="40" r="8" fill="rgba(255,255,255,0.22)" stroke="none" />
        <circle cx="206" cy="24" r="7" fill="rgba(255,255,255,0.22)" stroke="none" />
        <circle cx="240" cy="44" r="9" fill="rgba(255,255,255,0.22)" stroke="none" />
        <path d="M132 74l18-10 18 10 18-10 14 10-24 22c-6 4-14 4-20 0l-24-22Z" />
        <circle cx="102" cy="108" r="24" />
        <ellipse cx="102" cy="108" rx="11" ry="24" />
        <path d="M78 108h48M82 96h40M82 120h40" strokeOpacity="0.6" />
        <rect x="206" y="102" width="9" height="22" fill="rgba(255,255,255,0.22)" stroke="none" />
        <rect x="220" y="92" width="9" height="32" fill="rgba(255,255,255,0.22)" stroke="none" />
        <rect x="234" y="84" width="9" height="40" fill="rgba(255,255,255,0.22)" stroke="none" />
        <rect x="248" y="94" width="9" height="30" fill="rgba(255,255,255,0.22)" stroke="none" />
      </svg>
    );
  }
  return (
    <svg className="gclass-banner-art" viewBox="0 0 280 140" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M214 44h36a11 11 0 0 0 2-21.8A16 16 0 0 0 221 20a13 13 0 0 0-7 24Z" />
      <path d="M134 38l-8 8 8 8M156 38l8 8-8 8M148 35l-6 22" />
      <circle cx="204" cy="76" r="14" strokeWidth="7" strokeOpacity="0.35" />
      <circle cx="204" cy="76" r="8" fill="#d4410b" stroke="rgba(255,255,255,0.5)" />
      <rect x="108" y="88" width="76" height="42" rx="4" fill="rgba(255,255,255,0.2)" stroke="none" />
    </svg>
  );
}

function ClassroomClassesGrid({ user, courses, dashboardAssignments, onOpenCourse, go }) {
  const [classQuery, setClassQuery] = useState("");
  const visibleCourses = useMemo(
    () => courses.filter((course) => matchesCourseQuery(course, classQuery)),
    [courses, classQuery]
  );

  return (
    <section className="page-width gclass-classes-page">
      <div className="gclass-classes-head">
        <div>
          <h1>Classes</h1>
          <p>{user.role === "student" ? "Select a class to open its Stream, Classwork, and grades." : "Manage your active classes, post announcements, and review student work."}</p>
        </div>
        <div className="gclass-classes-actions">
          {courses.length > 0 && (
            <div className="search-wrap gclass-classes-search">
              <Icon name="search" size={17} />
              <input
                value={classQuery}
                onChange={(event) => setClassQuery(event.target.value)}
                placeholder="Search by course code or title..."
                aria-label="Search classes by course code or title"
              />
              {classQuery && (
                <button type="button" className="search-clear" onClick={() => setClassQuery("")} aria-label="Clear class search">
                  <Icon name="close" size={14} />
                </button>
              )}
            </div>
          )}
          <button type="button" className="button button-soft" onClick={() => go("courses")}>
            <Icon name="plus" size={16} /> {user.role === "student" ? "Join a class" : "Create or browse courses"}
          </button>
        </div>
      </div>

      {visibleCourses.length > 0 ? (
        <div className="gclass-grid">
          {visibleCourses.map((course) => {
          const theme = getClassTheme();
          const teacherName = course.instructor_name || user.name;
          const upcoming = dashboardAssignments.filter((a) => a.course_id === course.id && !a.submitted_at).slice(0, 2);
          return (
            <article className="gclass-card" key={course.id} style={{ "--gclass-color": theme.bg, "--gclass-tint": theme.tint }}>
              <div className="gclass-card-banner" style={{ backgroundColor: theme.bg }}>
                <ClassroomBannerArtwork category={course.category} />
                <button type="button" className="gclass-card-title" onClick={() => onOpenCourse(course.id, "stream")}>
                  <h2>{course.title}</h2>
                  <span>{course.code} · {course.category}</span>
                </button>
                <span className="gclass-card-teacher">
                  {user.role === "student" ? teacherName : `${course.enrolled_count ?? 0} students`}
                </span>
                <span className="gclass-card-avatar" aria-hidden="true">{initials(teacherName)}</span>
              </div>

              <div className="gclass-card-body">
                {user.role === "student" ? (
                  upcoming.length ? (
                    <div className="gclass-card-due">
                      <small>Due soon</small>
                      {upcoming.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          className="gclass-due-link"
                          onClick={() => onOpenCourse(course.id, "classwork", a.id)}
                        >
                          <span>{formatDate(a.due_date)} — {a.title}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="gclass-card-empty">No work due soon</p>
                  )
                ) : (
                  <div className="gclass-card-due">
                    <small>Active overview</small>
                    <p className="gclass-card-stat">{course.enrolled_count ?? 0} students · {course.credits} credits</p>
                  </div>
                )}
              </div>

              <div className="gclass-card-footer">
                <button type="button" className="gclass-icon-btn" title="Open Classwork" aria-label={`Open ${course.title} classwork`} onClick={() => onOpenCourse(course.id, "classwork")}>
                  <Icon name="clipboard" size={18} />
                </button>
                <button type="button" className="gclass-icon-btn" title="Open People" aria-label={`Open ${course.title} people`} onClick={() => onOpenCourse(course.id, "people")}>
                  <Icon name="users" size={18} />
                </button>
                <button type="button" className="gclass-icon-btn" title="Open Grades" aria-label={`Open ${course.title} grades`} onClick={() => onOpenCourse(course.id, "grades")}>
                  <Icon name="chart" size={18} />
                </button>
                <button type="button" className="gclass-card-open-link" onClick={() => onOpenCourse(course.id, "stream")}>
                  Open <Icon name="arrow" size={15} />
                </button>
              </div>
            </article>
          );
        })}
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-icon"><Icon name="search" size={24} /></span>
          <h3>No matching classes</h3>
          <p>No classes matched "{classQuery}". Try searching by course code (e.g. CSE221) or title.</p>
          <button type="button" className="button button-outline" onClick={() => setClassQuery("")}>Clear search</button>
        </div>
      )}
    </section>
  );
}

function AssignmentDetailView({
  ws,
  user,
  assignment,
  allSubmissions,
  busy,
  subText,
  setSubText,
  subFile,
  setSubFile,
  onSubmitAssignment,
  onUnsubmitAssignment,
  onDeleteAssignment,
  gradeDrafts,
  setGradeDrafts,
  onSaveGrade,
  onPreviewFile,
  onBack,
  initialSubTab = "instructions",
  initialStudentId = null,
}) {
  const [subTab, setSubTab] = useState(ws.canManage ? initialSubTab : "instructions");
  const [studentFilter, setStudentFilter] = useState("all");
  const subsForAssignment = useMemo(
    () => allSubmissions.filter((s) => s.assignment_id === assignment.id),
    [allSubmissions, assignment.id]
  );
  const subByStudentId = useMemo(
    () => new Map(subsForAssignment.map((s) => [s.student_id, s])),
    [subsForAssignment]
  );

  const [selectedStudentId, setSelectedStudentId] = useState(() => {
    if (initialStudentId) return initialStudentId;
    if (subsForAssignment.length) return subsForAssignment[0].student_id;
    return ws.classmates[0]?.id || null;
  });

  useEffect(() => {
    if (initialStudentId) setSelectedStudentId(initialStudentId);
  }, [initialStudentId]);

  const filteredStudents = useMemo(() => {
    return ws.classmates.filter((st) => {
      const sub = subByStudentId.get(st.id);
      if (studentFilter === "turned_in") return Boolean(sub && sub.grade === null);
      if (studentFilter === "graded") return Boolean(sub && sub.grade !== null);
      if (studentFilter === "missing") return !sub;
      return true;
    });
  }, [ws.classmates, subByStudentId, studentFilter]);

  const activeStudent = ws.classmates.find((st) => st.id === selectedStudentId) || filteredStudents[0] || null;
  const activeSub = activeStudent ? subByStudentId.get(activeStudent.id) || null : null;
  const activeDraft = activeSub
    ? gradeDrafts[activeSub.id] || { grade: activeSub.grade ?? "", feedback: activeSub.feedback || "" }
    : { grade: "", feedback: "" };

  const turnedInCount = subsForAssignment.length;
  const gradedCount = subsForAssignment.filter((s) => s.grade !== null).length;
  const assignedOnlyCount = Math.max(0, ws.classmates.length - turnedInCount);
  const mySub = assignment.my_submission;

  return (
    <div className="gclass-detail-wrap">
      <div className="gclass-detail-nav">
        <button type="button" className="gclass-back-btn" onClick={onBack}>
          <Icon name="chevronLeft" size={17} /> Back to Classwork
        </button>
        {ws.canManage && (
          <div className="gclass-subtabs" role="tablist">
            <button type="button" className={`gclass-subtab ${subTab === "instructions" ? "active" : ""}`} onClick={() => setSubTab("instructions")}>
              Instructions
            </button>
            <button type="button" className={`gclass-subtab ${subTab === "student_work" ? "active" : ""}`} onClick={() => setSubTab("student_work")}>
              Student work ({turnedInCount})
            </button>
          </div>
        )}
      </div>

      {(!ws.canManage || subTab === "instructions") ? (
        <div className={`gclass-detail-grid ${ws.canManage ? "is-single" : ""}`}>
          <div className="gclass-detail-main card-panel">
            <div className="gclass-detail-header">
              <span className="gclass-circle-icon"><Icon name="clipboard" size={20} /></span>
              <div className="gclass-detail-title">
                <h1>{assignment.title}</h1>
                <p>{ws.instructor?.name || ws.course.instructor_name} · {assignment.topic || "General"}</p>
              </div>
              {ws.canManage && (
                <button type="button" className="text-link danger-link" onClick={() => onDeleteAssignment(assignment.id)}>
                  Delete
                </button>
              )}
            </div>

            <div className="gclass-detail-meta">
              <strong>{assignment.max_points} points</strong>
              <span>Due {formatDate(assignment.due_date, { dateStyle: "medium", timeStyle: "short" })}</span>
            </div>

            <div className="gclass-detail-divider" />
            <p className="gclass-detail-desc">{assignment.description}</p>
          </div>

          {!ws.canManage && (
            <aside className="gclass-your-work card-panel">
              <div className="gclass-your-work-head">
                <h3>Your work</h3>
                {mySub?.grade !== null && mySub?.grade !== undefined ? (
                  <span className="gclass-status is-graded">Graded {mySub.grade}/{assignment.max_points}</span>
                ) : mySub ? (
                  <span className="gclass-status is-done">Turned in</span>
                ) : (
                  <span className="gclass-status">Assigned</span>
                )}
              </div>

              {mySub ? (
                <div className="gclass-work-submitted">
                  {mySub.content && <div className="gclass-work-note">{mySub.content}</div>}
                  {mySub.file_name && (
                    <div className="gclass-attachment-chip">
                      <Icon name="doc" size={16} />
                      <span>{mySub.file_name}</span>
                      <button type="button" className="text-link" onClick={() => onPreviewFile({ id: mySub.id, name: mySub.file_name })}>
                        View
                      </button>
                    </div>
                  )}
                  {mySub.feedback && (
                    <div className="gclass-feedback-box">
                      <small>Private feedback</small>
                      <p>{mySub.feedback}</p>
                    </div>
                  )}
                  {mySub.grade === null && (
                    <button type="button" className="button button-outline gclass-full-btn" disabled={busy} onClick={() => onUnsubmitAssignment(assignment.id)}>
                      Unsubmit
                    </button>
                  )}
                </div>
              ) : (
                <form className="gclass-work-form" onSubmit={(e) => onSubmitAssignment(assignment.id, e)}>
                  <textarea
                    rows={3}
                    placeholder="Add response, link, or notes..."
                    value={subText}
                    onChange={(e) => setSubText(e.target.value)}
                  />
                  <label className="gclass-file-picker">
                    <Icon name="plus" size={16} />
                    <span>{subFile ? subFile.name : "Add or attach file"}</span>
                    <input type="file" onChange={(e) => setSubFile(e.target.files?.[0] || null)} hidden />
                  </label>
                  {subFile && (
                    <button type="button" className="text-link danger-link" onClick={() => setSubFile(null)}>
                      Remove {subFile.name}
                    </button>
                  )}
                  <button type="submit" className="button gclass-primary-btn gclass-full-btn" disabled={busy}>
                    Turn in
                  </button>
                </form>
              )}
            </aside>
          )}
        </div>
      ) : (
        <div className="gclass-grader-shell">
          <div className="gclass-grader-stats card-panel">
            <div><strong>{turnedInCount}</strong><span>Turned in</span></div>
            <div><strong>{assignedOnlyCount}</strong><span>Assigned</span></div>
            <div><strong>{gradedCount}</strong><span>Graded</span></div>
          </div>

          <div className="gclass-grader-split">
            <aside className="gclass-grader-list card-panel">
              <div className="gclass-grader-filters">
                {[
                  { id: "all", label: "All" },
                  { id: "turned_in", label: "To grade" },
                  { id: "graded", label: "Graded" },
                  { id: "missing", label: "Assigned" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`gclass-filter-pill ${studentFilter === f.id ? "active" : ""}`}
                    onClick={() => setStudentFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="gclass-student-list">
                {filteredStudents.length ? filteredStudents.map((st) => {
                  const sub = subByStudentId.get(st.id);
                  const isSelected = activeStudent?.id === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      className={`gclass-student-item ${isSelected ? "active" : ""}`}
                      onClick={() => setSelectedStudentId(st.id)}
                    >
                      <span className="avatar">{initials(st.name)}</span>
                      <div className="gclass-student-meta">
                        <strong>{st.name}</strong>
                        <small>
                          {sub?.grade !== null && sub?.grade !== undefined
                            ? `${sub.grade} / ${assignment.max_points}`
                            : sub ? "Turned in" : "Assigned"}
                        </small>
                      </div>
                    </button>
                  );
                }) : <p className="muted-copy">No students in this filter.</p>}
              </div>
            </aside>

            <div className="gclass-grader-pane card-panel">
              {activeStudent ? (
                <>
                  <div className="gclass-grader-student-head">
                    <div className="gclass-person-left">
                      <span className="avatar">{initials(activeStudent.name)}</span>
                      <div>
                        <strong>{activeStudent.name}</strong>
                        <small>{activeSub ? `Submitted ${formatDate(activeSub.submitted_at, { dateStyle: "medium", timeStyle: "short" })}` : "No submission yet"}</small>
                      </div>
                    </div>
                    {activeSub && (
                      <span className={`gclass-status ${activeSub.grade !== null ? "is-graded" : "is-done"}`}>
                        {activeSub.grade !== null ? `Graded ${activeSub.grade}/${assignment.max_points}` : "Turned in"}
                      </span>
                    )}
                  </div>

                  {activeSub ? (
                    <>
                      {activeSub.content && (
                        <div className="gclass-grader-text">
                          <small>Student response</small>
                          <p>{activeSub.content}</p>
                        </div>
                      )}

                      {activeSub.file_name && (
                        <div className="gclass-grader-file">
                          <div className="gclass-grader-file-bar">
                            <strong><Icon name="doc" size={15} /> {activeSub.file_name}</strong>
                            <div className="row-actions">
                              <button type="button" className="text-link" onClick={() => onPreviewFile({ id: activeSub.id, name: activeSub.file_name })}>Expand</button>
                              <a className="text-link" href={`/api/submissions/${activeSub.id}/file?inline=1`} target="_blank" rel="noreferrer">Open in tab</a>
                              <a className="text-link" href={`/api/submissions/${activeSub.id}/file`}>Download</a>
                            </div>
                          </div>
                          {/\.(png|jpe?g|webp|gif)$/i.test(activeSub.file_name) ? (
                            <img className="gclass-inline-img" src={`/api/submissions/${activeSub.id}/file?inline=1`} alt={activeSub.file_name} />
                          ) : (
                            <iframe className="gclass-inline-frame" src={`/api/submissions/${activeSub.id}/file?inline=1`} title={activeSub.file_name} />
                          )}
                        </div>
                      )}

                      <div className="gclass-grader-controls">
                        <div className="gclass-grader-score-row">
                          <label>
                            Score (out of {assignment.max_points})
                            <input
                              type="number"
                              min="0"
                              max={assignment.max_points}
                              value={activeDraft.grade}
                              onChange={(e) => setGradeDrafts((prev) => ({ ...prev, [activeSub.id]: { ...activeDraft, grade: e.target.value } }))}
                            />
                          </label>
                          <button
                            type="button"
                            className="button gclass-primary-btn"
                            disabled={busy || activeDraft.grade === ""}
                            onClick={() => onSaveGrade(activeSub.id, activeDraft.grade, activeDraft.feedback)}
                          >
                            Return
                          </button>
                        </div>
                        <label className="gclass-grader-feedback-field">
                          Private feedback
                          <textarea
                            rows={2}
                            placeholder="Add private comment for student..."
                            value={activeDraft.feedback}
                            onChange={(e) => setGradeDrafts((prev) => ({ ...prev, [activeSub.id]: { ...activeDraft, feedback: e.target.value } }))}
                          />
                        </label>
                      </div>
                    </>
                  ) : (
                    <div className="gclass-no-submission">
                      <p className="muted-copy">{activeStudent.name} has not turned in work for this assignment yet.</p>
                    </div>
                  )}
                </>
              ) : (
                <p className="muted-copy">Select a student on the left to inspect and grade their submission.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ClassroomWorkspace({ user, courses, dashboardAssignments = [], selectedCourseId, onSelectCourse, notify, go, onRefreshDashboard }) {
  const confirm = useConfirm();
  const [tab, setTab] = useState("stream");
  const [ws, setWs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(() => {
    try { return window.localStorage.getItem("coursepulse_right_sidebar") !== "expanded"; }
    catch { return true; }
  });

  function toggleRightSidebar() {
    setRightCollapsed((prev) => {
      const next = !prev;
      try { window.localStorage.setItem("coursepulse_right_sidebar", next ? "collapsed" : "expanded"); } catch {}
      return next;
    });
  }

  // Stream state
  const [composerOpen, setComposerOpen] = useState(false);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [commentDrafts, setCommentDrafts] = useState({});
  const [expandedComments, setExpandedComments] = useState({});

  // Classwork & Assignment detail state
  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [createKind, setCreateKind] = useState(null);
  const [activeTopic, setActiveTopic] = useState("All");
  const [workFilter, setWorkFilter] = useState("all");
  const [expandedId, setExpandedId] = useState(null);
  const [detailAssignmentId, setDetailAssignmentId] = useState(null);
  const [detailInitialTab, setDetailInitialTab] = useState("instructions");
  const [detailInitialStudentId, setDetailInitialStudentId] = useState(null);

  const [hwForm, setHwForm] = useState({ title: "", description: "", dueDate: "", maxPoints: 100, topic: "General" });
  const [matForm, setMatForm] = useState({ title: "", description: "", resourceUrl: "", topic: "General" });
  const [subText, setSubText] = useState("");
  const [subFile, setSubFile] = useState(null);

  // Instructor submissions / gradebook state
  const [allSubmissions, setAllSubmissions] = useState([]);
  const [gradeDrafts, setGradeDrafts] = useState({});
  const [previewFile, setPreviewFile] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const activeId = selectedCourseId || null;
  const queuedAssignmentRef = useRef(null);
  const createMenuRef = useRef(null);

  useEffect(() => {
    if (!previewFile) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setPreviewFile(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewFile]);

  useEffect(() => {
    if (!createMenuOpen) return undefined;
    const onPointerDown = (event) => {
      if (!createMenuRef.current?.contains(event.target)) setCreateMenuOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setCreateMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [createMenuOpen]);

  const loadWorkspace = useCallback(async () => {
    if (!activeId) { setWs(null); return; }
    setLoading(true);
    try {
      const data = await api(`/courses/${activeId}/workspace`);
      setWs(data);
      if (data.canManage) {
        const subRes = await api(`/courses/${activeId}/submissions`);
        setAllSubmissions(subRes.submissions || []);
      } else {
        setAllSubmissions([]);
      }
    } catch (error) {
      notify(error.message);
      setWs(null);
    } finally {
      setLoading(false);
    }
  }, [activeId, notify]);

  useEffect(() => {
    const queued = queuedAssignmentRef.current;
    queuedAssignmentRef.current = null;
    setDetailAssignmentId(queued ?? null);
    setExpandedId(null);
    setActiveTopic("All");
    setCreateKind(null);
    setCreateMenuOpen(false);
    setComposerOpen(false);
    setSubText("");
    setSubFile(null);
    loadWorkspace();
  }, [loadWorkspace]);

  const topics = useMemo(() => {
    if (!ws) return [];
    const set = new Set(["General"]);
    ws.assignments.forEach((a) => set.add(a.topic || "General"));
    ws.materials.forEach((m) => set.add(m.topic || "General"));
    return Array.from(set);
  }, [ws]);

  const streamFeed = useMemo(() => {
    if (!ws) return [];
    const teacherName = ws.instructor?.name || ws.course.instructor_name;
    const items = [
      ...ws.stream.map((post) => ({ kind: "announcement", sortAt: post.created_at, id: `ann-${post.id}`, data: post })),
      ...ws.assignments.map((a) => ({ kind: "assignment", sortAt: a.created_at, id: `hw-${a.id}`, author: teacherName, data: a })),
      ...ws.materials.map((m) => ({ kind: "material", sortAt: m.created_at, id: `mat-${m.id}`, author: m.author_name || teacherName, data: m })),
    ];
    return items.sort((a, b) => new Date(b.sortAt).getTime() - new Date(a.sortAt).getTime());
  }, [ws]);

  if (!courses.length) {
    return (
      <section className="page-width classroom-page">
        <EmptyPanel
          title={user.role === "student" ? "No enrolled classes yet." : "No classes assigned yet."}
          description={user.role === "student" ? "Join a course from the catalog to open Google Classroom." : "Create a course from Courses to start teaching."}
          action={user.role === "student" ? "Browse courses" : "Go to Courses"}
          onClick={() => go("courses")}
        />
      </section>
    );
  }

  function handleOpenCourse(courseId, nextTab = "stream", nextAssignmentId = null) {
    queuedAssignmentRef.current = nextAssignmentId;
    onSelectCourse(courseId);
    setTab(nextTab);
    setDetailAssignmentId(nextAssignmentId);
  }

  function openAssignmentDetail(assignmentId, subTab = "instructions", studentId = null) {
    setTab("classwork");
    setDetailInitialTab(subTab);
    setDetailInitialStudentId(studentId);
    setDetailAssignmentId(assignmentId);
    setSubText("");
    setSubFile(null);
  }

  if (!activeId) {
    return (
      <ClassroomClassesGrid
        user={user}
        courses={courses}
        dashboardAssignments={dashboardAssignments}
        onOpenCourse={handleOpenCourse}
        go={go}
      />
    );
  }

  const courseIndex = courses.findIndex((c) => c.id === activeId);
  const theme = getClassTheme(ws?.course || courses[Math.max(0, courseIndex)], Math.max(0, courseIndex));
  const detailAssignment = detailAssignmentId ? ws?.assignments.find((a) => a.id === detailAssignmentId) : null;

  async function copyClassCode(code) {
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied && typeof document !== "undefined") {
      try {
        const el = document.createElement("textarea");
        el.value = code;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        copied = document.execCommand("copy");
        document.body.removeChild(el);
      } catch {}
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2000);
    notify(copied ? `Class code ${code} copied.` : `Class code: ${code}`);
  }

  async function postAnnouncement(event) {
    event.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setBusy(true);
    try {
      await api(`/courses/${activeId}/announcements`, {
        method: "POST",
        body: JSON.stringify({ title: annTitle.trim(), body: annBody.trim() }),
      });
      setAnnTitle("");
      setAnnBody("");
      setComposerOpen(false);
      notify("Announcement posted to Stream.");
      await loadWorkspace();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function deleteAnnouncement(id) {
    const ok = await confirm({ title: "Delete announcement?", message: "This removes the post and its class comments.", confirmLabel: "Delete", tone: "danger" });
    if (!ok) return;
    try {
      await api(`/announcements/${id}`, { method: "DELETE" });
      await loadWorkspace();
    } catch (error) { notify(error.message); }
  }

  async function postComment(announcementId, event) {
    event.preventDefault();
    const text = (commentDrafts[announcementId] || "").trim();
    if (!text) return;
    setBusy(true);
    try {
      await api(`/announcements/${announcementId}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: text }),
      });
      setCommentDrafts((prev) => ({ ...prev, [announcementId]: "" }));
      setExpandedComments((prev) => ({ ...prev, [announcementId]: true }));
      await loadWorkspace();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function deleteComment(commentId) {
    try {
      await api(`/announcement-comments/${commentId}`, { method: "DELETE" });
      await loadWorkspace();
    } catch (error) { notify(error.message); }
  }

  async function createAssignment(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(`/courses/${activeId}/assignments`, {
        method: "POST",
        body: JSON.stringify(hwForm),
      });
      setHwForm({ title: "", description: "", dueDate: "", maxPoints: 100, topic: "General" });
      setCreateKind(null);
      notify("Assignment posted to Classwork.");
      await Promise.all([loadWorkspace(), onRefreshDashboard?.()]);
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function deleteAssignment(id) {
    const ok = await confirm({ title: "Delete assignment?", message: "All student submissions for this assignment will be removed.", confirmLabel: "Delete", tone: "danger" });
    if (!ok) return;
    try {
      await api(`/assignments/${id}`, { method: "DELETE" });
      if (detailAssignmentId === id) setDetailAssignmentId(null);
      await Promise.all([loadWorkspace(), onRefreshDashboard?.()]);
    } catch (error) { notify(error.message); }
  }

  async function createMaterial(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(`/courses/${activeId}/materials`, {
        method: "POST",
        body: JSON.stringify(matForm),
      });
      setMatForm({ title: "", description: "", resourceUrl: "", topic: "General" });
      setCreateKind(null);
      notify("Material posted to Classwork.");
      await loadWorkspace();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function deleteMaterial(id) {
    try {
      await api(`/materials/${id}`, { method: "DELETE" });
      await loadWorkspace();
    } catch (error) { notify(error.message); }
  }

  async function submitAssignment(assignmentId, event) {
    event.preventDefault();
    if (subText.trim().length < 5 && !subFile) {
      notify("Write at least 5 characters or attach a file.");
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append("content", subText);
      if (subFile) body.append("file", subFile);
      await api(`/assignments/${assignmentId}/submissions`, { method: "POST", body });
      setSubText("");
      setSubFile(null);
      notify("Work turned in.");
      await Promise.all([loadWorkspace(), onRefreshDashboard?.()]);
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function unsubmitAssignment(assignmentId) {
    const ok = await confirm({ title: "Unsubmit work?", message: "Your current submission will be withdrawn so you can resubmit.", confirmLabel: "Unsubmit", tone: "danger" });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`/assignments/${assignmentId}/submissions`, { method: "DELETE" });
      notify("Submission withdrawn.");
      await Promise.all([loadWorkspace(), onRefreshDashboard?.()]);
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function saveGrade(submissionId, grade, feedback) {
    setBusy(true);
    try {
      await api(`/submissions/${submissionId}/grade`, {
        method: "PATCH",
        body: JSON.stringify({ grade: Number(grade), feedback: feedback || "" }),
      });
      notify("Grade returned to student.");
      await loadWorkspace();
    } catch (error) { notify(error.message); }
    finally { setBusy(false); }
  }

  async function removeStudent(studentId, studentName) {
    const ok = await confirm({ title: `Remove ${studentName}?`, message: "They will be unenrolled from this class.", confirmLabel: "Remove", tone: "danger" });
    if (!ok) return;
    try {
      await api(`/courses/${activeId}/roster/${studentId}`, { method: "DELETE" });
      notify(`${studentName} removed from class.`);
      await Promise.all([loadWorkspace(), onRefreshDashboard?.()]);
    } catch (error) { notify(error.message); }
  }

  const filteredTopics = activeTopic === "All" ? topics : topics.filter((t) => t === activeTopic);

  const rightSections = [
    { id: "stream", label: "Stream", icon: "stream" },
    { id: "classwork", label: "Classwork", icon: "clipboard" },
    { id: "people", label: "People", icon: "users" },
    { id: "grades", label: "Grades", icon: "chart" },
  ];

  return (
    <section className="gclass-view gclass-shell" style={{ "--gclass-color": theme.bg, "--gclass-tint": theme.tint }}>
      <div className="gclass-main">
        <div className="gclass-mobile-bar">
          <button type="button" className="gclass-all-btn" onClick={() => { onSelectCourse(null); setDetailAssignmentId(null); }}>
            <Icon name="grid" size={16} /> Classes
          </button>
          <DropdownSelect
            compact
            ariaLabel="Switch class"
            className="gclass-course-select"
            value={activeId}
            minMenuWidth={240}
            onChange={(val) => { onSelectCourse(Number(val)); setDetailAssignmentId(null); }}
            options={courses.map((c) => ({ value: c.id, badge: c.code, label: c.title }))}
          />
          <div className="gclass-mobile-tabs">
            {rightSections.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`gclass-filter-pill ${tab === t.id && !detailAssignmentId ? "active" : ""}`}
                onClick={() => { setTab(t.id); setDetailAssignmentId(null); }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="page-width gclass-container">
        {loading && !ws ? (
          <div className="loading-card">Loading classroom…</div>
        ) : ws && detailAssignment ? (
          <AssignmentDetailView
            ws={ws}
            user={user}
            assignment={detailAssignment}
            allSubmissions={allSubmissions}
            busy={busy}
            subText={subText}
            setSubText={setSubText}
            subFile={subFile}
            setSubFile={setSubFile}
            onSubmitAssignment={submitAssignment}
            onUnsubmitAssignment={unsubmitAssignment}
            onDeleteAssignment={deleteAssignment}
            gradeDrafts={gradeDrafts}
            setGradeDrafts={setGradeDrafts}
            onSaveGrade={saveGrade}
            onPreviewFile={setPreviewFile}
            onBack={() => setDetailAssignmentId(null)}
            initialSubTab={detailInitialTab}
            initialStudentId={detailInitialStudentId}
          />
        ) : ws && (
          <>
            {tab === "stream" && (
              <div className="gclass-stream-shell">
                <header className="gclass-banner" style={{ backgroundColor: theme.bg }}>
                  <ClassroomBannerArtwork category={ws.course.category} />
                  <div className="gclass-banner-content">
                    <h1>{ws.course.title}</h1>
                    <p>{ws.course.code} · {ws.course.category} · {ws.course.level} · {ws.course.credits} credits</p>
                  </div>
                  <button
                    type="button"
                    className="gclass-banner-info-btn"
                    onClick={() => setShowInfo((v) => !v)}
                    aria-label="Class details"
                    title="Class details"
                  >
                    <Icon name="info" size={18} />
                  </button>
                </header>

                {showInfo && (
                  <div className="gclass-info-drawer card-panel">
                    <div><strong>Instructor</strong><span>{ws.instructor?.name || ws.course.instructor_name}</span></div>
                    <div><strong>Category</strong><span>{ws.course.category} · {ws.course.level}</span></div>
                    <div><strong>Enrolled</strong><span>{ws.classmates.length} / {ws.course.capacity} students</span></div>
                    {ws.course.description && <p className="gclass-info-desc">{ws.course.description}</p>}
                  </div>
                )}

                <div className="gclass-stream-grid">
                  <aside className="gclass-rail">
                    <div className="card-panel gclass-rail-card">
                      <div className="gclass-rail-head">
                        <span>Class code</span>
                        <button type="button" className={`gclass-icon-btn ${copiedCode ? "is-active" : ""}`} onClick={() => copyClassCode(ws.course.code)} title={copiedCode ? "Copied" : "Copy class code"} aria-label={copiedCode ? "Class code copied" : "Copy class code"}>
                          <Icon name={copiedCode ? "check" : "copy"} size={15} />
                        </button>
                      </div>
                      <strong className="gclass-code-display">{ws.course.code}</strong>
                    </div>

                    <div className="card-panel gclass-rail-card">
                      <h3>{ws.canManage ? "To review" : "Upcoming"}</h3>
                      {ws.canManage ? (
                        <div className="gclass-review-summary">
                          <p><strong>{allSubmissions.filter((s) => s.grade === null).length}</strong> submissions waiting to be graded across {ws.assignments.length} assignments.</p>
                          <button type="button" className="text-link" onClick={() => setTab("grades")}>Open Gradebook</button>
                        </div>
                      ) : ws.assignments.filter((a) => !a.my_submission).length ? (
                        <>
                          <ul className="upcoming-list">
                            {ws.assignments.filter((a) => !a.my_submission).slice(0, 4).map((a) => (
                              <li key={a.id}>
                                <small>Due {formatDate(a.due_date)}</small>
                                <button type="button" className="text-link" onClick={() => openAssignmentDetail(a.id)}>
                                  {a.title}
                                </button>
                              </li>
                            ))}
                          </ul>
                          <div className="gclass-rail-foot">
                            <button type="button" className="text-link" onClick={() => setTab("classwork")}>View all</button>
                          </div>
                        </>
                      ) : (
                        <>
                          <p className="muted-copy">Woohoo, no work due soon!</p>
                          <div className="gclass-rail-foot">
                            <button type="button" className="text-link" onClick={() => setTab("classwork")}>View all</button>
                          </div>
                        </>
                      )}
                    </div>
                  </aside>

                  <div className="gclass-stream-main">
                    {ws.canManage && (
                      composerOpen ? (
                        <form className="card-panel gclass-composer" onSubmit={postAnnouncement}>
                          <input
                            type="text"
                            placeholder="Announcement title"
                            value={annTitle}
                            onChange={(e) => setAnnTitle(e.target.value)}
                            required
                          />
                          <textarea
                            placeholder="Announce something to your class"
                            value={annBody}
                            onChange={(e) => setAnnBody(e.target.value)}
                            rows={3}
                            required
                          />
                          <div className="composer-actions">
                            <button type="button" className="button button-soft" onClick={() => setComposerOpen(false)}>Cancel</button>
                            <button type="submit" className="button gclass-primary-btn" disabled={busy}>Post</button>
                          </div>
                        </form>
                      ) : (
                        <button type="button" className="card-panel gclass-composer-trigger" onClick={() => setComposerOpen(true)}>
                          <span className="avatar">{initials(user.name)}</span>
                          <span>Announce something to your class</span>
                        </button>
                      )
                    )}

                    {streamFeed.length ? streamFeed.map((item) => {
                      if (item.kind === "assignment") {
                        const a = item.data;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className="card-panel gclass-stream-activity"
                            onClick={() => openAssignmentDetail(a.id)}
                          >
                            <span className="gclass-circle-icon"><Icon name="clipboard" size={18} /></span>
                            <div className="gclass-activity-text">
                              <strong>{item.author} posted a new assignment: {a.title}</strong>
                              <small>{formatDate(a.created_at)} · Due {formatDate(a.due_date)}</small>
                            </div>
                          </button>
                        );
                      }

                      if (item.kind === "material") {
                        const m = item.data;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className="card-panel gclass-stream-activity"
                            onClick={() => setTab("classwork")}
                          >
                            <span className="gclass-circle-icon is-material"><Icon name="doc" size={18} /></span>
                            <div className="gclass-activity-text">
                              <strong>{item.author} posted a new material: {m.title}</strong>
                              <small>{formatDate(m.created_at)}</small>
                            </div>
                          </button>
                        );
                      }

                      const post = item.data;
                      const commentsCollapsed = expandedComments[post.id] === false;
                      const visibleComments = commentsCollapsed ? [] : post.comments;

                      return (
                        <article className="card-panel gclass-stream-post" key={item.id}>
                          <div className="stream-post-head">
                            <div className="avatar">{initials(post.author_name)}</div>
                            <div>
                              <strong>{post.author_name}</strong>
                              <small>{formatDate(post.created_at, { dateStyle: "medium", timeStyle: "short" })}</small>
                            </div>
                            {ws.canManage && (
                              <button type="button" className="icon-button" onClick={() => deleteAnnouncement(post.id)} aria-label="Delete announcement">
                                <Icon name="close" size={15} />
                              </button>
                            )}
                          </div>
                          <h4>{post.title}</h4>
                          <p className="stream-post-body">{post.body}</p>

                          <div className="stream-comments">
                            {post.comments.length > 0 && (
                              <button
                                type="button"
                                className="gclass-comments-toggle"
                                aria-expanded={!commentsCollapsed}
                                onClick={() => setExpandedComments((prev) => ({ ...prev, [post.id]: commentsCollapsed }))}
                              >
                                <Icon name="users" size={14} /> {post.comments.length} class comment{post.comments.length === 1 ? "" : "s"}
                              </button>
                            )}
                            {visibleComments.map((c) => (
                              <div className="stream-comment" key={c.id}>
                                <div className="avatar">{initials(c.author_name)}</div>
                                <div className="stream-comment-body">
                                  <div className="stream-comment-meta">
                                    <strong>{c.author_name}</strong>
                                    <small>{formatDate(c.created_at, { dateStyle: "medium", timeStyle: "short" })}</small>
                                    {(c.user_id === user.id || ws.canManage) && (
                                      <button type="button" className="text-link danger-link" onClick={() => deleteComment(c.id)}>Delete</button>
                                    )}
                                  </div>
                                  <p>{c.body}</p>
                                </div>
                              </div>
                            ))}
                            <form className="gclass-comment-form" onSubmit={(e) => postComment(post.id, e)}>
                              <span className="avatar">{initials(user.name)}</span>
                              <input
                                type="text"
                                placeholder="Add class comment…"
                                value={commentDrafts[post.id] || ""}
                                onChange={(e) => setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                              />
                              <button type="submit" className="gclass-send-btn" disabled={busy || !(commentDrafts[post.id] || "").trim()} aria-label="Post comment">
                                <Icon name="send" size={16} />
                              </button>
                            </form>
                          </div>
                        </article>
                      );
                    }) : (
                      <EmptyPanel title="No posts in Stream yet." description="Announcements, assignments, and materials will appear here." />
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === "classwork" && (
              <div className="gclass-classwork-shell">
                <div className="gclass-classwork-toolbar">
                  {ws.canManage ? (
                    <div className="gclass-create-wrap" ref={createMenuRef}>
                      <button
                        type="button"
                        className={`button gclass-create-btn ${createMenuOpen ? "is-open" : ""}`}
                        aria-haspopup="menu"
                        aria-expanded={createMenuOpen}
                        onClick={() => setCreateMenuOpen((v) => !v)}
                      >
                        <Icon name="plus" size={17} /> Create <Icon name="chevronDown" size={14} />
                      </button>
                      {createMenuOpen && (
                        <div className="gclass-create-menu" role="menu">
                          <button type="button" role="menuitem" onClick={() => { setCreateKind("assignment"); setCreateMenuOpen(false); }}>
                            <span className="gclass-create-menu-icon"><Icon name="clipboard" size={15} /></span>
                            <span>Assignment</span>
                          </button>
                          <button type="button" role="menuitem" onClick={() => { setCreateKind("material"); setCreateMenuOpen(false); }}>
                            <span className="gclass-create-menu-icon"><Icon name="doc" size={15} /></span>
                            <span>Material</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="gclass-work-filters">
                      {[
                        { id: "all", label: "All work" },
                        { id: "assigned", label: "Assigned" },
                        { id: "turned_in", label: "Turned in" },
                        { id: "graded", label: "Graded" },
                      ].map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`gclass-filter-pill ${workFilter === f.id ? "active" : ""}`}
                          onClick={() => setWorkFilter(f.id)}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {createKind === "assignment" && ws.canManage && (
                  <form className="card-panel classwork-form" onSubmit={createAssignment}>
                    <h3>Create Assignment</h3>
                    <div className="form-grid-2">
                      <label>Title<input required value={hwForm.title} onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })} /></label>
                      <label>Topic<input value={hwForm.topic} onChange={(e) => setHwForm({ ...hwForm, topic: e.target.value })} placeholder="General" /></label>
                      <label>Due date<input type="datetime-local" required value={hwForm.dueDate} onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })} /></label>
                      <label>Points<input type="number" min="1" max="1000" required value={hwForm.maxPoints} onChange={(e) => setHwForm({ ...hwForm, maxPoints: e.target.value })} /></label>
                    </div>
                    <label>Instructions<textarea required rows={3} value={hwForm.description} onChange={(e) => setHwForm({ ...hwForm, description: e.target.value })} /></label>
                    <div className="composer-actions">
                      <button type="button" className="button button-soft" onClick={() => setCreateKind(null)}>Cancel</button>
                      <button type="submit" className="button gclass-primary-btn" disabled={busy}>Assign</button>
                    </div>
                  </form>
                )}

                {createKind === "material" && ws.canManage && (
                  <form className="card-panel classwork-form" onSubmit={createMaterial}>
                    <h3>Create Material</h3>
                    <div className="form-grid-2">
                      <label>Title<input required value={matForm.title} onChange={(e) => setMatForm({ ...matForm, title: e.target.value })} /></label>
                      <label>Topic<input value={matForm.topic} onChange={(e) => setMatForm({ ...matForm, topic: e.target.value })} placeholder="General" /></label>
                    </div>
                    <label>Resource URL (optional)<input type="url" placeholder="https://…" value={matForm.resourceUrl} onChange={(e) => setMatForm({ ...matForm, resourceUrl: e.target.value })} /></label>
                    <label>Description<textarea rows={2} value={matForm.description} onChange={(e) => setMatForm({ ...matForm, description: e.target.value })} /></label>
                    <div className="composer-actions">
                      <button type="button" className="button button-soft" onClick={() => setCreateKind(null)}>Cancel</button>
                      <button type="submit" className="button gclass-primary-btn" disabled={busy}>Post</button>
                    </div>
                  </form>
                )}

                <div className="gclass-classwork-layout">
                  <aside className="gclass-topic-rail">
                    <button type="button" className={`gclass-topic-link ${activeTopic === "All" ? "active" : ""}`} onClick={() => setActiveTopic("All")}>
                      All topics
                    </button>
                    {topics.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        className={`gclass-topic-link ${activeTopic === topic ? "active" : ""}`}
                        onClick={() => setActiveTopic(topic)}
                      >
                        {topic}
                      </button>
                    ))}
                  </aside>

                  <div className="gclass-classwork-main">
                    {filteredTopics.map((topic) => {
                      const topicAssignments = ws.assignments.filter((a) => {
                        if ((a.topic || "General") !== topic) return false;
                        if (ws.canManage || workFilter === "all") return true;
                        const s = a.my_submission;
                        if (workFilter === "assigned") return !s;
                        if (workFilter === "turned_in") return Boolean(s && s.grade === null);
                        if (workFilter === "graded") return Boolean(s && s.grade !== null);
                        return true;
                      });
                      const topicMaterials = (ws.canManage || workFilter === "all")
                        ? ws.materials.filter((m) => (m.topic || "General") === topic)
                        : [];
                      if (!topicAssignments.length && !topicMaterials.length) return null;

                      return (
                        <section className="gclass-topic-section" key={topic}>
                          <h2 className="gclass-topic-heading">{topic}</h2>

                          <div className="gclass-topic-list">
                            {topicMaterials.map((m) => {
                              const isMatOpen = expandedId === `mat-${m.id}`;
                              return (
                                <div className={`gclass-work-row ${isMatOpen ? "is-open" : ""}`} key={`mat-${m.id}`}>
                                  <button type="button" className="gclass-work-row-head" onClick={() => setExpandedId(isMatOpen ? null : `mat-${m.id}`)}>
                                    <span className="gclass-circle-icon is-material"><Icon name="doc" size={16} /></span>
                                    <strong className="gclass-work-title">{m.title}</strong>
                                    <span className="gclass-work-meta">Posted {formatDate(m.created_at)}</span>
                                  </button>
                                  {isMatOpen && (
                                    <div className="gclass-work-row-body">
                                      {m.description && <p>{m.description}</p>}
                                      <div className="gclass-work-row-foot">
                                        {m.resource_url && (
                                          <a className="button button-soft" href={m.resource_url} target="_blank" rel="noreferrer">Open material</a>
                                        )}
                                        {ws.canManage && (
                                          <button type="button" className="text-link danger-link" onClick={() => deleteMaterial(m.id)}>Delete</button>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}

                            {topicAssignments.map((a) => {
                              const isOpen = expandedId === `hw-${a.id}`;
                              const mySub = a.my_submission;
                              return (
                                <div className={`gclass-work-row ${isOpen ? "is-open" : ""}`} key={`hw-${a.id}`}>
                                  <button type="button" className="gclass-work-row-head" onClick={() => setExpandedId(isOpen ? null : `hw-${a.id}`)}>
                                    <span className="gclass-circle-icon"><Icon name="clipboard" size={16} /></span>
                                    <strong className="gclass-work-title">{a.title}</strong>
                                    <span className="gclass-work-meta">Due {formatDate(a.due_date)}</span>
                                    {ws.canManage ? (
                                      <span className="gclass-status">{a.submission_count} turned in</span>
                                    ) : mySub?.grade !== null && mySub?.grade !== undefined ? (
                                      <span className="gclass-status is-graded">{mySub.grade}/{a.max_points}</span>
                                    ) : mySub ? (
                                      <span className="gclass-status is-done">Turned in</span>
                                    ) : (
                                      <span className="gclass-status">Assigned</span>
                                    )}
                                  </button>

                                  {isOpen && (
                                    <div className="gclass-work-row-body">
                                      <p>{a.description}</p>
                                      {ws.canManage && (
                                        <div className="gclass-mini-stats">
                                          <div><strong>{a.submission_count}</strong><span>Turned in</span></div>
                                          <div><strong>{Math.max(0, ws.classmates.length - a.submission_count)}</strong><span>Assigned</span></div>
                                          <div><strong>{a.graded_count}</strong><span>Graded</span></div>
                                        </div>
                                      )}
                                      <div className="gclass-work-row-foot">
                                        <button type="button" className="text-link gclass-open-detail-link" onClick={() => openAssignmentDetail(a.id, ws.canManage ? "student_work" : "instructions")}>
                                          {ws.canManage ? "View instructions & review work" : "View assignment"}
                                        </button>
                                        {ws.canManage && (
                                          <button type="button" className="text-link danger-link" onClick={() => deleteAssignment(a.id)}>Delete</button>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })}

                    {!ws.assignments.length && !ws.materials.length && (
                      <EmptyPanel title="No classwork yet." description="Assignments and materials posted for this class will appear here." />
                    )}
                  </div>
                </div>
              </div>
            )}

            {tab === "people" && (
              <div className="gclass-people-shell">
                <section className="gclass-people-section">
                  <div className="gclass-people-head">
                    <h2>Teachers</h2>
                  </div>
                  {ws.instructor && (
                    <div className="classroom-person-row">
                      <div className="avatar">{initials(ws.instructor.name)}</div>
                      <div>
                        <strong>{ws.instructor.name}</strong>
                        <small>{ws.instructor.email}</small>
                      </div>
                    </div>
                  )}
                </section>

                <section className="gclass-people-section">
                  <div className="gclass-people-head">
                    <h2>{ws.canManage ? "Students" : "Classmates"}</h2>
                    <span>{ws.classmates.length} students</span>
                  </div>
                  {ws.classmates.length ? ws.classmates.map((student) => (
                    <div className="classroom-person-row" key={student.id}>
                      <div className="avatar">{initials(student.name)}</div>
                      <div className="classroom-person-info">
                        <strong>{student.name}</strong>
                        <small>{student.email}</small>
                      </div>
                      {ws.canManage && (
                        <button type="button" className="text-link danger-link" onClick={() => removeStudent(student.id, student.name)}>
                          Remove
                        </button>
                      )}
                    </div>
                  )) : <p className="muted-copy">No students enrolled yet.</p>}
                </section>
              </div>
            )}

            {tab === "grades" && (
              <div className="gclass-grades-shell card-panel">
                {ws.canManage ? (
                  <>
                    <div className="gclass-grades-head">
                      <div>
                        <h2>Gradebook</h2>
                        <p className="muted-copy">Edit scores directly in any turned-in cell or click Open to inspect student work.</p>
                      </div>
                    </div>
                    {ws.classmates.length && ws.assignments.length ? (
                      <div className="gradebook-scroll">
                        <table className="gradebook-table gclass-gradebook">
                          <thead>
                            <tr>
                              <th>Student</th>
                              <th>Overall</th>
                              {ws.assignments.map((a) => (
                                <th key={a.id}>
                                  <button type="button" className="text-link" onClick={() => openAssignmentDetail(a.id, "student_work")}>
                                    {a.title}
                                  </button>
                                  <small>Due {formatDate(a.due_date)} · /{a.max_points}</small>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            <tr className="gclass-avg-row">
                              <td>Class average</td>
                              <td>—</td>
                              {ws.assignments.map((a) => {
                                const graded = allSubmissions.filter((s) => s.assignment_id === a.id && s.grade !== null);
                                const avg = graded.length ? Math.round((graded.reduce((sum, s) => sum + Number(s.grade), 0) / graded.length) * 10) / 10 : null;
                                return <td key={a.id}>{avg !== null ? `${avg} / ${a.max_points}` : "—"}</td>;
                              })}
                            </tr>
                            {ws.classmates.map((st) => {
                              const studentSubs = allSubmissions.filter((s) => s.student_id === st.id && s.grade !== null);
                              const totalEarned = studentSubs.reduce((sum, s) => sum + Number(s.grade), 0);
                              const totalPossible = studentSubs.reduce((sum, s) => sum + Number(s.max_points || 100), 0);
                              const overall = totalPossible > 0 ? `${Math.round((totalEarned / totalPossible) * 100)}%` : "—";
                              return (
                                <tr key={st.id}>
                                  <td>
                                    <div className="gclass-gradebook-student">
                                      <span className="avatar">{initials(st.name)}</span>
                                      <strong>{st.name}</strong>
                                    </div>
                                  </td>
                                  <td><strong>{overall}</strong></td>
                                  {ws.assignments.map((a) => {
                                    const sub = allSubmissions.find((s) => s.assignment_id === a.id && s.student_id === st.id);
                                    const draft = sub ? gradeDrafts[sub.id] || { grade: sub.grade ?? "", feedback: sub.feedback || "" } : null;
                                    return (
                                      <td key={a.id}>
                                        {sub ? (
                                          <div className="gclass-grade-cell">
                                            <input
                                              type="number"
                                              min="0"
                                              max={a.max_points}
                                              placeholder={`/${a.max_points}`}
                                              value={draft.grade}
                                              onChange={(e) => setGradeDrafts((prev) => ({ ...prev, [sub.id]: { ...draft, grade: e.target.value } }))}
                                              onKeyDown={(e) => {
                                                if (e.key === "Enter" && draft.grade !== "") {
                                                  e.preventDefault();
                                                  saveGrade(sub.id, draft.grade, draft.feedback);
                                                }
                                              }}
                                            />
                                            <button
                                              type="button"
                                              className="text-link"
                                              title="Review & return work"
                                              onClick={() => openAssignmentDetail(a.id, "student_work", st.id)}
                                            >
                                              Open
                                            </button>
                                            {String(draft.grade) !== String(sub.grade ?? "") && draft.grade !== "" && (
                                              <button
                                                type="button"
                                                className="text-link"
                                                disabled={busy}
                                                onClick={() => saveGrade(sub.id, draft.grade, draft.feedback)}
                                              >
                                                Save
                                              </button>
                                            )}
                                          </div>
                                        ) : (
                                          <span className="muted-copy">Missing</span>
                                        )}
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : <p className="muted-copy">Gradebook will populate once students and assignments exist.</p>}
                  </>
                ) : (
                  <>
                    <div className="gclass-grades-head">
                      <div>
                        <h2>Your grades</h2>
                        <p className="muted-copy">Click any assignment to view instructions, your submission, or feedback.</p>
                      </div>
                      {(() => {
                        const graded = ws.assignments.filter((a) => a.my_submission && a.my_submission.grade !== null);
                        const earned = graded.reduce((sum, a) => sum + Number(a.my_submission.grade), 0);
                        const possible = graded.reduce((sum, a) => sum + Number(a.max_points), 0);
                        return (
                          <div className="gclass-overall-chip">
                            <strong>{possible > 0 ? `${Math.round((earned / possible) * 100)}%` : "—"}</strong>
                            <span>Overall average</span>
                          </div>
                        );
                      })()}
                    </div>
                    {ws.assignments.length ? (
                      <div className="gradebook-scroll">
                        <table className="gradebook-table">
                          <thead>
                            <tr>
                              <th>Assignment</th>
                              <th>Due</th>
                              <th>Status</th>
                              <th>Score</th>
                              <th>Feedback</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ws.assignments.map((a) => {
                              const s = a.my_submission;
                              return (
                                <tr key={a.id}>
                                  <td>
                                    <button type="button" className="text-link" onClick={() => openAssignmentDetail(a.id)}>
                                      {a.title}
                                    </button>
                                  </td>
                                  <td className="gclass-nowrap">{formatDate(a.due_date)}</td>
                                  <td>
                                    {s?.grade !== null && s?.grade !== undefined
                                      ? <span className="gclass-status is-graded">Graded</span>
                                      : s ? <span className="gclass-status is-done">Turned in</span> : <span className="gclass-status">Assigned</span>}
                                  </td>
                                  <td className="gclass-nowrap">{s?.grade !== null && s?.grade !== undefined ? `${s.grade} / ${a.max_points}` : `— / ${a.max_points}`}</td>
                                  <td>{s?.feedback || "—"}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : <p className="muted-copy">No assignments in this class yet.</p>}
                  </>
                )}
              </div>
            )}
          </>
        )}
        </div>
      </div>

      <aside className={`sidebar gclass-rightbar ${rightCollapsed ? "is-collapsed" : ""}`} aria-label="Classroom menu">
        <div className="sidebar-header">
          <button
            type="button"
            className="sidebar-toggle"
            onClick={toggleRightSidebar}
            aria-label={rightCollapsed ? "Expand classroom menu" : "Minimize classroom menu"}
            title={rightCollapsed ? "Expand classroom menu" : "Minimize classroom menu"}
          >
            <Icon name="sidebar" size={17} />
          </button>
          <span className="brand-wordmark gclass-rightbar-title">Class<span>room</span></span>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Class</div>
          <div className="sidebar-menu">
            <button
              type="button"
              className="sidebar-link"
              onClick={() => { onSelectCourse(null); setDetailAssignmentId(null); }}
              title={rightCollapsed ? "All classes" : undefined}
              aria-label="All classes"
            >
              <span className="sidebar-link-icon"><Icon name="grid" size={19} /></span>
              <span className="sidebar-link-label">All classes</span>
            </button>

            {rightCollapsed ? (
              <button
                type="button"
                className="sidebar-link"
                onClick={() => setRightCollapsed(false)}
                title={`Switch class (${ws?.course?.code || ""})`}
                aria-label="Switch class"
              >
                <span className="sidebar-link-icon"><Icon name="book" size={19} /></span>
                <span className="sidebar-link-label">Switch class</span>
              </button>
            ) : (
              <div className="gclass-sidebar-select-wrap">
                <DropdownSelect
                  compact
                  alignRight
                  minMenuWidth={248}
                  ariaLabel="Switch class"
                  className="gclass-sidebar-select-box"
                  value={activeId}
                  onChange={(val) => { onSelectCourse(Number(val)); setDetailAssignmentId(null); }}
                  options={courses.map((c) => ({ value: c.id, badge: c.code, label: c.title }))}
                />
              </div>
            )}
          </div>

          <div className="sidebar-section-label gclass-rightbar-section">Sections</div>
          <div className="sidebar-menu">
            {rightSections.map((t) => {
              const isActive = tab === t.id && !detailAssignmentId;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`sidebar-link ${isActive ? "active" : ""}`}
                  onClick={() => { setTab(t.id); setDetailAssignmentId(null); if (t.id !== "stream") setShowInfo(false); }}
                  title={rightCollapsed ? t.label : undefined}
                  aria-label={t.label}
                >
                  <span className="sidebar-link-icon"><Icon name={t.icon} size={19} /></span>
                  <span className="sidebar-link-label">{t.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className={`sidebar-link ${showInfo && tab === "stream" && !detailAssignmentId ? "active" : ""}`}
            onClick={() => { setTab("stream"); setDetailAssignmentId(null); setShowInfo((v) => !v); }}
            title={rightCollapsed ? "Class info" : undefined}
            aria-label="Toggle class info"
          >
            <span className="sidebar-link-icon"><Icon name="info" size={19} /></span>
            <span className="sidebar-link-label">Class info</span>
          </button>
        </div>
      </aside>

      {previewFile && (
        <div className="modal-backdrop" onClick={() => setPreviewFile(null)}>
          <div className="modal-card file-preview-modal" onClick={(e) => e.stopPropagation()}>
            <div className="file-preview-head">
              <strong>{previewFile.name}</strong>
              <div className="row-actions">
                <a className="text-link" href={`/api/submissions/${previewFile.id}/file?inline=1`} target="_blank" rel="noreferrer">Open in tab</a>
                <a className="text-link" href={`/api/submissions/${previewFile.id}/file`}>Download</a>
                <button type="button" className="modal-close" onClick={() => setPreviewFile(null)} aria-label="Close preview">
                  <Icon name="close" />
                </button>
              </div>
            </div>
            {/\.(png|jpe?g|webp|gif)$/i.test(previewFile.name) ? (
              <img className="file-preview-img" src={`/api/submissions/${previewFile.id}/file?inline=1`} alt={previewFile.name} />
            ) : (
              <iframe className="file-preview-frame" src={`/api/submissions/${previewFile.id}/file?inline=1`} title={previewFile.name} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

createRoot(document.getElementById("root")).render(<React.StrictMode><ConfirmProvider><App /></ConfirmProvider></React.StrictMode>);
