import React, { useState } from "react";
import {
  collection,
  addDoc,
  doc,
  setDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";
import { useNavigate } from "react-router-dom";

export default function AddTeacher() {
  const navigate = useNavigate();

  /* ================= MAIN TEACHER ================= */
  const [teacher, setTeacher] = useState({
    name: "",
    email: "",
    teacherphone: "",
    role: "teacher",
    teacherId: "",
    joiningDate: "",
    AssignLeaves: 12,
    leftleaves: 12,
    isActive: true,
    pic: "",
  });

  /* ================= OFFICE SETTINGS ================= */
  const [office, setOffice] = useState({
    officetime: "",
    lateschedule: "",
    timerelax: "",
    radius: 800,
    lat: "",
    lng: "",
  });

  /* ================= LECTURES ================= */
  const [lectures, setLectures] = useState([]);

  const addLecture = () => {
    setLectures((prev) => [
      ...prev,
      {
        class: "",
        subject: "",
        startTime: "",
        endTime: "",
        date: "", // YYYY-MM-DD
        status: "Undelivered",
      },
    ]);
  };

  const updateLecture = (index, field, value) => {
    const copy = [...lectures];
    copy[index][field] = value;
    setLectures(copy);
  };

  /* ================= SUBMIT ================= */
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      // 1️⃣ Create teacher document
      const teacherRef = await addDoc(collection(db, "teachers"), {
        ...teacher,
        createdAt: serverTimestamp(),
      });

      const teacherDocId = teacherRef.id;

      // 2️⃣ Save office settings
      await setDoc(
        doc(db, "teachers", teacherDocId, "settings", "office"),
        {
          ...office,
          lat: Number(office.lat),
          lng: Number(office.lng),
        }
      );

      // 3️⃣ Save lectures (🔥 FIXED DATE)
      for (const lec of lectures) {
        await addDoc(
          collection(db, "teachers", teacherDocId, "lectures"),
          {
            class: lec.class,
            subject: lec.subject,
            startTime: lec.startTime,
            endTime: lec.endTime,
            status: lec.status,

            // ✅ THIS IS THE FIX
            date: Timestamp.fromDate(new Date(lec.date)),

            teacherId: teacherDocId,
            createdAt: serverTimestamp(),
          }
        );
      }

      alert("Teacher added successfully");
      navigate("/teachers");
    } catch (err) {
      console.error(err);
      alert("Failed to add teacher");
    }
  };

  return (
    <div className="container my-4">
      <h2 className="fw-bold mb-4">Add Teacher</h2>

      <form onSubmit={handleSubmit}>
        {/* ===== MAIN INFO ===== */}
        <h5>Main Information</h5>
        <div className="row g-3 mb-4">
          <input
            className="form-control"
            placeholder="Name"
            required
            onChange={(e) =>
              setTeacher({ ...teacher, name: e.target.value })
            }
          />
          <input
            className="form-control"
            placeholder="Email"
            required
            onChange={(e) =>
              setTeacher({ ...teacher, email: e.target.value })
            }
          />
          <input
            className="form-control"
            placeholder="Phone"
            onChange={(e) =>
              setTeacher({ ...teacher, teacherphone: e.target.value })
            }
          />
          <input
            className="form-control"
            placeholder="Teacher ID"
            onChange={(e) =>
              setTeacher({ ...teacher, teacherId: e.target.value })
            }
          />
          <input
            type="date"
            className="form-control"
            onChange={(e) =>
              setTeacher({ ...teacher, joiningDate: e.target.value })
            }
          />
          <input
            className="form-control"
            placeholder="Profile Pic URL"
            onChange={(e) =>
              setTeacher({ ...teacher, pic: e.target.value })
            }
          />
        </div>

        {/* ===== OFFICE SETTINGS ===== */}
        <h5>Office Settings</h5>
        <div className="row g-3 mb-4">
          <input
            className="form-control"
            placeholder="Office Time (08:45 AM)"
            onChange={(e) =>
              setOffice({ ...office, officetime: e.target.value })
            }
          />
          <input
            className="form-control"
            placeholder="Late Schedule"
            onChange={(e) =>
              setOffice({ ...office, lateschedule: e.target.value })
            }
          />
          <input
            className="form-control"
            placeholder="Time Relax (minutes)"
            onChange={(e) =>
              setOffice({ ...office, timerelax: e.target.value })
            }
          />
          <input
            className="form-control"
            placeholder="Latitude"
            onChange={(e) =>
              setOffice({ ...office, lat: e.target.value })
            }
          />
          <input
            className="form-control"
            placeholder="Longitude"
            onChange={(e) =>
              setOffice({ ...office, lng: e.target.value })
            }
          />
        </div>

        {/* ===== LECTURES ===== */}
        <h5>Lectures</h5>
        {lectures.map((l, i) => (
          <div key={i} className="border rounded p-3 mb-3">
            <input
              className="form-control mb-2"
              placeholder="Class"
              onChange={(e) =>
                updateLecture(i, "class", e.target.value)
              }
            />
            <input
              className="form-control mb-2"
              placeholder="Subject"
              onChange={(e) =>
                updateLecture(i, "subject", e.target.value)
              }
            />
            <input
              type="time"
              className="form-control mb-2"
              onChange={(e) =>
                updateLecture(i, "startTime", e.target.value)
              }
            />
            <input
              type="time"
              className="form-control mb-2"
              onChange={(e) =>
                updateLecture(i, "endTime", e.target.value)
              }
            />
            <input
              type="date"
              className="form-control"
              onChange={(e) =>
                updateLecture(i, "date", e.target.value)
              }
            />
          </div>
        ))}

        <button
          type="button"
          className="btn btn-outline-secondary mb-3"
          onClick={addLecture}
        >
          + Add Lecture
        </button>

        <div>
          <button className="btn btn-dark">Save Teacher</button>
        </div>
      </form>
    </div>
  );
}
