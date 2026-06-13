import React, { useEffect, useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc, Timestamp } from "firebase/firestore";
import { db } from "./firebase";
import { recalcAllActiveTeachers, getMonthKeyFromTimestamp, getMonthKeyFromLeave, getMonthLabel } from "./salaryUtils";
import { Modal, Button, Form } from "react-bootstrap";
import { FaCalendarPlus, FaTrash, FaEdit, FaSave, FaSyncAlt } from "react-icons/fa";

const formatDate = (value) => {
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const parseDateValue = (value) => {
  if (!value) return null;
  if (value?.toDate) return value.toDate();
  if (typeof value === "string" || typeof value === "number") {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
};

export default function HolidayManagement() {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [activeHoliday, setActiveHoliday] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadHolidays = () => {
    setLoading(true);
    const holidaysQuery = collection(db, "holidays");
    const unsubscribe = onSnapshot(holidaysQuery, (snap) => {
      const docs = snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
      docs.sort((a, b) => {
        const dateA = parseDateValue(a.date);
        const dateB = parseDateValue(b.date);
        return (dateA?.getTime() || 0) - (dateB?.getTime() || 0);
      });
      setHolidays(docs);
      setLoading(false);
    });
    return unsubscribe;
  };

  useEffect(() => {
    const unsubscribe = loadHolidays();
    return () => unsubscribe && unsubscribe();
  }, []);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return holidays;
    return holidays.filter((holiday) => holiday.title?.toLowerCase().includes(term));
  }, [holidays, searchTerm]);

  const openEdit = (holiday) => {
    setActiveHoliday({
      id: holiday.id,
      title: holiday.title || "",
      date: formatDate(holiday.date),
      paid: !!holiday.paid,
    });
    setModalOpen(true);
  };

  const openNew = () => {
    setActiveHoliday({ title: "", date: "", paid: true });
    setModalOpen(true);
  };

  const saveHoliday = async () => {
    if (!activeHoliday?.title || !activeHoliday?.date) return;
    setSaving(true);
    const payload = {
      title: activeHoliday.title,
      date: Timestamp.fromDate(new Date(activeHoliday.date)),
      paid: !!activeHoliday.paid,
      createdAt: Timestamp.now(),
    };

    if (activeHoliday.id) {
      const holidayRef = doc(db, "holidays", activeHoliday.id);
      await updateDoc(holidayRef, payload);
      await loadHolidays();
      setModalOpen(false);
      const monthKey = getMonthKeyFromTimestamp(payload.date);
      if (monthKey) await recalcAllActiveTeachers(monthKey);
    } else {
      await addDoc(collection(db, "holidays"), payload);
      await loadHolidays();
      setModalOpen(false);
      const monthKey = getMonthKeyFromTimestamp(payload.date);
      if (monthKey) await recalcAllActiveTeachers(monthKey);
    }
    setSaving(false);
  };

  const deleteHoliday = async (holiday) => {
    const holidayRef = doc(db, "holidays", holiday.id);
    await deleteDoc(holidayRef);
    await loadHolidays();
    const monthKey = getMonthKeyFromTimestamp(holiday.date);
    if (monthKey) await recalcAllActiveTeachers(monthKey);
  };

  return (
    <div className="container-fluid my-4">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h2 className="fw-bold">Holiday Management</h2>
          <p className="text-muted">Manage paid holidays and keep salary summaries in sync automatically.</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Button variant="outline-primary" onClick={openNew}>
            <FaCalendarPlus className="me-2" /> Add Holiday
          </Button>
          <Button variant="outline-secondary" onClick={loadHolidays}>
            <FaSyncAlt className="me-2" /> Refresh
          </Button>
        </div>
      </div>

      <div className="row mb-3">
        <div className="col-md-5">
          <input
            className="form-control shadow-sm rounded-4"
            placeholder="Search holiday title..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="card border-0 shadow-sm overflow-hidden bg-dark">
        <div className="table-responsive">
          <table className="table table-hover mb-0 align-middle text-white">
            <thead className="bg-dark text-secondary small text-uppercase">
              <tr>
                <th>Title</th>
                <th>Date</th>
                <th>Paid</th>
                <th>Month</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}><td colSpan={5} className="p-4"><div className="placeholder-glow"><span className="placeholder col-12"></span></div></td></tr>
              )) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-4 text-muted">No holidays found.</td></tr>
              ) : filtered.map((holiday) => {
                const holidayDate = parseDateValue(holiday.date);
                const monthLabel = holidayDate ? `${getMonthLabel(`${holidayDate.getFullYear()}-${String(holidayDate.getMonth() + 1).padStart(2, "0")}`)} ${holidayDate.getFullYear()}` : "N/A";
                return (
                  <tr key={holiday.id}>
                    <td>{holiday.title}</td>
                    <td>{holidayDate ? holidayDate.toLocaleDateString() : "Unknown"}</td>
                    <td>{holiday.paid ? "Yes" : "No"}</td>
                    <td>{monthLabel}</td>
                    <td className="text-end">
                      <Button variant="outline-secondary" size="sm" className="me-2" onClick={() => openEdit(holiday)}>
                        <FaEdit />
                      </Button>
                      <Button variant="outline-danger" size="sm" onClick={() => deleteHoliday(holiday)}>
                        <FaTrash />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal show={modalOpen} onHide={() => setModalOpen(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>{activeHoliday?.id ? "Edit Holiday" : "Add Holiday"}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Holiday Title</Form.Label>
            <Form.Control
              type="text"
              value={activeHoliday?.title || ""}
              onChange={(e) => setActiveHoliday((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Eid, Independence Day..."
              className="bg-dark text-white border-secondary"
            />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Date</Form.Label>
            <Form.Control
              type="date"
              value={activeHoliday?.date || ""}
              onChange={(e) => setActiveHoliday((prev) => ({ ...prev, date: e.target.value }))}
            />
          </Form.Group>
          <Form.Group>
            <Form.Check
              type="checkbox"
              label="Paid Holiday"
              checked={activeHoliday?.paid || false}
              onChange={(e) => setActiveHoliday((prev) => ({ ...prev, paid: e.target.checked }))}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
          <Button variant="primary" onClick={saveHoliday} disabled={saving}>
            <FaSave className="me-2" /> {saving ? "Saving..." : "Save"}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
