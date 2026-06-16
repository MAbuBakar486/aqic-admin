import React, { useState, useEffect, useMemo } from "react";
import { Timestamp } from "firebase/firestore";
import Select from "react-select";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend, BarChart, Bar
} from "recharts";
import {
  FaSearch, FaTrash, FaEdit, FaPlus, FaCalendarAlt, FaFileInvoiceDollar,
  FaUserGraduate, FaCoins, FaHandHoldingUsd, FaFileContract, FaRegClock,
  FaFileAlt, FaPrint, FaArrowDown, FaArrowUp, FaWallet, FaCheckCircle,
  FaExclamationTriangle, FaTimes, FaExchangeAlt
} from "react-icons/fa";
import toast from "react-hot-toast";

import { db } from "./firebase";
import {
  addTransaction,
  updateTransaction,
  deleteTransaction,
  subscribeTransactions,
  subscribeMonthlySummary,
  getActiveTeachers,
  getTeacherSalaryRecord,
  checkSalaryPaid,
  getMonthKeyFromDate
} from "../services/financeRepository";

// Available Categories
const INCOME_CATEGORIES = ["donation", "zakat", "sadaqah", "ushr", "fee", "other"];
const EXPENSE_CATEGORIES = [
  "salary", "food", "electricity", "gas", "water", "internet",
  "maintenance", "construction", "supplies", "other"
];

// Utility: get month label in format "June 2026"
const getMonthLabel = (monthKey) => {
  if (!monthKey) return "";
  const [year, month] = monthKey.split("-");
  const date = new Date(year, parseInt(month) - 1, 1);
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
};

// React-Select styles customized for luxurious dark theme
const selectDarkStyles = {
  control: (base, state) => ({
    ...base,
    backgroundColor: "#1f2937",
    borderColor: state.isFocused ? "#fbbf24" : "rgba(255, 255, 255, 0.08)",
    boxShadow: state.isFocused ? "0 0 0 2px rgba(251, 191, 36, 0.15)" : null,
    color: "#fff",
    borderRadius: "12px",
    padding: "3px",
    cursor: "pointer"
  }),
  menu: (base) => ({
    ...base,
    backgroundColor: "#111827",
    border: "1px solid rgba(255, 255, 255, 0.1)",
    borderRadius: "12px",
    zIndex: 9999
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? "#fbbf24"
      : state.isFocused
        ? "rgba(255, 255, 255, 0.05)"
        : "transparent",
    color: state.isSelected ? "#0b0f19" : "#e2e8f0",
    cursor: "pointer",
    active: {
      backgroundColor: "#fbbf24"
    }
  }),
  singleValue: (base) => ({
    ...base,
    color: "#fff"
  }),
  input: (base) => ({
    ...base,
    color: "#fff"
  })
};

// High-fidelity Demo Data for visual dashboard fallback
const DEMO_TRANSACTIONS = [
  {
    id: "demo-1",
    type: "income",
    category: "donation",
    amount: 15000,
    description: "Donation from Ahmed Khan",
    paymentMethod: "cash",
    date: Timestamp.fromDate(new Date("2026-06-01T10:00:00")),
    createdAt: Timestamp.fromDate(new Date("2026-06-01T10:00:00")),
    createdBy: "admin"
  },
  {
    id: "demo-2",
    type: "income",
    category: "zakat",
    amount: 25000,
    description: "Zakat from Fatima Bibi",
    paymentMethod: "bank",
    date: Timestamp.fromDate(new Date("2026-06-03T11:30:00")),
    createdAt: Timestamp.fromDate(new Date("2026-06-03T11:30:00")),
    createdBy: "admin"
  },
  {
    id: "demo-3",
    type: "expense",
    category: "food",
    amount: 3000,
    description: "Roti and groceries for students",
    paymentMethod: "cash",
    date: Timestamp.fromDate(new Date("2026-06-05T15:00:00")),
    createdAt: Timestamp.fromDate(new Date("2026-06-05T15:00:00")),
    createdBy: "admin"
  },
  {
    id: "demo-4",
    type: "expense",
    category: "electricity",
    amount: 5000,
    description: "Madrasa Electricity Bill June",
    paymentMethod: "bank",
    date: Timestamp.fromDate(new Date("2026-06-10T09:00:00")),
    createdAt: Timestamp.fromDate(new Date("2026-06-10T09:00:00")),
    createdBy: "admin"
  },
  {
    id: "demo-5",
    type: "expense",
    category: "salary",
    amount: 10000,
    description: "Salary Paid to Teacher Bilal Ahmed for 2026-06",
    paymentMethod: "cash",
    teacherId: "teacher-1",
    teacherName: "Bilal Ahmed",
    salaryMonth: "2026-06",
    date: Timestamp.fromDate(new Date("2026-06-12T17:00:00")),
    createdAt: Timestamp.fromDate(new Date("2026-06-12T17:00:00")),
    createdBy: "admin"
  },
  {
    id: "demo-6",
    type: "income",
    category: "sadaqah",
    amount: 10000,
    description: "Sadaqah from Anonymous",
    paymentMethod: "cash",
    date: Timestamp.fromDate(new Date("2026-06-13T12:00:00")),
    createdAt: Timestamp.fromDate(new Date("2026-06-13T12:00:00")),
    createdBy: "admin"
  },
  {
    id: "demo-7",
    type: "expense",
    category: "supplies",
    amount: 4000,
    description: "Books and Stationary Supplies",
    paymentMethod: "cash",
    date: Timestamp.fromDate(new Date("2026-06-13T14:30:00")),
    createdAt: Timestamp.fromDate(new Date("2026-06-13T14:30:00")),
    createdBy: "admin"
  }
];

const DEMO_SUMMARY = {
  month: "2026-06",
  totalIncome: 50000,
  totalExpense: 22000,
  balance: 28000,
  salaryExpense: 10000,
  foodExpense: 3000,
  utilityExpense: 5000,
  otherExpense: 4000,
  donationTotal: 15000,
  zakatTotal: 25000,
  sadaqahTotal: 10000,
  ushrTotal: 0,
  feeTotal: 0,
  otherIncomeTotal: 0,
  lastUpdated: Timestamp.now()
};

