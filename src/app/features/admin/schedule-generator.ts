import { CreateTimeSlotRequest } from '../../core/models/timeslot.model';

/** Límite de franjas por generación, para no saturar la API del plan gratuito. */
export const MAX_SLOTS_PER_BATCH = 300;

export interface ScheduleRequest {
  doctorId: number;
  fromDate: string;      // "YYYY-MM-DD"
  toDate: string;        // "YYYY-MM-DD"
  weekdays: number[];    // 0 = domingo ... 6 = sábado (como Date.getDay())
  startTime: string;     // "HH:mm"
  endTime: string;       // "HH:mm"
  durationMinutes: number;
}

export interface SchedulePlan {
  slots: CreateTimeSlotRequest[];
  error: string | null;
}

const toMinutes = (time: string): number | null => {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time ?? '');
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

const toTime = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** Parsea "YYYY-MM-DD" como fecha local (evita el desfase de zona horaria de new Date("YYYY-MM-DD")). */
const parseDate = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value ?? '');
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.getMonth() === Number(match[2]) - 1 ? date : null;
};

export const formatDate = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/**
 * Calcula las franjas horarias a crear. No llama a la API.
 * Omite los días que no están en `weekdays` y, si el rango empieza hoy, las franjas que ya han comenzado.
 */
export function buildSchedule(request: ScheduleRequest, now: Date = new Date()): SchedulePlan {
  const fail = (error: string): SchedulePlan => ({ slots: [], error });

  if (!request.doctorId) return fail('Select a doctor.');

  const from = parseDate(request.fromDate);
  const to = parseDate(request.toDate);
  if (!from || !to) return fail('Select a valid date range.');

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (from < today) return fail('The start date cannot be in the past.');
  if (to < from) return fail('The end date must be on or after the start date.');

  if (!request.weekdays?.length) return fail('Select at least one weekday.');

  const start = toMinutes(request.startTime);
  const end = toMinutes(request.endTime);
  if (start === null || end === null) return fail('Enter valid start and end times.');
  if (end <= start) return fail('The end time must be after the start time.');

  const duration = Number(request.durationMinutes);
  if (!Number.isInteger(duration) || duration < 5) return fail('Select a valid slot duration.');
  if (end - start < duration) return fail('The working hours are shorter than one slot.');

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const slots: CreateTimeSlotRequest[] = [];

  for (const day = new Date(from); day <= to; day.setDate(day.getDate() + 1)) {
    if (!request.weekdays.includes(day.getDay())) continue;

    const isToday = day.getTime() === today.getTime();
    for (let minute = start; minute + duration <= end; minute += duration) {
      if (isToday && minute <= nowMinutes) continue;

      slots.push({
        doctorId: request.doctorId,
        date: formatDate(day),
        startTime: toTime(minute),
        endTime: toTime(minute + duration)
      });

      if (slots.length > MAX_SLOTS_PER_BATCH) {
        return fail(`This would create more than ${MAX_SLOTS_PER_BATCH} slots. Shorten the date range or the working hours.`);
      }
    }
  }

  if (slots.length === 0) return fail('No slots match the selected days and hours.');
  return { slots, error: null };
}
