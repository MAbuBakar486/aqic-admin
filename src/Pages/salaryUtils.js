import { collection, doc, getDoc, getDocs, query, setDoc, where, Timestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const parseDateValue = (value) => {
  if (!value) return null;
  if (value?.toDate) return value.toDate();
  if (typeof value === "number") return new Date(value);
  if (typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return null;
};

const getMonthBounds = (monthKey) => {
  const [year, month] = monthKey.split("-").map(Number);
  const from = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const to = new Date(year, month, 1, 0, 0, 0, 0);
  return { from, to, year, month, totalDays: new Date(year, month, 0).getDate() };
};

export const getMonthLabel = (monthKey) => {
  const [year, month] = monthKey.split("-").map(Number);
  if (!year || !month) return monthKey;
  return `${MONTH_NAMES[month - 1]}`;
};

export const getMonthNameWithYear = (monthKey) => {
  const [year, month] = monthKey.split("-").map(Number);
  if (!year || !month) return monthKey;
  return `${MONTH_NAMES[month - 1]} ${year}`;
};

export const countFridays = (monthKey) => {
  const { year, month, totalDays } = getMonthBounds(monthKey);
  let count = 0;
  for (let day = 1; day <= totalDays; day++) {
    const date = new Date(year, month - 1, day);
    if (date.getDay() === 5) count += 1;
  }
  return count;
};

const getLeaveDateRange = (leave) => {
  const from = parseDateValue(leave.from || leave.From || leave.startDate || leave.date);
  const to = parseDateValue(leave.to || leave.To || leave.endDate || leave.date);
  if (from && to) return [from, to];
  if (from) return [from, from];
  if (to) return [to, to];
  return [null, null];
};

const isWithinMonth = (date, monthKey) => {
  const { year, month } = getMonthBounds(monthKey);
  return date?.getFullYear() === year && date?.getMonth() + 1 === month;
};

const getLeaveDaysInMonth = (leave, monthKey) => {
  const [start, end] = getLeaveDateRange(leave);
  const { from, to } = getMonthBounds(monthKey);

  if (start && end) {
    const startDate = start < from ? from : start;
    const endDate = end >= to ? new Date(to.getTime() - 1) : end;
    if (startDate > endDate) return 0;
    let count = 0;
    const cursor = new Date(startDate);
    while (cursor <= endDate) {
      if (isWithinMonth(cursor, monthKey)) count += 1;
      cursor.setDate(cursor.getDate() + 1);
    }
    return count;
  }

  const rawCount = leave.TotalLeaves ?? leave.totalLeaves ?? leave.leavesCount ?? leave.totalLeave;
  const numeric = Number(rawCount);
  return Number.isFinite(numeric) ? Math.max(0, numeric) : 0;
};

const getMonthlyHolidays = async (monthKey) => {
  const { from, to } = getMonthBounds(monthKey);
  const holidayQuery = query(
    collection(db, "holidays"),
    where("date", ">=", Timestamp.fromDate(from)),
    where("date", "<", Timestamp.fromDate(to))
  );
  const snap = await getDocs(holidayQuery);
  return snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
};

const getApprovedLeavesForMonth = async (teacherId, monthKey) => {
  const leaveSnap = await getDocs(collection(db, "teachers", teacherId, "leave_requests"));
  const leaves = [];
  leaveSnap.forEach((doc) => {
    const data = doc.data();
    if (data.isapproved === true || data.isapproved === "true") {
      const count = getLeaveDaysInMonth(data, monthKey);
      if (count > 0) {
        leaves.push({ id: doc.id, ...data, daysInMonth: count });
      }
    }
  });
  return leaves;
};

const parseHoursFromLog = (log) => {
  if (typeof log.workedHours === "number") return log.workedHours;
  if (typeof log.workedMinutes === "number") return Number((log.workedMinutes / 60).toFixed(2));

  const parseTimestamp = (value) => {
    if (!value) return null;
    if (value?.toDate) return value.toDate();
    if (typeof value === "string") {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    if (typeof value === "number") return new Date(value);
    return null;
  };

  const start = parseTimestamp(log.clockInAt || log.clockInAt || log.clockIn);
  const end = parseTimestamp(log.clockOutAt || log.clockOutAt || log.clockOut);
  if (start && end) {
    const diff = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    return diff > 0 ? Number(diff.toFixed(2)) : 0;
  }

  return 0;
};

const getAttendanceLogSummary = async (teacherId, monthKey) => {
  const logsRef = collection(db, "teachers", teacherId, "clock_logs", monthKey, "daily_logs");
  const snap = await getDocs(logsRef);
  let presentDays = 0;
  let totalWorkedHours = 0;
  snap.forEach((doc) => {
    const log = doc.data();
    const status = String(log.status || "").toLowerCase();
    if (status === "present") {
      presentDays += 1;
    }
    totalWorkedHours += parseHoursFromLog(log);
  });
  return { presentDays, totalWorkedHours: Number(totalWorkedHours.toFixed(2)) };
};

export const getTeacherMonthKey = (teacher) => {
  if (!teacher) return null;
  return teacher.month || teacher.monthKey || getMonthLabel(new Date().toISOString().slice(0, 7));
};

export const getMonthKeyFromTimestamp = (value) => {
  const date = parseDateValue(value);
  if (!date) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

export const getMonthKeyFromLeave = (leave) => {
  const [start] = getLeaveDateRange(leave);
  return start ? `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}` : null;
};

export const getLeaveDaysFromRequest = (leave) => {
  const monthKey = getMonthKeyFromLeave(leave) || new Date().toISOString().slice(0, 7);
  return getLeaveDaysInMonth(leave, monthKey);
};

export const calculateSalaryDetails = async (teacherId, monthKey, teacherData) => {
  const teacherRef = doc(db, "teachers", teacherId);
  let teacherDocData = teacherData;
  if (!teacherDocData) {
    const snap = await getDoc(teacherRef);
    teacherDocData = snap.exists() ? snap.data() : null;
  }
  if (!teacherDocData) return null;

  const hourlyRate = Number(teacherDocData.hourlyRate) || 0;
  const dailyExpectedHours = Number(teacherDocData.dailyExpectedHours) || 0;

  const monthlyHolidays = await getMonthlyHolidays(monthKey);
  const approvedLeaves = await getApprovedLeavesForMonth(teacherId, monthKey);
  const attendance = await getAttendanceLogSummary(teacherId, monthKey);

  const { totalDays } = getMonthBounds(monthKey);
  const paidHolidayDays = monthlyHolidays.length;
  const paidHolidayHours = Number((paidHolidayDays * dailyExpectedHours).toFixed(2));
  const paidLeaveDays = approvedLeaves.reduce((sum, leave) => sum + (leave.daysInMonth || 0), 0);
  const paidLeaveHours = Number((paidLeaveDays * dailyExpectedHours).toFixed(2));
  const weeklyOffDays = countFridays(monthKey);
  const weeklyOffHours = Number((weeklyOffDays * dailyExpectedHours).toFixed(2));

  const payableHours = Number((attendance.totalWorkedHours + paidLeaveHours + paidHolidayHours + weeklyOffHours).toFixed(2));

  const salaryRef = doc(db, "teachers", teacherId, "salary_records", monthKey);
  const salarySnap = await getDoc(salaryRef);
  const salaryData = salarySnap.exists() ? salarySnap.data() : null;

  const bonusAmount = Number(salaryData?.bonusAmount) || 0;
  const bonusReason = salaryData?.bonusReason || "";
  const deductionAmount = Number(salaryData?.deductionAmount) || 0;
  const deductionReason = salaryData?.deductionReason || "";
  const status = salaryData?.status || "generated";
  const paymentMethod = salaryData?.paymentMethod || "";
  const paymentRef = salaryData?.paymentRef || "";
  const paidAt = salaryData?.paidAt || null;

  const baseCalculatedSalary = Number((payableHours * hourlyRate).toFixed(2));
  const netSalary = Number((baseCalculatedSalary + bonusAmount - deductionAmount).toFixed(2));

  const absentDays = Math.max(0, totalDays - attendance.presentDays - paidLeaveDays - paidHolidayDays - weeklyOffDays);
  const attendancePct = totalDays > 0 ? Math.round((attendance.presentDays / totalDays) * 100) : 0;

  return {
    teacherId,
    month: monthKey,
    monthName: getMonthLabel(monthKey),
    totalDays,
    presentDays: attendance.presentDays,
    leaveDays: paidLeaveDays,
    paidHolidayDays,
    weeklyOffDays,
    paidLeaveDays,
    paidHolidayHours,
    paidLeaveHours,
    weeklyOffHours,
    totalWorkedHours: attendance.totalWorkedHours,
    payableHours,
    baseCalculatedSalary,
    bonusAmount,
    bonusReason,
    deductionAmount,
    deductionReason,
    netSalary,
    salaryAmount: netSalary,
    attendancePct,
    absentDays,
    hourlyRate,
    dailyExpectedHours,
    lastCalculated: Timestamp.now(),
    lastSalaryCalculatedAt: Timestamp.now(),
    status,
    paymentMethod,
    paymentRef,
    paidAt,
    monthlySalaryTarget: Number((hourlyRate * dailyExpectedHours * totalDays).toFixed(2)),
  };
};

export const recalcTeacherMonthlySalary = async (teacherId, monthKey, teacherData) => {
  const summary = await calculateSalaryDetails(teacherId, monthKey, teacherData);
  if (!summary) return null;

  const summaryRef = doc(db, "teachers", teacherId, "clock_logs", monthKey, "summary", "monthly_summary");
  const salaryRef = doc(db, "teachers", teacherId, "salary_records", monthKey);

  const summaryPayload = {
    month: summary.month,
    monthName: summary.monthName,
    totalDays: summary.totalDays,
    presentDays: summary.presentDays,
    leaveDays: summary.leaveDays,
    paidHolidayDays: summary.paidHolidayDays,
    weeklyOffDays: summary.weeklyOffDays,
    paidLeaveDays: summary.paidLeaveDays,
    paidHolidayHours: summary.paidHolidayHours,
    paidLeaveHours: summary.paidLeaveHours,
    weeklyOffHours: summary.weeklyOffHours,
    totalWorkedHours: summary.totalWorkedHours,
    payableHours: summary.payableHours,
    netSalary: summary.netSalary,
    salaryAmount: summary.salaryAmount,
    attendancePct: summary.attendancePct,
    absentDays: summary.absentDays,
    hourlyRate: summary.hourlyRate,
    dailyExpectedHours: summary.dailyExpectedHours,
    lastCalculated: summary.lastCalculated,
    lastSalaryCalculatedAt: summary.lastSalaryCalculatedAt,
    status: summary.status,
  };

  await setDoc(summaryRef, summaryPayload, { merge: true });
  await setDoc(salaryRef, {
    month: summary.month,
    monthName: summary.monthName,
    salaryAmount: summary.salaryAmount,
    payableHours: summary.payableHours,
    status: summary.status,
    generatedAt: summary.lastSalaryCalculatedAt,
    hourlyRate: summary.hourlyRate,
    totalWorkedHours: summary.totalWorkedHours,
    paidLeaveHours: summary.paidLeaveHours,
    paidHolidayHours: summary.paidHolidayHours,
    weeklyOffHours: summary.weeklyOffHours,
    netSalary: summary.netSalary,
  }, { merge: true });

  return summary;
};

export const recalcAllActiveTeachers = async (monthKey) => {
  const teachersQuery = query(collection(db, "teachers"), where("isActive", "==", true));
  const snapshot = await getDocs(teachersQuery);
  const results = [];
  for (const teacherDoc of snapshot.docs) {
    const teacherData = teacherDoc.data();
    const summary = await recalcTeacherMonthlySalary(teacherDoc.id, monthKey, teacherData);
    if (summary) results.push({ teacherId: teacherDoc.id, summary });
  }
  return results;
};

export const recalcTeacherAndUpdateTeacherData = async (teacherId, updatedFields) => {
  const teacherRef = doc(db, "teachers", teacherId);
  await updateDoc(teacherRef, updatedFields);
  const monthKey = new Date().toISOString().slice(0, 7);
  return recalcTeacherMonthlySalary(teacherId, monthKey);
};
