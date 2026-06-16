import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  Timestamp
} from "firebase/firestore";
import { db } from "./firebase";

// Helper to convert date input to Month Key (yyyy-MM)
export const getMonthKeyFromDate = (date) => {
  let jsDate;
  if (date instanceof Date) {
    jsDate = date;
  } else if (date?.toDate) {
    jsDate = date.toDate();
  } else if (typeof date === "string" || typeof date === "number") {
    jsDate = new Date(date);
  } else {
    jsDate = new Date();
  }
  
  if (isNaN(jsDate.getTime())) {
    jsDate = new Date();
  }
  
  const year = jsDate.getFullYear();
  const month = String(jsDate.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
};

// Recalculate monthly summary based on firestore data
export const recalculateSummaryForMonth = async (monthKey) => {
  try {
    const [yearStr, monthStr] = monthKey.split("-");
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10) - 1; // 0-indexed month

    // Create bounds for querying transactions within the month
    const startOfMonth = new Date(year, month, 1, 0, 0, 0, 0);
    const endOfMonth = new Date(year, month + 1, 1, 0, 0, 0, 0);

    const q = query(
      collection(db, "finance"),
      where("date", ">=", Timestamp.fromDate(startOfMonth)),
      where("date", "<", Timestamp.fromDate(endOfMonth))
    );

    const snap = await getDocs(q);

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

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const amount = Number(data.amount) || 0;
      const category = String(data.category || "").toLowerCase();
      const type = String(data.type || "").toLowerCase();

      if (type === "income") {
        totalIncome += amount;
        if (category === "donation") donationTotal += amount;
        else if (category === "zakat") zakatTotal += amount;
        else if (category === "sadaqah") sadaqahTotal += amount;
        else if (category === "ushr") ushrTotal += amount;
        else if (category === "fee") feeTotal += amount;
        else otherIncomeTotal += amount;
      } else if (type === "expense") {
        totalExpense += amount;
        if (category === "salary") {
          salaryExpense += amount;
        } else if (category === "food") {
          foodExpense += amount;
        } else if (["electricity", "gas", "water", "internet", "utility"].includes(category)) {
          utilityExpense += amount;
        } else {
          otherExpense += amount;
        }
      }
    });

    const balance = totalIncome - totalExpense;

    const summaryRef = doc(db, "finance_summary", monthKey);
    await setDoc(summaryRef, {
      month: monthKey,
      totalIncome,
      totalExpense,
      balance,
      salaryExpense,
      foodExpense,
      utilityExpense,
      otherExpense,
      donationTotal,
      zakatTotal,
      sadaqahTotal,
      ushrTotal,
      feeTotal,
      otherIncomeTotal,
      lastUpdated: Timestamp.now()
    }, { merge: true });

    return { totalIncome, totalExpense, balance };
  } catch (error) {
    console.error(`Error recalculating summary for ${monthKey}:`, error);
    throw error;
  }
};

// Add Transaction
export const addTransaction = async (transaction) => {
  try {
    const docRef = await addDoc(collection(db, "finance"), {
      ...transaction,
      createdAt: Timestamp.now()
    });

    if (transaction.category === "salary" && transaction.teacherId && transaction.salaryMonth) {
      const salaryRef = doc(db, "teachers", transaction.teacherId, "salary_records", transaction.salaryMonth);
      await setDoc(salaryRef, { isSalaryGave: true }, { merge: true });
    }
    
    // Recalculate summary
    const monthKey = getMonthKeyFromDate(transaction.date);
    await recalculateSummaryForMonth(monthKey);
    
    return docRef.id;
  } catch (error) {
    console.error("Error adding transaction:", error);
    throw error;
  }
};

// Update Transaction
export const updateTransaction = async (id, updatedTransaction, oldMonthKey) => {
  try {
    const docRef = doc(db, "finance", id);
    await updateDoc(docRef, updatedTransaction);

    // Recalculate summaries
    const newMonthKey = getMonthKeyFromDate(updatedTransaction.date);
    await recalculateSummaryForMonth(newMonthKey);

    if (oldMonthKey && oldMonthKey !== newMonthKey) {
      await recalculateSummaryForMonth(oldMonthKey);
    }
  } catch (error) {
    console.error("Error updating transaction:", error);
    throw error;
  }
};

// Delete Transaction
export const deleteTransaction = async (id, date, transactionData = null) => {
  try {
    const docRef = doc(db, "finance", id);
    if (transactionData?.category === "salary" && transactionData.teacherId && transactionData.salaryMonth) {
      const salaryRef = doc(db, "teachers", transactionData.teacherId, "salary_records", transactionData.salaryMonth);
      await setDoc(salaryRef, { isSalaryGave: false }, { merge: true });
    }
    await deleteDoc(docRef);

    // Recalculate summary
    const monthKey = getMonthKeyFromDate(date);
    await recalculateSummaryForMonth(monthKey);
  } catch (error) {
    console.error("Error deleting transaction:", error);
    throw error;
  }
};

// Real-time listener for monthly summaries (all or specific)
export const subscribeMonthlySummary = (monthKey, onUpdate) => {
  const docRef = doc(db, "finance_summary", monthKey);
  return onSnapshot(docRef, (docSnap) => {
    if (docSnap.exists()) {
      onUpdate(docSnap.data());
    } else {
      onUpdate(null);
    }
  });
};

// Real-time listener for all transactions
export const subscribeTransactions = (onUpdate) => {
  const q = query(collection(db, "finance"), orderBy("date", "desc"));
  return onSnapshot(q, (snapshot) => {
    const transactions = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
    onUpdate(transactions);
  });
};

// Load active teachers
export const getActiveTeachers = async () => {
  try {
    const q = query(collection(db, "teachers"), where("isActive", "==", true));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => ({
      id: docSnap.id,
      name: docSnap.data().name || "Unknown Teacher",
      ...docSnap.data()
    }));
  } catch (error) {
    console.error("Error fetching active teachers:", error);
    return [];
  }
};

// Fetch teacher's salary record for a specific month
export const getTeacherSalaryRecord = async (teacherId, monthKey) => {
  try {
    const salaryRef = doc(db, "teachers", teacherId, "salary_records", monthKey);
    const snap = await getDoc(salaryRef);
    if (snap.exists()) {
      return snap.data();
    }
    return null;
  } catch (error) {
    console.error(`Error fetching salary for teacher ${teacherId} for month ${monthKey}:`, error);
    return null;
  }
};

// Check if salary has already been paid for this teacher and month
export const checkSalaryPaid = async (teacherId, monthKey) => {
  try {
    const q = query(
      collection(db, "finance"),
      where("category", "==", "salary"),
      where("teacherId", "==", teacherId),
      where("salaryMonth", "==", monthKey)
    );
    const snap = await getDocs(q);
    return !snap.empty;
  } catch (error) {
    console.error(`Error checking duplicate salary payment:`, error);
    return false;
  }
};
