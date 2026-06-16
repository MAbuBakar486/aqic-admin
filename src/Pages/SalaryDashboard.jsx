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
          cnic: teacher.cnic || "",
          createdAt: teacher.createdAt || null,
          teacherId: teacher.teacherId || "",
          role: teacher.role || "Quran Teacher",
          issalarygave: salary?.issalarygave ?? salary?.isSalaryGave ?? false,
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
    const allSortedRecords = [...records].sort((a, b) => a.teacherName.localeCompare(b.teacherName));
    const index = allSortedRecords.findIndex((r) => r.id === row.id);
    const sequenceNum = String(index !== -1 ? index + 1 : 1).padStart(3, "0");
    const slipSeqNum = String(index !== -1 ? index + 1 : 1).padStart(4, "0");

    const [year, month] = row.month.split("-");
    const dateFormattedPart = `${year}${month}01`;
    const trxId = `TXN-${dateFormattedPart}-${sequenceNum}`;
    const slipNo = `AQIC-SAL-${year}${month}-${slipSeqNum}`;

    const verificationUrl = `${window.location.origin}/verify-salary/${row.id}/${row.month}`;
    const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(verificationUrl)}`;

    const formatJoiningDate = (createdAt) => {
      if (!createdAt) return "N/A";
      let date;
      if (typeof createdAt.toDate === "function") {
        date = createdAt.toDate();
      } else {
        date = new Date(createdAt);
      }
      if (isNaN(date.getTime())) return "N/A";
      const day = date.getDate();
      const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const monthLabel = months[date.getMonth()];
      const yearLabel = date.getFullYear();
      return `${day} ${monthLabel} ${yearLabel}`;
    };

    const joiningDateStr = formatJoiningDate(row.createdAt);

    const getPaymentDate = (monthKey) => {
      const [y, m] = monthKey.split("-").map(Number);
      const d = new Date(y, m - 1, 1);
      const monthName = d.toLocaleString("en-US", { month: "long" });
      return `01 ${monthName} ${y}`;
    };

    const paymentDateStr = getPaymentDate(row.month);

    const content = `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <title>Salary Slip - ${row.teacherName}</title>
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
          <style>
             * {
               box-sizing: border-box;
             }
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
               border-radius: 16px;
               padding: 35px;
               box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
             }
             .header-table {
               width: 100%;
               border-collapse: collapse;
               margin-bottom: 25px;
             }
             .header-logo {
               width: 85px;
               height: 85px;
               object-fit: contain;
             }
             .header-title {
               font-size: 24px;
               font-weight: 800;
               color: #073B24;
               letter-spacing: -0.025em;
               margin: 0;
               text-transform: uppercase;
             }
             .header-subtitle {
               font-size: 13px;
               font-weight: 700;
               color: #475569;
               margin: 4px 0 12px 0;
               letter-spacing: 0.05em;
               text-transform: uppercase;
             }
             /* Print adjustments for single page */
             @media print {
               @page { size: A4 portrait; margin: 5mm; }
               html, body {
                 width: 210mm;
                 height: 297mm;
                 margin: 0;
                 padding: 0;
                 background-color: #fff;
                 color: #1e293b;
                 font-size: 10px;
               }
               body {
                 padding: 0;
                 overflow: hidden;
                 zoom: 0.95;
               }
               .slip-container {
                 padding: 10px;
                 margin: 0;
                 border: none;
                 box-shadow: none;
                 width: 100%;
                 min-height: auto;
                 page-break-after: avoid;
                 page-break-inside: avoid;
               }
               .header-table,
               .section-box,
               .net-salary-row,
               .payment-details-row,
               .remarks-stamp-wrapper,
               .footer-row,
               .breakdown-table,
               .info-grid {
                 page-break-inside: avoid;
                 page-break-after: avoid;
                 break-inside: avoid;
               }
               .section-box {
                 margin-bottom: 12px;
                 padding: 12px;
               }
               .header-title { font-size: 18px; }
               .header-subtitle { font-size: 10px; }
               .info-row { font-size: 10px; }
               .info-label,
               .info-value,
               .info-dots,
               .payment-detail-label,
               .payment-detail-value,
               .footer-note-box,
               .qr-text {
                 font-size: 9px;
               }
               .breakdown-table th,
               .breakdown-table td {
                 font-size: 10px;
                 padding: 6px 8px;
               }
               .net-salary-row {
                 padding: 10px 12px;
               }
               .payment-details-row {
                 flex-wrap: wrap;
                 gap: 8px;
                 position: relative;
               }
               .payment-detail-card {
                 padding: 8px;
               }
               .payment-status-print {
                 display: block;
                 position: absolute;
                 top: 0;
                 right: 0;
                 width: 120px;
                 text-align: center;
                 z-index: 10;
               }
               .payment-status-print .stamp-wrapper {
                 margin: 0 auto;
                 transform: none;
               }
               .payment-status-print .stamp-inner {
                 width: 84px;
                 height: 84px;
               }
               .payment-status-print .stamp-text-center {
                 font-size: 7px;
               }
               .payment-status-print .stamp-status-text {
                 font-size: 9px;
                 padding: 2px 5px;
               }
               .payment-status-print .status-badge {
                 display: none;
               }
               .header-logo {
                 width: 60px;
                 height: 60px;
               }
               .slip-no-card {
                 width: 140px;
               }
               .qr-code {
                 width: 65px;
                 height: 65px;
               }
               .stamp-inner {
                 width: 80px;
                 height: 80px;
               }
               .footer-row,
               .remarks-section {
                 display: none !important;
               }
               .footer-row {
                 margin-top: 14px;
               }
               .footer-note-box {
                 max-width: 100%;
               }
               .remarks-stamp-wrapper {
                 gap: 10px;
               }
               .stamp-container {
                 width: 120px;
               }
             }
             /* Flex wrapper for remarks and stamp */
             .remarks-stamp-wrapper {
               display: flex;
               flex-wrap: wrap;
               gap: 20px;
               align-items: flex-start;
             }
             .remarks-stamp-wrapper > div { flex: 1; }
            .contact-row {
              margin-top: 6px;
            }
            .contact-item {
              font-size: 11.5px;
              color: #475569;
              display: inline-flex;
              align-items: center;
              margin-right: 16px;
              margin-bottom: 6px;
              font-weight: 500;
            }
            .contact-item svg {
              margin-right: 5px;
              color: #073B24;
              flex-shrink: 0;
            }
            .contact-item a {
              color: #475569;
              text-decoration: none;
            }
            .contact-item a:hover {
              text-decoration: underline;
            }
            
            /* Slip Card */
            .slip-no-card {
              background-color: #f0fdf4;
              border: 2px solid #073B24;
              border-radius: 8px;
              overflow: hidden;
              width: 180px;
              text-align: center;
              margin-bottom: 12px;
              margin-left: auto;
            }
            .slip-no-label {
              background-color: #073B24;
              color: #ffffff;
              font-size: 9px;
              font-weight: 700;
              padding: 4px 0;
              letter-spacing: 1.5px;
              text-transform: uppercase;
            }
            .slip-no-value {
              font-size: 12px;
              font-weight: 800;
              color: #073B24;
              padding: 8px 0;
            }
            .qr-container {
              text-align: right;
            }
            .qr-code {
              width: 85px;
              height: 85px;
              border: 1px solid #e2e8f0;
              border-radius: 8px;
              padding: 4px;
              background: #fff;
              display: inline-block;
            }
            .qr-text {
              font-size: 9px;
              color: #64748b;
              margin-top: 4px;
              text-align: center;
              width: 100px;
              display: inline-block;
              line-height: 1.2;
              margin-left: auto;
            }
            
            /* Month Header */
            .month-header-bar {
              background-color: #073B24;
              color: #ffffff;
              border-radius: 8px;
              padding: 10px 16px;
              font-weight: 700;
              font-size: 14px;
              text-transform: uppercase;
              letter-spacing: 1.5px;
              display: flex;
              align-items: center;
              justify-content: center;
              margin-bottom: 25px;
            }
            .month-header-bar svg {
              margin-right: 8px;
            }
            
            /* Sections */
            .section-box {
              border: 1px solid #cbd5e1;
              border-radius: 12px;
              padding: 20px;
              margin-bottom: 25px;
              background-color: #ffffff;
            }
            .section-title {
              font-size: 12.5px;
              font-weight: 800;
              color: #073B24;
              text-transform: uppercase;
              letter-spacing: 1px;
              margin-top: 0;
              margin-bottom: 18px;
              display: flex;
              align-items: center;
              border-bottom: 1.5px solid #f1f5f9;
              padding-bottom: 8px;
            }
            .section-title svg {
              margin-right: 8px;
              color: #073B24;
            }
            
            /* Info Grid */
            .info-grid {
              display: grid;
              grid-template-columns: repeat(2, 1fr);
              gap: 12px;
            }
            .info-row {
              display: flex;
              font-size: 13px;
              line-height: 1.5;
            }
            .info-label {
              font-weight: 600;
              color: #64748b;
              width: 160px;
              flex-shrink: 0;
            }
            .info-dots {
              width: 15px;
              color: #64748b;
              flex-shrink: 0;
            }
            .info-value {
              color: #0f172a;
              font-weight: 700;
            }
            
            /* Breakdown Table */
            .breakdown-table {
              width: 100%;
              border-collapse: collapse;
            }
            .breakdown-table th {
              background-color: #073B24;
              color: #ffffff;
              font-size: 11px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 1px;
              padding: 12px 16px;
              text-align: left;
            }
            .breakdown-table th.amount-col {
              text-align: right;
              width: 25%;
            }
            .breakdown-table td {
              padding: 12px 16px;
              font-size: 13px;
              border-bottom: 1px solid #f1f5f9;
              color: #334155;
            }
            .breakdown-table tr:last-child td {
              border-bottom: none;
            }
            .text-success {
              color: #16a34a !important;
              font-weight: 700;
            }
            .text-danger {
              color: #dc2626 !important;
              font-weight: 700;
            }
            .bold {
              font-weight: 700;
            }
            
            /* Net Salary Paid Row */
            .net-salary-row {
              background-color: #f0fdf4;
              border: 2px solid #073B24;
              border-radius: 8px;
              padding: 16px 20px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              margin-top: 20px;
            }
            .net-salary-label {
              font-weight: 800;
              font-size: 13.5px;
              color: #073B24;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .net-salary-val {
              font-size: 22px;
              font-weight: 900;
              color: #073B24;
            }
            
            /* Payment Details Row */
            .payment-details-row {
              display: flex;
              justify-content: space-between;
              align-items: center;
            }
            .payment-detail-card {
              text-align: center;
              flex: 1;
              border-right: 1px solid #e2e8f0;
              padding: 0 10px;
            }
            .payment-detail-card:last-child {
              border-right: none;
            }
            .payment-detail-icon {
              margin-bottom: 4px;
              color: #073B24;
            }
            .payment-detail-label {
              font-size: 9px;
              font-weight: 700;
              color: #64748b;
              text-transform: uppercase;
              letter-spacing: 0.5px;
              margin-bottom: 4px;
            }
            .payment-detail-value {
              font-size: 13px;
              font-weight: 700;
              color: #0f172a;
            }
            .status-badge {
              display: inline-block;
              font-size: 10px;
              font-weight: 800;
              padding: 3px 10px;
              border-radius: 4px;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .status-paid {
              background-color: #dcfce7;
              color: #15803d;
            }
            .status-unpaid {
              background-color: #fee2e2;
              color: #b91c1c;
            }
            .ref-no-line {
              font-size: 10px;
              color: #64748b;
              font-weight: 700;
              margin-top: 12px;
              border-top: 1.5px solid #f1f5f9;
              padding-top: 8px;
            }
            
            /* Remarks */
            .remarks-content {
              font-size: 13px;
              color: #475569;
              line-height: 1.5;
              background-color: #f8fafc;
              border: 1px solid #e2e8f0;
              border-radius: 6px;
              padding: 12px;
            }
            
            /* Stamp and Footer */
            .footer-row {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              margin-top: 30px;
            }
            .footer-note-box {
              font-size: 11px;
              color: #64748b;
              max-width: 480px;
              line-height: 1.6;
            }
            .footer-note-item {
              display: flex;
              align-items: center;
              margin-bottom: 4px;
            }
            .footer-note-item svg {
              margin-right: 6px;
              color: #16a34a;
              flex-shrink: 0;
            }
            
            /* Stamp styling */
            .stamp-container {
              text-align: center;
              width: 150px;
            }
            .stamp-label {
              font-size: 9px;
              font-weight: 700;
              color: #64748b;
              text-transform: uppercase;
              letter-spacing: 1px;
              margin-bottom: 6px;
            }
            .stamp-wrapper {
              display: inline-block;
              transform: rotate(-6deg);
            }
            .payment-status-print {
              display: none;
            }
            .stamp-outer {
              border: 3px double #073B24;
              border-radius: 50%;
              padding: 3px;
            }
            .stamp-inner {
              border: 1px solid #073B24;
              border-radius: 50%;
              width: 105px;
              height: 105px;
              display: flex;
              flex-direction: column;
              align-items: center;
              justify-content: center;
              position: relative;
              background-color: rgba(7, 59, 36, 0.02);
            }
            .stamp-logo {
              width: 32px;
              height: 32px;
              margin-bottom: 2px;
              filter: opacity(0.85) drop-shadow(0 0 0 #073B24) sepia(100%) hue-rotate(90deg) saturate(300%);
            }
            .stamp-text-center {
              font-size: 8px;
              font-weight: 800;
              color: #073B24;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .stamp-status-text {
              font-size: 11px;
              font-weight: 900;
              color: #073B24;
              border: 1.5px solid #073B24;
              padding: 1px 6px;
              border-radius: 3px;
              margin-top: 3px;
              letter-spacing: 1px;
              background-color: #ffffff;
            }
          </style>
        </head>
        <body>
          <div class="slip-container">
            <!-- Header Row -->
            <table class="header-table">
              <tr>
                <td style="width: 95px; vertical-align: top;">
                  <img class="header-logo" src="${window.location.origin}/logo.png" onerror="this.style.display='none'" />
                </td>
                <td style="vertical-align: top; padding-left: 10px;">
                  <h1 class="header-title">Al Quddos Islamic Center</h1>
                  <h2 class="header-subtitle">Salary Payment Slip</h2>
                  <div class="contact-row">
                    <div class="contact-item">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                      Adda Abbasi, Jaranwala, Faisalabad (PK)
                    </div>
                    <br/>
                    <div class="contact-item">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                      +92 3076095885
                    </div>
                    <div class="contact-item">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                      <a href="mailto:alquddosislamiccentre@gmail.com">alquddosislamiccentre@gmail.com</a>
                    </div>
                    <br/>
                    <div class="contact-item">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                      <a href="https://alquddosislamiccenter.vercel.app/" target="_blank">alquddosislamiccenter.vercel.app</a>
                    </div>
                    <div class="contact-item">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                      <a href="https://linktr.ee/alquddosislamiccentre" target="_blank">linktr.ee/alquddosislamiccentre</a>
                    </div>
                  </div>
                </td>
                <td style="text-align: right; vertical-align: top; width: 200px;">
                  <div class="slip-no-card">
                    <div class="slip-no-label">Slip No.</div>
                    <div class="slip-no-value">${slipNo}</div>
                  </div>
                  <div class="qr-container">
                    <img class="qr-code" src="${qrCodeUrl}" alt="QR verification" />
                    <br/>
                    <span class="qr-text">Scan to Verify authenticity online</span>
                  </div>
                </td>
              </tr>
            </table>

            <!-- Salary Month Header -->
            <div class="month-header-bar">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="margin-right: 6px;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              Salary Month: ${row.monthName} ${year}
            </div>

            <!-- Employee Info -->
            <div class="section-box">
              <h3 class="section-title">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                Employee Information
              </h3>
              <div class="info-grid">
                <div class="info-row">
                  <span class="info-label">Teacher Name</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">${row.teacherName}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Designation</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">${row.role}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Employee ID</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">${row.teacherId || row.id}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Joining Date</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">${joiningDateStr}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">CNIC</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">${row.cnic || "N/A"}</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Employment Type</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">Full Time</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Department</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">Hifz Department</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Bank Name</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">Easypaisa</span>
                </div>
                <div class="info-row">
                  <span class="info-label">Account Number</span>
                  <span class="info-dots">:</span>
                  <span class="info-value">------</span>
                </div>
              </div>
            </div>

            <!-- Salary Breakdown -->
            <div class="section-box">
              <h3 class="section-title">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                Salary Breakdown
              </h3>
              <table class="breakdown-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th class="amount-col">Amount (PKR)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Basic Worked Hours (${row.totalWorkedHours} hrs @ PKR ${row.hourlyRate}/hr)</td>
                    <td class="amount-col bold">PKR ${(row.totalWorkedHours * row.hourlyRate).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                  </tr>
                  <tr>
                    <td>Paid Leaves Allowance (${row.leaveDays} days / ${row.paidLeaveHours} hrs @ PKR ${row.hourlyRate}/hr)</td>
                    <td class="amount-col bold">PKR ${(row.paidLeaveHours * row.hourlyRate).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                  </tr>
                  <tr>
                    <td>Paid Holidays Allowance (${row.paidHolidayDays} days / ${row.paidHolidayHours} hrs @ PKR ${row.hourlyRate}/hr)</td>
                    <td class="amount-col bold">PKR ${(row.paidHolidayHours * row.hourlyRate).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                  </tr>
                  <tr>
                    <td>Weekly Off Allowance (${row.weeklyOffDays} days / ${row.weeklyOffHours} hrs @ PKR ${row.hourlyRate}/hr)</td>
                    <td class="amount-col bold">PKR ${(row.weeklyOffHours * row.hourlyRate).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                  </tr>
                  ${row.bonusAmount > 0 ? `
                  <tr>
                    <td class="text-success">Bonus Earnings (${row.bonusReason || "Special Allowance"})</td>
                    <td class="amount-col text-success">+ PKR ${(row.bonusAmount).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                  </tr>` : ''}
                  ${row.deductionAmount > 0 ? `
                  <tr>
                    <td class="text-danger">Deductions / Loan Repayment (${row.deductionReason || "Other deduction"})</td>
                    <td class="amount-col text-danger">- PKR ${(row.deductionAmount).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                  </tr>` : ''}
                </tbody>
              </table>
              <div class="net-salary-row">
                <span class="net-salary-label">Net Salary Paid</span>
                <span class="net-salary-val">PKR ${row.netSalary.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
              </div>
            </div>

            <!-- Payment Details -->
            <div class="section-box">
              <h3 class="section-title">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
                Payment Details
              </h3>
              <div class="payment-details-row">
                <div class="payment-detail-card">
                  <div class="payment-detail-label">Payment Date</div>
                  <div class="payment-detail-value">${paymentDateStr}</div>
                </div>
                <div class="payment-detail-card">
                  <div class="payment-detail-label">Payment Method</div>
                  <div class="payment-detail-value">Bank Transfer</div>
                </div>
                <div class="payment-detail-card">
                  <div class="payment-detail-label">Transaction ID</div>
                  <div class="payment-detail-value">${trxId}</div>
                </div>
                <div class="payment-detail-card">
                  <div class="payment-detail-label">Payment Status</div>
                  <div style="margin-top: 4px; position: relative;">
                    <span class="status-badge ${row.issalarygave ? 'status-paid' : 'status-unpaid'}">
                      ${row.issalarygave ? 'Paid' : 'Unpaid'}
                    </span>
                    <div class="payment-status-print">
                      <div class="stamp-wrapper">
                        <div class="stamp-outer">
                          <div class="stamp-inner">
                            <img src="${window.location.origin}/logo.png" class="stamp-logo" onerror="this.style.display='none'" />
                            <div class="stamp-text-center">Official Seal</div>
                            <div class="stamp-status-text">${row.issalarygave ? 'PAID' : 'UNPAID'}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div class="ref-no-line">
                REFERENCE NO: ${slipNo}
              </div>
            </div>

            <!-- Remarks & Stamp (Merged side-by-side) -->
            <div class="section-box remarks-section" style="margin-bottom: 15px;">
              <div class="remarks-stamp-wrapper">
                <div>
                  <h3 class="section-title" style="margin-bottom: 12px;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    Remarks
                  </h3>
                  <div class="remarks-content">
                    ${row.issalarygave 
                      ? `Salary for the month of ${row.monthName} ${year} has been paid in full.`
                      : `Salary calculation generated. Payment is pending for the month of ${row.monthName} ${year}.`
                    }
                  </div>
                </div>
                <div style="vertical-align: top; border: none; padding: 0; width: 140px; text-align: center;">
                  <div class="stamp-label">Official Stamp</div>
                  <div class="stamp-wrapper">
                    <div class="stamp-outer">
                      <div class="stamp-inner">
                        <img src="${window.location.origin}/logo.png" class="stamp-logo" onerror="this.style.display='none'" />
                        <div class="stamp-text-center">Official Seal</div>
                        <div class="stamp-status-text">${row.issalarygave ? 'PAID' : 'UNPAID'}</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Footer Area -->
            <div class="footer-row">
              <div class="footer-note-box" style="max-width: 100%;">
                <div class="footer-note-item">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" style="margin-right: 6px; color: #16a34a;"><polyline points="20 6 9 17 4 12"/></svg>
                  This is a computer generated slip and does not require a manual signature.
                </div>
                <div style="margin-top: 6px; color: #94a3b8; font-size: 10px;">
                  Generated on: ${new Date().toLocaleDateString("en-GB")} | ${new Date().toLocaleTimeString("en-GB", {hour: '2-digit', minute:'2-digit'})}
                </div>
              </div>
            </div>
          </div>
          <script>
            window.addEventListener('load', () => {
              setTimeout(() => {
                window.print();
              }, 250);
            });
          </script>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (printWindow) {
      printWindow.document.write(content);
      printWindow.document.close();
      printWindow.focus();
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
