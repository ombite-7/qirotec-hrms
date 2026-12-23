const ATTENDED_STATUSES = new Set([
  "Present",
  "Late",
  "Early Checkout",
  "Half Day",
  "Half Day (Approved)",
  "Half Day (Unapproved)",
  "Over-time",
]);

export const calculateSalaryAttendance = ({
  year,
  monthIndex,
  daysInMonth,
  attendances,
  leaves,
  holidays,
  leaveAllowance,
}) => {
  const weekendSet = new Set();
  const holidaySet = new Set();

  for (let day = 1; day <= daysInMonth; day++) {
    if (new Date(year, monthIndex, day).getDay() === 0) weekendSet.add(day);
  }

  holidays.forEach((holiday) => {
    const day = new Date(holiday.date).getDate();
    if (!weekendSet.has(day)) holidaySet.add(day);
  });

  const attendanceMap = new Map(
    attendances.map((attendance) => [new Date(attendance.date).getDate(), attendance])
  );
  const leaveDaysSet = new Set();
  const priorPaidLeaveDaysSet = new Set();
  const monthStart = new Date(year, monthIndex, 1);

  leaves.forEach((leave) => {
    const leaveStart = new Date(leave.fromDate);
    const leaveEnd = new Date(leave.toDate);
    for (const day = new Date(leaveStart); day <= leaveEnd; day.setDate(day.getDate() + 1)) {
      if (day.getMonth() === monthIndex && day.getFullYear() === year && day.getDay() !== 0) {
        leaveDaysSet.add(day.getDate());
      }
      if (day.getFullYear() === year && day < monthStart && day.getDay() !== 0) {
        priorPaidLeaveDaysSet.add(day.toISOString().slice(0, 10));
      }
    }
  });

  const configuredAllowance = Number(leaveAllowance);
  const allowance = Number.isFinite(configuredAllowance) && configuredAllowance >= 0
    && leaveAllowance !== null
    && leaveAllowance !== undefined
    ? configuredAllowance
    : 12;
  let presentDays = 0;
  let absentDays = 0;
  let overtimeDays = 0;
  let fractionalAbsences = 0;
  let unmarkedAbsences = 0;
  let leaveDays = 0;
  let paidLeaveDays = 0;
  let unpaidLeaveDays = 0;
  let paidLeaveUsed = priorPaidLeaveDaysSet.size;

  for (let day = 1; day <= daysInMonth; day++) {
    if (weekendSet.has(day) || holidaySet.has(day)) continue;

    if (leaveDaysSet.has(day)) {
      leaveDays++;
      if (paidLeaveUsed < allowance) {
        paidLeaveUsed++;
        paidLeaveDays++;
      } else {
        absentDays++;
        unpaidLeaveDays++;
      }
      continue;
    }

    const attendance = attendanceMap.get(day);
    if (attendance && ATTENDED_STATUSES.has(attendance.status)) {
      let workingHours = 0;
      if (attendance.checkIn && attendance.checkOut) {
        const totalMs = new Date(attendance.checkOut).getTime() - new Date(attendance.checkIn).getTime();
        const breakMs = (attendance.total_break_minutes || 0) * 60 * 1000;
        workingHours = Math.max(0, (totalMs - breakMs) / (1000 * 60 * 60));
      }
      const credit = Math.min(1, workingHours / 7.5);
      const deduction = 1 - credit;
      presentDays += credit;
      absentDays += deduction;
      if (deduction > 0) fractionalAbsences += deduction;
      if (attendance.status === "Over-time") overtimeDays++;
    } else {
      absentDays++;
      unmarkedAbsences++;
    }
  }

  return {
    leaveAllowance: allowance,
    presentDays: Math.round(presentDays * 100) / 100,
    absentDays: Math.round(absentDays * 100) / 100,
    leaveDays,
    paidLeaveDays,
    unpaidLeaveDays,
    fractionalAbsences: Math.round(fractionalAbsences * 100) / 100,
    unmarkedAbsences,
    overtimeDays,
    weekends: weekendSet.size,
    holidays: holidaySet.size,
  };
};
