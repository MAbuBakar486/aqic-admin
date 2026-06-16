import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs, doc, getDoc } from "firebase/firestore";
import { db } from "./firebase";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, LineChart, Line } from "recharts";

const getMonthLabel = (monthKey) => {
  const [year, month] = monthKey.split("-").map(Number);
  if (!year || !month) return monthKey;
  return [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ][month - 1];
};

const buildRecentMonths = () => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - idx, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }).reverse();
};

/* ================= COMPONENT ================= */

export default function Analytics() {
  const [teachers, setTeachers] = useState([]);
  const [selectedTeacher, setSelectedTeacher] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [salaryRecords, setSalaryRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const months = useMemo(() => buildRecentMonths(), []);

  const loadData = async () => {
    setLoading(true);
    const teacherSnap = await getDocs(collection(db, "teachers"));
    const teacherList = teacherSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    setTeachers(teacherList);

    const records = [];
    for (const teacher of teacherList) {
      for (const monthKey of months) {
        const summaryRef = doc(db, "teachers", teacher.id, "clock_logs", monthKey, "summary", "monthly_summary");
        const summarySnap = await getDoc(summaryRef);
        if (summarySnap.exists()) {
          const data = summarySnap.data();
          records.push({ teacherId: teacher.id, teacherName: teacher.name, month: monthKey, ...data });
        }
      }
    }

    setSalaryRecords(records);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const analyticsRows = useMemo(() => {
    return months.map((monthKey) => {
      const monthRecords = salaryRecords.filter((record) => record.month === monthKey);
      const filteredRecords = selectedTeacher === "all" ? monthRecords : monthRecords.filter((record) => record.teacherId === selectedTeacher);
      const totalNet = filteredRecords.reduce((sum, record) => sum + (Number(record.netSalary || record.salaryAmount) || 0), 0);
      const totalHours = filteredRecords.reduce((sum, record) => sum + (Number(record.payableHours) || 0), 0);
      const totalAttendance = filteredRecords.reduce((sum, record) => sum + (Number(record.attendancePct) || 0), 0);
      return {
        month: getMonthLabel(monthKey),
        key: monthKey,
        netSalary: Number(totalNet.toFixed(2)),
        payableHours: Number(totalHours.toFixed(2)),
        attendancePct: filteredRecords.length ? Math.round(totalAttendance / filteredRecords.length) : 0,
      };
    });
  }, [salaryRecords, selectedTeacher, months]);

  const currentData = analyticsRows.find((row) => row.key === selectedMonth) || { attendancePct: 0, payableHours: 0, netSalary: 0 };

  return (
    <div className="container-fluid my-4">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h2 className="fw-bold">Attendance & Salary Analytics</h2>
          <p className="text-muted">Visualize attendance percentage, total worked hours, and salary trend across months.</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <select className="form-select shadow-sm rounded-4" value={selectedTeacher} onChange={(e) => setSelectedTeacher(e.target.value)}>
            <option value="all">All Teachers</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
            ))}
          </select>
          <select className="form-select shadow-sm rounded-4" value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)}>
            {months.map((monthKey) => (
              <option key={monthKey} value={monthKey}>{getMonthLabel(monthKey)} {monthKey.split("-")[0]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-lg-4">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <small className="text-secondary">Attendance Rate</small>
            <div className="display-6 fw-bold mt-3">{currentData.attendancePct}%</div>
            <p className="text-muted mt-2">Current month attendance for selection.</p>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <small className="text-secondary">Total Worked Hours</small>
            <div className="display-6 fw-bold mt-3">{currentData.payableHours}</div>
            <p className="text-muted mt-2">Payable hours for the selected month.</p>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <small className="text-secondary">Net Salary</small>
            <div className="display-6 fw-bold mt-3">PKR{currentData.netSalary.toLocaleString()}</div>
            <p className="text-muted mt-2">Net salary for current month selection.</p>
          </div>
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <h6 className="mb-3">Monthly Attendance %</h6>
            <div style={{ width: "100%", height: 320 }}>
              <ResponsiveContainer>
                <BarChart data={analyticsRows} margin={{ top: 20, right: 16, left: -16, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tick={{ fill: "#6b7280" }} />
                  <YAxis tick={{ fill: "#6b7280" }} />
                  <Tooltip formatter={(value) => `${value}%`} />
                  <Bar dataKey="attendancePct" fill="#2563eb" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card border-0 shadow-sm rounded-4 p-3">
            <h6 className="mb-3">Total Worked Hours</h6>
            <div style={{ width: "100%", height: 320 }}>
              <ResponsiveContainer>
                <AreaChart data={analyticsRows} margin={{ top: 20, right: 16, left: -16, bottom: 10 }}>
                  <defs>
                    <linearGradient id="colorWork" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#16a34a" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#16a34a" stopOpacity={0.1} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="month" tick={{ fill: "#6b7280" }} />
                  <YAxis tick={{ fill: "#6b7280" }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="payableHours" stroke="#16a34a" fill="url(#colorWork)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <div className="card border-0 shadow-sm rounded-4 p-3 mt-4">
        <h6 className="mb-3">Salary Trend</h6>
        <div style={{ width: "100%", height: 360 }}>
          <ResponsiveContainer>
            <LineChart data={analyticsRows} margin={{ top: 20, right: 16, left: -16, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="month" tick={{ fill: "#6b7280" }} />
              <YAxis tick={{ fill: "#6b7280" }} />
              <Tooltip formatter={(value) => [`PKR${value.toLocaleString()}`, "Net Salary"]} />
              <Line type="monotone" dataKey="netSalary" stroke="#0f766e" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