export default function FinanceManagement() {
  const [activeTab, setActiveTab] = useState("overview");
  // Demo mode removed; always use live data
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7)); // yyyy-MM

  // Data States
  const [transactions, setTransactions] = useState([]);
  const [monthlySummary, setMonthlySummary] = useState(null);
  const [activeTeachers, setActiveTeachers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters State (Transactions Tab)
  const [filterType, setFilterType] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterTeacher, setFilterTeacher] = useState("all");
  const [filterSearch, setFilterSearch] = useState("");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");

  // Filters State (Reports Tab)
  const [reportPeriod, setReportPeriod] = useState("month"); // today, week, month, custom
  const [reportStartDate, setReportStartDate] = useState("");
  const [reportEndDate, setReportEndDate] = useState("");

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [oldMonthKey, setOldMonthKey] = useState(null); // Track old month for updates

  // Transaction Form Fields
  const [formType, setFormType] = useState("income"); // income, expense
  const [formCategory, setFormCategory] = useState("donation");
  const [formAmount, setFormAmount] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formPaymentMethod, setFormPaymentMethod] = useState("cash");
  const [formDate, setFormDate] = useState(new Date().toISOString().slice(0, 10)); // yyyy-MM-dd

  // Salary Flow Form Fields
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [salaryMonth, setSalaryMonth] = useState(new Date().toISOString().slice(0, 7)); // yyyy-MM
  const [loadingSalary, setLoadingSalary] = useState(false);
  const [salaryError, setSalaryError] = useState("");
  const [salaryWarning, setSalaryWarning] = useState("");

  // General Modal Saving State
  const [saving, setSaving] = useState(false);

  // Load active teachers
  useEffect(() => {
    const fetchTeachers = async () => {
      const list = await getActiveTeachers();
      setActiveTeachers(list);
    };
    fetchTeachers();
  }, []);

  // Listen to transactions and selected month summary
  useEffect(() => {
    let unsubTx = () => { };
    let unsubSummary = () => { };

    setLoading(true);
    unsubTx = subscribeTransactions((list) => {
      setTransactions(list);
      setLoading(false);
      // No demo mode fallback; if empty list, just show empty state
    });

    unsubSummary = subscribeMonthlySummary(selectedMonth, (sum) => {
      setMonthlySummary(sum);
    });

    return () => {
      unsubTx();
      unsubSummary();
    };
  }, [selectedMonth]);

  // Load teacher salary when teacher or month changes
  useEffect(() => {
    if (formType === "expense" && formCategory === "salary" && selectedTeacher) {
      fetchSalaryDetails(selectedTeacher.value, salaryMonth);
    }
  }, [selectedTeacher, salaryMonth, formCategory, formType]);

  const fetchSalaryDetails = async (teacherId, monthKey) => {
    setLoadingSalary(true);
    setSalaryError("");
    setSalaryWarning("");

    try {
      // Check if already paid
      const isPaid = await checkSalaryPaid(teacherId, monthKey);
      if (isPaid) {
        setSalaryError("Salary already paid");
        setFormAmount("");
        setLoadingSalary(false);
        return;
      }

      // Load salary record
      const record = await getTeacherSalaryRecord(teacherId, monthKey);
      if (record && record.salaryAmount > 0) {
        setFormAmount(record.salaryAmount.toString());
      } else {
        setFormAmount("");
        setSalaryWarning("No calculated salary record found. Please generate salary in the Salary Dashboard first.");
      }
    } catch (e) {
      console.error(e);
      setSalaryWarning("Failed to load salary details.");
    } finally {
      setLoadingSalary(false);
    }
  };

  // Switch category default when form type changes
  const handleFormTypeChange = (type) => {
    setFormType(type);
    if (type === "income") {
      setFormCategory(INCOME_CATEGORIES[0]);
      // Reset salary items
      setSelectedTeacher(null);
    } else {
      setFormCategory(EXPENSE_CATEGORIES[0]);
    }
  };

  // Reset form inputs
  const resetForm = () => {
    setFormType("income");
    setFormCategory("donation");
    setFormAmount("");
    setFormDescription("");
    setFormPaymentMethod("cash");
    setFormDate(new Date().toISOString().slice(0, 10));
    setSelectedTeacher(null);
    setSalaryMonth(new Date().toISOString().slice(0, 7));
    setSalaryError("");
    setSalaryWarning("");
    setIsEditing(false);
    setEditingId(null);
    setOldMonthKey(null);
  };

  // Open Add modal
  const handleOpenAddModal = (type) => {
    resetForm();
    handleFormTypeChange(type);
    setShowModal(true);
  };

  // Open Edit modal
  const handleOpenEditModal = (tx) => {
    resetForm();
    setIsEditing(true);
    setEditingId(tx.id);
    setFormType(tx.type);
    setFormCategory(tx.category);
    setFormAmount(tx.amount.toString());
    setFormDescription(tx.description);
    setFormPaymentMethod(tx.paymentMethod || "cash");

    const dateObj = tx.date?.toDate ? tx.date.toDate() : new Date(tx.date);
    setFormDate(dateObj.toISOString().slice(0, 10));
    setOldMonthKey(getMonthKeyFromDate(tx.date));

    if (tx.category === "salary") {
      setSelectedTeacher({ value: tx.teacherId, label: tx.teacherName });
      setSalaryMonth(tx.salaryMonth || new Date().toISOString().slice(0, 7));
    }

    setShowModal(true);
  };

  // Submit Modal Form (Add/Edit)
  const handleSubmitTransaction = async (e) => {
    e.preventDefault();

    if (formCategory === "salary") {
      if (!selectedTeacher) {
        toast.error("Please select a teacher.");
        return;
      }
      if (salaryError) {
        toast.error(salaryError);
        return;
      }
      if (!formAmount) {
        toast.error("Calculated salary amount is required.");
        return;
      }
    } else {
      if (!formAmount || Number(formAmount) <= 0) {
        toast.error("Please enter a valid amount.");
        return;
      }
    }

    setSaving(true);
    const dateTimestamp = Timestamp.fromDate(new Date(formDate + "T12:00:00"));

    const payload = {
      type: formType,
      category: formCategory,
      amount: Number(formAmount),
      description: formDescription || (formCategory === "salary" ? `Salary Paid to ${selectedTeacher.label}` : ""),
      paymentMethod: formPaymentMethod,
      date: dateTimestamp,
      createdBy: "admin",
      ...(formCategory === "salary" ? {
        teacherId: selectedTeacher.value,
        teacherName: selectedTeacher.label.split(" (ID:")[0], // Clean name
        salaryMonth: salaryMonth,
      } : {})
    };

    try {
      if (isEditing) {
        await updateTransaction(editingId, payload, oldMonthKey);
        toast.success("Transaction updated successfully!");
      } else {
        await addTransaction(payload);
        toast.success("Transaction added successfully!");
      }
      setShowModal(false);
      resetForm();
    } catch (err) {
      console.error(err);
      toast.error("Something went wrong. Please check Firestore console.");
    } finally {
      setSaving(false);
    }
  };

  // Delete transaction
  const handleDelete = async (tx) => {
    if (window.confirm("Are you sure you want to delete this transaction?")) {
      try {
        await deleteTransaction(tx.id, tx.date, tx);
        toast.success("Transaction deleted successfully!");
      } catch (err) {
        console.error(err);
        toast.error("Failed to delete transaction.");
      }
    }
  };

  // Filter Transactions for Transactions Tab
  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      // Type filter
      if (filterType !== "all" && t.type !== filterType) return false;

      // Category filter
      if (filterCategory !== "all" && t.category !== filterCategory) return false;

      // Teacher filter
      if (filterTeacher !== "all" && t.teacherId !== filterTeacher) return false;

      // Date bounds filter
      const tDate = t.date?.toDate ? t.date.toDate() : new Date(t.date);
      if (filterStartDate) {
        const start = new Date(filterStartDate + "T00:00:00");
        if (tDate < start) return false;
      }
      if (filterEndDate) {
        const end = new Date(filterEndDate + "T23:59:59");
        if (tDate > end) return false;
      }

      // Search Query filter
      if (filterSearch.trim()) {
        const query = filterSearch.toLowerCase();
        const desc = (t.description || "").toLowerCase();
        const cat = (t.category || "").toLowerCase();
        const name = (t.teacherName || "").toLowerCase();
        if (!desc.includes(query) && !cat.includes(query) && !name.includes(query)) return false;
      }

      return true;
    });
  }, [transactions, filterType, filterCategory, filterTeacher, filterStartDate, filterEndDate, filterSearch]);

  // Compute stats for active view (Live summary)
  const currentSummary = useMemo(() => {
    if (monthlySummary) return monthlySummary;

    // Fallback if monthly_summary is not yet calculated in Firestore
    let totalIncome = 0;
    let totalExpense = 0;
    let salaryExpense = 0;
    let foodExpense = 0;
    let utilityExpense = 0;
    let otherExpense = 0;
    let donationTotal = 0;
    let zakatTotal = 0;
    let sadaqahTotal = 0;
    let ushrTotal = 0;
    let feeTotal = 0;
    let otherIncomeTotal = 0;

    transactions.forEach(t => {
      const monthKey = getMonthKeyFromDate(t.date);
      if (monthKey === selectedMonth) {
        const amt = Number(t.amount) || 0;
        const cat = String(t.category).toLowerCase();
        if (t.type === "income") {
          totalIncome += amt;
          if (cat === "donation") donationTotal += amt;
          else if (cat === "zakat") zakatTotal += amt;
          else if (cat === "sadaqah") sadaqahTotal += amt;
          else if (cat === "ushr") ushrTotal += amt;
          else if (cat === "fee") feeTotal += amt;
          else otherIncomeTotal += amt;
        } else {
          totalExpense += amt;
          if (cat === "salary") salaryExpense += amt;
          else if (cat === "food") foodExpense += amt;
          else if (["electricity", "gas", "water", "internet"].includes(cat)) utilityExpense += amt;
          else otherExpense += amt;
        }
      }
    });

    return {
      month: selectedMonth,
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
      salaryExpense,
      foodExpense,
      utilityExpense,
      otherExpense,
      donationTotal,
      zakatTotal,
      sadaqahTotal,
      ushrTotal,
      feeTotal,
      otherIncomeTotal
    };
  }, [transactions, monthlySummary, selectedMonth]);

  // Reports calculations
  const reportData = useMemo(() => {
    const now = new Date();
    let start = new Date(0); // Epoch beginning
    let end = new Date(); // now

    if (reportPeriod === "today") {
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    } else if (reportPeriod === "week") {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday
      start = new Date(now.setDate(diff));
      start.setHours(0, 0, 0, 0);
      end = new Date();
      end.setHours(23, 59, 59, 999);
    } else if (reportPeriod === "month") {
      start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    } else if (reportPeriod === "custom") {
      if (reportStartDate) start = new Date(reportStartDate + "T00:00:00");
      if (reportEndDate) end = new Date(reportEndDate + "T23:59:59");
    }

    const filtered = transactions.filter(t => {
      const tDate = t.date?.toDate ? t.date.toDate() : new Date(t.date);
      return tDate >= start && tDate <= end;
    });

    let totalIncome = 0;
    let totalExpense = 0;

    filtered.forEach(t => {
      const amt = Number(t.amount) || 0;
      if (t.type === "income") {
        totalIncome += amt;
      } else {
        totalExpense += amt;
      }
    });

    return {
      transactions: filtered,
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense
    };
  }, [transactions, reportPeriod, reportStartDate, reportEndDate]);

  // Recharts: Trend data over transactions
  const areaChartData = useMemo(() => {
    // Group transactions of selectedMonth by date
    const dailyMap = {};
    // Seed the map with days of the month to look full
    const [year, month] = selectedMonth.split("-").map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${selectedMonth}-${String(d).padStart(2, "0")}`;
      dailyMap[dateStr] = { date: `${d}`, income: 0, expense: 0 };
    }

    transactions.forEach(t => {
      const tDate = t.date?.toDate ? t.date.toDate() : new Date(t.date);
      const mKey = getMonthKeyFromDate(t);
      if (mKey === selectedMonth) {
        const dateStr = tDate.toISOString().slice(0, 10);
        if (dailyMap[dateStr]) {
          const amt = Number(t.amount) || 0;
          if (t.type === "income") {
            dailyMap[dateStr].income += amt;
          } else {
            dailyMap[dateStr].expense += amt;
          }
        }
      }
    });

    return Object.values(dailyMap);
  }, [transactions, selectedMonth]);

  // Recharts: Donut chart data for expenses
  const pieChartData = useMemo(() => {
    return [
      { name: "Salary", value: currentSummary.salaryExpense || 0, color: "#f87171" },
      { name: "Food", value: currentSummary.foodExpense || 0, color: "#fb923c" },
      { name: "Utilities", value: currentSummary.utilityExpense || 0, color: "#60a5fa" },
      { name: "Other Expenses", value: currentSummary.otherExpense || 0, color: "#a78bfa" }
    ].filter(item => item.value > 0);
  }, [currentSummary]);

  // Printable slip or Full Report slip popup
  const handlePrintReport = () => {
    const reportTitle = `Finance Report: ${reportPeriod === "custom" ? `${reportStartDate} to ${reportEndDate}` : reportPeriod.toUpperCase()}`;
    const tableRowsHtml = reportData.transactions.map(t => {
      const dateObj = t.date?.toDate ? t.date.toDate() : new Date(t.date);
      const formattedDate = dateObj.toLocaleDateString("en-GB");
      return `
        <tr>
          <td>${formattedDate}</td>
          <td class="text-capitalize">${t.type}</td>
          <td class="text-capitalize">${t.category}</td>
          <td>${t.description || "N/A"}</td>
          <td>${t.paymentMethod || "cash"}</td>
          <td class="amount ${t.type === "income" ? "income-text" : "expense-text"}">
            PKR ${t.amount.toLocaleString()}
          </td>
        </tr>
      `;
    }).join("");

    const content = `
      <html>
        <head>
          <title>${reportTitle}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 32px; color: #111; }
            .header { border-bottom: 2px solid #333; padding-bottom: 16px; margin-bottom: 24px; }
            .header h1 { margin: 0; font-size: 24px; color: #0f172a; }
            .header p { margin: 4px 0 0 0; color: #4b5563; }
            .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin-bottom: 28px; }
            .stat-card { background: #f3f4f6; border: 1px solid #e5e7eb; padding: 16px; border-radius: 8px; text-align: center; }
            .stat-card .label { font-size: 12px; color: #4b5563; text-transform: uppercase; margin-bottom: 6px; }
            .stat-card .value { font-size: 18px; font-weight: bold; }
            .income-text { color: #16a34a; }
            .expense-text { color: #dc2626; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; }
            th, td { border: 1px solid #e5e7eb; padding: 10px 12px; text-align: left; font-size: 13px; }
            th { background-color: #f9fafb; font-weight: bold; }
            .amount { font-weight: bold; text-align: right; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Madrasa Management System</h1>
            <p>${reportTitle} - Generated on ${new Date().toLocaleDateString("en-GB")}</p>
          </div>
          <div class="stats">
            <div class="stat-card">
              <div class="label">Total Income</div>
              <div class="value income-text">PKR ${reportData.totalIncome.toLocaleString()}</div>
            </div>
            <div class="stat-card">
              <div class="label">Total Expense</div>
              <div class="value expense-text">PKR ${reportData.totalExpense.toLocaleString()}</div>
            </div>
            <div class="stat-card">
              <div class="label">Net Balance</div>
              <div class="value ${reportData.netBalance >= 0 ? "income-text" : "expense-text"}">
                PKR ${reportData.netBalance.toLocaleString()}
              </div>
            </div>
          </div>
          <h3>Transaction Details</h3>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Category</th>
                <th>Description</th>
                <th>Method</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml || '<tr><td colspan="6" style="text-align: center;">No transactions found in this period.</td></tr>'}
            </tbody>
          </table>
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

  // CSV Exporter for Reports
  const handleExportCSV = () => {
    if (reportData.transactions.length === 0) {
      toast.error("No transactions to export.");
      return;
    }

    const headers = ["Date", "Type", "Category", "Description", "Payment Method", "Amount (PKR)", "Created By"];
    const rows = reportData.transactions.map(t => {
      const dateObj = t.date?.toDate ? t.date.toDate() : new Date(t.date);
      const formattedDate = dateObj.toLocaleDateString("en-GB");
      return [
        formattedDate,
        t.type,
        t.category,
        `"${t.description || ""}"`,
        t.paymentMethod || "cash",
        t.amount,
        t.createdBy || "admin"
      ];
    });

    const csvContent = "data:text/csv;charset=utf-8,"
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Madrasa_Finance_Report_${reportPeriod}_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV report downloaded!");
  };

  return (
    <div className="container-fluid my-4" style={{ padding: "0 20px" }}>
      {/* 1. Header with Right Aligned Tabs */}
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-start align-items-md-center gap-3 mb-4">
        <div>
          <h2 className="fw-bold d-flex align-items-center gap-2">
            <FaFileInvoiceDollar className="text-warning" /> Finance Management
          </h2>
          <p className="text-muted m-0">Track incomes, expenses, salaries, and manage monthly summary aggregates.</p>
        </div>

        {/* Tab pills aligned to the right */}
        <div className="d-flex flex-wrap align-items-center gap-3 ms-md-auto">
          <ul className="nav nav-pills custom-tabs mb-0" style={{ background: "rgba(255, 255, 255, 0.03)", padding: "4px", borderRadius: "12px" }}>
            <li className="nav-item">
              <button
                className={`nav-link px-3 py-2 text-capitalize border-0 ${activeTab === "overview" ? "active text-dark" : "text-muted"}`}
                onClick={() => setActiveTab("overview")}
                style={{ borderRadius: "8px" }}
              >
                Overview
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link px-3 py-2 text-capitalize border-0 ${activeTab === "transactions" ? "active text-dark" : "text-muted"}`}
                onClick={() => setActiveTab("transactions")}
                style={{ borderRadius: "8px" }}
              >
                Transactions
              </button>
            </li>
            <li className="nav-item">
              <button
                className={`nav-link px-3 py-2 text-capitalize border-0 ${activeTab === "reports" ? "active text-dark" : "text-muted"}`}
                onClick={() => setActiveTab("reports")}
                style={{ borderRadius: "8px" }}
              >
                Reports
              </button>
            </li>
          </ul>
        </div>
      </div>

      {/* 2. TAB CONTENT 1: OVERVIEW / DASHBOARD */}
      {activeTab === "overview" && (
        <div>
          {/* Month Selector for overview */}
          <div className="d-flex justify-content-between align-items-center mb-4">
            <div className="d-flex align-items-center gap-2">
              <span className="text-secondary small">Summary Month:</span>
              <input
                type="month"
                className="form-control bg-dark text-white border-secondary border-opacity-50 rounded-3"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                style={{ width: "180px", colorScheme: "dark" }}
              />
            </div>
            <div className="d-flex gap-2">
              <button className="btn btn-success" onClick={() => handleOpenAddModal("income")}>
                <FaPlus className="me-1" /> Add Income
              </button>
              <button className="btn btn-danger" onClick={() => handleOpenAddModal("expense")}>
                <FaPlus className="me-1" /> Add Expense
              </button>
            </div>
          </div>

          {/* Cards metrics */}
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <div className="card stat-card-hover border-0 rounded-4 p-4" style={{ background: "linear-gradient(135deg, rgba(22, 163, 74, 0.15) 0%, rgba(22, 163, 74, 0.03) 100%)" }}>
                <div className="d-flex justify-content-between mb-3">
                  <span className="text-secondary small text-uppercase fw-semibold tracking-wider">Total Income</span>
                  <div className="rounded-circle bg-success bg-opacity-25 d-flex align-items-center justify-content-center" style={{ width: "40px", height: "40px", color: "#22c55e" }}>
                    <FaArrowUp />
                  </div>
                </div>
                <h2 className="fw-bold text-success mb-2">PKR {currentSummary.totalIncome.toLocaleString()}</h2>
                <span className="text-muted small">Aggregated for {getMonthLabel(selectedMonth)}</span>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card stat-card-hover border-0 rounded-4 p-4" style={{ background: "linear-gradient(135deg, rgba(220, 38, 38, 0.15) 0%, rgba(220, 38, 38, 0.03) 100%)" }}>
                <div className="d-flex justify-content-between mb-3">
                  <span className="text-secondary small text-uppercase fw-semibold tracking-wider">Total Expense</span>
                  <div className="rounded-circle bg-danger bg-opacity-25 d-flex align-items-center justify-content-center" style={{ width: "40px", height: "40px", color: "#ef4444" }}>
                    <FaArrowDown />
                  </div>
                </div>
                <h2 className="fw-bold text-danger mb-2">PKR {currentSummary.totalExpense.toLocaleString()}</h2>
                <span className="text-muted small">Includes salaries, utilities and food</span>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card stat-card-hover border-0 rounded-4 p-4" style={{ background: "linear-gradient(135deg, rgba(59, 130, 246, 0.15) 0%, rgba(59, 130, 246, 0.03) 100%)" }}>
                <div className="d-flex justify-content-between mb-3">
                  <span className="text-secondary small text-uppercase fw-semibold tracking-wider">Current Net Balance</span>
                  <div className="rounded-circle bg-primary bg-opacity-25 d-flex align-items-center justify-content-center" style={{ width: "40px", height: "40px", color: "#3b82f6" }}>
                    <FaWallet />
                  </div>
                </div>
                <h2 className={`fw-bold mb-2 ${currentSummary.balance >= 0 ? "text-primary" : "text-danger"}`}>
                  PKR {currentSummary.balance.toLocaleString()}
                </h2>
                <span className="text-muted small">Total Income - Total Expense</span>
              </div>
            </div>
          </div>

          {/* Sub-Category-wise metrics list */}
          <div className="card border-0 p-4 rounded-4 bg-dark mb-4">
            <h5 className="fw-bold text-white mb-4">Category-Wise Revenue & Expenditures</h5>
            <div className="row g-3">
              {[
                { label: "Donations", val: currentSummary.donationTotal, color: "#22c55e", icon: <FaCoins /> },
                { label: "Zakat", val: currentSummary.zakatTotal, color: "#10b981", icon: <FaHandHoldingUsd /> },
                { label: "Sadaqah", val: currentSummary.sadaqahTotal, color: "#14b8a6", icon: <FaCoins /> },
                { label: "Salary Expenses", val: currentSummary.salaryExpense, color: "#f87171", icon: <FaFileInvoiceDollar /> },
                { label: "Food Expenses", val: currentSummary.foodExpense, color: "#fb923c", icon: <FaCoins /> },
                { label: "Utility Expenses", val: currentSummary.utilityExpense, color: "#60a5fa", icon: <FaFileContract /> }
              ].map((item, idx) => (
                <div key={idx} className="col-md-4 col-sm-6">
                  <div className="p-3 rounded-4 bg-dark border border-secondary border-opacity-10 d-flex align-items-center gap-3">
                    <div className="rounded-circle d-flex align-items-center justify-content-center" style={{ width: "38px", height: "38px", backgroundColor: `${item.color}15`, color: item.color }}>
                      {item.icon}
                    </div>
                    <div>
                      <small className="text-secondary d-block">{item.label}</small>
                      <strong className="text-white fs-5">PKR {(item.val || 0).toLocaleString()}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Charts Row */}
          <div className="row g-3 mb-4">
            {/* Trend Graph */}
            <div className="col-lg-8">
              <div className="card border-0 p-4 rounded-4 bg-dark h-100">
                <div className="mb-3">
                  <h6 className="fw-bold m-0 text-white">Income vs Expense Daily Trend</h6>
                  <p className="text-secondary small m-0">Daily transactions overview for {getMonthLabel(selectedMonth)}</p>
                </div>
                <div style={{ width: "100%", height: "280px" }}>
                  <ResponsiveContainer>
                    <AreaChart data={areaChartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                      <defs>
                        <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6b7280' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#6b7280' }} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#111827", borderColor: "rgba(255, 255, 255, 0.08)", color: "#fff" }}
                        itemStyle={{ fontSize: "12px" }}
                        labelStyle={{ fontSize: "12px", fontWeight: "bold" }}
                      />
                      <Area type="monotone" dataKey="income" stroke="#22c55e" strokeWidth={2.5} fill="url(#incomeGrad)" name="Income" />
                      <Area type="monotone" dataKey="expense" stroke="#ef4444" strokeWidth={2.5} fill="url(#expenseGrad)" name="Expense" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Expense Distribution */}
            <div className="col-lg-4">
              <div className="card border-0 p-4 rounded-4 bg-dark h-100 d-flex flex-column">
                <div className="mb-3">
                  <h6 className="fw-bold m-0 text-white">Expense Breakdown</h6>
                  <p className="text-secondary small m-0">Category wise distribution</p>
                </div>
                <div className="d-flex align-items-center justify-content-center flex-grow-1" style={{ position: "relative", minHeight: "200px" }}>
                  {pieChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={pieChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={75}
                          paddingAngle={4}
                          dataKey="value"
                        >
                          {pieChartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ backgroundColor: "#111827", borderColor: "rgba(255, 255, 255, 0.08)", color: "#fff" }}
                          itemStyle={{ fontSize: "12px" }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="text-center text-muted small py-4">No expense data in this month.</div>
                  )}
                  {pieChartData.length > 0 && (
                    <div className="position-absolute text-center" style={{ pointerEvents: "none" }}>
                      <h4 className="fw-bold text-white m-0">PKR</h4>
                      <small className="text-muted small">Expenses</small>
                    </div>
                  )}
                </div>
                {/* Custom Legend */}
                {pieChartData.length > 0 && (
                  <div className="d-flex flex-wrap justify-content-center gap-2 mt-2">
                    {pieChartData.map((entry, idx) => (
                      <div key={idx} className="d-flex align-items-center gap-1 small border border-secondary border-opacity-10 px-2 py-1 rounded-3">
                        <span className="rounded-circle" style={{ width: 8, height: 8, backgroundColor: entry.color }}></span>
                        <span className="text-secondary small fw-medium">{entry.name}: {((entry.value / currentSummary.totalExpense) * 100).toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. TAB CONTENT 2: TRANSACTIONS LIST */}
      {activeTab === "transactions" && (
        <div>
          {/* Filters Panel */}
          <div className="card border-0 p-4 rounded-4 bg-dark mb-4">
            <h5 className="fw-bold text-white mb-3"><FaSearch className="me-1" size={16} /> Filters & Search</h5>
            <div className="row g-3">
              {/* Type Filter */}
              <div className="col-md-3 col-sm-6">
                <label className="form-label text-secondary small">Transaction Type</label>
                <select className="form-select text-white" value={filterType} onChange={(e) => { setFilterType(e.target.value); setFilterCategory("all"); }}>
                  <option value="all">All Types</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
              </div>

              {/* Category Filter */}
              <div className="col-md-3 col-sm-6">
                <label className="form-label text-secondary small">Category</label>
                <select className="form-select text-white" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                  <option value="all">All Categories</option>
                  {filterType === "all" ? (
                    <>
                      <optgroup label="Income">
                        {INCOME_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </optgroup>
                      <optgroup label="Expense">
                        {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </optgroup>
                    </>
                  ) : filterType === "income" ? (
                    INCOME_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)
                  ) : (
                    EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)
                  )}
                </select>
              </div>

              {/* Teacher Filter */}
              <div className="col-md-3 col-sm-6">
                <label className="form-label text-secondary small">Teacher Salary Records</label>
                <select className="form-select text-white" value={filterTeacher} onChange={(e) => setFilterTeacher(e.target.value)}>
                  <option value="all">All Teachers</option>
                  {activeTeachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>

              {/* Text Search */}
              <div className="col-md-3 col-sm-6">
                <label className="form-label text-secondary small">Search Descriptions</label>
                <input
                  type="text"
                  className="form-control text-white"
                  placeholder="Keyword search..."
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                />
              </div>

              {/* Start Date */}
              <div className="col-md-3 col-sm-6">
                <label className="form-label text-secondary small">Start Date</label>
                <input type="date" className="form-control text-white" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} style={{ colorScheme: "dark" }} />
              </div>

              {/* End Date */}
              <div className="col-md-3 col-sm-6">
                <label className="form-label text-secondary small">End Date</label>
                <input type="date" className="form-control text-white" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} style={{ colorScheme: "dark" }} />
              </div>

              {/* Actions */}
              <div className="col-md-6 d-flex justify-content-end align-items-end gap-2">
                <button className="btn btn-outline-secondary px-3" onClick={() => {
                  setFilterType("all");
                  setFilterCategory("all");
                  setFilterTeacher("all");
                  setFilterSearch("");
                  setFilterStartDate("");
                  setFilterEndDate("");
                }}>
                  Clear Filters
                </button>
                <button className="btn btn-success" onClick={() => handleOpenAddModal("income")}>
                  + Add Income
                </button>
                <button className="btn btn-danger" onClick={() => handleOpenAddModal("expense")}>
                  + Add Expense
                </button>
              </div>
            </div>
          </div>

          {/* Transactions Table */}
          <div className="card shadow-sm border-0 overflow-hidden bg-dark">
            <div className="p-3 bg-dark border-bottom border-secondary border-opacity-10 d-flex justify-content-between align-items-center">
              <h6 className="m-0 text-white fw-bold">Transaction Ledger ({filteredTransactions.length} items)</h6>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-dark text-secondary small text-uppercase">
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Payment Method</th>
                    <th>Amount</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, index) => (
                      <tr key={index}>
                        <td colSpan={7} className="p-4"><div className="placeholder-glow"><span className="placeholder col-12 bg-secondary bg-opacity-20"></span></div></td>
                      </tr>
                    ))
                  ) : filteredTransactions.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-5 text-muted">No transactions match the search filters.</td></tr>
                  ) : (
                    filteredTransactions.map((tx) => {
                      const dateObj = tx.date?.toDate ? tx.date.toDate() : new Date(tx.date);
                      const formattedDate = dateObj.toLocaleDateString("en-GB");
                      return (
                        <tr key={tx.id}>
                          <td>{formattedDate}</td>
                          <td>
                            <span className={`badge ${tx.type === "income" ? "bg-success bg-opacity-15 text-success border border-success border-opacity-20" : "bg-danger bg-opacity-15 text-danger border border-danger border-opacity-20"} px-2.5 py-1.5 rounded-pill small fw-semibold text-uppercase`}>
                              {tx.type}
                            </span>
                          </td>
                          <td className="text-capitalize fw-bold">{tx.category}</td>
                          <td>
                            <div>{tx.description}</div>
                            {tx.teacherName && (
                              <div className="small text-muted mt-0.5">Paid Teacher: <strong>{tx.teacherName}</strong> (Month: {tx.salaryMonth})</div>
                            )}
                          </td>
                          <td className="text-capitalize small">{tx.paymentMethod}</td>
                          <td className={`fw-bold ${tx.type === "income" ? "text-success" : "text-danger"}`}>
                            PKR {tx.amount.toLocaleString()}
                          </td>
                          <td className="text-end">
                            <div className="d-flex justify-content-end gap-1.5">
                              <button className="btn btn-outline-secondary btn-sm me-1 p-1.5 rounded-3 border-secondary border-opacity-30" onClick={() => handleOpenEditModal(tx)}>
                                <FaEdit size={13} className="text-secondary" />
                              </button>
                              <button className="btn btn-outline-danger btn-sm p-1.5 rounded-3 border-danger border-opacity-30" onClick={() => handleDelete(tx)}>
                                <FaTrash size={13} className="text-white" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. TAB CONTENT 3: REPORTS SCREEN */}
      {activeTab === "reports" && (
        <div>
          {/* Reports Filter card */}
          <div className="card border-0 p-4 rounded-4 bg-dark mb-4">
            <h5 className="fw-bold text-white mb-3"><FaFileAlt className="me-1" size={16} /> Report Parameters</h5>
            <div className="row g-3">
              <div className="col-md-3">
                <label className="form-label text-secondary small">Select Period</label>
                <select className="form-select text-white" value={reportPeriod} onChange={(e) => setReportPeriod(e.target.value)}>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                  <option value="custom">Custom Date Range</option>
                </select>
              </div>

              {reportPeriod === "custom" && (
                <>
                  <div className="col-md-3 col-sm-6">
                    <label className="form-label text-secondary small">Start Date</label>
                    <input type="date" className="form-control text-white" value={reportStartDate} onChange={(e) => setReportStartDate(e.target.value)} style={{ colorScheme: "dark" }} />
                  </div>
                  <div className="col-md-3 col-sm-6">
                    <label className="form-label text-secondary small">End Date</label>
                    <input type="date" className="form-control text-white" value={reportEndDate} onChange={(e) => setReportEndDate(e.target.value)} style={{ colorScheme: "dark" }} />
                  </div>
                </>
              )}

              <div className={`col-md-${reportPeriod === "custom" ? "3" : "9"} d-flex justify-content-end align-items-end gap-2`}>
                <button className="btn btn-primary" onClick={handlePrintReport}>
                  <FaPrint className="me-1" /> Print Report
                </button>
                <button className="btn btn-success" onClick={handleExportCSV}>
                  Export to CSV
                </button>
              </div>
            </div>
          </div>

          {/* Period Summary cards */}
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <div className="card p-3.5 p-2 bg-dark border-0 rounded-4 d-flex align-items-center justify-content-between flex-row">
                <div>
                  <small className="text-secondary d-block text-uppercase tracking-wider">Selected Period Income</small>
                  <h3 className="fw-bold text-success m-0 mt-1">PKR {reportData.totalIncome.toLocaleString()}</h3>
                </div>
                <div className="rounded-circle bg-success bg-opacity-10 p-3 text-success"><FaArrowUp size={20} /></div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card p-3.5 p-2 bg-dark border-0 rounded-4 d-flex align-items-center justify-content-between flex-row">
                <div>
                  <small className="text-secondary d-block text-uppercase tracking-wider">Selected Period Expense</small>
                  <h3 className="fw-bold text-danger m-0 mt-1">PKR {reportData.totalExpense.toLocaleString()}</h3>
                </div>
                <div className="rounded-circle bg-danger bg-opacity-10 p-3 text-danger"><FaArrowDown size={20} /></div>
              </div>
            </div>

            <div className="col-md-4">
              <div className="card p-3.5 p-2 bg-dark border-0 rounded-4 d-flex align-items-center justify-content-between flex-row">
                <div>
                  <small className="text-secondary d-block text-uppercase tracking-wider">Selected Period Net Balance</small>
                  <h3 className={`fw-bold m-0 mt-1 ${reportData.netBalance >= 0 ? "text-primary" : "text-danger"}`}>
                    PKR {reportData.netBalance.toLocaleString()}
                  </h3>
                </div>
                <div className="rounded-circle bg-primary bg-opacity-10 p-3 text-primary"><FaWallet size={20} /></div>
              </div>
            </div>
          </div>

          {/* Report Transaction list */}
          <div className="card border-0 bg-dark rounded-4 overflow-hidden">
            <div className="p-3 bg-dark border-bottom border-secondary border-opacity-10">
              <h6 className="m-0 text-white fw-bold">Report Ledger History ({reportData.transactions.length} items)</h6>
            </div>
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead className="bg-dark text-secondary small">
                  <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Method</th>
                    <th style={{ textAlign: "right" }}>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {reportData.transactions.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-5 text-muted">No transactions found within this period.</td></tr>
                  ) : (
                    reportData.transactions.map((t) => {
                      const dateObj = t.date?.toDate ? t.date.toDate() : new Date(t.date);
                      const formattedDate = dateObj.toLocaleDateString("en-GB");
                      return (
                        <tr key={t.id}>
                          <td>{formattedDate}</td>
                          <td className="text-capitalize small">
                            <span className={`badge ${t.type === "income" ? "bg-success bg-opacity-10 text-success" : "bg-danger bg-opacity-10 text-danger"}`}>
                              {t.type}
                            </span>
                          </td>
                          <td className="text-capitalize fw-semibold">{t.category}</td>
                          <td>{t.description}</td>
                          <td className="text-capitalize small">{t.paymentMethod}</td>
                          <td className={`fw-bold ${t.type === "income" ? "text-success" : "text-danger"}`} style={{ textAlign: "right" }}>
                            PKR {t.amount.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. ADD / EDIT TRANSACTION MODAL */}
      {showModal && (
        <>
          <div className="modal fade show d-block" style={{ zIndex: "1055" }}>
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content bg-dark text-white border border-secondary border-opacity-25 rounded-4 shadow-lg">
                <div className="modal-header border-bottom border-secondary border-opacity-10 py-3.5">
                  <h5 className="modal-title fw-bold text-white d-flex align-items-center gap-2">
                    <FaExchangeAlt className="text-warning" /> {isEditing ? "Edit Transaction" : `Add New ${formType}`}
                  </h5>
                  <button className="btn-close btn-close-white" onClick={() => setShowModal(false)} />
                </div>

                <form onSubmit={handleSubmitTransaction}>
                  <div className="modal-body py-4">
                    {/* Mode Toggle (Income vs Expense) - Only active when adding */}
                    {!isEditing && (
                      <div className="mb-4">
                        <label className="form-label text-secondary small d-block">Transaction Type</label>
                        <div className="btn-group w-100" role="group">
                          <button
                            type="button"
                            className={`btn ${formType === "income" ? "btn-success text-dark" : "btn-outline-success"} py-2 fw-semibold w-50 border-0`}
                            onClick={() => handleFormTypeChange("income")}
                          >
                            Income
                          </button>
                          <button
                            type="button"
                            className={`btn ${formType === "expense" ? "btn-danger text-white" : "btn-outline-danger"} py-2 fw-semibold w-50 border-0`}
                            onClick={() => handleFormTypeChange("expense")}
                          >
                            Expense
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Category */}
                    <div className="mb-3">
                      <label className="form-label text-secondary small">Category</label>
                      <select
                        className="form-select text-white text-capitalize"
                        value={formCategory}
                        onChange={(e) => setFormCategory(e.target.value)}
                        disabled={isEditing && formCategory === "salary"}
                      >
                        {formType === "income" ? (
                          INCOME_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)
                        ) : (
                          EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)
                        )}
                      </select>
                    </div>

                    {/* Date */}
                    <div className="mb-3">
                      <label className="form-label text-secondary small">Transaction Date</label>
                      <input
                        type="date"
                        className="form-control text-white"
                        value={formDate}
                        onChange={(e) => setFormDate(e.target.value)}
                        required
                        style={{ colorScheme: "dark" }}
                      />
                    </div>

                    {/* Payment Method */}
                    <div className="mb-3">
                      <label className="form-label text-secondary small">Payment Method</label>
                      <select
                        className="form-select text-white text-capitalize"
                        value={formPaymentMethod}
                        onChange={(e) => setFormPaymentMethod(e.target.value)}
                      >
                        <option value="cash">cash</option>
                        <option value="bank">bank transfer</option>
                        <option value="cheque">cheque</option>
                        <option value="other">other</option>
                      </select>
                    </div>

                    {/* SPECIAL FLOW: SALARY FLOW INTEGRATION */}
                    {formType === "expense" && formCategory === "salary" && (
                      <div className="card p-3 bg-dark border border-secondary border-opacity-15 rounded-3.5 mb-3.5">
                        <div className="d-flex align-items-center gap-1.5 text-warning mb-3.5 small fw-bold">
                          <FaFileInvoiceDollar />
                          <span>Special Teacher Salary Flow</span>
                        </div>

                        {/* Salary Month Selector */}
                        <div className="mb-3">
                          <label className="form-label text-secondary small">Select Salary Month</label>
                          <input
                            type="month"
                            className="form-control text-white"
                            value={salaryMonth}
                            onChange={(e) => setSalaryMonth(e.target.value)}
                            style={{ colorScheme: "dark" }}
                            disabled={isEditing}
                          />
                        </div>

                        {/* Active Teacher Select */}
                        <div className="mb-3">
                          <label className="form-label text-secondary small">Search Active Teacher</label>
                          <Select
                            options={activeTeachers.map(t => ({ value: t.id, label: `${t.name} (ID: ${t.id})` }))}
                            value={selectedTeacher}
                            onChange={(option) => setSelectedTeacher(option)}
                            styles={selectDarkStyles}
                            placeholder="Type teacher name..."
                            isDisabled={isEditing}
                          />
                        </div>

                        {/* Loading / Alert state */}
                        {loadingSalary && (
                          <div className="text-muted small d-flex align-items-center gap-2 py-2">
                            <span className="spinner-border spinner-border-sm text-warning" role="status"></span>
                            <span>Checking salary records...</span>
                          </div>
                        )}

                        {salaryError && (
                          <div className="alert alert-danger border-0 d-flex align-items-center gap-2 py-2 px-3 small rounded-3 mb-0">
                            <FaTimes className="flex-shrink-0" />
                            <span><strong>Error:</strong> {salaryError}</span>
                          </div>
                        )}

                        {salaryWarning && (
                          <div className="alert alert-warning border-0 d-flex align-items-center gap-2 py-2 px-3 small rounded-3 text-warning mb-0" style={{ background: "rgba(251,191,36,0.06)" }}>
                            <FaExclamationTriangle className="flex-shrink-0" />
                            <span><strong>Warning:</strong> {salaryWarning}</span>
                          </div>
                        )}

                        {!loadingSalary && !salaryError && !salaryWarning && selectedTeacher && formAmount && (
                          <div className="alert alert-success border-0 d-flex align-items-center gap-2 py-2 px-3 small rounded-3 text-success mb-0" style={{ background: "rgba(34,197,94,0.06)" }}>
                            <FaCheckCircle className="flex-shrink-0" />
                            <span>Verified: Monthly salary loaded successfully.</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Amount */}
                    <div className="mb-3">
                      <label className="form-label text-secondary small">Amount (PKR)</label>
                      <input
                        type="number"
                        className="form-control text-white font-monospace"
                        placeholder="Enter amount..."
                        value={formAmount}
                        onChange={(e) => setFormAmount(e.target.value)}
                        readOnly={formType === "expense" && formCategory === "salary"}
                        required
                      />
                      {formType === "expense" && formCategory === "salary" && (
                        <div className="form-text text-secondary small">Amount is loaded automatically from Teacher Salary records.</div>
                      )}
                    </div>

                    {/* Description */}
                    <div className="mb-3">
                      <label className="form-label text-secondary small">Description / Comments</label>
                      <textarea
                        className="form-control text-white"
                        rows="3"
                        placeholder={formCategory === "salary" ? "Salary Paid" : "Provide details..."}
                        value={formDescription}
                        onChange={(e) => setFormDescription(e.target.value)}
                        required={formCategory !== "salary"}
                      />
                    </div>
                  </div>

                  <div className="modal-footer border-top border-secondary border-opacity-10 py-3">
                    <button type="button" className="btn btn-secondary px-3.5" onClick={() => setShowModal(false)}>
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className={`btn ${formType === "income" ? "btn-success" : "btn-danger"} px-4 fw-bold`}
                      disabled={saving || loadingSalary || (formCategory === "salary" && !!salaryError)}
                    >
                      {saving ? "Saving..." : isEditing ? "Save Changes" : "Create Transaction"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
          <div className="modal-backdrop fade show" style={{ zIndex: "1050" }} />
        </>
      )}
    </div>
  );
}
