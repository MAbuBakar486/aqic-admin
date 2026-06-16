import React, { useEffect, useState, useMemo } from "react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  setDoc, // In case we need to create a record
  getDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import { recalcTeacherMonthlySalary } from "./salaryUtils";
import { Modal, Button, Form, Tab, Tabs, Dropdown } from "react-bootstrap";
import { ThreeDotsVertical, Person, Book, PieChart, BarChartLine } from "react-bootstrap-icons";
import "../assets/css/shimmer.css";

/* ================= HELPERS ================= */
const getTodayKeys = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return {
    monthKey: `${year}-${month}`, // 2026-02
    dateKey: `${year}-${month}-${day}`, // 2026-02-08
  };
};

const getStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case "present":
      return "success";
    case "absent":
      return "danger";
    case "leave":
      return "warning";
    default:
      return "secondary";
  }
};

const formatTime = (value) => {
  if (!value && value !== 0) return "-";
  if (typeof value === "string") {
    const parsed = parseTimeString(value);
    if (parsed) return parsed.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return value;
  }
  if (value?.seconds) return new Date(value.seconds * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (value instanceof Date) return value.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return String(value);
};

const parseTimeString = (timeStr) => {
  if (!timeStr) return null;
  const normalized = timeStr.trim();
  const direct = Date.parse(normalized);
  if (!Number.isNaN(direct)) return new Date(direct);
  const match = normalized.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const ampm = match[3]?.toLowerCase();
  if (ampm) {
    if (ampm === "pm" && hour < 12) hour += 12;
    if (ampm === "am" && hour === 12) hour = 0;
  }
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  d.setSeconds(0);
  d.setMilliseconds(0);
  return d;
};

const computeAutoClockOutValue = (timeValue, minutesToAdd = 450) => {
  const parsed = parseTimeString(timeValue);
  if (!parsed) return "";
  parsed.setMinutes(parsed.getMinutes() + minutesToAdd);
  return `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`;
};

const toTimeInputValue = (value) => {
  if (!value) return "";
  if (typeof value === "string") {
    const parsed = parseTimeString(value);
    if (!parsed) return "";
    return `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`;
  }
  if (value?.seconds) {
    const parsed = new Date(value.seconds * 1000);
    return `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`;
  }
  if (value instanceof Date) {
    return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
  }
  return "";
};

const formatTimeForSave = (value) => {
  if (!value) return "";
  const parsed = parseTimeString(value);
  if (!parsed) return value;
  return parsed.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

/* ================= COMPONENTS ================= */

// Circular Progress Component
const CircularProgress = ({ percentage, size = 30, strokeWidth = 3, color = "blue", trackColor = "#e5e7eb" }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={trackColor}
        strokeWidth={strokeWidth}
        fill="none"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={color}
        strokeWidth={strokeWidth}
        fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  );
};

// Card View for Teacher Monthly Stats
const TeacherCircularCard = ({ teacher }) => {
  let color = "#22c55e"; // green
  if (teacher.attendancePct < 50) color = "#ef4444"; // red
  else if (teacher.attendancePct < 80) color = "#f59e0b"; // yellow

  return (
    <div className="col-lg-2 col-md-3 col-sm-4 mb-3">
      <div className="card shadow-sm border-0 h-100 text-center p-3">
        <div className="position-relative d-inline-block mx-auto mb-2" style={{ width: 80, height: 80 }}>
          <CircularProgress percentage={teacher.attendancePct} size={80} strokeWidth={8} color={color} />
          <div className="position-absolute top-50 start-50 translate-middle fw-bold" style={{ fontSize: 14 }}>
            {teacher.attendancePct}%
          </div>
        </div>
        <h6 className="fw-bold mb-1 text-truncate" title={teacher.name}>{teacher.name}</h6>
        <div className="small d-flex justify-content-center gap-2" style={{ fontSize: 10 }}>
          <span className="text-success">P:{teacher.presentDays}</span>
          <span className="text-warning">L:{teacher.leaveDays}</span>
          <span className="text-danger">A:{teacher.absentDays}</span>
        </div>
      </div>
    </div>
  );
};

// Bar Chart View
const TeacherBarChart = ({ data }) => {
  // Find approximate max value for scaling (min 10 to avoid huge bars for 1 attendance)
  const maxVal = Math.max(...data.map(t => t.presentDays), 10);

  return (
    <div className="card shadow-sm border-0 p-4 mb-3">
      <div className="position-relative" style={{ height: 250 }}>
        {/* Background Grid */}
        <div className="position-absolute w-100 h-100 d-flex flex-column justify-content-between z-0" style={{ opacity: 0.1 }}>
          <div className="border-bottom w-100"></div>
          <div className="border-bottom w-100"></div>
          <div className="border-bottom w-100"></div>
          <div className="border-bottom w-100"></div>
          <div className="border-bottom w-100"></div>
        </div>

        {/* Y-Axis Labels (Simple) */}
        <div className="position-absolute h-100 d-flex flex-column justify-content-between text-muted small pe-2" style={{ left: -25, top: -10, bottom: 0, fontSize: 10 }}>
          <span>{maxVal}</span>
          <span>{Math.round(maxVal * 0.75)}</span>
          <span>{Math.round(maxVal * 0.5)}</span>
          <span>{Math.round(maxVal * 0.25)}</span>
          <span>0</span>
        </div>

        {/* Bars */}
        <div className="d-flex align-items-end justify-content-around h-100 ps-2" style={{ gap: '2%' }}>
          {data.map((t) => {
            const heightPct = (t.presentDays / maxVal) * 100;

            let color = "#22c55e";
            if (t.attendancePct < 50) color = "#ef4444";
            else if (t.attendancePct < 80) color = "#f59e0b";

            return (
              <div key={t.id} className="d-flex flex-column align-items-center flex-grow-1 z-1" style={{ width: '5%', maxWidth: 40 }}>
                <div className="w-100 position-relative bar-hover-container d-flex align-items-end justify-content-center" style={{ height: '100%' }}>
                  <div style={{
                    height: `${Math.max(heightPct, 0)}%`,
                    width: '100%',
                    minHeight: t.presentDays > 0 ? 4 : 0,
                    background: color,
                    borderRadius: '4px 4px 0 0',
                    transition: 'height 0.5s ease'
                  }}></div>

                  {/* TOOLTIP */}
                  <div className="custom-tooltip shadow p-2 rounded bg-white border text-center">
                    <div className="fw-bold small mb-1">{t.name}</div>
                    <div className="d-flex flex-column gap-1 text-start" style={{ fontSize: 10 }}>
                      <div className="d-flex justify-content-between text-success"><span>Present:</span> <span>{t.presentDays}</span></div>
                      <div className="d-flex justify-content-between text-warning"><span>Leave:</span> <span>{t.leaveDays}</span></div>
                      <div className="d-flex justify-content-between text-danger"><span>Absent:</span> <span>{t.absentDays}</span></div>
                    </div>
                  </div>
                </div>
                <div className="mt-2 small text-muted text-truncate w-100 text-center" style={{ fontSize: 11 }} title={t.name}>
                  {t.name.split(' ')[0]}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* CSS for Tooltip included inline for simplicity */}
      <style>{`
                .bar-hover-container .custom-tooltip {
                    display: none;
                    position: absolute;
                    bottom: 100%; /* Above the bar */
                    left: 50%;
                    transform: translateX(-50%);
                    min-width: 110px;
                    z-index: 20;
                    margin-bottom: 8px;
                    white-space: nowrap;
                }
                .bar-hover-container .custom-tooltip::after {
                    content: '';
                    position: absolute;
                    top: 100%;
                    left: 50%;
                    transform: translateX(-50%);
                    border-width: 6px;
                    border-style: solid;
                    border-color: white transparent transparent transparent;
                }
                .bar-hover-container:hover .custom-tooltip {
                    display: block;
                    animation: fadeIn 0.2s;
                }
                @keyframes fadeIn {
                    from { opacity: 0; transform: translate(-50%, 5px); }
                    to { opacity: 1; transform: translate(-50%, 0); }
                }
            `}</style>
    </div>
  );
};

export default function Contacts() {
  const [activeTab, setActiveTab] = useState("teachers");
  const [loading, setLoading] = useState(true);
  const [chartView, setChartView] = useState("circular"); // circular | graph

  // Data State
  const [teachersData, setTeachersData] = useState([]);
  const [studentsData, setStudentsData] = useState([]);
  const [salaryData, setSalaryData] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [holidaysData, setHolidaysData] = useState([]);
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [newHolidayDesc, setNewHolidayDesc] = useState("");
  const [newHolidayDate, setNewHolidayDate] = useState("");
  const [visibleStudents, setVisibleStudents] = useState(10);
  const [teacherFilter, setTeacherFilter] = useState("all");

  // Status Modal State
  const [showModal, setShowModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [newStatus, setNewStatus] = useState("present");
  const [remarks, setRemarks] = useState("");
  const [clockIn, setClockIn] = useState("");
  const [clockOut, setClockOut] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [departureTime, setDepartureTime] = useState("");
  const [updating, setUpdating] = useState(false);

  /* ================= DOWNLOAD DATA ================= */
  const fetchData = async () => {
    setLoading(true);
    const { monthKey, dateKey } = getTodayKeys();

    try {
      const teacherSnap = await getDocs(collection(db, "teachers"));
      const holidaySnap = await getDocs(collection(db, "holidays"));

      const tList = [];
      const sList = [];
      const salList = [];

      for (const teacherDoc of teacherSnap.docs) {
        const tData = teacherDoc.data();
        const tId = teacherDoc.id;

        const logRef = doc(db, "teachers", tId, "clock_logs", monthKey, "daily_logs", dateKey);
        const logSnap = await getDoc(logRef);
        const log = logSnap.exists() ? logSnap.data() : {};

        const summaryRef = doc(db, "teachers", tId, "clock_logs", monthKey, "summary", "monthly_summary");
        const summarySnap = await getDoc(summaryRef);
        const summary = summarySnap.exists() ? summarySnap.data() : {};

        const salaryRef = doc(db, "teachers", tId, "salaries", selectedMonth);
        const salarySnap = await getDoc(salaryRef);
        const salaryAmt = salarySnap.exists() ? salarySnap.data().amount : 0;
        salList.push({ id: tId, name: tData.name, amount: salaryAmt });

        tList.push({
          id: tId,
          name: tData.name,
          subject: tData.subject || "N/A",
          pic: tData.pic,
          status: log.status || "not present yet",
          clockIn: formatTime(log.clockIn || log.clockInAt),
          clockOut: formatTime(log.clockOut || log.clockOutAt),
          remarks: log.remarks || "",
          attendancePct: summary.attendancePct || 0,
          presentDays: summary.presentDays || 0,
          absentDays: summary.absentDays || 0,
          leaveDays: summary.leaveDays || 0,
        });

        const studentCollections = ["student", "student1"];
        let studentsSnap = null;
        let studentCollectionName = "student";

        for (const collectionName of studentCollections) {
          const candidateSnap = await getDocs(collection(db, "teachers", tId, collectionName));
          if (!candidateSnap.empty) {
            studentsSnap = candidateSnap;
            studentCollectionName = collectionName;
            break;
          }
        }

        if (!studentsSnap) {
          studentsSnap = await getDocs(collection(db, "teachers", tId, "student"));
          studentCollectionName = "student";
        }

        for (const sDoc of studentsSnap.docs) {
          const sData = sDoc.data();
          const sId = sDoc.id;
          const sAttRef = doc(db, "teachers", tId, studentCollectionName, sId, "studentsattendance", dateKey);
          const sAttSnap = await getDoc(sAttRef);
          const sAtt = sAttSnap.exists() ? sAttSnap.data() : {};

          sList.push({
            id: sId,
            teacherId: tId,
            teacherName: tData.name,
            name: sData.StudentName || sData.name || "Unknown",
            class: sData.studentClass || sData.Class || "N/A",
            pic: sData.studentPic || "",
            status: sAtt.status || "not present yet",
            arrival: formatTime(sAtt.arrivalTime),
            departure: formatTime(sAtt.departureTime),
            arrivalTimeRaw: sAtt.arrivalTime || sAtt.arrival || "",
            departureTimeRaw: sAtt.departureTime || sAtt.departure || "",
            remarks: sAtt.remarks || "",
            studentCollectionName,
          });
        }
      }

      const topStudentsSnap = await getDocs(collection(db, "students"));
      topStudentsSnap.docs.forEach((docItem) => {
        const sData = docItem.data();
        const sId = docItem.id;
        sList.push({
          id: sId,
          teacherId: sData.teacherId || "",
          teacherName: sData.teacherName || "",
          name: sData.StudentName || sData.name || "Unknown",
          class: sData.studentClass || sData.Class || "N/A",
          pic: sData.studentPic || "",
          status: sData.status || "not present yet",
          arrival: formatTime(sData.arrivalTime),
          departure: formatTime(sData.departureTime),
          remarks: sData.remarks || "",
        });
      });

      setHolidaysData(holidaySnap.docs.map((docItem) => ({ id: docItem.id, ...docItem.data() })));

      setTimeout(() => {
        setTeachersData(tList);
        setStudentsData(sList);
        setSalaryData(salList);
        setLoading(false);
      }, 1000);

    } catch (err) {
      console.error("Error fetching attendance:", err);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  /* ================= ACTIONS ================= */
  const handleOpenStatusModal = (record, type) => {
    setSelectedRecord({ ...record, type });
    setNewStatus(record.status?.toLowerCase() || "present");
    setRemarks(record.remarks || "");
    const initialClockIn = toTimeInputValue(record.clockIn || record.clockInAt);
    setClockIn(initialClockIn);
    setClockOut(initialClockIn ? computeAutoClockOutValue(initialClockIn) : toTimeInputValue(record.clockOut || record.clockOutAt));
    setArrivalTime(toTimeInputValue(record.arrivalTimeRaw || record.arrival || record.arrivalTime));
    setDepartureTime(toTimeInputValue(record.departureTimeRaw || record.departure || record.departureTime));
    setShowModal(true);
  };

  const openHolidayModal = () => {
    setNewHolidayDesc("");
    setNewHolidayDate("");
    setShowHolidayModal(true);
  };

  const saveHoliday = async () => {
    if (!newHolidayDesc || !newHolidayDate) { alert("Please fill date and description"); return; }
    const dateTs = new Date(newHolidayDate);
    try {
      const ref = doc(collection(db, "holidays"));
      await setDoc(ref, { description: newHolidayDesc, date: dateTs, createdAt: new Date() });
      setHolidaysData(prev => [...prev, { id: ref.id, description: newHolidayDesc, date: dateTs }]);
      setShowHolidayModal(false);
    } catch (e) { console.error(e); alert("Failed to add holiday"); }
  };

  const handleSaveStatus = async () => {
    if (!selectedRecord || !remarks.trim()) {
      alert("Please provide remarks.");
      return;
    }
    setUpdating(true);
    const { monthKey, dateKey } = getTodayKeys();

    try {
      if (selectedRecord.type === "teacher") {
        const ref = doc(db, "teachers", selectedRecord.id, "clock_logs", monthKey, "daily_logs", dateKey);
        const payload = {
          status: newStatus,
          remarks,
          updatedAt: new Date(),
          date: new Date(),
        };

        if (clockIn) {
          payload.clockIn = formatTimeForSave(clockIn);
          const parsedClockIn = parseTimeString(clockIn);
          if (parsedClockIn) payload.clockInAt = parsedClockIn;
          const autoClockOut = computeAutoClockOutValue(clockIn);
          if (autoClockOut) {
            payload.clockOut = formatTimeForSave(autoClockOut);
            const parsedClockOut = parseTimeString(autoClockOut);
            if (parsedClockOut) payload.clockOutAt = parsedClockOut;
          }
        }

        await setDoc(ref, payload, { merge: true });
        await recalcTeacherMonthlySalary(selectedRecord.id, monthKey);
        await fetchData();
        setShowModal(false);
        return;
      } else {
        const collectionName = selectedRecord?.studentCollectionName || "student";
        const ref = doc(db, "teachers", selectedRecord.teacherId, collectionName, selectedRecord.id, "studentsattendance", dateKey);
        const payload = {
          status: newStatus,
          remarks,
          date: dateKey,
          updatedAt: new Date(),
        };
        if (arrivalTime) payload.arrivalTime = formatTimeForSave(arrivalTime);
        if (departureTime) payload.departureTime = formatTimeForSave(departureTime);

        await setDoc(ref, payload, { merge: true });
        setStudentsData((prev) => prev.map((s) => s.id === selectedRecord.id ? {
          ...s,
          status: newStatus,
          remarks,
          arrival: arrivalTime ? formatTimeForSave(arrivalTime) : s.arrival,
          departure: departureTime ? formatTimeForSave(departureTime) : s.departure,
        } : s));
      }
      setShowModal(false);
    } catch (err) {
      console.error("Error updating status:", err);
      alert("Failed to update status.");
    } finally {
      setUpdating(false);
    }
  };

  /* ================= FILTER & STATS ================= */
  const filteredStudents = useMemo(() => {
    if (teacherFilter === "all") return studentsData;
    return studentsData.filter(s => s.teacherId === teacherFilter);
  }, [studentsData, teacherFilter]);

  const displayList = activeTab === "teachers" ? teachersData : filteredStudents;

  const stats = useMemo(() => {
    let present = 0, leave = 0, absent = 0;
    displayList.forEach(item => {
      const s = item.status?.toLowerCase();
      if (s === "present") present++;
      else if (s === "leave") leave++;
      else absent++;
    });
    return { present, leave, absent };
  }, [displayList]);

  const teacherOptions = useMemo(() => {
    const unique = [...new Set(studentsData.map(s => JSON.stringify({ id: s.teacherId, name: s.teacherName })))];
    return unique.map(u => JSON.parse(u));
  }, [studentsData]);

  const ShimmerRow = () => (
    <tr>
      <td><div className="shimmer shimmer-avatar" style={{ width: 40, height: 40 }}></div></td>
      <td><div className="shimmer shimmer-text" style={{ width: 120 }}></div></td>
      <td><div className="shimmer shimmer-text" style={{ width: 80 }}></div></td>
      <td><div className="shimmer shimmer-badge"></div></td>
      <td><div className="shimmer shimmer-text" style={{ width: 60 }}></div></td>
      <td><div className="shimmer shimmer-text" style={{ width: 60 }}></div></td>
      <td className="text-end"><div className="shimmer shimmer-avatar" style={{ width: 20, height: 20, borderRadius: 4, display: 'inline-block' }}></div></td>
    </tr>
  );

  return (
    <div className="container-fluid my-4">
      <h2 className="fw-bold mb-3">Attendance</h2>

      <Tabs activeKey={activeTab} onSelect={(k) => setActiveTab(k)} className="mb-4 custom-tabs">
        <Tab eventKey="teachers" title={<span><Person /> Teachers</span>} />
        <Tab eventKey="students" title={<span><Book /> Students</span>} />
        {/* <Tab eventKey="salary" title={<span><PieChart /> Salary</span>} />
        <Tab eventKey="holidays" title={<span><BarChartLine /> Holidays</span>} /> */}
      </Tabs>

      {(activeTab === 'teachers' || activeTab === 'students') && (
        <div className="row g-3 mb-4">
          {[
            { label: "Present Today", count: stats.present, color: "#22c55e", bg: "#dcfce7" },
            { label: "On Leave", count: stats.leave, color: "#f59e0b", bg: "#fef3c7" },
            { label: "Absent", count: stats.absent, color: "#ef4444", bg: "#fee2e2" },
          ].map((stat, idx) => (
            <div className="col-md-4" key={idx}>
              <div className="card shadow-sm border-0 d-flex flex-column align-items-center justify-content-center p-3 text-center h-100">
                <h3 className="fw-bold mb-0" style={{ color: stat.color }}>{stat.count}</h3>
                <small className="text-muted">{stat.label}</small>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card shadow-sm border-0 p-3 mb-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="mb-0">
            📅 {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} - {new Date().toLocaleDateString()}
          </h5>
          {activeTab === "students" && (
            <div className="d-flex align-items-center gap-2">
              <span className="small text-muted">Filter by Teacher:</span>
              <select className="form-select form-select-sm w-auto" value={teacherFilter} onChange={(e) => setTeacherFilter(e.target.value)}>
                <option value="all">All Teachers</option>
                {teacherOptions.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          )}
          {activeTab === "salary" && (
            <div className="d-flex align-items-center gap-2">
              <span className="small text-muted">Month:</span>
              <input type="month" className="form-control form-control-sm w-auto" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} />
            </div>
          )}
          {activeTab === "holidays" && (
            <Button variant="primary" size="sm" onClick={openHolidayModal}>Add Holiday</Button>
          )}
        </div>

        <div className="table-responsive">
          <table className="table align-middle">
            <thead className="text-secondary small">
              <tr>
                <th style={{ width: 60 }}></th>
                {activeTab === "teachers" && (<><th>Teacher</th><th>Subject</th><th>Status</th><th>Clock In</th><th>Clock Out</th><th>Monthly %</th></>)}
                {activeTab === "students" && (<><th>Student</th><th>Class / Teacher</th><th>Status</th><th>Arrival</th><th>Departure</th></>)}
                {activeTab === "salary" && (<><th>Teacher</th><th>Amount</th></>)}
                {activeTab === "holidays" && (<><th>Date</th><th>Description</th></>)}
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? Array.from({ length: 5 }).map((_, i) => <ShimmerRow key={i} />) : (
                <>
                  {activeTab === "teachers" && teachersData.map((t) => (
                    <tr key={t.id}>
                      <td><img src={t.pic || "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"} className="rounded-circle" width="40" height="40" alt="" style={{ objectFit: 'cover' }} /></td>
                      <td><div className="fw-bold">{t.name}</div></td>
                      <td>{t.subject}</td>
                      <td><span className={`badge bg-${getStatusColor(t.status)}-subtle text-${getStatusColor(t.status)}`}>{t.status}</span></td>
                      <td>{t.clockIn}</td>
                      <td>{t.clockOut}</td>
                      <td><div className="d-flex align-items-center gap-2"><CircularProgress percentage={t.attendancePct} size={28} color="#4f46e5" /><span className="small fw-bold">{t.attendancePct}%</span></div></td>
                      <td className="text-end"><Dropdown><Dropdown.Toggle variant="light" size="sm" className="no-arrow p-0 border-0"><ThreeDotsVertical /></Dropdown.Toggle><Dropdown.Menu><Dropdown.Item onClick={() => handleOpenStatusModal(t, "teacher")}>Change Status</Dropdown.Item></Dropdown.Menu></Dropdown></td>
                    </tr>
                  ))}
                  {activeTab === "students" && displayList.slice(0, visibleStudents).map((s) => (
                    <tr key={s.id}>
                      <td><img src={s.pic || "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"} className="rounded-circle" width="40" height="40" alt="" style={{ objectFit: 'cover' }} /></td>
                      <td><div className="fw-bold">{s.name}</div></td>
                      <td><div className="small">{s.class}</div><div className="small text-muted">Teacher: {s.teacherName}</div></td>
                      <td><span className={`badge bg-${getStatusColor(s.status)}-subtle text-${getStatusColor(s.status)}`}>{s.status}</span></td>
                      <td>{s.arrival}</td>
                      <td>{s.departure}</td>
                      <td className="text-end"><Dropdown><Dropdown.Toggle variant="light" size="sm" className="no-arrow p-0 border-0"><ThreeDotsVertical /></Dropdown.Toggle><Dropdown.Menu><Dropdown.Item onClick={() => handleOpenStatusModal(s, "student")}>Change Status</Dropdown.Item></Dropdown.Menu></Dropdown></td>
                    </tr>
                  ))}
                  {activeTab === "salary" && salaryData.map((sal) => (
                    <tr key={sal.id}>
                      <td>{sal.name}</td>
                      <td className="text-end">${sal.amount?.toLocaleString()}</td>
                      <td className="text-end"><Button variant="outline-primary" size="sm">Edit</Button></td>
                    </tr>
                  ))}
                  {activeTab === "holidays" && holidaysData.map((h) => (
                    <tr key={h.id}>
                      <td>{new Date(h.date.seconds ? h.date.seconds * 1000 : h.date).toLocaleDateString()}</td>
                      <td>{h.description}</td>
                      <td className="text-end"><Button variant="outline-danger" size="sm">Delete</Button></td>
                    </tr>
                  ))}
                </>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {activeTab === "teachers" && (
        <div className="card shadow-sm border-0 p-4">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <h5 className="fw-bold m-0">Teacher Attendance Overview</h5>
            <div className="bg-light rounded p-1 d-inline-flex">
              <button className={`btn btn-sm border-0 ${chartView === 'circular' ? 'bg-white shadow-sm fw-bold' : 'text-muted'}`} onClick={() => setChartView('circular')}><PieChart /> Cards</button>
              <button className={`btn btn-sm border-0 ${chartView === 'graph' ? 'bg-white shadow-sm fw-bold' : 'text-muted'}`} onClick={() => setChartView('graph')}><BarChartLine /> Graph</button>
            </div>
          </div>
          {chartView === 'circular' ? <div className="row g-3">{teachersData.map(t => <TeacherCircularCard key={t.id} teacher={t} />)}</div> : <TeacherBarChart data={teachersData} />}
        </div>
      )}

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton><Modal.Title>Update Attendance Status</Modal.Title></Modal.Header>
        <Modal.Body>
          <div className="mb-3">
            <label className="form-label">Select Status</label>
            <div className="d-flex gap-2">{['present', 'absent', 'leave'].map(status => <Button key={status} variant={newStatus === status ? getStatusColor(status) : `outline-${getStatusColor(status)}`} className="text-capitalize flex-grow-1" onClick={() => setNewStatus(status)}>{status}</Button>)}</div>
          </div>
          {newStatus === "present" && selectedRecord?.type === "teacher" && (
            <div className="row g-3 mb-3">
              <div className="col">
                <label className="form-label">Clock In</label>
                <Form.Control
                  type="time"
                  placeholder="09:36"
                  value={clockIn}
                  onChange={(e) => {
                    const value = e.target.value;
                    setClockIn(value);
                    setClockOut(value ? computeAutoClockOutValue(value) : "");
                  }}
                />
                <small className="text-muted">Pick or type time; clock out is calculated automatically.</small>
              </div>
              <div className="col">
                <label className="form-label">Clock Out</label>
                <Form.Control
                  type="time"
                  placeholder="17:24"
                  value={clockOut}
                  disabled
                />
                <small className="text-muted">Auto-calculated from clock in + 7.5 hours.</small>
              </div>
            </div>
          )}
          {newStatus === "present" && selectedRecord?.type === "student" && (
            <div className="row g-3 mb-3">
              <div className="col">
                <label className="form-label">Arrival Time</label>
                <Form.Control
                  type="time"
                  placeholder="08:10"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                />
                <small className="text-muted">Pick or type time; a clock picker appears in supported browsers.</small>
              </div>
              <div className="col">
                <label className="form-label">Departure Time</label>
                <Form.Control
                  type="time"
                  placeholder="17:10"
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                />
                <small className="text-muted">Pick or type time; a clock picker appears in supported browsers.</small>
              </div>
            </div>
          )}
          <div className="mb-3"><label className="form-label">Remarks <span className="text-danger">*</span></label><Form.Control as="textarea" rows={3} value={remarks} onChange={e => setRemarks(e.target.value)} /></div>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button><Button variant="primary" onClick={handleSaveStatus} disabled={updating}>{updating ? "Saving..." : "Save Changes"}</Button></Modal.Footer>
      </Modal>

      <Modal show={showHolidayModal} onHide={() => setShowHolidayModal(false)} centered>
        <Modal.Header closeButton><Modal.Title>Add New Holiday</Modal.Title></Modal.Header>
        <Modal.Body>
          <div className="mb-3"><label className="form-label">Date</label><Form.Control type="date" value={newHolidayDate} onChange={e => setNewHolidayDate(e.target.value)} /></div>
          <div className="mb-3"><label className="form-label">Description</label><Form.Control as="textarea" rows={2} value={newHolidayDesc} onChange={e => setNewHolidayDesc(e.target.value)} /></div>
        </Modal.Body>
        <Modal.Footer><Button variant="secondary" onClick={() => setShowHolidayModal(false)}>Cancel</Button><Button variant="primary" onClick={saveHoliday}>Add Holiday</Button></Modal.Footer>
      </Modal>
    </div>
  );
}
