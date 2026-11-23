
import { useState, useEffect } from "react";
import {
    LayoutDashboard,
    CheckSquare,
    CalendarDays,
    ChartNoAxesCombined,
    Settings,
    Bell,
    Sun,
    Moon,
    PanelLeftClose,
    PanelLeftOpen,
    LogOut,
    UserRound,
    Zap,
    Menu,
     X,
     Info
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import "./AppShell.css";
import Dashboard from "../../pages/Dashboard";
import Tasks from "../../pages/Tasks";
import Planner from "../../pages/Planner";
import Insights from "../../pages/Insights";
import Account from "../../pages/Account";
import About from "../../pages/About";

const navigation = [
    { label: "Dashboard", icon: LayoutDashboard },
    { label: "My Tasks", icon: CheckSquare },
    { label: "Planner", icon: CalendarDays },
    { label: "Insights", icon: ChartNoAxesCombined },
];

const pageToUrl = {
    "Dashboard": "/",
    "My Tasks": "/?page=tasks",
    "Planner": "/?page=planner",
    "Insights": "/?page=insights",
    "Account": "/?page=account",
    "About TaskForge": "/?page=about",
};

function getPageFromUrl() {
    const page = new URLSearchParams(window.location.search).get("page");

    const urlToPage = {
        tasks: "My Tasks",
        planner: "Planner",
        insights: "Insights",
        account: "Account",
        about: "About TaskForge",
    };

    return urlToPage[page] || "Dashboard";
}

function AppShell() {
    const { signOut } = useAuth();

   const [activePage, setActivePage] = useState(getPageFromUrl);
    const [collapsed, setCollapsed] = useState(true);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [darkMode, setDarkMode] = useState(false);

    useEffect(() => {
        const savedTheme = localStorage.getItem("taskforge-theme");
        const isDark = savedTheme === "dark";

        setDarkMode(isDark);
        document.documentElement.setAttribute(
            "data-theme",
            isDark ? "dark" : "light"
        );
    }, []);

    // Keep TaskForge navigation connected to browser history
useEffect(() => {
    const handlePopState = () => {
        setActivePage(getPageFromUrl());
        setMobileOpen(false);
    };

    window.addEventListener("popstate", handlePopState);

    return () => {
        window.removeEventListener("popstate", handlePopState);
    };
}, []);

// Navigate between TaskForge pages
const navigateToPage = (page) => {
    if (page === activePage) {
        setMobileOpen(false);
        return;
    }

    window.history.pushState(
        { taskForgePage: page },
        "",
        pageToUrl[page]
    );

    setActivePage(page);
    setMobileOpen(false);
};

    const toggleTheme = () => {
        const nextTheme = !darkMode;

        setDarkMode(nextTheme);

        document.documentElement.setAttribute(
            "data-theme",
            nextTheme ? "dark" : "light"
        );

        localStorage.setItem(
            "taskforge-theme",
            nextTheme ? "dark" : "light"
        );
    };



    return (
        <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""} ${mobileOpen ? "mobile-sidebar-open" : ""}`}>

            {/* SIDEBAR */}
            <aside className="app-sidebar">

        <div className="sidebar-brand">
    <div className="sidebar-logo">
        <Zap size={23} />
    </div>

    {(!collapsed || mobileOpen) && (
        <div className="sidebar-brand-text">
            <h2>TASKFORGE</h2>
            <span>FORGED FOR PROGRESS</span>
        </div>
    )}

    <button
        className="sidebar-mobile-close"
        onClick={() => setMobileOpen(false)}
        aria-label="Close sidebar"
        title="Close sidebar"
    >
        <X size={20} />
    </button>
</div>

                <div className="sidebar-section-label">
                    {(!collapsed || mobileOpen) && "WORKSPACE"}
                </div>

                <nav className="sidebar-navigation">
                    {navigation.map(({ label, icon: Icon }) => (
                        <button
                            key={label}
                            className={`sidebar-link ${
                                activePage === label ? "active" : ""
                            }`}
onClick={() => navigateToPage(label)}
                            title={collapsed ? label : ""}
                        >
                            <Icon size={19} strokeWidth={1.9} />
                            {(!collapsed || mobileOpen) && <span>{label}</span>}
                        </button>
                    ))}
                </nav>

                <div className="sidebar-bottom">
                    <div className="sidebar-section-label">
                        {(!collapsed || mobileOpen) && "PREFERENCES"}
                    </div>

                    <button
                        className={`sidebar-link ${
                            activePage === "Account" ? "active" : ""
                        }`}
onClick={() => navigateToPage("Account")}
                        title={collapsed ? "Account" : ""}
                    >
                        <Settings size={19} />
                        {(!collapsed || mobileOpen) && <span>Account</span>}
                    </button>

                    <button
    className={`sidebar-link ${
        activePage === "About TaskForge" ? "active" : ""
    }`}
    onClick={() => navigateToPage("About TaskForge")}
    title={collapsed ? "About TaskForge" : ""}
>
    <Info size={19} />
    {(!collapsed || mobileOpen) && <span>About TaskForge</span>}
</button>

                    <button
    className="sidebar-link sidebar-signout"
    onClick={signOut}
    title="Sign out"
>
    <LogOut size={19} />
    {(!collapsed || mobileOpen) && <span>Sign Out</span>}
</button>

                </div>
            </aside>

            {mobileOpen && (
    <button
        className="sidebar-backdrop"
        onClick={() => setMobileOpen(false)}
        aria-label="Close sidebar"
    />
)}

            {/* MAIN AREA */}
            <div className="app-main">

                {/* STICKY HEADER */}
                <header className="app-header">

                    <div className="header-left">
                       <button
    className="icon-button sidebar-toggle"
    onClick={() => {
        if (window.matchMedia("(max-width: 760px)").matches) {
            setMobileOpen(open => !open);
        } else {
            setCollapsed(value => !value);
        }
    }}
    title="Toggle sidebar"
    aria-label="Toggle sidebar"
>
    <span className="desktop-toggle-icon">
        {collapsed
            ? <PanelLeftOpen size={19} />
            : <PanelLeftClose size={19} />
        }
    </span>

    <span className="mobile-toggle-icon">
        <Menu size={21} />
    </span>
</button>

                        <div className="header-breadcrumb">
                            <span>Workspace</span>
                            <span className="breadcrumb-divider">/</span>
                            <strong>{activePage}</strong>
                        </div>
                    </div>

                    <div className="header-actions">

                        <button
                            className="icon-button"
                            onClick={toggleTheme}
                            title={darkMode ? "Switch to light theme" : "Switch to dark theme"}
                        >
                            {darkMode
                                ? <Sun size={19} />
                                : <Moon size={19} />
                            }
                        </button>

                        <button
                            className="icon-button notification-button"
                            title="Notifications"
                        >
                            <Bell size={19} />
                            <span className="notification-indicator" />
                        </button>

                        
                    </div>
                </header>

                {/* PAGE CONTENT */}
<main className="app-content">

    {/* Hide the generic heading on Dashboard */}
    {activePage !== "Dashboard" && (
        <div className="page-heading">
            <div>
                <span className="page-eyebrow">YOUR PRODUCTIVITY SPACE</span>
                <h1>{activePage}</h1>
              <p>
    {activePage === "About TaskForge"
        ? "Discover the purpose and features behind your productivity workspace."
        : `Manage your ${activePage.toLowerCase()} and stay on track.`}
</p>
            </div>
        </div>
    )}

{activePage === "Dashboard" ? (
    <Dashboard />
) : activePage === "My Tasks" ? (
    <Tasks />
) : activePage === "Planner" ? (
    <Planner />
) : activePage === "Insights" ? (
    <Insights /> 
) : activePage === "Account" ? (
    <Account />
) : activePage === "About TaskForge" ? (
    <About />
) : (
    <section className="page-placeholder">
        <div className="placeholder-icon">
            {activePage === "Insights" && (
                <ChartNoAxesCombined size={27} />
            )}
            {activePage === "Account" && (
                <UserRound size={27} />
            )}
        </div>

        <h2>{activePage} is taking shape.</h2>
        <p>
            We're building this section step by step.
            Your existing TaskForge features will be integrated here.
        </p>
    </section>
)}
</main>
            </div>
        </div>
    );
}

export default AppShell;