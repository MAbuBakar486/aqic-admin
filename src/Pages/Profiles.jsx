import React, { useState, useEffect } from "react";
import {
  collection,
  onSnapshot,
  doc,
  query,
  orderBy,
  getDoc,
  getCountFromServer,
  updateDoc,
} from "firebase/firestore";
import { db } from "./firebase";
import { recalcTeacherMonthlySalary } from "./salaryUtils";
import ModalHeader from "../Components/SelectedProfile.jsx";
import { useNavigate } from "react-router-dom";
import "../assets/css/shimmer.css"

/* ================== DATE HELPERS ================== */
const getTodayKeys = () => {
  const d = new Date();
  return {
    month: d.toISOString().slice(0, 7), // 2026-02
    date: d.toISOString().slice(0, 10), // 2026-02-08
  };
};

export default function Profiles() {
  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState([]);
  const [filteredProfiles, setFilteredProfiles] = useState([]);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("recent");
  const [savingProfile, setSavingProfile] = useState(false);
  const navigate = useNavigate();

  /* ================== FETCH EXTRA DATA ================== */

  const fetchTodayAttendance = async (teacherDocId) => {
    const { month, date } = getTodayKeys();

    const ref = doc(
      db,
      "teachers",
      teacherDocId,
      "clock_logs",
      month,
      "daily_logs",
      date
    );

    const snap = await getDoc(ref);
    return snap.exists() ? snap.data() : null;
  };

  const fetchStudentsCount = async (teacherDocId) => {
    const ref = collection(db, "teachers", teacherDocId, "student");
    const snap = await getCountFromServer(ref);
    return snap.data().count;
  };

  const fetchLecturesCount = async (teacherDocId) => {
    const ref = collection(db, "teachers", teacherDocId, "lectures");
    const snap = await getCountFromServer(ref);
    return snap.data().count;
  };

  /* ================== REAL-TIME TEACHERS ================== */
  useEffect(() => {
  const q = query(collection(db, "teachers"), orderBy("createdAt", "desc"));

  const unsubscribe = onSnapshot(q, async (snapshot) => {
    const merged = await Promise.all(
      snapshot.docs.map(async (docSnap) => {
        const base = docSnap.data();
        const id = docSnap.id;

        const [attendance, studentsCount, lecturesCount] =
          await Promise.all([
            fetchTodayAttendance(id),
            fetchStudentsCount(id),
            fetchLecturesCount(id),
          ]);

        return {
          id,
          ...base,
          todayStatus: attendance?.status || "leave",
          clockIn: attendance?.clockIn || null,
          clockOut: attendance?.clockOut || null,
          studentsCount,
          lecturesCount,
        };
      })
    );

    // ⏳ force shimmer for 3 seconds
    setTimeout(() => {
      setProfiles(merged);
      setFilteredProfiles(merged);
      setLoading(false);
    }, 1000);
  });

  return () => unsubscribe();
}, []);

  // useEffect(() => {
  //   const q = query(collection(db, "teachers"), orderBy("createdAt", "desc"));

  //   const unsubscribe = onSnapshot(q, async (snapshot) => {
  //     const merged = await Promise.all(
  //       snapshot.docs.map(async (docSnap) => {
  //         const base = docSnap.data();
  //         const id = docSnap.id;

  //         const [attendance, studentsCount, lecturesCount] =
  //           await Promise.all([
  //             fetchTodayAttendance(id),
  //             fetchStudentsCount(id),
  //             fetchLecturesCount(id),
  //           ]);

  //         return {
  //           id,
  //           ...base,

  //           // derived fields
  //           todayStatus: attendance?.status || "leave",
  //           clockIn: attendance?.clockIn || null,
  //           clockOut: attendance?.clockOut || null,

  //           studentsCount,
  //           lecturesCount,
  //         };
  //       })
  //     );

  //     setProfiles(merged);
  //     setFilteredProfiles(merged);
  //   });

  //   return () => unsubscribe();
  // }, []);

  /* ================== FILTERING ================== */

  useEffect(() => {
    let data = [...profiles];

    if (searchTerm.trim()) {
      data = data.filter((p) =>
        p.name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    switch (filter) {
      case "active":
        data = data.filter((p) => p.isActive === true);
        break;
      case "inactive":
        data = data.filter((p) => p.isActive === false);
        break;
      default:
        break;
    }

    setFilteredProfiles(data);
  }, [searchTerm, filter, profiles]);

  /* ================== HELPERS ================== */

  const formatDate = (timestamp) => {
    if (!timestamp) return "N/A";
    const date = timestamp.toDate();
    return date.toLocaleDateString("en-GB");
  };

  const getProfilePic = (profile) =>
    profile.pic ||
    "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";

  const saveTeacherSettings = async () => {
    if (!selectedProfile) return;
    setSavingProfile(true);
    const teacherRef = doc(db, "teachers", selectedProfile.id);
    await updateDoc(teacherRef, {
      hourlyRate: Number(selectedProfile.hourlyRate) || 0,
      dailyExpectedHours: Number(selectedProfile.dailyExpectedHours) || 0,
      AssignLeaves: Number(selectedProfile.AssignLeaves) || 0,
      leftleaves: Number(selectedProfile.leftleaves) || 0,
    });
    await recalcTeacherMonthlySalary(selectedProfile.id, getTodayKeys().month);
    setSavingProfile(false);
    setSelectedProfile(null);
  };

  /* ================== UI ================== */
  const ShimmerCard = () => {
  return (
    <div className="col-md-4">
      <div className="card shadow-sm h-300">
        <div className="card-body">
          <div className="d-flex justify-content-between">
            <div>
              <div className="shimmer shimmer-text mb-2"></div>
              <div className="shimmer shimmer-small"></div>
            </div>
            <div className="shimmer shimmer-avatar"></div>
          </div>

          <div className="shimmer shimmer-line mt-3"></div>
          <div className="shimmer shimmer-line mt-2"></div>

          <div className="d-flex justify-content-between mt-3">
            <div className="shimmer shimmer-badge"></div>
            <div className="shimmer shimmer-badge"></div>
          </div>
        </div>
      </div>
    </div>
  );
};


  return (
    <div className="my-4" style={{ padding: "0 50px" }}>
      {/* Header */}
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h2 className="fw-bold">Teachers</h2>
          <p className="text-muted">Manage all teachers</p>
        </div>
        <button
          className="btn btn-dark"
          onClick={() => navigate("/add-profile")}
        >
          + Add Teacher
        </button>
      </div>

      {/* Search & Filter */}
      <div className="d-flex justify-content-between mb-4">
        <input
          type="text"
          className="form-control w-50"
          placeholder="Search teacher..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <select
          className="form-select w-25"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="recent">Most Recent</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {/* Grid */}
      <div className="row g-4">
        {loading
    ? Array.from({ length: 6 }).map((_, i) => <ShimmerCard key={i} />)
    :filteredProfiles.map((t) => (
          <div className="col-md-4" key={t.id}>
            <div
              className="card shadow-sm h-100"
              onClick={() => setSelectedProfile(t)}
              style={{ cursor: "pointer" }}
            >
              <div className="card-body">
                <div className="d-flex justify-content-between">
                  <div>
                    <h5 className="mb-1">{t.name}</h5>
                    <small className="text-muted">{t.email}</small>
                  </div>
                  <img
                    src={getProfilePic(t)}
                    alt="profile"
                    width="60"
                    height="60"
                    className="rounded-circle"
                    style={{ objectFit: "cover" }}
                  />
                </div>

                <div className="mt-3 d-flex justify-content-between">
                  <span
                    className={`badge ${
                      t.todayStatus === "present"
                        ? "bg-success"
                        : "bg-warning text-dark"
                    }`}
                  >
                    {t.todayStatus}
                  </span>
                  <small className="text-muted">
                    Joined: {formatDate(t.createdAt)}
                  </small>
                </div>

                <div className="mt-2 small text-muted">
                  {t.clockIn
                    ? `🕒 ${t.clockIn} - ${t.clockOut}`
                    : "Not clocked in"}
                </div>

                <div className="d-flex justify-content-between mt-3 small">
                  <span>📘 {t.lecturesCount} lectures</span>
                  <span>👥 {t.studentsCount} students</span>
                </div>

                <div className="small text-muted mt-2">
                  Leaves: {t.leftleaves}/{t.AssignLeaves}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal */}
      {selectedProfile && (
        <>
          <div className="modal fade show d-block">
            <div className="modal-dialog modal-lg modal-dialog-centered">
              <div className="modal-content">
                <ModalHeader
                  selectedProfile={selectedProfile}
                  setSelectedProfile={setSelectedProfile}
                />

                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Hourly Rate</label>
                      <input
                        type="number"
                        className="form-control"
                        value={selectedProfile.hourlyRate || ""}
                        onChange={(e) =>
                          setSelectedProfile((prev) => ({
                            ...prev,
                            hourlyRate: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Daily Expected Hours</label>
                      <input
                        type="number"
                        className="form-control"
                        value={selectedProfile.dailyExpectedHours || ""}
                        onChange={(e) =>
                          setSelectedProfile((prev) => ({
                            ...prev,
                            dailyExpectedHours: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Remaining Leaves</label>
                      <input
                        type="number"
                        className="form-control"
                        value={selectedProfile.leftleaves || ""}
                        onChange={(e) =>
                          setSelectedProfile((prev) => ({
                            ...prev,
                            leftleaves: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Total Assigned Leaves</label>
                      <input
                        type="number"
                        className="form-control"
                        value={selectedProfile.AssignLeaves || ""}
                        onChange={(e) =>
                          setSelectedProfile((prev) => ({
                            ...prev,
                            AssignLeaves: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-12">
                      <div className="card border-0 shadow-sm rounded-4 p-3 bg-light">
                        <div className="row">
                          <div className="col-md-6 mb-2">
                            <strong>Name</strong>
                            <div>{selectedProfile.name}</div>
                          </div>
                          <div className="col-md-6 mb-2">
                            <strong>Email</strong>
                            <div>{selectedProfile.email}</div>
                          </div>
                          <div className="col-md-6 mb-2">
                            <strong>Phone</strong>
                            <div>{selectedProfile.teacherphone || "N/A"}</div>
                          </div>
                          <div className="col-md-6 mb-2">
                            <strong>Role</strong>
                            <div>{selectedProfile.role || "N/A"}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    className="btn btn-secondary"
                    onClick={() => setSelectedProfile(null)}
                  >
                    Close
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={saveTeacherSettings}
                    disabled={savingProfile}
                  >
                    {savingProfile ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show" />
        </>
      )}
    </div>
  );
}
