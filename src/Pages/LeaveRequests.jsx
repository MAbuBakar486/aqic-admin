  import React, { useEffect, useState, useMemo } from "react";
  import {
    collection,
    getDocs,
    getDoc,
    updateDoc,
    doc,
  } from "firebase/firestore";
  import { db } from "./firebase";
  import { FaCheck, FaTimes, FaUserClock } from "react-icons/fa";
  import { getMonthKeyFromLeave, getLeaveDaysFromRequest, recalcTeacherMonthlySalary } from "./salaryUtils";
  import "../assets/css/leaveRequests.css";
  import "../assets/css/shimmer.css";

  export default function LeaveRequests() {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState("all");

    useEffect(() => {
      const fetchRequests = async () => {
        const teacherSnap = await getDocs(collection(db, "teachers"));
        const rows = [];

        for (const teacherDoc of teacherSnap.docs) {
          const teacherId = teacherDoc.id;
          const teacher = teacherDoc.data();

          const leaveSnap = await getDocs(
            collection(db, "teachers", teacherId, "leave_requests")
          );

          for (const leaveDoc of leaveSnap.docs) {
            const leave = leaveDoc.data();

            rows.push({
              id: leaveDoc.id,
              teacherId,
              teacherName: teacher.name,
              leaveType: leave.Subject || leave.subject || leave.type || "General",
              from: leave.from,
              to: leave.to,
              description: leave.Description || leave.description || leave.reason || "N/A",
              createdAt: leave.createdAt || leave.createdat || leave.created_at,
              isapproved: leave.isapproved,
              reason: leave.reason || leave.reason || "Pending",
              totalLeaves: leave.TotalLeaves || leave.totalLeaves || 1,
            });
          }
        }

        // ⏳ force shimmer for 1 second
        setTimeout(() => {
          setRequests(rows);
          setLoading(false);
        }, 1000);
      };

      fetchRequests();
    }, []);

    /* STATUS */
    const getStatus = (r) => {
      if (r.isapproved === true) return "approved";
      if (r.reason === "rejected") return "rejected";
      return "pending";
    };

    /* COUNTS — MUST BE INSIDE COMPONENT */
    const stats = useMemo(() => {
      let pending = 0;
      let approved = 0;
      let rejected = 0;

      requests.forEach((r) => {
        const status = getStatus(r);
        if (status === "pending") pending++;
        if (status === "approved") approved++;
        if (status === "rejected") rejected++;
      });

      return { pending, approved, rejected };
    }, [requests]);

    /* FILTER */
    const filteredRequests = useMemo(() => {
      if (statusFilter === "all") return requests;
      return requests.filter((r) => getStatus(r) === statusFilter);
    }, [requests, statusFilter]);

    /* ACTIONS */
    const approveRequest = async (r) => {
      const ref = doc(db, "teachers", r.teacherId, "leave_requests", r.id);
      const teacherRef = doc(db, "teachers", r.teacherId);
      const teacherSnap = await getDoc(teacherRef);
      const teacherData = teacherSnap.exists() ? teacherSnap.data() : {};
      const currentLeft = Number(teacherData.leftleaves ?? teacherData.leftLeaves ?? 0);
      const leaveDays = Number(getLeaveDaysFromRequest(r)) || Number(r.totalLeaves) || 1;
      const updatedLeft = Math.max(0, currentLeft - leaveDays);

      await updateDoc(ref, {
        isapproved: true,
        reason: "approved",
      });

      await updateDoc(teacherRef, {
        leftleaves: updatedLeft,
      });

      const monthKey = getMonthKeyFromLeave(r) || new Date().toISOString().slice(0, 7);
      await recalcTeacherMonthlySalary(r.teacherId, monthKey);

      setRequests((prev) =>
        prev.map((x) =>
          x.id === r.id ? { ...x, isapproved: true, reason: "approved" } : x
        )
      );
    };

    const rejectRequest = async (r) => {
      const ref = doc(db, "teachers", r.teacherId, "leave_requests", r.id);

      await updateDoc(ref, {
        isapproved: false,
        reason: "rejected",
      });

      setRequests((prev) =>
        prev.map((x) =>
          x.id === r.id ? { ...x, isapproved: false, reason: "rejected" } : x
        )
      );
    };

    /* Shimmer Component */
    const ShimmerRow = () => (
      <tr>
        <td><div className="shimmer shimmer-text" style={{ width: 120 }}></div></td>
        <td><div className="shimmer shimmer-text" style={{ width: 160 }}></div></td>
        <td><div className="shimmer shimmer-text" style={{ width: 200 }}></div></td>
        <td><div className="shimmer shimmer-badge"></div></td>
        <td><div className="shimmer shimmer-text" style={{ width: 100 }}></div></td>
        <td className="text-end">
          <div className="d-flex justify-content-end gap-2">
            <div className="shimmer shimmer-avatar" style={{ width: 30, height: 30, borderRadius: 4 }}></div>
            <div className="shimmer shimmer-avatar" style={{ width: 30, height: 30, borderRadius: 4 }}></div>
          </div>
        </td>
      </tr>
    );

    return (
      <div className="container-fluid my-4">
        {/* ===== SUMMARY ROW ===== */}
        <div style={{ display: "flex", gap: 20, marginBottom: 28 }}>
          {/* Pending */}
          <div style={summaryCard("#f59e0b")}>
            <div style={iconBox("#fef3c7", "#f59e0b")}>
              <FaUserClock />
            </div>
            <div>
              <h3 style={countText}>{stats.pending}</h3>
              <p style={labelText}>Pending Requests</p>
            </div>
          </div>

          {/* Approved */}
          <div style={summaryCard("#22c55e")}>
            <div style={iconBox("#dcfce7", "#22c55e")}>
              <FaCheck />
            </div>
            <div>
              <h3 style={countText}>{stats.approved}</h3>
              <p style={labelText}>Approved</p>
            </div>
          </div>

          {/* Rejected */}
          <div style={summaryCard("#ef4444")}>
            <div style={iconBox("#fee2e2", "#ef4444")}>
              <FaTimes />
            </div>
            <div>
              <h3 style={countText}>{stats.rejected}</h3>
              <p style={labelText}>Rejected</p>
            </div>
          </div>
        </div>
        <div className="d-flex justify-content-between align-items-center mb-3">

          <h3 className="fw-bold">Leave Requests</h3>
          <select
            className="form-select w-auto"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div className="card shadow-sm bg-dark">
          <div className="card-body p-0">
            <table className="table align-middle mb-0 text-white">
              <thead className="bg-dark text-secondary">
                <tr>
                  <th>Teacher</th>
                  <th>Leave Type</th>
                  <th>Date Range</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Requested On</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading
                  ? Array.from({ length: 5 }).map((_, i) => <ShimmerRow key={i} />)
                  : filteredRequests.map((r) => {
                    const status = getStatus(r);
                    const submittedAt = r.createdAt?.toDate ? r.createdAt.toDate() : new Date(r.createdAt || Date.now());

                    return (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.teacherName}</strong>
                        </td>

                        <td>{r.leaveType}</td>
                        <td>
                          {r.from || "N/A"} - {r.to || "N/A"}
                        </td>

                        <td>{r.description}</td>

                        <td>
                          <span className={`badge status-${status}`}>
                            {status}
                          </span>
                        </td>

                        <td>
                          {submittedAt.toLocaleDateString()}
                        </td>

                        <td className="text-end">
                          {status === "pending" ? (
                            <>
                              <button
                                className="icon-btn success"
                                onClick={() => approveRequest(r)}
                              >
                                <FaCheck />
                              </button>

                              <button
                                className="icon-btn danger"
                                onClick={() => rejectRequest(r)}
                              >
                                <FaTimes />
                              </button>
                            </>
                          ) : (
                            <span className="badge outline">
                              {status.charAt(0).toUpperCase() + status.slice(1)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>

            {!loading && filteredRequests.length === 0 && (
              <div className="text-center p-4 text-muted">
                No leave requests found
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }





  const summaryCard = (borderColor) => ({
    flex: 1,
    display: "flex",
    alignItems: "center",
    gap: 14,
    padding: "16px 18px",
    borderRadius: 14,
    background: "#111827",
    borderLeft: `6px solid ${borderColor}`,
    boxShadow: "0 6px 18px rgba(0,0,0,0.06)",
  });

  const iconBox = (bg, color) => ({
    width: 42,
    height: 42,
    borderRadius: 10,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: bg,
    color: color,
    fontSize: 18,
  });

  const countText = {
    margin: 0,
    fontSize: 22,
    fontWeight: 700,
  };

  const labelText = {
    margin: 0,
    fontSize: 13,
    color: "#6b7280",
  };
