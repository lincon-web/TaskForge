
import {
    Zap,
    LayoutDashboard,
    CheckSquare,
    CalendarDays,
    ChartNoAxesCombined,
    Bell,
    Target,
    Layers3,
    ArrowUpRight
} from "lucide-react";

import "./About.css";

const features = [
    {
        icon: LayoutDashboard,
        title: "Your Dashboard",
        description:
            "Get a clear overview of your productivity, tasks and progress from one central workspace."
    },
    {
        icon: CheckSquare,
        title: "Task Management",
        description:
            "Create, organise and prioritise tasks while keeping track of what needs your attention."
    },
    {
        icon: CalendarDays,
        title: "Planner",
        description:
            "Structure your day, organise your schedule and make time for the things that matter."
    },
    {
        icon: ChartNoAxesCombined,
        title: "Productivity Insights",
        description:
            "Understand your progress through useful productivity statistics and activity insights."
    },
    {
        icon: Bell,
        title: "Smart Reminders",
        description:
            "Stay aware of upcoming tasks and deadlines with configurable reminders and device notifications."
    },
    {
        icon: Layers3,
        title: "Personal Workspace",
        description:
            "Keep your productivity tools together in one organised space that works across your devices."
    }
];

function About() {
    return (
        <div className="about-page">

            {/* HERO */}
            <section className="about-hero">
                <div className="about-hero-content">
                    <div className="about-brand-tag">
                        <Zap size={14} />
                        <span>YOUR PRODUCTIVITY SPACE</span>
                    </div>

                    <h2>
                        Make every day
                        <span> count.</span>
                    </h2>

                    <p>
                        TaskForge is a productivity workspace designed to
                        help you organise your responsibilities, plan your
                        time and make meaningful progress towards your goals.
                    </p>

                    <div className="about-hero-points">
                        <div>
                            <CheckSquare size={16} />
                            <span>Stay organised</span>
                        </div>

                        <div>
                            <Target size={16} />
                            <span>Stay focused</span>
                        </div>

                        <div>
                            <ChartNoAxesCombined size={16} />
                            <span>Track progress</span>
                        </div>
                    </div>
                </div>

                <div className="about-hero-visual">
                    <div className="about-visual-glow" />

                    <div className="about-visual-card">
                        <div className="about-visual-icon">
                            <Zap size={38} />
                        </div>

                        <strong>TASKFORGE</strong>
                        <span>FORGED FOR PROGRESS</span>

                        <div className="about-visual-line" />

                        <div className="about-visual-status">
                            <span />
                            Built for better productivity
                        </div>
                    </div>
                </div>
            </section>

            {/* PURPOSE */}
            <section className="about-purpose">
                <div className="about-section-label">
                    <span>01</span>
                    OUR PURPOSE
                </div>

                <div className="about-purpose-content">
                    <h2>
                        Productivity should feel
                        <span> intentional.</span>
                    </h2>

                    <p>
                        Staying productive is not simply about doing more.
                        It is about knowing what matters, managing your time
                        effectively and making consistent progress.
                    </p>

                    <p>
                        TaskForge brings essential productivity tools into
                        one workspace, helping you move from scattered
                        responsibilities to a more organised way of working.
                    </p>
                </div>
            </section>

            {/* FEATURES */}
            <section className="about-features">
                <div className="about-section-heading">
                    <div>
                        <div className="about-section-label">
                            <span>02</span>
                            WHAT YOU CAN DO
                        </div>

                        <h2>Everything in one workspace.</h2>

                        <p>
                            The tools you need to organise your work and
                            keep moving forward.
                        </p>
                    </div>
                </div>

                <div className="about-feature-grid">
                    {features.map((feature, index) => {
                        const Icon = feature.icon;

                        return (
                            <article
                                className="about-feature-card"
                                key={feature.title}
                            >
                                <div className="about-feature-top">
                                    <div className="about-feature-icon">
                                        <Icon size={21} />
                                    </div>

                                    <span>
                                        {String(index + 1).padStart(2, "0")}
                                    </span>
                                </div>

                                <h3>{feature.title}</h3>

                                <p>{feature.description}</p>
                            </article>
                        );
                    })}
                </div>
            </section>

            {/* PHILOSOPHY */}
            <section className="about-philosophy">
                <div className="about-section-label">
                    <span>03</span>
                    THE TASKFORGE APPROACH
                </div>

                <div className="about-philosophy-content">
                    <div className="about-philosophy-icon">
                        <Target size={25} />
                    </div>

                    <div>
                        <h2>Small steps. Consistent progress.</h2>

                        <p>
                            Big results are built through consistent action.
                            TaskForge is here to help you plan your work,
                            focus on your priorities and make each day count.
                        </p>
                    </div>
                </div>
            </section>

            {/* CLOSING */}
            <section className="about-closing">
                <div className="about-closing-icon">
                    <Zap size={23} />
                </div>

                <h2>Forge your progress.</h2>

                <p>
                    Organise your work. Take control of your time.
                    Keep moving forward.
                </p>

                <span>
                    TASKFORGE <i /> FORGED FOR PROGRESS
                </span>
            </section>

        </div>
    );
}

export default About;
