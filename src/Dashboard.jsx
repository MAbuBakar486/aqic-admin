import React, { useEffect, useState } from "react";
import { collection, getDocs, doc, getDoc, onSnapshot } from "firebase/firestore";
import { db } from "./Pages/firebase";
import {
  FaUserGraduate,
  FaChalkboardTeacher,
  FaClipboardList,
  FaClock,
  FaBullhorn,
  FaEllipsisH
} from "react-icons/fa";
import { BarChartLine, Calendar2Check, ArrowUpRight } from "react-bootstrap-icons";
import "./assets/css/shimmer.css";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";
import {
  Users,
  GraduationCap,
  FileText,
  Clock,
  TrendingUp,
  AlertCircle,
  ArrowDownRight,
  BookOpen,
} from "lucide-react";

/* ================= HELPERS ================= */
const getTodayKeys = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return {
    monthKey: `${year}-${month}`,
    dateKey: `${year}-${month}-${day}`,
    displayDate: d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'short' })
  };
};

/* ================= COMPONENTS ================= */

// 1. Stats Card (Refined per User Request)
const StatCard = ({ title, count, subtext, trend, trendColor, icon, onClick, bg, color }) => {
  return (
    <div
      className="card border-0 shadow-sm h-100 rounded-4 cursor-pointer stat-card-hover"
      onClick={onClick}
      style={{ backgroundColor: bg, transition: 'all 0.3s ease' }}
    >
      <div className="card-body p-4 d-flex flex-column justify-content-between h-100">
        <div className="d-flex justify-content-between align-items-start mb-2">
          <h6 className="fw-bold text-secondary" style={{ fontSize: '0.9rem' }}>{title}</h6>
          <div className="rounded-pill d-flex align-items-center justify-content-center"
            style={{ width: 40, height: 40, backgroundColor: 'rgba(255,255,255,0.6)', color: color }}>
            {icon}
          </div>
        </div>

        <div>
          <h2 className="fw-bold text-dark mb-1" style={{ fontSize: '2rem' }}>{count}</h2>
          <div className="text-muted small fw-medium mb-3">{subtext}</div>
        </div>

        {trend && (
          <div className="small fw-bold d-flex align-items-center gap-1" style={{ fontSize: '0.8rem', color: trendColor }}>
            {trend}
          </div>
        )}
      </div>
    </div>
  );
};

// 2. Weekly Attendance Card (Premium Design)
// Weekly attendance trend data (Static demo data as per request/snippet)
const weeklyTrend = [
  { day: "Mon", present: 5, absent: 1 },
  { day: "Tue", present: 6, absent: 0 },
  { day: "Wed", present: 4, absent: 2 },
  { day: "Thu", present: 5, absent: 1 },
  { day: "Fri", present: 6, absent: 0 },
  { day: "Sat", present: 3, absent: 3 },
  { day: "Sun", present: 0, absent: 0 },
];

// 2. Custom Tooltip for Area Chart
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white p-2 border border-0 shadow-sm rounded-3" style={{ fontSize: '0.8rem' }}>
        <p className="fw-bold mb-1 text-dark">{label}</p>
        <div className="d-flex align-items-center gap-2 mb-1">
          <div style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#4f46e5' }}></div>
          <span className="text-secondary">Present : {payload[0].value}</span>
        </div>
        <div className="d-flex align-items-center gap-2">
          <div style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: '#ef4444' }}></div>
          <span className="text-secondary">Absent : {payload[1].value}</span>
        </div>
      </div>
    );
  }
  return null;
};

