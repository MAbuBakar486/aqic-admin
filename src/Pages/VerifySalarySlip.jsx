import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { db } from "./firebase";
import { getMonthLabel, calculateSalaryDetails } from "./salaryUtils";

export default function VerifySalarySlip() {
  const { teacherId, monthKey } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    const fetchSlipData = async () => {
      try {
        setLoading(true);
        setError("");

        const teacherRef = doc(db, "teachers", teacherId);
        const teacherSnap = await getDoc(teacherRef);
        if (!teacherSnap.exists()) {
          setError("Teacher profile not found.");
          setLoading(false);
          return;
        }
        const teacher = teacherSnap.data();

        const summaryRef = doc(db, "teachers", teacherId, "clock_logs", monthKey, "summary", "monthly_summary");
        const salaryRef = doc(db, "teachers", teacherId, "salary_records", monthKey);
        const [summarySnap, salarySnap] = await Promise.all([getDoc(summaryRef), getDoc(salaryRef)]);

        const summary = summarySnap.exists() ? summarySnap.data() : null;
        const salary = salarySnap.exists() ? salarySnap.data() : null;
        const fallback = await calculateSalaryDetails(teacherId, monthKey, teacher);

        if (!fallback) {
          setError("Unable to calculate salary details for this period.");
          setLoading(false);
          return;
        }

        const teacherDocsSnap = await getDocs(collection(db, "teachers"));
        const teacherRows = teacherDocsSnap.docs.map((docSnap) => ({ id: docSnap.id, name: docSnap.data().name }));
        const allSorted = teacherRows.sort((a, b) => a.name.localeCompare(b.name));
        const index = allSorted.findIndex((r) => r.id === teacherId);

        const sequenceNum = String(index !== -1 ? index + 1 : 1).padStart(3, "0");
        const slipSeqNum = String(index !== -1 ? index + 1 : 1).padStart(4, "0");

        const [year, month] = monthKey.split("-");
        const dateFormattedPart = `${year}${month}01`;
        const trxId = `TXN-${dateFormattedPart}-${sequenceNum}`;
        const slipNo = `AQIC-SAL-${year}${month}-${slipSeqNum}`;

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

        const joiningDateStr = formatJoiningDate(teacher.createdAt);

        const getPaymentDate = (mKey) => {
          const [y, m] = mKey.split("-").map(Number);
          const d = new Date(y, m - 1, 1);
          const monthName = d.toLocaleString("en-US", { month: "long" });
          return `01 ${monthName} ${y}`;
        };

        const paymentDateStr = getPaymentDate(monthKey);

        setData({
          teacherName: teacher.name,
          role: teacher.role || "Quran Teacher",
          teacherId: teacher.teacherId || teacherId,
          cnic: teacher.cnic || "",
          joiningDateStr,
          paymentDateStr,
          trxId,
          slipNo,
          monthName: getMonthLabel(monthKey),
          year,
          monthKey,
          totalWorkedHours: summary?.totalWorkedHours ?? fallback?.totalWorkedHours ?? 0,
          hourlyRate: Number(teacher.hourlyRate) || 0,
          leaveDays: summary?.leaveDays ?? fallback?.leaveDays ?? 0,
          paidLeaveHours: summary?.paidLeaveHours ?? fallback?.paidLeaveHours ?? 0,
          paidHolidayDays: summary?.paidHolidayDays ?? fallback?.paidHolidayDays ?? 0,
          paidHolidayHours: summary?.paidHolidayHours ?? fallback?.paidHolidayHours ?? 0,
          weeklyOffDays: summary?.weeklyOffDays ?? fallback?.weeklyOffDays ?? 0,
          weeklyOffHours: summary?.weeklyOffHours ?? fallback?.weeklyOffHours ?? 0,
          bonusAmount: salary?.bonusAmount ?? fallback?.bonusAmount ?? 0,
          bonusReason: salary?.bonusReason ?? fallback?.bonusReason ?? "",
          deductionAmount: salary?.deductionAmount ?? fallback?.deductionAmount ?? 0,
          deductionReason: salary?.deductionReason ?? fallback?.deductionReason ?? "",
          netSalary: summary?.netSalary ?? salary?.salaryAmount ?? fallback?.netSalary ?? 0,
          issalarygave: salary?.issalarygave ?? salary?.isSalaryGave ?? false,
          teacherIdDoc: teacherId,
        });
      } catch (err) {
        console.error(err);
        setError("An error occurred while loading the verification details.");
      } finally {
        setLoading(false);
      }
    };

    fetchSlipData();
  }, [teacherId, monthKey]);

  if (loading) {
    return (
      <div className="d-flex flex-column justify-content-center align-items-center min-vh-100 bg-light" style={{ fontFamily: "'Poppins', sans-serif" }}>
        <div className="spinner-border text-success mb-3" role="status" style={{ color: "#073B24" }}>
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="text-muted fw-semibold">Verifying credentials and loading document...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="d-flex flex-column justify-content-center align-items-center min-vh-100 bg-light p-3" style={{ fontFamily: "'Poppins', sans-serif" }}>
        <div className="card shadow-sm border-0 p-5 text-center rounded-4" style={{ maxWidth: "500px" }}>
          <div className="text-danger mb-4" style={{ fontSize: "60px" }}>⚠️</div>
          <h4 className="fw-bold text-dark mb-3">Verification Failed</h4>
          <p className="text-muted mb-4">{error || "This document could not be verified or is no longer available."}</p>
          <a href="https://alquddosislamiccenter.vercel.app/" className="btn btn-success rounded-3 px-4" style={{ backgroundColor: "#073B24", borderColor: "#073B24" }}>
            Go to Al Quddos Islamic Center
          </a>
        </div>
      </div>
    );
  }

  const handlePrint = () => {
    window.print();
  };

  const verificationUrl = `${window.location.origin}/verify-salary/${data.teacherIdDoc}/${data.monthKey}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(verificationUrl)}`;

  return (
    <div className="verification-page-wrapper">
      <style>{`
        .verification-page-wrapper {
          min-height: 100vh;
          padding: 40px 20px;
          background-color: #f8fafc;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          font-family: 'Poppins', 'Inter', -apple-system, sans-serif;
        }
        .verified-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          background-color: #16a34a;
          color: #ffffff;
          padding: 15px 25px;
          border-radius: 12px;
          box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);
          margin-bottom: 24px;
          width: 100%;
          max-width: 800px;
        }
        .verified-title {
          font-weight: 700;
          font-size: 15px;
        }
        .verified-subtitle {
          font-size: 12px;
          opacity: 0.85;
        }
        .print-btn {
          background-color: transparent;
          border: 1.5px solid #ffffff;
          color: #ffffff;
          border-radius: 6px;
          padding: 6px 14px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s ease;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        .print-btn:hover {
          background-color: #ffffff;
          color: #16a34a;
        }
        .slip-container {
          max-width: 800px;
          width: 100%;
          margin: 0 auto;
          border: 1px solid #e2e8f0;
          border-radius: 16px;
          padding: 35px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.05);
          background-color: #ffffff;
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
        
        .payment-details-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }
        .payment-detail-card {
          text-align: center;
          flex: 1;
          border-right: 1px solid #e2e8f0;
          padding: 8px 10px;
          position: relative;
          min-height: auto;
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
        .payment-status-print {
          display: none;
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
        
        .remarks-content {
          font-size: 13px;
          color: #475569;
          line-height: 1.5;
          background-color: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 12px;
        }
        
        .footer-row {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-top: 25px;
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
        .stamp-outer {
          border: 3px double #073B24;
          border-radius: 50%;
          padding: 2px;
        }
        .stamp-inner {
          border: 1px solid #073B24;
          border-radius: 50%;
          width: 95px;
          height: 95px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          position: relative;
          background-color: rgba(7, 59, 36, 0.02);
        }
        .stamp-logo {
          width: 28px;
          height: 28px;
          margin-bottom: 2px;
          filter: opacity(0.85) drop-shadow(0 0 0 #073B24) sepia(100%) hue-rotate(90deg) saturate(300%);
        }
        .stamp-text-center {
          font-size: 7.5px;
          font-weight: 800;
          color: #073B24;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .stamp-status-text {
          font-size: 10px;
          font-weight: 900;
          color: #073B24;
          border: 1.5px solid #073B24;
          padding: 0px 4px;
          border-radius: 3px;
          margin-top: 2px;
          letter-spacing: 0.5px;
          background-color: #ffffff;
        }

        @media print {
          body {
            background-color: #ffffff !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print-none {
            display: none !important;
          }
          .verification-page-wrapper {
            background-color: #ffffff !important;
            min-height: auto !important;
            padding: 0 !important;
            display: block !important;
          }
          .slip-container {
            border: none !important;
            box-shadow: none !important;
            padding: 10px !important;
            margin: 0 !important;
            max-width: 100% !important;
            page-break-inside: avoid !important;
            page-break-after: avoid !important;
          }
          .header-table,
          .section-box,
          .net-salary-row,
          .payment-details-row,
          .footer-row,
          .breakdown-table,
          .info-grid {
            page-break-inside: avoid !important;
            page-break-after: avoid !important;
            break-inside: avoid !important;
          }
          .section-box {
            margin-bottom: 12px !important;
            padding: 12px !important;
          }
          .header-title { font-size: 18px !important; }
          .header-subtitle { font-size: 10px !important; }
          .info-row { font-size: 10px !important; }
          .info-label,
          .info-value,
          .info-dots,
          .payment-detail-label,
          .payment-detail-value,
          .footer-note-box,
          .qr-text {
            font-size: 9px !important;
          }
          .breakdown-table th,
          .breakdown-table td {
            font-size: 10px !important;
            padding: 6px 8px !important;
          }
          .net-salary-row {
            padding: 10px 12px !important;
          }
          .payment-detail-card {
            min-height: auto !important;
            padding: 4px 6px !important;
            border: none !important;
          }
          .payment-details-row {
            align-items: flex-start !important;
          }
          .payment-status-print {
            display: none !important;
          }
          .stamp-outer {
            border-width: 2px !important;
          }
          .stamp-inner {
            width: 84px !important;
            height: 84px !important;
          }
          .ref-no-line {
            display: none !important;
          }
          .footer-row {
            margin-top: 14px !important;
          }
          .footer-note-box {
            max-width: 100% !important;
          }
          .remarks-section {
            display: none !important;
          }
        }
      `}</style>

      {/* Verification Badge Bar */}
      <div className="verified-bar print-none">
        <div className="d-flex align-items-center gap-2">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" style={{ color: "#ffffff" }}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <div>
            <div className="verified-title">Document Authenticity Verified</div>
            <div className="verified-subtitle">Officially issued by Al Quddos Islamic Center</div>
          </div>
        </div>
        <button className="print-btn" onClick={handlePrint}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
          Print Slip
        </button>
      </div>

      {/* Salary Slip Layout (Mirroring printed copy exactly) */}
      <div className="slip-container">
        {/* Header Row */}
        <table className="header-table">
          <tbody>
            <tr>
              <td style={{ width: "95px", verticalAlign: "top", border: "none", padding: 0 }}>
                <img className="header-logo" src="/logo.png" alt="Al Quddos Logo" onError={(e) => { e.target.style.display = 'none'; }} />
              </td>
              <td style={{ verticalAlign: "top", paddingLeft: "10px", border: "none", padding: 0 }}>
                <h1 className="header-title">Al Quddos Islamic Center</h1>
                <h2 className="header-subtitle">Salary Payment Slip</h2>
                <div className="contact-row">
                  <div className="contact-item">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                    Adda Abbasi, Jaranwala, Faisalabad (PK)
                  </div>
                  <br/>
                  <div className="contact-item">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                    +92 3076095885
                  </div>
                  <div className="contact-item">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                    <a href="mailto:alquddosislamiccentre@gmail.com">alquddosislamiccentre@gmail.com</a>
                  </div>
                  <br/>
                  <div className="contact-item">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                    <a href="https://alquddosislamiccenter.vercel.app/" target="_blank" rel="noreferrer">alquddosislamiccenter.vercel.app</a>
                  </div>
                  <div className="contact-item">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                    <a href="https://linktr.ee/alquddosislamiccentre" target="_blank" rel="noreferrer">linktr.ee/alquddosislamiccentre</a>
                  </div>
                </div>
              </td>
              <td style={{ textAlign: "right", verticalAlign: "top", width: "200px", border: "none", padding: 0 }}>
                <div className="slip-no-card">
                  <div className="slip-no-label">Slip No.</div>
                  <div className="slip-no-value">{data.slipNo}</div>
                </div>
                <div className="qr-container print-none">
                  <img className="qr-code" src={qrCodeUrl} alt="QR verification" />
                  <br/>
                  <span className="qr-text">Scan to Verify authenticity online</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* Salary Month Header */}
        <div className="month-header-bar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style={{ marginRight: "6px" }}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          Salary Month: {data.monthName} {data.year}
        </div>

        {/* Employee Info */}
        <div className="section-box">
          <h3 className="section-title">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            Employee Information
          </h3>
          <div className="info-grid">
            <div className="info-row">
              <span className="info-label">Teacher Name</span>
              <span className="info-dots">:</span>
              <span className="info-value">{data.teacherName}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Designation</span>
              <span className="info-dots">:</span>
              <span className="info-value">{data.role}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Employee ID</span>
              <span className="info-dots">:</span>
              <span className="info-value">{data.teacherId}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Joining Date</span>
              <span className="info-dots">:</span>
              <span className="info-value">{data.joiningDateStr}</span>
            </div>
            <div className="info-row">
              <span className="info-label">CNIC</span>
              <span className="info-dots">:</span>
              <span className="info-value">{data.cnic || "N/A"}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Employment Type</span>
              <span className="info-dots">:</span>
              <span className="info-value">Full Time</span>
            </div>
            <div className="info-row">
              <span className="info-label">Department</span>
              <span className="info-dots">:</span>
              <span className="info-value">Hifz Department</span>
            </div>
            <div className="info-row">
              <span className="info-label">Bank Name</span>
              <span className="info-dots">:</span>
              <span className="info-value">Easypaisa</span>
            </div>
            <div className="info-row">
              <span className="info-label">Account Number</span>
              <span className="info-dots">:</span>
              <span className="info-value">------</span>
            </div>
          </div>
        </div>

        {/* Salary Breakdown */}
        <div className="section-box">
          <h3 className="section-title">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
            Salary Breakdown
          </h3>
          <table className="breakdown-table">
            <thead>
              <tr>
                <th>Description</th>
                <th className="amount-col">Amount (PKR)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Basic Worked Hours ({data.totalWorkedHours} hrs @ PKR {data.hourlyRate}/hr)</td>
                <td className="amount-col bold">PKR {(data.totalWorkedHours * data.hourlyRate).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
              </tr>
              <tr>
                <td>Paid Leaves Allowance ({data.leaveDays} days / {data.paidLeaveHours} hrs @ PKR {data.hourlyRate}/hr)</td>
                <td className="amount-col bold">PKR {(data.paidLeaveHours * data.hourlyRate).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
              </tr>
              <tr>
                <td>Paid Holidays Allowance ({data.paidHolidayDays} days / {data.paidHolidayHours} hrs @ PKR {data.hourlyRate}/hr)</td>
                <td className="amount-col bold">PKR {(data.paidHolidayHours * data.hourlyRate).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
              </tr>
              <tr>
                <td>Weekly Off Allowance ({data.weeklyOffDays} days / {data.weeklyOffHours} hrs @ PKR {data.hourlyRate}/hr)</td>
                <td className="amount-col bold">PKR {(data.weeklyOffHours * data.hourlyRate).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
              </tr>
              {data.bonusAmount > 0 && (
                <tr>
                  <td className="text-success">Bonus Earnings ({data.bonusReason || "Special Allowance"})</td>
                  <td className="amount-col text-success">+ PKR {(data.bonusAmount).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                </tr>
              )}
              {data.deductionAmount > 0 && (
                <tr>
                  <td className="text-danger">Deductions / Loan Repayment ({data.deductionReason || "Other deduction"})</td>
                  <td className="amount-col text-danger">- PKR {(data.deductionAmount).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="net-salary-row">
            <span className="net-salary-label">Net Salary Paid</span>
            <span className="net-salary-val">PKR {data.netSalary.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
          </div>
        </div>

        {/* Payment Details */}
        <div className="section-box">
          <h3 className="section-title">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>
            Payment Details
          </h3>
          <div className="payment-details-row">
            <div className="payment-detail-card">
              <div className="payment-detail-label">Payment Date</div>
              <div className="payment-detail-value">{data.paymentDateStr}</div>
            </div>
            <div className="payment-detail-card">
              <div className="payment-detail-label">Payment Method</div>
              <div className="payment-detail-value">Bank Transfer</div>
            </div>
            <div className="payment-detail-card">
              <div className="payment-detail-label">Transaction ID</div>
              <div className="payment-detail-value">{data.trxId}</div>
            </div>
            <div className="payment-detail-card">
              <div className="payment-detail-label">Payment Status</div>
              <div className="payment-status-print">
                <div className="stamp-wrapper">
                  <div className="stamp-outer">
                    <div className="stamp-inner">
                      <img src="/logo.png" alt="Stamp Logo" className="stamp-logo" onError={(e) => { e.target.style.display = 'none'; }} />
                      <div className="stamp-text-center">Official Seal</div>
                      <div className="stamp-status-text">{data.issalarygave ? 'PAID' : 'UNPAID'}</div>
                    </div>
                  </div>
                </div>
              </div>
              <div style={{ marginTop: "90px" }}>
                <span className={`badge ${data.issalarygave ? 'status-paid' : 'status-unpaid'}`}>
                  {data.issalarygave ? 'Paid' : 'Unpaid'}
                </span>
              </div>
            </div>
          </div>
          <div className="ref-no-line">
            REFERENCE NO: {data.slipNo}
          </div>
        </div>

        {/* Remarks & Stamp (Merged side-by-side) */}
        <div className="section-box remarks-section" style={{ marginBottom: "15px" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", border: "none" }}>
            <tbody>
              <tr>
                <td style={{ verticalAlign: "top", border: "none", padding: 0, paddingRight: "30px" }}>
                  <h3 className="section-title" style={{ marginBottom: "12px" }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    Remarks
                  </h3>
                  <div className="remarks-content">
                    {data.issalarygave
                      ? `Salary for the month of ${data.monthName} ${data.year} has been paid in full.`
                      : `Salary calculation generated. Payment is pending for the month of ${data.monthName} ${data.year}.`}
                  </div>
                </td>
                <td style={{ verticalAlign: "top", border: "none", padding: 0, width: "140px", textAlign: "center" }}>
                  <div className="stamp-label">Official Stamp</div>
                  <div className="stamp-wrapper">
                    <div className="stamp-outer">
                      <div className="stamp-inner">
                        <img src="/logo.png" alt="Stamp Logo" className="stamp-logo" onError={(e) => { e.target.style.display = 'none'; }} />
                        <div className="stamp-text-center">Official Seal</div>
                        <div className="stamp-status-text">{data.issalarygave ? 'PAID' : 'UNPAID'}</div>
                      </div>
                    </div>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Footer Area */}
        <div className="footer-row">
          <div className="footer-note-box" style={{ maxWidth: "100%" }}>
            <div className="footer-note-item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" style={{ marginRight: "6px", color: "#16a34a" }}><polyline points="20 6 9 17 4 12"/></svg>
              This is a computer generated slip and does not require a manual signature.
            </div>
            <div style={{ marginTop: "6px", color: "#94a3b8", fontSize: "10px" }}>
              Verified Online: {new Date().toLocaleDateString("en-GB")} | {new Date().toLocaleTimeString("en-GB", { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
