import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "./firebase";
import { Button, Modal, Form, Dropdown } from "react-bootstrap";
import { FaSearch, FaSync, FaFileInvoiceDollar, FaEye, FaPrint, FaEdit, FaSave } from "react-icons/fa";
import { getMonthLabel, getMonthKeyFromTimestamp, recalcAllActiveTeachers, recalcTeacherMonthlySalary, recalcTeacherAndUpdateTeacherData, calculateSalaryDetails } from "./salaryUtils";

const buildRecentMonths = () => {
  const months = [];
  const now = new Date();
  for (let i = 0; i < 6; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    months.push(monthKey);
  }
  return months;
};

const SalaryBreakdownModal = ({ show, onHide, record }) => {
  if (!record) return null;
  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton>
        <Modal.Title>Salary Breakdown</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="mb-3">
          <h5 className="fw-bold">{record.teacherName}</h5>
          <p className="text-muted mb-1">Month: {record.monthName || record.month}</p>
          <p className="small">Hourly Rate: PKR{record.hourlyRate ?? record.hourlyRate ?? 0}</p>
        </div>

        <div className="row gx-3 gy-3">
          {[
            { label: "Worked Hours", value: record.totalWorkedHours },
            { label: "Paid Leave Hours", value: record.paidLeaveHours },
            { label: "Paid Holiday Hours", value: record.paidHolidayHours },
            { label: "Weekly Off Hours", value: record.weeklyOffHours },
          ].map((item) => (
            <div key={item.label} className="col-md-6">
              <div className="card border-0 shadow-sm rounded-4 p-3 h-100">
                <p className="text-uppercase small text-secondary mb-2">{item.label}</p>
                <h4 className="fw-bold">{item.value ?? 0}</h4>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 p-4 rounded-4 border" style={{ background: "rgba(14, 165, 233, 0.06)" }}>
          <h6 className="fw-bold">Net Salary Formula</h6>
          <p className="mb-2">Net Salary = (Worked Hours + Paid Leave Hours + Paid Holiday Hours + Weekly Off Hours) × Hourly Rate</p>
          <div className="small text-muted">
            ({record.totalWorkedHours} + {record.paidLeaveHours} + {record.paidHolidayHours} + {record.weeklyOffHours}) × {record.hourlyRate} = <strong>PKR{record.netSalary}</strong>
          </div>
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>Close</Button>
      </Modal.Footer>
    </Modal>
  );
};

export default function SalaryDashboard() {
  const [teachers, setTeachers] = useState([]);
  const [records, setRecords] = useState([]);
  const [monthKey, setMonthKey] = useState(new Date().toISOString().slice(0, 7));
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [breakdown, setBreakdown] = useState(null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [manageTeacher, setManageTeacher] = useState(null);
  const [managePayload, setManagePayload] = useState({ hourlyRate: "", dailyExpectedHours: "" });
  const [showManageModal, setShowManageModal] = useState(false);

  const monthOptions = useMemo(() => buildRecentMonths(), []);

  const loadSalaryData = async () => {
    setLoading(true);
    const teacherSnap = await getDocs(collection(db, "teachers"));
    const teacherRows = teacherSnap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));

    const rows = await Promise.all(
      teacherRows.map(async (teacher) => {
        const summaryRef = doc(db, "teachers", teacher.id, "clock_logs", monthKey, "summary", "monthly_summary");
        const salaryRef = doc(db, "teachers", teacher.id, "salary_records", monthKey);
        const [summarySnap, salarySnap] = await Promise.all([getDoc(summaryRef), getDoc(salaryRef)]);
        const summary = summarySnap.exists() ? summarySnap.data() : null;
        const salary = salarySnap.exists() ? salarySnap.data() : null;
        const fallback = await calculateSalaryDetails(teacher.id, monthKey, teacher);
        return {
          id: teacher.id,
          teacherName: teacher.name,
          hourlyRate: Number(teacher.hourlyRate) || 0,
          dailyExpectedHours: Number(teacher.dailyExpectedHours) || 0,
          month: monthKey,
          monthName: getMonthLabel(monthKey),
          salaryTarget: fallback ? fallback.monthlySalaryTarget : 0,
          presentDays: summary?.presentDays ?? fallback?.presentDays ?? 0,
          leaveDays: summary?.leaveDays ?? fallback?.leaveDays ?? 0,
          paidHolidayDays: summary?.paidHolidayDays ?? fallback?.paidHolidayDays ?? 0,
          weeklyOffDays: summary?.weeklyOffDays ?? fallback?.weeklyOffDays ?? 0,
          totalWorkedHours: summary?.totalWorkedHours ?? fallback?.totalWorkedHours ?? 0,
          payableHours: summary?.payableHours ?? fallback?.payableHours ?? 0,
          netSalary: summary?.netSalary ?? salary?.salaryAmount ?? fallback?.netSalary ?? 0,
          paidLeaveHours: summary?.paidLeaveHours ?? fallback?.paidLeaveHours ?? 0,
          paidHolidayHours: summary?.paidHolidayHours ?? fallback?.paidHolidayHours ?? 0,
          weeklyOffHours: summary?.weeklyOffHours ?? fallback?.weeklyOffHours ?? 0,
          status: salary?.status || "generated",
          bonusAmount: salary?.bonusAmount ?? fallback?.bonusAmount ?? 0,
          bonusReason: salary?.bonusReason ?? fallback?.bonusReason ?? "",
          deductionAmount: salary?.deductionAmount ?? fallback?.deductionAmount ?? 0,
          deductionReason: salary?.deductionReason ?? fallback?.deductionReason ?? "",
        };
      })
    );

    setTeachers(teacherRows);
    setRecords(rows);
    setLoading(false);
  };

  useEffect(() => {
    loadSalaryData();
  }, [monthKey]);

  const filteredRecords = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return records.filter((row) => row.teacherName.toLowerCase().includes(term));
  }, [records, searchTerm]);

  const handleRecalculateAll = async () => {
    setBusy(true);
    await recalcAllActiveTeachers(monthKey);
    await loadSalaryData();
    setBusy(false);
  };

  const handleRecalculateRow = async (row) => {
    setBusy(true);
    await recalcTeacherMonthlySalary(row.id, monthKey);
    await loadSalaryData();
    setBusy(false);
  };

  const handleShowBreakdown = (row) => {
    setBreakdown(row);
    setShowBreakdown(true);
  };

  const handleOpenManageModal = (row) => {
    setManageTeacher(row);
    setManagePayload({
      hourlyRate: row.hourlyRate?.toString() || "",
      dailyExpectedHours: row.dailyExpectedHours?.toString() || "",
    });
    setShowManageModal(true);
  };

  const handleSaveRateSettings = async () => {
    if (!manageTeacher) return;
    setBusy(true);
    await recalcTeacherAndUpdateTeacherData(manageTeacher.id, {
      hourlyRate: Number(managePayload.hourlyRate) || 0,
      dailyExpectedHours: Number(managePayload.dailyExpectedHours) || 0,
    });
    await loadSalaryData();
    setShowManageModal(false);
    setBusy(false);
  };

  const handlePrintSalarySlip = (row) => {
    const content = `
      <html>
        <head>
          <title>Salary Slip - ${row.teacherName}</title>
          <style>
            body {
              font-family: 'Poppins', 'Inter', -apple-system, sans-serif;
              margin: 0;
              padding: 40px;
              color: #1e293b;
              background-color: #ffffff;
            }
            .slip-container {
              max-width: 800px;
              margin: 0 auto;
              border: 1px solid #e2e8f0;
              border-radius: 12px;
              padding: 30px;
              box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
            }
            .header-table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 25px;
            }
            .header-logo {
              width: 75px;
              height: 75px;
              object-fit: contain;
            }
            .header-title {
              font-size: 22px;
              font-weight: 800;
              color: #0f172a;
              letter-spacing: -0.025em;
              margin: 0;
              text-transform: uppercase;
            }
            .header-subtitle {
              font-size: 13px;
              color: #64748b;
              margin: 4px 0 0 0;
            }
            .slip-title {
              text-align: center;
              font-size: 16px;
              font-weight: 700;
              letter-spacing: 0.08em;
              text-transform: uppercase;
              color: #1e293b;
              border-top: 2px solid #e2e8f0;
              border-bottom: 2px solid #e2e8f0;
              padding: 10px 0;
              margin: 20px 0;
            }
            .info-table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 25px;
            }
            .info-table td {
              padding: 8px 12px;
              font-size: 13.5px;
            }
            .info-label {
              font-weight: 600;
              color: #475569;
              width: 25%;
            }
            .info-value {
              color: #0f172a;
              width: 25%;
            }
            .breakdown-table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 25px;
            }
            .breakdown-table th {
              background-color: #f8fafc;
              border-bottom: 2px solid #cbd5e1;
              padding: 12px;
              font-size: 12.5px;
              font-weight: 700;
              color: #475569;
              text-transform: uppercase;
              text-align: left;
            }
            .breakdown-table td {
              border-bottom: 1px solid #e2e8f0;
              padding: 12px;
              font-size: 13.5px;
              color: #334155;
            }
            .text-right {
              text-align: right !important;
            }
            .bold {
              font-weight: 700;
            }
            .text-success {
              color: #16a34a !important;
            }
            .text-danger {
              color: #dc2626 !important;
            }
            .net-salary-box {
              background-color: #f8fafc;
              border: 2px solid #0f172a;
              border-radius: 8px;
              padding: 18px;
              text-align: center;
              margin-bottom: 25px;
            }
            .net-salary-title {
              font-size: 13px;
              text-transform: uppercase;
              font-weight: 700;
              color: #475569;
              margin-bottom: 5px;
              letter-spacing: 0.05em;
            }
            .net-salary-amount {
              font-size: 26px;
              font-weight: 800;
              color: #0f172a;
            }
            .footer-note {
              text-align: center;
              font-size: 11.5px;
              color: #94a3b8;
              margin-top: 35px;
              border-top: 1px dashed #e2e8f0;
              padding-top: 15px;
            }
            @media print {
              body {
                padding: 0;
                background-color: #ffffff;
              }
              .slip-container {
                border: none;
                box-shadow: none;
                padding: 0;
              }
            }
          </style>
        </head>
        <body>
          <div class="slip-container">
            <table class="header-table">
              <tr>
                <td style="width: 85px; vertical-align: middle;">
                  <img class="header-logo" src="${window.location.origin}/logo.png" onerror="this.style.display='none'" />
                </td>
                <td style="vertical-align: middle; padding-left: 10px;">
                  <h1 class="header-title">Al Quddos Islamic Center</h1>
                  <p class="header-subtitle">Jaranwala, Punjab, Pakistan | Teacher Payroll Department</p>
                </td>
                <td style="text-align: right; vertical-align: middle;">
                  <div style="font-size: 11px; color: #64748b;">PAYROLL PERIOD</div>
                  <div style="font-size: 15px; font-weight: 700; color: #0f172a;">${row.monthName} ${row.month.split("-")[0]}</div>
                </td>
              </tr>
            </table>

            <div class="slip-title">Salary Slip</div>

            <table class="info-table">
              <tr>
                <td class="info-label">Teacher Name:</td>
                <td class="info-value">${row.teacherName}</td>
                <td class="info-label">Teacher ID:</td>
                <td class="info-value">${row.id}</td>
              </tr>
              <tr>
                <td class="info-label">Hourly Rate:</td>
                <td class="info-value">PKR ${row.hourlyRate} / hr</td>
                <td class="info-label">Expected Daily Hours:</td>
                <td class="info-value">${row.dailyExpectedHours} hrs</td>
              </tr>
              <tr>
                <td class="info-label">Payroll Status:</td>
                <td class="info-value" style="text-transform: capitalize;">${row.status}</td>
                <td class="info-label">Slip Date:</td>
                <td class="info-value">${new Date().toLocaleDateString("en-GB")}</td>
              </tr>
            </table>

            <table class="breakdown-table">
              <thead>
                <tr>
                  <th>Earnings / Calculations</th>
                  <th class="text-right">Worked Days / Hours</th>
                  <th class="text-right">Rate</th>
                  <th class="text-right" style="width: 25%;">Total Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Basic Worked Hours</td>
                  <td class="text-right">${row.totalWorkedHours} hrs</td>
                  <td class="text-right">PKR ${row.hourlyRate}</td>
                  <td class="text-right">PKR ${(row.totalWorkedHours * row.hourlyRate).toFixed(0)}</td>
                </tr>
                <tr>
                  <td>Paid Leaves Allowance</td>
                  <td class="text-right">${row.leaveDays} days (${row.paidLeaveHours} hrs)</td>
                  <td class="text-right">PKR ${row.hourlyRate}</td>
                  <td class="text-right">PKR ${(row.paidLeaveHours * row.hourlyRate).toFixed(0)}</td>
                </tr>
                <tr>
                  <td>Paid Holidays Allowance</td>
                  <td class="text-right">${row.paidHolidayDays} days (${row.paidHolidayHours} hrs)</td>
                  <td class="text-right">PKR ${row.hourlyRate}</td>
                  <td class="text-right">PKR ${(row.paidHolidayHours * row.hourlyRate).toFixed(0)}</td>
                </tr>
                <tr>
                  <td>Weekly Off Allowance (Fridays)</td>
                  <td class="text-right">${row.weeklyOffDays} days (${row.weeklyOffHours} hrs)</td>
                  <td class="text-right">PKR ${row.hourlyRate}</td>
                  <td class="text-right">PKR ${(row.weeklyOffHours * row.hourlyRate).toFixed(0)}</td>
                </tr>
                <tr>
                  <td>
                    Bonus Earnings
                    ${row.bonusReason ? `<br/><span style="font-size: 11px; color: #64748b;">Reason: ${row.bonusReason}</span>` : ""}
                  </td>
                  <td class="text-right">-</td>
                  <td class="text-right">-</td>
                  <td class="text-right text-success bold">+ PKR ${(row.bonusAmount || 0).toLocaleString()}</td>
                </tr>
                <tr>
                  <td>
                    Deductions / Loan Repayment
                    ${row.deductionReason ? `<br/><span style="font-size: 11px; color: #64748b;">Reason: ${row.deductionReason}</span>` : ""}
                  </td>
                  <td class="text-right">-</td>
                  <td class="text-right">-</td>
                  <td class="text-right text-danger bold">- PKR ${(row.deductionAmount || 0).toLocaleString()}</td>
                </tr>
              </tbody>
            </table>

            <div class="net-salary-box">
              <div class="net-salary-title">Net Payable Salary</div>
              <div class="net-salary-amount">PKR ${row.netSalary.toLocaleString()}</div>
            </div>

            <div class="footer-note">
              This is a computer-generated salary slip. No signature or stamp is required.
              <br/>
              Printed on: ${new Date().toLocaleString()}
            </div>
          </div>
        </body>
      </html>
    `;
    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (printWindow) {
      printWindow.document.write(content);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
      }, 500);
    }
  };

  return (
    <div className="container-fluid my-4">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start gap-3 mb-4">
        <div>
          <h2 className="fw-bold">Salary Dashboard</h2>
          <p className="text-muted">Review monthly salary records, recalculate payroll, and inspect salary breakdowns.</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={handleRecalculateAll} disabled={busy}>
            <FaSync className="me-2" /> {busy ? "Refreshing..." : "Recalculate All"}
          </button>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-3">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <small className="text-secondary">Teachers Loaded</small>
            <div className="display-6 fw-bold mt-3">{filteredRecords.length}</div>
            <p className="text-muted mt-2">Total teachers in current month view.</p>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <small className="text-secondary">Monthly Cost</small>
            <div className="display-6 fw-bold mt-3">PKR{filteredRecords.reduce((sum, row) => sum + Number(row.netSalary || 0), 0).toLocaleString()}</div>
            <p className="text-muted mt-2">Total payroll for selected month.</p>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <small className="text-secondary">Avg Salary</small>
            <div className="display-6 fw-bold mt-3">PKR{filteredRecords.length ? Number(filteredRecords.reduce((sum, row) => sum + Number(row.netSalary || 0), 0) / filteredRecords.length).toFixed(0) : 0}</div>
            <p className="text-muted mt-2">Average salary across displayed teachers.</p>
          </div>
        </div>
        <div className="col-md-3">
          <div className="card border-0 shadow-sm rounded-4 p-4 h-100">
            <small className="text-secondary">Payable Hours</small>
            <div className="display-6 fw-bold mt-3">{filteredRecords.reduce((sum, row) => sum + Number(row.payableHours || 0), 0)}</div>
            <p className="text-muted mt-2">Total payable hours this month.</p>
          </div>
        </div>
      </div>

      <div className="row g-3 align-items-center mb-4">
        <div className="col-md-4">
          <div className="input-group shadow-sm rounded-4 overflow-hidden" style={{ backgroundColor: '#111827' }}>
            <span className="input-group-text border-0 text-white" style={{ backgroundColor: '#111827' }}><FaSearch /></span>
            <input
              className="form-control border-0 bg-transparent text-white"
              placeholder="Search teacher..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="col-md-3">
          <select className="form-select shadow-sm rounded-4" value={monthKey} onChange={(e) => setMonthKey(e.target.value)}>
            {monthOptions.map((month) => (
              <option key={month} value={month}>{getMonthLabel(month)} {month.split("-")[0]}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card shadow-sm border-0 overflow-hidden bg-dark">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="bg-dark text-secondary small text-uppercase">
              <tr>
                <th>Teacher</th>
                <th>Salary Target</th>
                <th>Present</th>
                <th>Leave</th>
                <th>Holiday</th>
                <th>Weekly Off</th>
                <th>Worked Hours</th>
                <th>Payable Hours</th>
                <th>Net Salary</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, index) => (
                  <tr key={index}>
                    <td colSpan={10} className="p-4"><div className="placeholder-glow"><span className="placeholder col-12"></span></div></td>
                  </tr>
                ))
              ) : filteredRecords.length === 0 ? (
                <tr><td colSpan={10} className="text-center py-4 text-muted">No salary records found.</td></tr>
              ) : (
                filteredRecords.map((row) => (
                  <tr key={row.id}>
                    <td>{row.teacherName}</td>
                    <td>PKR{row.salaryTarget.toLocaleString()}</td>
                    <td>{row.presentDays}</td>
                    <td>{row.leaveDays}</td>
                    <td>{row.paidHolidayDays}</td>
                    <td>{row.weeklyOffDays}</td>
                    <td>{row.totalWorkedHours}</td>
                    <td>{row.payableHours}</td>
                    <td>PKR{row.netSalary.toLocaleString()}</td>
                    <td className="text-end">
                      <Dropdown align="end">
                        <Dropdown.Toggle variant="outline-secondary" size="sm" id={`dropdown-${row.id}`} className="px-3">
                          Actions
                        </Dropdown.Toggle>
                        <Dropdown.Menu className="bg-dark border border-secondary border-opacity-25 shadow-lg">
                          <Dropdown.Item onClick={() => handleShowBreakdown(row)} className="text-white py-2">
                            <FaEye className="me-2 text-info" /> View Details
                          </Dropdown.Item>
                          <Dropdown.Item onClick={() => handleOpenManageModal(row)} className="text-white py-2">
                            <FaEdit className="me-2 text-warning" /> Edit Settings
                          </Dropdown.Item>
                          <Dropdown.Item onClick={() => handleRecalculateRow(row)} disabled={busy} className="text-white py-2">
                            <FaSync className={`me-2 text-primary ${busy ? "fa-spin" : ""}`} /> Recalculate
                          </Dropdown.Item>
                          <Dropdown.Item onClick={() => handlePrintSalarySlip(row)} className="text-white py-2">
                            <FaPrint className="me-2 text-success" /> Print Slip
                          </Dropdown.Item>
                        </Dropdown.Menu>
                      </Dropdown>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <SalaryBreakdownModal show={showBreakdown} onHide={() => setShowBreakdown(false)} record={breakdown} />

      <Modal show={showManageModal} onHide={() => setShowManageModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title>Update Salary Settings</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form.Group className="mb-3">
            <Form.Label>Teacher</Form.Label>
            <Form.Control type="text" readOnly value={manageTeacher?.teacherName || ""} />
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Hourly Rate</Form.Label>
            <Form.Control
              type="number"
              value={managePayload.hourlyRate}
              onChange={(e) => setManagePayload((prev) => ({ ...prev, hourlyRate: e.target.value }))}
              min={0}
            />
          </Form.Group>
          <Form.Group>
            <Form.Label>Daily Expected Hours</Form.Label>
            <Form.Control
              type="number"
              value={managePayload.dailyExpectedHours}
              onChange={(e) => setManagePayload((prev) => ({ ...prev, dailyExpectedHours: e.target.value }))}
              min={0}
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowManageModal(false)}>Cancel</Button>
          <Button variant="primary" onClick={handleSaveRateSettings} disabled={busy}>
            <FaSave className="me-2" /> {busy ? "Saving..." : "Save"}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
}