// 3. Activity Timeline Item (Updated Design)
const ActivityItem = ({ name, timeIn, timeOut }) => {
  const isPM = new Date().getHours() >= 12;

  return (
    <div className="d-flex align-items-center gap-3 mb-3 p-3 rounded-4 border bg-white shadow-sm activity-item-hover">
      {/* Avatar / Icon */}
      <div className="d-flex align-items-center justify-content-center rounded-circle bg-light text-primary" style={{ width: 45, height: 45, flexShrink: 0 }}>
        <FaClock size={18} />
      </div>

      {/* Content */}
      <div className="flex-grow-1">
        <div className="text-dark d-flex align-items-center flex-wrap gap-1" style={{ fontSize: '0.95rem' }}>
          <span className="fw-bold">{name}</span>
          <span className="text-muted">clocked in at </span>
          <span className="badge bg-primary-subtle text-primary border border-primary-subtle rounded-pill px-3">
            {timeIn}
          </span>
          {timeOut && isPM && (
            <>
              <span className="text-muted">and Clock out at</span>
              <span className="badge bg-danger-subtle text-danger border border-danger-subtle rounded-pill px-3">
                {timeOut}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// Start of Main Component
export default function Dashboard({ setActivePage }) {
  const [loading, setLoading] = useState(true);

  // Data States
  const [stats, setStats] = useState({ teachers: 0, students: 0, pendingRequests: 0 });
  const [teacherAtt, setTeacherAtt] = useState({ present: 0, absent: 0, leave: 0 });
  const [studentAtt, setStudentAtt] = useState({ present: 0, absent: 0, leave: 0 });
  const [activities, setActivities] = useState([]);
  const [weeklyData, setWeeklyData] = useState([]);
  const [monthlyEarnings, setMonthlyEarnings] = useState(0);
  const [topTeachers, setTopTeachers] = useState([]);

  /* ================= FETCH DATA (REAL-TIME) ================= */
  useEffect(() => {
    let unsubscribeTeachers = null;
    let unsubscribeLeaves = null;
    let logUnsubscribes = []; // Array to hold unsubscribe funcs for each teacher's log

    const loadData = async () => {
      const { monthKey, dateKey } = getTodayKeys();

      try {
        // 1. Fetch Teachers (One-time or Snapshot)
        // Using getDocs for teachers list to setup listeners
        const tSnap = await getDocs(collection(db, "teachers"));
        const teachersList = tSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        // Stats
        let tCount = teachersList.length;
        let sCount = 0;
        let pendingLeaves = 0;

        // Calculate Students & Leaves (Initial Fetch - could be made real-time too if needed, but heavy)
        for (const t of teachersList) {
          // Students
          const sSnap = await getDocs(collection(db, "teachers", t.id, "student"));
          sCount += sSnap.size;

          // Leaves
          const lSnap = await getDocs(collection(db, "teachers", t.id, "leave_requests"));
          lSnap.forEach(d => { if (d.data().isapproved !== true) pendingLeaves++; });
        }

        // Update Basic Stats
        setStats({ teachers: tCount, students: sCount, pendingRequests: pendingLeaves });

        // ---------------------------------------------------------
        // FETCH FINANCE SUMMARY AND TEACHER PROGRESS
        const loadFinanceSummary = async () => {
          try {
            const summaryRef = doc(db, "finance_summary", monthKey);
            const summarySnap = await getDoc(summaryRef);
            const summary = summarySnap.exists() ? summarySnap.data() : null;
            if (summary) {
              setMonthlyEarnings(summary.balance ?? 0);
            }
          } catch (err) {
            console.error("Error loading finance summary:", err);
          }
        };

        const loadTeacherProgress = async () => {
          try {
            const progressData = await Promise.all(teachersList.map(async (t) => {
              const summaryRef = doc(db, "teachers", t.id, "clock_logs", monthKey, "summary", "monthly_summary");
              const summarySnap = await getDoc(summaryRef);
              const summary = summarySnap.exists() ? summarySnap.data() : {};
              return {
                id: t.id,
                name: t.name || `Teacher ${t.id}`,
                attendancePct: Number(summary.attendancePct ?? summary.attendancePct ?? 0),
              };
            }));

            const topThree = progressData
              .sort((a, b) => b.attendancePct - a.attendancePct)
              .slice(0, 3)
              .map((item, index) => ({
                ...item,
                classLabel: `Class ${String.fromCharCode(65 + index)}`
              }));

            setTopTeachers(topThree);
          } catch (err) {
            console.error("Error loading teacher progress:", err);
          }
        };

        await Promise.all([loadFinanceSummary(), loadTeacherProgress()]);

        // ---------------------------------------------------------
        // FETCH WEEKLY HISTORY (Last 7 Days)
        // ---------------------------------------------------------
        const fetchWeeklyHistory = async () => {
          const days = [];
          const today = new Date();

          // 1. Generate last 7 days keys
          for (let i = 6; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(today.getDate() - i);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, "0");
            const dayStr = String(d.getDate()).padStart(2, "0");
            days.push({
              fullDate: `${y}-${m}-${dayStr}`,
              monthKey: `${y}-${m}`,
              dayName: d.toLocaleDateString('en-US', { weekday: 'short' })
            });
          }

          // 2. Identify relevant months to query (unique)
          const distinctMonths = [...new Set(days.map(d => d.monthKey))];

          // Initialize aggregation map
          const historyMap = {}; // { "2026-02-15": { present: 0, total: 0 } }
          days.forEach(d => historyMap[d.fullDate] = { present: 0, absent: 0 });

          // 3. Fetch logs for all teachers for relevant months
          // Optimization: Fetch all daily_logs for specific months for each teacher
          // This avoids N * 7 reads, instead doing N * M reads (M=1 or 2 months)
          const promises = teachersList.map(async (t) => {
            for (const mKey of distinctMonths) {
              const logsRef = collection(db, "teachers", t.id, "clock_logs", mKey, "daily_logs");
              const snaps = await getDocs(logsRef);
              snaps.forEach(doc => {
                const data = doc.data();
                // Assuming doc ID is the dateKey (e.g. 2026-02-15) as per typical structure, 
                // or we rely on data.date timestamp? 
                // The user path example suggests doc ID IS the dateKey: .../daily_logs/2026-02-15
                const dKey = doc.id;

                if (historyMap[dKey]) {
                  const status = data.status ? data.status.toLowerCase() : "";
                  if (status === 'present') historyMap[dKey].present++;
                  // else historyMap[dKey].absent++; // Only count explicit records? 
                  // Or calculate absent later as Total - Present?
                  // Let's count explicit 'leave' or 'absent' if recorded.
                  // But usually absence isn't recorded as a doc?
                  // User said "present / absent how manys each day".
                  // If no doc exists, they are absent.
                  // So we should Count Present, and Absent = TotalTeachers - Present.
                }
              });
            }
          });

          await Promise.all(promises);

          // 4. Format for Chart
          const finalTrend = days.map(d => {
            const dayStats = historyMap[d.fullDate];
            const presentCount = dayStats.present;
            // Absent = Total Teachers - Present (Simplified logic for graph)
            // Note: Only if we assume constant teacher count.
            const absentCount = Math.max(0, tCount - presentCount);

            return {
              day: d.dayName,
              date: d.fullDate,
              present: presentCount,
              absent: absentCount
            };
          });

          setWeeklyData(finalTrend);
        };

        fetchWeeklyHistory();
        // ---------------------------------------------------------


        // 2. Real-time Listeners for Attributes & Logs
        // We need to track attendance stats and activity logs dynamically

        // Helper to update aggregated states
        const updateAggregatedData = () => {
          // This function will be called whenever any individual listener fires
          // However, states are better managed if we store raw data and derive stats.
          // For simplicity/performance in this specific Dashboard architecture:
          // We will let the individual listeners update a shared Ref or Map, then trigger state update.
        };

        // We'll use a local Map to store latest status for each teacher to avoid race conditions
        const teacherStatusMap = new Map();
        // const activityMap = new Map(); // Not used, activities derived from teacherStatusMap

        const refreshDashboard = () => {
          let tPresent = 0, tAbsent = 0, tLeave = 0;
          const acts = [];

          teacherStatusMap.forEach((val, key) => {
            if (val.status === 'present') tPresent++;
            else if (val.status === 'leave') tLeave++;
            else tAbsent++;

            if (val.clockIn) {
              acts.push({
                id: key,
                name: val.name,
                timeIn: val.clockIn,
                timeOut: val.clockOut
              });
            }
          });

          // Fill absent for teachers not in map? 
          // logic: Total Teachers - (Present + Leave) = Absent
          // Note: This simple logic assumes if no log, they are absent.
          tAbsent = tCount - (tPresent + tLeave);

          setTeacherAtt({ present: tPresent, absent: Math.max(0, tAbsent), leave: tLeave });
          setActivities(acts.sort((a, b) => b.timeIn.localeCompare(a.timeIn))); // Sort by time desc

          // Update Today's data point in Weekly Trend to be live?
          // We can update the last element of weeklyData if needed, 
          // or rely on 'fetchWeeklyHistory' initial load + manual refresh if simple.
          // For now, let's keep it simple. Real-time affects the Stats Cards and Donut.
          // Weekly Trend is historical + snapshot of today at load time.

          // OPTIONAL: To make the graph LIVE for *today*, we'd setWeeklyData here.
          // Let's do that for better UX.
          setWeeklyData(prev => {
            if (prev.length === 0) return prev;
            const newData = [...prev];
            const lastIdx = newData.length - 1;
            // Ensure we only update if the last day matches today (it should)
            if (newData[lastIdx].date === dateKey) {
              newData[lastIdx] = {
                ...newData[lastIdx],
                present: tPresent,
                absent: Math.max(0, tCount - tPresent) // ignoring leave for binary graph
              };
            }
            return newData;
          });
        };

        // Setup Listeners for each teacher
        teachersList.forEach(t => {
          const logRef = doc(db, "teachers", t.id, "clock_logs", monthKey, "daily_logs", dateKey);

          const unsub = onSnapshot(logRef, (docSnap) => {
            if (docSnap.exists()) {
              const data = docSnap.data();
              teacherStatusMap.set(t.id, {
                name: t.name,
                status: data.status?.toLowerCase(),
                clockIn: data.clockIn,
                clockOut: data.clockOut
              });
            } else {
              // No log found -> Absent
              teacherStatusMap.delete(t.id);
            }
            refreshDashboard();
          });

          logUnsubscribes.push(unsub);
        });

        // 3. Student Attendance (Real-time is heavy, sticking to one-time for now per user request context focusing on "Activity")
        // ... (Existing student logic or simple fetch)
        let sPresent = 0, sAbsent = 0, sLeave = 0;
        // Simplified loop for Students (Optimized for demo, real app needs robust aggregation)
        for (const t of teachersList) {
          const sSnap = await getDocs(collection(db, "teachers", t.id, "student"));
          for (const sDoc of sSnap.docs) {
            const sRef = doc(db, "teachers", t.id, "student", sDoc.id, "studentsattendance", dateKey);
            getDoc(sRef).then(snap => {
              if (snap.exists()) {
                const st = snap.data().status?.toLowerCase();
                if (st === 'present') setStudentAtt(prev => ({ ...prev, present: prev.present + 1 }));
                else if (st === 'leave') setStudentAtt(prev => ({ ...prev, leave: prev.leave + 1 }));
              } else {
                setStudentAtt(prev => ({ ...prev, absent: prev.absent + 1 }));
              }
            });
          }
        }

        setLoading(false);

      } catch (error) {
        console.error("Dashboard Load Error:", error);
        setLoading(false);
      }
    };

    loadData();

    // Cleanup
    return () => {
      logUnsubscribes.forEach(u => u && u());
    };
  }, []);

  if (loading) return <div className="p-5 text-center"><div className="spinner-border text-primary" role="status"></div></div>;

  // Derive Attendance %
  const teacherAttRate = stats.teachers > 0
    ? Math.round((teacherAtt.present / stats.teachers) * 100)
    : 0;

  // Pie Chart Data based on Real-time State
  const pieData = [
    { name: "Present", value: teacherAtt.present, color: "#22c55e" }, // Green
    { name: "On Leave", value: teacherAtt.leave, color: "#f59e0b" }, // Amber
    { name: "Absent", value: teacherAtt.absent, color: "#ef4444" }, // Red
  ].filter(d => d.value > 0);

  return (
    <div className="container-fluid py-3 px-3 bg-light-subtle" style={{ minHeight: '100vh', fontFamily: "'Inter', sans-serif" }}>
      {/* 1. Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h2 className="fw-bold text-dark mb-1">Dashboard</h2>
          <p className="text-secondary m-0 small">Welcome back! Here's what's happening today.</p>
        </div>
        <div className="bg-white p-2 rounded-3 shadow-sm d-flex align-items-center gap-2 border">
          <Calendar2Check className="text-primary ms-2 size={16}" />
          <span className="fw-bold small text-dark me-2">{getTodayKeys().displayDate}</span>
        </div>
      </div>

      {/* 2. Stats Cards */}
      <div className="row g-3 mb-4">
        {/* Card 1: Total Teachers */}
        <div className="col-xl-3 col-md-6">
          <StatCard
            title="Total Teachers"
            count={stats.teachers}
            subtext={`${teacherAtt.present} present today`}
            trend="↗ +2 this month"
            trendColor="#16a34a" // Green
            icon={<FaChalkboardTeacher size={18} />}
            onClick={() => setActivePage && setActivePage("Profiles")}
            bg="#8ca2b180" // Light Blue
            color="#0ea5e9" // Blue Icon
          />
        </div>

        {/* Card 2: Total Students */}
        <div className="col-xl-3 col-md-6">
          <StatCard
            title="Total Students"
            count={stats.students}
            subtext={`Across ${stats.teachers} teachers`}
            trend="↗ +5 this month"
            trendColor="#16a34a" // Green
            icon={<FaUserGraduate size={18} />}
            onClick={() => setActivePage && setActivePage("Matches")} // Assuming 'Matches' is Students
            bg="#aacab4ff" // Light Green
            color="#22c55e" // Green Icon
          />
        </div>

        {/* Card 3: Pending Requests */}
        <div className="col-xl-3 col-md-6">
          <StatCard
            title="Pending Requests"
            count={stats.pendingRequests}
            // Logic for breakdown text (mocked for now as we only have total pending)
            subtext="Needs attention"
            trend={`↘ ${stats.pendingRequests} Pending`}
            trendColor="#d97706" // Amber/Orange
            icon={<FaClipboardList size={18} />}
            onClick={() => setActivePage && setActivePage("LeaveRequests")}
            bg="#ddd3aeff" // Light Yellow/Amber
            color="#f59e0b" // Amber Icon
          />
        </div>

        {/* Card 4: Attendance Rate */}
        <div className="col-xl-3 col-md-6">
          <StatCard
            title="Attendance Rate"
            count={`${teacherAttRate}%`}
            subtext={`${teacherAtt.present}/${stats.teachers} present`}
            trend={teacherAtt.leave > 0 ? `↘ ${teacherAtt.leave} on leave` : "All clear"}
            trendColor={teacherAtt.leave > 0 ? "#d97706" : "#16a34a"}
            icon={<BarChartLine size={18} />}
            bg="#bfb5c9ff" // Light Purple
            color="#9333ea" // Purple Icon
            onClick={() => setActivePage && setActivePage("Contacts")} // Attendance Page
          />
        </div>
      </div>

      {/* 3. Charts Row (Replaces old Graphs) */}
      <div className="row g-3 mb-4">

        {/* Weekly Attendance Trend */}
        <div className="col-lg-8">
          <div className="card border-0 shadow-sm h-100 rounded-4">
            <div className="card-header bg-transparent border-0 py-3 px-3 d-flex justify-content-between align-items-center">
              <div>
                <h6 className="fw-bold m-0 text-dark">Weekly Attendance Trend</h6>
                <p className="text-secondary small m-0">Teacher attendance over the week</p>
              </div>
              <div className="d-flex gap-3 small">
                <div className="d-flex align-items-center gap-1">
                  <span className="d-inline-block rounded-circle" style={{ width: 8, height: 8, backgroundColor: '#4f46e5' }}></span>
                  <span className="text-muted">Present</span>
                </div>
                <div className="d-flex align-items-center gap-1">
                  <span className="d-inline-block rounded-circle" style={{ width: 8, height: 8, backgroundColor: '#ef4444' }}></span>
                  <span className="text-muted">Absent</span>
                </div>
              </div>
            </div>
            <div className="card-body px-3 pt-0">
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer>
                  <AreaChart data={weeklyData.length > 0 ? weeklyData : []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="presentGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="absentGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                    <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                    <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#9ca3af', strokeWidth: 1, strokeDasharray: '4 4' }} />
                    <Area type="monotone" dataKey="present" stroke="#4f46e5" strokeWidth={3} fill="url(#presentGrad)" activeDot={{ r: 6, strokeWidth: 0 }} />
                    <Area type="monotone" dataKey="absent" stroke="#ef4444" strokeWidth={3} fill="url(#absentGrad)" activeDot={{ r: 6, strokeWidth: 0 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>

        {/* Today's Breakdown */}
        <div className="col-lg-4">
          <div className="card border-0 shadow-sm h-100 rounded-4">
            <div className="card-header bg-transparent border-0 py-4 px-4">
              <h6 className="fw-bold m-0 text-dark">Today's Breakdown</h6>
              <p className="text-secondary small m-0">Attendance distribution</p>
            </div>
            <div className="card-body px-4 pt-0 d-flex flex-column align-items-center justify-content-center position-relative">
              <div style={{ width: 220, height: 220 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={85}
                      paddingAngle={5}
                      dataKey="value"
                      startAngle={90}
                      endAngle={-270}
                      cornerRadius={6}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>

                {/* Center Text */}
                <div className="position-absolute pb-5 top-50 start-50 translate-middle text-center">
                  <h2 className="fw-bold text-dark m-0 display-6 fs-2">{teacherAttRate}%</h2>
                  <p className="text-muted small m-0 ">Present</p>
                </div>
              </div>

              {/* Legend */}
              <div className="d-flex flex-wrap justify-content-center gap-3 mt-3">
                {pieData.map((entry, index) => (
                  <div key={index} className="d-flex align-items-center gap-1 small">
                    <span className="rounded-circle" style={{ width: 8, height: 8, backgroundColor: entry.color }}></span>
                    <span className="text-secondary fw-semibold">{entry.name} ({entry.value})</span>
                  </div>
                ))}
                {pieData.length === 0 && <span className="text-muted small">No data today</span>}
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* 4. Loader & Earnings (Demo) */}
      <div className="row g-4 mb-5">
        <div className="col-lg-8">
          <div className="card border-0 shadow-sm h-100 rounded-4">
            <div className="card-header bg-transparent border-0 py-4 px-4 d-flex justify-content-between align-items-center" style={{ cursor: 'pointer' }} onClick={() => setActivePage && setActivePage("Contacts") }>
              <h6 className="fw-bold m-0 text-dark">Class Attendance Progress</h6>
              <FaEllipsisH className="text-muted" style={{ cursor: 'pointer' }} />
            </div>
            <div className="card-body px-4 pt-0">
              <div className="d-flex flex-column gap-3">
                {topTeachers.length > 0 ? (
                  topTeachers.map((teacher, index) => (
                    <div key={teacher.id} className="d-flex align-items-center gap-3">
                      <div className="flex-shrink-0 rounded-circle bg-primary-subtle d-flex align-items-center justify-content-center" style={{ width: 34, height: 34 }}>
                        <span className="fw-bold text-primary" style={{ fontSize: 12 }}>{String.fromCharCode(65 + index)}</span>
                      </div>
                      <div className="w-100">
                        <div className="d-flex justify-content-between mb-1">
                          <span className="small fw-bold text-dark">Teacher - {teacher.name}</span>
                          <span className="small text-muted">{teacher.attendancePct}%</span>
                        </div>
                        <div className="progress" style={{ height: 6 }}>
                          <div className="progress-bar bg-primary" style={{ width: `${teacher.attendancePct}%` }}></div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <> 
                    {[1, 2, 3].map(i => (
                      <div key={i} className="d-flex align-items-center gap-3">
                        <div className="spinner-border spinner-border-sm text-primary flex-shrink-0" role="status"></div>
                        <div className="w-100">
                          <div className="d-flex justify-content-between mb-1">
                            <span className="small fw-bold text-dark">Class {String.fromCharCode(64 + i)}</span>
                            <span className="small text-muted">Syncing...</span>
                          </div>
                          <div className="progress" style={{ height: 6 }}>
                            <div className="progress-bar progress-bar-striped progress-bar-animated bg-primary" style={{ width: `${30 * i}%` }}></div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card border-0 shadow-sm h-100 rounded-4 text-white position-relative overflow-hidden"
            style={{ background: 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)' }}>
            <div className="position-absolute top-0 end-0 p-3 opacity-25">
              <ArrowUpRight size={100} />
            </div>
            <div className="card-body p-4 d-flex flex-column justify-content-between position-relative z-1">
              <div>
                <div className="badge bg-white bg-opacity-25 backdrop-blur mb-3">Monthly Report</div>
                <h5 className="fw-normal opacity-75">Total Earnings</h5>
                <h2 className="display-4 fw-bold mb-0 text-white">PKR {monthlyEarnings.toLocaleString()}</h2>
              </div>
              <div>
                <div className="d-flex align-items-center gap-2 mb-2 text-white-50 small">
                  <ArrowUpRight className="text-success" />
                  <span className="text-white fw-bold">+12%</span>
                  <span>vs last month</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 6. Notice Board & Quick Overview */}
      <div className="row g-3 mb-4">
        {/* Notice Board */}
        <div className="col-lg-7">
          <div className="card border-0 shadow-sm h-100 rounded-4">
            <div className="card-header bg-transparent border-0 py-3 px-3 d-flex justify-content-between align-items-center">
              <h6 className="fw-bold m-0 text-dark">Notice Board</h6>
              <span className="badge bg-primary-subtle text-primary rounded-pill px-3">Latest</span>
            </div>
            <div className="card-body p-3 pt-0">
              {/* Content for Notice Board */}
              <div className="d-flex flex-column align-items-center justify-content-center py-5 border rounded-4 bg-light-subtle" style={{ minHeight: 200 }}>
                <FaBullhorn className="text-secondary opacity-25 mb-2" size={32} />
                <h6 className="text-secondary m-0">No Notice for Today</h6>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Overview (Hardcoded per request) */}
        <div className="col-lg-5">
          <div className="card border-0 shadow-sm h-100 rounded-4">
            <div className="card-body p-4">
              <h6 className="fw-bold text-dark mb-4">Quick Overview</h6>

              {/* Progress 1 */}
              <div className="mb-4">
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-secondary fw-medium" style={{ fontSize: '0.9rem' }}>Fee Collection</span>
                  <span className="fw-bold text-dark" style={{ fontSize: '0.9rem' }}>12/17</span>
                </div>
                <div className="progress" style={{ height: 8, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}>
                  <div className="progress-bar" style={{ width: '70%', backgroundColor: '#0f172a', borderRadius: 10 }}></div>
                </div>
              </div>

              {/* Progress 2 */}
              <div className="mb-4">
                <div className="d-flex justify-content-between mb-1">
                  <span className="text-secondary fw-medium" style={{ fontSize: '0.9rem' }}>Lectures Today</span>
                  <span className="fw-bold text-dark" style={{ fontSize: '0.9rem' }}>11 scheduled</span>
                </div>
                <div className="progress" style={{ height: 8, backgroundColor: 'rgba(255, 255, 255, 0.08)' }}>
                  <div className="progress-bar" style={{ width: '65%', backgroundColor: '#0f172a', borderRadius: 10 }}></div>
                </div>
              </div>

              {/* Mini Stats */}
              <div className="row g-3 mt-2">
                <div className="col-6">
                  <div className="p-3 rounded-4 bg-light-subtle text-center h-100 border-0">
                    <BookOpen className="text-secondary mb-2" size={20} />
                    <h4 className="fw-bold text-dark m-0">11</h4>
                    <small className="text-secondary" style={{ fontSize: '0.75rem' }}>Lectures</small>
                  </div>
                </div>
                <div className="col-6">
                  <div className="p-3 rounded-4 bg-light-subtle text-center h-100 border-0">
                    <AlertCircle className="text-warning mb-2" size={20} />
                    <h4 className="fw-bold text-dark m-0">5</h4>
                    <small className="text-secondary" style={{ fontSize: '0.75rem' }}>Unpaid Fees</small>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>


{/* 5. Activity Section (Full Width) */}
      <div className="row mb-5">
        <div className="col-12">
          <div className="card border-0 shadow-sm rounded-4">
            <div className="card-header bg-transparent border-0 py-4 px-4">
              <div>
                <h6 className="fw-bold m-0 text-dark">Recent Clock Activity</h6>
                <p className="text-secondary small m-0">Today's clock in/out timeline</p>
              </div>
            </div>
            <div className="card-body px-4 pt-0 pb-4">
              <div className="row g-3">
                {activities.length > 0 ? (
                  activities.map((act, i) => (
                    <div key={i} className="col-md-6 col-lg-4 col-xl-3">
                      <div className="p-3 rounded-4 border-0 d-flex align-items-center gap-3"
                        style={{ backgroundColor: '#111827' }}>
                        <div className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                          style={{ width: 40, height: 40, backgroundColor: '#0f172a', color: '#60a5fa' }}>
                          <FaClock size={16} />
                        </div>
                        <div className="overflow-hidden">
                          <h6 className="fw-bold text-dark mb-1 text-truncate" style={{ fontSize: '0.95rem' }}>{act.name}</h6>
                          <div className="text-muted small d-flex align-items-center gap-1" style={{ fontSize: '0.8rem' }}>
                            <span>In: {act.timeIn}</span>
                            {act.timeOut && <span>- Out: {act.timeOut}</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-12 text-center text-muted py-5">
                    <FaClock className="mb-2 fs-4 opacity-25" />
                    <p className="m-0 small">No activity recorded today yet.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      
      <style>{`
          .letter-spacing-1 { letter-spacing: 0.5px; }
          .stat-card:hover { transform: translateY(-5px); transition: transform 0.3s ease; }
          .group-hover-opacity-100:hover { opacity: 1 !important; }
          .last-no-border:last-child { border-bottom: none !important; }
          .hover-bg-light:hover { background-color: rgba(255, 255, 255, 0.03) !important; }
          .transition-all { transition: all 0.2s ease; }
          .backdrop-blur { backdrop-filter: blur(4px); }
      `}</style>
    </div>
  );
}
