import { MyTimetableView } from '@/components/timetable/MyTimetableView';

export default function TeacherTimetablePage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy">My Timetable</h1>
        <p className="mt-1 text-sm text-muted">Your assigned classes for the current academic year.</p>
      </div>

      <MyTimetableView notAvailableMessage="No timetable has been assigned to you yet." collapseWhenEmpty />
    </div>
  );
}
