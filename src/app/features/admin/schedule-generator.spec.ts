import { MAX_SLOTS_PER_BATCH, ScheduleRequest, buildSchedule } from './schedule-generator';

describe('buildSchedule', () => {
  // Lunes 21 de diciembre de 2026, 10:15 (hora local)
  const now = new Date(2026, 11, 21, 10, 15);

  const base: ScheduleRequest = {
    doctorId: 3,
    fromDate: '2026-12-22', // martes
    toDate: '2026-12-22',
    weekdays: [1, 2, 3, 4, 5],
    startTime: '09:00',
    endTime: '11:00',
    durationMinutes: 30
  };

  it('should split the working hours into consecutive slots', () => {
    const plan = buildSchedule(base, now);

    expect(plan.error).toBeNull();
    expect(plan.slots).toEqual([
      { doctorId: 3, date: '2026-12-22', startTime: '09:00', endTime: '09:30' },
      { doctorId: 3, date: '2026-12-22', startTime: '09:30', endTime: '10:00' },
      { doctorId: 3, date: '2026-12-22', startTime: '10:00', endTime: '10:30' },
      { doctorId: 3, date: '2026-12-22', startTime: '10:30', endTime: '11:00' }
    ]);
  });

  it('should not create a final slot that would end after the end time', () => {
    const plan = buildSchedule({ ...base, endTime: '10:45' }, now);

    expect(plan.slots.map(s => s.startTime)).toEqual(['09:00', '09:30', '10:00']);
    expect(plan.slots[plan.slots.length - 1].endTime).toBe('10:30');
  });

  it('should only use the selected weekdays across the date range', () => {
    // Del lunes 21 al domingo 27: solo lunes y miércoles
    const plan = buildSchedule({ ...base, fromDate: '2026-12-21', toDate: '2026-12-27', weekdays: [1, 3], startTime: '15:00', endTime: '16:00', durationMinutes: 60 }, now);

    expect(plan.slots.map(s => s.date)).toEqual(['2026-12-21', '2026-12-23']);
  });

  it('should skip slots that already started when the range begins today', () => {
    const plan = buildSchedule({ ...base, fromDate: '2026-12-21', toDate: '2026-12-21', endTime: '12:00' }, now);

    // A las 10:15 ya han empezado 09:00, 09:30 y 10:00
    expect(plan.slots.map(s => s.startTime)).toEqual(['10:30', '11:00', '11:30']);
  });

  it('should handle ranges across months without timezone shifts', () => {
    const plan = buildSchedule({ ...base, fromDate: '2027-01-29', toDate: '2027-02-02', weekdays: [0, 1, 2, 3, 4, 5, 6], startTime: '09:00', endTime: '09:30' }, now);

    expect(plan.slots.map(s => s.date)).toEqual(['2027-01-29', '2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']);
  });

  describe('validation', () => {
    const errorFor = (changes: Partial<ScheduleRequest>) => buildSchedule({ ...base, ...changes }, now).error;

    it('should require a doctor', () => {
      expect(errorFor({ doctorId: 0 })).toBe('Select a doctor.');
    });

    it('should reject invalid or reversed dates', () => {
      expect(errorFor({ fromDate: '' })).toBe('Select a valid date range.');
      expect(errorFor({ toDate: '2026-02-31' })).toBe('Select a valid date range.');
      expect(errorFor({ fromDate: '2026-12-20' })).toBe('The start date cannot be in the past.');
      expect(errorFor({ fromDate: '2026-12-23', toDate: '2026-12-22' })).toBe('The end date must be on or after the start date.');
    });

    it('should require at least one weekday', () => {
      expect(errorFor({ weekdays: [] })).toBe('Select at least one weekday.');
    });

    it('should reject invalid or reversed hours', () => {
      expect(errorFor({ startTime: '9am' })).toBe('Enter valid start and end times.');
      expect(errorFor({ startTime: '11:00', endTime: '09:00' })).toBe('The end time must be after the start time.');
      expect(errorFor({ startTime: '09:00', endTime: '09:20', durationMinutes: 30 })).toBe('The working hours are shorter than one slot.');
    });

    it('should reject an invalid duration', () => {
      expect(errorFor({ durationMinutes: 0 })).toBe('Select a valid slot duration.');
      expect(errorFor({ durationMinutes: 12.5 })).toBe('Select a valid slot duration.');
    });

    it('should explain when no selected day falls in the range', () => {
      // Martes 22 con solo domingos seleccionados
      expect(errorFor({ weekdays: [0] })).toBe('No slots match the selected days and hours.');
    });

    it(`should refuse batches over ${MAX_SLOTS_PER_BATCH} slots`, () => {
      const plan = buildSchedule({ ...base, toDate: '2027-06-30', startTime: '08:00', endTime: '20:00', durationMinutes: 15 }, now);

      expect(plan.slots).toEqual([]);
      expect(plan.error).toContain(`more than ${MAX_SLOTS_PER_BATCH} slots`);
    });
  });
});
